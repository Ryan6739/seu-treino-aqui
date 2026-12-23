import { describe, expect, it } from "vitest";
import { codigoValido, formatarCodigo, formatarDigitacao, gerarCodigo, normalizarCodigo, temCaractereAmbiguo } from "@/lib/codigo";

describe("gerarCodigo", () => {
  it("gera no formato XXXX-XXXX com alfabeto sem ambíguos", () => {
    for (let i = 0; i < 200; i++) {
      expect(gerarCodigo()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/);
    }
  });

  it("gera códigos diferentes entre si", () => {
    const codigos = new Set(Array.from({ length: 500 }, () => gerarCodigo()));
    expect(codigos.size).toBe(500);
  });
});

describe("normalizarCodigo e codigoValido", () => {
  it("aceita com ou sem hífen, espaços e minúsculas", () => {
    expect(normalizarCodigo(" k7qm-4xb9 ")).toBe("K7QM4XB9");
    expect(codigoValido("k7qm-4xb9")).toBe(true);
    expect(codigoValido("K7QM4XB9")).toBe(true);
  });

  it("recusa códigos com tamanho errado ou caracteres ambíguos", () => {
    expect(codigoValido("K7QM-4XB")).toBe(false);
    expect(codigoValido("0OIL-1234")).toBe(false);
  });
});

describe("formatarCodigo", () => {
  it("formata o código guardado como XXXX-XXXX", () => {
    expect(formatarCodigo("K7QM4XB9")).toBe("K7QM-4XB9");
  });

  it("não duplica o hífen se o código já vier formatado", () => {
    expect(formatarCodigo("K7QM-4XB9")).toBe("K7QM-4XB9");
  });
});

describe("formatarDigitacao e temCaractereAmbiguo (campo do aluno)", () => {
  it("põe em maiúsculas e insere o hífen depois do 4º caractere", () => {
    expect(formatarDigitacao("k7q")).toBe("K7Q");
    expect(formatarDigitacao("k7qm")).toBe("K7QM");
    expect(formatarDigitacao("k7qm4")).toBe("K7QM-4");
    expect(formatarDigitacao("k7qm4xb9")).toBe("K7QM-4XB9");
  });

  it("ignora espaços, hífens e símbolos, e corta em 8 caracteres", () => {
    expect(formatarDigitacao(" k7 qm-4x b9 ")).toBe("K7QM-4XB9");
    expect(formatarDigitacao("K7QM-4XB9ZZZ")).toBe("K7QM-4XB9");
  });

  it("avisa sobre 0, O, 1, I e L", () => {
    expect(temCaractereAmbiguo("K7QM-4XB0")).toBe(true);
    expect(temCaractereAmbiguo("l7qm")).toBe(true);
    expect(temCaractereAmbiguo("K7QM-4XB9")).toBe(false);
  });
});
