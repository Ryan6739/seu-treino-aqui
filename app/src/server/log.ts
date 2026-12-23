import "server-only";
import { createHash } from "node:crypto";

// Logs estruturados (uma linha JSON por evento), lidos pelos logs do servidor.
// Regra: nunca registrar senha, token, cookie, hash ou valores de linhas do banco.
// Por isso, de um erro do PostgreSQL só saem a mensagem, o código e o nome da restrição:
// o campo `detail` pode trazer a linha inteira ("Failing row contains ..."), com o hash da senha.

type Campos = Record<string, string | number | boolean | null | undefined>;

// Chaves que nunca saem, mesmo se alguém passar por engano
const PROIBIDAS = /senha|password|token|cookie|hash|secret/i;

function limpar(campos: Campos): Campos {
  return Object.fromEntries(Object.entries(campos).filter(([chave]) => !PROIBIDAS.test(chave)));
}

/** Resumo seguro de um erro: sem `detail`, sem parâmetros da consulta, sem pilha com dados. */
export function resumirErro(erro: unknown): Campos {
  if (!(erro instanceof Error)) return { erro: typeof erro };
  const e = erro as Error & { code?: string; constraint?: string };
  return { erro: e.name, mensagem: e.message.slice(0, 200), codigo: e.code, restricao: e.constraint };
}

function escrever(nivel: "info" | "erro", evento: string, campos: Campos): void {
  const linha = JSON.stringify({ hora: new Date().toISOString(), nivel, evento, ...limpar(campos) });
  if (nivel === "erro") console.error(linha);
  else console.log(linha);
}

/** Um erro inesperado numa ação (a pessoa vê só "Tente de novo"). */
export function registrarErro(evento: string, erro: unknown, campos: Campos = {}): void {
  escrever("erro", evento, { ...campos, ...resumirErro(erro) });
}

/** Um evento normal (ex.: login com sucesso ou bloqueado). */
export function registrarEvento(evento: string, campos: Campos = {}): void {
  escrever("info", evento, campos);
}

/**
 * Referência curta e estável de um nome de usuário para os logs de login.
 * Permite ver que várias tentativas são da mesma conta sem gravar o nome digitado.
 */
export function refUsuario(username: string): string {
  return createHash("sha256").update(username.trim().toLowerCase()).digest("hex").slice(0, 12);
}
