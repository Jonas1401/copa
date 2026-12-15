import test from "node:test";
import assert from "node:assert/strict";
import { agruparStatus, horarioStatus, type StatusPublicacao } from "../src/lib/status-feed";
const agora = Date.parse("2026-12-15T17:00:00Z");
const criar = (id: number, motoristaId: number, minutos: number, vencido = false): StatusPublicacao => ({ id, motoristaId, nome: "Motorista", tipo: "image/webp", criadoEm: new Date(agora - minutos * 60_000).toISOString(), expiraEm: new Date(agora + (vencido ? -1 : 1) * 60_000).toISOString(), fotoVersao: null });
test("agrupa por perfil, ordena publicações e elimina status expirados", () => {
  const grupos = agruparStatus([criar(3, 1, 5), criar(2, 2, 10), criar(1, 1, 20), criar(4, 3, 1, true)], agora);
  assert.deepEqual(grupos.map((g) => g.map((s) => s.id)), [[1, 3], [2]]);
});
test("horário relativo como no modelo", () => {
  assert.equal(horarioStatus(new Date(agora).toISOString(), agora), "agora");
  assert.equal(horarioStatus(new Date(agora - 5 * 60_000).toISOString(), agora), "há 5 min");
  assert.equal(horarioStatus(new Date(agora - 3_600_000).toISOString(), agora), "há 1 h");
});
