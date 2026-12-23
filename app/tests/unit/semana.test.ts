import { describe, expect, it } from "vitest";
import { progressoSemana, resumoSemana } from "@/lib/semana";

describe("resumoSemana", () => {
  it("mostra X de Y dias", () => {
    expect(resumoSemana(2, 4)).toBe("2 de 4 dias");
    expect(resumoSemana(0, 3)).toBe("0 de 3 dias");
  });

  it("usa singular quando a semana tem um só dia de treino", () => {
    expect(resumoSemana(1, 1)).toBe("1 de 1 dia");
  });

  it("sem treino montado não mostra 0 de 0 dias", () => {
    expect(resumoSemana(0, 0)).toBe("Sem treino montado");
  });
});

describe("progressoSemana", () => {
  it("é a fração concluída, limitada a 1", () => {
    expect(progressoSemana(1, 4)).toBe(0.25);
    expect(progressoSemana(5, 4)).toBe(1);
    expect(progressoSemana(0, 0)).toBe(0);
  });
});
