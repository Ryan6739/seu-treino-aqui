import "server-only";
import type { PoolClient } from "pg";
import { formatarCodigo, gerarCodigo, normalizarCodigo } from "@/lib/codigo";
import { ehDuplicado, emTransacao } from "../db/transacao";
import { buscarCodigoAtivo, desativarCodigos, inserirCodigo, travarPersonal } from "../repositorios/codigos";

// Com 31^8 combinações, colisão é raríssima; mesmo assim tentamos de novo algumas vezes
const TENTATIVAS_COLISAO = 5;

/**
 * Insere um código novo e ativo para o personal. Precisa rodar dentro de uma transação:
 * usa um savepoint para tentar outro código se o sorteado já existir.
 */
export async function criarCodigoNaTransacao(cliente: PoolClient, personalId: string): Promise<string> {
  for (let tentativa = 1; ; tentativa++) {
    const codigo = normalizarCodigo(gerarCodigo());
    await cliente.query("SAVEPOINT novo_codigo");
    try {
      await inserirCodigo(cliente, personalId, codigo);
      await cliente.query("RELEASE SAVEPOINT novo_codigo");
      return codigo;
    } catch (erro) {
      await cliente.query("ROLLBACK TO SAVEPOINT novo_codigo");
      if (!ehDuplicado(erro, "codigo_convite_codigo_key") || tentativa >= TENTATIVAS_COLISAO) {
        throw erro;
      }
    }
  }
}

/**
 * UC04: código ativo do personal, já formatado (XXXX-XXXX).
 * O código nasce no cadastro; contas criadas antes disso ganham um aqui.
 */
export async function obterCodigo(personalId: string): Promise<string> {
  const existente = await buscarCodigoAtivo(personalId);
  if (existente) return formatarCodigo(existente);

  const codigo = await emTransacao(async (cliente) => {
    if (!(await travarPersonal(cliente, personalId))) {
      throw new Error("usuário não é personal");
    }
    // Outra requisição pode ter criado enquanto esperávamos a trava
    return (await buscarCodigoAtivo(personalId, cliente)) ?? criarCodigoNaTransacao(cliente, personalId);
  });
  return formatarCodigo(codigo);
}

/** UC05: desativa o código atual e cria outro, numa transação. Devolve o novo, formatado. */
export async function regenerarCodigo(personalId: string): Promise<string> {
  const codigo = await emTransacao(async (cliente) => {
    // A trava evita que duas regenerações ao mesmo tempo disputem o índice de código ativo
    if (!(await travarPersonal(cliente, personalId))) {
      throw new Error("usuário não é personal");
    }
    await desativarCodigos(cliente, personalId);
    return criarCodigoNaTransacao(cliente, personalId);
  });
  return formatarCodigo(codigo);
}
