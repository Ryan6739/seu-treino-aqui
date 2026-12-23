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

/** Formata um código guardado (8 caracteres) para exibição: XXXX-XXXX. */
export function formatarCodigo(codigo: string): string {
  const limpo = normalizarCodigo(codigo);
  return `${limpo.slice(0, 4)}-${limpo.slice(4)}`;
}

/**
 * Formata enquanto o aluno digita (design F3): maiúsculas, só letras e números,
 * hífen depois do 4º caractere, no máximo 8 caracteres.
 */
export function formatarDigitacao(entrada: string): string {
  const limpo = entrada.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, TAMANHO);
  return limpo.length > 4 ? `${limpo.slice(0, 4)}-${limpo.slice(4)}` : limpo;
}

/** Se o texto tem letra ou número que nunca aparece num código (0, O, 1, I, L). */
export function temCaractereAmbiguo(entrada: string): boolean {
  return /[01OIL]/.test(normalizarCodigo(entrada));
}
