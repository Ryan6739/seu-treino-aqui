import "server-only";
import { pool } from "../db/pool";
import type { Executor } from "../db/transacao";

// O código fica guardado sem o hífen (8 caracteres); a tela formata como XXXX-XXXX.

/** Código ativo do personal, ou null. */
export async function buscarCodigoAtivo(personalId: string, db: Executor = pool): Promise<string | null> {
  const { rows } = await db.query(
    `SELECT codigo FROM codigo_convite WHERE personal_id = $1 AND ativo`,
    [personalId],
  );
  return rows[0]?.codigo ?? null;
}

export async function inserirCodigo(db: Executor, personalId: string, codigo: string): Promise<void> {
  await db.query(`INSERT INTO codigo_convite (personal_id, codigo) VALUES ($1, $2)`, [personalId, codigo]);
}

export async function desativarCodigos(db: Executor, personalId: string): Promise<void> {
  await db.query(`UPDATE codigo_convite SET ativo = false WHERE personal_id = $1 AND ativo`, [personalId]);
}

/** Trava a linha do personal até o fim da transação, para serializar operações no código dele. */
export async function travarPersonal(db: Executor, personalId: string): Promise<boolean> {
  const { rows } = await db.query(
    `SELECT id FROM usuario WHERE id = $1 AND tipo = 'PERSONAL' FOR UPDATE`,
    [personalId],
  );
  return rows.length > 0;
}

/** A3: o personal dono do código, só se o código estiver ativo. Código regenerado não vale mais. */
export async function buscarPersonalPorCodigoAtivo(
  codigo: string,
  db: Executor = pool,
): Promise<{ personalId: string; username: string } | null> {
  const { rows } = await db.query(
    `SELECT u.id, u.username
       FROM codigo_convite c
       JOIN usuario u ON u.id = c.personal_id
      WHERE c.codigo = $1 AND c.ativo`,
    [codigo],
  );
  const linha = rows[0];
  return linha ? { personalId: String(linha.id), username: linha.username } : null;
}
