"use client";

import { cloneElement, useEffect, useRef, useState, useTransition, type ReactElement } from "react";
import Link from "next/link";
import {
  CAMPOS_VAZIOS,
  formatarCarga,
  formatarDescanso,
  formatarSeriesReps,
  lerDescanso,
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

type Props = {
  alunoId: string;
  username: string;
  semanaInicial: Semana;
  versaoInicial: string;
  hoje: number;
  diaInicial: number;
  diasConcluidos: number[];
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
export function EditorTreino({ alunoId, username, semanaInicial, versaoInicial, hoje, diaInicial, diasConcluidos }: Props) {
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
    if (form && !dialogo.current?.open) {
      dialogo.current?.showModal();
      // O foco vai para o Nome ao abrir (e não para o botão Voltar, que vem antes no formulário)
      campoNome.current?.focus();
    }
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
        <section role="alert" className="aviso">
          <p>Você tem alterações não salvas no treino de {username}. Recuperar?</p>
          <div className="acoes-perfil">
            <button type="button" className="botao botao--primario" onClick={recuperarRascunho}>
              Recuperar
            </button>
            <button type="button" className="botao botao--secundario" onClick={descartarRascunho}>
              Descartar
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="titulo-semana" className="resumo-semana">
        <div>
          <h2 id="titulo-semana" className="titulo-cartao">Esta semana</h2>
          <p className="texto-secundario">{resumoSemana(diasConcluidos.length, diasComTreino)}</p>
        </div>
        <Link href={`/personal/alunos/${alunoId}/historico`} className="link link--sublinhado">
          Ver histórico
        </Link>
      </section>

      <nav aria-label="Dias da semana" className="dias">
        {SIGLAS_DIAS.map((sigla, i) => {
          const n = i + 1;
          const diaAlterado = !iguais(semana[i], original[i]);
          const partes: string[] = [NOMES_DIAS[i]];
          if (n === hoje) partes.push("hoje");
          if (diasConcluidos.includes(n)) partes.push("concluído");
          if (diaAlterado) partes.push("com alterações");
          const classes = ["dia"];
          if (n === hoje) classes.push("dia--hoje");
          if (diasConcluidos.includes(n)) classes.push("dia--concluido");
          return (
            <button
              key={sigla}
              type="button"
              className={classes.join(" ")}
              aria-pressed={n === dia}
              aria-label={`${sigla}: ${partes.join(", ")}`}
              onClick={() => setDia(n)}
            >
              {sigla}
              {diasConcluidos.includes(n) && <span aria-hidden="true"> ✔</span>}
              {diaAlterado && <span aria-hidden="true"> •</span>}
            </button>
          );
        })}
      </nav>

      <section aria-labelledby="titulo-dia" className="cartao">
        <h2 id="titulo-dia" className="cartao__titulo">
          {NOMES_DIAS[dia - 1]}
          {dia === hoje && " (hoje)"}
        </h2>

        {semanaVazia ? (
          <p className="texto-secundario">{username} ainda não tem treino. Adicione o primeiro exercício.</p>
        ) : exercicios.length === 0 ? (
          <p className="descanso-vazio">Descanso</p>
        ) : (
          <ol className="lista-exercicios lista-exercicios--linhas">
            {exercicios.map((e, i) => (
              <li key={`${dia}-${i}`} className="exercicio-editor">
                <div className="exercicio-editor__topo">
                  <strong className="exercicio-editor__nome">{e.nome}</strong>
                  <details className="menu">
                    <summary aria-label={`Mais ações para ${e.nome}`}>⋯</summary>
                    <div className="menu__conteudo">
                      <button type="button" className="menu__item" onClick={() => abrirEdicao(i)} aria-label={`Editar ${e.nome}`}>
                        Editar
                      </button>
                      <button
                        type="button"
                        className="menu__item menu__item--perigo"
                        onClick={() => remover(i)}
                        aria-label={`Remover ${e.nome}`}
                      >
                        Remover
                      </button>
                    </div>
                  </details>
                </div>
                <p className="exercicio-editor__series">{formatarSeriesReps(e.series, e.repeticoes)}</p>
                <p className="exercicio-editor__detalhes">
                  {[formatarCarga(e.cargaKg) && `Carga ${formatarCarga(e.cargaKg)}`, formatarDescanso(e.descansoSeg) && `Descanso ${formatarDescanso(e.descansoSeg)}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {e.observacao && <p className="observacao__texto">{e.observacao.split("\n")[0]}</p>}
                <div className="exercicio-editor__ordem">
                  <button
                    type="button"
                    className="botao-icone"
                    onClick={() => mover(i, -1)}
                    disabled={i === 0}
                    aria-label={`Mover ${e.nome} para cima`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="botao-icone"
                    onClick={() => mover(i, 1)}
                    disabled={i === exercicios.length - 1}
                    aria-label={`Mover ${e.nome} para baixo`}
                  >
                    ↓
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}

        <button type="button" className="botao botao--secundario botao--largo" onClick={abrirNovo}>
          + Adicionar exercício
        </button>
      </section>

      <dialog ref={dialogo} className="folha" aria-labelledby="titulo-form" onClose={() => setForm(null)}>
        {form && (
          <form
            className="formulario"
            onSubmit={(ev) => {
              ev.preventDefault();
              salvarExercicio(false);
            }}
            noValidate
          >
            <div className="cabecalho-tela">
              <button type="button" className="botao botao--texto" onClick={() => setForm(null)}>
                ← Voltar
              </button>
            </div>
            <h2 id="titulo-form" className="titulo-tela">
              {form.indice === null ? "Novo exercício" : "Editar exercício"}
            </h2>
            <p className="texto-secundario">
              {NOMES_DIAS[dia - 1]} · {username}
            </p>
            <p className="campo-legenda">* obrigatório</p>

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
            <div role="group" aria-label="Atalhos de repetições" className="atalhos">
              {ATALHOS_REPETICOES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className="atalho"
                  aria-pressed={form.campos.repeticoes === r}
                  onClick={() => mudarCampo("repeticoes", r)}
                >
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

            <Campo id="ex-descanso" rotulo="Descanso" erro={form.erros.descanso}>
              <input
                id="ex-descanso"
                value={form.campos.descanso}
                onChange={(ev) => mudarCampo("descanso", ev.target.value)}
                placeholder="ex.: 1:30 ou 90 s"
              />
            </Campo>
            <div role="group" aria-label="Atalhos de descanso" className="atalhos">
              {ATALHOS_DESCANSO.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="atalho"
                  aria-pressed={lerDescanso(form.campos.descanso) === s}
                  onClick={() => mudarCampo("descanso", formatarDescanso(s) ?? "")}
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

            <div className="acoes-formulario">
              <button type="submit" className="botao botao--primario botao--largo">
                Salvar exercício
              </button>
              {form.indice === null && (
                <button type="button" className="botao botao--secundario botao--largo" onClick={() => salvarExercicio(true)}>
                  Salvar e adicionar outro
                </button>
              )}
            </div>
          </form>
        )}
      </dialog>

      {aviso && (
        <div role="status" className="toast">
          <span>{aviso.texto}</span>
          {aviso.desfazer && (
            <button type="button" className="botao botao--texto" onClick={aviso.desfazer}>
              Desfazer
            </button>
          )}
        </div>
      )}

      {(alterado || erroSalvar) && (
        <div role="region" aria-label="Alterações do treino" className="barra-alteracoes">
          {erroSalvar ? (
            <div role="alert" className="erro">
              <p>{erroSalvar.texto}</p>
              {erroSalvar.detalhes && (
                <ul>
                  {erroSalvar.detalhes.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
              {erroSalvar.conflito && (
                <button type="button" className="botao botao--secundario" onClick={() => window.location.reload()}>
                  Recarregar
                </button>
              )}
            </div>
          ) : (
            <p className="barra-alteracoes__texto">Alterações não salvas</p>
          )}
          {alterado && (
            <div className="acoes-perfil">
              <button type="button" className="botao botao--secundario" onClick={descartar} disabled={salvando}>
                Descartar
              </button>
              <button type="button" className="botao botao--primario" onClick={salvarTreino} disabled={salvando}>
                {salvando ? "Salvando..." : "Salvar treino"}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** Rótulo, campo e mensagem de erro ligada ao campo (aria-describedby). */
function Campo({ id, rotulo, erro, children }: { id: string; rotulo: string; erro?: string; children: ReactElement<Record<string, unknown>> }) {
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {cloneElement(children, {
        "aria-invalid": erro ? true : undefined,
        "aria-describedby": erro ? `${id}-erro` : undefined,
      })}
      {erro && (
        <p id={`${id}-erro`} role="alert" className="erro">
          {erro}
        </p>
      )}
    </div>
  );
}
