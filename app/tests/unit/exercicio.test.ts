import { describe, expect, it } from "vitest";
import {
  CAMPOS_VAZIOS,
  copiarDia,
  listarDias,
  formatarCarga,
  formatarDescanso,
  formatarSeriesReps,
  lerFormulario,
  paraCampos,
  semanaSchema,
} from "@/lib/exercicio";

const valido = { ...CAMPOS_VAZIOS, nome: "Supino reto", series: "4", repeticoes: "10-12" };

describe("lerFormulario", () => {
  it("aceita o mínimo obrigatório e deixa os opcionais nulos", () => {
    const r = lerFormulario(valido);
    expect(r).toEqual({
      ok: true,
      exercicio: { nome: "Supino reto", series: 4, repeticoes: "10-12", cargaKg: null, descansoSeg: null, observacao: null },
    });
  });

  it("aceita carga com vírgula, descanso e observação, e tira espaços", () => {
    const r = lerFormulario({ ...valido, nome: "  Remada  ", carga: "12,5", descanso: "90", observacao: " cuidado com o joelho " });
    expect(r.ok && r.exercicio).toMatchObject({ nome: "Remada", cargaKg: 12.5, descansoSeg: 90, observacao: "cuidado com o joelho" });
  });

  it("aceita repetições em texto", () => {
    const r = lerFormulario({ ...valido, repeticoes: "até a falha" });
    expect(r.ok).toBe(true);
  });

  it("recusa obrigatórios vazios com as mensagens do design", () => {
    const r = lerFormulario({ ...CAMPOS_VAZIOS, series: "" });
    expect(r).toEqual({
      ok: false,
      campos: {
        nome: "Informe o nome do exercício",
        series: "Informe quantas séries (1 ou mais)",
        repeticoes: "Informe as repetições, ex.: 12 ou 10-12",
      },
    });
  });

  it("recusa séries zero, quebradas ou em texto", () => {
    for (const series of ["0", "2,5", "três"]) {
      const r = lerFormulario({ ...valido, series });
      expect(r.ok ? null : r.campos.series).toBe("Informe quantas séries (1 ou mais)");
    }
  });

  it("recusa carga e descanso negativos ou inválidos", () => {
    const r = lerFormulario({ ...valido, carga: "-5", descanso: "-10" });
    expect(r.ok ? null : r.campos).toEqual({ carga: "A carga não pode ser negativa", descanso: "O descanso não pode ser negativo" });

    const texto = lerFormulario({ ...valido, carga: "doze", descanso: "1:30" });
    expect(texto.ok ? null : texto.campos).toEqual({
      carga: "Informe a carga em kg, ex.: 12,5",
      descanso: "Informe o descanso em segundos, ex.: 90",
    });
  });

  it("respeita os limites do banco: carga com até 2 casas e até 9999,99", () => {
    expect(lerFormulario({ ...valido, carga: "12,25" }).ok).toBe(true);
    expect(lerFormulario({ ...valido, carga: "12,255" }).ok).toBe(false);
    expect(lerFormulario({ ...valido, carga: "10000" }).ok).toBe(false);
  });

  it("paraCampos devolve o que lerFormulario leu", () => {
    const r = lerFormulario({ ...valido, carga: "12,5", descanso: "45", observacao: "devagar" });
    if (!r.ok) throw new Error("deveria ser válido");
    const de_volta = lerFormulario(paraCampos(r.exercicio));
    expect(de_volta).toEqual(r);
  });
});

describe("semanaSchema", () => {
  const ex = { nome: "Supino", series: 3, repeticoes: "10", cargaKg: null, descansoSeg: null, observacao: null };

  it("exige exatamente 7 dias", () => {
    expect(semanaSchema.safeParse([[], [], [], [], [], []]).success).toBe(false);
    expect(semanaSchema.safeParse([[ex], [], [], [], [], [], []]).success).toBe(true);
  });

  it("limita a 30 exercícios por dia", () => {
    const dia = Array.from({ length: 31 }, () => ex);
    expect(semanaSchema.safeParse([dia, [], [], [], [], [], []]).success).toBe(false);
  });
});

describe("formatos (design 10.2)", () => {
  it("séries × repetições", () => {
    expect(formatarSeriesReps(3, "10-12")).toBe("3 × 10-12");
  });

  it("carga com vírgula, sem zeros sobrando; vazia não aparece", () => {
    expect(formatarCarga(12.5)).toBe("12,5 kg");
    expect(formatarCarga(20)).toBe("20 kg");
    expect(formatarCarga(null)).toBeNull();
  });

  it("descanso em segundos abaixo de 1 minuto, em minutos a partir dele", () => {
    expect(formatarDescanso(45)).toBe("45 s");
    expect(formatarDescanso(60)).toBe("1 min");
    expect(formatarDescanso(90)).toBe("1 min 30 s");
    expect(formatarDescanso(null)).toBeNull();
  });
});

describe("copiarDia (UC17)", () => {
  const ex = (nome: string) => ({ nome, series: 3, repeticoes: "10", cargaKg: null, descansoSeg: null, observacao: null });
  const base = () => [[ex("Supino"), ex("Remada")], [ex("Corrida")], [], [], [], [], []];

  it("substitui os dias de destino pelos exercícios da origem, na mesma ordem", () => {
    const nova = copiarDia(base(), 1, [2, 3, 5]);
    expect(nova[1].map((e) => e.nome)).toEqual(["Supino", "Remada"]);
    expect(nova[2].map((e) => e.nome)).toEqual(["Supino", "Remada"]);
    expect(nova[4].map((e) => e.nome)).toEqual(["Supino", "Remada"]);
    expect(nova[3]).toEqual([]);
  });

  it("não altera a semana original e cria cópias independentes dos exercícios", () => {
    const original = base();
    const nova = copiarDia(original, 1, [3]);
    expect(original[2]).toEqual([]);
    nova[2][0].nome = "Mudado";
    expect(nova[0][0].nome).toBe("Supino");
  });

  it("origem vazia, destino igual à origem ou dias inválidos não mudam nada", () => {
    const original = base();
    expect(copiarDia(original, 3, [1])).toBe(original);
    expect(copiarDia(original, 1, [1, 0, 8, 2.5])).toEqual(original);
  });
});

describe("listarDias", () => {
  it("junta nomes como em português", () => {
    expect(listarDias([3])).toBe("Quarta");
    expect(listarDias([5, 3])).toBe("Quarta e Sexta");
    expect(listarDias([2, 3, 5])).toBe("Terça, Quarta e Sexta");
    expect(listarDias([])).toBe("");
  });
});
