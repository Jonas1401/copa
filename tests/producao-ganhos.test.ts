import test from "node:test";
import assert from "node:assert/strict";
import { calcularProducao } from "../src/lib/producao-ganhos";
import type { ViagemGuardada } from "../src/lib/ticket-card";
import { readFileSync } from "node:fs";

const v = (data: string | null, quant: number, valor: number, hora: string | null = "10:00"): ViagemGuardada => ({ data, hora: data ? hora : null, quant, valor, servico: "FRETE" });
test("produção separa mês, ano e histórico por data da viagem, com percentual de cada ponto", () => {
  const resumo = calcularProducao([
    { codigo: "A001", viagens: [v("2026-12-01", 10, 20), v("2026-11-30", 5, 10)] },
    { codigo: "B002", viagens: [v("2026-12-10", 20, 10), v("2025-12-31", 3, 10)] },
    { codigo: "A001", viagens: [v(null, 50, 10), v("2026-12-31", 10, 10)] },
  ], { A001: 20, B002: 10 }, "2026-12-15", ["A001", "B002"]);
  assert.deepEqual(resumo.mes, { viagens: 2, toneladas: 30, bruto: 400, comissao: 60 });
  assert.deepEqual(resumo.ano, { viagens: 3, toneladas: 35, bruto: 450, comissao: 70 });
  assert.deepEqual(resumo.total, { viagens: 4, toneladas: 38, bruto: 480, comissao: 73 });
  assert.equal(resumo.semData, 1);
});
test("evita duplicar dias compartilhados entre períodos mas preserva viagens repetidas na mesma leitura", () => {
  const viagem = v("2026-12-08", 10, 20);
  const resumo = calcularProducao([
    { codigo: "A001", viagens: [viagem, viagem] },
    { codigo: "A001", viagens: [viagem] },
    { codigo: "B002", viagens: [viagem] },
  ], { A001: 20, B002: 10 }, "2026-12-09");
  assert.deepEqual(resumo.total, { viagens: 3, toneladas: 30, bruto: 600, comissao: 100 });
});
test("sem porcentagem a comissão não vira zero e viagens sem data válida são avisadas", () => {
  const resumo = calcularProducao([{ codigo: "A001", viagens: [v("2026-12-01", 10, 20), v("2026-02-30", 3, 10)] }, { codigo: "B002", viagens: null }], {}, "2026-12-15", ["A001", "B002"]);
  assert.equal(resumo.total.comissao, null);
  assert.equal(resumo.mes.comissao, null);
  assert.equal(resumo.semData, 1);
  assert.equal(resumo.registrosLidos, 1);
  assert.equal(calcularProducao([], {}, "2026-12-15").registrosLidos, 0);
});
test("resumo informa limitações e aparece somente na página Saldo de Ganhos", () => {
  const ui = readFileSync("src/components/consulta/ResumoProducao.tsx", "utf8");
  const inicio = readFileSync("src/components/MonitorApp.tsx", "utf8");
  const saldo = readFileSync("src/components/consulta/ConsultaPontoApp.tsx", "utf8");
  assert.ok(ui.includes("podem faltar semanas"));
  assert.ok(ui.includes("porcentagens atuais"));
  assert.ok(!inicio.includes("ResumoProducao"));
  assert.ok(saldo.includes("<ResumoProducao producao={resumo.producao}"));
});
