"use client";

// Estado de erro de Meus alunos (design-uxui.md, seção 4)
export default function ErroAlunos({ reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <h1>Meus alunos</h1>
      <p role="alert">Não foi possível carregar seus alunos.</p>
      <button type="button" onClick={reset}>
        Tentar de novo
      </button>
    </main>
  );
}
