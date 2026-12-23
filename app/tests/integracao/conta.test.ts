import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Fase 6: excluir conta (UC14). Usa um banco separado. Nunca rode contra o banco de produção.
const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe.skipIf(!URL_TESTE)("excluir conta (banco real)", () => {
  type Auth = typeof import("@/server/servicos/auth");
  type Codigo = typeof import("@/server/servicos/codigo");
  type Vinculo = typeof import("@/server/servicos/vinculo");
  type Conta = typeof import("@/server/servicos/conta");
  type Pool = typeof import("@/server/db/pool").pool;

  let auth: Auth;
  let codigo: Codigo;
  let vinculo: Vinculo;
  let conta: Conta;
  let pool: Pool;

  const SENHA = "senha-segura-1";

  beforeAll(async () => {
    const nome = new URL(URL_TESTE!).pathname;
    if (!nome.includes("teste")) {
      throw new Error("DATABASE_URL_TESTE deve apontar para um banco cujo nome contém 'teste'");
    }
    process.env.DATABASE_URL = URL_TESTE;
    auth = await import("@/server/servicos/auth");
    codigo = await import("@/server/servicos/codigo");
    vinculo = await import("@/server/servicos/vinculo");
    conta = await import("@/server/servicos/conta");
    pool = (await import("@/server/db/pool")).pool;
  });

  beforeEach(async () => {
    await pool.query(`TRUNCATE sessao, tentativa_login, conclusao, exercicio, vinculo, codigo_convite, usuario RESTART IDENTITY CASCADE`);
  });

  afterAll(async () => {
    await pool?.end();
  });

  async function criar(username: string, tipo: "PERSONAL" | "ALUNO") {
    const r = await auth.cadastrar({ username, senha: SENHA, confirmarSenha: SENHA, tipo });
    if (!r.ok) throw new Error(`cadastro de ${username} falhou`);
    return { id: r.usuario.id, token: r.token };
  }

  async function contar(tabela: string, onde = "true", params: unknown[] = []): Promise<number> {
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${tabela} WHERE ${onde}`, params);
    return rows[0].n;
  }

  /** Personal com dois alunos vinculados, treino montado e conclusões. */
  async function cenario() {
    const carlos = await criar("carlos.lima", "PERSONAL");
    const ana = await criar("ana.silva", "ALUNO");
    const bruno = await criar("bruno.costa", "ALUNO");
    const cod = await codigo.obterCodigo(carlos.id);
    await vinculo.vincularPersonal(ana.id, cod);
    await vinculo.vincularPersonal(bruno.id, cod);
    await pool.query(
      `INSERT INTO exercicio (vinculo_id, dia_semana, ordem, nome, series, repeticoes)
       SELECT id, 1, 1, 'Supino', 3, '10' FROM vinculo`,
    );
    await pool.query(
      `INSERT INTO conclusao (aluno_id, data) VALUES ($1, '2026-12-21'), ($2, '2026-12-21'), ($2, '2026-12-14')`,
      [ana.id, bruno.id],
    );
    return { carlos, ana, bruno };
  }

  it("aluno exclui a conta: some o usuário, o vínculo, os exercícios, as conclusões e as sessões", async () => {
    const { carlos, ana, bruno } = await cenario();

    expect(await conta.excluirConta(ana.id, SENHA, "EXCLUIR")).toEqual({ ok: true });

    expect(await contar("usuario", "id = $1", [ana.id])).toBe(0);
    expect(await contar("vinculo", "aluno_id = $1", [ana.id])).toBe(0);
    expect(await contar("conclusao", "aluno_id = $1", [ana.id])).toBe(0);
    expect(await contar("sessao", "usuario_id = $1", [ana.id])).toBe(0);
    expect(await auth.usuarioDaSessao(ana.token)).toBeNull();

    // O personal e o outro aluno continuam intactos
    expect(await contar("vinculo", "aluno_id = $1", [bruno.id])).toBe(1);
    expect(await contar("conclusao", "aluno_id = $1", [bruno.id])).toBe(2);
    expect(await contar("exercicio")).toBe(1);
    expect(await auth.usuarioDaSessao(carlos.token)).toMatchObject({ username: "carlos.lima" });
  });

  it("personal exclui a conta: some o código, os vínculos, os treinos e o histórico dos alunos; os alunos ficam", async () => {
    const { carlos, ana, bruno } = await cenario();

    expect(await conta.excluirConta(carlos.id, SENHA, "excluir")).toEqual({ ok: true });

    expect(await contar("usuario", "id = $1", [carlos.id])).toBe(0);
    expect(await contar("codigo_convite")).toBe(0);
    expect(await contar("vinculo")).toBe(0);
    expect(await contar("exercicio")).toBe(0);
    expect(await contar("conclusao")).toBe(0);
    expect(await auth.usuarioDaSessao(carlos.token)).toBeNull();

    // Os alunos continuam com conta e sessão, e voltam para Vincular (sem personal)
    expect(await contar("usuario", "id IN ($1, $2)", [ana.id, bruno.id])).toBe(2);
    expect(await auth.usuarioDaSessao(ana.token)).toMatchObject({ username: "ana.silva" });
    expect(await vinculo.personalDoAluno(ana.id)).toBeNull();
  });

  it("o código do personal excluído não vincula mais ninguém", async () => {
    const carlos = await criar("carlos.lima", "PERSONAL");
    const ana = await criar("ana.silva", "ALUNO");
    const cod = await codigo.obterCodigo(carlos.id);
    await conta.excluirConta(carlos.id, SENHA, "EXCLUIR");
    expect(await vinculo.vincularPersonal(ana.id, cod)).toEqual({ ok: false, erro: "Código não encontrado." });
  });

  it("todas as sessões do usuário deixam de valer, não só a atual", async () => {
    const ana = await criar("ana.silva", "ALUNO");
    const outraSessao = await auth.entrar("ana.silva", SENHA, "10.0.0.2");
    if (!outraSessao.ok) throw new Error("login falhou");

    await conta.excluirConta(ana.id, SENHA, "EXCLUIR");

    expect(await auth.usuarioDaSessao(ana.token)).toBeNull();
    expect(await auth.usuarioDaSessao(outraSessao.token)).toBeNull();
  });

  it("depois de excluir, o nome de usuário fica livre e o login antigo não funciona", async () => {
    const ana = await criar("ana.silva", "ALUNO");
    await conta.excluirConta(ana.id, SENHA, "EXCLUIR");
    expect(await auth.entrar("ana.silva", SENHA, "10.0.0.3")).toMatchObject({ ok: false });
    expect((await auth.cadastrar({ username: "ana.silva", senha: SENHA, confirmarSenha: SENHA, tipo: "ALUNO" })).ok).toBe(true);
  });

  it("senha errada: 'Senha incorreta' no campo e nada é apagado", async () => {
    const ana = await criar("ana.silva", "ALUNO");
    const r = await conta.excluirConta(ana.id, "senha-errada", "EXCLUIR");
    expect(r).toEqual({ ok: false, erro: "Senha incorreta", campos: { senha: "Senha incorreta" } });
    expect(await contar("usuario", "id = $1", [ana.id])).toBe(1);
    expect(await auth.usuarioDaSessao(ana.token)).not.toBeNull();
  });

  it("confirmação aceita maiúsculas, minúsculas e espaços nas pontas; outro texto é recusado", async () => {
    expect(conta.confirmacaoValida(" excluir ")).toBe(true);
    expect(conta.confirmacaoValida("Excluir")).toBe(true);
    for (const texto of ["", "EXCLUI", "EXCLUIR!", "ex cluir", null, undefined]) {
      expect(conta.confirmacaoValida(texto)).toBe(false);
    }

    const ana = await criar("ana.silva", "ALUNO");
    const r = await conta.excluirConta(ana.id, SENHA, "sim");
    expect(r).toMatchObject({ ok: false, campos: { confirmacao: "Digite EXCLUIR para confirmar" } });
    expect(await contar("usuario")).toBe(1);
  });

  it("sem senha não exclui", async () => {
    const ana = await criar("ana.silva", "ALUNO");
    const r = await conta.excluirConta(ana.id, "", "EXCLUIR");
    expect(r).toMatchObject({ ok: false, campos: { senha: "Informe sua senha atual" } });
    expect(await contar("usuario")).toBe(1);
  });

  it("depois de 5 senhas erradas, bloqueia por um tempo, mesmo com a senha certa", async () => {
    const ana = await criar("ana.silva", "ALUNO");
    for (let i = 0; i < 5; i++) await conta.excluirConta(ana.id, "senha-errada", "EXCLUIR");
    expect(await conta.excluirConta(ana.id, SENHA, "EXCLUIR")).toEqual({
      ok: false,
      erro: "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
    });
    expect(await contar("usuario")).toBe(1);
  });
});
