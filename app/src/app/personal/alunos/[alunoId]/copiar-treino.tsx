"use client";

import { useId, useRef, useState, useTransition } from "react";
import { copiarDia, listarDias, NOMES_DIAS, type Semana } from "@/lib/exercicio";
import { semanaParaCopiarAction } from "../../acoes";

type Aplicar = (nova: Semana, mensagem: string) => void;

const exerciciosTexto = (n: number) => (n === 1 ? "1 exercício" : `${n} exercícios`);

/**
 * UC17: copia o dia aberto para outros dias, substituindo o que havia neles.
 * Tudo acontece no rascunho; o editor oferece Desfazer e só grava em "Salvar treino".
 */
export function CopiarDia({ semana, dia, onAplicar }: { semana: Semana; dia: number; onAplicar: Aplicar }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const [destinos, setDestinos] = useState<number[]>([]);

  function abrir() {
    setDestinos([]);
    dialogo.current?.showModal();
  }

  function alternar(d: number) {
    setDestinos((atual) => (atual.includes(d) ? atual.filter((x) => x !== d) : [...atual, d]));
  }

  function copiar() {
    dialogo.current?.close();
    onAplicar(copiarDia(semana, dia, destinos), `${NOMES_DIAS[dia - 1]} copiada para ${listarDias(destinos)}.`);
  }

  const substituidos = destinos.filter((d) => semana[d - 1].length > 0);

  return (
    <>
      <button type="button" onClick={abrir}>
        Copiar dia
      </button>
      <dialog ref={dialogo} aria-labelledby={idTitulo}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (destinos.length) copiar();
          }}
        >
          <h2 id={idTitulo}>Copiar {NOMES_DIAS[dia - 1]} para</h2>
          <fieldset>
            <legend>Dias de destino</legend>
            {NOMES_DIAS.map((nome, i) => {
              const d = i + 1;
              if (d === dia) return null;
              const atuais = semana[i].length;
              return (
                <label key={nome}>
                  <input type="checkbox" checked={destinos.includes(d)} onChange={() => alternar(d)} />
                  {nome}
                  {atuais > 0 && ` (tem ${exerciciosTexto(atuais)})`}
                </label>
              );
            })}
          </fieldset>
          {substituidos.length > 0 && (
            <p role="note">
              Os exercícios de {listarDias(substituidos)} serão substituídos. Nada muda até você salvar o treino.
            </p>
          )}
          <button type="button" onClick={() => dialogo.current?.close()}>
            Cancelar
          </button>
          <button type="submit" disabled={destinos.length === 0}>
            Copiar
          </button>
        </form>
      </dialog>
    </>
  );
}

type Aluno = { id: string; username: string };

/**
 * UC18: traz a semana de outro aluno do mesmo personal para o rascunho deste.
 * O servidor confere o dono do aluno de origem; a gravação é a de sempre ("Salvar treino").
 */
export function CopiarSemana({
  username,
  outrosAlunos,
  semanaVazia,
  onAplicar,
}: {
  username: string;
  outrosAlunos: Aluno[];
  semanaVazia: boolean;
  onAplicar: Aplicar;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const [origem, setOrigem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, iniciar] = useTransition();

  if (outrosAlunos.length === 0) return null;

  function abrir() {
    setOrigem(null);
    setErro(null);
    dialogo.current?.showModal();
  }

  function copiar() {
    if (!origem) return;
    setErro(null);
    iniciar(async () => {
      const r = await semanaParaCopiarAction(origem);
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      dialogo.current?.close();
      onAplicar(r.semana, `Semana de ${r.username} copiada. Revise e salve o treino.`);
    });
  }

  return (
    <>
      <button type="button" onClick={abrir}>
        Copiar semana de outro aluno
      </button>
      <dialog ref={dialogo} aria-labelledby={idTitulo}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            copiar();
          }}
        >
          <h2 id={idTitulo}>Copiar a semana de outro aluno</h2>
          <fieldset>
            <legend>Copiar de</legend>
            {outrosAlunos.map((a) => (
              <label key={a.id}>
                <input type="radio" name="origem" value={a.id} checked={origem === a.id} onChange={() => setOrigem(a.id)} />
                {a.username}
              </label>
            ))}
          </fieldset>
          {!semanaVazia && (
            <p role="note">
              O treino atual de {username} será substituído pela semana escolhida. Nada muda até você salvar o treino.
            </p>
          )}
          {erro && <p role="alert">{erro}</p>}
          <button type="button" onClick={() => dialogo.current?.close()}>
            Cancelar
          </button>
          <button type="submit" disabled={!origem || carregando}>
            {carregando ? "Copiando..." : "Copiar semana"}
          </button>
        </form>
      </dialog>
    </>
  );
}
