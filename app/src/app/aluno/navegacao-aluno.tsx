"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconeChave, IconeHalteres, IconeUsuario } from "../componentes/icones";

/**
 * Navegação do aluno (design-uxui.md, seção 2 e 7.8).
 * Sem personal, a aba do meio é "Vincular"; com personal, "Meu treino".
 */
export function NavegacaoAluno({ comPersonal }: { comPersonal: boolean }) {
  const caminho = usePathname();
  const naTelaVincular = caminho.startsWith("/aluno/vincular");
  const mostrarVincular = !comPersonal || naTelaVincular;

  return (
    <nav className="nav-inferior" aria-label="Principal">
      {mostrarVincular ? (
        <Link href="/aluno/vincular" className="nav-inferior__item" aria-current={naTelaVincular ? "page" : undefined}>
          <IconeChave />
          <span>Vincular</span>
        </Link>
      ) : (
        <Link href="/aluno" className="nav-inferior__item" aria-current={caminho.startsWith("/aluno") && !caminho.startsWith("/aluno/vincular") ? "page" : undefined}>
          <IconeHalteres />
          <span>Meu treino</span>
        </Link>
      )}
      <Link href="/perfil" className="nav-inferior__item" aria-current={caminho.startsWith("/perfil") ? "page" : undefined}>
        <IconeUsuario />
        <span>Perfil</span>
      </Link>
    </nav>
  );
}
