import { exigirSessao } from "@/server/guardas";
import { FormularioExcluir } from "./formulario-excluir";

export const metadata = { title: "Excluir minha conta · Ritmo" };

// UC14 / design F7: tela própria, com aviso específico por tipo de conta
export default async function PaginaExcluirConta() {
  const usuario = await exigirSessao();
  const aviso =
    usuario.tipo === "PERSONAL"
      ? "Seu código de convite e os treinos de todos os seus alunos serão apagados. Os alunos voltarão para a tela de vincular."
      : "Seus treinos e conclusões serão apagados.";

  return (
    <main className="pagina">
      <h1 className="titulo-tela">Excluir minha conta</h1>
      <section role="note" className="cartao zona-de-risco" style={{ marginTop: 16 }}>
        <p className="texto-secundario">{aviso}</p>
        <p className="texto-secundario">Não há como recuperar a conta depois.</p>
      </section>
      <FormularioExcluir />
    </main>
  );
}
