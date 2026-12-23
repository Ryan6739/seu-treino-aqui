import Link from "next/link";
import { notFound } from "next/navigation";
import { diaSemanaSchema } from "@/lib/validacao";
import { exigirSessao } from "@/server/guardas";
import { carregarTreino } from "@/server/servicos/treino";
import { listarAlunos } from "@/server/servicos/vinculo";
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
  // UC18: outros alunos do mesmo personal com treino montado, para copiar a semana
  const outrosAlunos = (await listarAlunos(personal.id))
    .filter((a) => a.id !== treino.alunoId && a.diasComTreino > 0)
    .map((a) => ({ id: a.id, username: a.username }));

  return (
    <main>
      <p>
        <Link href="/personal/alunos">← Meus alunos</Link>
      </p>
      <h1>Treino de {treino.username}</h1>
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
        outrosAlunos={outrosAlunos}
      />
    </main>
  );
}
