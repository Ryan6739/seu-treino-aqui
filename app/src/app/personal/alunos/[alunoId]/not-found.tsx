import Link from "next/link";

// Aluno inexistente ou de outro personal: mesma resposta, sem revelar qual dos dois
export default function AlunoNaoEncontrado() {
  return (
    <main>
      <h1>Aluno não encontrado</h1>
      <p>Esse aluno não está na sua lista.</p>
      <Link href="/personal/alunos">Voltar para Meus alunos</Link>
    </main>
  );
}
