import { createHash, randomBytes } from "node:crypto";
import { Client } from "pg";
import type { BrowserContext } from "@playwright/test";

// Ajudas dos testes de ponta a ponta: limpar o banco de teste e criar contas com sessão
// sem passar pela tela (mais rápido). Os fluxos de cadastro e login de verdade têm testes próprios.

async function comBanco<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const c = new Client({ connectionString: process.env.DATABASE_URL_TESTE });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

export function limparBanco(): Promise<void> {
  return comBanco(async (c) => {
    await c.query(`TRUNCATE sessao, tentativa_login, conclusao, exercicio, vinculo, codigo_convite, usuario RESTART IDENTITY CASCADE`);
  });
}

export type Conta = { id: string; username: string; token: string };

/** Cria um usuário (senha inválida para login) e uma sessão válida. */
export function criarConta(username: string, tipo: "PERSONAL" | "ALUNO"): Promise<Conta> {
  return comBanco(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO usuario (username, senha_hash, tipo) VALUES ($1, 'sem-login', $2) RETURNING id`,
      [username, tipo],
    );
    const id = String(rows[0].id);
    const token = randomBytes(32).toString("base64url");
    const hash = createHash("sha256").update(token).digest("hex");
    await c.query(`INSERT INTO sessao (usuario_id, token_hash, expira_em) VALUES ($1, $2, now() + interval '1 day')`, [id, hash]);
    return { id, username, token };
  });
}

export function vincular(personalId: string, alunoId: string): Promise<void> {
  return comBanco(async (c) => {
    await c.query(`INSERT INTO vinculo (personal_id, aluno_id) VALUES ($1, $2)`, [personalId, alunoId]);
  });
}

export function contar(tabela: string): Promise<number> {
  return comBanco(async (c) => (await c.query(`SELECT count(*)::int AS n FROM ${tabela}`)).rows[0].n);
}

/** Entra no navegador com a sessão da conta (cookie HttpOnly, como o app grava). */
export async function entrarComo(contexto: BrowserContext, conta: Conta | null): Promise<void> {
  await contexto.clearCookies();
  if (!conta) return;
  await contexto.addCookies([
    { name: "sessao", value: conta.token, domain: "localhost", path: "/", httpOnly: true, sameSite: "Lax" },
  ]);
}

/** Coloca exercícios no treino do aluno: { 1: ["Supino", "Remada"], 3: ["Agachamento"] } (1 = segunda). */
export function montarTreino(alunoId: string, dias: Record<number, string[]>): Promise<void> {
  return comBanco(async (c) => {
    for (const [dia, nomes] of Object.entries(dias)) {
      for (const [i, nome] of nomes.entries()) {
        await c.query(
          `INSERT INTO exercicio (vinculo_id, dia_semana, ordem, nome, series, repeticoes)
           SELECT id, $2, $3, $4, 3, '10' FROM vinculo WHERE aluno_id = $1`,
          [alunoId, Number(dia), i + 1, nome],
        );
      }
    }
  });
}
