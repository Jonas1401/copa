import { brl, toneladas } from "@/lib/frete";
import type { ProducaoGanhos } from "@/lib/producao-ganhos";
import { FALTA_PORCENTAGEM } from "@/lib/ticket-card";

/** Totais do histórico disponível — não presume que o portal já tenha sido lido por inteiro. */
export default function ResumoProducao({ producao, ocultar = false }: { producao: ProducaoGanhos; ocultar?: boolean }) {
  const periodos = [
    { nome: "Mês atual", conta: producao.mes },
    { nome: "Ano atual", conta: producao.ano },
    { nome: "Todo o histórico disponível", conta: producao.total },
  ];
  return <section aria-label="Resumo de produção" className="mt-3 rounded-2xl border border-[#183341] bg-[#071A28] p-3">
    <h2 className="text-sm font-bold text-white">Resumo de produção</h2>
    <p className="mt-1 text-xs leading-snug text-gelo/75">Soma parcial dos tickets guardados; podem faltar semanas. Comissão estimada com as porcentagens atuais.</p>
    {!producao.registrosLidos ? <p className="mt-3 text-sm text-gelo/70">Aguardando leitura das viagens no portal.</p> : <div className="mt-3 space-y-2">
      {periodos.map(({ nome, conta }) => <div key={nome} className="rounded-xl bg-white/5 p-3">
        <h3 className="text-sm font-bold text-ciano">{nome}</h3>
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          <div><span className="block text-gelo/70">Seus ganhos estimados</span><strong className="block break-words text-sm text-ouro">{ocultar ? "*****" : conta.comissao === null ? FALTA_PORCENTAGEM : brl(conta.comissao)}</strong></div>
          <div><span className="block text-gelo/70">Valor bruto</span><strong className="block break-words text-sm text-white">{ocultar ? "*****" : brl(conta.bruto)}</strong></div>
          <div><span className="block text-gelo/70">Viagens</span><strong className="block text-sm text-white">{conta.viagens}</strong></div>
          <div><span className="block text-gelo/70">Toneladas</span><strong className="block text-sm text-white">{toneladas(conta.toneladas)} t</strong></div>
        </div>
      </div>)}
    </div>}
    {producao.semData > 0 && <p className="mt-2 text-xs text-ambar">{producao.semData} {producao.semData === 1 ? "viagem sem data ficou fora" : "viagens sem data ficaram fora"} dos totais.</p>}
  </section>;
}
