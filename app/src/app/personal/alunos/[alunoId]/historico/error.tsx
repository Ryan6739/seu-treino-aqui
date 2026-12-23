"use client";

export default function ErroHistorico({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="pagina pagina--com-nav pagina--largo">
      <p role="alert" className="erro">Não foi possível carregar o histórico.</p>
      <button type="button" className="botao botao--secundario botao--largo" onClick={reset} style={{ marginTop: 16 }}>
        Tentar de novo
      </button>
    </main>
  );
}
