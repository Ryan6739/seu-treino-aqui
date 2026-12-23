import { exigirSessao } from "@/server/guardas";
import { obterCodigo } from "@/server/servicos/codigo";
import { listarAlunos } from "@/server/servicos/vinculo";
import { CompartilharCodigo } from "../../../componentes/compartilhar-codigo";
import { ListaAlunos } from "./lista-alunos";

export const metadata = { title: "Meus alunos · Ritmo" };

// UC06: alunos vinculados, com "X de Y dias" da semana atual
export default async function PaginaMeusAlunos({
  searchParams,
}: {
  searchParams: Promise<{ desvinculado?: string }>;
}) {
  const personal = await exigirSessao("PERSONAL");
  // Só mostra o aviso para um nome de usuário válido: a URL não vira lugar para texto qualquer
  const { desvinculado } = await searchParams;
  const alunos = await listarAlunos(personal.id);

  return (
    <main className="pagina pagina--com-nav pagina--largo">
      <p className="texto-secundario">{personal.username} · Personal</p>
      <h1 className="titulo-tela">Meus alunos</h1>

      {desvinculado && /^[a-zA-Z0-9_.]{3,30}$/.test(desvinculado) && (
        <p role="status" className="aviso" style={{ marginTop: 16 }}>{desvinculado} foi desvinculado.</p>
      )}

      {alunos.length === 0 ? (
        <section className="estado-vazio">
          <p className="texto-secundario">Nenhum aluno ainda. Compartilhe seu código para começar.</p>
          <CompartilharCodigo codigo={await obterCodigo(personal.id)} />
        </section>
      ) : (
        <ListaAlunos alunos={alunos} />
      )}
    </main>
  );
}
