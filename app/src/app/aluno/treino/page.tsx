import Link from "next/link";
import { redirect } from "next/navigation";
import { formatarCarga, formatarDescanso, formatarSeriesReps, NOMES_DIAS, SIGLAS_DIAS } from "@/lib/exercicio";
import { resumoSemana } from "@/lib/semana";
import { diaSemanaSchema } from "@/lib/validacao";
import { exigirSessao } from "@/server/guardas";
import { carregarMeuTreino } from "@/server/servicos/conclusao";
import { BotaoConcluir } from "./botao-concluir";
import { marcarExercicioAction } from "../acoes";

export const metadata = { title: "Meu treino · Ritmo" };

// UC11 e UC12: abre no dia de hoje; os outros dias são só para ver
export default async function PaginaMeuTreino({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string; marcar?: string }>;
}) {
  const aluno = await exigirSessao("ALUNO");
  const treino = await carregarMeuTreino(aluno.id);
  if (!treino) redirect("/aluno/vincular");

  const { dia: diaBruto, marcar } = await searchParams;
  const pedido = diaSemanaSchema.safeParse(diaBruto);
  const dia = pedido.success ? pedido.data : treino.hoje;
  const ehHoje = dia === treino.hoje;
  const exercicios = treino.semana[dia - 1];
  const semTreino = treino.semana.every((d) => d.length === 0);
  const diasComTreino = treino.semana.filter((d) => d.length > 0).length;

  return (
    <main>
      <p>Treino de {ehHoje ? "hoje" : NOMES_DIAS[dia - 1].toLowerCase()}</p>
      <h1>
        {NOMES_DIAS[dia - 1]}
        {ehHoje && " (hoje)"}
      </h1>
      {!ehHoje && <Link href="/aluno/treino">Hoje</Link>}

      <nav aria-label="Dias da semana">
        {SIGLAS_DIAS.map((sigla, i) => {
          const n = i + 1;
          const concluido = treino.diasConcluidos.includes(n);
          // O nome começa pelo texto visível ("Seg"), para quem usa comando de voz (WCAG 2.5.3)
          const rotulo = `${sigla}: ${[NOMES_DIAS[i], n === treino.hoje && "hoje", concluido && "concluído"].filter(Boolean).join(", ")}`;
          return (
            <Link
              key={sigla}
              href={n === treino.hoje ? "/aluno/treino" : `/aluno/treino?dia=${n}`}
              aria-current={n === dia ? "page" : undefined}
              aria-label={rotulo}
            >
              {sigla}
              {concluido && " ✔"}
            </Link>
          );
        })}
      </nav>

      {semTreino ? (
        <p>Seu personal ainda não montou seu treino.</p>
      ) : exercicios.length === 0 ? (
        <section>
          <h2>Dia de descanso</h2>
          <p>Recuperação também faz parte do treino.</p>
        </section>
      ) : (
        <ol>
          {exercicios.map((e, i) => {
            const ordem = i + 1;
            const feito = ehHoje && treino.feitosHoje.includes(ordem);
            return (
            <li key={i}>
              <h2>{e.nome}</h2>
              <p>{formatarSeriesReps(e.series, e.repeticoes)}</p>
              {ehHoje && (
                <form action={marcarExercicioAction}>
                  <input type="hidden" name="dia" value={dia} />
                  <input type="hidden" name="ordem" value={ordem} />
                  <input type="hidden" name="marcado" value={feito ? "0" : "1"} />
                  <button type="submit">{feito ? "✔ Feito (desfazer)" : "Marcar como feito"}</button>
                </form>
              )}
              {(e.cargaKg !== null || e.descansoSeg !== null) && (
                <p>
                  {[
                    e.cargaKg !== null && `Carga ${formatarCarga(e.cargaKg)}`,
                    e.descansoSeg !== null && `Descanso ${formatarDescanso(e.descansoSeg)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {e.observacao && <p style={{ whiteSpace: "pre-line" }}>{e.observacao}</p>}
            </li>
            );
          })}
        </ol>
      )}

      {ehHoje && exercicios.length > 0 && (
        <p role="status">
          {treino.feitosHoje.length} de {exercicios.length} exercícios feitos
        </p>
      )}
      {marcar === "erro" && <p role="alert">Não foi possível marcar o exercício. Tente de novo.</p>}

      {!semTreino && exercicios.length > 0 &&
        (ehHoje ? (
          <BotaoConcluir concluido={treino.concluidoHoje} />
        ) : (
          <p>Você só pode concluir o treino de hoje.</p>
        ))}

      {!semTreino && <p>Esta semana: {resumoSemana(treino.diasConcluidos.length, diasComTreino)}</p>}
    </main>
  );
}
