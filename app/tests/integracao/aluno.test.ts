import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Fase 5: vincular (UC10), meu treino (UC11), concluir (UC12) e desvincular do personal (UC13).
// Usa um banco separado. Nunca rode contra o banco de produção.
const URL_TESTE = process.env.DATABASE_URL_TESTE;

describe.skipIf(!URL_TESTE)("área do aluno (banco real)", () => {
  type Auth = typeof import("@/server/servicos/auth");
  type Codigo = typeof import("@/server/servicos/codigo");
  type Vinculo = typeof import("@/server/servicos/vinculo");
  type Conclusao = typeof import("@/server/servicos/conclusao");
  type Pool = typeof import("@/server/db/pool").pool;

  let auth: Auth;
  let codigo: Codigo;
  let vinculo: Vinculo;
  let conclusao: Conclusao;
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
    conclusao = await import("@/server/servicos/conclusao");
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

  async function contar(tabela: string, onde = "true", params: unknown[] = []): Promise<number> {
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${tabela} WHERE ${onde}`, params);
    return rows[0].n;
  }

  /** Monta exercícios no vínculo do aluno nos dias informados (1 = segunda). */
  async function montarTreino(alunoId: string, dias: number[]): Promise<void> {
    for (const dia of dias) {
      await pool.query(
        `INSERT INTO exercicio (vinculo_id, dia_semana, ordem, nome, series, repeticoes)
         SELECT id, $2, 1, 'Supino', 3, '10' FROM vinculo WHERE aluno_id = $1`,
        [alunoId, dia],
      );
    }
  }

  let carlos: string;
  let ana: string;
  let codigoCarlos: string;

  beforeEach(async () => {
    carlos = await criar("carlos.lima", "PERSONAL");
    ana = await criar("ana.silva", "ALUNO");
    codigoCarlos = await codigo.obterCodigo(carlos);
  });

  // --- Vincular (UC10) ---

  it("consultar mostra o usuário do personal sem vincular ainda", async () => {
    expect(await vinculo.consultarCodigo(ana, codigoCarlos)).toEqual({ ok: true, personalUsername: "carlos.lima" });
    expect(await contar("vinculo")).toBe(0);
  });

  it("vincula com o código em minúsculas, sem hífen ou com espaços", async () => {
    const digitado = ` ${codigoCarlos.replace("-", "").toLowerCase()} `;
    expect(await vinculo.vincularPersonal(ana, digitado)).toEqual({ ok: true, personalUsername: "carlos.lima" });
    expect(await vinculo.personalDoAluno(ana)).toMatchObject({ personalId: carlos, personalUsername: "carlos.lima" });
  });

  it("código inexistente: 'Código não encontrado.'", async () => {
    const outroCodigo = codigoCarlos.startsWith("A") ? "BBBB-BBBB" : "AAAA-AAAA";
    expect(await vinculo.vincularPersonal(ana, outroCodigo)).toEqual({ ok: false, erro: "Código não encontrado." });
    expect(await contar("vinculo")).toBe(0);
  });

  it("formato errado e letras que não existem no código não chegam a consultar o banco", async () => {
    expect(await vinculo.consultarCodigo(ana, "K7QM-4XB")).toEqual({ ok: false, erro: vinculo.MSG_CODIGO_FORMATO });
    expect(await vinculo.consultarCodigo(ana, "K7QM-4XB0")).toEqual({ ok: false, erro: vinculo.MSG_CODIGO_AMBIGUO });
    expect(await vinculo.consultarCodigo(ana, null)).toEqual({ ok: false, erro: vinculo.MSG_CODIGO_FORMATO });
    expect(await contar("tentativa_login")).toBe(0);
  });

  it("A3: código regenerado não vincula ninguém; o novo vincula", async () => {
    const novo = await codigo.regenerarCodigo(carlos);
    expect(await vinculo.vincularPersonal(ana, codigoCarlos)).toEqual({ ok: false, erro: "Código não encontrado." });
    expect((await vinculo.vincularPersonal(ana, novo)).ok).toBe(true);
  });

  it("aluno já vinculado não vincula de novo, nem a outro personal", async () => {
    const outro = await criar("outro.personal", "PERSONAL");
    await vinculo.vincularPersonal(ana, codigoCarlos);

    const r = await vinculo.vincularPersonal(ana, await codigo.obterCodigo(outro));
    expect(r).toEqual({ ok: false, erro: vinculo.MSG_JA_VINCULADO });
    expect(await vinculo.personalDoAluno(ana)).toMatchObject({ personalId: carlos });
  });

  it("corrida: dois personais e um aluno ao mesmo tempo criam um só vínculo", async () => {
    const outro = await criar("outro.personal", "PERSONAL");
    const codigoOutro = await codigo.obterCodigo(outro);

    const resultados = await Promise.all([
      vinculo.vincularPersonal(ana, codigoCarlos),
      vinculo.vincularPersonal(ana, codigoOutro),
    ]);

    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    expect(resultados.find((r) => !r.ok)).toEqual({ ok: false, erro: vinculo.MSG_JA_VINCULADO });
    expect(await contar("vinculo", "aluno_id = $1", [ana])).toBe(1);
  });

  it("um personal não consegue se vincular como aluno (trigger do banco, A2)", async () => {
    const outro = await criar("outro.personal", "PERSONAL");
    await expect(vinculo.vincularPersonal(outro, codigoCarlos)).rejects.toThrow();
    expect(await contar("vinculo")).toBe(0);
  });

  it("depois de 10 códigos errados, bloqueia por um tempo, mesmo com o código certo", async () => {
    for (let i = 0; i < 10; i++) {
      await vinculo.consultarCodigo(ana, codigoCarlos.startsWith("A") ? "BBBB-BBBB" : "AAAA-AAAA");
    }
    expect(await vinculo.vincularPersonal(ana, codigoCarlos)).toEqual({ ok: false, erro: vinculo.MSG_MUITAS_TENTATIVAS });
    expect(await contar("vinculo")).toBe(0);
  });

  it("o bloqueio é por aluno: outro aluno continua vinculando", async () => {
    const bruno = await criar("bruno.costa", "ALUNO");
    for (let i = 0; i < 10; i++) {
      await vinculo.consultarCodigo(ana, codigoCarlos.startsWith("A") ? "BBBB-BBBB" : "AAAA-AAAA");
    }
    expect((await vinculo.vincularPersonal(bruno, codigoCarlos)).ok).toBe(true);
  });

  // --- Meu treino (UC11) ---

  it("aluno sem personal não tem treino", async () => {
    expect(await conclusao.carregarMeuTreino(ana)).toBeNull();
  });

  it("meu treino traz a semana, o dia de hoje e as conclusões da semana atual", async () => {
    await vinculo.vincularPersonal(ana, codigoCarlos);
    await montarTreino(ana, [1, 2, 4]);
    // Semana de 21/12 a 27/12/2026; 14/12 é da semana anterior
    await pool.query(`INSERT INTO conclusao (aluno_id, data) VALUES ($1, '2026-12-21'), ($1, '2026-12-14')`, [ana]);

    const t = await conclusao.carregarMeuTreino(ana, "2026-12-22");
    expect(t).toMatchObject({ personalUsername: "carlos.lima", hoje: 2, diasConcluidos: [1], concluidoHoje: false });
    expect(t?.semana.map((d) => d.length)).toEqual([1, 1, 0, 1, 0, 0, 0]);
  });

  // --- Concluir (UC12) ---

  it("conclui o treino de hoje e desfaz no mesmo dia", async () => {
    await vinculo.vincularPersonal(ana, codigoCarlos);
    await montarTreino(ana, [2]);

    expect(await conclusao.concluirHoje(ana, "2026-12-22")).toEqual({ ok: true });
    expect((await conclusao.carregarMeuTreino(ana, "2026-12-22"))?.concluidoHoje).toBe(true);

    expect(await conclusao.desfazerHoje(ana, "2026-12-22")).toEqual({ ok: true });
    expect((await conclusao.carregarMeuTreino(ana, "2026-12-22"))?.concluidoHoje).toBe(false);
  });

  it("concluir duas vezes não duplica", async () => {
    await vinculo.vincularPersonal(ana, codigoCarlos);
    await montarTreino(ana, [2]);
    await Promise.all([conclusao.concluirHoje(ana, "2026-12-22"), conclusao.concluirHoje(ana, "2026-12-22")]);
    expect(await contar("conclusao")).toBe(1);
  });

  it("desfazer apaga só o dia de hoje, nunca dias anteriores", async () => {
    await vinculo.vincularPersonal(ana, codigoCarlos);
    await pool.query(`INSERT INTO conclusao (aluno_id, data) VALUES ($1, '2026-12-21')`, [ana]);
    await conclusao.desfazerHoje(ana, "2026-12-22");
    expect(await contar("conclusao")).toBe(1);
  });

  it("dia de descanso não tem o que concluir", async () => {
    await vinculo.vincularPersonal(ana, codigoCarlos);
    await montarTreino(ana, [1]);
    expect(await conclusao.concluirHoje(ana, "2026-12-22")).toEqual({ ok: false, erro: conclusao.MSG_DIA_DE_DESCANSO });
    expect(await contar("conclusao")).toBe(0);
  });

  it("aluno sem personal não conclui", async () => {
    expect(await conclusao.concluirHoje(ana, "2026-12-22")).toEqual({ ok: false, erro: vinculo.MSG_SEM_PERSONAL });
  });

  it("a marcação é por data: na semana seguinte o dia volta a ficar pendente", async () => {
    await vinculo.vincularPersonal(ana, codigoCarlos);
    await montarTreino(ana, [2]);
    await conclusao.concluirHoje(ana, "2026-12-22");
    const semanaSeguinte = await conclusao.carregarMeuTreino(ana, "2026-12-29");
    expect(semanaSeguinte).toMatchObject({ diasConcluidos: [], concluidoHoje: false });
  });

  it("sem data, o servidor usa o dia de hoje em São Paulo", async () => {
    await vinculo.vincularPersonal(ana, codigoCarlos);
    await montarTreino(ana, [1, 2, 3, 4, 5, 6, 7]);
    await conclusao.concluirHoje(ana);
    const { rows } = await pool.query(`SELECT to_char(data, 'YYYY-MM-DD') AS data FROM conclusao`);
    const { hojeSP } = await import("@/lib/datas");
    expect(rows[0].data).toBe(hojeSP());
  });

  // --- Desvincular do personal (UC13) ---

  it("desvincular apaga o vínculo, os exercícios e as conclusões, e permite vincular de novo", async () => {
    await vinculo.vincularPersonal(ana, codigoCarlos);
    await montarTreino(ana, [2]);
    await conclusao.concluirHoje(ana, "2026-12-22");

    expect(await vinculo.desvincularPersonal(ana)).toEqual({ ok: true, username: "carlos.lima" });
    expect(await contar("vinculo")).toBe(0);
    expect(await contar("exercicio")).toBe(0);
    expect(await contar("conclusao")).toBe(0);
    expect(await vinculo.personalDoAluno(ana)).toBeNull();

    expect((await vinculo.vincularPersonal(ana, codigoCarlos)).ok).toBe(true);
  });

  it("desvincular sem personal avisa e não apaga nada", async () => {
    const bruno = await criar("bruno.costa", "ALUNO");
    await vinculo.vincularPersonal(bruno, codigoCarlos);
    expect(await vinculo.desvincularPersonal(ana)).toEqual({ ok: false, erro: vinculo.MSG_SEM_PERSONAL });
    expect(await contar("vinculo")).toBe(1);
  });

  it("concluir e desvincular ao mesmo tempo não deixam conclusão órfã", async () => {
    await vinculo.vincularPersonal(ana, codigoCarlos);
    await montarTreino(ana, [2]);
    await Promise.all([conclusao.concluirHoje(ana, "2026-12-22"), vinculo.desvincularPersonal(ana)]);
    expect(await contar("vinculo")).toBe(0);
    expect(await contar("conclusao")).toBe(0);
  });
});
