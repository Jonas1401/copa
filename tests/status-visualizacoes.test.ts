import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (p: string) => readFileSync(p, "utf8");

test("visualização é única, privada e apagada com o status", () => {
  for (const arquivo of ["src/lib/social.ts", "supabase/migrations/20261219_status_visualizacoes.sql"]) {
    const sql = ler(arquivo);
    assert.ok(sql.includes("CREATE TABLE IF NOT EXISTS social_visualizacoes"));
    assert.ok(sql.includes("PRIMARY KEY (status_id, motorista_id)"));
    assert.ok(sql.includes("REFERENCES social_status(id) ON DELETE CASCADE"));
    assert.ok(sql.includes("ALTER TABLE social_visualizacoes ENABLE ROW LEVEL SECURITY"));
  }
});
test("registro exige sessão, ignora o próprio status e expirados e não duplica", () => {
  const rota = ler("src/app/api/social/visualizacoes/route.ts");
  assert.ok(rota.includes("motoristaDaSessao()"));
  assert.ok(rota.includes("naoAutorizadoMotorista()"));
  assert.ok(rota.includes("Number.isSafeInteger(id)"));
  assert.ok(rota.includes("motorista_id <> ${motorista.id}"));
  assert.ok(rota.includes("expira_em > now()"));
  assert.ok(rota.includes("ON CONFLICT (status_id, motorista_id) DO NOTHING"));
  assert.ok(!rota.includes("json_agg"));
});
test("contagem e nomes só chegam ao dono na listagem autenticada", () => {
  const rota = ler("src/app/api/social/route.ts");
  assert.match(rota, /CASE WHEN s\.motorista_id=\$\{m\.id\}\s+THEN \(SELECT count\(\*\)::int FROM social_visualizacoes/);
  assert.match(rota, /CASE WHEN s\.motorista_id=\$\{m\.id\} THEN \(\s+SELECT json_agg\(json_build_object\('motoristaId', v\.motorista_id, 'nome', m3\.nome\)/);
  assert.ok(rota.includes("motoristaDaSessao()"));
});
test("só abertura registra visualização; somente o dono vê o botão e a lista", () => {
  const ui = ler("src/components/inicio/StatusUsuarios.tsx");
  assert.ok(ui.includes('"/api/social/visualizacoes"'));
  assert.ok(ui.includes("idAberto = s?.id"));
  assert.ok(ui.includes("donoAberto === motoristaId"));
  assert.ok(ui.includes("Ao abrir um status, quem publicou pode ver seu nome."));
  assert.ok(ui.includes('aria-label="Ver quem visualizou meu status"'));
  assert.ok(ui.includes('aria-label="Visualizações do meu status"'));
  assert.ok(ui.includes("vendoVisualizacoes && s && s.motoristaId === motoristaId"));
  assert.ok(ui.includes("a partir da ativação deste recurso"));
  const faixa = ui.slice(ui.indexOf('aria-label="Arraste para ver os status"'), ui.indexOf('{!motoristaId &&'));
  assert.ok(!faixa.includes("/api/social/visualizacoes"));
});
