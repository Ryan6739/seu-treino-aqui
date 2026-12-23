// Todas as datas de negócio seguem o dia civil de São Paulo.
const FUSO = "America/Sao_Paulo";

/** Data de hoje em São Paulo, no formato YYYY-MM-DD. */
export function hojeSP(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
}

/** Dia da semana de uma data YYYY-MM-DD: 1 = segunda ... 7 = domingo. */
export function diaSemana(dataIso: string): number {
  const [ano, mes, dia] = dataIso.split("-").map(Number);
  const js = new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay(); // 0 = domingo
  return js === 0 ? 7 : js;
}

/** Segunda-feira da semana que contém a data informada (YYYY-MM-DD). */
export function inicioDaSemana(dataIso: string): string {
  const dia = diaSemana(dataIso);
  const [ano, mes, d] = dataIso.split("-").map(Number);
  const base = Date.UTC(ano, mes - 1, d - (dia - 1));
  return new Date(base).toISOString().slice(0, 10);
}

/** Soma (ou subtrai) dias a uma data YYYY-MM-DD. */
export function somarDias(dataIso: string, dias: number): string {
  const [ano, mes, d] = dataIso.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, d + dias)).toISOString().slice(0, 10);
}

/** Domingo da semana que contém a data informada (YYYY-MM-DD). */
export function fimDaSemana(dataIso: string): string {
  return somarDias(inicioDaSemana(dataIso), 6);
}
