import Link from "next/link";
import { exigirSessao } from "@/server/guardas";
import { personalDoAluno } from "@/server/servicos/vinculo";
import { NavegacaoAluno } from "../aluno/navegacao-aluno";
import { NavegacaoPersonal } from "../componentes/navegacao-personal";
import { sairAction } from "../acoes-acesso";
import { BotaoComConfirmacao } from "../componentes/botao-com-confirmacao";
import { desvincularPersonalAction } from "./acoes";

export const metadata = { title: "Perfil · Ritmo" };

// Perfil (design 2.3), com a zona de risco no fim (UC14)
export default async function PaginaPerfil() {
  const usuario = await exigirSessao();
  const ehAluno = usuario.tipo === "ALUNO";
  const personal = ehAluno ? await personalDoAluno(usuario.id) : null;

  const conteudo = (
    <main className={ehAluno ? "pagina pagina--com-nav" : "pagina pagina--com-nav pagina--largo"}>
      <h1 className="titulo-tela">Perfil</h1>

      <div className="cartao perfil-cabecalho">
        <span className="avatar" aria-hidden="true">{usuario.username.charAt(0).toUpperCase()}</span>
        <div>
          <p className="perfil-cabecalho__nome">{usuario.username}</p>
          <p className="texto-secundario">
            {ehAluno ? "Aluno" : "Personal"}
            {personal && ` · Personal: ${personal.personalUsername}`}
          </p>
        </div>
      </div>

      <div className="acoes-perfil">
        <form action={sairAction}>
          <button type="submit" className="botao botao--secundario botao--largo">Sair</button>
        </form>

        {personal && (
          <BotaoComConfirmacao
            rotulo="Desvincular do Personal"
            titulo={`Desvincular de ${personal.personalUsername}?`}
            texto="Seus treinos e seu histórico serão apagados. Essa ação não pode ser desfeita."
            rotuloConfirmar="Desvincular"
            acao={desvincularPersonalAction}
            perigo
            classeBotao="botao botao--secundario botao--texto-perigo"
          />
        )}
      </div>

      <section aria-labelledby="titulo-risco" data-zona-de-risco="" className="cartao zona-de-risco">
        <h2 id="titulo-risco" className="zona-de-risco__titulo">Excluir minha conta</h2>
        <p className="texto-secundario">
          {ehAluno
            ? "Seus treinos e conclusões serão apagados. Não há como recuperar a conta depois."
            : "Alunos voltam para a tela de vincular e os treinos são apagados. Não há como recuperar."}
        </p>
        <Link href="/perfil/excluir" className="botao botao--contorno-perigo">Excluir minha conta</Link>
      </section>
    </main>
  );

  // Cada tipo de usuário tem a sua navegação; o perfil não passa pelos layouts de /aluno nem de /personal
  if (ehAluno) {
    return (
      <div className="area-aluno">
        {conteudo}
        <NavegacaoAluno comPersonal={Boolean(personal)} />
      </div>
    );
  }
  return (
    <div className="area-personal">
      {conteudo}
      <NavegacaoPersonal username={usuario.username} />
    </div>
  );
}
