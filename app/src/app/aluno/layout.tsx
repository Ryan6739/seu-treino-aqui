import type { ReactNode } from "react";
import { exigirSessao } from "@/server/guardas";
import { personalDoAluno } from "@/server/servicos/vinculo";
import { NavegacaoAluno } from "./navegacao-aluno";

// Toda a área do aluno exige sessão de ALUNO (architecturem.md, seção 5)
export default async function LayoutAluno({ children }: { children: ReactNode }) {
  const aluno = await exigirSessao("ALUNO");
  const comPersonal = Boolean(await personalDoAluno(aluno.id));

  return (
    <div className="area-aluno">
      {children}
      <NavegacaoAluno comPersonal={comPersonal} />
    </div>
  );
}
