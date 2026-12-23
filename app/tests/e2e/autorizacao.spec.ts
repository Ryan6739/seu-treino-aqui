import { createHash } from "node:crypto";
import { Client } from "pg";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { criarConta, entrarComo, limparBanco, vincular, type Conta } from "./ajuda";

// Matriz de autorização (architecturem.md, seção 5), testada por HTTP contra o app rodando.
// As ações de servidor são cobertas por tests/unit/acoes-protegidas.test.ts e pelos testes de integração.

// Só precisa rodar uma vez (não depende do tamanho da tela)
test.skip(({ isMobile }) => isMobile, "matriz de autorização roda só no projeto desktop");

let carlos: Conta; // personal
let outro: Conta; // outro personal
let ana: Conta; // aluna de carlos
let bruno: Conta; // aluno do outro personal
let semPersonal: Conta; // aluno sem vínculo

test.beforeAll(async () => {
  await limparBanco();
  carlos = await criarConta("carlos.lima", "PERSONAL");
  outro = await criarConta("outro.personal", "PERSONAL");
  ana = await criarConta("ana.silva", "ALUNO");
  bruno = await criarConta("bruno.costa", "ALUNO");
  semPersonal = await criarConta("caio.alves", "ALUNO");
  await vincular(carlos.id, ana.id);
  await vincular(outro.id, bruno.id);
});

/** GET sem seguir redirecionamentos, com o cookie de sessão da conta (ou nenhum). */
async function pedir(request: APIRequestContext, caminho: string, cookie?: string) {
  const resposta = await request.get(caminho, {
    maxRedirects: 0,
    headers: cookie ? { cookie: `sessao=${cookie}` } : {},
  });
  // O React separa pedaços de texto com <!-- -->; tirar deixa o HTML comparável
  const corpo = (await resposta.text()).replaceAll("<!-- -->", "");
  return { status: resposta.status(), destino: resposta.headers()["location"] ?? "", corpo };
}

const ROTAS_PERSONAL = () => [
  "/personal",
  "/personal/alunos",
  "/personal/codigo",
  `/personal/alunos/${ana.id}`,
  `/personal/alunos/${ana.id}/historico`,
];

const ROTAS_ALUNO = ["/aluno", "/aluno/vincular", "/aluno/treino"];
const ROTAS_AMBOS = ["/perfil", "/perfil/excluir"];

test("visitante sem sessão é levado para Entrar, lembrando a tela pedida", async ({ request }) => {
  for (const rota of [...ROTAS_PERSONAL(), ...ROTAS_ALUNO, ...ROTAS_AMBOS]) {
    const r = await pedir(request, rota);
    expect(r.status, rota).toBe(307);
    expect(r.destino, rota).toBe(`/login?voltar=${encodeURIComponent(rota)}`);
  }
});

test("cookie inventado não identifica ninguém", async ({ request }) => {
  for (const rota of [...ROTAS_PERSONAL(), ...ROTAS_ALUNO, ...ROTAS_AMBOS]) {
    const r = await pedir(request, rota, "token-inventado");
    expect(r.status, rota).toBe(307);
    expect(r.destino, rota).toMatch(/^\/login\?motivo=expirada/);
  }
});

test("sessão expirada leva para Entrar com o aviso (UC15)", async ({ request }) => {
  const conta = await criarConta("vera.expirada", "ALUNO");
  const c = new Client({ connectionString: process.env.DATABASE_URL_TESTE });
  await c.connect();
  await c.query(`UPDATE sessao SET expira_em = now() - interval '1 minute' WHERE token_hash = $1`, [
    createHash("sha256").update(conta.token).digest("hex"),
  ]);
  await c.end();

  const r = await pedir(request, "/aluno/treino", conta.token);
  expect(r.destino).toBe(`/login?motivo=expirada&voltar=${encodeURIComponent("/aluno/treino")}`);
});

