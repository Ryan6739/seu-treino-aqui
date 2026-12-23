import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Exercicio, Semana } from "@/lib/exercicio";

// Fase 4: montagem do treino (UC08) e histórico (UC09).
// Usa um banco separado. Nunca rode contra o banco de produção.
const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe.skipIf(!URL_TESTE)("montagem do treino (banco real)", () => {
  type Treino = typeof import("@/server/servicos/treino");
  type Pool = typeof import("@/server/db/pool").pool;

  let treino: Treino;
  let pool: Pool;

  beforeAll(async () => {
    const nome = new URL(URL_TESTE!).pathname;
    if (!nome.includes("teste")) {
      throw new Error("DATABASE_URL_TESTE deve apontar para um banco cujo nome contém 'teste'");
    }
    process.env.DATABASE_URL = URL_TESTE;
    treino = await import("@/server/servicos/treino");
    pool = (await import("@/server/db/pool")).pool;
  });

  beforeEach(async () => {
    await pool.query(`TRUNCATE sessao, tentativa_login, conclusao, exercicio, vinculo, codigo_convite, usuario RESTART IDENTITY CASCADE`);
  });

  afterAll(async () => {
    await pool?.end();
  });

  async function usuario(username: string, tipo: "PERSONAL" | "ALUNO"): Promise<string> {
    const { rows } = await pool.query(
      `INSERT INTO usuario (username, senha_hash, tipo) VALUES ($1, 'x', $2) RETURNING id`,
      [username, tipo],
    );
    return String(rows[0].id);
  }

  async function vincular(personalId: string, alunoId: string): Promise<void> {
    await pool.query(`INSERT INTO vinculo (personal_id, aluno_id) VALUES ($1, $2)`, [personalId, alunoId]);
  }

  const ex = (nome: string, extra: Partial<Exercicio> = {}): Exercicio => ({
    nome,
    series: 3,
    repeticoes: "10-12",
    cargaKg: null,
    descansoSeg: null,
    observacao: null,
    ...extra,
  });

  const vazia = (): Semana => [[], [], [], [], [], [], []];

  /** Carrega, troca a semana e salva, como o editor faz. */
  async function salvar(personal: string, aluno: string, semana: Semana) {
    const atual = await treino.carregarTreino(personal, aluno);
    if (!atual) throw new Error("aluno não encontrado");
    return treino.salvarTreino(personal, aluno, semana, atual.versao);
  }

  let carlos: string;
  let outro: string;
  let ana: string;
  let bruno: string;

  beforeEach(async () => {
    carlos = await usuario("carlos.lima", "PERSONAL");
    outro = await usuario("outro.personal", "PERSONAL");
    ana = await usuario("ana.silva", "ALUNO");
    bruno = await usuario("bruno.costa", "ALUNO");
    await vincular(carlos, ana);
    await vincular(outro, bruno);
  });

  it("aluno sem treino carrega a semana vazia, com o dia de hoje", async () => {
    const t = await treino.carregarTreino(carlos, ana, "2026-12-22");
    expect(t).toMatchObject({ username: "ana.silva", semana: vazia(), hoje: 2, diasConcluidos: [] });
  });

  it("salva uma semana completa, com todos os campos, na ordem informada", async () => {
    const semana = vazia();
    semana[0] = [
      ex("Supino reto", { series: 4, cargaKg: 40, descansoSeg: 90, observacao: "Desça em 2 segundos" }),
      ex("Remada curvada", { cargaKg: 12.5 }),
    ];
    semana[2] = [ex("Agachamento", { repeticoes: "até a falha" })];
    semana[4] = [ex("Prancha", { series: 3, repeticoes: "45 s" })];

    const r = await salvar(carlos, ana, semana);
    expect(r.ok).toBe(true);

    const t = await treino.carregarTreino(carlos, ana);
    expect(t?.semana).toEqual(semana);

    const { rows } = await pool.query(`SELECT dia_semana, ordem, nome FROM exercicio ORDER BY dia_semana, ordem`);
    expect(rows).toEqual([
      { dia_semana: 1, ordem: 1, nome: "Supino reto" },
      { dia_semana: 1, ordem: 2, nome: "Remada curvada" },
      { dia_semana: 3, ordem: 1, nome: "Agachamento" },
      { dia_semana: 5, ordem: 1, nome: "Prancha" },
    ]);
  });

  it("reordena os exercícios de um dia sem afetar outros dias nem outros alunos", async () => {
    // Bruno é de outro personal e tem o mesmo dia montado
    const semanaBruno = vazia();
    semanaBruno[0] = [ex("B1"), ex("B2")];
    await salvar(outro, bruno, semanaBruno);

    const semana = vazia();
    semana[0] = [ex("A"), ex("B"), ex("C")];
    semana[1] = [ex("Terça 1"), ex("Terça 2")];
    await salvar(carlos, ana, semana);

    const reordenada = structuredClone(semana);
    reordenada[0] = [ex("C"), ex("A"), ex("B")];
    const r = await salvar(carlos, ana, reordenada);
    expect(r.ok).toBe(true);

    expect((await treino.carregarTreino(carlos, ana))?.semana).toEqual(reordenada);
    expect((await treino.carregarTreino(outro, bruno))?.semana).toEqual(semanaBruno);
  });

  it("editar e remover: salvar uma semana menor apaga o que saiu", async () => {
    const semana = vazia();
    semana[0] = [ex("Supino"), ex("Remada")];
    await salvar(carlos, ana, semana);

    const editada = vazia();
    editada[0] = [ex("Supino inclinado", { cargaKg: 30 })];
    await salvar(carlos, ana, editada);

    expect((await treino.carregarTreino(carlos, ana))?.semana).toEqual(editada);
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM exercicio`);
    expect(rows[0].n).toBe(1);
  });

  it("devolve a semana salva e uma versão nova", async () => {
    const semana = vazia();
    semana[3] = [ex("Rosca")];
    const antes = await treino.carregarTreino(carlos, ana);
    const r = await treino.salvarTreino(carlos, ana, semana, antes!.versao);
    expect(r.ok && r.semana).toEqual(semana);
    expect(r.ok && r.versao).not.toBe(antes!.versao);
  });

  // --- Validação (A5) ---

  it("recusa exercício inválido e não muda nada no banco", async () => {
    const semana = vazia();
    semana[0] = [ex("Supino")];
    await salvar(carlos, ana, semana);

    const invalida = vazia();
    invalida[1] = [ex("Ok"), ex("   ", { series: 0, cargaKg: -1, descansoSeg: -5 })];
    const r = await salvar(carlos, ana, invalida);

    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.erro).toBe("Revise os exercícios destacados.");
      expect(r.problemas).toEqual(
        expect.arrayContaining([
          { dia: 2, posicao: 2, mensagem: "Informe o nome do exercício" },
          { dia: 2, posicao: 2, mensagem: "Informe quantas séries (1 ou mais)" },
          { dia: 2, posicao: 2, mensagem: "A carga não pode ser negativa" },
          { dia: 2, posicao: 2, mensagem: "O descanso não pode ser negativo" },
        ]),
      );
    }
    expect((await treino.carregarTreino(carlos, ana))?.semana).toEqual(semana);
  });

  it("recusa formato errado vindo do navegador (sem 7 dias, tipos trocados)", async () => {
    const versao = (await treino.carregarTreino(carlos, ana))!.versao;
    for (const entrada of [null, "texto", [[], []], vazia().map(() => [{ nome: "X", series: "3", repeticoes: "10" }])]) {
      const r = await treino.salvarTreino(carlos, ana, entrada, versao);
      expect(r.ok).toBe(false);
    }
  });

  // --- Autorização (IDOR) ---

  it("personal não lê nem edita o treino de aluno de outro personal", async () => {
    const semanaBruno = vazia();
    semanaBruno[0] = [ex("Do outro personal")];
    await salvar(outro, bruno, semanaBruno);
    const versaoBruno = (await treino.carregarTreino(outro, bruno))!.versao;

    expect(await treino.carregarTreino(carlos, bruno)).toBeNull();

    const ataque = vazia();
    ataque[0] = [ex("Invadido")];
    const r = await treino.salvarTreino(carlos, bruno, ataque, versaoBruno);
    expect(r).toEqual({ ok: false, erro: "Aluno não encontrado." });

    expect((await treino.carregarTreino(outro, bruno))?.semana).toEqual(semanaBruno);
  });

  it("id de aluno inválido é tratado como inexistente", async () => {
    for (const id of ["abc", "1; DROP TABLE exercicio", "", null, 7]) {
      expect(await treino.carregarTreino(carlos, id)).toBeNull();
      expect((await treino.salvarTreino(carlos, id, vazia(), "x")).ok).toBe(false);
    }
  });

  it("aluno desvinculado deixa de ser acessível", async () => {
    await pool.query(`DELETE FROM vinculo WHERE aluno_id = $1`, [ana]);
    expect(await treino.carregarTreino(carlos, ana)).toBeNull();
  });

  // --- Conflito de versão ---

  it("recusa salvar por cima de uma alteração feita em outra aba", async () => {
    const aba1 = await treino.carregarTreino(carlos, ana);
    const aba2 = await treino.carregarTreino(carlos, ana);

    const s1 = vazia();
    s1[0] = [ex("Da aba 1")];
    expect((await treino.salvarTreino(carlos, ana, s1, aba1!.versao)).ok).toBe(true);

    const s2 = vazia();
    s2[0] = [ex("Da aba 2")];
    const r = await treino.salvarTreino(carlos, ana, s2, aba2!.versao);
    expect(r).toMatchObject({ ok: false, conflito: true });
    expect((await treino.carregarTreino(carlos, ana))?.semana).toEqual(s1);
  });

  it("dois salvamentos simultâneos com a mesma versão: só um vence, sem misturar", async () => {
    const base = (await treino.carregarTreino(carlos, ana))!.versao;
    const s1 = vazia();
    s1[0] = [ex("Um"), ex("Dois")];
    const s2 = vazia();
    s2[0] = [ex("Três")];

    const resultados = await Promise.all([
      treino.salvarTreino(carlos, ana, s1, base),
      treino.salvarTreino(carlos, ana, s2, base),
    ]);
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    const final = (await treino.carregarTreino(carlos, ana))?.semana;
    expect([s1, s2]).toContainEqual(final);
  });

  // --- Resumo da semana e histórico (UC09) ---

  it("o treino traz os dias concluídos da semana atual", async () => {
    // Semana de 21/12 (segunda) a 27/12; 14/12 é da semana anterior
    await pool.query(
      `INSERT INTO conclusao (aluno_id, data) VALUES ($1, '2026-12-23'), ($1, '2026-12-21'), ($1, '2026-12-14')`,
      [ana],
    );
    const t = await treino.carregarTreino(carlos, ana, "2026-12-24");
    expect(t?.diasConcluidos).toEqual([1, 3]);
  });

  it("histórico: semana atual e semanas anteriores agrupadas, da mais recente para a mais antiga", async () => {
    await pool.query(
      `INSERT INTO conclusao (aluno_id, data)
       VALUES ($1, '2026-12-22'), ($1, '2026-12-16'), ($1, '2026-12-14'), ($1, '2026-11-30')`,
      [ana],
    );
    const h = await treino.carregarHistorico(carlos, ana, 8, "2026-12-23");

    expect(h?.semanaAtual).toEqual({ inicio: "2026-12-21", fim: "2026-12-27", datas: ["2026-12-22"] });
    expect(h?.anteriores).toEqual([
      { inicio: "2026-12-14", fim: "2026-12-20", datas: ["2026-12-14", "2026-12-16"] },
      { inicio: "2026-11-30", fim: "2026-12-06", datas: ["2026-11-30"] },
    ]);
    expect(h?.temMais).toBe(false);
  });

  it("histórico mostra 8 semanas e avisa quando há mais antigas", async () => {
    // 10 semanas seguidas com uma conclusão na segunda-feira de cada uma
    await pool.query(
      `INSERT INTO conclusao (aluno_id, data)
       SELECT $1, (date '2026-12-14' - (n * 7)) FROM generate_series(0, 9) AS n`,
      [ana],
    );
    const h = await treino.carregarHistorico(carlos, ana, 8, "2026-12-23");
    expect(h?.anteriores).toHaveLength(8);
    expect(h?.temMais).toBe(true);

    const mais = await treino.carregarHistorico(carlos, ana, 16, "2026-12-23");
    expect(mais?.anteriores).toHaveLength(10);
    expect(mais?.temMais).toBe(false);
  });

  it("histórico de aluno de outro personal não é acessível", async () => {
    expect(await treino.carregarHistorico(carlos, bruno)).toBeNull();
  });
});
