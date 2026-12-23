"use client";

import { cloneElement, useEffect, useRef, useState, useTransition, type ReactElement } from "react";
import Link from "next/link";
import {
  CAMPOS_VAZIOS,
  formatarCarga,
  formatarDescanso,
  formatarSeriesReps,
  lerFormulario,
  LIMITES,
  NOMES_DIAS,
  paraCampos,
  SIGLAS_DIAS,
  type CamposExercicio,
  type Exercicio,
  type Semana,
} from "@/lib/exercicio";
import { resumoSemana } from "@/lib/semana";
import { salvarTreinoAction } from "../../acoes";
import { CopiarDia, CopiarSemana } from "./copiar-treino";

type Props = {
  alunoId: string;
  username: string;
  semanaInicial: Semana;
  versaoInicial: string;
  hoje: number;
  diaInicial: number;
  diasConcluidos: number[];
  /** Outros alunos do mesmo personal com treino, para copiar a semana (UC18). */
  outrosAlunos: { id: string; username: string }[];
};

type Formulario = { indice: number | null; campos: CamposExercicio; erros: Partial<Record<keyof CamposExercicio, string>> };
type Aviso = { texto: string; desfazer?: () => void };

const ATALHOS_REPETICOES = ["8-12", "10", "12", "15", "até a falha"];
const ATALHOS_DESCANSO = [30, 45, 60, 90, 120];
const DURACAO_AVISO_MS = 6000;

const iguais = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const chaveRascunho = (alunoId: string) => `ritmo:rascunho-treino:${alunoId}`;

/** Lê o rascunho guardado no navegador, se for uma semana com 7 dias. */
function lerRascunho(alunoId: string): Semana | null {
  try {
    const bruto = localStorage.getItem(chaveRascunho(alunoId));
    const dados = bruto ? JSON.parse(bruto) : null;
    return Array.isArray(dados) && dados.length === 7 && dados.every(Array.isArray) ? (dados as Semana) : null;
  } catch {
    return null;
  }
}

/**
 * UC08 (design F4): a semana é editada como rascunho e vai para o servidor de uma vez em "Salvar treino".
 * Trocar de dia não perde nada; o rascunho fica guardado no navegador até salvar ou descartar.
 */
