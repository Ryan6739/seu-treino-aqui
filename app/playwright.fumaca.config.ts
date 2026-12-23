import { defineConfig, devices } from "@playwright/test";

// Teste de fumaça contra o site publicado (fase 8). Não usa banco nem sobe servidor.
// Rodar: FUMACA_URL=https://seu-dominio npm run test:fumaca
const url = process.env.FUMACA_URL;
if (!url) throw new Error("Defina FUMACA_URL com o endereço do site, ex.: https://seu-dominio.com.br");

export default defineConfig({
  testDir: "tests/fumaca",
  workers: 1,
  timeout: 90_000,
  retries: 1,
  reporter: "list",
  use: { baseURL: url, locale: "pt-BR", timezoneId: "America/Sao_Paulo", ...devices["Pixel 7"] },
});
