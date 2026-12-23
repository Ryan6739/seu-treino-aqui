import { defineConfig, devices } from "@playwright/test";

// Testes de ponta a ponta contra o app de produção (`next build` antes) e um banco de TESTE.
// Rodar: DATABASE_URL_TESTE=postgres://.../algo_teste npm run test:e2e
const URL_TESTE = process.env.DATABASE_URL_TESTE ?? "";
if (!URL_TESTE || !new URL(URL_TESTE).pathname.includes("teste")) {
  throw new Error("Defina DATABASE_URL_TESTE apontando para um banco cujo nome contém 'teste'");
}

const PORTA = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  // Os testes dividem o mesmo banco: um de cada vez
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORTA}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  projects: [
    // O aluno usa principalmente o celular; o personal, também o desktop
    { name: "celular", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `npx next start -p ${PORTA}`,
    url: `http://localhost:${PORTA}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { DATABASE_URL: URL_TESTE, NODE_ENV: "production" },
  },
});
