import "server-only";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { cadastroSchema, loginSchema } from "@/lib/validacao";
import { DURACAO_SESSAO_DIAS, gerarToken, hashToken } from "../sessao";
import {
  apagarSessao,
  buscarUsuarioDaSessao,
  contarFalhasRecentes,
  criarSessao,
  limparFalhas,
  registrarFalha,
} from "../repositorios/acesso";
import { buscarPorUsername, criarUsuario, type Usuario } from "../repositorios/usuarios";
import { pool } from "../db/pool";
import { refUsuario, registrarEvento } from "../log";
import { ehDuplicado, emTransacao } from "../db/transacao";
import { criarCodigoNaTransacao } from "./codigo";

// Custo do bcrypt definido em specs (fase 2 do roadmap)
const CUSTO_BCRYPT = 12;
// UC16: mais de 5 falhas em 15 minutos bloqueiam a chave
const LIMITE_FALHAS = 5;

export const MSG_CREDENCIAIS = "Usuário ou senha incorretos";
export const MSG_BLOQUEADO = "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
export const MSG_USUARIO_EXISTENTE = "Usuário já cadastrado";

export type ResultadoSessao = { ok: true; usuario: Usuario; token: string };
export type ResultadoFalha = { ok: false; erro: string; campos?: Record<string, string>; bloqueado?: boolean };

// Hash usado quando o usuário não existe: o bcrypt roda mesmo assim,
// para que o tempo de resposta não revele se o nome existe (architecturem.md, seção 5)
let hashFicticio: Promise<string> | undefined;
function obterHashFicticio(): Promise<string> {
  hashFicticio ??= bcrypt.hash("senha-ficticia-sem-uso", CUSTO_BCRYPT);
  return hashFicticio;
}

async function abrirSessao(usuario: Usuario): Promise<ResultadoSessao> {
  const token = gerarToken();
  await criarSessao(usuario.id, hashToken(token), DURACAO_SESSAO_DIAS);
  return { ok: true, usuario, token };
}

/** UC01: cria a conta e já abre a sessão. */
// Limite de contas criadas por IP, para impedir cadastros em massa
const LIMITE_CADASTROS_POR_IP = 20;
const JANELA_CADASTROS_MINUTOS = 60;

/** UC01. `ip` é opcional: quando informado, aplica o limite de cadastros por IP. */
export async function cadastrar(entrada: unknown, ip?: string): Promise<ResultadoSessao | ResultadoFalha> {
  if (ip) {
    const chaveIp = `cadastro|${ip}`;
    if ((await contarFalhasRecentes(chaveIp, JANELA_CADASTROS_MINUTOS)) >= LIMITE_CADASTROS_POR_IP) {
      return { ok: false, erro: MSG_BLOQUEADO, bloqueado: true };
    }
    await registrarFalha(chaveIp);
  }

  const resultado = cadastroSchema.safeParse(entrada);
  if (!resultado.success) {
    const { fieldErrors } = z.flattenError(resultado.error);
    const campos: Record<string, string> = {};
    for (const [campo, mensagens] of Object.entries(fieldErrors)) {
      if (mensagens?.[0]) campos[campo] = mensagens[0];
    }
    return { ok: false, erro: "Revise os campos destacados.", campos };
  }

  const { username, senha, tipo } = resultado.data;
  const existente = await buscarPorUsername(username);
  if (existente) {
    return { ok: false, erro: MSG_USUARIO_EXISTENTE, campos: { username: MSG_USUARIO_EXISTENTE } };
  }

  const senhaHash = await bcrypt.hash(senha, CUSTO_BCRYPT);
  try {
    // Personal nasce com o código de convite (UC04), na mesma transação do usuário
    const usuario = await emTransacao(async (cliente) => {
      const criado = await criarUsuario({ username, senhaHash, tipo }, cliente);
      if (criado.tipo === "PERSONAL") {
        await criarCodigoNaTransacao(cliente, criado.id);
      }
      return criado;
    });
    return abrirSessao(usuario);
  } catch (erro) {
    // Duas pessoas tentando o mesmo nome ao mesmo tempo: o índice único decide
    if (ehDuplicado(erro, "uq_usuario_username")) {
      return { ok: false, erro: MSG_USUARIO_EXISTENTE, campos: { username: MSG_USUARIO_EXISTENTE } };
    }
    throw erro;
  }
}

/** UC02 com limite de tentativas (UC16). `ip` entra na chave, junto com o usuário. */
export async function entrar(username: string, senha: string, ip: string): Promise<ResultadoSessao | ResultadoFalha> {
  const resultado = loginSchema.safeParse({ username, senha });
  if (!resultado.success) {
    return { ok: false, erro: MSG_CREDENCIAIS };
  }

  const chave = `${resultado.data.username.toLowerCase()}|${ip}`;
  if ((await contarFalhasRecentes(chave)) >= LIMITE_FALHAS) {
    registrarEvento("login_bloqueado", { usuarioRef: refUsuario(resultado.data.username) });
    return { ok: false, erro: MSG_BLOQUEADO, bloqueado: true };
  }

  const encontrado = await buscarPorUsername(resultado.data.username);
  const senhaConfere = await bcrypt.compare(
    resultado.data.senha,
    encontrado?.senhaHash ?? (await obterHashFicticio()),
  );

  if (!encontrado || !senhaConfere) {
    await registrarFalha(chave);
    registrarEvento("login_falhou", { usuarioRef: refUsuario(resultado.data.username) });
    return { ok: false, erro: MSG_CREDENCIAIS };
  }

  await limparFalhas(chave);
  registrarEvento("login_ok", { usuarioId: encontrado.id });
  return abrirSessao({ id: encontrado.id, username: encontrado.username, tipo: encontrado.tipo });
}

/** Usuário dono do token do cookie, ou null se o token não existe ou expirou. */
export async function usuarioDaSessao(token: string): Promise<Usuario | null> {
  return buscarUsuarioDaSessao(hashToken(token));
}

export async function encerrarSessao(token: string): Promise<void> {
  await apagarSessao(hashToken(token));
}

/**
 * Limpeza diária (fase 2): apaga sessões expiradas e tentativas com mais de 1 dia.
 * Roda pelo script `npm run limpar`; o agendamento no servidor fica para a fase 8.
 */
export async function limparDadosVencidos(): Promise<{ sessoes: number; tentativas: number }> {
  const sessoes = await pool.query(`DELETE FROM sessao WHERE expira_em <= now()`);
  const tentativas = await pool.query(
    `DELETE FROM tentativa_login WHERE criado_em < now() - interval '1 day'`,
  );
  return { sessoes: sessoes.rowCount ?? 0, tentativas: tentativas.rowCount ?? 0 };
}
