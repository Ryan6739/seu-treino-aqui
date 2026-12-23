import "server-only";
import { fimDaSemana, hojeSP, inicioDaSemana } from "@/lib/datas";
import { codigoValido, normalizarCodigo, temCaractereAmbiguo } from "@/lib/codigo";
import { pool } from "../db/pool";
import { ehDuplicado, emTransacao } from "../db/transacao";
import { contarFalhasRecentes, limparFalhas, registrarFalha } from "../repositorios/acesso";
import { buscarPersonalPorCodigoAtivo } from "../repositorios/codigos";
import {
  apagarConclusoesDoAluno,
  apagarVinculo,
  buscarAlunoDoPersonal,
  buscarVinculoDoAluno,
  criarVinculo,
  listarAlunosDoPersonal,
  type AlunoDaLista,
  type AlunoVinculado,
  type VinculoDoAluno,
} from "../repositorios/vinculos";

export const MSG_ALUNO_NAO_ENCONTRADO = "Aluno não encontrado.";

/** Ids vêm da URL ou de formulários: só aceitamos números, para não chegar texto qualquer ao banco. */
export function idValido(id: unknown): id is string {
  return typeof id === "string" && /^[1-9]\d{0,17}$/.test(id);
}

/** UC06: alunos do personal com "X de Y dias" da semana atual (segunda a domingo, fuso de SP). */
export async function listarAlunos(personalId: string, hoje: string = hojeSP()): Promise<AlunoDaLista[]> {
  return listarAlunosDoPersonal(personalId, inicioDaSemana(hoje), fimDaSemana(hoje));
}

/** O aluno, se for deste personal; senão null. Usar antes de qualquer leitura ou escrita do aluno. */
export async function alunoDoPersonal(personalId: string, alunoId: unknown): Promise<AlunoVinculado | null> {
  if (!idValido(alunoId)) return null;
  return buscarAlunoDoPersonal(personalId, alunoId);
}

export type ResultadoDesvincular = { ok: true; username: string } | { ok: false; erro: string };

/**
 * UC07: o personal remove o aluno. Numa transação, apaga as conclusões do aluno e o vínculo
 * (a cascata apaga os exercícios). Aluno de outro personal é tratado como inexistente.
 */
export async function desvincularAluno(personalId: string, alunoId: unknown): Promise<ResultadoDesvincular> {
  if (!idValido(alunoId)) return { ok: false, erro: MSG_ALUNO_NAO_ENCONTRADO };

  return emTransacao(async (cliente) => {
    const aluno = await buscarAlunoDoPersonal(personalId, alunoId, cliente, true);
    if (!aluno) return { ok: false, erro: MSG_ALUNO_NAO_ENCONTRADO };

    await apagarConclusoesDoAluno(cliente, aluno.alunoId);
    await apagarVinculo(cliente, aluno.vinculoId);
    return { ok: true, username: aluno.username };
  });
}

// --- Lado do aluno (UC10 e UC13) ---

export const MSG_CODIGO_NAO_ENCONTRADO = "Código não encontrado.";
export const MSG_CODIGO_AMBIGUO = "O código não usa 0, O, 1, I nem L. Confira o que seu personal enviou.";
export const MSG_CODIGO_FORMATO = "O código tem 8 caracteres, ex.: K7QM-4XB9.";
export const MSG_JA_VINCULADO = "Você já tem um personal. Desvincule no Perfil antes de vincular outro.";
export const MSG_MUITAS_TENTATIVAS = "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
export const MSG_SEM_PERSONAL = "Você não tem personal vinculado.";

// Limita códigos errados por aluno, para ninguém descobrir códigos (e nomes de personal) no chute
const LIMITE_CODIGOS_ERRADOS = 10;
const chaveCodigo = (alunoId: string) => `vincular|${alunoId}`;

export type ResultadoCodigo = { ok: true; personalUsername: string } | { ok: false; erro: string };

/** Confere formato, bloqueio e vínculo atual; devolve o personal do código ativo (A3). */
async function resolverCodigo(alunoId: string, entrada: unknown) {
  const texto = typeof entrada === "string" ? entrada : "";
  if (temCaractereAmbiguo(texto)) return { ok: false as const, erro: MSG_CODIGO_AMBIGUO };
  if (!codigoValido(texto)) return { ok: false as const, erro: MSG_CODIGO_FORMATO };

  if (await buscarVinculoDoAluno(alunoId)) return { ok: false as const, erro: MSG_JA_VINCULADO };
  if ((await contarFalhasRecentes(chaveCodigo(alunoId))) >= LIMITE_CODIGOS_ERRADOS) {
    return { ok: false as const, erro: MSG_MUITAS_TENTATIVAS };
  }

  const personal = await buscarPersonalPorCodigoAtivo(normalizarCodigo(texto));
  if (!personal) {
    await registrarFalha(chaveCodigo(alunoId));
    return { ok: false as const, erro: MSG_CODIGO_NAO_ENCONTRADO };
  }
  return { ok: true as const, personal };
}

/** UC10, passo 3: mostra de quem é o código, sem vincular ainda. */
export async function consultarCodigo(alunoId: string, entrada: unknown): Promise<ResultadoCodigo> {
  const r = await resolverCodigo(alunoId, entrada);
  return r.ok ? { ok: true, personalUsername: r.personal.username } : r;
}

/**
 * UC10, passo 4: cria o vínculo. O código é conferido de novo (pode ter sido regenerado
 * entre a consulta e a confirmação). O UNIQUE em aluno_id decide corridas (ADR-5).
 */
export async function vincularPersonal(alunoId: string, entrada: unknown): Promise<ResultadoCodigo> {
  const r = await resolverCodigo(alunoId, entrada);
  if (!r.ok) return r;
  try {
    await criarVinculo(pool, r.personal.personalId, alunoId);
  } catch (erro) {
    if (ehDuplicado(erro, "vinculo_aluno_id_key")) return { ok: false, erro: MSG_JA_VINCULADO };
    throw erro;
  }
  await limparFalhas(chaveCodigo(alunoId));
  return { ok: true, personalUsername: r.personal.username };
}

/** O personal do aluno, ou null. */
export async function personalDoAluno(alunoId: string): Promise<VinculoDoAluno | null> {
  return buscarVinculoDoAluno(alunoId);
}

/** UC13: o aluno sai do personal. Numa transação, apaga as conclusões e o vínculo (cascata: exercícios). */
export async function desvincularPersonal(alunoId: string): Promise<ResultadoDesvincular> {
  return emTransacao(async (cliente) => {
    const vinculo = await buscarVinculoDoAluno(alunoId, cliente, "exclusiva");
    if (!vinculo) return { ok: false, erro: MSG_SEM_PERSONAL };
    await apagarConclusoesDoAluno(cliente, alunoId);
    await apagarVinculo(cliente, vinculo.vinculoId);
    return { ok: true, username: vinculo.personalUsername };
  });
}
