import Link from "next/link";

// Aluno inexistente ou de outro personal: mesma resposta, sem revelar qual dos dois
export default function AlunoNaoEncontrado() {
  return (
    <main className="pagina pagina--com-nav pagina--largo">
      <h1 className="titulo-tela">Aluno não encontrado</h1>
      <p className="texto-secundario" style={{ marginTop: 16 }}>Esse aluno não está na sua lista.</p>
      <Link href="/personal/alunos" className="link link--sublinhado" style={{ marginTop: 16, display: "inline-block" }}>
        Voltar para Meus alunos
      </Link>
    </main>
  );
}
