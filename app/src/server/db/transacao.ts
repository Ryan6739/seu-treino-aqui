import "server-only";
import type { Pool, PoolClient } from "pg";
import { pool } from "./pool";

/** Quem executa SQL: o pool (fora de transação) ou um cliente dentro de uma transação. */
export type Executor = Pool | PoolClient;

/**
 * Roda `fn` dentro de uma transação. Confirma se der certo; desfaz e relança se der erro.
 * O cliente sempre volta para o pool.
 */
export async function emTransacao<T>(fn: (cliente: PoolClient) => Promise<T>): Promise<T> {
  const cliente = await pool.connect();
  try {
    await cliente.query("BEGIN");
    const resultado = await fn(cliente);
    await cliente.query("COMMIT");
    return resultado;
  } catch (erro) {
    await cliente.query("ROLLBACK").catch(() => {});
    throw erro;
  } finally {
    cliente.release();
  }
}

/** Erro de valor duplicado do PostgreSQL (23505), opcionalmente de uma restrição específica. */
export function ehDuplicado(erro: unknown, restricao?: string): boolean {
  const e = erro as { code?: string; constraint?: string };
  return e?.code === "23505" && (restricao === undefined || e.constraint === restricao);
}