test("aluno não abre nenhuma tela do personal", async ({ request }) => {
  for (const rota of ROTAS_PERSONAL()) {
    const r = await pedir(request, rota, ana.token);
    expect(r.status, rota).toBe(307);
    expect(r.destino, rota).toBe("/aluno");
  }
});

test("personal não abre nenhuma tela do aluno", async ({ request }) => {
  for (const rota of ROTAS_ALUNO) {
    const r = await pedir(request, rota, carlos.token);
    expect(r.status, rota).toBe(307);
    expect(r.destino, rota).toBe("/personal");
  }
});

test("os dois tipos abrem o Perfil", async ({ request }) => {
  for (const conta of [carlos, ana]) {
    for (const rota of ROTAS_AMBOS) {
      const r = await pedir(request, rota, conta.token);
      expect(r.status, `${conta.username} ${rota}`).toBe(200);
    }
    expect((await pedir(request, "/perfil", conta.token)).corpo).toContain(`<strong>${conta.username}</strong>`);
  }
});

test("IDOR: personal não vê treino nem histórico de aluno de outro personal", async ({ request }) => {
  for (const rota of [`/personal/alunos/${bruno.id}`, `/personal/alunos/${bruno.id}/historico`]) {
    const r = await pedir(request, rota, carlos.token);
    expect(r.status, rota).toBe(404);
    expect(r.corpo, rota).not.toContain("bruno.costa");
  }
});

test("IDOR: personal não vê aluno sem vínculo nem ids inventados", async ({ request }) => {
  for (const id of [semPersonal.id, outro.id, carlos.id, "999999", "abc", "1%20OR%201=1"]) {
    const r = await pedir(request, `/personal/alunos/${id}`, carlos.token);
    expect(r.status, id).toBe(404);
    expect(r.corpo, id).not.toContain("Treino de");
  }
});

test("o dono do vínculo vê o treino e o histórico do aluno", async ({ request }) => {
  const treino = await pedir(request, `/personal/alunos/${ana.id}`, carlos.token);
  expect(treino.status).toBe(200);
  expect(treino.corpo).toContain("<h1>Treino de ana.silva</h1>");
  const historico = await pedir(request, `/personal/alunos/${ana.id}/historico`, carlos.token);
  expect(historico.corpo).toContain("Histórico de ana.silva");
});

test("a lista de alunos mostra só os alunos do próprio personal", async ({ request }) => {
  const r = await pedir(request, "/personal/alunos", carlos.token);
  expect(r.corpo).toContain("ana.silva");
  expect(r.corpo).not.toContain("bruno.costa");
  expect(r.corpo).not.toContain("caio.alves");
});

test("aluno sem personal só chega em Vincular; aluno com personal não volta para Vincular", async ({ request }) => {
  expect((await pedir(request, "/aluno/treino", semPersonal.token)).destino).toBe("/aluno/vincular");
  expect((await pedir(request, "/aluno/vincular", ana.token)).destino).toBe("/aluno/treino");
});

test("Entrar e Cadastrar não aceitam voltar para outro site", async ({ request }) => {
  for (const voltar of ["https://site-malicioso.com", "//site-malicioso.com", "/\\site-malicioso.com"]) {
    const r = await pedir(request, `/login?voltar=${encodeURIComponent(voltar)}`, ana.token);
    expect(r.destino, voltar).toBe("/aluno");
  }
});

test("cabeçalhos de segurança em todas as respostas", async ({ request }) => {
  const resposta = await request.get("/login");
  const h = resposta.headers();
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("object-src 'none'");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("no navegador, aluno de outro personal aparece como 'Aluno não encontrado'", async ({ page, context }) => {
  await entrarComo(context, carlos);
  const resposta = await page.goto(`/personal/alunos/${bruno.id}`);
  expect(resposta?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Aluno não encontrado" })).toBeVisible();
  await expect(page.getByText("bruno.costa")).toHaveCount(0);
});
