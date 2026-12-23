import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { diaSemana, fimDaSemana, hojeSP, inicioDaSemana, somarDias } from "@/lib/datas";
import { semanaSchema, type Semana } from "@/lib/exercicio";
import { emTransacao } from "../db/transacao";
import { listarDatasConcluidas, temConclusaoAntes } from "../repositorios/conclusoes";
import { buscarSemana, substituirSemana } from "../repositorios/exercicios";
import { buscarAlunoDoPersonal } from "../repositorios/vinculos";
import { idValido, MSG_ALUNO_NAO_ENCONTRADO } from "./vinculo";

export const MSG_TREINO_MUDOU =
  "O treino foi alterado em outro lugar enquanto você editava. Recarregue a página para ver a versão atual.";
export const MSG_TREINO_INVALIDO = "Revise os exercícios destacados.";

/**
 * Impressão digital da semana salva. O navegador devolve a que recebeu ao salvar;
 * se mudou nesse meio tempo (outra aba, outro aparelho), o salvamento é recusado em vez de apagar o trabalho alheio.
 */
export function versaoDaSemana(semana: Semana): string {
  return createHash("sha256").update(JSON.stringify(semana)).digest("hex").slice(0, 32);
}

export type TreinoDoAluno = {
  alunoId: string;
  username: string;
  semana: Semana;
  versao: string;
  /** Dia de hoje (1 = segunda ... 7 = domingo), no fuso de São Paulo. */
  hoje: number;
  /** Dias da semana atual com conclusão (1 a 7). */
  diasConcluidos: number[];
};

/** UC08 e UC09: o treino do aluno e o resumo da semana atual. null se o aluno não for deste personal. */
export async function carregarTreino(
  personalId: string,
  alunoId: unknown,
  dataHoje: string = hojeSP(),
): Promise<TreinoDoAluno | null> {
  if (!idValido(alunoId)) return null;
  const aluno = await buscarAlunoDoPersonal(personalId, alunoId);
  if (!aluno) return null;

  const [semana, datas] = await Promise.all([
    buscarSemana(aluno.vinculoId),
    listarDatasConcluidas(aluno.alunoId, inicioDaSemana(dataHoje), fimDaSemana(dataHoje)),
  ]);

  return {
    alunoId: aluno.alunoId,
    username: aluno.username,
    semana,
    versao: versaoDaSemana(semana),
    hoje: diaSemana(dataHoje),
    diasConcluidos: datas.map(diaSemana).sort((a, b) => a - b),
  };
}

export type ResultadoSalvar =
  | { ok: true; semana: Semana; versao: string }
  | { ok: false; erro: string; conflito?: boolean; problemas?: { dia: number; posicao: number; mensagem: string }[] };

/**
 * UC08: salva a semana inteira de uma vez (design F4: "Salvar treino").
 * Em uma transação: confere o dono, trava o vínculo, confere a versão e troca os exercícios.
 * Reordenar é só mudar a posição na lista; outros alunos e outros dias nunca são tocados.
 */
export async function salvarTreino(
  personalId: string,
  alunoId: unknown,
  entrada: unknown,
  versaoBase: unknown,
): Promise<ResultadoSalvar> {
  if (!idValido(alunoId)) return { ok: false, erro: MSG_ALUNO_NAO_ENCONTRADO };

  const validacao = semanaSchema.safeParse(entrada);
  if (!validacao.success) {
    const problemas = validacao.error.issues.map((p) => ({
      dia: typeof p.path[0] === "number" ? p.path[0] + 1 : 0,
      posicao: typeof p.path[1] === "number" ? p.path[1] + 1 : 0,
      mensagem: p.message,
    }));
    return { ok: false, erro: MSG_TREINO_INVALIDO, problemas };
  }
  const semana = validacao.data;
  const base = z.string().safeParse(versaoBase);

  return emTransacao(async (cliente) => {
    const aluno = await buscarAlunoDoPersonal(personalId, alunoId, cliente, true);
    if (!aluno) return { ok: false, erro: MSG_ALUNO_NAO_ENCONTRADO };

    const atual = await buscarSemana(aluno.vinculoId, cliente);
    if (!base.success || base.data !== versaoDaSemana(atual)) {
      return { ok: false, erro: MSG_TREINO_MUDOU, conflito: true };
    }

    await substituirSemana(cliente, aluno.vinculoId, semana);
    const salva = await buscarSemana(aluno.vinculoId, cliente);
    return { ok: true, semana: salva, versao: versaoDaSemana(salva) };
  });
}

// --- Histórico (UC09) ---

export const SEMANAS_POR_PAGINA = 8;

export type SemanaDoHistorico = {
  /** Segunda-feira da semana (YYYY-MM-DD). */
  inicio: string;
  /** Domingo da semana (YYYY-MM-DD). */
  fim: string;
  /** Datas concluídas, da mais antiga para a mais recente. */
  datas: string[];
};

export type Historico = {
  username: string;
  alunoId: string;
  semanaAtual: SemanaDoHistorico;
  /** Semanas anteriores com pelo menos uma conclusão, da mais recente para a mais antiga. */
  anteriores: SemanaDoHistorico[];
  /** Se existem conclusões mais antigas do que as semanas pedidas ("Carregar mais"). */
  temMais: boolean;
};

/**
 * UC09: semana atual dia a dia e as `semanas` anteriores (padrão 8, design seção 4).
 * null se o aluno não for deste personal.
 */
export async function carregarHistorico(
  personalId: string,
  alunoId: unknown,
  semanas: number = SEMANAS_POR_PAGINA,
  dataHoje: string = hojeSP(),
): Promise<Historico | null> {
  if (!idValido(alunoId)) return null;
  const aluno = await buscarAlunoDoPersonal(personalId, alunoId);
  if (!aluno) return null;

  const quantidade = Math.min(Math.max(1, Math.floor(semanas) || SEMANAS_POR_PAGINA), 520);
  const inicioAtual = inicioDaSemana(dataHoje);
  const desde = somarDias(inicioAtual, -7 * quantidade);

  const [datas, temMais] = await Promise.all([
    listarDatasConcluidas(aluno.alunoId, desde, fimDaSemana(dataHoje)),
    temConclusaoAntes(aluno.alunoId, desde),
  ]);

  const porSemana = new Map<string, string[]>();
  for (const data of datas) {
    const inicio = inicioDaSemana(data);
    porSemana.set(inicio, [data, ...(porSemana.get(inicio) ?? [])]);
  }

  const montar = (inicio: string): SemanaDoHistorico => ({
    inicio,
    fim: somarDias(inicio, 6),
    datas: porSemana.get(inicio) ?? [],
  });

  const anteriores = [...porSemana.keys()]
    .filter((inicio) => inicio < inicioAtual)
    .sort()
    .reverse()
    .map(montar);

  return { username: aluno.username, alunoId: aluno.alunoId, semanaAtual: montar(inicioAtual), anteriores, temMais };
}
