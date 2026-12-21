import { describe, expect, it } from "vitest";
import { diaSemana, hojeSP, inicioDaSemana } from "@/lib/datas";

describe("diaSemana", () => {
  it("segunda é 1 e domingo é 7", () => {
    expect(diaSemana("2026-12-14")).toBe(1); // segunda
    expect(diaSemana("2026-12-20")).toBe(7); // domingo
  });
});

describe("inicioDaSemana", () => {
  it("volta para a segunda-feira da mesma semana", () => {
    expect(inicioDaSemana("2026-12-20")).toBe("2026-12-14");
    expect(inicioDaSemana("2026-12-14")).toBe("2026-12-14");
  });
});

describe("hojeSP", () => {
  it("considera o dia de São Paulo, não o de UTC", () => {
    // 02:30 UTC de 19/12 ainda é 23:30 de 18/12 em São Paulo (UTC-3)
    expect(hojeSP(new Date("2026-12-19T02:30:00Z"))).toBe("2026-12-18");
  });
});
