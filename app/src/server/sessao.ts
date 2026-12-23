import "server-only";
import { createHash, randomBytes } from "node:crypto";

// Nome do cookie e duração da sessão (architecturem.md, seção 5)
export const NOME_COOKIE_SESSAO = "sessao";
export const DURACAO_SESSAO_DIAS = 7;

/** Token aleatório de 32 bytes, em base64url. Vai só para o cookie. */
export function gerarToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Hash SHA-256 do token. É isso que fica guardado no banco. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
