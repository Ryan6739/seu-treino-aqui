import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { criarConta, entrarComo, limparBanco, vincular, type Conta } from "./ajuda";

// Revisão automática de acessibilidade (axe, regras WCAG 2.1 A e AA) nas telas principais,
// no celular e no desktop. Cobre rótulos, nomes de botões, estrutura e ARIA.
// Contraste de cor fica para quando houver o visual (hoje as telas não têm CSS).

let carlos: Conta;
let ana: Conta;
let caio: Conta;

test.beforeAll(async () => {
  await limparBanco();
  carlos = await criarConta("carlos.lima", "PERSONAL");
  ana = await criarConta("ana.silva", "ALUNO");
  caio = await criarConta("caio.alves", "ALUNO");
  await vincular(carlos.id, ana.id);
});

async function semViolacoes(pagina: Page) {
  const resultado = await new AxeBuilder({ page: pagina }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const violacoes = resultado.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
  expect(violacoes).toEqual([]);
}

const telas: { nome: string; conta: () => Conta | null; caminho: () => string }[] = [
  { nome: "Entrar", conta: () => null, caminho: () => "/login" },
  { nome: "Cadastrar", conta: () => null, caminho: () => "/cadastro" },
  { nome: "Meus alunos", conta: () => carlos, caminho: () => "/personal/alunos" },
  { nome: "Meu código", conta: () => carlos, caminho: () => "/personal/codigo" },
  { nome: "Treino do aluno", conta: () => carlos, caminho: () => `/personal/alunos/${ana.id}` },
  { nome: "Histórico do aluno", conta: () => carlos, caminho: () => `/personal/alunos/${ana.id}/historico` },
  { nome: "Vincular personal", conta: () => caio, caminho: () => "/aluno/vincular" },
  { nome: "Meu treino", conta: () => ana, caminho: () => "/aluno/treino" },
  { nome: "Perfil", conta: () => ana, caminho: () => "/perfil" },
  { nome: "Excluir conta", conta: () => ana, caminho: () => "/perfil/excluir" },
];

for (const tela of telas) {
  test(`acessibilidade: ${tela.nome}`, async ({ page, context }) => {
    await entrarComo(context, tela.conta());
    await page.goto(tela.caminho());
    await semViolacoes(page);
  });
}

test("acessibilidade: formulário de exercício aberto e com erros", async ({ page, context }) => {
  await entrarComo(context, carlos);
  await page.goto(`/personal/alunos/${ana.id}`);
  await page.getByRole("button", { name: "Adicionar exercício" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Salvar exercício" }).click();
  await expect(page.getByText("Informe o nome do exercício")).toBeVisible();
  await semViolacoes(page);
});

test("teclado: dá para montar um exercício só com o teclado", async ({ page, context }) => {
  await entrarComo(context, carlos);
  await page.goto(`/personal/alunos/${ana.id}`);
  await page.getByRole("button", { name: "Adicionar exercício" }).focus();
  await page.keyboard.press("Enter");
  // O foco vai direto para o nome
  await expect(page.getByLabel("Nome *")).toBeFocused();
  await page.keyboard.type("Supino");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Séries *")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.type("12");
  await page.keyboard.press("Enter"); // envia o formulário
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Supino", { exact: true })).toBeVisible();
  // Esc fecha o formulário sem salvar
  await page.getByRole("button", { name: "Adicionar exercício" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("acessibilidade: janelas de copiar dia e copiar semana", async ({ page, context }) => {
  const outro = await criarConta(`dani.${Date.now().toString(36)}`, "ALUNO");
  await vincular(carlos.id, outro.id);
  const { montarTreino } = await import("./ajuda");
  await montarTreino(outro.id, { 1: ["Supino"] });
  await montarTreino(ana.id, { 1: ["Remada"] });

  await entrarComo(context, carlos);
  await page.goto(`/personal/alunos/${ana.id}?dia=1`);
  await page.getByRole("button", { name: "Copiar dia" }).click();
  await page.getByRole("dialog", { name: "Copiar Segunda para" }).getByLabel(/Quarta/).check();
  await semViolacoes(page);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Copiar semana de outro aluno" }).click();
  await expect(page.getByRole("dialog", { name: "Copiar a semana de outro aluno" })).toBeVisible();
  await semViolacoes(page);
});
