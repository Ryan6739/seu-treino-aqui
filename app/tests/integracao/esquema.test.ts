import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Esquema (001_init.sql): cada CHECK, UNIQUE e trigger com uma violação que deve falhar,
// direto no banco, sem passar pelo código da aplicação (achados A1, A2, A4, A5 de data-modeling.md).
// Usa um banco separado. Nunca rode contra o banco de produção.
const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe.skipIf(!URL_TESTE)("regras do esquema no banco", () => {
  type Pool = typeof import("@/server/db/pool").pool;
  let pool: Pool;

  beforeAll(async () => {
    const nome = new URL(URL_TESTE!).pathname;
    if (!nome.includes("teste")) {
      throw new Error("DATABASE_URL_TESTE deve apontar para um banco cujo nome contém 'teste'");
    }
    process.env.DATABASE_URL = URL_TESTE;
    pool = (await import("@/server/db/pool")).pool;
  });

  afterAll(async () => {
    await pool?.end();
  });

  let personal: string;
  let outroPersonal: string;
  let aluno: string;
  let vinculo: string;

  const inserir = async (sql: string, params: unknown[] = []) => (await pool.query(sql, params)).rows[0];

  beforeEach(async () => {
    await pool.query(`TRUNCATE sessao, tentativa_login, conclusao, exercicio, vinculo, codigo_convite, usuario RESTART IDENTITY CASCADE`);
    personal = String((await inserir(`INSERT INTO usuario (username, senha_hash, tipo) VALUES ('carlos.lima', 'x', 'PERSONAL') RETURNING id`)).id);
    outroPersonal = String((await inserir(`INSERT INTO usuario (username, senha_hash, tipo) VALUES ('outro.personal', 'x', 'PERSONAL') RETURNING id`)).id);
    aluno = String((await inserir(`INSERT INTO usuario (username, senha_hash, tipo) VALUES ('ana.silva', 'x', 'ALUNO') RETURNING id`)).id);
    vinculo = String((await inserir(`INSERT INTO vinculo (personal_id, aluno_id) VALUES ($1, $2) RETURNING id`, [personal, aluno])).id);
  });

  const exercicio = (campos: Record<string, unknown> = {}) => {
    const e = { vinculo_id: vinculo, dia_semana: 1, ordem: 1, nome: "Supino", series: 3, repeticoes: "10", carga_kg: null, descanso_seg: null, ...campos };
    return pool.query(
      `INSERT INTO exercicio (vinculo_id, dia_semana, ordem, nome, series, repeticoes, carga_kg, descanso_seg)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [e.vinculo_id, e.dia_semana, e.ordem, e.nome, e.series, e.repeticoes, e.carga_kg, e.descanso_seg],
    );
  };

  // --- usuario ---

  it("tipo só aceita PERSONAL ou ALUNO", async () => {
    await expect(pool.query(`INSERT INTO usuario (username, senha_hash, tipo) VALUES ('x.y', 'x', 'ADMIN')`)).rejects.toThrow();
  });

  it("nome de usuário é único sem diferenciar maiúsculas", async () => {
    await expect(pool.query(`INSERT INTO usuario (username, senha_hash, tipo) VALUES ('ANA.SILVA', 'x', 'ALUNO')`)).rejects.toMatchObject({
      code: "23505",
      constraint: "uq_usuario_username",
    });
  });

  it("A1: o tipo da conta não pode ser alterado", async () => {
    await expect(pool.query(`UPDATE usuario SET tipo = 'PERSONAL' WHERE id = $1`, [aluno])).rejects.toThrow(
      "o tipo da conta não pode ser alterado",
    );
    // Atualizar outro campo continua permitido
    await pool.query(`UPDATE usuario SET senha_hash = 'y' WHERE id = $1`, [aluno]);
  });

  // --- codigo_convite ---

  it("um único código ativo por personal; inativos podem se acumular", async () => {
    await pool.query(`INSERT INTO codigo_convite (personal_id, codigo) VALUES ($1, 'AAAAAAAA')`, [personal]);
    await expect(pool.query(`INSERT INTO codigo_convite (personal_id, codigo) VALUES ($1, 'BBBBBBBB')`, [personal])).rejects.toMatchObject({
      constraint: "uq_codigo_ativo",
    });
    await pool.query(`INSERT INTO codigo_convite (personal_id, codigo, ativo) VALUES ($1, 'CCCCCCCC', false), ($1, 'DDDDDDDD', false)`, [personal]);
  });

  it("o mesmo código não pode existir duas vezes, nem para personais diferentes", async () => {
    await pool.query(`INSERT INTO codigo_convite (personal_id, codigo, ativo) VALUES ($1, 'AAAAAAAA', false)`, [personal]);
    await expect(pool.query(`INSERT INTO codigo_convite (personal_id, codigo) VALUES ($1, 'AAAAAAAA')`, [outroPersonal])).rejects.toMatchObject({
      code: "23505",
    });
  });

  // --- vinculo (A2) ---

  it("A2: o lado personal do vínculo precisa ser PERSONAL", async () => {
    const outroAluno = String((await inserir(`INSERT INTO usuario (username, senha_hash, tipo) VALUES ('bruno.costa', 'x', 'ALUNO') RETURNING id`)).id);
    const terceiro = String((await inserir(`INSERT INTO usuario (username, senha_hash, tipo) VALUES ('caio.alves', 'x', 'ALUNO') RETURNING id`)).id);
    await expect(pool.query(`INSERT INTO vinculo (personal_id, aluno_id) VALUES ($1, $2)`, [outroAluno, terceiro])).rejects.toThrow(
      "vinculo.personal_id deve ser um usuário PERSONAL",
    );
  });

  it("A2: o lado aluno do vínculo precisa ser ALUNO", async () => {
    await expect(pool.query(`INSERT INTO vinculo (personal_id, aluno_id) VALUES ($1, $2)`, [personal, outroPersonal])).rejects.toThrow(
      "vinculo.aluno_id deve ser um usuário ALUNO",
    );
  });

  it("A2: a regra também vale ao alterar um vínculo existente", async () => {
    await expect(pool.query(`UPDATE vinculo SET aluno_id = $1 WHERE id = $2`, [outroPersonal, vinculo])).rejects.toThrow(
      "vinculo.aluno_id deve ser um usuário ALUNO",
    );
  });

  it("ADR-5: o aluno só pode ter um vínculo", async () => {
    await expect(pool.query(`INSERT INTO vinculo (personal_id, aluno_id) VALUES ($1, $2)`, [outroPersonal, aluno])).rejects.toMatchObject({
      constraint: "vinculo_aluno_id_key",
    });
  });

  // --- conclusao (A2) ---

  it("A2: só aluno tem conclusão", async () => {
    await expect(pool.query(`INSERT INTO conclusao (aluno_id, data) VALUES ($1, '2026-12-22')`, [personal])).rejects.toThrow(
      "conclusao.aluno_id deve ser um usuário ALUNO",
    );
  });

  it("uma conclusão por aluno por dia", async () => {
    await pool.query(`INSERT INTO conclusao (aluno_id, data) VALUES ($1, '2026-12-22')`, [aluno]);
    await expect(pool.query(`INSERT INTO conclusao (aluno_id, data) VALUES ($1, '2026-12-22')`, [aluno])).rejects.toMatchObject({
      code: "23505",
    });
  });

  // --- exercicio (A4, A5) ---

  it("um exercício válido entra", async () => {
    await exercicio({ carga_kg: 12.5, descanso_seg: 0 });
  });

  it("dia da semana só de 1 a 7", async () => {
    await expect(exercicio({ dia_semana: 0 })).rejects.toThrow();
    await expect(exercicio({ dia_semana: 8 })).rejects.toThrow();
  });

  it("séries maiores que zero", async () => {
    await expect(exercicio({ series: 0 })).rejects.toThrow();
  });

  it("A5: ordem ≥ 1, carga e descanso ≥ 0, nome e repetições não vazios", async () => {
    await expect(exercicio({ ordem: 0 })).rejects.toMatchObject({ constraint: "ck_exercicio_ordem" });
    await expect(exercicio({ carga_kg: -1 })).rejects.toMatchObject({ constraint: "ck_exercicio_carga" });
    await expect(exercicio({ descanso_seg: -1 })).rejects.toMatchObject({ constraint: "ck_exercicio_descanso" });
    await expect(exercicio({ nome: "   " })).rejects.toMatchObject({ constraint: "ck_exercicio_nome" });
    await expect(exercicio({ repeticoes: "" })).rejects.toMatchObject({ constraint: "ck_exercicio_repeticoes" });
  });

  it("carga cabe em NUMERIC(6,2): até 9999,99", async () => {
    await exercicio({ carga_kg: 9999.99 });
    await expect(exercicio({ ordem: 2, carga_kg: 10000 })).rejects.toThrow();
  });

  it("A4: ordem repetida no mesmo dia falha ao confirmar a transação", async () => {
    await exercicio();
    const cliente = await pool.connect();
    try {
      await cliente.query("BEGIN");
      // Adiável: dentro da transação o INSERT passa...
      await cliente.query(
        `INSERT INTO exercicio (vinculo_id, dia_semana, ordem, nome, series, repeticoes) VALUES ($1, 1, 1, 'Remada', 3, '10')`,
        [vinculo],
      );
      // ...mas o COMMIT é recusado
      await expect(cliente.query("COMMIT")).rejects.toMatchObject({ constraint: "uq_exercicio_ordem" });
    } finally {
      await cliente.query("ROLLBACK").catch(() => {});
      cliente.release();
    }
  });

  it("A4: trocar a ordem de dois exercícios numa transação funciona sem valor temporário", async () => {
    await exercicio({ nome: "A", ordem: 1 });
    await exercicio({ nome: "B", ordem: 2 });
    const cliente = await pool.connect();
    try {
      await cliente.query("BEGIN");
      await cliente.query(`UPDATE exercicio SET ordem = 2 WHERE nome = 'A'`);
      await cliente.query(`UPDATE exercicio SET ordem = 1 WHERE nome = 'B'`);
      await cliente.query("COMMIT");
    } finally {
      cliente.release();
    }
    const { rows } = await pool.query(`SELECT nome FROM exercicio ORDER BY ordem`);
    expect(rows.map((r) => r.nome)).toEqual(["B", "A"]);
  });

  it("a mesma ordem pode existir em dias ou vínculos diferentes", async () => {
    await exercicio({ dia_semana: 1, ordem: 1 });
    await exercicio({ dia_semana: 2, ordem: 1 });
  });

  // --- cascatas ---

  it("apagar o vínculo apaga os exercícios; apagar o usuário apaga sessões, códigos e vínculos", async () => {
    await exercicio();
    await pool.query(`INSERT INTO sessao (usuario_id, token_hash, expira_em) VALUES ($1, 'h1', now() + interval '1 day')`, [personal]);
    await pool.query(`INSERT INTO codigo_convite (personal_id, codigo) VALUES ($1, 'AAAAAAAA')`, [personal]);

    await pool.query(`DELETE FROM usuario WHERE id = $1`, [personal]);

    for (const tabela of ["vinculo", "exercicio", "sessao", "codigo_convite"]) {
      const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${tabela}`);
      expect(rows[0].n, tabela).toBe(0);
    }
  });
});
