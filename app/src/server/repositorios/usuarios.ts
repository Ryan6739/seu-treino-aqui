import "server-only";
import { pool } from "../db/pool";
import type { Executor } from "../db/transacao";

export type Tipo = "PERSONAL" | "ALUNO";

export type Usuario = {
  id: string;
  username: string;
  tipo: Tipo;
};

export type UsuarioComSenha = Usuario & { senhaHash: string };

/** Busca pelo nome de usuário, sem diferenciar maiúsculas de minúsculas. */
export async function buscarPorUsername(username: string): Promise<UsuarioComSenha | null> {
  const { rows } = await pool.query(
    `SELECT id, username, tipo, senha_hash
       FROM usuario
      WHERE lower(username) = lower($1)`,
    [username],
  );
  const linha = rows[0];
  if (!linha) return null;
  return { id: String(linha.id), username: linha.username, tipo: linha.tipo, senhaHash: linha.senha_hash };
}

/** Cria o usuário. Lança erro 23505 se o nome já existe (índice único). */
export async function criarUsuario(dados: {
  username: string;
  senhaHash: string;
  tipo: Tipo;
}, db: Executor = pool): Promise<Usuario> {
  const { rows } = await db.query(
    `INSERT INTO usuario (username, senha_hash, tipo)
     VALUES ($1, $2, $3)
     RETURNING id, username, tipo`,
    [dados.username, dados.senhaHash, dados.tipo],
  );
  const linha = rows[0];
  return { id: String(linha.id), username: linha.username, tipo: linha.tipo };
}

/** Busca pelo id, com o hash da senha (para conferir a senha atual antes de excluir a conta). */
export async function buscarPorIdComSenha(id: string, db: Executor = pool): Promise<UsuarioComSenha | null> {
  const { rows } = await db.query(`SELECT id, username, tipo, senha_hash FROM usuario WHERE id = $1`, [id]);
  const linha = rows[0];
  if (!linha) return null;
  return { id: String(linha.id), username: linha.username, tipo: linha.tipo, senhaHash: linha.senha_hash };
}

/**
 * Apaga o usuário. As cascatas removem código, vínculos, exercícios, conclusões dele e sessões.
 * Se for personal, apaga antes as conclusões dos alunos dele: o histórico some junto com o vínculo (ADR-9).
 * Precisa rodar numa transação.
 */
export async function apagarUsuario(db: Executor, id: string): Promise<void> {
  // Trava a conta: um vínculo novo com este personal espera a exclusão terminar (e então falha)
  await db.query(`SELECT id FROM usuario WHERE id = $1 FOR UPDATE`, [id]);
  await db.query(
    `DELETE FROM conclusao WHERE aluno_id IN (SELECT aluno_id FROM vinculo WHERE personal_id = $1)`,
    [id],
  );
  await db.query(
    `DELETE FROM progresso_exercicio WHERE aluno_id IN (SELECT aluno_id FROM vinculo WHERE personal_id = $1)`,
    [id],
  );
  await db.query(`DELETE FROM usuario WHERE id = $1`, [id]);
}
