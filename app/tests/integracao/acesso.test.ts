import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Usa um banco separado. Nunca rode contra o banco de produção.
const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe.skipIf(!URL_TESTE)("acesso (banco real)", () => {
  type Servicos = typeof import("@/server/servicos/auth");
  type Pool = typeof import("@/server/db/pool").pool;
  type Acesso = typeof import("@/server/repositorios/acesso");

  let auth: Servicos;
  let pool: Pool;
  let acesso: Acesso;
  const IP = "10.0.0.1";

  beforeAll(async () => {
    const nome = new URL(URL_TESTE!).pathname;
    if (!nome.includes("teste")) {
      throw new Error("DATABASE_URL_TESTE deve apontar para um banco cujo nome contém 'teste'");
    }
    process.env.DATABASE_URL = URL_TESTE;
    auth = await import("@/server/servicos/auth");
    pool = (await import("@/server/db/pool")).pool;
    acesso = await import("@/server/repositorios/acesso");
  });

  beforeEach(async () => {
    await pool.query(`TRUNCATE sessao, tentativa_login, conclusao, exercicio, vinculo, codigo_convite, usuario RESTART IDENTITY CASCADE`);
  });

  afterAll(async () => {
    await pool?.end();
  });

  const cadastro = (username = "maria", senha = "senha-segura-1", tipo: "PERSONAL" | "ALUNO" = "ALUNO") => ({
    username,
    senha,
    confirmarSenha: senha,
    tipo,
  });

  it("cadastra e abre sessão", async () => {
    const r = await auth.cadastrar(cadastro());
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.usuario.tipo).toBe("ALUNO");
      expect(await auth.usuarioDaSessao(r.token)).toMatchObject({ username: "maria" });
    }
  });

  it("recusa cadastro com nome já existente, sem diferenciar maiúsculas", async () => {
    await auth.cadastrar(cadastro("maria"));
    const r = await auth.cadastrar(cadastro("MARIA"));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.erro).toBe("Usuário já cadastrado");
      expect(r.campos?.username).toBe("Usuário já cadastrado");
    }
  });

  it("recusa senha curta e senhas que não conferem, sem gravar nada", async () => {
    const curta = await auth.cadastrar({ ...cadastro(), senha: "curta", confirmarSenha: "curta" });
    expect(curta.ok).toBe(false);

    const naoConfere = await auth.cadastrar({ ...cadastro(), confirmarSenha: "outra-senha-x" });
    expect(naoConfere.ok).toBe(false);
    if (!naoConfere.ok) expect(naoConfere.campos?.confirmarSenha).toBeDefined();

    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM usuario`);
    expect(rows[0].n).toBe(0);
  });

  it("login com senha errada é recusado com mensagem genérica", async () => {
    await auth.cadastrar(cadastro("joana"));
    const r = await auth.entrar("joana", "senha-errada", IP);
    expect(r).toMatchObject({ ok: false, erro: "Usuário ou senha incorretos" });
  });

  it("login com usuário inexistente recebe a mesma mensagem", async () => {
    const r = await auth.entrar("ninguem", "qualquer-coisa", IP);
    expect(r).toMatchObject({ ok: false, erro: "Usuário ou senha incorretos" });
  });

  it("login correto abre sessão", async () => {
    await auth.cadastrar(cadastro("pedro", "senha-segura-2", "PERSONAL"));
    const r = await auth.entrar("Pedro", "senha-segura-2", IP);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.usuario.tipo).toBe("PERSONAL");
  });

  it("bloqueia depois de 5 falhas em 15 minutos, mesmo com a senha certa (UC16)", async () => {
    await auth.cadastrar(cadastro("lucas", "senha-segura-3"));
    for (let i = 0; i < 5; i++) {
      await auth.entrar("lucas", "errada", IP);
    }
    const r = await auth.entrar("lucas", "senha-segura-3", IP);
    expect(r).toMatchObject({ ok: false, bloqueado: true, erro: "Muitas tentativas. Aguarde alguns minutos e tente de novo." });
  });

  it("o bloqueio é por usuário e IP: outro IP continua podendo entrar", async () => {
    await auth.cadastrar(cadastro("lucas", "senha-segura-3"));
    for (let i = 0; i < 5; i++) {
      await auth.entrar("lucas", "errada", IP);
    }
    const r = await auth.entrar("lucas", "senha-segura-3", "10.0.0.99");
    expect(r.ok).toBe(true);
  });

  it("falhas antigas (mais de 15 minutos) não contam mais", async () => {
    await auth.cadastrar(cadastro("rita", "senha-segura-4"));
    await pool.query(
      `INSERT INTO tentativa_login (chave, criado_em)
       SELECT 'rita|${IP}', now() - interval '20 minutes' FROM generate_series(1, 5)`,
    );
    const r = await auth.entrar("rita", "senha-segura-4", IP);
    expect(r.ok).toBe(true);
  });

  it("login correto limpa as falhas da chave", async () => {
    await auth.cadastrar(cadastro("tiago", "senha-segura-5"));
    await auth.entrar("tiago", "errada", IP);
    await auth.entrar("tiago", "senha-segura-5", IP);
    expect(await acesso.contarFalhasRecentes(`tiago|${IP}`)).toBe(0);
  });

  it("acesso sem sessão: token inexistente não identifica ninguém", async () => {
    expect(await auth.usuarioDaSessao("token-que-nao-existe")).toBeNull();
  });

  it("sessão expirada não identifica ninguém (UC15)", async () => {
    const r = await auth.cadastrar(cadastro("vera", "senha-segura-6"));
    if (!r.ok) throw new Error("cadastro falhou");
    await pool.query(`UPDATE sessao SET expira_em = now() - interval '1 minute'`);
    expect(await auth.usuarioDaSessao(r.token)).toBeNull();
  });

  it("sair apaga a sessão", async () => {
    const r = await auth.cadastrar(cadastro("nina", "senha-segura-7"));
    if (!r.ok) throw new Error("cadastro falhou");
    await auth.encerrarSessao(r.token);
    expect(await auth.usuarioDaSessao(r.token)).toBeNull();
  });

  it("a limpeza remove sessões expiradas e tentativas antigas, e mantém as válidas", async () => {
    const r = await auth.cadastrar(cadastro("otavio", "senha-segura-8"));
    if (!r.ok) throw new Error("cadastro falhou");
    await pool.query(`UPDATE sessao SET expira_em = now() - interval '1 minute'`);
    await auth.cadastrar(cadastro("paula", "senha-segura-9"));
    await pool.query(`INSERT INTO tentativa_login (chave, criado_em) VALUES ('x', now() - interval '2 days')`);

    const resultado = await auth.limparDadosVencidos();
    expect(resultado.sessoes).toBe(1);
    expect(resultado.tentativas).toBe(1);
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM sessao`);
    expect(rows[0].n).toBe(1);
  });
});
