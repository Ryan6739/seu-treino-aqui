import { describe, expect, it } from "vitest";
import { gerarToken, hashToken } from "@/server/sessao";

describe("tokens de sessão", () => {
  it("geram tokens de 32 bytes em base64url, diferentes a cada vez", () => {
    const a = gerarToken();
    const b = gerarToken();
    expect(Buffer.from(a, "base64url").length).toBe(32);
    expect(a).not.toBe(b);
  });

  it("o hash é determinístico e não é o próprio token", () => {
    const token = gerarToken();
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).not.toContain(token);
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
  });
});
