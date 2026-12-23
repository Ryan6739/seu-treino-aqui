import { defineConfig } from "vitest/config";
import path from "node:path";

// Testes contra um PostgreSQL de verdade. Usa DATABASE_URL_TESTE, nunca o banco de produção.
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve("src"),
      "server-only": path.resolve("tests/stubs/server-only.ts"),
    },
  },
  test: {
    include: ["tests/integracao/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 30000,
  },
});
