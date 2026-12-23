"use client";

import { useRef, useState, useTransition } from "react";
import { codigoValido, formatarDigitacao, temCaractereAmbiguo } from "@/lib/codigo";
import { consultarCodigoAction, vincularAction } from "../acoes";

const AVISO_AMBIGUO = "O código não usa 0, O, 1, I nem L. Confira o que seu personal enviou.";

/** F3: campo que formata sozinho, consulta o código e pede confirmação antes de vincular. */
export function FormularioVincular() {
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [personal, setPersonal] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const campo = useRef<HTMLInputElement>(null);

  const ambiguo = temCaractereAmbiguo(codigo);
  const pronto = codigoValido(codigo);
  const mensagem = ambiguo ? AVISO_AMBIGUO : erro;

  function continuar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!pronto || enviando) return;
    setErro(null);
    iniciar(async () => {
      const r = await consultarCodigoAction(codigo);
      if (r.ok) setPersonal(r.personalUsername);
      else setErro(r.erro);
    });
  }

  function vincular() {
    setErro(null);
    iniciar(async () => {
      // Em caso de sucesso, a ação leva para Meu treino
      const r = await vincularAction(codigo);
      if (!r.ok) {
        setPersonal(null);
        setErro(r.erro);
      }
    });
  }

  function naoEEsse() {
    // Volta ao campo com o código ainda preenchido
    setPersonal(null);
    setTimeout(() => campo.current?.focus(), 0);
  }

  if (personal) {
    return (
      <section aria-labelledby="titulo-confirmar" className="formulario">
        <h2 id="titulo-confirmar" className="titulo-cartao">Vincular a {personal}?</h2>
        <button type="button" onClick={vincular} disabled={enviando} className="botao botao--primario">
          {enviando ? "Vinculando..." : "Vincular"}
        </button>
        <button type="button" onClick={naoEEsse} disabled={enviando} className="botao botao--secundario">
          Não é esse
        </button>
      </section>
    );
  }

  return (
    <form onSubmit={continuar} noValidate className="formulario">
      <div className="campo">
      <label htmlFor="codigo">Código de convite</label>
      <input
        ref={campo}
        id="codigo"
        name="codigo"
        value={codigo}
        onChange={(e) => {
          setCodigo(formatarDigitacao(e.target.value));
          setErro(null);
        }}
        placeholder="K7QM-4XB9"
        maxLength={9}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="campo-codigo"
        aria-invalid={mensagem ? true : undefined}
        aria-describedby={mensagem ? "codigo-erro" : undefined}
        autoFocus
      />
      <p className="texto-ajuda">8 letras e números, como K7QM-4XB9. O hífen entra sozinho.</p>
      {mensagem && (
        <p id="codigo-erro" role="alert" className="erro">
          {mensagem}
        </p>
      )}
      </div>
      <button type="submit" className="botao botao--primario" disabled={!pronto || enviando}>
        {enviando ? "Conferindo..." : "Continuar"}
      </button>
    </form>
  );
}
