// Estado carregando de Meus alunos (design-uxui.md, seção 4)
export default function CarregandoAlunos() {
  return (
    <main className="pagina pagina--com-nav pagina--largo" aria-busy="true">
      <h1 className="titulo-tela">Meus alunos</h1>
      <p className="texto-secundario" style={{ marginTop: 16 }}>Carregando seus alunos...</p>
    </main>
  );
}
