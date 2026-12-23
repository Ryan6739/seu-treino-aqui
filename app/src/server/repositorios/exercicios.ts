import "server-only";
import type { Exercicio, Semana } from "@/lib/exercicio";
import { pool } from "../db/pool";
import type { Executor } from "../db/transacao";

/** A semana do vínculo: 7 listas (índice 0 = segunda), cada uma na ordem do personal. */
export async function buscarSemana(vinculoId: string, db: Executor = pool): Promise<Semana> {
  const { rows } = await db.query(
    `SELECT dia_semana, nome, series, repeticoes, carga_kg, descanso_seg, observacao
       FROM exercicio
      WHERE vinculo_id = $1
      ORDER BY dia_semana, ordem`,
    [vinculoId],
  );
  const semana: Semana = [[], [], [], [], [], [], []];
  for (const linha of rows) {
    const exercicio: Exercicio = {
      nome: linha.nome,
      series: linha.series,
      repeticoes: linha.repeticoes,
      // NUMERIC chega como texto do driver pg
      cargaKg: linha.carga_kg === null ? null : Number(linha.carga_kg),
      descansoSeg: linha.descanso_seg,
      observacao: linha.observacao,
    };
    semana[linha.dia_semana - 1].push(exercicio);
  }
  return semana;
}

/**
 * Troca a semana inteira do vínculo pelos exercícios informados.
 * Precisa rodar numa transação: apaga e insere de novo, com `ordem` = posição na lista (1, 2, 3...).
 */
export async function substituirSemana(db: Executor, vinculoId: string, semana: Semana): Promise<void> {
  await db.query(`DELETE FROM exercicio WHERE vinculo_id = $1`, [vinculoId]);

  const valores: unknown[] = [];
  const linhas: string[] = [];
  semana.forEach((dia, indiceDia) => {
    dia.forEach((e, indice) => {
      const base = valores.length;
      valores.push(vinculoId, indiceDia + 1, indice + 1, e.nome, e.series, e.repeticoes, e.cargaKg, e.descansoSeg, e.observacao);
      linhas.push(`(${Array.from({ length: 9 }, (_, i) => `$${base + i + 1}`).join(", ")})`);
    });
  });
  if (linhas.length === 0) return;

  await db.query(
    `INSERT INTO exercicio (vinculo_id, dia_semana, ordem, nome, series, repeticoes, carga_kg, descanso_seg, observacao)
     VALUES ${linhas.join(", ")}`,
    valores,
  );
}
