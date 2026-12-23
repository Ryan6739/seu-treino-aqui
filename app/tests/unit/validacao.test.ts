import { describe, expect, it } from "vitest";
import { cadastroSchema, loginSchema } from "@/lib/validacao";

const base = { username: "joao.silva_1", senha: "senha-segura", confirmarSenha: "senha-segura", tipo: "ALUNO" };

describe("cadastroSchema", () => {
  it("aceita um cadastro válido", () => {
    expect(cadastroSchema.safeParse(base).success).toBe(true);
  });

  it("recusa usuário com menos de 3 ou mais de 30 caracteres", () => {
    expect(cadastroSchema.safeParse({ ...base, username: "ab" }).success).toBe(false);
    expect(cadastroSchema.safeParse({ ...base, username: "a".repeat(31) }).success).toBe(false);
  });

  it("recusa espaços e símbolos no usuário", () => {
    expect(cadastroSchema.safeParse({ ...base, username: "joao silva" }).success).toBe(false);
    expect(cadastroSchema.safeParse({ ...base, username: "joao@x" }).success).toBe(false);
  });

  it("recusa senha curta (mínimo 8)", () => {
    expect(cadastroSchema.safeParse({ ...base, senha: "curta", confirmarSenha: "curta" }).success).toBe(false);
  });

  it("recusa senhas que não conferem", () => {
    const resultado = cadastroSchema.safeParse({ ...base, confirmarSenha: "outra-senha" });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0].path).toEqual(["confirmarSenha"]);
    }
  });

  it("recusa tipo fora de PERSONAL e ALUNO", () => {
    expect(cadastroSchema.safeParse({ ...base, tipo: "ADMIN" }).success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("exige usuário e senha", () => {
    expect(loginSchema.safeParse({ username: "", senha: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ username: "joao", senha: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ username: "joao", senha: "x" }).success).toBe(true);
  });
});
