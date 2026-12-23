import { redirect } from "next/navigation";
import { areaInicial } from "@/lib/navegacao";
import { usuarioAtual } from "@/server/guardas";

// Redireciona conforme a sessão (architecturem.md, seção 6)
export default async function Inicio() {
  const usuario = await usuarioAtual();
  redirect(usuario ? areaInicial(usuario.tipo) : "/login");
}
