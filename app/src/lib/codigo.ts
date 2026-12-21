import { randomInt } from "node:crypto";

// Sem caracteres ambíguos (0/O, 1/I/L)
const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const TAMANHO = 8;

/** Gera um código de convite de 8 caracteres, formatado como XXXX-XXXX. */
export function gerarCodigo(): string {
  let bruto = "";
  for (let i = 0; i < TAMANHO; i++) {
    bruto += ALFABETO[randomInt(ALFABETO.length)];
  }
  return `${bruto.slice(0, 4)}-${bruto.slice(4)}`;
}

/** Remove a formatação e normaliza o que o aluno digitou. */
export function normalizarCodigo(entrada: string): string {
  return entrada.replace(/[\s-]/g, "").toUpperCase();
}

export function codigoValido(entrada: string): boolean {
  const limpo = normalizarCodigo(entrada);
  return limpo.length === TAMANHO && [...limpo].every((c) => ALFABETO.includes(c));
}
