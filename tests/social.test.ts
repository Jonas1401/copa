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
test("fotos grandes são preparadas antes do envio, sem alterar o limite dos vídeos", () => {
  const ui = ler("src/components/inicio/StatusUsuarios.tsx");
  assert.ok(ui.includes("await prepararImagemStatus(arquivo)"));
  assert.ok(ui.includes('f.type.startsWith("audio/") && f.size > LIMITE_MIDIA_STATUS'));
  assert.ok(ui.includes("prepararVideoStatus(arquivo"));
  assert.ok(ui.includes("A foto será reduzida automaticamente"));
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

test("faixa de status mostra miniatura, perfil e abre a publicação ao tocar", () => {
  const ui = ler("src/components/inicio/StatusUsuarios.tsx");
  const faixa = ui.slice(ui.indexOf('aria-label="Arraste para ver os status"'), ui.indexOf('{!motoristaId &&'));
  assert.ok(faixa.includes("outrosGrupos.map"));
  assert.ok(faixa.includes("?perfil=1"));
  assert.ok(faixa.includes("setAtual(grupo[0].id)"));
  assert.ok(faixa.includes("miniatura(perfil)"));
  assert.ok(faixa.includes("miniatura(meusStatus[meusStatus.length - 1])"));
  assert.ok(ui.includes("<video src={`${src}#t=0.1`}"));
  assert.ok(ui.includes("preload=\"metadata\""));
  assert.ok(ui.includes("object-cover"));
  assert.ok(faixa.includes("Adicionar foto, vídeo ou áudio ao meu status"));
});
