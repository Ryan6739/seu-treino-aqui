import { expect, test } from "@playwright/test";
import { diaSemana, hojeSP } from "../../src/lib/datas";
import { criarConta, entrarComo, limparBanco, montarTreino, vincular, type Conta } from "./ajuda";

// UC19: marcar exercícios feitos no treino de hoje, pela tela.
// O dia usado é o de hoje (São Paulo), porque só o dia atual pode ser marcado.

let carlos: Conta;
let ana: Conta;
const hoje = diaSemana(hojeSP());

test.beforeEach(async () => {
  await limparBanco();
  carlos = await criarConta("carlos.lima", "PERSONAL");
  ana = await criarConta("ana.silva", "ALUNO");
  await vincular(carlos.id, ana.id);
  await montarTreino(ana.id, { [hoje]: ["Supino", "Remada", "Rosca"] });
});

test("aluno marca dois exercícios, recarrega, desmarca um", async ({ page, context }) => {
  await entrarComo(context, ana);
  await page.goto("/aluno/treino");
  await expect(page.getByText("0 de 3 exercícios feitos")).toBeVisible();

  await page.getByRole("listitem").filter({ hasText: "Supino" }).getByRole("button", { name: "Marcar como feito" }).click();
  await page.getByRole("listitem").filter({ hasText: "Rosca" }).getByRole("button", { name: "Marcar como feito" }).click();
  await expect(page.getByText("2 de 3 exercícios feitos")).toBeVisible();

  // Continua marcado depois de recarregar
  await page.reload();
  await expect(page.getByText("2 de 3 exercícios feitos")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Supino" }).getByRole("button", { name: "✔ Feito (desfazer)" })).toBeVisible();

  // Desmarca um
  await page.getByRole("listitem").filter({ hasText: "Rosca" }).getByRole("button", { name: "✔ Feito (desfazer)" }).click();
  await expect(page.getByText("1 de 3 exercícios feitos")).toBeVisible();

  // Marcar não conclui o dia: o botão de concluir continua disponível
  await expect(page.getByRole("button", { name: "Concluir treino" })).toBeVisible();
});

test("marcar não muda os dias concluídos da semana", async ({ page, context }) => {
  await entrarComo(context, ana);
  await page.goto("/aluno/treino");
  await page.getByRole("listitem").filter({ hasText: "Supino" }).getByRole("button", { name: "Marcar como feito" }).click();
  await expect(page.getByText("1 de 3 exercícios feitos")).toBeVisible();
  await expect(page.getByText("Esta semana: 0 de 1 dia")).toBeVisible();
});

test("se o personal troca o exercício marcado, a marcação deixa de valer", async ({ page, context }) => {
  await entrarComo(context, ana);
  await page.goto("/aluno/treino");
  await page.getByRole("listitem").filter({ hasText: "Supino" }).getByRole("button", { name: "Marcar como feito" }).click();
  await expect(page.getByText("1 de 3 exercícios feitos")).toBeVisible();

  // O personal troca o Supino por outro exercício, na mesma posição
  await entrarComo(context, carlos);
  await page.goto(`/personal/alunos/${ana.id}?dia=${hoje}`);
  await page.getByRole("button", { name: "Editar Supino" }).click();
  const dialogo = page.getByRole("dialog");
  await dialogo.getByLabel("Nome *").fill("Supino inclinado");
  await dialogo.getByRole("button", { name: "Salvar exercício" }).click();
  await page.getByRole("button", { name: "Salvar treino" }).click();
  await expect(page.getByText("Treino salvo.")).toBeVisible();

  await entrarComo(context, ana);
  await page.goto("/aluno/treino");
  await expect(page.getByText("0 de 3 exercícios feitos")).toBeVisible();
});