export function EditorTreino({
  alunoId,
  username,
  semanaInicial,
  versaoInicial,
  hoje,
  diaInicial,
  diasConcluidos,
  outrosAlunos,
}: Props) {
  const [original, setOriginal] = useState<Semana>(semanaInicial);
  const [semana, setSemana] = useState<Semana>(semanaInicial);
  const [versao, setVersao] = useState(versaoInicial);
  const [dia, setDia] = useState(diaInicial);
  const [form, setForm] = useState<Formulario | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [erroSalvar, setErroSalvar] = useState<{ texto: string; conflito?: boolean; detalhes?: string[] } | null>(null);
  const [rascunhoGuardado, setRascunhoGuardado] = useState<Semana | null>(null);
  // Só começa a gravar rascunho depois de conferir se havia um guardado (senão apagaria o antigo)
  const [conferiuRascunho, setConferiuRascunho] = useState(false);
  const [salvando, iniciarSalvar] = useTransition();
  const dialogo = useRef<HTMLDialogElement>(null);
  const campoNome = useRef<HTMLInputElement>(null);

  const alterado = !iguais(semana, original);
  const exercicios = semana[dia - 1];
  const diasComTreino = original.filter((d) => d.length > 0).length;
  const semanaVazia = semana.every((d) => d.length === 0);

  // Rascunho de uma visita anterior (sessão expirada, conexão caída, aba fechada): oferece de volta
  useEffect(() => {
    const rascunho = lerRascunho(alunoId);
    if (rascunho && !iguais(rascunho, semanaInicial)) setRascunhoGuardado(rascunho);
    setConferiuRascunho(true);
  }, [alunoId, semanaInicial]);

  // Guarda o rascunho enquanto houver alterações; apaga quando não houver
  useEffect(() => {
    if (!conferiuRascunho || rascunhoGuardado) return; // não sobrescrever antes de a pessoa decidir
    try {
      if (alterado) localStorage.setItem(chaveRascunho(alunoId), JSON.stringify(semana));
      else localStorage.removeItem(chaveRascunho(alunoId));
    } catch {
      // Navegador sem armazenamento (modo privado, cota cheia): segue sem rascunho
    }
  }, [alunoId, semana, alterado, rascunhoGuardado, conferiuRascunho]);

  // Fechar ou recarregar a aba com alterações: o navegador pergunta antes
  useEffect(() => {
    if (!alterado) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [alterado]);

  useEffect(() => {
    if (!aviso) return;
    const timer = setTimeout(() => setAviso(null), DURACAO_AVISO_MS);
    return () => clearTimeout(timer);
  }, [aviso]);

  useEffect(() => {
    if (form && !dialogo.current?.open) dialogo.current?.showModal();
    if (!form && dialogo.current?.open) dialogo.current.close();
  }, [form]);

  function trocarDia(novoDia: number, lista: (dia: Exercicio[]) => Exercicio[]) {
    setSemana((atual) => atual.map((d, i) => (i === novoDia - 1 ? lista(d) : d)));
  }

  function abrirNovo() {
    setForm({ indice: null, campos: CAMPOS_VAZIOS, erros: {} });
  }

  function abrirEdicao(indice: number) {
    setForm({ indice, campos: paraCampos(exercicios[indice]), erros: {} });
  }

  function mudarCampo(campo: keyof CamposExercicio, valor: string) {
    setForm((f) => (f ? { ...f, campos: { ...f.campos, [campo]: valor }, erros: { ...f.erros, [campo]: undefined } } : f));
  }

  function salvarExercicio(adicionarOutro: boolean) {
    if (!form) return;
    const resultado = lerFormulario(form.campos);
    if (!resultado.ok) {
      setForm({ ...form, erros: resultado.campos });
      return;
    }
    if (form.indice === null && exercicios.length >= LIMITES.exerciciosPorDia) {
      setForm({ ...form, erros: { nome: `Use no máximo ${LIMITES.exerciciosPorDia} exercícios por dia` } });
      return;
    }
    const { indice } = form;
    trocarDia(dia, (lista) =>
      indice === null ? [...lista, resultado.exercicio] : lista.map((e, i) => (i === indice ? resultado.exercicio : e)),
    );
    if (adicionarOutro) {
      setForm({ indice: null, campos: CAMPOS_VAZIOS, erros: {} });
      campoNome.current?.focus();
    } else {
      setForm(null);
    }
  }

  function remover(indice: number) {
    const diaRemovido = dia;
    const removido = exercicios[indice];
    trocarDia(diaRemovido, (lista) => lista.filter((_, i) => i !== indice));
    setAviso({
      texto: "Exercício removido.",
      desfazer: () => {
        trocarDia(diaRemovido, (lista) => [...lista.slice(0, indice), removido, ...lista.slice(indice)]);
        setAviso(null);
      },
    });
  }

  function mover(indice: number, direcao: -1 | 1) {
    const destino = indice + direcao;
    if (destino < 0 || destino >= exercicios.length) return;
    trocarDia(dia, (lista) => {
      const nova = [...lista];
      [nova[indice], nova[destino]] = [nova[destino], nova[indice]];
      return nova;
    });
  }

  /** UC17/UC18: aplica uma cópia no rascunho, com Desfazer. */
  function aplicarCopia(nova: Semana, mensagem: string) {
    const anterior = semana;
    setSemana(nova);
    setAviso({
      texto: mensagem,
      desfazer: () => {
        setSemana(anterior);
        setAviso(null);
      },
    });
  }

  function descartar() {
    setSemana(original);
    setErroSalvar(null);
    setAviso({ texto: "Alterações descartadas." });
  }

  function salvarTreino() {
    setErroSalvar(null);
    iniciarSalvar(async () => {
      const r = await salvarTreinoAction(alunoId, semana, versao);
      if (r.ok) {
        setOriginal(r.semana);
        setSemana(r.semana);
        setVersao(r.versao);
        setAviso({ texto: "Treino salvo." });
        return;
      }
      setErroSalvar({
        texto: r.erro,
        conflito: r.conflito,
        detalhes: r.problemas?.map((p) =>
          p.dia && p.posicao ? `${NOMES_DIAS[p.dia - 1]}, exercício ${p.posicao}: ${p.mensagem}` : p.mensagem,
        ),
      });
    });
  }

  function recuperarRascunho() {
    if (rascunhoGuardado) setSemana(rascunhoGuardado);
    setRascunhoGuardado(null);
  }

  function descartarRascunho() {
    try {
      localStorage.removeItem(chaveRascunho(alunoId));
    } catch {}
    setRascunhoGuardado(null);
  }

  return (
    <>
      {rascunhoGuardado && (
        <section role="alert">
          <p>Você tem alterações não salvas no treino de {username}. Recuperar?</p>
          <button type="button" onClick={recuperarRascunho}>
            Recuperar
          </button>
          <button type="button" onClick={descartarRascunho}>
            Descartar
          </button>
        </section>
      )}

      <section aria-labelledby="titulo-semana">
        <h2 id="titulo-semana">Esta semana</h2>
        <p>{resumoSemana(diasConcluidos.length, diasComTreino)}</p>
        <Link href={`/personal/alunos/${alunoId}/historico`}>Ver histórico</Link>{" "}
        <CopiarSemana username={username} outrosAlunos={outrosAlunos} semanaVazia={semanaVazia} onAplicar={aplicarCopia} />
      </section>

      <nav aria-label="Dias da semana">
        {SIGLAS_DIAS.map((sigla, i) => {
          const n = i + 1;
          const diaAlterado = !iguais(semana[i], original[i]);
          const partes: string[] = [NOMES_DIAS[i]];
          if (n === hoje) partes.push("hoje");
          if (diasConcluidos.includes(n)) partes.push("concluído");
          if (diaAlterado) partes.push("com alterações");
          return (
            <button key={sigla} type="button" aria-pressed={n === dia} aria-label={`${sigla}: ${partes.join(", ")}`} onClick={() => setDia(n)}>
              {sigla}
              {diasConcluidos.includes(n) && " ✔"}
              {diaAlterado && " •"}
            </button>
          );
        })}
      </nav>

      <section aria-labelledby="titulo-dia">
        <h2 id="titulo-dia">
          {NOMES_DIAS[dia - 1]}
          {dia === hoje && " (hoje)"}
        </h2>

        {semanaVazia ? (
          <p>{username} ainda não tem treino. Adicione o primeiro exercício.</p>
        ) : exercicios.length === 0 ? (
          <p>Descanso</p>
        ) : (
          <ol>
            {exercicios.map((e, i) => (
              <li key={`${dia}-${i}`}>
                <strong>{e.nome}</strong> <span>{formatarSeriesReps(e.series, e.repeticoes)}</span>{" "}
                <span>{[formatarCarga(e.cargaKg) && `Carga ${formatarCarga(e.cargaKg)}`, formatarDescanso(e.descansoSeg) && `Descanso ${formatarDescanso(e.descansoSeg)}`].filter(Boolean).join(" · ")}</span>
                {e.observacao && <p>{e.observacao.split("\n")[0]}</p>}
                <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Mover ${e.nome} para cima`}>
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => mover(i, 1)}
                  disabled={i === exercicios.length - 1}
                  aria-label={`Mover ${e.nome} para baixo`}
                >
                  ↓
                </button>
                <button type="button" onClick={() => abrirEdicao(i)} aria-label={`Editar ${e.nome}`}>
                  Editar
                </button>
                <button type="button" onClick={() => remover(i)} aria-label={`Remover ${e.nome}`}>
                  Remover
                </button>
              </li>
            ))}
          </ol>
        )}

        {exercicios.length > 0 && <CopiarDia semana={semana} dia={dia} onAplicar={aplicarCopia} />}
        <button type="button" onClick={abrirNovo}>
          Adicionar exercício
        </button>
      </section>

      <dialog ref={dialogo} aria-labelledby="titulo-form" onClose={() => setForm(null)}>
        {form && (
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              salvarExercicio(false);
            }}
            noValidate
          >
            <h2 id="titulo-form">
              {form.indice === null ? "Adicionar exercício" : "Editar exercício"} · {NOMES_DIAS[dia - 1]}
            </h2>
            <p>* obrigatório</p>

            <Campo id="ex-nome" rotulo="Nome *" erro={form.erros.nome}>
              <input
                ref={campoNome}
                id="ex-nome"
                value={form.campos.nome}
                onChange={(ev) => mudarCampo("nome", ev.target.value)}
                maxLength={LIMITES.nome}
                autoFocus
              />
            </Campo>

            <Campo id="ex-series" rotulo="Séries *" erro={form.erros.series}>
              <input
                id="ex-series"
                inputMode="numeric"
                value={form.campos.series}
                onChange={(ev) => mudarCampo("series", ev.target.value)}
              />
            </Campo>

            <Campo id="ex-repeticoes" rotulo="Repetições *" erro={form.erros.repeticoes}>
              <input
                id="ex-repeticoes"
                value={form.campos.repeticoes}
                onChange={(ev) => mudarCampo("repeticoes", ev.target.value)}
                maxLength={LIMITES.repeticoes}
                placeholder="ex.: 10-12"
              />
            </Campo>
            <div role="group" aria-label="Atalhos de repetições">
              {ATALHOS_REPETICOES.map((r) => (
                <button key={r} type="button" aria-pressed={form.campos.repeticoes === r} onClick={() => mudarCampo("repeticoes", r)}>
                  {r}
                </button>
              ))}
            </div>

            <Campo id="ex-carga" rotulo="Carga (kg)" erro={form.erros.carga}>
              <input
                id="ex-carga"
                inputMode="decimal"
                value={form.campos.carga}
                onChange={(ev) => mudarCampo("carga", ev.target.value)}
                placeholder="ex.: 12,5"
              />
            </Campo>

            <Campo id="ex-descanso" rotulo="Descanso (segundos)" erro={form.erros.descanso}>
              <input
                id="ex-descanso"
                inputMode="numeric"
                value={form.campos.descanso}
                onChange={(ev) => mudarCampo("descanso", ev.target.value)}
              />
            </Campo>
            <div role="group" aria-label="Atalhos de descanso">
              {ATALHOS_DESCANSO.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={form.campos.descanso === String(s)}
                  onClick={() => mudarCampo("descanso", String(s))}
                >
                  {formatarDescanso(s)}
                </button>
              ))}
            </div>

            <Campo id="ex-observacao" rotulo="Observação" erro={form.erros.observacao}>
              <textarea
                id="ex-observacao"
                value={form.campos.observacao}
                onChange={(ev) => mudarCampo("observacao", ev.target.value)}
                maxLength={LIMITES.observacao}
                rows={3}
              />
            </Campo>

            <button type="button" onClick={() => setForm(null)}>
              Cancelar
            </button>
            {form.indice === null && (
              <button type="button" onClick={() => salvarExercicio(true)}>
                Salvar e adicionar outro
              </button>
            )}
            <button type="submit">Salvar exercício</button>
          </form>
        )}
      </dialog>

      {aviso && (
        <div role="status">
          {aviso.texto}{" "}
          {aviso.desfazer && (
            <button type="button" onClick={aviso.desfazer}>
              Desfazer
            </button>
          )}
        </div>
      )}

      {(alterado || erroSalvar) && (
        <div role="region" aria-label="Alterações do treino">
          {erroSalvar ? (
            <div role="alert">
              <p>{erroSalvar.texto}</p>
              {erroSalvar.detalhes && (
                <ul>
                  {erroSalvar.detalhes.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
              {erroSalvar.conflito && (
                <button type="button" onClick={() => window.location.reload()}>
                  Recarregar
                </button>
              )}
            </div>
          ) : (
            <p>Alterações não salvas</p>
          )}
          {alterado && (
            <>
              <button type="button" onClick={descartar} disabled={salvando}>
                Descartar
              </button>
              <button type="button" onClick={salvarTreino} disabled={salvando}>
                {salvando ? "Salvando..." : "Salvar treino"}
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}

/** Rótulo, campo e mensagem de erro ligada ao campo (aria-describedby). */
function Campo({ id, rotulo, erro, children }: { id: string; rotulo: string; erro?: string; children: ReactElement<Record<string, unknown>> }) {
  return (
    <div>
      <label htmlFor={id}>{rotulo}</label>
      {cloneElement(children, {
        "aria-invalid": erro ? true : undefined,
        "aria-describedby": erro ? `${id}-erro` : undefined,
      })}
      {erro && (
        <p id={`${id}-erro`} role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}
