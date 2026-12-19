import type { ContaDoTicket, ViagemGuardada } from "@/lib/ticket-card";

export type LinhaProducao = { codigo: string; viagens: ViagemGuardada[] | null };
export type ProducaoGanhos = {
  mes: ContaDoTicket;
  ano: ContaDoTicket;
  total: ContaDoTicket;
  /** Viagens sem data válida não podem ser classificadas por mês ou ano. */
  semData: number;
  registrosLidos: number;
};

function dataValida(data: string | null): data is string {
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const d = new Date(`${data}T00:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === data;
}
const formatoCentavos = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const centavos = (n: number) => Math.round(Number(formatoCentavos.format(n)) * 100);

/**
 * Soma somente leituras guardadas. Períodos do portal podem compartilhar o dia
 * de fechamento: lançamentos idênticos em semanas diferentes são contados pela
 * maior multiplicidade, preservando repetições dentro da mesma semana.
 */
export function calcularProducao(linhas: LinhaProducao[], porcentagens: Record<string, number>, hoje: string, codigosAtuais: string[] = []): ProducaoGanhos {
  const viagensUnicas = new Map<string, { codigo: string; viagem: ViagemGuardada; quantidade: number }>();
  let semData = 0;
  let registrosLidos = 0;
  for (const linha of linhas) {
    if (!linha.viagens) continue;
    registrosLidos++;
    const porLinha = new Map<string, { viagem: ViagemGuardada; quantidade: number }>();
    for (const viagem of linha.viagens) {
      if (!dataValida(viagem.data)) { semData++; continue; }
      if (viagem.data > hoje) continue;
      const chave = JSON.stringify([linha.codigo, viagem.data, viagem.hora, viagem.quant, viagem.valor, viagem.servico]);
      const anterior = porLinha.get(chave);
      porLinha.set(chave, { viagem, quantidade: (anterior?.quantidade ?? 0) + 1 });
    }
    for (const [chave, item] of porLinha) {
      const anterior = viagensUnicas.get(chave);
      if (!anterior || item.quantidade > anterior.quantidade) viagensUnicas.set(chave, { codigo: linha.codigo, ...item });
    }
  }
  function conta(prefixo: string): ContaDoTicket {
    const pontos = new Map<string, { bruto: number; viagens: number; toneladas: number }>();
    for (const { codigo, viagem, quantidade } of viagensUnicas.values()) {
      if (!viagem.data?.startsWith(prefixo)) continue;
      const ponto = pontos.get(codigo) ?? { bruto: 0, viagens: 0, toneladas: 0 };
      ponto.viagens += quantidade;
      ponto.toneladas += viagem.quant * quantidade;
      ponto.bruto += viagem.quant * viagem.valor * quantidade;
      pontos.set(codigo, ponto);
    }
    let bruto = 0, comissao = 0, viagens = 0, toneladas = 0;
    let falta = codigosAtuais.some((codigo) => !(porcentagens[codigo] > 0 && porcentagens[codigo] <= 100));
    for (const [codigo, ponto] of pontos) {
      const valorBruto = centavos(ponto.bruto);
      bruto += valorBruto;
      viagens += ponto.viagens;
      toneladas += ponto.toneladas;
      const percentual = porcentagens[codigo];
      if (typeof percentual !== "number" || !Number.isFinite(percentual) || percentual <= 0 || percentual > 100) falta = true;
      else comissao += centavos(ponto.bruto * percentual / 100);
    }
    return { viagens, toneladas, bruto: bruto / 100, comissao: falta ? null : comissao / 100 };
  }
  return { mes: conta(hoje.slice(0, 7)), ano: conta(hoje.slice(0, 4)), total: conta(""), semData, registrosLidos };
}
