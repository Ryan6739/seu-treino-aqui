/**
 * Texto "X de Y dias" da semana atual (design-uxui.md, seção 10.3).
 * X = dias com conclusão; Y = dias que têm pelo menos um exercício.
 */
export function resumoSemana(concluidos: number, diasComTreino: number): string {
  if (diasComTreino === 0) return "Sem treino montado";
  return `${concluidos} de ${diasComTreino} ${diasComTreino === 1 ? "dia" : "dias"}`;
}

/** Fração de 0 a 1 para a barra de progresso. Nunca passa de 1. */
export function progressoSemana(concluidos: number, diasComTreino: number): number {
  if (diasComTreino === 0) return 0;
  return Math.min(1, concluidos / diasComTreino);
}
