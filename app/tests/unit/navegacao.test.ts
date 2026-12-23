import { describe, expect, it } from "vitest";
import { areaInicial, voltarSeguro } from "@/lib/navegacao";

describe("voltarSeguro", () => {
  it("aceita caminhos internos", () => {
    expect(voltarSeguro("/personal/alunos")).toBe("/personal/alunos");
    expect(voltarSeguro("/aluno/treino?dia=3")).toBe("/aluno/treino?dia=3");
  });

  it("recusa endereços externos e truques de barra", () => {
    expect(voltarSeguro("https://site.com")).toBeUndefined();
    expect(voltarSeguro("//site.com")).toBeUndefined();
    expect(voltarSeguro("/\\site.com")).toBeUndefined();
  });

  it("recusa caracteres de controle e voltar para as telas de acesso", () => {
    expect(voltarSeguro("/aluno\nSet-Cookie")).toBeUndefined();
    expect(voltarSeguro("/login")).toBeUndefined();
    expect(voltarSeguro("/cadastro")).toBeUndefined();
  });

  it("ignora valores vazios", () => {
    expect(voltarSeguro(null)).toBeUndefined();
    expect(voltarSeguro("")).toBeUndefined();
  });
});

describe("areaInicial", () => {
  it("manda cada tipo para a sua área", () => {
    expect(areaInicial("PERSONAL")).toBe("/personal");
    expect(areaInicial("ALUNO")).toBe("/aluno");
  });
});
