import Link from "next/link";
import { redirect } from "next/navigation";
import { hojeSP, inicioDaSemana, somarDias } from "@/lib/datas";
import { formatarCarga, formatarDescanso, formatarSeriesReps, NOMES_DIAS, SIGLAS_DIAS } from "@/lib/exercicio";
import { resumoSemana } from "@/lib/semana";
import { diaSemanaSchema } from "@/lib/validacao";
import { exigirSessao } from "@/server/guardas";
import { carregarMeuTreino } from "@/server/servicos/conclusao";
import { BotaoConcluir } from "./botao-concluir";

export const metadata = { title: "Meu treino · Ritmo" };

/** Data do dia da semana escolhido, no formato 21/12 (design-uxui.md, seção 10.1). */
function dataDoDia(dia: number): string {
  const segunda = inicioDaSemana(hojeSP());
  const [, mes, d] = somarDias(segunda, dia - 1).split("-");
  return `${d}/${mes}`;
}

// UC11 e UC12: abre no dia de hoje; os outros dias são só para ver
export default async function PaginaMeuTreino({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const aluno = await exigirSessao("ALUNO");
  const treino = await carregarMeuTreino(aluno.id);
  if (!treino) redirect("/aluno/vincular");

  const pedido = diaSemanaSchema.safeParse((await searchParams).dia);
  const dia = pedido.success ? pedido.data : treino.hoje;
  const ehHoje = dia === treino.hoje;
  const exercicios = treino.semana[dia - 1];
  const semTreino = treino.semana.every((d) => d.length === 0);
  const diasComTreino = treino.semana.filter((d) => d.length > 0).length;

  return (
    <main className="pagina pagina--com-nav pagina--largo">
      <p className="texto-secundario">{ehHoje ? "Treino de hoje" : "Treino do dia"}</p>
      <h1 className="titulo-tela titulo-dia">
        {NOMES_DIAS[dia - 1]}, {dataDoDia(dia)}
      </h1>

      <nav aria-label="Dias da semana" className="dias">
        {SIGLAS_DIAS.map((sigla, i) => {
          const n = i + 1;
          const concluido = treino.diasConcluidos.includes(n);
          const hoje = n === treino.hoje;
          // O nome começa pelo texto visível ("Seg"), para quem usa comando de voz (WCAG 2.5.3)
          const rotulo = `${sigla}: ${[NOMES_DIAS[i], hoje && "hoje", concluido && "concluído"].filter(Boolean).join(", ")}`;
          const classes = ["dia", hoje && "dia--hoje", concluido && "dia--concluido"].filter(Boolean).join(" ");
          return (
            <Link
              key={sigla}
              href={hoje ? "/aluno/treino" : `/aluno/treino?dia=${n}`}
              aria-current={n === dia ? "page" : undefined}
              aria-label={rotulo}
              className={classes}
            >
              {sigla}
              {concluido && " ✔"}
            </Link>
          );
        })}
      </nav>

      {!ehHoje && (
        <Link href="/aluno/treino" className="link">
          Voltar para hoje
        </Link>
      )}

      {semTreino ? (
        <p className="aviso">Seu personal ainda não montou seu treino.</p>
      ) : exercicios.length === 0 ? (
        <section className="cartao descanso">
          <h2 className="cartao__titulo">Dia de descanso</h2>
          <p className="texto-secundario">Recuperação também faz parte do treino.</p>
        </section>
      ) : (
        <ol className="lista-exercicios">
          {exercicios.map((e, i) => {
            const primeiraLinha = e.observacao?.split("\n")[0] ?? "";
            return (
              <li key={i} className="cartao exercicio">
                <h2 className="exercicio__nome">{e.nome}</h2>
                <p className="exercicio__series">{formatarSeriesReps(e.series, e.repeticoes)}</p>
                {(e.cargaKg !== null || e.descansoSeg !== null) && (
                  <p className="texto-secundario">
                    {[
                      e.cargaKg !== null && `Carga ${formatarCarga(e.cargaKg)}`,
                      e.descansoSeg !== null && `Descanso ${formatarDescanso(e.descansoSeg)}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {e.observacao && (
                  <details className="observacao">
                    <summary>
                      <span>{primeiraLinha}</span>
                      <span className="observacao__mais"> ver mais</span>
                    </summary>
                    <p className="observacao__texto">{e.observacao}</p>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {!semTreino && exercicios.length > 0 && (
        <div className="area-concluir">
          {ehHoje ? (
            <BotaoConcluir concluido={treino.concluidoHoje} />
          ) : (
            <p className="texto-secundario texto-centro">Você só pode concluir o treino de hoje.</p>
          )}
        </div>
      )}

      {!semTreino && (
        <p className="texto-secundario texto-centro resumo-semana">
          Esta semana: {resumoSemana(treino.diasConcluidos.length, diasComTreino)}
        </p>
      )}
    </main>
  );
}
