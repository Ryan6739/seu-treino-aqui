import { describe, expect, it } from "vitest";
import { codigoValido, gerarCodigo, normalizarCodigo } from "@/lib/codigo";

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
