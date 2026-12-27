import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (p: string) => readFileSync(p, "utf8");

/**
 * Coração (❤️) nos status — contrato da curtida:
 * - uma curtida por motorista por status (alterna: curte/descurtira);
 * - total e nomes de quem curtiu SOMENTE para o dono do status;
 * - quem vê só o próprio estado "curtiu", nunca contagem alheia.
 * `tsx --test tests/status-curtidas.test.ts`
 */

test("tabela social_curtidas: única por motorista, apaga com o status e fica com RLS", () => {
  const social = ler("src/lib/social.ts");
  assert.ok(social.includes("CREATE TABLE IF NOT EXISTS social_curtidas"));
  assert.ok(social.includes("REFERENCES social_status(id) ON DELETE CASCADE"));
  assert.ok(social.includes("UNIQUE (status_id, motorista_id)"));
  assert.ok(social.includes("ALTER TABLE social_curtidas ENABLE ROW LEVEL SECURITY"));
  const mig = ler("supabase/migrations/20261216_social_curtidas.sql");
  assert.ok(mig.includes("CONSTRAINT social_curtida_unica UNIQUE (status_id, motorista_id)"));
  assert.ok(mig.includes("ALTER TABLE social_curtidas ENABLE ROW LEVEL SECURITY"));
  assert.ok(mig.includes("REFERENCES social_status(id) ON DELETE CASCADE"));
  // Precisa rodar depois da migração que cria social_status.
  assert.ok("20261216_social_curtidas.sql" > "20261215_status_perfil.sql");
});

test("listagem: o estado 'curtiu' vem para todos, total e nomes só no SQL do dono", () => {
  const api = ler("src/app/api/social/route.ts");
  assert.ok(api.includes('EXISTS(SELECT 1 FROM social_curtidas c WHERE c.status_id=s.id AND c.motorista_id=${m.id}) AS "curtiu"'));
  // As duas projeções sensíveis ficam atrás do CASE que compara com o dono.
  assert.equal(api.split("CASE WHEN s.motorista_id=${m.id}").length - 1, 4, "curtidas e visualizações devem estar no CASE do dono");
  assert.ok(api.includes("count(*)::int FROM social_curtidas"));
  assert.ok(api.includes("json_agg(json_build_object('motoristaId', c.motorista_id, 'nome', m2.nome) ORDER BY c.criado_em)"));
  assert.ok(api.includes('LEFT JOIN social_perfis p ON p.motorista_id=m.id'));
});

test("curtir exige sessão, alterna a curtida e devolve só o próprio estado", () => {
  const rota = ler("src/app/api/social/curtidas/route.ts");
  assert.ok(rota.includes("motoristaDaSessao()"));
  assert.ok(rota.includes("naoAutorizadoMotorista()"));
  assert.ok(rota.includes("alternarCurtida("));
  assert.ok(rota.includes("statusId"));
  // A rota de curtir nunca devolve total nem nomes — isso fica com o dono.
  assert.ok(!rota.includes("SELECT"));
  assert.ok(!rota.includes("curtidores"));

  const lib = ler("src/lib/status-curtidas.ts");
  assert.ok(lib.includes("ON CONFLICT DO NOTHING"), "segunda curtida do mesmo motorista não pode duplicar");
  assert.ok(lib.includes("DELETE FROM social_curtidas"), "tocar de novo precisa descurtir");
  assert.ok(lib.includes("expira_em > now()"), "status expirado não recebe curtida");
  assert.ok(lib.includes("Você não pode curtir o próprio status."));
  assert.ok(!lib.includes("curtidores"), "a lib de curtida não pode devolver nomes");
  assert.ok(!lib.includes("json_agg"));
});

test("tela: coração curte/descurtira os outros; contador e lista ficam só no meu status", () => {
  const ui = ler("src/components/inicio/StatusUsuarios.tsx");
  assert.ok(/import \{[^}]*\bHeart\b[^}]*\} from "lucide-react"/.test(ui));
  assert.ok(ui.includes('"/api/social/curtidas"'), "o visualizador não chama a rota de curtir");
  assert.ok(ui.includes('aria-label={s.curtiu ? "Remover curtida do status" : "Curtir este status"}'));
  // Contador vira botão que abre a lista — e só na publicação do próprio motorista.
  assert.ok(ui.includes("s.motoristaId === motoristaId ? ("));
  assert.ok(ui.includes('aria-label="Ver quem curtiu meu status"'));
  assert.ok(ui.includes("{s.curtidas ?? 0}"));
  assert.ok(ui.includes('aria-label="Curtidas do meu status"'));
  assert.ok(ui.includes("{(s.curtidores ?? []).map((c) =>"));
  assert.ok(ui.includes("Ninguém curtiu ainda."));
  // Nada disso aparece na faixa de avatares (só o visualizador).
  const faixa = ui.slice(ui.indexOf('aria-label="Arraste para ver os status"'), ui.indexOf("{!motoristaId &&"));
  assert.ok(!faixa.includes("Heart"));
  assert.ok(!faixa.includes("curtidas"));
});

test("feed tipa curtiu/curtidas/curtidores sem quebrar quem já publica", () => {
  const feed = ler("src/lib/status-feed.ts");
  assert.ok(feed.includes("curtiu?: boolean"));
  assert.ok(feed.includes("curtidas?: number | null"));
  assert.ok(feed.includes("curtidores?: QuemCurtiu[] | null"));
  assert.ok(feed.includes("export type QuemCurtiu"));
  // O agrupamento continua ignorando só a expiração, sem olhar curtidas.
  assert.ok(feed.includes("if (new Date(status.expiraEm).getTime() <= agora) continue;"));
});
