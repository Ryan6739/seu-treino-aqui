"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { areaInicial, voltarSeguro } from "@/lib/navegacao";
import { DURACAO_SESSAO_DIAS, NOME_COOKIE_SESSAO } from "@/server/sessao";
import { cadastrar, encerrarSessao, entrar } from "@/server/servicos/auth";
import type { Usuario } from "@/server/repositorios/usuarios";

export type EstadoForm = {
  erro?: string;
  campos?: Record<string, string>;
  bloqueado?: boolean;
  // Valores não sensíveis, devolvidos para não perder o que foi digitado
  valores?: { username?: string; tipo?: string; voltar?: string };
} | null;

async function gravarCookie(token: string): Promise<void> {
  (await cookies()).set(NOME_COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_SESSAO_DIAS * 24 * 60 * 60,
  });
}

async function ipDoCliente(): Promise<string> {
  // Atrás do proxy do Coolify (Traefik), o último valor de x-forwarded-for é o que o proxy viu.
  // O primeiro valor vem do próprio cliente e poderia ser falsificado para escapar do limite.
  const cabecalhos = await headers();
  const partes = cabecalhos.get("x-forwarded-for")?.split(",").map((p) => p.trim()).filter(Boolean) ?? [];
  return partes.at(-1) || cabecalhos.get("x-real-ip") || "desconhecido";
}

function destinoAposEntrar(usuario: Usuario, voltar: string | undefined): string {
  // Se veio de uma tela protegida, volta para ela (UC15); a guarda confere o tipo depois
  return voltar ?? areaInicial(usuario.tipo);
}

/** UC01: Server Action do formulário de cadastro. */
export async function cadastrarAction(_estado: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const tipo = String(formData.get("tipo") ?? "");
  const username = String(formData.get("username") ?? "");
  const voltar = voltarSeguro(String(formData.get("voltar") ?? ""));

  const resultado = await cadastrar(
    {
      username,
      senha: String(formData.get("senha") ?? ""),
      confirmarSenha: String(formData.get("confirmarSenha") ?? ""),
      tipo,
    },
    await ipDoCliente(),
  );

  if (!resultado.ok) {
    return { erro: resultado.erro, campos: resultado.campos, valores: { username, tipo, voltar } };
  }

  await gravarCookie(resultado.token);
  redirect(destinoAposEntrar(resultado.usuario, voltar));
}

/** UC02: Server Action do formulário de login. */
export async function entrarAction(_estado: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const username = String(formData.get("username") ?? "");
  const voltar = voltarSeguro(String(formData.get("voltar") ?? ""));

  const resultado = await entrar(username, String(formData.get("senha") ?? ""), await ipDoCliente());

  if (!resultado.ok) {
    return {
      erro: resultado.erro,
      bloqueado: resultado.bloqueado,
      valores: { username, voltar },
    };
  }

  await gravarCookie(resultado.token);
  redirect(destinoAposEntrar(resultado.usuario, voltar));
}

/** UC03: encerra a sessão e volta para Entrar. */
export async function sairAction(): Promise<void> {
  const token = (await cookies()).get(NOME_COOKIE_SESSAO)?.value;
  if (token) {
    await encerrarSessao(token);
  }
  (await cookies()).delete(NOME_COOKIE_SESSAO);
  redirect("/login");
}
