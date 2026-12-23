import { redirect } from "next/navigation";

// A área do personal começa em Meus alunos
export default function PaginaPersonal() {
  redirect("/personal/alunos");
}
