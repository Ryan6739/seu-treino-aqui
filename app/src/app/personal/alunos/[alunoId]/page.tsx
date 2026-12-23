import Link from "next/link";
import { notFound } from "next/navigation";
import { diaSemanaSchema } from "@/lib/validacao";
import { exigirSessao } from "@/server/guardas";
import { carregarTreino } from "@/server/servicos/treino";
import { EditorTreino } from "./editor-treino";

export const metadata = { title: "Treino do aluno · Ritmo" };

// UC08 e UC09: o personal monta a semana do aluno. Aluno de outro personal = página inexistente (IDOR)
export default async function PaginaTreinoDoAluno({
  params,
  searchParams,
}: {
  params: Promise<{ alunoId: string }>;
  searchParams: Promise<{ dia?: string }>;
}) {
  const personal = await exigirSessao("PERSONAL");
  const { alunoId } = await params;
  const { dia } = await searchParams;

  const treino = await carregarTreino(personal.id, alunoId);
  if (!treino) notFound();

  const diaPedido = diaSemanaSchema.safeParse(dia);

  return (
    <main className="pagina pagina--com-nav pagina--largo">
      <Link href="/personal/alunos" className="link-voltar">← Meus alunos</Link>
      <h1 className="titulo-tela" style={{ marginTop: 8 }}>{treino.username}</h1>
      <EditorTreino
        // A chave recria o editor quando a versão salva muda (ex.: depois de recarregar)
        key={treino.versao}
        alunoId={treino.alunoId}
        username={treino.username}
        semanaInicial={treino.semana}
        versaoInicial={treino.versao}
        hoje={treino.hoje}
        diaInicial={diaPedido.success ? diaPedido.data : treino.hoje}
        diasConcluidos={treino.diasConcluidos}
      />
    </main>
  );
}
