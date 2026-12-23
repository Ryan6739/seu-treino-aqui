"use server";

import { redirect } from "next/navigation";
import { exigirSessao } from "@/server/guardas";
import { registrarErro } from "@/server/log";
import { concluirHoje, desfazerHoje } from "@/server/servicos/conclusao";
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
    const r = await desfazerHoje(aluno.id);
    if (!r.ok) return { erro: r.erro };
  } catch (erro) {
    registrarErro("desfazerHoje", erro, { usuarioId: aluno.id });
    return { erro: "Não foi possível desfazer. Tente de novo." };
  }
  redirect("/aluno/treino");
}
