import Link from "next/link";
import { exigirSessao } from "@/server/guardas";
import { personalDoAluno } from "@/server/servicos/vinculo";
import { sairAction } from "../acoes-acesso";
import { BotaoComConfirmacao } from "../componentes/botao-com-confirmacao";
import { desvincularPersonalAction } from "./acoes";

export const metadata = { title: "Perfil · Ritmo" };

// Perfil (design 2.3), com a zona de risco no fim (UC14)
export default async function PaginaPerfil() {
  const usuario = await exigirSessao();
  const ehAluno = usuario.tipo === "ALUNO";
  const personal = ehAluno ? await personalDoAluno(usuario.id) : null;

  return (
    <main>
      <nav aria-label="Principal">
        {ehAluno ? (
          <Link href="/aluno">Meu treino</Link>
        ) : (
          <>
            <Link href="/personal/alunos">Meus alunos</Link> <Link href="/personal/codigo">Meu código</Link>
          </>
        )}
      </nav>

      <h1>Perfil</h1>
      <p>
        <span aria-hidden="true">{usuario.username.charAt(0).toUpperCase()}</span> <strong>{usuario.username}</strong>{" "}
        · {ehAluno ? "Aluno" : "Personal"}
      </p>

      {personal && (
        <section aria-labelledby="titulo-personal">
          <h2 id="titulo-personal">Seu personal: {personal.personalUsername}</h2>
          <BotaoComConfirmacao
            rotulo="Desvincular do Personal"
            titulo={`Desvincular de ${personal.personalUsername}?`}
            texto="Seus treinos e seu histórico serão apagados. Essa ação não pode ser desfeita."
            rotuloConfirmar="Desvincular"
            acao={desvincularPersonalAction}
            perigo
          />
        </section>
      )}

      <form action={sairAction}>
        <button type="submit">Sair</button>
      </form>

      <section aria-labelledby="titulo-risco" data-zona-de-risco="">
        <h2 id="titulo-risco">Excluir minha conta</h2>
        <p>
          {ehAluno
            ? "Seus treinos e conclusões serão apagados. Não há como recuperar a conta depois."
            : "Alunos voltam para a tela de vincular e os treinos são apagados. Não há como recuperar."}
        </p>
        <Link href="/perfil/excluir">Excluir minha conta</Link>
      </section>
    </main>
  );
}
