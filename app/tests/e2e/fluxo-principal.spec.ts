import { expect, test, type Page } from "@playwright/test";
import { limparBanco } from "./ajuda";

// Fluxo principal pela tela, como uma pessoa faria: cadastro → vínculo → treino → conclusão.

test.beforeEach(async () => {
  await limparBanco();
});

async function cadastrar(pagina: Page, username: string, tipo: "personal" | "aluno") {
  await pagina.goto("/cadastro");
  await pagina.getByLabel(tipo === "personal" ? /Sou personal/ : /Sou aluno/).check();
  await pagina.getByLabel("Usuário").fill(username);
  await pagina.getByLabel("Senha", { exact: true }).fill("senha-segura-1");
  await pagina.getByLabel("Confirmar senha").fill("senha-segura-1");
  await pagina.getByRole("button", { name: "Criar conta" }).click();
  // Espera o cadastro terminar (cookie gravado) antes de seguir
  await pagina.waitForURL(tipo === "personal" ? /\/personal\/alunos$/ : /\/aluno\/vincular$/);
}

test("personal monta o treino, aluno vincula, conclui e desfaz", async ({ browser }) => {
  // --- Personal se cadastra e pega o código ---
  const ctxPersonal = await browser.newContext();
  const personal = await ctxPersonal.newPage();
  await cadastrar(personal, "carlos.lima", "personal");
  await expect(personal).toHaveURL(/\/personal\/alunos$/);
  await expect(personal.getByText("Nenhum aluno ainda. Compartilhe seu código para começar.")).toBeVisible();

  await personal.getByRole("link", { name: "Meu código" }).click();
  const codigo = (await personal.locator("code").innerText()).trim();
  expect(codigo).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);

  // --- Aluno se cadastra e cai em Vincular personal ---
  const ctxAluno = await browser.newContext();
  const aluno = await ctxAluno.newPage();
  await cadastrar(aluno, "ana.silva", "aluno");
  await expect(aluno).toHaveURL(/\/aluno\/vincular$/);

  // Digita em minúsculas e sem hífen: o campo formata sozinho
  const campo = aluno.getByLabel("Código do personal");
  await campo.pressSequentially(codigo.replace("-", "").toLowerCase());
  await expect(campo).toHaveValue(codigo);
  await aluno.getByRole("button", { name: "Continuar" }).click();
  await expect(aluno.getByRole("heading", { name: "Vincular a carlos.lima?" })).toBeVisible();
  await aluno.getByRole("button", { name: "Vincular", exact: true }).click();
  await expect(aluno).toHaveURL(/\/aluno\/treino$/);
  await expect(aluno.getByText("Seu personal ainda não montou seu treino.")).toBeVisible();

  // --- Personal vê o aluno e monta o treino de hoje ---
  await personal.getByRole("link", { name: "Meus alunos" }).click();
  await expect(personal.getByText("ana.silva", { exact: true })).toBeVisible();
  await expect(personal.getByText("Sem treino montado")).toBeVisible();
  await personal.getByRole("link", { name: "Abrir treino" }).click();
  await expect(personal.getByRole("heading", { name: "Treino de ana.silva" })).toBeVisible();

  // O editor abre no dia de hoje
  await personal.getByRole("button", { name: "Adicionar exercício" }).click();
  const dialogo = personal.getByRole("dialog");
  await dialogo.getByLabel("Nome *").fill("Supino reto");
  await dialogo.getByLabel("Séries *").fill("4");
  await dialogo.getByRole("button", { name: "10", exact: true }).click(); // atalho de repetições
  await dialogo.getByLabel("Carga (kg)").fill("12,5");
  await dialogo.getByRole("button", { name: "Salvar e adicionar outro" }).click();

  // Erros de validação aparecem no formulário
  await dialogo.getByRole("button", { name: "Salvar exercício" }).click();
  await expect(dialogo.getByText("Informe o nome do exercício")).toBeVisible();

  await dialogo.getByLabel("Nome *").fill("Remada curvada");
  await dialogo.getByLabel("Repetições *").fill("10-12");
  await dialogo.getByRole("button", { name: "Salvar exercício" }).click();
  await expect(dialogo).toBeHidden();

  // Reordena: Remada sobe para o primeiro lugar
  await personal.getByRole("button", { name: "Mover Remada curvada para cima" }).click();
  await expect(personal.getByText("Alterações não salvas")).toBeVisible();
  await personal.getByRole("button", { name: "Salvar treino" }).click();
  await expect(personal.getByText("Treino salvo.")).toBeVisible();
  await expect(personal.getByText("Alterações não salvas")).toBeHidden();

  // Recarregar mostra o que foi salvo, na nova ordem
  await personal.reload();
  const nomes = personal.locator("ol > li strong");
  await expect(nomes).toHaveText(["Remada curvada", "Supino reto"]);

  // --- Aluno vê o treino de hoje e conclui ---
  await aluno.reload();
  await expect(aluno.getByRole("heading", { name: /\(hoje\)/ })).toBeVisible();
  await expect(aluno.getByRole("heading", { name: "Supino reto" })).toBeVisible();
  await expect(aluno.getByText("Carga 12,5 kg")).toBeVisible();
  await expect(aluno.getByText("Esta semana: 0 de 1 dia")).toBeVisible();

  await aluno.getByRole("button", { name: "Concluir treino" }).click();
  await expect(aluno.getByText("✔ Concluído hoje")).toBeVisible();
  await expect(aluno.getByText("Esta semana: 1 de 1 dia")).toBeVisible();

  // --- Personal vê a conclusão na lista ---
  await personal.goto("/personal/alunos");
  await expect(personal.getByText("1 de 1 dia")).toBeVisible();

  // --- Aluno desfaz ---
  await aluno.getByRole("button", { name: "Desfazer" }).click();
  await expect(aluno.getByRole("button", { name: "Concluir treino" })).toBeVisible();
  await expect(aluno.getByText("Esta semana: 0 de 1 dia")).toBeVisible();

  await ctxPersonal.close();
  await ctxAluno.close();
});

