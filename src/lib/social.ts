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
  // Curtida (❤️) no status: uma por motorista. Some com o status apagado.
  await db.execute(sql`CREATE TABLE IF NOT EXISTS social_curtidas (
    id SERIAL PRIMARY KEY,
    status_id INTEGER NOT NULL REFERENCES social_status(id) ON DELETE CASCADE,
    motorista_id INTEGER NOT NULL REFERENCES motoristas(id) ON DELETE CASCADE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (status_id, motorista_id)
  )`);
  // Uma visualização por motorista; apagada junto com o status.
  await db.execute(sql`CREATE TABLE IF NOT EXISTS social_visualizacoes (
    status_id INTEGER NOT NULL REFERENCES social_status(id) ON DELETE CASCADE,
    motorista_id INTEGER NOT NULL REFERENCES motoristas(id) ON DELETE CASCADE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (status_id, motorista_id)
  )`);
  await db.execute(sql`ALTER TABLE social_visualizacoes ENABLE ROW LEVEL SECURITY`);
  await db.execute(sql`ALTER TABLE social_perfis ENABLE ROW LEVEL SECURITY`);
  await db.execute(sql`ALTER TABLE social_status ENABLE ROW LEVEL SECURITY`);
  await db.execute(sql`ALTER TABLE social_curtidas ENABLE ROW LEVEL SECURITY`);
}
export const cabSocial = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
