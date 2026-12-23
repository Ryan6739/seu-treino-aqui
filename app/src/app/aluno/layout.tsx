import type { ReactNode } from "react";
import Link from "next/link";
import { exigirSessao } from "@/server/guardas";

// Toda a área do aluno exige sessão de ALUNO (architecturem.md, seção 5)
export default async function LayoutAluno({ children }: { children: ReactNode }) {
  const usuario = await exigirSessao("ALUNO");

  return (
    <div>
      <header>
        <span>{usuario.username} · Aluno</span>
        <nav aria-label="Principal">
          <Link href="/aluno">Meu treino</Link> <Link href="/perfil">Perfil</Link>
        </nav>
      </header>
      {children}
    </div>
  );
}
