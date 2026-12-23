import Link from "next/link";
import { notFound } from "next/navigation";
import { diaSemana } from "@/lib/datas";
import { NOMES_DIAS, SIGLAS_DIAS } from "@/lib/exercicio";
import { exigirSessao } from "@/server/guardas";
import { carregarHistorico, SEMANAS_POR_PAGINA } from "@/server/servicos/treino";

export const metadata = { title: "Histórico do aluno · Ritmo" };

/** 21/12 */
function diaMes(dataIso: string): string {
  const [, mes, dia] = dataIso.split("-");
  return `${dia}/${mes}`;
}

function diasConcluidosTexto(n: number): string {
  return n === 1 ? "1 dia concluído" : `${n} dias concluídos`;
}

// UC09: semana atual dia a dia e semanas anteriores, 8 por vez ("Carregar mais")
export default async function PaginaHistorico({
  params,
  searchParams,
}: {
  params: Promise<{ alunoId: string }>;
  searchParams: Promise<{ semanas?: string }>;
}) {
  const personal = await exigirSessao("PERSONAL");
  const { alunoId } = await params;
  const semanas = Number((await searchParams).semanas) || SEMANAS_POR_PAGINA;

  const historico = await carregarHistorico(personal.id, alunoId, semanas);
  if (!historico) notFound();

  const atual = historico.semanaAtual;
  const diasAtuais = new Set(atual.datas.map(diaSemana));

  return (
    <main>
      <p>
        <Link href={`/personal/alunos/${historico.alunoId}`}>← Treino de {historico.username}</Link>
      </p>
      <h1>Histórico de {historico.username}</h1>

      <section aria-labelledby="titulo-atual">
        <h2 id="titulo-atual">
          Esta semana ({diaMes(atual.inicio)} a {diaMes(atual.fim)})
        </h2>
        <ul>
          {SIGLAS_DIAS.map((sigla, i) => (
            <li key={sigla} aria-label={`${NOMES_DIAS[i]}: ${diasAtuais.has(i + 1) ? "concluído" : "não concluído"}`}>
              {sigla} {diasAtuais.has(i + 1) ? "✔" : "–"}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titulo-anteriores">
        <h2 id="titulo-anteriores">Semanas anteriores</h2>
        {historico.anteriores.length === 0 ? (
          <p>Nenhuma conclusão nas semanas anteriores.</p>
        ) : (
          <ul>
            {historico.anteriores.map((s) => (
              <li key={s.inicio}>
                <strong>
                  {diaMes(s.inicio)} a {diaMes(s.fim)}
                </strong>{" "}
                · {diasConcluidosTexto(s.datas.length)}: {s.datas.map((d) => `${SIGLAS_DIAS[diaSemana(d) - 1]} ${diaMes(d)}`).join(", ")}
              </li>
            ))}
          </ul>
        )}
        {historico.temMais && (
          <Link href={`/personal/alunos/${historico.alunoId}/historico?semanas=${semanas + SEMANAS_POR_PAGINA}`}>
            Carregar mais
          </Link>
        )}
      </section>
    </main>
  );
}
