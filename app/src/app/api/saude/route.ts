import { pool } from "@/server/db/pool";
import { registrarErro } from "@/server/log";

// Checagem de saúde para o Docker e o Coolify: o site responde e o banco aceita consultas.
// Não devolve detalhes (versões, erros), para não dar pistas a quem não deveria.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await pool.query("SELECT 1");
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (erro) {
    registrarErro("saude", erro);
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
