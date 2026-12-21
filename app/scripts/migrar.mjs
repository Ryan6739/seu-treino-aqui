// Aplica as migrações SQL pendentes, em ordem, cada uma em sua transação.
// JavaScript puro para rodar direto na imagem Docker, sem compilação.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const DIR = path.resolve(process.cwd(), "migracoes");
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL não definida");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();

try {
  // Trava consultiva: evita duas instâncias migrando ao mesmo tempo
  await client.query("SELECT pg_advisory_lock(424242)");
  await client.query(`
    CREATE TABLE IF NOT EXISTS migracao (
      nome        TEXT PRIMARY KEY,
      aplicada_em TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);

  const arquivos = (await readdir(DIR)).filter((f) => f.endsWith(".sql")).sort();
  const { rows } = await client.query("SELECT nome FROM migracao");
  const aplicadas = new Set(rows.map((r) => r.nome));

  for (const arquivo of arquivos) {
    if (aplicadas.has(arquivo)) continue;
    const sql = await readFile(path.join(DIR, arquivo), "utf8");
    console.log(`Aplicando ${arquivo}...`);
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO migracao (nome) VALUES ($1)", [arquivo]);
      await client.query("COMMIT");
    } catch (erro) {
      await client.query("ROLLBACK");
      throw erro;
    }
  }
  console.log("Migrações em dia.");
} finally {
  await client.query("SELECT pg_advisory_unlock(424242)").catch(() => {});
  await client.end();
}
