import "server-only";
import { pool } from "../db/pool";
import type { Executor } from "../db/transacao";

export type MarcacaoFeita = { diaSemana: number; ordem: number; nome: string };

/** Exercícios marcados como feitos pelo aluno numa data (UC19). */
export async function listarFeitosDoDia(alunoId: string, data: string, db: Executor = pool): Promise<MarcacaoFeita[]> {
  const { rows } = await db.query(
    `SELECT dia_semana, ordem, nome FROM progresso_exercicio WHERE aluno_id = $1 AND data = $2`,
    [alunoId, data],
  );
  return rows.map((l) => ({ diaSemana: l.dia_semana, ordem: l.ordem, nome: l.nome }));
}

/** Marca um exercício. Marcar de novo atualiza o nome (repetir não duplica). */
export async function marcarFeito(
  db: Executor,
  alunoId: string,
  data: string,
  diaSemana: number,
  ordem: number,
  nome: string,
): Promise<void> {
  await db.query(
    `INSERT INTO progresso_exercicio (aluno_id, data, dia_semana, ordem, nome)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (aluno_id, data, dia_semana, ordem) DO UPDATE SET nome = EXCLUDED.nome`,
    [alunoId, data, diaSemana, ordem, nome],
  );
}

export async function desmarcarFeito(db: Executor, alunoId: string, data: string, diaSemana: number, ordem: number): Promise<void> {
  await db.query(
    `DELETE FROM progresso_exercicio WHERE aluno_id = $1 AND data = $2 AND dia_semana = $3 AND ordem = $4`,
    [alunoId, data, diaSemana, ordem],
  );
}

/** Apaga todas as marcações do aluno (desvincular, ou o personal excluir a conta). */
export async function apagarProgressoDoAluno(db: Executor, alunoId: string): Promise<void> {
  await db.query(`DELETE FROM progresso_exercicio WHERE aluno_id = $1`, [alunoId]);
}
