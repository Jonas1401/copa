import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * “Semanas anteriores”: tocar num resultado abre a LISTA de viagens da semana
 * no formato do relatório do portal (Viagens do ponto), e o arraste para o
 * lado troca de semana. As linhas vêm sob demanda — o resumo de minuto em
 * minuto continua leve, só com os totais.
 * `tsx --test tests/viagens-semanas.test.ts`
 */
const ler = (p: string) => readFileSync(p, "utf8");

test("tocar num resultado de Semanas anteriores abre a lista de viagens da semana", () => {
  const tela = ler("src/components/MonitorApp.tsx");
  // O cartão do período vira botão que abre a lista.
  assert.ok(tela.includes("onClick={() => void abrirSemana(i)}"), "o cartão do período não abre mais nada");
  assert.ok(tela.includes("aria-label={`Ver as viagens de ${rotuloDaSemana(h.semana)}`}"));
  assert.ok(tela.includes('aria-label="Fechar viagens"'));
  // O formato do relatório: título, Bruto · Comissão por ponto e a tabela compartilhada.
  assert.ok(tela.includes(">Viagens do ponto<"));
  assert.ok(tela.includes("textoDeViagens((p.viagens ?? []).length).toLowerCase()"));
  assert.ok(tela.includes('Bruto <span className="font-bold text-white">'));
  assert.ok(tela.includes('<ViagensDoPonto p={p} ocultar={ganhosOcultos} />'), "a lista precisa usar a mesma tabela da página");
  // O olho fechado cobre o dinheiro também aqui.
  assert.ok(tela.includes('ganhosOcultos ? "*****" : brl(p.conta.bruto)'));
});

test("arraste para o lado troca de semana, com setas e proteção contra resposta tardia", () => {
  const tela = ler("src/components/MonitorApp.tsx");
  assert.ok(tela.includes("onTouchStart={(e) => { arrasteSemana.current = e.touches[0].clientX; }}"));
  assert.ok(tela.includes("if (Math.abs(d) > 55) moverSemana(d < 0 ? 1 : -1);"));
  assert.ok(tela.includes('aria-label="Semana mais recente"'));
  assert.ok(tela.includes('aria-label="Semana mais antiga"'));
  assert.ok(
    tela.includes("if (pedido !== pedidoViagens.current) return;"),
    "resposta atrasada de outra semana não pode entrar na tela",
  );
  // As viagens vêm só quando pedidas; o GET normal continua sem elas.
  assert.ok(tela.includes("`/api/tickets?viagens=${encodeURIComponent(periodo.inicio)}`"));
});

test("a API devolve as viagens guardadas da semana pedida, só do próprio motorista", () => {
  const rota = ler("src/app/api/tickets/route.ts");
  assert.ok(rota.includes('searchParams.get("viagens")'));
  assert.ok(rota.includes("viagensDaSemanaAnterior(m.id, semanaPedida)"), "a semana tem de ser pedida com o id da sessão");
  assert.ok(rota.includes('erro: "Semana não encontrada."'), "semana desconhecida responde 404, não lista vazia");

  const lib = ler("src/lib/portal-ticket.ts");
  assert.ok(lib.includes("export async function viagensDaSemanaAnterior"));
  assert.ok(lib.includes("eq(portalTickets.motoristaId, motoristaId)"));
  assert.ok(lib.includes("eq(portalTickets.semanaInicio, semanaInicio)"));
  assert.ok(lib.includes("viagensValidas(linha.lancamentos)"), "as linhas guardadas passam pela mesma validade da semana atual");
  assert.ok(
    lib.includes("if (!linhas.some((l) => l.lidoEm)) return null;"),
    "semana nunca lida não devolve lista",
  );
});

test("a tabela de viagens continua na página e ganhou a máscara do olho dos ganhos", () => {
  const pagina = ler("src/components/consulta/ConsultaPontoApp.tsx");
  assert.ok(pagina.includes("export function ViagensDoPonto({ p, ocultar = false }"), "a tabela saiu da página ou perdeu o ocultar");
  // A página continua com as ações dela (a lista do histórico importa a tabela, não a página inteira).
  for (const trecho of ["Sua porcentagem", "Atualizar", "Desligar o Saldo de Ganhos"]) {
    assert.ok(pagina.includes(trecho), `a página sem “${trecho}”`);
  }
});
