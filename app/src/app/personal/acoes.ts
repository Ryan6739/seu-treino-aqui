"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirSessao } from "@/server/guardas";
import { registrarErro } from "@/server/log";
import { regenerarCodigo } from "@/server/servicos/codigo";
import { desvincularAluno } from "@/server/servicos/vinculo";
import { salvarTreino, type ResultadoSalvar } from "@/server/servicos/treino";

export type EstadoAcao = { erro?: string } | null;

/** UC07: desvincula o aluno. A sessão é conferida de novo aqui, não só no layout. */
export async function desvincularAlunoAction(_estado: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const personal = await exigirSessao("PERSONAL");

  let resultado;
  try {
    resultado = await desvincularAluno(personal.id, formData.get("alunoId"));
  } catch (erro) {
    registrarErro("desvincularAluno", erro, { usuarioId: personal.id });
    return { erro: "Não foi possível desvincular. Tente de novo." };
  }
  if (!resultado.ok) return { erro: resultado.erro };

  revalidatePath("/personal/alunos");
  redirect(`/personal/alunos?desvinculado=${encodeURIComponent(resultado.username)}`);
}

/** UC05: gera um novo código. Se falhar, o código antigo continua valendo (transação). */
export async function regenerarCodigoAction(_estado: EstadoAcao, _formData: FormData): Promise<EstadoAcao> {
  const personal = await exigirSessao("PERSONAL");

  try {
    await regenerarCodigo(personal.id);
  } catch (erro) {
    registrarErro("regenerarCodigo", erro, { usuarioId: personal.id });
    return { erro: "Não foi possível gerar um novo código. O código atual continua valendo." };
  }

  revalidatePath("/personal/codigo");
  redirect("/personal/codigo?novo=1");
}

/**
 * UC08: salva a semana inteira do aluno. Tudo que vem do navegador é validado de novo no servidor,
 * e o vínculo com o aluno é conferido contra o personal da sessão (IDOR). Se a sessão expirou,
 * a guarda leva para Entrar e o rascunho continua guardado no navegador.
 */
export async function salvarTreinoAction(alunoId: unknown, semana: unknown, versao: unknown): Promise<ResultadoSalvar> {
  const personal = await exigirSessao("PERSONAL");

  // Sem revalidatePath: o editor já recebe a semana salva, e recarregar a página
  // agora faria o editor voltar para o dia de hoje no meio da edição. As páginas são dinâmicas.
  try {
    return await salvarTreino(personal.id, alunoId, semana, versao);
  } catch (erro) {
    registrarErro("salvarTreino", erro, { usuarioId: personal.id });
    return { ok: false, erro: "Não foi possível salvar. Tente de novo." };
  }
}
