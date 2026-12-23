// Limpeza diária: apaga sessões expiradas e tentativas de login com mais de 1 dia.
// JavaScript puro, como migrar.mjs, para rodar direto na imagem Docker.
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL não definida");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();

try {
  const sessoes = await client.query(`DELETE FROM sessao WHERE expira_em <= now()`);
  const tentativas = await client.query(
    `DELETE FROM tentativa_login WHERE criado_em < now() - interval '1 day'`,
  );
  console.log(`Sessões expiradas apagadas: ${sessoes.rowCount}`);
  console.log(`Tentativas antigas apagadas: ${tentativas.rowCount}`);
} finally {
  await client.end();
}
