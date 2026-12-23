"use client";

// Estado de erro de Meus alunos (design-uxui.md, seção 4)
export default function ErroAlunos({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="pagina pagina--com-nav pagina--largo">
      <h1 className="titulo-tela">Meus alunos</h1>
      <p role="alert" className="erro" style={{ marginTop: 16 }}>Não foi possível carregar seus alunos.</p>
      <button type="button" className="botao botao--secundario botao--largo" onClick={reset} style={{ marginTop: 16 }}>
        Tentar de novo
      </button>
    </main>
  );
}
