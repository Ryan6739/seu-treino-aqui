/**
 * Aceita só um caminho interno do site para voltar depois do login (UC15).
 * Recusa endereços externos e truques como "//site.com" ou "/\site.com".
 */
export function voltarSeguro(valor: string | null | undefined): string | undefined {
  if (!valor) return undefined;
  if (!valor.startsWith("/")) return undefined;
  if (valor.startsWith("//") || valor.startsWith("/\\")) return undefined;
  if (/[\u0000-\u001f\u007f]/.test(valor)) return undefined;
  if (valor === "/login" || valor.startsWith("/login?") || valor.startsWith("/cadastro")) return undefined;
  return valor;
}

/** Área inicial de cada tipo de conta. */
export function areaInicial(tipo: "PERSONAL" | "ALUNO"): string {
  return tipo === "PERSONAL" ? "/personal" : "/aluno";
}