test("entrar, sair e entrar de novo voltando para a tela pedida", async ({ page }) => {
  await cadastrar(page, "carlos.lima", "personal");
  await expect(page).toHaveURL(/\/personal\/alunos$/);

  await page.getByRole("link", { name: "Perfil" }).click();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login$/);

  // Sem sessão, a tela protegida leva para Entrar e volta para ela depois
  await page.goto("/personal/codigo");
  await expect(page).toHaveURL(/\/login\?voltar=%2Fpersonal%2Fcodigo$/);
  await page.getByLabel("Usuário").fill("carlos.lima");
  await page.getByLabel("Senha", { exact: true }).fill("senha-errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Usuário ou senha incorretos")).toBeVisible();

  await page.getByLabel("Senha", { exact: true }).fill("senha-segura-1");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/personal\/codigo$/);

  // Cookie de sessão como a arquitetura pede (seção 5): fora do alcance de scripts, só por HTTPS, sem ir para outros sites
  const cookie = (await page.context().cookies()).find((c) => c.name === "sessao");
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
  expect(cookie!.value).toMatch(/^[A-Za-z0-9_-]{43}$/); // 32 bytes aleatórios em base64url
  const dias = (cookie!.expires * 1000 - Date.now()) / 86_400_000;
  expect(dias).toBeGreaterThan(6.9);
  expect(dias).toBeLessThanOrEqual(7);
  // O token nunca aparece no HTML
  expect(await page.content()).not.toContain(cookie!.value);
});

test("aluno desvincula pelo Perfil e volta para Vincular personal", async ({ browser }) => {
  const ctxPersonal = await browser.newContext();
  const personal = await ctxPersonal.newPage();
  await cadastrar(personal, "carlos.lima", "personal");
  await personal.goto("/personal/codigo");
  const codigo = (await personal.locator("code").innerText()).trim();

  const ctxAluno = await browser.newContext();
  const aluno = await ctxAluno.newPage();
  await cadastrar(aluno, "ana.silva", "aluno");
  await aluno.getByLabel("Código do personal").fill(codigo);
  await aluno.getByRole("button", { name: "Continuar" }).click();
  await aluno.getByRole("button", { name: "Vincular", exact: true }).click();
  await expect(aluno).toHaveURL(/\/aluno\/treino$/);

  await aluno.getByRole("link", { name: "Perfil" }).click();
  await expect(aluno.getByRole("heading", { name: "Seu personal: carlos.lima" })).toBeVisible();
  await aluno.getByRole("button", { name: "Desvincular do Personal" }).click();
  const confirmacao = aluno.getByRole("dialog");
  await expect(confirmacao.getByText("Seus treinos e seu histórico serão apagados.", { exact: false })).toBeVisible();
  await confirmacao.getByRole("button", { name: "Desvincular" }).click();
  await expect(aluno).toHaveURL(/\/aluno\/vincular$/);

  await ctxPersonal.close();
  await ctxAluno.close();
});

test("excluir a conta exige senha e EXCLUIR, e a sessão deixa de valer", async ({ page }) => {
  await cadastrar(page, "ana.silva", "aluno");
  await page.goto("/perfil");
  await page.getByRole("link", { name: "Excluir minha conta" }).click();
  await expect(page).toHaveURL(/\/perfil\/excluir$/);

  const botao = page.getByRole("button", { name: "Excluir minha conta" });
  await expect(botao).toBeDisabled();

  await page.getByLabel("Senha atual").fill("senha-errada");
  await page.getByLabel("Digite EXCLUIR para confirmar").fill(" excluir ");
  await expect(botao).toBeEnabled();
  await botao.click();
  await expect(page.getByText("Senha incorreta")).toBeVisible();
  // O texto EXCLUIR continua preenchido
  await expect(page.getByLabel("Digite EXCLUIR para confirmar")).toHaveValue(" excluir ");

  await page.getByLabel("Senha atual").fill("senha-segura-1");
  await botao.click();
  await expect(page).toHaveURL(/\/login\?motivo=excluida$/);
  await expect(page.getByText("Sua conta foi excluída.")).toBeVisible();

  await page.goto("/aluno/treino");
  await expect(page).toHaveURL(/\/login/);
});
