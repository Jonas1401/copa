import { db } from "@/db";
import { sql } from "drizzle-orm";
import { garantirTabelas } from "@/lib/estado";

// Tabelas novas e vazias: banners antigos nunca viram conteúdo compartilhado.
export async function garantirSocial() {
  await garantirTabelas();
  await db.execute(sql`CREATE TABLE IF NOT EXISTS social_perfis (
    motorista_id INTEGER PRIMARY KEY REFERENCES motoristas(id) ON DELETE CASCADE,
    foto BYTEA NOT NULL, atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await db.execute(sql`CREATE TABLE IF NOT EXISTS social_status (
    id SERIAL PRIMARY KEY, motorista_id INTEGER NOT NULL REFERENCES motoristas(id) ON DELETE CASCADE,
    midia BYTEA NOT NULL, tipo TEXT NOT NULL, criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    expira_em TIMESTAMPTZ NOT NULL DEFAULT now() + interval '24 hours'
  )`);
  await db.execute(sql`ALTER TABLE social_perfis ENABLE ROW LEVEL SECURITY`);
  await db.execute(sql`ALTER TABLE social_status ENABLE ROW LEVEL SECURITY`);
}
export const cabSocial = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
