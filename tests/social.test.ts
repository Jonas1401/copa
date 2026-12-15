import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (p: string) => readFileSync(p, "utf8");
test("publicação exige sessão e consentimento explícito, com limite persistente", () => {
  const api = ler("src/app/api/social/route.ts");
  assert.ok(api.includes('form.get("confirmado") !== "sim"'));
  assert.ok(api.includes("motoristaDaSessao()"));
  assert.ok(api.includes("FOR UPDATE"));
  assert.ok(api.includes("3 * 1024 * 1024"));
  assert.ok(api.includes('bytes.subarray(4, 8).toString() === "ftyp"'));
});
test("mídia exige sessão, respeita validade e exclusão exige dono", () => {
  const api = ler("src/app/api/social/media/[id]/route.ts");
  assert.ok(api.includes("motoristaDaSessao()"));
  assert.ok(api.includes("expira_em > now()"));
  assert.ok(api.includes("AND motorista_id=${m.id}"));
});
test("perfil e status novos não reaproveitam banners privados", () => {
  const sql = ler("supabase/migrations/20261215_status_perfil.sql");
  assert.ok(!sql.includes("INSERT INTO"));
  assert.ok(sql.includes("ENABLE ROW LEVEL SECURITY"));
  assert.ok(sql.includes("interval '24 hours'"));
  const menu = ler("src/components/inicio/MenuConta.tsx");
  assert.ok(menu.includes("<FotoPerfil />"));
  assert.ok(menu.includes("onRenomear(limpo)"));
});

test("faixa de status usa somente avatares; mídia só abre ao tocar no perfil", () => {
  const ui = ler("src/components/inicio/StatusUsuarios.tsx");
  const faixa = ui.slice(ui.indexOf('aria-label="Arraste para ver os status"'), ui.indexOf('{!motoristaId &&'));
  assert.ok(faixa.includes("outrosGrupos.map"));
  assert.ok(faixa.includes("?perfil=1"));
  assert.ok(faixa.includes("setAtual(grupo[0].id)"));
  assert.ok(!faixa.includes("<video"));
  assert.ok(!faixa.includes("/api/social/media/${st.id}"));
  assert.ok(faixa.includes("Adicionar foto ou vídeo ao meu status"));
});
