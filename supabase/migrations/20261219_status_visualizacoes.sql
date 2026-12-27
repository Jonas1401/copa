-- Visualizações dos status: uma por motorista; somem junto com a publicação.
CREATE TABLE IF NOT EXISTS social_visualizacoes (
  status_id INTEGER NOT NULL REFERENCES social_status(id) ON DELETE CASCADE,
  motorista_id INTEGER NOT NULL REFERENCES motoristas(id) ON DELETE CASCADE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (status_id, motorista_id)
);
ALTER TABLE social_visualizacoes ENABLE ROW LEVEL SECURITY;
-- Sem políticas públicas: dados acessados somente pelas rotas do servidor.
