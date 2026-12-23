import "server-only";
import { Pool } from "pg";

// Um único pool por processo. Em desenvolvimento, o hot reload do Next
// reutiliza o pool existente em vez de abrir conexões a cada recarga.
const globalParaPool = globalThis as unknown as { pool?: Pool };

function criarPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    // O build do Next importa as rotas para coletar dados, sem consultar o banco.
    // Nesse momento o pool só é criado; ele conecta na primeira consulta.
    if (process.env.NEXT_PHASE === "phase-production-build") {
      return new Pool({ max: 5 });
    }
    throw new Error("DATABASE_URL não definida");
  }
  return new Pool({ connectionString, max: 5 });
}

export const pool = globalParaPool.pool ?? criarPool();

if (process.env.NODE_ENV !== "production") {
  globalParaPool.pool = pool;
}
