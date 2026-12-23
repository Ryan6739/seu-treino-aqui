import "server-only";
import { pool } from "../db/pool";
import type { Executor } from "../db/transacao";

export type AlunoDaLista = {
  id: string;
  username: string;
  /** Dias da semana atual com conclusão. */
  concluidos: number;
  /** Dias da semana que têm pelo menos um exercício. */
  diasComTreino: number;
};

export type AlunoVinculado = {
  vinculoId: string;
  alunoId: string;
  username: string;
};

/** UC06: alunos do personal, em ordem alfabética, com o resumo da semana [inicio, fim]. */
export async function listarAlunosDoPersonal(
  personalId: string,
  inicioSemana: string,
  fimSemana: string,
): Promise<AlunoDaLista[]> {
  const { rows } = await pool.query(
    `SELECT u.id, u.username,
            (SELECT count(*) FROM conclusao c
              WHERE c.aluno_id = u.id AND c.data BETWEEN $2 AND $3)::int AS concluidos,
            (SELECT count(DISTINCT e.dia_semana) FROM exercicio e
              WHERE e.vinculo_id = v.id)::int AS dias_com_treino
       FROM vinculo v
       JOIN usuario u ON u.id = v.aluno_id
      WHERE v.personal_id = $1
      ORDER BY lower(u.username)`,
    [personalId, inicioSemana, fimSemana],
  );
  return rows.map((linha) => ({
    id: String(linha.id),
    username: linha.username,
    concluidos: linha.concluidos,
    diasComTreino: linha.dias_com_treino,
  }));
}

/**
 * O aluno, se estiver vinculado a este personal. É a checagem de dono contra IDOR
 * (architecturem.md, seção 5). Com `travar`, segura o vínculo até o fim da transação.
 */
export async function buscarAlunoDoPersonal(
  personalId: string,
  alunoId: string,
  db: Executor = pool,
  travar = false,
): Promise<AlunoVinculado | null> {
  const { rows } = await db.query(
    `SELECT v.id AS vinculo_id, u.id AS aluno_id, u.username
       FROM vinculo v
       JOIN usuario u ON u.id = v.aluno_id
      WHERE v.personal_id = $1 AND v.aluno_id = $2
      ${travar ? "FOR UPDATE OF v" : ""}`,
    [personalId, alunoId],
  );
  const linha = rows[0];
  if (!linha) return null;
  return { vinculoId: String(linha.vinculo_id), alunoId: String(linha.aluno_id), username: linha.username };
}

/** Apaga o histórico do aluno: conclusões e marcações de exercícios (UC07, UC13). */
export async function apagarConclusoesDoAluno(db: Executor, alunoId: string): Promise<void> {
  await db.query(`DELETE FROM conclusao WHERE aluno_id = $1`, [alunoId]);
  await db.query(`DELETE FROM progresso_exercicio WHERE aluno_id = $1`, [alunoId]);
}

/** Apaga o vínculo; a cascata apaga os exercícios. */
export async function apagarVinculo(db: Executor, vinculoId: string): Promise<void> {
  await db.query(`DELETE FROM vinculo WHERE id = $1`, [vinculoId]);
}

export type VinculoDoAluno = {
  vinculoId: string;
  personalId: string;
  personalUsername: string;
};

/**
 * O vínculo do aluno, se existir. `trava`: "compartilhada" impede que o vínculo seja apagado
 * até o fim da transação (concluir); "exclusiva" segura para apagar (desvincular).
 */
export async function buscarVinculoDoAluno(
  alunoId: string,
  db: Executor = pool,
  trava: "nenhuma" | "compartilhada" | "exclusiva" = "nenhuma",
): Promise<VinculoDoAluno | null> {
  const sufixo = trava === "compartilhada" ? "FOR SHARE OF v" : trava === "exclusiva" ? "FOR UPDATE OF v" : "";
  const { rows } = await db.query(
    `SELECT v.id, v.personal_id, u.username
       FROM vinculo v
       JOIN usuario u ON u.id = v.personal_id
      WHERE v.aluno_id = $1
      ${sufixo}`,
    [alunoId],
  );
  const linha = rows[0];
  if (!linha) return null;
  return { vinculoId: String(linha.id), personalId: String(linha.personal_id), personalUsername: linha.username };
}

/** Cria o vínculo. Lança 23505 se o aluno já tiver um (UNIQUE em aluno_id, ADR-5). */
export async function criarVinculo(db: Executor, personalId: string, alunoId: string): Promise<void> {
  await db.query(`INSERT INTO vinculo (personal_id, aluno_id) VALUES ($1, $2)`, [personalId, alunoId]);
}
