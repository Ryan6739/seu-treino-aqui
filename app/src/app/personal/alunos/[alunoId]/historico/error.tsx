"use client";

export default function ErroHistorico({ reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <p role="alert">Não foi possível carregar o histórico.</p>
      <button type="button" onClick={reset}>
        Tentar de novo
      </button>
    </main>
  );
}
