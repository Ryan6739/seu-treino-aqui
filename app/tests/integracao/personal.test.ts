import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Fase 3: código de convite (UC04, UC05), lista de alunos (UC06) e desvincular (UC07).
// Usa um banco separado. Nunca rode contra o banco de produção.
const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe.skipIf(!URL_TESTE)("área do personal (banco real)", () => {
  type Auth = typeof import("@/server/servicos/auth");
  type Codigo = typeof import("@/server/servicos/codigo");
  type Vinculo = typeof import("@/server/servicos/vinculo");
  type Pool = typeof import("@/server/db/pool").pool;

  let auth: Auth;
  let codigo: Codigo;
  let vinculo: Vinculo;
  let pool: Pool;

  beforeAll(async () => {
    const nome = new URL(URL_TESTE!).pathname;
    if (!nome.includes("teste")) {
      throw new Error("DATABASE_URL_TESTE deve apontar para um banco cujo nome contém 'teste'");
    }
    process.env.DATABASE_URL = URL_TESTE;
    auth = await import("@/server/servicos/auth");
    codigo = await import("@/server/servicos/codigo");
    vinculo = await import("@/server/servicos/vinculo");
    pool = (await import("@/server/db/pool")).pool;
  });

  beforeEach(async () => {
    await pool.query(`TRUNCATE sessao, tentativa_login, conclusao, exercicio, vinculo, codigo_convite, usuario RESTART IDENTITY CASCADE`);
  });

  afterAll(async () => {
    await pool?.end();
  });

  async function criar(username: string, tipo: "PERSONAL" | "ALUNO"): Promise<string> {
    const r = await auth.cadastrar({ username, senha: "senha-segura-1", confirmarSenha: "senha-segura-1", tipo });
    if (!r.ok) throw new Error(`cadastro de ${username} falhou`);
    return r.usuario.id;
  }

  async function vincular(personalId: string, alunoId: string): Promise<string> {
    const { rows } = await pool.query(
      `INSERT INTO vinculo (personal_id, aluno_id) VALUES ($1, $2) RETURNING id`,
      [personalId, alunoId],
    );
    return String(rows[0].id);
  }

  async function exercicio(vinculoId: string, dia: number, ordem = 1): Promise<void> {
    await pool.query(
      `INSERT INTO exercicio (vinculo_id, dia_semana, ordem, nome, series, repeticoes)
       VALUES ($1, $2, $3, 'Supino', 3, '10')`,
      [vinculoId, dia, ordem],
    );
  }

  async function contar(tabela: string, onde = "true", params: unknown[] = []): Promise<number> {
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${tabela} WHERE ${onde}`, params);
    return rows[0].n;
  }

  // --- Código de convite ---

  it("o personal nasce com um código ativo; o aluno não tem código", async () => {
    const personal = await criar("carlos.lima", "PERSONAL");
    await criar("ana.silva", "ALUNO");

    expect(await contar("codigo_convite")).toBe(1);
    expect(await contar("codigo_convite", "personal_id = $1 AND ativo", [personal])).toBe(1);
    expect(await codigo.obterCodigo(personal)).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });

  it("o código fica guardado sem hífen, com 8 caracteres", async () => {
    await criar("carlos.lima", "PERSONAL");
    const { rows } = await pool.query(`SELECT codigo FROM codigo_convite`);
    expect(rows[0].codigo).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
  });

  it("regenerar desativa o antigo e deixa um único código ativo (UC05)", async () => {
    const personal = await criar("carlos.lima", "PERSONAL");
    const antigo = await codigo.obterCodigo(personal);

    const novo = await codigo.regenerarCodigo(personal);

    expect(novo).not.toBe(antigo);
    expect(await codigo.obterCodigo(personal)).toBe(novo);
    expect(await contar("codigo_convite", "personal_id = $1", [personal])).toBe(2);
    expect(await contar("codigo_convite", "personal_id = $1 AND ativo", [personal])).toBe(1);
  });

  it("duas regenerações ao mesmo tempo terminam com um só código ativo", async () => {
    const personal = await criar("carlos.lima", "PERSONAL");
    await Promise.all([codigo.regenerarCodigo(personal), codigo.regenerarCodigo(personal)]);
    expect(await contar("codigo_convite", "personal_id = $1 AND ativo", [personal])).toBe(1);
  });

  it("personal sem código (conta antiga) ganha um ao abrir Meu código", async () => {
    const personal = await criar("carlos.lima", "PERSONAL");
    await pool.query(`DELETE FROM codigo_convite`);

    const [a, b] = await Promise.all([codigo.obterCodigo(personal), codigo.obterCodigo(personal)]);
    expect(a).toBe(b);
    expect(await contar("codigo_convite", "personal_id = $1 AND ativo", [personal])).toBe(1);
  });

  it("aluno não consegue ter código de convite", async () => {
    const aluno = await criar("ana.silva", "ALUNO");
    await expect(codigo.regenerarCodigo(aluno)).rejects.toThrow();
    expect(await contar("codigo_convite")).toBe(0);
  });

  // --- Lista de alunos ---

  it("lista só os alunos do personal, em ordem alfabética, com X de Y dias da semana", async () => {
    const carlos = await criar("carlos.lima", "PERSONAL");
    const outro = await criar("outro.personal", "PERSONAL");
    const bruno = await criar("Bruno.costa", "ALUNO");
    const ana = await criar("ana.silva", "ALUNO");
    const alheio = await criar("aluno.alheio", "ALUNO");

    const vAna = await vincular(carlos, ana);
    await vincular(carlos, bruno);
    await vincular(outro, alheio);

    // Ana treina segunda, quarta e sexta; segunda tem dois exercícios (conta um dia só)
    await exercicio(vAna, 1, 1);
    await exercicio(vAna, 1, 2);
    await exercicio(vAna, 3);
    await exercicio(vAna, 5);

    // Hoje: terça, 22/12/2026. Semana: 21/12 a 27/12
    await pool.query(
      `INSERT INTO conclusao (aluno_id, data) VALUES ($1, '2026-12-21'), ($1, '2026-12-14')`,
      [ana],
    );

    const lista = await vinculo.listarAlunos(carlos, "2026-12-22");

    expect(lista.map((a) => a.username)).toEqual(["ana.silva", "Bruno.costa"]);
    expect(lista[0]).toMatchObject({ concluidos: 1, diasComTreino: 3 });
    expect(lista[1]).toMatchObject({ concluidos: 0, diasComTreino: 0 });
  });

  it("personal sem alunos recebe lista vazia", async () => {
    const carlos = await criar("carlos.lima", "PERSONAL");
    expect(await vinculo.listarAlunos(carlos)).toEqual([]);
  });

  // --- Desvincular ---

  it("desvincular apaga o vínculo, os exercícios e o histórico do aluno (UC07)", async () => {
    const carlos = await criar("carlos.lima", "PERSONAL");
    const ana = await criar("ana.silva", "ALUNO");
    const v = await vincular(carlos, ana);
    await exercicio(v, 1);
    await pool.query(`INSERT INTO conclusao (aluno_id, data) VALUES ($1, '2026-12-21')`, [ana]);

    const r = await vinculo.desvincularAluno(carlos, ana);

    expect(r).toEqual({ ok: true, username: "ana.silva" });
    expect(await contar("vinculo")).toBe(0);
    expect(await contar("exercicio")).toBe(0);
    expect(await contar("conclusao")).toBe(0);
    // A conta do aluno continua existindo
    expect(await contar("usuario", "id = $1", [ana])).toBe(1);
  });

  it("personal não desvincula aluno de outro personal (IDOR) e nada é apagado", async () => {
    const carlos = await criar("carlos.lima", "PERSONAL");
    const outro = await criar("outro.personal", "PERSONAL");
    const ana = await criar("ana.silva", "ALUNO");
    const v = await vincular(outro, ana);
    await exercicio(v, 1);
    await pool.query(`INSERT INTO conclusao (aluno_id, data) VALUES ($1, '2026-12-21')`, [ana]);

    const r = await vinculo.desvincularAluno(carlos, ana);

    expect(r).toEqual({ ok: false, erro: "Aluno não encontrado." });
    expect(await contar("vinculo")).toBe(1);
    expect(await contar("exercicio")).toBe(1);
    expect(await contar("conclusao")).toBe(1);
  });

  it("id inválido é tratado como aluno inexistente, sem erro de banco", async () => {
    const carlos = await criar("carlos.lima", "PERSONAL");
    for (const id of ["", "abc", "1 OR 1=1", "-1", "0", null, "99999999999999999999"]) {
      expect(await vinculo.desvincularAluno(carlos, id)).toEqual({ ok: false, erro: "Aluno não encontrado." });
    }
  });

  it("alunoDoPersonal só devolve o aluno para o personal dono do vínculo", async () => {
    const carlos = await criar("carlos.lima", "PERSONAL");
    const outro = await criar("outro.personal", "PERSONAL");
    const ana = await criar("ana.silva", "ALUNO");
    await vincular(carlos, ana);

    expect(await vinculo.alunoDoPersonal(carlos, ana)).toMatchObject({ alunoId: ana, username: "ana.silva" });
    expect(await vinculo.alunoDoPersonal(outro, ana)).toBeNull();
  });
});
