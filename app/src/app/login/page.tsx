import { redirect } from "next/navigation";
import { areaInicial, voltarSeguro } from "@/lib/navegacao";
import { usuarioAtual } from "@/server/guardas";
import { FormularioLogin } from "./formulario-login";

export const metadata = { title: "Entrar" };

type Props = { searchParams: Promise<{ voltar?: string; motivo?: string }> };

export default async function PaginaLogin({ searchParams }: Props) {
  const { voltar: voltarBruto, motivo } = await searchParams;
  const voltar = voltarSeguro(voltarBruto);

  // Quem já está logado não precisa entrar de novo
  const usuario = await usuarioAtual();
  if (usuario) {
    redirect(voltar ?? areaInicial(usuario.tipo));
  }

  const aviso =
    motivo === "expirada"
      ? "Sua sessão expirou. Entre novamente."
      : motivo === "excluida"
        ? "Sua conta foi excluída."
        : undefined;

  return (
    <main className="pagina">
      <h1 className="sr-only">Entrar</h1>
      <p className="logo" aria-hidden="true">ritmo</p>
      <p className="texto-secundario cabecalho-tela">Entre na sua conta</p>
      <FormularioLogin voltar={voltar} aviso={aviso} />
    </main>
  );
}
