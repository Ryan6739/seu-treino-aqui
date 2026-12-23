import "server-only";
import { diaSemana, fimDaSemana, hojeSP, inicioDaSemana } from "@/lib/datas";
import type { Semana } from "@/lib/exercicio";
import { emTransacao } from "../db/transacao";
import { apagarConclusao, inserirConclusao, listarDatasConcluidas } from "../repositorios/conclusoes";
import { desmarcarFeito, listarFeitosDoDia, marcarFeito } from "../repositorios/progresso";
import { buscarSemana } from "../repositorios/exercicios";
import { buscarVinculoDoAluno } from "../repositorios/vinculos";
import { MSG_SEM_PERSONAL } from "./vinculo";

// A data de "hoje" é sempre calculada aqui, no fuso de São Paulo (ADR-6 e ADR-14).
// O parâmetro `dataHoje` existe só para os testes; as ações nunca o recebem do navegador.

export const MSG_DIA_DE_DESCANSO = "Hoje é dia de descanso: não há treino para concluir.";

export type MeuTreino = {
  personalUsername: string;
  semana: Semana;
  /** Dia de hoje (1 = segunda ... 7 = domingo). */
  hoje: number;
  /** Dias da semana atual com conclusão (1 a 7). */
  diasConcluidos: number[];
  concluidoHoje: boolean;
  /** Posições (ordem) dos exercícios de hoje que o aluno marcou como feitos (UC19). */
  feitosHoje: number[];
};

/** UC11: o treino da semana do aluno e as conclusões da semana atual. null se não tiver personal. */
export async function carregarMeuTreino(alunoId: string, dataHoje: string = hojeSP()): Promise<MeuTreino | null> {
  const vinculo = await buscarVinculoDoAluno(alunoId);
  if (!vinculo) return null;

  const [semana, datas, marcadas] = await Promise.all([
    buscarSemana(vinculo.vinculoId),
    listarDatasConcluidas(alunoId, inicioDaSemana(dataHoje), fimDaSemana(dataHoje)),
    listarFeitosDoDia(alunoId, dataHoje),
  ]);
  const hoje = diaSemana(dataHoje);
  const diasConcluidos = datas.map(diaSemana).sort((a, b) => a - b);

  return {
    personalUsername: vinculo.personalUsername,
    semana,
    hoje,
    diasConcluidos,
    concluidoHoje: diasConcluidos.includes(hoje),
    feitosHoje: marcacoesValidas(semana, marcadas, hoje),
  };
}

/**
 * Uma marcação só vale se o exercício na mesma posição ainda tem o mesmo nome:
 * se o personal trocou ou moveu o exercício, a marcação deixa de valer (UC19).
 */
export function marcacoesValidas(semana: Semana, marcadas: { diaSemana: number; ordem: number; nome: string }[], dia: number): number[] {
  return marcadas
    .filter((m) => m.diaSemana === dia && semana[dia - 1][m.ordem - 1]?.nome === m.nome)
    .map((m) => m.ordem)
    .sort((a, b) => a - b);
}

export const MSG_SO_HOJE = "Só dá para marcar os exercícios de hoje.";
export const MSG_EXERCICIO_NAO_EXISTE = "Este exercício não existe mais. Recarregue a página.";

/** UC19: marca ou desmarca um exercício de hoje como feito. Não conclui o dia. */
export async function marcarExercicio(
  alunoId: string,
  dia: number,
  ordem: number,
  marcado: boolean,
  dataHoje: string = hojeSP(),
): Promise<ResultadoConclusao> {
  return emTransacao(async (cliente) => {
    const vinculo = await buscarVinculoDoAluno(alunoId, cliente, "compartilhada");
    if (!vinculo) return { ok: false, erro: MSG_SEM_PERSONAL };
    if (dia !== diaSemana(dataHoje)) return { ok: false, erro: MSG_SO_HOJE };

    const semana = await buscarSemana(vinculo.vinculoId, cliente);
    const exercicio = semana[dia - 1][ordem - 1];
    if (!exercicio) return { ok: false, erro: MSG_EXERCICIO_NAO_EXISTE };

    if (marcado) await marcarFeito(cliente, alunoId, dataHoje, dia, ordem, exercicio.nome);
    else await desmarcarFeito(cliente, alunoId, dataHoje, dia, ordem);
    return { ok: true };
  });
}

export type ResultadoConclusao = { ok: true } | { ok: false; erro: string };

/**
 * UC12: conclui o treino de hoje. Só com personal vinculado e só se hoje tiver exercício
 * (dia de descanso não tem o que concluir). A trava compartilhada no vínculo impede que um
 * desvínculo simultâneo deixe uma conclusão órfã. Concluir duas vezes não duplica.
 */
export async function concluirHoje(alunoId: string, dataHoje: string = hojeSP()): Promise<ResultadoConclusao> {
  return emTransacao(async (cliente) => {
    const vinculo = await buscarVinculoDoAluno(alunoId, cliente, "compartilhada");
    if (!vinculo) return { ok: false, erro: MSG_SEM_PERSONAL };

    const semana = await buscarSemana(vinculo.vinculoId, cliente);
    if (semana[diaSemana(dataHoje) - 1].length === 0) return { ok: false, erro: MSG_DIA_DE_DESCANSO };

    await inserirConclusao(cliente, alunoId, dataHoje);
    return { ok: true };
  });
}

/** UC12: desfaz a conclusão de hoje. Dias anteriores nunca são tocados. */
export async function desfazerHoje(alunoId: string, dataHoje: string = hojeSP()): Promise<ResultadoConclusao> {
  await apagarConclusao(alunoId, dataHoje);
  return { ok: true };
}
