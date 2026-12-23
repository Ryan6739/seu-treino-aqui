import { redirect } from "next/navigation";
import { exigirSessao } from "@/server/guardas";
import { personalDoAluno } from "@/server/servicos/vinculo";
import { FormularioVincular } from "./formulario-vincular";

export const metadata = { title: "Vincular personal · Ritmo" };

// UC10: aluno já vinculado não vê esta tela (precisa desvincular antes, UC13)
export default async function PaginaVincular() {
  const aluno = await exigirSessao("ALUNO");
  if (await personalDoAluno(aluno.id)) redirect("/aluno/treino");

  return (
    <main>
      <h1>Vincular personal</h1>
      <p>Digite o código que seu personal enviou.</p>
      <FormularioVincular />
    </main>
  );
}
