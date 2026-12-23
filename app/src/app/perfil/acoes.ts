"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { exigirSessao } from "@/server/guardas";
import { registrarErro } from "@/server/log";
import { desvincularPersonal } from "@/server/servicos/vinculo";
import { excluirConta } from "@/server/servicos/conta";
import { NOME_COOKIE_SESSAO } from "@/server/sessao";

export type EstadoPerfil = { erro?: string } | null;

/** UC13: o aluno sai do personal e volta para Vincular personal. */
export async function desvincularPersonalAction(_estado: EstadoPerfil, _formData: FormData): Promise<EstadoPerfil> {
  const aluno = await exigirSessao("ALUNO");
  try {
    const r = await desvincularPersonal(aluno.id);
    if (!r.ok) return { erro: r.erro };
  } catch (erro) {
    registrarErro("desvincularPersonal", erro, { usuarioId: aluno.id });
    return { erro: "Não foi possível desvincular. Tente de novo." };
  }
  redirect("/aluno/vincular");
}

export type EstadoExclusao = { erro?: string; campos?: { senha?: string; confirmacao?: string } } | null;

/** UC14: exclui a conta, apaga o cookie e leva para Entrar com "Sua conta foi excluída." */
export async function excluirContaAction(_estado: EstadoExclusao, formData: FormData): Promise<EstadoExclusao> {
  const usuario = await exigirSessao();
  let resultado;
  try {
    resultado = await excluirConta(usuario.id, formData.get("senha"), formData.get("confirmacao"));
  } catch (erro) {
    registrarErro("excluirConta", erro, { usuarioId: usuario.id });
    return { erro: "Não foi possível excluir a conta. Tente de novo." };
  }
  if (!resultado.ok) return { erro: resultado.erro, campos: resultado.campos };

  // A sessão já foi apagada pela cascata; o cookie também sai
  (await cookies()).delete(NOME_COOKIE_SESSAO);
  redirect("/login?motivo=excluida");
}
