"use client";

export default function ErroCodigo({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="pagina pagina--com-nav pagina--largo">
      <h1 className="titulo-tela">Meu código</h1>
      <p role="alert" className="erro" style={{ marginTop: 16 }}>Não foi possível carregar seu código.</p>
      <button type="button" className="botao botao--secundario botao--largo" onClick={reset} style={{ marginTop: 16 }}>
        Tentar de novo
      </button>
    </main>
  );
}
