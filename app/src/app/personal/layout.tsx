import type { ReactNode } from "react";
import Link from "next/link";
import { exigirSessao } from "@/server/guardas";

// Toda a área do personal exige sessão de PERSONAL (architecturem.md, seção 5)
export default async function LayoutPersonal({ children }: { children: ReactNode }) {
  const usuario = await exigirSessao("PERSONAL");

  return (
    <div>
      <header>
        <span>{usuario.username} · Personal</span>
        <nav aria-label="Principal">
          <Link href="/personal/alunos">Meus alunos</Link> <Link href="/personal/codigo">Meu código</Link>{" "}
          <Link href="/perfil">Perfil</Link>
        </nav>
      </header>
      {children}
    </div>
  );
}
