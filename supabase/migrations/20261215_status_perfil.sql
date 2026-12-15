-- Não copia fotos legadas. Status e perfil começam vazios para todos.
CREATE TABLE IF NOT EXISTS social_perfis (
  motorista_id INTEGER PRIMARY KEY REFERENCES motoristas(id) ON DELETE CASCADE,
  foto BYTEA NOT NULL, atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS social_status (
  id SERIAL PRIMARY KEY,
  motorista_id INTEGER NOT NULL REFERENCES motoristas(id) ON DELETE CASCADE,
  midia BYTEA NOT NULL, tipo TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_em TIMESTAMPTZ NOT NULL DEFAULT now() + interval '24 hours'
);
ALTER TABLE social_perfis ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_status ENABLE ROW LEVEL SECURITY;
-- Sem políticas públicas: acesso somente pelas rotas autenticadas do servidor.
CREATE INDEX IF NOT EXISTS social_status_expira_idx ON social_status(expira_em);
