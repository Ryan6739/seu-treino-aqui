"use client";

export default function ErroCodigo({ reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <h1>Meu código</h1>
      <p role="alert">Não foi possível carregar seu código.</p>
      <button type="button" onClick={reset}>
        Tentar de novo
      </button>
    </main>
  );
}
