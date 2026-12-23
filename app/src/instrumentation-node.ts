import "server-only";
import { limparDadosVencidos } from "./server/servicos/auth";
import { registrarErro, registrarEvento } from "./server/log";

// Limpeza de sessões e tentativas vencidas (architecturem.md, seção 5). Este arquivo só roda no Node.
const INTERVALO_MS = 6 * 60 * 60 * 1000;
const PRIMEIRA_EXECUCAO_MS = 60 * 1000;

async function limpar() {
  try {
    registrarEvento("limpeza_ok", await limparDadosVencidos());
  } catch (erro) {
    registrarErro("limpeza", erro);
  }
}

export function agendarLimpeza() {
  setTimeout(limpar, PRIMEIRA_EXECUCAO_MS).unref();
  setInterval(limpar, INTERVALO_MS).unref();
}
