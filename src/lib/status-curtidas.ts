import { sql } from "drizzle-orm";
import { db } from "@/db";

/**
 * Curtida (❤️) nos status — SOMENTE servidor.
 *
 * - Quem vê um status pode curtir: uma única curtida por motorista por status;
 *   tocar de novo remove (descurtir).
 * - A contagem e a lista de quem curtiu são DEVOLVIDAS APENAS AO DONO do
 *   status (a listagem já filtra no SQL com `s.motorista_id = ${donoId}`);
 *   os demais veem só o próprio estado "curtiu ou não" — nada de totais.
 * - Ninguém curte o próprio status.
 */

/**
 * Alterna a curtida do motorista no status:
 * - ainda não curtiu → cria a linha (curtiu: true);
 * - já curtiu → apaga a linha (curtiu: false).
 * Devolve apenas o estado dele — nunca total nem nomes (isso fica com o dono).
 */
export async function alternarCurtida(
  statusId: number,
  motoristaId: number,
): Promise<{ curtiu: boolean } | { erro: string }> {
  if (!Number.isInteger(statusId) || statusId <= 0) return { erro: "Status não encontrado." };
  if (!Number.isInteger(motoristaId) || motoristaId <= 0) return { erro: "Cadastre seu nome no app para curtir." };

  const r = await db.execute(sql`SELECT motorista_id AS "donoId" FROM social_status
    WHERE id=${statusId} AND expira_em > now()`);
  const status = r.rows[0];
  if (!status) return { erro: "Status não encontrado ou já expirou." };
  if (Number(status.donoId) === motoristaId) return { erro: "Você não pode curtir o próprio status." };

  const curtiu = await db.transaction(async (tx) => {
    const apagada = await tx.execute(sql`
      DELETE FROM social_curtidas WHERE status_id=${statusId} AND motorista_id=${motoristaId} RETURNING id`);
    if (apagada.rows.length) return false;
    await tx.execute(sql`
      INSERT INTO social_curtidas (status_id, motorista_id) VALUES (${statusId}, ${motoristaId}) ON CONFLICT DO NOTHING`);
    return true;
  });
  return { curtiu };
}
