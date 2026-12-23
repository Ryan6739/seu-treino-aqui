import "server-only";
import { pool } from "../db/pool";
import type { Executor } from "../db/transacao";

/** Datas (YYYY-MM-DD) com conclusão do aluno entre `desde` e `ate`, inclusive, da mais recente para a mais antiga. */
export async function listarDatasConcluidas(alunoId: string, desde: string, ate: string): Promise<string[]> {
  const { rows } = await pool.query(
    `SELECT to_char(data, 'YYYY-MM-DD') AS data
       FROM conclusao
      WHERE aluno_id = $1 AND data BETWEEN $2 AND $3
      ORDER BY data DESC`,
    [alunoId, desde, ate],
  );
  return rows.map((linha) => linha.data);
}

/** Se o aluno tem alguma conclusão antes da data informada. */
export async function temConclusaoAntes(alunoId: string, data: string): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT EXISTS (SELECT 1 FROM conclusao WHERE aluno_id = $1 AND data < $2) AS existe`,
    [alunoId, data],
  );
  return rows[0].existe;
}

/** Registra a conclusão do dia. Repetir não cria outra linha (UNIQUE aluno_id + data). */
export async function inserirConclusao(db: Executor, alunoId: string, data: string): Promise<void> {
  await db.query(
    `INSERT INTO conclusao (aluno_id, data) VALUES ($1, $2) ON CONFLICT (aluno_id, data) DO NOTHING`,
    [alunoId, data],
  );
}

export async function apagarConclusao(alunoId: string, data: string): Promise<void> {
  await pool.query(`DELETE FROM conclusao WHERE aluno_id = $1 AND data = $2`, [alunoId, data]);
}
