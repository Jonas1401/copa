import assert from "node:assert/strict";
import { test } from "node:test";
import { proximoHistorico, contaDoPonto, saldoDosPontos } from "../src/lib/portal-ticket";

const semanas = [
  { inicio: "2026-12-07", fim: "2026-12-14" },
  { inicio: "2026-11-30", fim: "2026-12-07" },
  { inicio: "2026-11-23", fim: "2026-11-30" },
];

test("a primeira data é histórico quando o portal ainda não lista a semana atual", () => {
  assert.deepEqual(proximoHistorico(semanas, null, ["A032", "B123"], [])?.semana, semanas[0]);
  const guardados = [{ codigo: "A032", semanaInicio: semanas[0].inicio, semanaFim: semanas[0].fim, lidoEm: new Date(), tentativaEm: new Date() }];
  const proximo = proximoHistorico(semanas, null, ["A032", "B123"], guardados);
  assert.equal(proximo?.codigo, "B123");
  assert.deepEqual(proximo?.semana, semanas[0]);
});

test("se a primeira data for a semana atual, consulta a segunda como histórico", () => {
  assert.deepEqual(proximoHistorico(semanas, semanas[0], ["A032"], [])?.semana, semanas[1]);
});

test("a comissão da semana soma as viagens de cada ponto com a própria porcentagem", () => {
  const a = contaDoPonto([{ quant: 10, valor: 20 }], 10);
  const b = contaDoPonto([{ quant: 5, valor: 30 }], 20);
  const total = saldoDosPontos([{ conta: a, porcentagem: 10 }, { conta: b, porcentagem: 20 }]);
  assert.equal(a.comissao, 20);
  assert.equal(b.comissao, 30);
  assert.equal(total.comissao, 50);
});
