import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { garantirSocial, cabSocial } from "@/lib/social";
import { motoristaDaSessao, naoAutorizadoMotorista } from "@/lib/motorista-sessao";
export const dynamic = "force-dynamic";
export async function GET() {
  await garantirSocial();
  const m = await motoristaDaSessao();
  if (!m) return naoAutorizadoMotorista();
  const r = await db.execute(sql`SELECT atualizado_em FROM social_perfis WHERE motorista_id=${m.id}`);
  return NextResponse.json({ foto: r.rows.length ? `/api/social/media/${m.id}?perfil=1&v=${new Date(r.rows[0].atualizado_em as string).getTime()}` : null }, { headers: cabSocial });
}
export async function POST(req: Request) {
  await garantirSocial();
  const m = await motoristaDaSessao();
  if (!m) return naoAutorizadoMotorista();
  if (Number(req.headers.get("content-length")) > 4_000_000) return NextResponse.json({ erro: "Máximo de 3 MB." }, { status: 413 });
  try {
    const f = (await req.formData()).get("foto");
    if (!(f instanceof File) || f.size > 3 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(f.type)) throw new Error();
    const foto = await sharp(Buffer.from(await f.arrayBuffer()), { limitInputPixels: 40_000_000 }).rotate().resize(384, 384, { fit: "cover" }).webp({ quality: 85 }).toBuffer();
    await db.execute(sql`INSERT INTO social_perfis (motorista_id,foto) VALUES (${m.id},${foto}) ON CONFLICT (motorista_id) DO UPDATE SET foto=EXCLUDED.foto, atualizado_em=now()`);
    return NextResponse.json({ ok: true }, { headers: cabSocial });
  } catch { return NextResponse.json({ erro: "Escolha uma foto JPG, PNG ou WebP válida de até 3 MB." }, { status: 400 }); }
}
