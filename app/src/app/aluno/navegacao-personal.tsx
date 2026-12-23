"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconeChave, IconeUsuario, IconeUsuarios } from "../componentes/icones";

/**
 * Navegação do personal (design-uxui.md, seção 2): barra inferior no celular,
 * menu lateral fixo no desktop (o nome da marca e o usuário aparecem só no desktop).
 */
export function NavegacaoPersonal({ username }: { username: string }) {
  const caminho = usePathname();
  const itens = [
    { href: "/personal/alunos", rotulo: "Meus alunos", Icone: IconeUsuarios, ativo: caminho.startsWith("/personal/alunos") },
    { href: "/personal/codigo", rotulo: "Meu código", Icone: IconeChave, ativo: caminho.startsWith("/personal/codigo") },
    { href: "/perfil", rotulo: "Perfil", Icone: IconeUsuario, ativo: caminho.startsWith("/perfil") },
  ];

  return (
    <nav className="nav-inferior nav-personal" aria-label="Principal">
      <div className="nav-personal__marca" aria-hidden="true">
        <p className="logo logo--pequeno">ritmo</p>
        <p className="texto-secundario">{username} · Personal</p>
      </div>
      {itens.map(({ href, rotulo, Icone, ativo }) => (
        <Link key={href} href={href} className="nav-inferior__item" aria-current={ativo ? "page" : undefined}>
          <Icone />
          <span>{rotulo}</span>
        </Link>
      ))}
    </nav>
  );
}
