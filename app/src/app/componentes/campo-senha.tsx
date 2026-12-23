"use client";

import { useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { rotulo: string; erro?: string };

/** Campo de senha com botão para mostrar e ocultar (design-uxui.md, F1 e F2). */
export function CampoSenha({ id, name, rotulo, erro, ...resto }: Props) {
  const [visivel, setVisivel] = useState(false);
  const idErro = `${id}-erro`;

  return (
    <div className="campo campo-senha">
      <label htmlFor={id}>{rotulo}</label>
      <div className="campo-senha__controle">
      <input
        id={id}
        name={name}
        type={visivel ? "text" : "password"}
        autoComplete={resto.autoComplete ?? "current-password"}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? idErro : undefined}
        {...resto}
      />
      <button type="button" onClick={() => setVisivel((v) => !v)} aria-pressed={visivel}>
        {visivel ? "Ocultar" : "Mostrar"}
      </button>
      </div>
      {erro && <p id={idErro} role="alert" className="erro">{erro}</p>}
    </div>
  );
}
