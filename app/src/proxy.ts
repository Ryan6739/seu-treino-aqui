import { NextResponse, type NextRequest } from "next/server";

// Guarda o caminho pedido em um cabeçalho, para a tela de Entrar lembrar de onde a pessoa veio (UC15).
// A checagem da sessão em si fica em server/guardas.ts, porque precisa do banco.
export function proxy(request: NextRequest) {
  const cabecalhos = new Headers(request.headers);
  cabecalhos.set("x-caminho", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers: cabecalhos } });
}

export const config = {
  matcher: ["/personal/:path*", "/aluno/:path*", "/perfil/:path*"],
};
