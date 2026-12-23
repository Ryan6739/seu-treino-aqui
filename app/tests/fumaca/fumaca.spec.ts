import { expect, test } from "@playwright/test";

// Fumaça em produção: o caminho mínimo de cadastro a logout (definição de pronto da fase 8).
// Cria uma conta descartável e a exclui no fim, para não deixar dados de teste no banco real.

const https = process.env.FUMACA_URL!.startsWith("https://");

test("site de pé: saúde, HTTPS e cabeçalhos de segurança", async ({ request }) => {
  const saude = await request.get("/api/saude");
  expect(saude.status()).toBe(200);
  expect(await saude.json()).toEqual({ ok: true });

  const pagina = await request.get("/login");
  const h = pagina.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-powered-by"]).toBeUndefined();
  if (https) expect(h["strict-transport-security"]).toContain("max-age=");
});

test("HTTP redireciona para HTTPS", async ({ request }) => {
  test.skip(!https, "só faz sentido com o domínio em HTTPS");
  const http = process.env.FUMACA_URL!.replace("https://", "http://");
  const resposta = await request.get(`${http}/login`, { maxRedirects: 0 });
  expect([301, 302, 307, 308]).toContain(resposta.status());
  expect(resposta.headers()["location"]).toMatch(/^https:\/\//);
});

test("cadastro, sair, entrar e excluir a conta de teste", async ({ page }) => {
  const usuario = `fumaca_${Date.now().toString(36)}`;
  const senha = `Fumaca-${Math.random().toString(36).slice(2)}-1`;

  // Cadastro
  await page.goto("/cadastro");
  await page.getByLabel(/Sou aluno/).check();
  await page.getByLabel("Usuário").fill(usuario);
  await page.getByLabel("Senha", { exact: true }).fill(senha);
  await page.getByLabel("Confirmar senha").fill(senha);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/aluno\/vincular$/);

  // Cookie de sessão protegido
  const cookie = (await page.context().cookies()).find((c) => c.name === "sessao");
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  if (https) expect(cookie?.secure).toBe(true);

  try {
    // Sair
    await page.getByRole("link", { name: "Perfil" }).click();
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/login$/);

    // Entrar de novo
    await page.getByLabel("Usuário").fill(usuario);
    await page.getByLabel("Senha", { exact: true }).fill(senha);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/aluno\/vincular$/);
  } finally {
    // Limpeza: exclui a conta de teste, mesmo se algo acima falhar (desde que a sessão exista)
    await page.goto("/perfil/excluir");
    if (page.url().includes("/perfil/excluir")) {
      await page.getByLabel("Senha atual").fill(senha);
      await page.getByLabel("Digite EXCLUIR para confirmar").fill("EXCLUIR");
      await page.getByRole("button", { name: "Excluir minha conta" }).click();
      await expect(page.getByText("Sua conta foi excluída.")).toBeVisible();
    }
  }
});
