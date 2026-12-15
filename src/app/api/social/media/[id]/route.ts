import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { garantirSocial, cabSocial } from "@/lib/social";
import { motoristaDaSessao, naoAutorizadoMotorista } from "@/lib/motorista-sessao";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
export async function GET(req: Request, { params }: Ctx) {
  await garantirSocial();
  if (!await motoristaDaSessao()) return naoAutorizadoMotorista();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) return new NextResponse(null, { status: 404 });
  const perfil = new URL(req.url).searchParams.has("perfil");
  const r = perfil
    ? await db.execute(sql`SELECT foto AS midia, 'image/webp' AS tipo FROM social_perfis WHERE motorista_id=${id}`)
    : await db.execute(sql`SELECT midia, tipo FROM social_status WHERE id=${id} AND expira_em > now()`);
  const row = r.rows[0];
  if (!row) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(row.midia as Buffer), { headers: { ...cabSocial, "Content-Type": String(row.tipo) } });
}
export async function DELETE(_req: Request, { params }: Ctx) {
  await garantirSocial();
  const m = await motoristaDaSessao();
  if (!m) return naoAutorizadoMotorista();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) return new NextResponse(null, { status: 400 });
  await db.execute(sql`DELETE FROM social_status WHERE id=${id} AND motorista_id=${m.id}`);
  return NextResponse.json({ ok: true }, { headers: cabSocial });
}
