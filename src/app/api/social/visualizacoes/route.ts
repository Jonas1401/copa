import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { garantirSocial, cabSocial } from "@/lib/social";
import { motoristaDaSessao, naoAutorizadoMotorista } from "@/lib/motorista-sessao";

export const dynamic = "force-dynamic";

/** Registra apenas abertura do status de outra pessoa, nunca a miniatura. */
export async function POST(req: Request) {
  const motorista = await motoristaDaSessao();
  if (!motorista) return naoAutorizadoMotorista();
  const corpo = await req.json().catch(() => null);
  const id: unknown = corpo?.statusId;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
    return NextResponse.json({ erro: "Status inválido." }, { status: 400, headers: cabSocial });
  }
  await garantirSocial();
  await db.execute(sql`
    INSERT INTO social_visualizacoes (status_id, motorista_id)
    SELECT id, ${motorista.id} FROM social_status
    WHERE id=${id} AND motorista_id <> ${motorista.id} AND expira_em > now()
    ON CONFLICT (status_id, motorista_id) DO NOTHING
  `);
  // Não revela se o status existe, seu dono ou quem o viu.
  return NextResponse.json({ ok: true }, { headers: cabSocial });
}
