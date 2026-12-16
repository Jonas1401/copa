-- Curtida (❤️) no status: uma por motorista, apagada junto com o status.
-- Depende de social_status/social_perfis (migração 20261215_status_perfil.sql).
CREATE TABLE IF NOT EXISTS social_curtidas (
  id SERIAL PRIMARY KEY,
  status_id INTEGER NOT NULL REFERENCES social_status(id) ON DELETE CASCADE,
  motorista_id INTEGER NOT NULL REFERENCES motoristas(id) ON DELETE CASCADE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT social_curtida_unica UNIQUE (status_id, motorista_id)
);
ALTER TABLE social_curtidas ENABLE ROW LEVEL SECURITY;
-- Sem políticas públicas: acesso somente pelas rotas autenticadas do servidor.
CREATE INDEX IF NOT EXISTS social_curtidas_status_idx ON social_curtidas(status_id);
