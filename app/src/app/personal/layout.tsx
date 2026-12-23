import type { ReactNode } from "react";
import { exigirSessao } from "@/server/guardas";
import { NavegacaoPersonal } from "../componentes/navegacao-personal";

// Toda a área do personal exige sessão de PERSONAL (architecturem.md, seção 5)
export default async function LayoutPersonal({ children }: { children: ReactNode }) {
  const usuario = await exigirSessao("PERSONAL");

  return (
    <div className="area-personal">
      {children}
      <NavegacaoPersonal username={usuario.username} />
    </div>
  );
}
