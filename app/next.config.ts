import type { NextConfig } from "next";

const producao = process.env.NODE_ENV === "production";

// Política de conteúdo: só recursos do próprio site.
// 'unsafe-inline' em scripts é exigido pelos scripts inline do Next; trocar por nonce é uma melhoria
// futura (exige gerar o nonce no proxy). O React já escapa tudo que é exibido.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${producao ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Gera um servidor autocontido, usado pela imagem Docker
  output: "standalone",
  // Não anuncia "X-Powered-By: Next.js"
  poweredByHeader: false,
  // Pacotes nativos ou só-servidor não entram no bundle do cliente
  serverExternalPackages: ["pg"],
  async headers() {
    const cabecalhos = [
      { key: "Content-Security-Policy", value: csp },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    if (producao) {
      // Só faz efeito em HTTPS: o navegador passa a recusar HTTP para o site por 2 anos
      cabecalhos.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
    }
    return [{ source: "/:path*", headers: cabecalhos }];
  },
};

export default nextConfig;
