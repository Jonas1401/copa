import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { garantirSocial, cabSocial } from "@/lib/social";
import { tipoAudioStatus } from "@/lib/status-audio";
import { motoristaDaSessao, naoAutorizadoMotorista } from "@/lib/motorista-sessao";
export const dynamic = "force-dynamic";
export async function GET() {
  await garantirSocial();
  const m = await motoristaDaSessao();
  if (!m) return naoAutorizadoMotorista();
  const r = await db.execute(sql`SELECT s.id, s.motorista_id AS "motoristaId", m.nome, s.tipo,
    s.criado_em AS "criadoEm", s.expira_em AS "expiraEm", p.atualizado_em AS "fotoVersao",
    EXISTS(SELECT 1 FROM social_curtidas c WHERE c.status_id=s.id AND c.motorista_id=${m.id}) AS "curtiu",
    CASE WHEN s.motorista_id=${m.id}
      THEN (SELECT count(*)::int FROM social_curtidas c WHERE c.status_id=s.id) END AS "curtidas",
    CASE WHEN s.motorista_id=${m.id} THEN (
      SELECT json_agg(json_build_object('motoristaId', c.motorista_id, 'nome', m2.nome) ORDER BY c.criado_em)
      FROM social_curtidas c JOIN motoristas m2 ON m2.id=c.motorista_id WHERE c.status_id=s.id
    ) END AS "curtidores",
    CASE WHEN s.motorista_id=${m.id}
      THEN (SELECT count(*)::int FROM social_visualizacoes v WHERE v.status_id=s.id) END AS "visualizacoes",
    CASE WHEN s.motorista_id=${m.id} THEN (
      SELECT json_agg(json_build_object('motoristaId', v.motorista_id, 'nome', m3.nome) ORDER BY v.criado_em)
      FROM social_visualizacoes v JOIN motoristas m3 ON m3.id=v.motorista_id WHERE v.status_id=s.id
    ) END AS "visualizadores"
    FROM social_status s JOIN motoristas m ON m.id=s.motorista_id
    LEFT JOIN social_perfis p ON p.motorista_id=m.id
    WHERE s.expira_em > now() ORDER BY s.criado_em DESC`);
  return NextResponse.json({ status: r.rows }, { headers: cabSocial });
}
export async function POST(req: Request) {
  await garantirSocial();
  const m = await motoristaDaSessao();
  if (!m) return naoAutorizadoMotorista();
  if (Number(req.headers.get("content-length")) > 4_000_000) return NextResponse.json({ erro: "Máximo de 3 MB por arquivo." }, { status: 413 });
  try {
    const form = await req.formData();
    if (form.get("confirmado") !== "sim") return NextResponse.json({ erro: "Confirme o compartilhamento com todos os usuários." }, { status: 400 });
    const f = form.get("midia");
    if (!(f instanceof File) || !f.size || f.size > 3 * 1024 * 1024) throw new Error("Escolha uma foto, vídeo ou áudio de até 3 MB.");
    let bytes = Buffer.from(await f.arrayBuffer());
    let tipo: string;
    if (["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
      bytes = await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      tipo = "image/webp";
    } else if (f.type === "video/mp4" && bytes.subarray(4, 8).toString() === "ftyp") tipo = "video/mp4";
    else if (f.type === "video/webm" && bytes.subarray(0, 4).toString("hex") === "1a45dfa3") tipo = "video/webm";
    else if (tipoAudioStatus(f.type, bytes)) tipo = tipoAudioStatus(f.type, bytes)!;
    else throw new Error("Use JPG, PNG, WebP, MP4, WebM ou um áudio MP3, M4A, WAV, OGG ou WebM válido.");
    // Sem limite fixo de publicações. Serializa os envios e evita rajadas acidentais.
    await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM motoristas WHERE id=${m.id} FOR UPDATE`);
      await tx.execute(sql`DELETE FROM social_status WHERE expira_em <= now()`);
      const recente = await tx.execute(sql`SELECT 1 FROM social_status WHERE motorista_id=${m.id} AND criado_em > now() - interval '2 seconds' LIMIT 1`);
      if (recente.rows.length) throw new Error("Aguarde alguns segundos antes de publicar outro status.");
      await tx.execute(sql`INSERT INTO social_status (motorista_id, midia, tipo) VALUES (${m.id}, ${bytes}, ${tipo})`);
    });
    return NextResponse.json({ ok: true }, { headers: cabSocial });
  } catch (e) {
    return NextResponse.json({ erro: e instanceof Error && !/sql|query|buffer/i.test(e.message) ? e.message : "Não foi possível publicar. Confira o arquivo e tente novamente." }, { status: 400 });
  }
}
