import assert from "node:assert/strict";
import { test } from "node:test";
import { proximoHistorico, contaDoPonto, saldoDosPontos } from "../src/lib/portal-ticket";

const semanas = [
  { inicio: "2026-12-07", fim: "2026-12-14" },
  { inicio: "2026-11-30", fim: "2026-12-07" },
  { inicio: "2026-11-23", fim: "2026-11-30" },
];

test("a segunda data do portal é o primeiro histórico mesmo sem semana de hoje", () => {
  assert.deepEqual(proximoHistorico(semanas, null, ["A032", "B123"], [])?.semana, semanas[1]);
  const guardados = [{ codigo: "A032", semanaInicio: semanas[1].inicio, semanaFim: semanas[1].fim, lidoEm: new Date(), tentativaEm: new Date() }];
  const proximo = proximoHistorico(semanas, null, ["A032", "B123"], guardados);
  assert.equal(proximo?.codigo, "B123");
  assert.deepEqual(proximo?.semana, semanas[1]);
});

test("a comissão da semana soma as viagens de cada ponto com a própria porcentagem", () => {
  const a = contaDoPonto([{ quant: 10, valor: 20 }], 10);
  const b = contaDoPonto([{ quant: 5, valor: 30 }], 20);
  const total = saldoDosPontos([{ conta: a, porcentagem: 10 }, { conta: b, porcentagem: 20 }]);
  assert.equal(a.comissao, 20);
  assert.equal(b.comissao, 30);
  assert.equal(total.comissao, 50);
});
