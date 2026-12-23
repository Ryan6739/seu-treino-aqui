import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Exercicio, Semana } from "@/lib/exercicio";

// Fase 10 — UC19: marcar exercícios feitos durante o treino (progresso, não conclusão).
// Usa um banco separado. Nunca rode contra o banco de produção.
const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe.skipIf(!URL_TESTE)("marcar exercícios feitos (banco real)", () => {
  type Auth = typeof import("@/server/servicos/auth");
  type Codigo = typeof import("@/server/servicos/codigo");
  type Vinculo = typeof import("@/server/servicos/vinculo");
  type Conclusao = typeof import("@/server/servicos/conclusao");
  type Treino = typeof import("@/server/servicos/treino");
  type Conta = typeof import("@/server/servicos/conta");
  type Pool = typeof import("@/server/db/pool").pool;

  let auth: Auth;
  let codigo: Codigo;
  let vinculo: Vinculo;
  let conclusao: Conclusao;
  let treino: Treino;
  let conta: Conta;
  let pool: Pool;

  const HOJE = "2026-12-22"; // terça (dia 2)
  const OUTRO_DIA = "2026-12-23"; // quarta (dia 3)

  beforeAll(async () => {
    const nome = new URL(URL_TESTE!).pathname;
    if (!nome.includes("teste")) {
      throw new Error("DATABASE_URL_TESTE deve apontar para um banco cujo nome contém 'teste'");
    }
    process.env.DATABASE_URL = URL_TESTE;
    auth = await import("@/server/servicos/auth");
    codigo = await import("@/server/servicos/codigo");
    vinculo = await import("@/server/servicos/vinculo");
    conclusao = await import("@/server/servicos/conclusao");
    treino = await import("@/server/servicos/treino");
    conta = await import("@/server/servicos/conta");
    pool = (await import("@/server/db/pool")).pool;
  });

  beforeEach(async () => {
    await pool.query(`TRUNCATE progresso_exercicio, sessao, tentativa_login, conclusao, exercicio, vinculo, codigo_convite, usuario RESTART IDENTITY CASCADE`);
  });

  afterAll(async () => {
    await pool?.end();
  });

  const SENHA = "senha-segura-1";
  async function criar(username: string, tipo: "PERSONAL" | "ALUNO"): Promise<string> {
    const r = await auth.cadastrar({ username, senha: SENHA, confirmarSenha: SENHA, tipo });
    if (!r.ok) throw new Error(`cadastro de ${username} falhou`);
    return r.usuario.id;
  }
  const ex = (nome: string): Exercicio => ({ nome, series: 3, repeticoes: "10", cargaKg: null, descansoSeg: null, observacao: null });
  const vazia = (): Semana => [[], [], [], [], [], [], []];

  async function contar(tabela: string, onde = "true", params: unknown[] = []): Promise<number> {
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${tabela} WHERE ${onde}`, params);
    return rows[0].n;
  }

  let carlos: string;
  let ana: string;
  let semana: Semana;

  beforeEach(async () => {
    carlos = await criar("carlos.lima", "PERSONAL");
    ana = await criar("ana.silva", "ALUNO");
    await vinculo.vincularPersonal(ana, await codigo.obterCodigo(carlos));
    semana = vazia();
    semana[1] = [ex("Supino"), ex("Remada"), ex("Rosca")]; // terça
    const atual = await treino.carregarTreino(carlos, ana);
    await treino.salvarTreino(carlos, ana, semana, atual!.versao);
  });

  it("marca e desmarca; marcar de novo não duplica", async () => {
    expect(await conclusao.marcarExercicio(ana, 2, 1, true, HOJE)).toEqual({ ok: true });
    expect(await conclusao.marcarExercicio(ana, 2, 1, true, HOJE)).toEqual({ ok: true });
    expect(await contar("progresso_exercicio")).toBe(1);

    expect((await conclusao.carregarMeuTreino(ana, HOJE))?.feitosHoje).toEqual([1]);

    await conclusao.marcarExercicio(ana, 2, 1, false, HOJE);
    expect((await conclusao.carregarMeuTreino(ana, HOJE))?.feitosHoje).toEqual([]);
  });

  it("marcar exercício não conclui o dia (UC12 continua separada)", async () => {
    await conclusao.marcarExercicio(ana, 2, 1, true, HOJE);
    await conclusao.marcarExercicio(ana, 2, 2, true, HOJE);
    await conclusao.marcarExercicio(ana, 2, 3, true, HOJE);
    const t = await conclusao.carregarMeuTreino(ana, HOJE);
    expect(t?.feitosHoje).toEqual([1, 2, 3]);
    expect(t?.concluidoHoje).toBe(false);
    expect(await contar("conclusao")).toBe(0);
  });

  it("só marca exercícios do dia de hoje", async () => {
    expect(await conclusao.marcarExercicio(ana, 3, 1, true, HOJE)).toEqual({ ok: false, erro: conclusao.MSG_SO_HOJE });
    expect(await contar("progresso_exercicio")).toBe(0);
  });

  it("posição que não existe é recusada", async () => {
    expect(await conclusao.marcarExercicio(ana, 2, 9, true, HOJE)).toEqual({ ok: false, erro: conclusao.MSG_EXERCICIO_NAO_EXISTE });
  });

  it("aluno sem personal não marca nada", async () => {
    const sozinho = await criar("caio.alves", "ALUNO");
    expect(await conclusao.marcarExercicio(sozinho, 2, 1, true, HOJE)).toEqual({ ok: false, erro: vinculo.MSG_SEM_PERSONAL });
  });

  it("marcações são por data: no dia seguinte, nada fica marcado", async () => {
    await conclusao.marcarExercicio(ana, 2, 1, true, HOJE);
    expect((await conclusao.carregarMeuTreino(ana, OUTRO_DIA))?.feitosHoje).toEqual([]);
  });

  it("se o personal troca um exercício, a marcação dele some e as outras ficam", async () => {
    await conclusao.marcarExercicio(ana, 2, 1, true, HOJE); // Supino
    await conclusao.marcarExercicio(ana, 2, 2, true, HOJE); // Remada

    const nova = structuredClone(semana);
    nova[1][0] = ex("Supino inclinado"); // troca só o primeiro
    const atual = await treino.carregarTreino(carlos, ana);
    await treino.salvarTreino(carlos, ana, nova, atual!.versao);

    expect((await conclusao.carregarMeuTreino(ana, HOJE))?.feitosHoje).toEqual([2]);
  });

  it("se o personal reordena, a marcação não passa para o exercício que ficou na posição", async () => {
    await conclusao.marcarExercicio(ana, 2, 1, true, HOJE); // Supino
    const nova = structuredClone(semana);
    nova[1] = [ex("Remada"), ex("Supino"), ex("Rosca")]; // Supino foi para a posição 2
    const atual = await treino.carregarTreino(carlos, ana);
    await treino.salvarTreino(carlos, ana, nova, atual!.versao);
    // Na posição 1 agora está Remada: a marcação (era Supino) não vale
    expect((await conclusao.carregarMeuTreino(ana, HOJE))?.feitosHoje).toEqual([]);
  });

  it("desvincular pelo personal apaga as marcações do aluno", async () => {
    await conclusao.marcarExercicio(ana, 2, 1, true, HOJE);
    await vinculo.desvincularAluno(carlos, ana);
    expect(await contar("progresso_exercicio")).toBe(0);
  });

  it("desvincular pelo aluno apaga as marcações", async () => {
    await conclusao.marcarExercicio(ana, 2, 1, true, HOJE);
    await vinculo.desvincularPersonal(ana);
    expect(await contar("progresso_exercicio")).toBe(0);
  });

  it("o personal excluir a conta apaga as marcações dos alunos dele", async () => {
    await conclusao.marcarExercicio(ana, 2, 1, true, HOJE);
    expect(await conta.excluirConta(carlos, SENHA, "EXCLUIR")).toEqual({ ok: true });
    expect(await contar("progresso_exercicio")).toBe(0);
  });

  it("excluir a conta do aluno apaga as marcações dele", async () => {
    await conclusao.marcarExercicio(ana, 2, 1, true, HOJE);
    expect(await conta.excluirConta(ana, SENHA, "EXCLUIR")).toEqual({ ok: true });
    expect(await contar("progresso_exercicio")).toBe(0);
  });
});
