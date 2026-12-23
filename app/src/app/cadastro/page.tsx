import { redirect } from "next/navigation";
import { areaInicial, voltarSeguro } from "@/lib/navegacao";
import { usuarioAtual } from "@/server/guardas";
import { FormularioCadastro } from "./formulario-cadastro";

export const metadata = { title: "Cadastrar" };

type Props = { searchParams: Promise<{ voltar?: string }> };

export default async function PaginaCadastro({ searchParams }: Props) {
  const { voltar: voltarBruto } = await searchParams;
  const voltar = voltarSeguro(voltarBruto);

  const usuario = await usuarioAtual();
  if (usuario) {
    redirect(areaInicial(usuario.tipo));
  }

  return (
    <main className="pagina">
      <h1 className="titulo-tela" style={{ marginTop: 16 }}>Criar conta</h1>
      <FormularioCadastro voltar={voltar} />
    </main>
  );
}
