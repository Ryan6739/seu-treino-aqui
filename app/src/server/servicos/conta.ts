import "server-only";
import bcrypt from "bcryptjs";
import { emTransacao } from "../db/transacao";
import { contarFalhasRecentes, limparFalhas, registrarFalha } from "../repositorios/acesso";
import { apagarUsuario, buscarPorIdComSenha } from "../repositorios/usuarios";

export const MSG_SENHA_INCORRETA = "Senha incorreta";
export const MSG_CONFIRMACAO = "Digite EXCLUIR para confirmar";
export const MSG_SENHA_VAZIA = "Informe sua senha atual";
export const MSG_EXCLUSAO_BLOQUEADA = "Muitas tentativas. Aguarde alguns minutos e tente de novo.";

// Mesmo limite do login (UC16): a senha não pode ser descoberta no chute por aqui
const LIMITE_FALHAS = 5;
const chave = (id: string) => `excluir|${id}`;

/** "EXCLUIR" sem diferenciar maiúsculas e minúsculas, ignorando espaços nas pontas (design F7). */
export function confirmacaoValida(texto: unknown): boolean {
  return typeof texto === "string" && texto.trim().toUpperCase() === "EXCLUIR";
}

export type ResultadoExclusao =
  | { ok: true }
  | { ok: false; erro: string; campos?: { senha?: string; confirmacao?: string } };

/**
 * UC14: exclui a conta de vez. Exige a senha atual e "EXCLUIR".
 * Numa transação apaga o usuário; as cascatas levam o resto, inclusive as sessões (a sessão atual deixa de valer).
 */
export async function excluirConta(usuarioId: string, senha: unknown, confirmacao: unknown): Promise<ResultadoExclusao> {
  const campos: { senha?: string; confirmacao?: string } = {};
  if (typeof senha !== "string" || senha.length === 0) campos.senha = MSG_SENHA_VAZIA;
  if (!confirmacaoValida(confirmacao)) campos.confirmacao = MSG_CONFIRMACAO;
  if (campos.senha || campos.confirmacao) return { ok: false, erro: "Revise os campos destacados.", campos };

  if ((await contarFalhasRecentes(chave(usuarioId))) >= LIMITE_FALHAS) {
    return { ok: false, erro: MSG_EXCLUSAO_BLOQUEADA };
  }

  const usuario = await buscarPorIdComSenha(usuarioId);
  if (!usuario) return { ok: false, erro: "Conta não encontrada." };

  if (!(await bcrypt.compare(senha as string, usuario.senhaHash))) {
    await registrarFalha(chave(usuarioId));
    return { ok: false, erro: MSG_SENHA_INCORRETA, campos: { senha: MSG_SENHA_INCORRETA } };
  }

  await emTransacao((cliente) => apagarUsuario(cliente, usuarioId));
  await limparFalhas(chave(usuarioId));
  return { ok: true };
}
