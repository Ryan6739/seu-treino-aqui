import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Toda ação de servidor ("use server") pode ser chamada direto por HTTP, sem passar pela tela.
// Por isso cada uma confere a sessão logo no começo (architecturem.md, seção 5), e não só o layout.
// Este teste lê o código e falha se uma ação nova esquecer a guarda.

// Ações que um visitante precisa chamar sem estar logado
const PUBLICAS = new Set(["cadastrarAction", "entrarAction", "sairAction"]);

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = path.join(pasta, nome);
    return statSync(caminho).isDirectory() ? arquivos(caminho) : /\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

const comAcoes = arquivos(path.resolve("src")).filter((f) => /^\s*["']use server["'];?/m.test(readFileSync(f, "utf8")));

type Acao = { arquivo: string; nome: string; corpo: string };

function acoesDe(arquivo: string): Acao[] {
  const codigo = readFileSync(arquivo, "utf8");
  const acoes: Acao[] = [];
  const re = /export\s+async\s+function\s+(\w+)\s*\([^)]*\)[^{]*\{/g;
  for (let m = re.exec(codigo); m; m = re.exec(codigo)) {
    // Pega o corpo até a chave que fecha a função
    let nivel = 1;
    let i = re.lastIndex;
    while (nivel > 0 && i < codigo.length) {
      if (codigo[i] === "{") nivel++;
      else if (codigo[i] === "}") nivel--;
      i++;
    }
    acoes.push({ arquivo: path.relative(process.cwd(), arquivo), nome: m[1], corpo: codigo.slice(re.lastIndex, i) });
  }
  return acoes;
}

const todas = comAcoes.flatMap(acoesDe);

describe("ações de servidor", () => {
  it("encontra os arquivos de ações", () => {
    expect(comAcoes.length).toBeGreaterThanOrEqual(4);
    expect(todas.length).toBeGreaterThanOrEqual(10);
  });

  it("toda ação não pública confere a sessão como primeira coisa", () => {
    const semGuarda = todas
      .filter((a) => !PUBLICAS.has(a.nome))
      .filter((a) => !/^\s*(\/\/[^\n]*\n\s*)*const\s+\w+\s*=\s*await\s+exigirSessao\(/.test(a.corpo))
      .map((a) => `${a.arquivo}: ${a.nome}`);
    expect(semGuarda).toEqual([]);
  });

  it("ações do personal e do aluno exigem o tipo certo de conta", () => {
    const errados = todas
      .filter((a) => /[\\/]personal[\\/]/.test(a.arquivo) && !a.corpo.includes('exigirSessao("PERSONAL")'))
      .concat(todas.filter((a) => /[\\/]aluno[\\/]/.test(a.arquivo) && !a.corpo.includes('exigirSessao("ALUNO")')))
      .map((a) => `${a.arquivo}: ${a.nome}`);
    expect(errados).toEqual([]);
  });

  it("nenhuma ação recebe a data do navegador para concluir (ADR-6)", () => {
    const concluir = todas.filter((a) => /concluir|desfazer/i.test(a.nome));
    expect(concluir.length).toBeGreaterThan(0);
    for (const a of concluir) expect(a.corpo, a.nome).not.toMatch(/formData\.get\(["']data/);
  });
});
