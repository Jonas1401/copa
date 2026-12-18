import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { garantirSocial, cabSocial } from "@/lib/social";
import { intervaloAudio } from "@/lib/audio-range";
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
  const bytes = new Uint8Array(row.midia as Buffer);
  const tipo = String(row.tipo);
  if (!perfil && tipo.startsWith("audio/")) {
    const headers = { ...cabSocial, "Content-Type": tipo, "Accept-Ranges": "bytes" };
    const range = req.headers.get("range");
    if (range) {
      const intervalo = intervaloAudio(range, bytes.length);
      if (!intervalo) return new NextResponse(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${bytes.length}` } });
      const { inicio, fim } = intervalo;
      return new NextResponse(bytes.slice(inicio, fim + 1), { status: 206, headers: { ...headers, "Content-Range": `bytes ${inicio}-${fim}/${bytes.length}`, "Content-Length": String(fim - inicio + 1) } });
    }
    return new NextResponse(bytes, { headers: { ...headers, "Content-Length": String(bytes.length) } });
  }
  return new NextResponse(bytes, { headers: { ...cabSocial, "Content-Type": tipo } });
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
