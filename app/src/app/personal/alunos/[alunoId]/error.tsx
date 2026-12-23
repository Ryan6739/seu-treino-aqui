"use client";

export default function ErroTreino({ reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <p role="alert">Não foi possível carregar o treino.</p>
      <button type="button" onClick={reset}>
        Tentar de novo
      </button>
    </main>
  );
}
