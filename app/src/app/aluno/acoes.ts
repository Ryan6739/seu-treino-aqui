"use server";

import { redirect } from "next/navigation";
import { exigirSessao } from "@/server/guardas";
import { concluirHoje, desfazerHoje, marcarExercicio } from "@/server/servicos/conclusao";
import { registrarErro } from "@/server/log";
import { consultarCodigo, vincularPersonal, type ResultadoCodigo } from "@/server/servicos/vinculo";

const ERRO_GENERICO = "Não foi possível continuar. Tente de novo.";

/** UC10, passo 3: de quem é o código. A sessão é conferida em cada ação, não só no layout. */
export async function consultarCodigoAction(codigo: unknown): Promise<ResultadoCodigo> {
  const aluno = await exigirSessao("ALUNO");
  try {
    return await consultarCodigo(aluno.id, codigo);
  } catch (erro) {
    registrarErro("consultarCodigo", erro, { usuarioId: aluno.id });
    return { ok: false, erro: ERRO_GENERICO };
  }
}

/** UC10, passo 4: cria o vínculo e abre Meu treino. */
export async function vincularAction(codigo: unknown): Promise<ResultadoCodigo> {
  const aluno = await exigirSessao("ALUNO");
  let resultado: ResultadoCodigo;
  try {
    resultado = await vincularPersonal(aluno.id, codigo);
  } catch (erro) {
    registrarErro("vincular", erro, { usuarioId: aluno.id });
    return { ok: false, erro: ERRO_GENERICO };
  }
  if (!resultado.ok) return resultado;
  redirect("/aluno/treino");
}

export type EstadoConclusao = { erro?: string } | null;

/** UC12: conclui o treino de hoje. Não recebe data: o servidor decide qual é o dia (ADR-6). */
export async function concluirHojeAction(_estado: EstadoConclusao, _formData: FormData): Promise<EstadoConclusao> {
  const aluno = await exigirSessao("ALUNO");
  try {
    const r = await concluirHoje(aluno.id);
    if (!r.ok) return { erro: r.erro };
  } catch (erro) {
    registrarErro("concluirHoje", erro, { usuarioId: aluno.id });
    return { erro: "Não foi possível concluir. Tente de novo." };
  }
  redirect("/aluno/treino");
}

/** UC12: desfaz a conclusão de hoje. */
export async function desfazerHojeAction(_estado: EstadoConclusao, _formData: FormData): Promise<EstadoConclusao> {
  const aluno = await exigirSessao("ALUNO");
  try {
    await desfazerHoje(aluno.id);
  } catch (erro) {
    registrarErro("desfazerHoje", erro, { usuarioId: aluno.id });
    return { erro: "Não foi possível desfazer. Tente de novo." };
  }
  redirect("/aluno/treino");
}

/**
 * UC19: marca ou desmarca um exercício de hoje. A data e o dono vêm do servidor;
 * o formulário só diz o dia, a posição e se fica marcado. Em erro, volta com um aviso.
 */
export async function marcarExercicioAction(formData: FormData): Promise<void> {
  const aluno = await exigirSessao("ALUNO");
  const dia = Number(formData.get("dia"));
  const ordem = Number(formData.get("ordem"));
  const marcado = formData.get("marcado") === "1";
  const diaValido = Number.isInteger(dia) && dia >= 1 && dia <= 7;
  const ordemValida = Number.isInteger(ordem) && ordem >= 1;

  let resultado: { ok: boolean };
  try {
    resultado = diaValido && ordemValida
      ? await marcarExercicio(aluno.id, dia, ordem, marcado)
      : { ok: false };
  } catch (erro) {
    registrarErro("marcarExercicio", erro, { usuarioId: aluno.id });
    resultado = { ok: false };
  }
  redirect(resultado.ok ? "/aluno/treino" : "/aluno/treino?marcar=erro");
}
