import { afterEach, describe, expect, it, vi } from "vitest";
import { registrarErro, registrarEvento, resumirErro } from "@/server/log";

afterEach(() => vi.restoreAllMocks());

function capturar(metodo: "log" | "error") {
  const linhas: string[] = [];
  vi.spyOn(console, metodo).mockImplementation((linha: string) => void linhas.push(linha));
  return linhas;
}

describe("logs", () => {
  it("erro do banco sai sem o detail (que pode trazer a linha com o hash da senha)", () => {
    const erro = Object.assign(new Error("new row violates check constraint"), {
      code: "23514",
      constraint: "usuario_tipo_check",
      detail: "Failing row contains (1, ana, $2b$12$hashsecreto, ADMIN).",
    });
    const linhas = capturar("error");
    registrarErro("cadastrar", erro, { usuarioId: "1" });

    expect(linhas).toHaveLength(1);
    expect(linhas[0]).not.toContain("hashsecreto");
    expect(linhas[0]).not.toContain("Failing row");
    expect(JSON.parse(linhas[0])).toMatchObject({
      nivel: "erro",
      evento: "cadastrar",
      usuarioId: "1",
      codigo: "23514",
      restricao: "usuario_tipo_check",
    });
  });

  it("campos com nome de senha, token, cookie ou hash nunca saem", () => {
    const linhas = capturar("log");
    registrarEvento("teste", { senha: "x1", senhaAtual: "x2", token: "x3", cookie: "x4", tokenHash: "x5", usuario: "ana" });
    expect(JSON.parse(linhas[0])).toEqual(expect.objectContaining({ usuario: "ana" }));
    for (const valor of ["x1", "x2", "x3", "x4", "x5"]) expect(linhas[0]).not.toContain(valor);
  });

  it("cada evento é uma linha JSON com hora e nível", () => {
    const linhas = capturar("log");
    registrarEvento("login_ok", { usuarioId: "7" });
    const dados = JSON.parse(linhas[0]);
    expect(dados).toMatchObject({ nivel: "info", evento: "login_ok", usuarioId: "7" });
    expect(new Date(dados.hora).toString()).not.toBe("Invalid Date");
  });

  it("resumirErro aceita qualquer coisa lançada e corta mensagens longas", () => {
    expect(resumirErro("texto")).toEqual({ erro: "string" });
    expect(String(resumirErro(new Error("a".repeat(500))).mensagem)).toHaveLength(200);
  });
});
