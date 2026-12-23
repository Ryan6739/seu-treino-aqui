import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { areaInicial, voltarSeguro } from "@/lib/navegacao";
import { NOME_COOKIE_SESSAO } from "./sessao";
import { usuarioDaSessao } from "./servicos/auth";
import type { Tipo, Usuario } from "./repositorios/usuarios";

/**
 * Exige sessão válida (do tipo informado, se houver). Sem sessão, leva para Entrar.
 * Com cookie mas sessão expirada, avisa (UC15). Tipo errado: manda para a área certa.
 * Usar em layouts e, de novo, em cada Server Action que escreve dados.
 */
export async function exigirSessao(tipo?: Tipo): Promise<Usuario> {
  const caminho = (await headers()).get("x-caminho") ?? undefined;
  const voltar = voltarSeguro(caminho);
  const destinoLogin = voltar ? `/login?voltar=${encodeURIComponent(voltar)}` : "/login";

  const token = (await cookies()).get(NOME_COOKIE_SESSAO)?.value;
  if (!token) {
    redirect(destinoLogin);
  }

  const usuario = await usuarioDaSessao(token);
  if (!usuario) {
    redirect(voltar ? `/login?motivo=expirada&voltar=${encodeURIComponent(voltar)}` : "/login?motivo=expirada");
  }

  if (tipo && usuario.tipo !== tipo) {
    redirect(areaInicial(usuario.tipo));
  }

  return usuario;
}

/** Usuário logado, ou null. Não redireciona. */
export async function usuarioAtual(): Promise<Usuario | null> {
  const token = (await cookies()).get(NOME_COOKIE_SESSAO)?.value;
  return token ? usuarioDaSessao(token) : null;
}
