import { expect, test } from "@playwright/test";
import { criarConta, entrarComo, limparBanco, montarTreino, vincular, type Conta } from "./ajuda";

// UC17 (copiar dia) e UC18 (copiar a semana de outro aluno), pela tela.

let carlos: Conta;
let ana: Conta;
let bruno: Conta;
let alheio: Conta;

test.beforeEach(async () => {
  await limparBanco();
  carlos = await criarConta("carlos.lima", "PERSONAL");
  const outro = await criarConta("outro.personal", "PERSONAL");
  ana = await criarConta("ana.silva", "ALUNO");
  bruno = await criarConta("bruno.costa", "ALUNO");
  alheio = await criarConta("aluno.alheio", "ALUNO");
  await vincular(carlos.id, ana.id);
  await vincular(carlos.id, bruno.id);
  await vincular(outro.id, alheio.id);
  await montarTreino(ana.id, { 1: ["Supino", "Remada"], 3: ["Corrida"] });
  await montarTreino(alheio.id, { 1: ["Do outro personal"] });
});

const nomesDoDia = (page: import("@playwright/test").Page) => page.locator("ol > li strong");

test("copiar a segunda para quarta e sexta, desfazer, copiar de novo e salvar", async ({ page, context }) => {
  await entrarComo(context, carlos);
  await page.goto(`/personal/alunos/${ana.id}?dia=1`);

  await page.getByRole("button", { name: "Copiar dia" }).click();
  const dialogo = page.getByRole("dialog", { name: "Copiar Segunda para" });
  await expect(dialogo.getByRole("button", { name: "Copiar", exact: true })).toBeDisabled();
  await dialogo.getByLabel(/Quarta/).check();
  await dialogo.getByLabel(/Sexta/).check();
  // Quarta já tem exercício: avisa que será substituído
  await expect(dialogo.getByText("Os exercícios de Quarta serão substituídos.", { exact: false })).toBeVisible();
  await dialogo.getByRole("button", { name: "Copiar", exact: true }).click();

  await expect(page.getByText("Segunda copiada para Quarta e Sexta.")).toBeVisible();
  await page.getByRole("button", { name: /^Qua:/ }).click();
  await expect(nomesDoDia(page)).toHaveText(["Supino", "Remada"]);

  // Desfazer volta a quarta como era
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(nomesDoDia(page)).toHaveText(["Corrida"]);
  await expect(page.getByText("Alterações não salvas")).toBeHidden();

  // Copia de novo e salva
  await page.getByRole("button", { name: /^Seg:/ }).click();
  await page.getByRole("button", { name: "Copiar dia" }).click();
  await page.getByRole("dialog", { name: "Copiar Segunda para" }).getByLabel(/Sexta/).check();
  await page.getByRole("dialog", { name: "Copiar Segunda para" }).getByRole("button", { name: "Copiar", exact: true }).click();
  await page.getByRole("button", { name: "Salvar treino" }).click();
  await expect(page.getByText("Treino salvo.")).toBeVisible();

  await page.goto(`/personal/alunos/${ana.id}?dia=5`);
  await expect(nomesDoDia(page)).toHaveText(["Supino", "Remada"]);
});

test("dia sem exercício não oferece Copiar dia", async ({ page, context }) => {
  await entrarComo(context, carlos);
  await page.goto(`/personal/alunos/${ana.id}?dia=2`);
  await expect(page.getByText("Descanso")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copiar dia" })).toHaveCount(0);
});

test("copiar a semana de ana para bruno e salvar; a semana de ana não muda", async ({ page, context }) => {
  await entrarComo(context, carlos);
  await page.goto(`/personal/alunos/${bruno.id}?dia=1`);
  await expect(page.getByText("bruno.costa ainda não tem treino.", { exact: false })).toBeVisible();

  await page.getByRole("button", { name: "Copiar semana de outro aluno" }).click();
  const dialogo = page.getByRole("dialog", { name: "Copiar a semana de outro aluno" });
  // Só aparecem alunos do próprio personal, com treino montado
  await expect(dialogo.getByRole("radio")).toHaveCount(1);
  await expect(dialogo.getByText("aluno.alheio")).toHaveCount(0);
  await dialogo.getByLabel("ana.silva").check();
  await dialogo.getByRole("button", { name: "Copiar semana" }).click();

  await expect(page.getByText("Semana de ana.silva copiada. Revise e salve o treino.")).toBeVisible();
  await expect(nomesDoDia(page)).toHaveText(["Supino", "Remada"]);
  await page.getByRole("button", { name: "Salvar treino" }).click();
  await expect(page.getByText("Treino salvo.")).toBeVisible();

  await page.goto(`/personal/alunos/${bruno.id}?dia=3`);
  await expect(nomesDoDia(page)).toHaveText(["Corrida"]);
  await page.goto(`/personal/alunos/${ana.id}?dia=1`);
  await expect(nomesDoDia(page)).toHaveText(["Supino", "Remada"]);
});

test("copiar semana avisa antes de substituir um treino que já existe", async ({ page, context }) => {
  await montarTreino(bruno.id, { 2: ["Bicicleta"] });
  await entrarComo(context, carlos);
  await page.goto(`/personal/alunos/${bruno.id}?dia=2`);
  await page.getByRole("button", { name: "Copiar semana de outro aluno" }).click();
  const dialogo = page.getByRole("dialog", { name: "Copiar a semana de outro aluno" });
  await expect(dialogo.getByText("O treino atual de bruno.costa será substituído", { exact: false })).toBeVisible();
  await dialogo.getByRole("button", { name: "Cancelar" }).click();
  await expect(nomesDoDia(page)).toHaveText(["Bicicleta"]);
});

test("sem outro aluno com treino, a opção de copiar semana não aparece", async ({ page, context }) => {
  await entrarComo(context, carlos);
  // Para ana, o único outro aluno (bruno) não tem treino
  await page.goto(`/personal/alunos/${ana.id}`);
  await expect(page.getByRole("button", { name: "Copiar semana de outro aluno" })).toHaveCount(0);
});
