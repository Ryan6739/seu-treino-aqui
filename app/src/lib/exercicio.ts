import { z } from "zod";

// Regras do exercício (UC08), usadas no navegador (formulário) e no servidor (salvar).
// Limites seguem a modelagem: carga NUMERIC(6,2) e descanso ≥ 0 (A5); textos não vazios.

export const LIMITES = {
  nome: 80,
  repeticoes: 30,
  observacao: 500,
  series: 99,
  cargaKg: 9999.99,
  descansoSeg: 3600,
  exerciciosPorDia: 30,
} as const;

// Textos da seção 6.2 do design
export const MSG = {
  nome: "Informe o nome do exercício",
  series: "Informe quantas séries (1 ou mais)",
  repeticoes: "Informe as repetições, ex.: 12 ou 10-12",
  cargaNegativa: "A carga não pode ser negativa",
  cargaInvalida: "Informe a carga em kg, ex.: 12,5",
  descansoNegativo: "O descanso não pode ser negativo",
  descansoInvalido: "Informe o descanso em segundos, ex.: 90",
} as const;

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres`)
    .nullable()
    .transform((v) => (v ? v : null));

export const exercicioSchema = z.object({
  nome: z.string().trim().min(1, MSG.nome).max(LIMITES.nome, `Use no máximo ${LIMITES.nome} caracteres`),
  series: z
    .number({ error: MSG.series })
    .int(MSG.series)
    .min(1, MSG.series)
    .max(LIMITES.series, `Use no máximo ${LIMITES.series} séries`),
  repeticoes: z
    .string()
    .trim()
    .min(1, MSG.repeticoes)
    .max(LIMITES.repeticoes, `Use no máximo ${LIMITES.repeticoes} caracteres`),
  cargaKg: z
    .number({ error: MSG.cargaInvalida })
    .min(0, MSG.cargaNegativa)
    .max(LIMITES.cargaKg, `Use no máximo ${LIMITES.cargaKg} kg`)
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
      message: "Use no máximo 2 casas decimais",
    })
    .nullable(),
  descansoSeg: z
    .number({ error: MSG.descansoInvalido })
    .int(MSG.descansoInvalido)
    .min(0, MSG.descansoNegativo)
    .max(LIMITES.descansoSeg, "Use no máximo 1 hora de descanso")
    .nullable(),
  observacao: textoOpcional(LIMITES.observacao),
});

export type Exercicio = z.output<typeof exercicioSchema>;

/** A semana inteira: 7 listas (índice 0 = segunda ... 6 = domingo), na ordem dos exercícios. */
export const semanaSchema = z
  .array(z.array(exercicioSchema).max(LIMITES.exerciciosPorDia, `Use no máximo ${LIMITES.exerciciosPorDia} exercícios por dia`))
  .length(7);

export type Semana = Exercicio[][];

export type CamposExercicio = {
  nome: string;
  series: string;
  repeticoes: string;
  carga: string;
  descanso: string;
  observacao: string;
};

export const CAMPOS_VAZIOS: CamposExercicio = {
  nome: "",
  series: "3",
  repeticoes: "",
  carga: "",
  descanso: "",
  observacao: "",
};

/** Número digitado: aceita vírgula decimal ("12,5"). Vazio vira null; texto inválido vira NaN. */
function lerNumero(texto: string): number | null {
  const limpo = texto.trim().replace(",", ".");
  if (!limpo) return null;
  return /^-?\d+(\.\d+)?$/.test(limpo) ? Number(limpo) : Number.NaN;
}

export type ResultadoFormulario =
  | { ok: true; exercicio: Exercicio }
  | { ok: false; campos: Partial<Record<keyof CamposExercicio, string>> };

/** Converte e valida o que foi digitado no formulário de exercício. */
export function lerFormulario(campos: CamposExercicio): ResultadoFormulario {
  const series = lerNumero(campos.series);
  const resultado = exercicioSchema.safeParse({
    nome: campos.nome,
    series: series ?? Number.NaN,
    repeticoes: campos.repeticoes,
    cargaKg: lerNumero(campos.carga),
    descansoSeg: lerNumero(campos.descanso),
    observacao: campos.observacao,
  });
  if (resultado.success) return { ok: true, exercicio: resultado.data };

  // Nomes do schema → nomes dos campos do formulário
  const mapa: Record<string, keyof CamposExercicio> = {
    nome: "nome",
    series: "series",
    repeticoes: "repeticoes",
    cargaKg: "carga",
    descansoSeg: "descanso",
    observacao: "observacao",
  };
  const erros: Partial<Record<keyof CamposExercicio, string>> = {};
  for (const problema of resultado.error.issues) {
    const campo = mapa[String(problema.path[0])];
    if (campo && !erros[campo]) erros[campo] = problema.message;
  }
  return { ok: false, campos: erros };
}

/** Preenche o formulário com um exercício existente (para editar). */
export function paraCampos(e: Exercicio): CamposExercicio {
  return {
    nome: e.nome,
    series: String(e.series),
    repeticoes: e.repeticoes,
    carga: e.cargaKg === null ? "" : String(e.cargaKg).replace(".", ","),
    descanso: e.descansoSeg === null ? "" : String(e.descansoSeg),
    observacao: e.observacao ?? "",
  };
}

// --- Formatos de exibição (design-uxui.md, seção 10.2) ---

export function formatarSeriesReps(series: number, repeticoes: string): string {
  return `${series} × ${repeticoes}`;
}

/** 12,5 kg · 20 kg. Vazio não aparece (null). */
export function formatarCarga(cargaKg: number | null): string | null {
  if (cargaKg === null) return null;
  const texto = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(cargaKg);
  return `${texto} kg`;
}

/** 45 s · 1 min · 1 min 30 s. Vazio não aparece (null). */
export function formatarDescanso(segundos: number | null): string | null {
  if (segundos === null) return null;
  if (segundos < 60) return `${segundos} s`;
  const min = Math.floor(segundos / 60);
  const resto = segundos % 60;
  return resto ? `${min} min ${resto} s` : `${min} min`;
}

export const NOMES_DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"] as const;
export const SIGLAS_DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;

/**
 * UC17: copia os exercícios do dia de origem para os dias de destino (1 = segunda ... 7 = domingo),
 * substituindo o que havia neles. Devolve uma semana nova; a original não é alterada.
 * Origem vazia ou fora de 1..7 devolve a semana sem mudanças.
 */
export function copiarDia(semana: Semana, origem: number, destinos: number[]): Semana {
  const exercicios = semana[origem - 1];
  if (!exercicios || exercicios.length === 0) return semana;
  const alvos = new Set(destinos.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7 && d !== origem));
  return semana.map((dia, i) => (alvos.has(i + 1) ? exercicios.map((e) => ({ ...e })) : dia));
}

/** Junta nomes de dias em português: "Quarta", "Quarta e Sexta", "Terça, Quarta e Sexta". */
export function listarDias(dias: number[]): string {
  const nomes = [...dias].sort((a, b) => a - b).map((d) => NOMES_DIAS[d - 1]);
  return nomes.length <= 1 ? (nomes[0] ?? "") : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;
}
