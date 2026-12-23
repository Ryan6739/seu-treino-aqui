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
    <main className="pagina pagina--com-nav pagina--largo">
      <Link href={`/personal/alunos/${historico.alunoId}`} className="link-voltar">
        ← Treino de {historico.username}
      </Link>
      <h1 className="titulo-tela" style={{ marginTop: 8 }}>Histórico de {historico.username}</h1>

      <section aria-labelledby="titulo-atual" className="cartao" style={{ marginTop: 24 }}>
        <h2 id="titulo-atual" className="titulo-cartao">
          Semana atual · {diaMes(atual.inicio)} a {diaMes(atual.fim)}
        </h2>
        <ul className="historico-dias">
          {SIGLAS_DIAS.map((sigla, i) => {
            const concluido = diasAtuais.has(i + 1);
            return (
              <li
                key={sigla}
                className={concluido ? "historico-dia historico-dia--concluido" : "historico-dia"}
                aria-label={`${NOMES_DIAS[i]}: ${concluido ? "concluído" : "pendente"}`}
              >
                <span className="historico-dia__nome">{NOMES_DIAS[i]}</span>
                <span>{concluido ? "✔ Concluído" : "Pendente"}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="titulo-anteriores" style={{ marginTop: 32 }}>
        <h2 id="titulo-anteriores" className="titulo-cartao">Semanas anteriores</h2>
        {historico.anteriores.length === 0 ? (
          <p className="texto-secundario">Nenhuma conclusão nas semanas anteriores.</p>
        ) : (
          <ul className="lista-alunos" style={{ marginTop: 12 }}>
            {historico.anteriores.map((s) => (
              <li key={s.inicio} className="cartao">
                <strong className="aluno-linha__nome">
                  Semana de {diaMes(s.inicio)} a {diaMes(s.fim)}
                </strong>
                <p className="texto-secundario" style={{ margin: "4px 0 0", color: "var(--primary)" }}>
                  {diasConcluidosTexto(s.datas.length)}
                </p>
                <p className="texto-secundario" style={{ margin: "4px 0 0" }}>
                  {s.datas.map((d) => `${SIGLAS_DIAS[diaSemana(d) - 1]} ${diaMes(d)}`).join(", ")}
                </p>
              </li>
            ))}
          </ul>
        )}
        {historico.temMais && (
          <Link
            href={`/personal/alunos/${historico.alunoId}/historico?semanas=${semanas + SEMANAS_POR_PAGINA}`}
            className="botao botao--secundario botao--largo"
            style={{ marginTop: 16 }}
          >
            Carregar mais
          </Link>
        )}
      </section>
    </main>
  );
}
