import { NextResponse } from "next/server";
import { garantirSocial, cabSocial } from "@/lib/social";
import { motoristaDaSessao, naoAutorizadoMotorista } from "@/lib/motorista-sessao";
import { alternarCurtida } from "@/lib/status-curtidas";
export const dynamic = "force-dynamic";
/**
 * POST /api/social/curtidas { statusId } — coração (❤️) no status visto.
 * Alterna: cria a curtida ou remove (descurtir). Uma por motorista por status.
 * A resposta traz SÓ o estado "curtiu" de quem pediu: total e nomes de quem
 * curtiu são devolvidos apenas na listagem e apenas ao dono do status.
 */
export async function POST(req: Request) {
  await garantirSocial();
  const m = await motoristaDaSessao();
  if (!m) return naoAutorizadoMotorista();
  const corpo = await req.json().catch(() => ({}));
  const r = await alternarCurtida(Number(corpo?.statusId), m.id);
  if ("erro" in r) {
    const status = r.erro.includes("próprio") ? 403 : r.erro.includes("não encontrado") ? 404 : 400;
    return NextResponse.json({ erro: r.erro }, { status });
  }
  return NextResponse.json(r, { headers: cabSocial });
}
