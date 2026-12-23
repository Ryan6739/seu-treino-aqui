import { redirect } from "next/navigation";
import { exigirSessao } from "@/server/guardas";
import { personalDoAluno } from "@/server/servicos/vinculo";

// UC10/UC11: aluno sem personal vai para Vincular; com personal, direto para o treino de hoje
export default async function PaginaAluno() {
  const aluno = await exigirSessao("ALUNO");
  redirect((await personalDoAluno(aluno.id)) ? "/aluno/treino" : "/aluno/vincular");
}
