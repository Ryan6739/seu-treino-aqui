"use client";

import { useEffect, useState } from "react";

/**
 * F9: Compartilhar (quando o navegador permite) e Copiar o código.
 * Copiar vira "✔ Copiado" por 2 segundos.
 */
export function CompartilharCodigo({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false);
  const [podeCompartilhar, setPodeCompartilhar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // navigator só existe no navegador; checar depois de montar evita diferença com o HTML do servidor
  useEffect(() => {
    setPodeCompartilhar(typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    if (!copiado) return;
    const timer = setTimeout(() => setCopiado(false), 2000);
    return () => clearTimeout(timer);
  }, [copiado]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
      setErro(null);
      setCopiado(true);
    } catch {
      setErro("Não foi possível copiar. Selecione o código e copie manualmente.");
    }
  }

  async function compartilhar() {
    try {
      await navigator.share({
        text: `Use o código ${codigo} para se vincular a mim no Ritmo: ${window.location.origin}`,
      });
    } catch {
      // A pessoa fechou o menu de compartilhamento: nada a fazer
    }
  }

  return (
    <div className="compartilhar">
      {podeCompartilhar && (
        <button type="button" className="botao botao--primario botao--largo" onClick={compartilhar}>
          Compartilhar
        </button>
      )}
      <button
        type="button"
        className={`botao ${podeCompartilhar ? "botao--secundario" : "botao--primario"} botao--largo`}
        onClick={copiar}
        aria-live="polite"
      >
        {copiado ? "✔ Copiado" : "Copiar código"}
      </button>
      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}
    </div>
  );
}
