import "server-only";
import { pool } from "../db/pool";
import type { Usuario } from "./usuarios";

// --- Sessões ---

export async function criarSessao(usuarioId: string, tokenHash: string, diasValidade: number): Promise<void> {
  await pool.query(
    `INSERT INTO sessao (usuario_id, token_hash, expira_em)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [usuarioId, tokenHash, diasValidade],
  );
}

/** Usuário dono da sessão, se o token existe e ainda não expirou. */
export async function buscarUsuarioDaSessao(tokenHash: string): Promise<Usuario | null> {
  const { rows } = await pool.query(
    `SELECT u.id, u.username, u.tipo
       FROM sessao s
       JOIN usuario u ON u.id = s.usuario_id
      WHERE s.token_hash = $1
        AND s.expira_em > now()`,
    [tokenHash],
  );
  const linha = rows[0];
  if (!linha) return null;
  return { id: String(linha.id), username: linha.username, tipo: linha.tipo };
}

export async function apagarSessao(tokenHash: string): Promise<void> {
  await pool.query(`DELETE FROM sessao WHERE token_hash = $1`, [tokenHash]);
}

// --- Limite de tentativas de login (UC16) ---

/** Quantas falhas a chave teve nos últimos 15 minutos. */
export async function contarFalhasRecentes(chave: string, minutos = 15): Promise<number> {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS total
       FROM tentativa_login
      WHERE chave = $1
        AND criado_em > now() - make_interval(mins => $2)`,
    [chave, minutos],
  );
  return rows[0].total;
}

export async function registrarFalha(chave: string): Promise<void> {
  await pool.query(`INSERT INTO tentativa_login (chave) VALUES ($1)`, [chave]);
}

export async function limparFalhas(chave: string): Promise<void> {
  await pool.query(`DELETE FROM tentativa_login WHERE chave = $1`, [chave]);
}
