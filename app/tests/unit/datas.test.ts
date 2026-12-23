import { describe, expect, it } from "vitest";
import { diaSemana, fimDaSemana, hojeSP, inicioDaSemana, somarDias } from "@/lib/datas";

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

describe("somarDias e fimDaSemana", () => {
  it("atravessa a virada do mês e do ano", () => {
    expect(somarDias("2026-12-30", 3)).toBe("2027-01-02");
    expect(somarDias("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("o fim da semana é o domingo", () => {
    expect(fimDaSemana("2026-12-22")).toBe("2026-12-27");
    expect(fimDaSemana("2026-12-27")).toBe("2026-12-27");
  });
});
