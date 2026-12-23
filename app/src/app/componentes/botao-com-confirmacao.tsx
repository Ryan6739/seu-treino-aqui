"use client";

import { useActionState, useId, useRef } from "react";

type Estado = { erro?: string } | null;

type Props = {
  /** Texto do botão que abre a confirmação. */
  rotulo: string;
  /** Pergunta e explicação mostradas na confirmação. */
  titulo: string;
  texto: string;
  /** Texto do botão que confirma. */
  rotuloConfirmar: string;
  /** Ação de servidor chamada ao confirmar. */
  acao: (estado: Estado, formData: FormData) => Promise<Estado>;
  /** Campos escondidos enviados junto (ex.: id do aluno). */
  campos?: Record<string, string>;
  /** Ação destrutiva: o botão de confirmar usa o estilo de perigo. */
  perigo?: boolean;
};

/**
 * Botão que pede confirmação antes de uma ação que não tem volta (design-uxui.md, seção 7.6).
 * Cancelar é o botão padrão; o erro aparece dentro da própria confirmação.
 */
export function BotaoComConfirmacao({ rotulo, titulo, texto, rotuloConfirmar, acao, campos, perigo }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const [estado, enviar, enviando] = useActionState<Estado, FormData>(acao, null);

  return (
    <>
      <button type="button" onClick={() => dialogo.current?.showModal()}>
        {rotulo}
      </button>

      <dialog ref={dialogo} aria-labelledby={idTitulo}>
        <form action={enviar}>
          {Object.entries(campos ?? {}).map(([nome, valor]) => (
            <input key={nome} type="hidden" name={nome} value={valor} />
          ))}
          <h2 id={idTitulo}>{titulo}</h2>
          <p>{texto}</p>
          {estado?.erro && <p role="alert">{estado.erro}</p>}
          <button type="button" autoFocus onClick={() => dialogo.current?.close()}>
            Cancelar
          </button>
          <button type="submit" disabled={enviando} data-perigo={perigo ? "" : undefined}>
            {enviando ? "Aguarde..." : rotuloConfirmar}
          </button>
        </form>
      </dialog>
    </>
  );
}
