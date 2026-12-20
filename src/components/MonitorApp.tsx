"use client";

import type { EstadoDTO, LinhaFila, PontoDTO } from "@/lib/estado";
import type { Servico } from "@/lib/servicos";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Anchor,
  Bell,
  BellOff,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Crown,
  ExternalLink,
  Info,
  MapPin,
  Truck,
  Users,
  Pencil,
  Plus,
  RotateCw,
  ShieldCheck,
  Ship,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import Cabecalho from "@/components/inicio/Cabecalho";
import BannerCaminhao from "@/components/inicio/BannerCaminhao";
import Servicos from "@/components/inicio/Servicos";
import NavInferior, { type Aba } from "@/components/inicio/NavInferior";
import PortalMotorista, { type EstadoPortalMotorista } from "@/components/inicio/PortalMotorista";
import { garantirAssinaturaPush } from "@/lib/push-cliente";
import ChatMotoristas, { CHAVE_CHAT_LIDO } from "@/components/chat/ChatMotoristas";
import AlertaAdmin from "@/components/alerta/AlertaAdmin";
import BoasVindas, { type DadosBoasVindas } from "@/components/motoristas/BoasVindas";
import CarregamentoLogo from "@/components/inicio/CarregamentoLogo";
import { CHAVE_MOTORISTA, COOKIE_MOTORISTA, primeiroNome, type Motorista } from "@/lib/motoristas";
import { PRAZO_SESSAO_MS } from "@/lib/carregamento";
import { respostaAindaVale } from "@/lib/atualizacao-da-tela";
import { useAoVoltarParaATela } from "@/components/useAoVoltarParaATela";
import {
  carregarArquivoCompartilhar,
  compartilharAplicativo,
  linkDoApp,
} from "@/lib/compartilhar";
import { LOGO } from "@/lib/logo";
import { chamadaDoAvisoDeSaida, foraDaFilaPeloPortal, seloDoPortal } from "@/lib/portal-selo";
import { cardDaFila } from "@/lib/fila-card";
import { LETRA_DA_SEGUNDA_LINHA, SELO, VAO_NUMERO_SELO, letraDoSaldo, medidasDoSelo, monitorEmDia } from "@/lib/cartao-inicio";
import { FALTA_PORCENTAGEM, cartaoDoTicket, rotuloDaSemana, saldoDoInicio, textoDeViagens } from "@/lib/ticket-card";
import type { ViagensDaSemana } from "@/lib/portal-ticket";
import { brl } from "@/lib/frete";
import { lerGanhosOcultos, salvarGanhosOcultos } from "@/lib/ocultar-ganhos";
import { useResumoDoTicket } from "@/components/consulta/useResumoDoTicket";
import { ViagensDoPonto } from "@/components/consulta/ConsultaPontoApp";


/* ------------------------------------------------------------------ base */

const ROTULO: Record<string, string> = {
  TRUCK: "TRUCK",
  CAVALO: "CAVALO/C",
};

const COR_TIPO: Record<string, string> = {
  TRUCK: "text-laranja border-laranja/55",
  CAVALO: "text-verde border-verde/55",
};

const pad = (n: number) => String(n).padStart(3, "0");

type DadosCadastro = { tipo: string; livro: string; numero: number };

function decorrido(iso: string, agora: number) {
  const s = Math.max(0, Math.round((agora - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}min`;
  return `${Math.floor(m / 60)}h${m % 60}`;
}

function hora(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function Led({
  cor = "verde",
  pulsante = false,
  tamanho,
}: {
  cor?: string;
  pulsante?: boolean;
  /** Diâmetro: em px, ou um tamanho do CSS (“0.8em”). Padrão do CSS: 11 px. */
  tamanho?: number | string;
}) {
  return (
    <span
      className={`led led-${cor} ${pulsante ? "led-pulsante" : ""}`}
      style={tamanho ? { width: tamanho, height: tamanho } : undefined}
    />
  );
}

function BotaoIcone({
  children,
  onClick,
  rotulo,
  ativo = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  rotulo: string;
  ativo?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={rotulo}
      title={rotulo}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border transition-colors ${
        ativo
          ? "border-ciano/60 bg-ciano/15 text-ciano"
          : "border-gelo/20 bg-black/25 text-gelo/80 hover:border-ciano/60 hover:text-ciano"
      }`}
    >
      {children}
    </button>
  );
}

function Painel({
  titulo,
  corTitulo,
  acao,
  icone,
  children,
  className = "",
}: {
  titulo: string;
  corTitulo: string;
  acao?: React.ReactNode;
  icone?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`painel p-4 sm:p-5 ${className}`}>
      <header className="mb-3.5 flex items-center justify-between gap-3">
        <h2
          className={`flex items-center gap-3 font-display text-[clamp(17px,4.9vw,22px)] leading-[1.05] font-extrabold tracking-[0.01em] uppercase ${corTitulo}`}
        >
          {icone}
          {titulo}
        </h2>
        {acao}
      </header>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------- seus pontos */

function LinhaPonto({
  p,
  editando,
  selecionado = false,
  onSelecionar,
  onSalvar,
  onRemover,
}: {
  p: PontoDTO;
  editando: boolean;
  selecionado?: boolean;
  onSelecionar?: () => void;
  onSalvar: (d: { tipo: string; livro: string; numero: number }) => void;
  onRemover: () => void;
}) {
  const [tipo, setTipo] = useState<string>(p.tipo);
  const [livro, setLivro] = useState<string>(p.livro);
  const [numero, setNumero] = useState(String(p.numero));
  const sujo =
    tipo !== p.tipo || livro !== p.livro || Number(numero) !== p.numero;
  const mini =
    "rounded-full border border-violeta/40 bg-black/35 px-3 py-1.5 font-display text-[14px] font-bold text-gelo outline-none";
  // Com o Status do Portal do Motorista lido há pouco, é ele que manda no selo
  // (ESCALADO, DISPENSA); o quadro fica com a posição na fila.
  const selo = seloDoPortal(p);
  const foraDaFila = foraDaFilaPeloPortal(p);
  const cor = selo ? selo.cor : p.status === "AGUARDANDO" ? "verde" : "ambar";
  return (
    <li
      className={`rounded-[16px] border px-4 py-3 transition-colors ${
        selecionado
          ? "border-ciano/45 bg-ciano/[0.06]"
          : "border-[#183341]/45 bg-[#071A28]/55"
      }`}
    >
      <button
        type="button"
        onClick={onSelecionar}
        title="Mostrar este ponto no cartão"
        className="flex min-h-[40px] w-full items-center justify-between gap-3 text-left"
      >
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="font-display text-[19px] font-extrabold tracking-[0.02em] text-white">
            {p.tipo === "CAVALO" ? "CAVALO" : "TRUCK"}
          </span>
          <span className="text-aco">•</span>
          <span className="tabular font-display text-[19px] font-extrabold text-ciano">
            {p.codigo}
          </span>
          {p.semFila ? (
            <span className="text-[13px] font-medium text-aco">sem leitura da fila</span>
          ) : (
            !foraDaFila &&
            p.status !== "SAIU" && (
              <span
                className={`tabular text-[13px] font-medium ${
                  p.status === "NA VEZ" ? "text-ambar" : "text-verde"
                }`}
              >
                fila nº {p.posicao} ·{" "}
                {p.status === "NA VEZ" ? "na vez" : `${p.naFrente} na frente`}
              </span>
            )
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Led cor={cor} pulsante={p.status === "NA VEZ"} />
          <span
            className={`font-display text-[15px] font-bold tracking-[0.06em] ${
              cor === "vermelho" ? "text-[#ff4d4d]" : cor === "verde" ? "text-verde" : "text-ambar"
            }`}
          >
            {selo ? selo.texto : p.status}
          </span>
        </div>
      </button>

      {editando && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <select
            className={mini}
            value={tipo}
            aria-label="Tipo do ponto"
            onChange={(e) => setTipo(e.target.value)}
          >
            <option value="TRUCK">TRUCK</option>
            <option value="CAVALO">CAVALO</option>
          </select>
          <select
            className={mini}
            value={livro}
            aria-label="Livro do ponto"
            onChange={(e) => setLivro(e.target.value)}
          >
            <option value="A">Livro A</option>
            <option value="B">Livro B</option>
            <option value="M">Livro M</option>
          </select>
          <input
            className={`${mini} tabular w-[68px] text-center`}
            inputMode="numeric"
            maxLength={3}
            aria-label="Número do ponto"
            value={numero}
            onChange={(e) => setNumero(e.target.value.replace(/\D/g, ""))}
          />
          <button
            type="button"
            disabled={!sujo}
            onClick={() => onSalvar({ tipo, livro, numero: Number(numero) })}
            className="micro rounded-full border border-ciano/50 px-3 py-1.5 text-ciano enabled:hover:bg-ciano/15 disabled:opacity-35"
          >
            salvar
          </button>
          <button
            type="button"
            onClick={onRemover}
            className="micro ml-auto flex items-center gap-1.5 rounded-full border border-red-400/45 px-3 py-1.5 text-red-300 hover:bg-red-400/10"
          >
            <Trash2 size={12} /> remover
          </button>
        </div>
      )}
    </li>
  );
}

/* ------------------------------------------------- painel de notificações */

function PainelNotificacoes({
  modo,
  ativas,
  assinada,
  ativando,
  resultado,
  onAtivar,
  onAlternarAlertas,
  onContinuar,
  onFechar,
}: {
  modo: "geral" | "pedir" | "negado" | "ativado" | "suporte";
  ativas: boolean;
  assinada: boolean;
  ativando: boolean;
  resultado: string | null;
  onAtivar: () => void;
  onAlternarAlertas: () => void;
  onContinuar: () => void;
  onFechar: () => void;
}) {
  const titulos: Record<string, string> = {
    geral: "🔔 Notificações",
    pedir: "🔔 Ative as notificações",
    negado: "🔴 Notificações não ativadas",
    ativado: "🟢 Notificações ativadas",
    suporte: "Notificações indisponíveis",
  };
  const textos: Record<string, string> = {
    geral: "Avisos quando o seu número for chamado na fila.",
    pedir:
      "Para receber um aviso quando seu número for chamado, permita as notificações do Monitor Ponto CopaLinks.",
    negado:
      "Para receber os avisos do monitoramento, permita as notificações nas configurações do navegador.",
    ativado: "Ponto cadastrado com sucesso.",
    suporte:
      "Este navegador não suporta Web Push. O cadastro do ponto continua normalmente.",
  };

  return (
    <div>
      <h2 className="font-display text-[23px] font-extrabold tracking-[0.02em] text-white uppercase">
        {titulos[modo]}
      </h2>
      <p className="mt-3 text-[15px] leading-relaxed text-gelo/85">
        {textos[modo]}
      </p>

      {resultado && (
        <p className="mt-3 rounded-2xl border border-gelo/12 bg-black/30 px-4 py-3 text-[14px] text-ciano">
          {resultado}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2.5">
        {(modo === "pedir" || modo === "geral") && (
          <button
            type="button"
            onClick={onAtivar}
            disabled={ativando}
            className="ouro flex items-center gap-2 rounded-full px-5 py-3 font-display text-[15px] font-extrabold tracking-[0.03em] uppercase disabled:opacity-60"
          >
            <Bell size={16} /> {ativando ? "Ativando…" : "Ativar notificações"}
          </button>
        )}

        {modo === "geral" && (
          <button
            type="button"
            onClick={onAlternarAlertas}
            className="pill flex items-center gap-2 px-5 py-3 font-display text-[15px] font-bold tracking-[0.03em] text-gelo uppercase hover:border-ciano/60"
          >
            {ativas ? <BellOff size={15} /> : <Bell size={15} />}
            {ativas ? "Silenciar (Mudo)" : "Alertas Ativas"}
          </button>
        )}

        {modo === "negado" && (
          <button
            type="button"
            onClick={onContinuar}
            className="ouro flex items-center gap-2 rounded-full px-5 py-3 font-display text-[15px] font-extrabold tracking-[0.03em] uppercase"
          >
            Continuar sem notificações
          </button>
        )}

        {modo === "suporte" && (
          <button
            type="button"
            onClick={onContinuar}
            className="ouro flex items-center gap-2 rounded-full px-5 py-3 font-display text-[15px] font-extrabold tracking-[0.03em] uppercase"
          >
            Cadastrar mesmo assim
          </button>
        )}

        <button
          type="button"
          onClick={onFechar}
          className="pill flex items-center gap-2 px-5 py-3 font-display text-[15px] font-bold tracking-[0.03em] text-aco uppercase hover:border-ciano/60"
        >
          <X size={15} /> {modo === "pedir" ? "Agora não" : "Fechar"}
        </button>
      </div>

      <p className="micro mt-4 text-aco">
        {assinada ? "push subscription ativa" : "sem push subscription"} ·
        service worker registrado sob demanda
      </p>
    </div>
  );
}

/** Folha de "CADASTRAR PONTO": abre ao tocar no número do cartão. */
function FolhaCadastro({
  tipo,
  livro,
  numero,
  ocupado,
  onTipo,
  onLivro,
  onNumero,
  onConfirmar,
  onFechar,
}: {
  tipo: string;
  livro: string;
  numero: string;
  ocupado: boolean;
  onTipo: (v: string) => void;
  onLivro: (v: string) => void;
  onNumero: (v: string) => void;
  onConfirmar: () => void;
  onFechar: () => void;
}) {
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = setTimeout(() => campo.current?.focus(), 250);
    const h = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", h);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", h);
    };
  }, [onFechar]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-abismo/75 backdrop-blur-md sm:items-center sm:p-3"
      onClick={(e) => e.target === e.currentTarget && onFechar()}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-cadastro"
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.2, 0.7, 0.3, 1] }}
        className="largura-aparelho rounded-t-[30px] border border-violeta/40 bg-[#071A28] p-5 pb-8 shadow-[0_-20px_80px_-20px_rgba(0, 184, 188, 0.45)] sm:rounded-[30px] sm:pb-6"
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-gelo/20 sm:hidden" />
        <div className="flex items-center justify-between gap-3">
          <h2
            id="titulo-cadastro"
            className="font-display text-[24px] font-extrabold tracking-[0.02em] text-violeta uppercase"
          >
            Cadastrar ponto
          </h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="grid h-10 w-10 place-items-center rounded-full border border-gelo/20 bg-black/30 text-gelo hover:border-violeta/60 hover:text-violeta"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="min-w-[124px] flex-1">
            <span className="micro mb-2 block text-gelo/85">Tipo</span>
            <span className="relative block">
              <select
                className="campo"
                value={tipo}
                onChange={(e) => onTipo(e.target.value)}
              >
                <option value="TRUCK">TRUCK</option>
                <option value="CAVALO">CAVALO</option>
              </select>
              <ChevronDown
                size={18}
                className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-violeta"
              />
            </span>
          </label>

          <label className="min-w-[124px] flex-1">
            <span className="micro mb-2 block text-gelo/85">Livro</span>
            <span className="relative block">
              <select
                className="campo"
                value={livro}
                onChange={(e) => onLivro(e.target.value)}
              >
                <option value="A">Livro A</option>
                <option value="B">Livro B</option>
                <option value="M">Livro M</option>
              </select>
              <ChevronDown
                size={18}
                className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-violeta"
              />
            </span>
          </label>

          <label className="w-[104px]">
            <span className="micro mb-2 block text-gelo/85">Número</span>
            <input
              ref={campo}
              className="campo tabular text-center"
              inputMode="numeric"
              placeholder="025"
              value={numero}
              maxLength={3}
              onChange={(e) => onNumero(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => e.key === "Enter" && onConfirmar()}
            />
          </label>

          <button
            type="button"
            onClick={onConfirmar}
            disabled={ocupado}
            className="ouro flex h-[52px] min-w-[150px] flex-1 items-center justify-center gap-2 rounded-full font-display text-[17px] font-extrabold tracking-[0.03em] uppercase disabled:opacity-60"
          >
            <Plus size={20} strokeWidth={3} /> Confirmar
          </button>
        </div>
      </motion.section>
    </div>
  );
}

/**
 * Um quadro da fila (“Pontos no quadro TRUCK”), num cartão só dele: ícone em
 * anel, o texto, quantos pontos estão na fila e a seta à direita.
 */
function FaixaInfo({
  faixa,
  icone,
  anel,
  rotulo,
  destaque,
  valor,
  corValor,
  sub,
}: {
  /** Qual quadro é este (vai para `data-faixa`). */
  faixa: string;
  icone: React.ReactNode;
  /** Cor do anel do ícone (borda + brilho). */
  anel: string;
  rotulo: string;
  destaque?: { texto: string; cor: string };
  valor: string;
  corValor: string;
  sub: string;
}) {
  // As medidas acompanham a largura da tela (as do desenho valem na de 412 px): em
  // celular estreito o anel, os vãos e as letras encolhem juntos, e o texto não
  // encosta no número.
  return (
    <div
      data-faixa={faixa}
      className="cartao-monitor flex min-h-[67px] w-full items-center gap-[clamp(10px,3.64vw,15px)] rounded-[24px] py-2 pr-[clamp(10px,3.64vw,15px)] pl-[clamp(10px,3.4vw,14px)] text-left"
    >
      <span
        className={`grid h-[clamp(40px,11.65vw,48px)] w-[clamp(40px,11.65vw,48px)] shrink-0 place-items-center rounded-full border-[1.5px] ${anel}`}
      >
        {icone}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[clamp(13px,3.52vw,14.5px)] leading-tight font-extrabold text-white">
          {rotulo}
          {destaque && <span className={`ml-1 ${destaque.cor}`}>{destaque.texto}</span>}
        </span>
        <span className="mt-1 block text-[clamp(11.5px,3.16vw,13px)] leading-tight text-gelo/75">{sub}</span>
      </span>
      <span className="flex shrink-0 items-center">
        <span
          className={`tabular font-display text-[clamp(24px,7.3vw,31px)] leading-none font-extrabold ${corValor}`}
        >
          {valor}
        </span>
        <ChevronRight
          aria-hidden
          strokeWidth={2.6}
          className="ml-2 h-[clamp(20px,6.3vw,26px)] w-[clamp(20px,6.3vw,26px)] shrink-0 text-white"
        />
      </span>
    </div>
  );
}

/**
 * A leitura do monitor: “Atualizado há 14s” e ONLINE / OFFLINE (tocar = reler).
 * Com tudo em dia ela não aparece na tela inicial — só dentro do painel que
 * abre ao tocar no número. Aparece sozinha, embaixo dos quadros da fila,
 * quando há o que avisar (ver `monitorEmDia`).
 */
function LinhaDaLeitura({
  texto,
  dica,
  selo,
  emDia,
  ocupado,
  onReler,
}: {
  texto: string;
  /** A hora exata da última leitura (aparece ao segurar o dedo ou passar o mouse). */
  dica?: string;
  selo: string;
  emDia: boolean;
  ocupado: boolean;
  onReler: () => void;
}) {
  return (
    <div
      data-leitura={emDia ? "em-dia" : "aviso"}
      className={`flex items-center justify-between gap-3 rounded-[18px] border py-0.5 pr-1.5 pl-3.5 ${
        emDia ? "border-[#183341]/70 bg-[#071A28]/85" : "border-[#FFB82E]/45 bg-[#FFB82E]/[0.07]"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2 text-[14.5px] leading-6 text-gelo/90">
        <Clock size={21} strokeWidth={2} className={`shrink-0 ${emDia ? "text-[#00B8BC]" : "text-ambar"}`} />
        <span className="tabular truncate" title={dica}>
          {texto}
        </span>
      </span>
      <button
        type="button"
        onClick={onReler}
        title="Varrer o site agora"
        className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-2 transition-colors hover:bg-white/5"
      >
        {ocupado ? (
          <RotateCw size={14} className={`animate-spin ${emDia ? "text-verde" : "text-ambar"}`} />
        ) : (
          <Led cor={emDia ? "verde" : "ambar"} />
        )}
        <span className={`font-display text-[16px] leading-6 font-bold whitespace-nowrap ${emDia ? "text-verde" : "text-ambar"}`}>
          {selo}
        </span>
      </button>
    </div>
  );
}

/** Painel CADASTRAR PONTO embutido (abre ao tocar no número do cartão). */
function CadastroInline({
  tipo,
  livro,
  numero,
  ocupado,
  onTipo,
  onLivro,
  onNumero,
  onConfirmar,
}: {
  tipo: string;
  livro: string;
  numero: string;
  ocupado: boolean;
  onTipo: (v: string) => void;
  onLivro: (v: string) => void;
  onNumero: (v: string) => void;
  onConfirmar: () => void;
}) {
  const campo =
    "w-full appearance-none rounded-full border-[1.5px] border-violeta/55 bg-[#071A28]/80 py-2.5 pr-8 pl-4 font-display text-[clamp(13px,3.9vw,16px)] font-extrabold tracking-[0.04em] text-white outline-none transition-colors focus:border-violeta";
  return (
    <section className="rounded-[24px] border-[1.5px] border-violeta/50 bg-[#071A28] px-4 pt-3.5 pb-4 shadow-[0_0_50px_-18px_rgba(0, 184, 188, 0.6)]">
      <h2 className="flex items-center gap-3 font-display text-[clamp(18px,5.2vw,23px)] font-extrabold tracking-[0.05em] text-violeta uppercase">
        <MapPin size={26} className="fill-violeta text-[#071A28]" strokeWidth={2} />
        Cadastrar ponto
      </h2>

      <div className="mt-2.5 grid grid-cols-[1fr_1fr_0.8fr] gap-2 sm:grid-cols-[1fr_1fr_0.8fr_1.25fr]">
        <label className="min-w-0">
          <span className="mb-1.5 block font-display text-[12px] font-bold tracking-[0.1em] text-gelo/80 uppercase">
            Tipo
          </span>
          <span className="relative block">
            <select className={campo} value={tipo} onChange={(e) => onTipo(e.target.value)}>
              <option value="TRUCK">TRUCK</option>
              <option value="CAVALO">CAVALO</option>
            </select>
            <ChevronDown
              size={17}
              className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-gelo/80"
            />
          </span>
        </label>

        <label className="min-w-0">
          <span className="mb-1.5 block font-display text-[12px] font-bold tracking-[0.1em] text-gelo/80 uppercase">
            Livro
          </span>
          <span className="relative block">
            <select className={campo} value={livro} onChange={(e) => onLivro(e.target.value)}>
              <option value="A">Livro A</option>
              <option value="B">Livro B</option>
              <option value="M">Livro M</option>
            </select>
            <ChevronDown
              size={17}
              className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-gelo/80"
            />
          </span>
        </label>

        <label className="min-w-0">
          <span className="mb-1.5 block font-display text-[12px] font-bold tracking-[0.1em] text-gelo/80 uppercase">
            Número
          </span>
          <input
            className={`${campo} tabular !px-3 text-center placeholder:text-gelo/40`}
            inputMode="numeric"
            placeholder="025"
            value={numero}
            maxLength={3}
            aria-label="Número do ponto"
            onChange={(e) => onNumero(e.target.value.replace(/\D/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && onConfirmar()}
          />
        </label>

        <button
          type="button"
          onClick={onConfirmar}
          disabled={ocupado}
          className="ouro col-span-3 flex h-[46px] items-center justify-center gap-2 self-end rounded-full font-display text-[16px] font-extrabold tracking-[0.05em] uppercase disabled:opacity-60 sm:col-span-1"
        >
          <Plus size={20} strokeWidth={3} /> Adicionar
        </button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------- app */

export default function MonitorApp({ inicial }: { inicial: EstadoDTO }) {
  const [estado, setEstado] = useState<EstadoDTO>(inicial);
  const [idx, setIdx] = useState(0);
  const [ganhosOcultos, setGanhosOcultos] = useState(false);
  useEffect(() => {
    const sincronizar = () => setGanhosOcultos(lerGanhosOcultos());
    sincronizar();
    window.addEventListener("storage", sincronizar);
    window.addEventListener("pageshow", sincronizar);
    return () => {
      window.removeEventListener("storage", sincronizar);
      window.removeEventListener("pageshow", sincronizar);
    };
  }, []);
  const [agora, setAgora] = useState(() => Date.now());
  // Diferença entre o relógio do servidor e o do celular (ms). Sem ela, um
  // celular com relógio atrasado mostrava "Atualizado há 0s" o tempo todo.
  const [desvioRelogio, setDesvioRelogio] = useState(0);
  useEffect(() => {
    const servidor = new Date(estado.servidorAgora ?? "").getTime();
    if (Number.isFinite(servidor)) setDesvioRelogio(servidor - Date.now());
  }, [estado.servidorAgora]);
  // Há quanto tempo, com a TELA ABERTA, este aparelho não recebe resposta do
  // monitor (ms). O tempo com o app em segundo plano não conta: ao voltar, a
  // tela não acusa “sem conexão” antes de perguntar de novo.
  const [semRespostaMs, setSemRespostaMs] = useState(0);
  // Já chegou alguma resposta do monitor desde que a tela abriu.
  const [respondeu, setRespondeu] = useState(false);
  const [aba, setAba] = useState<Aba>("inicio");
  const [expandido, setExpandido] = useState(false);
  const [cadastroAberto, setCadastroAberto] = useState(false);
  const [editando, setEditando] = useState(false);
  const [ativas, setAtivas] = useState(true);
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(
    null,
  );
  const [tipo, setTipo] = useState("TRUCK");
  const [livro, setLivro] = useState("A");
  const [numero, setNumero] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [painelNotif, setPainelNotif] = useState<
    null | "geral" | "pedir" | "negado" | "ativado" | "suporte"
  >(null);
  const [portalAberto, setPortalAberto] = useState(false);
  // O estado do portal é lido ANTES de abrir a tela (o painel só aparece com
  // o que o servidor confirmou: nada de mostrar "sem cadastro" por engano).
  const [portalInicial, setPortalInicial] = useState<EstadoPortalMotorista | null>(null);
  const [pendente, setPendente] = useState<DadosCadastro | null>(null);
  const [ativando, setAtivando] = useState(false);
  const [assinada, setAssinada] = useState(false);
  const [teste, setTeste] = useState<string | null>(null);
  const reduzido = useReducedMotion();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const arrastou = useRef(false);

  // ------------------------------------------- motorista deste aparelho
  const [motorista, setMotorista] = useState<Motorista | null>(null);
  // Objeto estável para o chat e o assistente de IA. Antes era recriado a
  // cada segundo (relógio "Atualizado há…"), e o assistente recarregava a
  // conversa sem parar — a tela tremia.
  const motoristaId = motorista?.id ?? null;
  const motoristaNome = motorista?.nome ?? null;
  const motoristaChat = useMemo(
    () => (motoristaId !== null && motoristaNome !== null ? { id: motoristaId, nome: motoristaNome } : null),
    [motoristaId, motoristaNome],
  );
  const motoristaRef = useRef<Motorista | null>(null);
  // A ordem das respostas do estado: cada pedido leva um número; só entra a
  // resposta de um pedido mais novo que o último que já entrou.
  const pedidoDeEstado = useRef(0);
  const estadoQueEntrou = useRef(0);
  // Quantas vezes a tela voltou a aparecer (refaz na hora a contagem do chat).
  const [voltas, setVoltas] = useState(0);
  const [perfilPronto, setPerfilPronto] = useState(false);
  // Saldo de Ganhos do motorista deste aparelho (só consulta quem tem cadastro).
  const ticket = useResumoDoTicket(motoristaId !== null, 60_000, motoristaId);

  /* Semanas anteriores → tocar num resultado abre a LISTA de viagens da semana
     (o mesmo formato do relatório do portal) e o arraste para o lado troca de
     semana. As viagens vêm sob demanda: o resumo de minuto em minuto continua
     leve, só com os totais. */
  const semanasAnteriores = useMemo(() => ticket.resumo?.historico ?? [], [ticket.resumo]);
  const [semanaAberta, setSemanaAberta] = useState<number | null>(null);
  const [viagensDaSemana, setViagensDaSemana] = useState<ViagensDaSemana | null>(null);
  const [carregandoViagens, setCarregandoViagens] = useState(false);
  const [erroViagens, setErroViagens] = useState("");
  const viagensGuardadas = useRef(new Map<string, ViagensDaSemana>());
  const pedidoViagens = useRef(0);
  const arrasteSemana = useRef<number | null>(null);
  const abrirSemana = useCallback(
    async (indice: number) => {
      const periodo = semanasAnteriores[indice]?.semana;
      if (!periodo) return;
      setSemanaAberta(indice);
      setErroViagens("");
      const guardado = viagensGuardadas.current.get(periodo.inicio);
      if (guardado) {
        pedidoViagens.current += 1;
        setViagensDaSemana(guardado);
        setCarregandoViagens(false);
        return;
      }
      const pedido = ++pedidoViagens.current;
      setViagensDaSemana(null);
      setCarregandoViagens(true);
      try {
        const r = await fetch(`/api/tickets?viagens=${encodeURIComponent(periodo.inicio)}`, { cache: "no-store" });
        const d = await r.json();
        if (!r.ok) throw new Error(d.erro || "Não foi possível carregar as viagens.");
        // Resposta de uma semana que já não está mais na tela: fica de fora.
        if (pedido !== pedidoViagens.current) return;
        viagensGuardadas.current.set(periodo.inicio, d as ViagensDaSemana);
        setViagensDaSemana(d as ViagensDaSemana);
      } catch (e) {
        if (pedido !== pedidoViagens.current) return;
        setErroViagens(e instanceof Error ? e.message : "Não foi possível carregar as viagens.");
      } finally {
        if (pedido === pedidoViagens.current) setCarregandoViagens(false);
      }
    },
    [semanasAnteriores],
  );
  /** Arraste para o lado (ou as setas do rodapé): semana anterior/próxima da lista. */
  const moverSemana = useCallback(
    (delta: number) => {
      if (semanaAberta === null) return;
      const alvo = semanaAberta + delta;
      if (alvo < 0 || alvo >= semanasAnteriores.length) return;
      void abrirSemana(alvo);
    },
    [semanaAberta, semanasAnteriores.length, abrirSemana],
  );
  useEffect(() => {
    if (semanaAberta === null) return;
    const fechar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSemanaAberta(null);
    };
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [semanaAberta]);

  const [entrando, setEntrando] = useState(false);
  const [erroEntrada, setErroEntrada] = useState("");
  const [totalMotoristas, setTotalMotoristas] = useState<number | null>(null);
  // Quantidade de navios de fertilizantes ATRACADOS: alimenta o selo do item
  // "Navios" do rodapé. Começa em 0 e continua 0 se a leitura falhar.
  const [naviosAtracados, setNaviosAtracados] = useState(0);
  const [chatAberto, setChatAberto] = useState(false);
  const [naoLidas, setNaoLidas] = useState(0);
  const [editandoNome, setEditandoNome] = useState(false);
  const [novoNome, setNovoNome] = useState("");

  // Tela de carregamento com a logo: cobre a abertura até o perfil deste
  // aparelho ser confirmado (já vem desenhada do servidor, sem piscar).
  const [carregando, setCarregando] = useState(true);
  const terminarCarregamento = useCallback(() => setCarregando(false), []);

  // Notificação de mensagem do chat tocada: o Service Worker abre `/?chat=1`
  // e o app já entra direto na conversa (também ao "navegar" numa aba aberta).
  useEffect(() => {
    const abrirSePedido = () => {
      try {
        const url = new URL(window.location.href);
        // `/?portal=1`: a página “Saldo de Ganhos” manda para o cadastro do
        // acesso ao Portal do Motorista (a tela só aparece para quem está logado).
        const pedeChat = url.searchParams.get("chat") === "1";
        const pedePortal = url.searchParams.get("portal") === "1";
        if (!pedeChat && !pedePortal) return;
        if (pedeChat) setChatAberto(true);
        if (pedePortal) setPortalAberto(true);
        url.searchParams.delete("chat");
        url.searchParams.delete("portal");
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      } catch {
        /* URL inválida: ignora */
      }
    };
    abrirSePedido();
    // Aba já aberta: o Service Worker manda { tipo: "abrir-chat" } ao tocar na
    // notificação; o pageshow cobre o retorno do cache do navegador (bfcache).
    const aoMensagemDoSW = (ev: MessageEvent) => {
      if (ev.data && ev.data.tipo === "abrir-chat") setChatAberto(true);
    };
    window.addEventListener("pageshow", abrirSePedido);
    navigator.serviceWorker?.addEventListener("message", aoMensagemDoSW);
    return () => {
      window.removeEventListener("pageshow", abrirSePedido);
      navigator.serviceWorker?.removeEventListener("message", aoMensagemDoSW);
    };
  }, []);

  const guardarMotorista = useCallback((m: Motorista | null) => {
    motoristaRef.current = m;
    setMotorista(m);
    try {
      if (m) localStorage.setItem(CHAVE_MOTORISTA, JSON.stringify(m));
      else localStorage.removeItem(CHAVE_MOTORISTA);
    } catch {
      /* navegador sem armazenamento: vale só nesta visita */
    }
    // Remove o cookie antigo com ID legível. A identidade agora é uma sessão
    // aleatória httpOnly, criada pelo servidor, não alterável pelo JavaScript.
    document.cookie = `${COOKIE_MOTORISTA}=; path=/; max-age=0; samesite=lax`;
  }, []);

  // Confere a identidade deste aparelho no servidor. Aparelhos que já tinham
  // perfil salvo antes da sessão segura podem vinculá-lo uma vez, sem perder o
  // número que cadastraram. Nunca confia apenas no ID do localStorage.
  useEffect(() => {
    let vivo = true;
    let salvo: Motorista | null = null;
    try {
      salvo = JSON.parse(localStorage.getItem(CHAVE_MOTORISTA) ?? "null");
    } catch {
      salvo = null;
    }
    document.cookie = `${COOKIE_MOTORISTA}=; path=/; max-age=0; samesite=lax`;
    // A tela de carregamento só sai quando o perfil confirma: limita a espera
    // para a rede lenta não prender a abertura na animação de carregamento.
    const controlador = new AbortController();
    const prazo = setTimeout(() => controlador.abort(), PRAZO_SESSAO_MS);
    const sessao = (init?: RequestInit) =>
      fetch("/api/motoristas/sessao", { ...init, cache: "no-store", signal: controlador.signal });
    void (async () => {
      try {
        let r = await sessao();
        if (r.status === 401 && salvo?.id && salvo.criadoEm) {
          let assinatura: PushSubscriptionJSON | null = null;
          try {
            const registro = await navigator.serviceWorker?.getRegistration("/");
            assinatura = (await registro?.pushManager.getSubscription())?.toJSON() ?? null;
          } catch {
            // Funciona também se o aparelho nunca ativou as notificações.
          }
          r = await sessao({
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ id: salvo.id, criadoEm: salvo.criadoEm, subscription: assinatura }),
          });
        }
        if (!vivo) return;
        if (r.ok) {
          guardarMotorista(await r.json());
          // O estado atualiza sozinho no efeito de busca (dispara ao confirmar
          // o perfil): não espera aqui para a abertura sair rápido.
        } else if (r.status >= 500 && salvo?.id && salvo?.nome) {
          // Falha temporária do servidor: conserva o perfil local na tela sem
          // deslogar o motorista nem acusar aparelho incorreto.
          motoristaRef.current = salvo;
          setMotorista(salvo);
        } else {
          motoristaRef.current = null;
          setMotorista(null);
          if (r.status === 403 || (r.status < 500 && salvo?.id)) {
            setErroEntrada("Não foi possível confirmar este perfil neste aparelho. Reabra no aparelho original.");
          }
        }
      } catch {
        if (vivo) {
          if (salvo?.id && salvo?.nome) {
            motoristaRef.current = salvo;
            setMotorista(salvo);
          } else {
            motoristaRef.current = null;
            setMotorista(null);
            setErroEntrada("Sem conexão. Confira a internet e tente abrir o app novamente.");
          }
        }
      } finally {
        clearTimeout(prazo);
        if (vivo) {
          setEstado((e) => motoristaRef.current ? e : { ...e, pontos: [], eventos: [] });
          setPerfilPronto(true);
        }
      }
    })();
    return () => { vivo = false; controlador.abort(); clearTimeout(prazo); };
  }, [guardarMotorista]);

  // Chat: bolinha com as mensagens novas de outros motoristas.
  const marcarChatLido = useCallback((ultimoId: number) => {
    try {
      if (ultimoId > Number(localStorage.getItem(CHAVE_CHAT_LIDO) ?? 0)) {
        localStorage.setItem(CHAVE_CHAT_LIDO, String(ultimoId));
      }
    } catch {
      /* sem armazenamento */
    }
    setNaoLidas(0);
  }, []);

  useEffect(() => {
    if (chatAberto) return;
    const contar = async () => {
      try {
        const lido = Number(localStorage.getItem(CHAVE_CHAT_LIDO) ?? 0) || 0;
        const r = await fetch(`/api/chat?contar=${lido}&eu=${motoristaRef.current?.id ?? 0}`, { cache: "no-store" });
        if (r.ok) setNaoLidas((await r.json()).novas ?? 0);
      } catch {
        /* tenta de novo */
      }
    };
    void contar();
    const t = setInterval(() => void contar(), 20_000);
    return () => clearInterval(t);
  }, [chatAberto, motorista?.id, voltas]);

  // Contagem de motoristas (ícone "Sobre"): só o número, sem nomes.
  const carregarContagem = useCallback(async () => {
    try {
      const r = await fetch("/api/motoristas", { cache: "no-store" });
      if (r.ok) setTotalMotoristas((await r.json()).total ?? null);
    } catch {
      /* tenta de novo na próxima */
    }
  }, []);

  useEffect(() => {
    void carregarContagem();
    const t = setInterval(() => void carregarContagem(), 60_000);
    return () => clearInterval(t);
  }, [carregarContagem]);

  // Mesma leitura das 2 fontes usada pela cópia do COPALINKS: só o tamanho da
  // lista de atracados interessa ao selo. Sem resposta, mantém 0 (não esconde).
  const carregarNaviosAtracados = useCallback(async () => {
    try {
      const r = await fetch("/api/navios/espelho", { cache: "no-store" });
      if (!r.ok) return;
      const dados = (await r.json()) as { atracados?: unknown };
      if (Array.isArray(dados.atracados)) setNaviosAtracados(dados.atracados.length);
      else setNaviosAtracados(0);
    } catch {
      /* sem leitura: o selo continua 0 */
    }
  }, []);

  useEffect(() => {
    void carregarNaviosAtracados();
    const t = setInterval(() => void carregarNaviosAtracados(), 30_000);
    return () => clearInterval(t);
  }, [carregarNaviosAtracados]);

  const total = estado.pontos.length;

  // Estado com SÓ os pontos do motorista deste aparelho. Se o motorista mudou
  // enquanto a resposta vinha, descarta (nunca mostra pontos de outro).
  const buscarEstado = useCallback(async (abertura = false) => {
    const id = motoristaRef.current?.id ?? 0;
    const pedido = ++pedidoDeEstado.current;
    try {
      // `abertura=1`: uma vez por abertura, o servidor verifica NA HORA todos os
      // links de monitoramento. A resposta é a mesma — usada aqui.
      const r = await fetch(`/api/estado${abertura ? "?abertura=1" : ""}`, { cache: "no-store" });
      if (!r.ok) return;
      const novo = (await r.json()) as EstadoDTO;
      // O monitor respondeu (mesmo que a resposta seja de outro motorista e não entre).
      setSemRespostaMs(0);
      setRespondeu(true);
      if ((motoristaRef.current?.id ?? 0) !== id) return;
      // Resposta atrasada (uma mais nova já entrou): não passa por cima.
      if (!respostaAindaVale(pedido, estadoQueEntrou.current)) return;
      estadoQueEntrou.current = pedido;
      setEstado(novo);
    } catch {
      /* próxima varredura */
    }
  }, []);

  // Estado que veio na resposta de uma ação (reler, corrigir, remover, cadastrar):
  // entra já, e os pedidos que ainda estavam a caminho ficam velhos.
  const entrarEstadoDaAcao = useCallback((novo: EstadoDTO) => {
    estadoQueEntrou.current = ++pedidoDeEstado.current;
    setEstado(novo);
  }, []);

  /**
   * ABERTURA DO APP: pede ao servidor a verificação IMEDIATA de todos os links
   * de monitoramento ativos (sem esperar intervalo nem atualização manual).
   * Uma vez por abertura; ao voltar para a tela, no máximo uma vez por minuto.
   * O servidor também não repete a rodada dentro de 10 s.
   */
  const aberturaPedidaEm = useRef(0);
  const pedirVerificacaoDaAbertura = useCallback(() => {
    if (Date.now() - aberturaPedidaEm.current < 60_000) return;
    aberturaPedidaEm.current = Date.now();
    void buscarEstado(true);
  }, [buscarEstado]);

  useEffect(() => {
    if (perfilPronto) pedirVerificacaoDaAbertura();
  }, [perfilPronto, pedirVerificacaoDaAbertura]);

  // Voltou para o app (saiu do segundo plano, a rede voltou): pede tudo na hora,
  // sem esperar a próxima volta de cada ciclo.
  useAoVoltarParaATela(() => {
    pedirVerificacaoDaAbertura();
    void buscarEstado();
    void carregarContagem();
    void carregarNaviosAtracados();
    setVoltas((n) => n + 1);
  });

  useEffect(() => {
    let anterior = Date.now();
    const t = setInterval(() => {
      const agoraMs = Date.now();
      // Voltando do segundo plano o relógio “pula”: cada volta conta no máximo 2 s.
      const passo = Math.min(Math.max(0, agoraMs - anterior), 2000);
      anterior = agoraMs;
      setSemRespostaMs((ms) => ms + passo);
      setAgora(agoraMs);
    }, 1000);
    // Primeira varredura sai cedo; depois disso, uma a cada 5 segundos.
    const primeira = setTimeout(() => void buscarEstado(), 2200);
    timer.current = setInterval(() => void buscarEstado(), 5000);
    return () => {
      clearInterval(t);
      clearTimeout(primeira);
      if (timer.current) clearInterval(timer.current);
    };
  }, [buscarEstado]);

  // Motorista do aparelho definido ou trocado (cadastro, conferência): busca na hora.
  useEffect(() => {
    if (perfilPronto) void buscarEstado();
  }, [motorista?.id, perfilPronto, buscarEstado]);

  useEffect(() => {
    if (idx > 0 && idx >= total) setIdx(Math.max(0, total - 1));
  }, [total, idx]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3600);
    return () => clearTimeout(t);
  }, [aviso]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [aba]);

  const atualizar = useCallback(async () => {
    setOcupado(true);
    try {
      const r = await fetch("/api/atualizar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ motoristaId: motoristaRef.current?.id ?? null }),
      });
      if (r.ok) {
        entrarEstadoDaAcao(await r.json());
        setSemRespostaMs(0);
        setRespondeu(true);
      } else setAviso({ texto: "Falha ao reler o monitor.", erro: true });
    } catch {
      setAviso({ texto: "Sem conexão com o monitor.", erro: true });
    } finally {
      setOcupado(false);
    }
  }, [entrarEstadoDaAcao]);

  const salvar = useCallback(
    async (
      id: number,
      d: { tipo: string; livro: string; numero: number },
    ) => {
      const r = await fetch(`/api/pontos/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        // Só o dono corrige o próprio ponto.
        body: JSON.stringify({ ...d, motoristaId: motoristaRef.current?.id ?? null }),
      });
      const dados = await r.json();
      if (dados.estado) {
        entrarEstadoDaAcao(dados.estado);
        setAviso({ texto: "Ponto corrigido · varredura feita.", erro: false });
      }
      if (dados.erro) setAviso({ texto: dados.erro, erro: true });
    },
    [entrarEstadoDaAcao],
  );

  const remover = useCallback(async (id: number) => {
    // Só o dono remove o próprio ponto.
    const r = await fetch(`/api/pontos/${id}`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ motoristaId: motoristaRef.current?.id ?? null }),
    });
    const dados = await r.json();
    if (dados.estado) {
      entrarEstadoDaAcao(dados.estado);
      setAviso({ texto: "Ponto removido do monitoramento.", erro: false });
    }
    if (dados.erro) setAviso({ texto: dados.erro, erro: true });
  }, [entrarEstadoDaAcao]);

  // ------------------------------------------------------- cadastro
  const enviarCadastro = useCallback(
    async (dados: DadosCadastro, comAviso = true) => {
      const r = await fetch("/api/pontos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...dados,
          motoristaId: motoristaRef.current?.id ?? null,
        }),
      });
      const resposta = await r.json();
      if (resposta.estado) {
        entrarEstadoDaAcao(resposta.estado);
        setIdx(resposta.estado.pontos.length - 1);
        setNumero("");
        setCadastroAberto(false);
        if (comAviso) {
          setAviso({
            texto: `${dados.livro}${dados.numero} no monitoramento.`,
            erro: false,
          });
        }
        return true;
      }
      setAviso({
        texto: resposta.erro ?? "Não foi possível cadastrar.",
        erro: true,
      });
      return false;
    },
    [entrarEstadoDaAcao],
  );

  // ---------------------------------------------- web push (navegador)
  const temSuporte = () =>
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;

  /** Registra o SW, cria/confirma a Push Subscription e envia ao backend. */
  const garantirAssinatura = useCallback(async () => {
    // Liga o aparelho ao motorista: os avisos chegam com o nome dele.
    const assinatura = await garantirAssinaturaPush(motoristaRef.current?.id ?? null);
    setAssinada(true);
    return assinatura;
  }, []);

  // Os testes de notificação (imediato e com o app fechado) ficam no painel
  // do administrador (/admin → Notificações).

  /**
   * CONFIRMAR: primeiro confere o estado das notificações; a autorização
   * (e a Push Subscription) vêm antes de concluir o cadastro do ponto.
   */
  const confirmar = useCallback(async (dadosProntos?: DadosCadastro) => {
    const dados: DadosCadastro | null =
      dadosProntos ??
      (numero.trim() ? { tipo, livro, numero: Number(numero) } : null);
    if (!dados) {
      setAviso({ texto: "Informe o número do ponto.", erro: true });
      return;
    }
    setPendente(dados);

    if (!temSuporte()) {
      setPainelNotif("suporte");
      return;
    }
    const permissao = Notification.permission;
    if (permissao === "granted") {
      // Já autorizado: não pede de novo, só confirma a assinatura.
      setOcupado(true);
      try {
        await garantirAssinatura().catch(() => null);
        await enviarCadastro(dados, true);
        setPendente(null);
      } finally {
        setOcupado(false);
      }
    } else if (permissao === "denied") {
      setPainelNotif("negado");
    } else {
      setPainelNotif("pedir");
    }
  }, [numero, tipo, livro, enviarCadastro, garantirAssinatura]);

  /** ATIVAR NOTIFICAÇÕES: pede permissão, cria a subscription e cadastra. */
  const ativarNotificacoes = useCallback(async () => {
    setAtivando(true);
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") {
        setPainelNotif("negado");
        return;
      }
      await garantirAssinatura();
      setPainelNotif(null);
      if (pendente) {
        const ok = await enviarCadastro(pendente, false);
        setPendente(null);
        if (ok) {
          setAviso({
            texto: `🟢 Notificações ativadas · ${pendente.livro}${pendente.numero} cadastrado.`,
            erro: false,
          });
        }
      } else {
        setAviso({ texto: "🟢 Notificações ativadas.", erro: false });
      }
    } catch (e) {
      setTeste(
        `⚠️ ${e instanceof Error ? e.message : "Não foi possível ativar."}`,
      );
    } finally {
      setAtivando(false);
    }
  }, [pendente, enviarCadastro, garantirAssinatura]);

  /** Usuário seguiu sem notificações: o cadastro é concluído mesmo assim. */
  const continuarSemNotificacoes = useCallback(async () => {
    if (pendente) {
      setOcupado(true);
      try {
        await enviarCadastro(pendente, false);
        setPendente(null);
      } finally {
        setOcupado(false);
      }
    }
    setPainelNotif(null);
    setAviso({
      texto: "Ponto cadastrado. Notificações não ativadas.",
      erro: true,
    });
  }, [pendente, enviarCadastro]);

  /** Boas-vindas: cria o motorista e, se veio ponto, já manda monitorar. */
  const entrar = useCallback(
    async (d: DadosBoasVindas) => {
      setEntrando(true);
      setErroEntrada("");
      try {
        const r = await fetch("/api/motoristas", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ nome: d.nome, ponto: d.ponto }),
        });
        const m = await r.json();
        if (!r.ok) {
          setErroEntrada(m.erro ?? "Não foi possível entrar. Tente de novo.");
          return;
        }
        guardarMotorista(m);
        void carregarContagem();
        if (d.ponto) {
          // Mantém os dados no formulário: se algo der errado, não redigita.
          setTipo(d.ponto.tipo);
          setLivro(d.ponto.livro);
          setNumero(String(d.ponto.numero));
          await confirmar(d.ponto);
        } else {
          setAviso({ texto: `Bem-vindo, ${primeiroNome(m.nome)}!`, erro: false });
          // Notificações já liberadas antes: liga este aparelho ao nome.
          if (temSuporte() && Notification.permission === "granted") {
            void garantirAssinatura().catch(() => {});
          }
        }
      } catch {
        setErroEntrada("Sem conexão. Confira a internet e tente de novo.");
      } finally {
        setEntrando(false);
      }
    },
    [confirmar, guardarMotorista, garantirAssinatura, carregarContagem],
  );

  // Aparelho que já tinha notificação liberada: religa ao motorista ao abrir,
  // para os avisos saírem com o nome certo.
  useEffect(() => {
    if (!motorista || !temSuporte() || Notification.permission !== "granted") return;
    void garantirAssinatura().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motorista?.id, garantirAssinatura]);

  const renomear = useCallback(
    async (nome: string): Promise<{ ok: boolean; erro?: string }> => {
      const atual = motoristaRef.current;
      if (!atual) return { ok: false, erro: "Perfil não confirmado neste aparelho. Feche e abra o aplicativo novamente." };
      try {
        const r = await fetch(`/api/motoristas/${atual.id}`, {
          method: "PATCH",
          cache: "no-store",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ nome }),
        });
        const m = await r.json().catch(() => ({}));
        if (!r.ok) {
          setAviso({ texto: m.erro ?? "Não foi possível trocar o nome.", erro: true });
          return { ok: false, erro: m.erro ?? `Erro do servidor (${r.status}).` };
        }
        guardarMotorista(m);
        setAviso({ texto: "Nome atualizado.", erro: false });
        return { ok: true };
      } catch {
        setAviso({ texto: "Sem conexão com o servidor.", erro: true });
        return { ok: false, erro: "Sem conexão com o servidor. Confira a internet e tente novamente." };
      }
    },
    [guardarMotorista],
  );

  // ------------------------------------------------ cabeçalho e serviços
  useEffect(() => {
    void carregarArquivoCompartilhar();
  }, []);

  /**
   * Compartilhar: imagem do app (Dark Navy) + mensagem completa + link.
   * Celular com suporte a arquivos (Chrome Android, Safari iOS) → manda a
   * imagem junto; senão manda a mensagem com o link; sem nada disso, copia.
   */
  const compartilhar = useCallback(async () => {
    const link = linkDoApp();
    const resultado = await compartilharAplicativo(link);
    if (resultado === "copiou") {
      setAviso({ texto: "Mensagem e link copiados. É só colar no WhatsApp.", erro: false });
    } else if (resultado === "link") {
      setAviso({ texto: `Link do aplicativo: ${link}`, erro: false });
    }
  }, []);

  const semLink = useCallback((s: Servico) => {
    setAviso({ texto: `${s.titulo}: link em breve.`, erro: false });
  }, []);

  const abrirCadastro = useCallback(() => {
    if (arrastou.current) return;
    setCadastroAberto(true);
  }, []);

  const alvo = estado.pontos[idx];

  // --------------------------------------- informações do cartão do número
  // A fila vem da aba “Fila” do Portal do Motorista. Com um ponto na tela, os
  // dois quadros são do livro dele; quadro sem leitura mostra “—” (ver `cardDaFila`).
  const cardFila = cardDaFila(estado.fila, alvo);
  // Selo do cartão: com o Status do portal lido há pouco, ele manda (ESCALADO,
  // DISPENSA); sem leitura recente vale o que o quadro mostra.
  const seloAlvo = alvo ? seloDoPortal(alvo) : null;
  const alvoForaDaFila = alvo ? foraDaFilaPeloPortal(alvo) : false;
  const corLedAlvo = seloAlvo ? seloAlvo.cor : alvo?.status === "AGUARDANDO" ? "verde" : "ambar";
  const corStatus =
    corLedAlvo === "vermelho" ? "text-[#ff4d4d]" : corLedAlvo === "verde" ? "text-verde" : "text-ambar";
  // O selo fica SEMPRE ao lado do número: a letra dele é a maior que cabe ali.
  const textoDoSelo = alvo ? (seloAlvo ? seloAlvo.texto : alvo.status === "AGUARDANDO" ? "ATIVO" : alvo.status) : "";
  // Embaixo de ATIVO: quantos pontos estão na frente.
  const segundaLinhaDoSelo =
    alvo && !alvoForaDaFila && alvo.status === "AGUARDANDO"
      ? alvo.semFila
        ? "sem leitura da fila"
        : alvo.vistoEm
          ? `${alvo.naFrente} na frente`
          : "Varrendo…"
      : null;
  const selo = alvo ? medidasDoSelo(alvo.codigo, textoDoSelo, segundaLinhaDoSelo) : null;
  const seloEmDuasLinhas = Boolean(selo && (segundaLinhaDoSelo || selo.linhas.length > 1));

  // “Você vai receber”: a comissão do Saldo de Ganhos (todos os pontos do
  // motorista). É uma consulta só para a tela: o mesmo resumo vai para o card
  // dos SERVIÇOS.
  const saldo = saldoDoInicio(ticket.resumo, ticket.agora, {
    logado: Boolean(motorista) && !ticket.naoLogado,
    carregado: ticket.carregado,
  });
  const cartaoTicket = motorista && ticket.resumo ? cartaoDoTicket(ticket.resumo, ticket.agora) : null;

  // A leitura do monitor: com tudo em dia, nada aparece na tela inicial. Nos
  // primeiros segundos (antes da 1ª resposta) o aviso espera, para não piscar
  // toda vez que o app abre.
  // Cada livro tem a sua leitura: a linha fala do livro que está na tela. Se a
  // leitura DELE ficou velha, é OFFLINE para este ponto, mesmo com outro livro em dia.
  const leituraDoQuadro = cardFila.lidoEm ?? estado.atualizadoEm;
  const quadroEmDia = estado.online && !cardFila.velha;
  const leituraEmDia = monitorEmDia({ temLeitura: estado.temLeitura, online: quadroEmDia }, semRespostaMs);
  const semConexao = estado.temLeitura !== false && quadroEmDia && !leituraEmDia;
  const avisarLeitura = !leituraEmDia && (respondeu || semRespostaMs > 8000);
  const linhaDaLeitura = (
    <LinhaDaLeitura
      texto={
        estado.temLeitura === false
          ? "Aguardando 1ª leitura"
          : `Atualizado há ${decorrido(leituraDoQuadro, agora + desvioRelogio)}`
      }
      dica={estado.temLeitura ? `Última leitura real da fila: ${hora(leituraDoQuadro)}` : undefined}
      selo={leituraEmDia ? "ONLINE" : semConexao ? "SEM CONEXÃO" : "OFFLINE"}
      emDia={leituraEmDia}
      ocupado={ocupado}
      onReler={atualizar}
    />
  );
  // Quem avisa a saída é o portal: sem o acesso cadastrado, o app pede.
  const chamadaPortal = motorista && estado.pontos.length ? chamadaDoAvisoDeSaida(estado.avisoSaida) : null;
  const abrirPortal = () => {
    setPortalInicial(null);
    setPortalAberto(true);
    void fetch("/api/portal", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setPortalInicial(d))
      .catch(() => null);
  };

  const selecionarPonto = (i: number) => {
    setIdx(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /* --------------------------------------------- blocos reutilizados */
  const blocoSeusPontos = (
    <Painel
      titulo={motorista ? `Seus pontos, ${primeiroNome(motorista.nome)}` : "Seus pontos"}
      corTitulo="text-azulclaro"
      icone={<Crown size={30} className="fill-azulclaro/90 text-azulclaro" strokeWidth={1.8} />}
      acao={
        <BotaoIcone
          rotulo="Editar pontos"
          ativo={editando}
          onClick={() => setEditando((v) => !v)}
        >
          <Pencil size={18} />
        </BotaoIcone>
      }
    >
      {total === 0 ? (
        <p className="py-2 text-[15px] text-aco">Nenhum ponto cadastrado ainda.</p>
      ) : (
        <ul className="space-y-2">
          {estado.pontos.map((p, i) => (
            <LinhaPonto
              key={p.id}
              p={p}
              editando={editando}
              selecionado={i === idx && total > 1}
              onSelecionar={() => selecionarPonto(i)}
              onSalvar={(d) => salvar(p.id, d)}
              onRemover={() => remover(p.id)}
            />
          ))}
        </ul>
      )}
    </Painel>
  );



  return (
    <div className="fundo-app relative min-h-screen w-full bg-fundo">

      {/* pb: o rodapé de navegação é estreito (~72 px) — o conteúdo só precisa
          de folga para não ficar embaixo dele. */}
      <div className="largura-aparelho relative px-3 pt-3 pb-[92px]">
        {/* =============================================== INÍCIO */}
        {aba === "inicio" && (
          <>
            {/* topo: foto do caminhão (personalizável); logo e saudação no canto
                esquerdo da base da foto, controles discretos no topo à direita */}
            <BannerCaminhao
              motoristaId={motorista?.id ?? null}
              nome={motorista ? primeiroNome(motorista.nome) : null}
            >
              {/* menu ⋮ (canto esquerdo): as MESMAS ações da aba "Sobre" —
                  trocar o nome, ativar notificações e o painel do admin */}
              <Cabecalho
                onCompartilhar={compartilhar}
                ganhosOcultos={ganhosOcultos}
                onAlternarGanhos={() => setGanhosOcultos((ocultos) => salvarGanhosOcultos(!ocultos))}
                nome={motorista?.nome ?? null}
                assinada={assinada}
                totalMotoristas={totalMotoristas}
                onRenomear={renomear}
                onAtivarNotificacoes={() => setPainelNotif("geral")}
                onAbrirPortal={() => {
                  abrirPortal();
                }}
              />
            </BannerCaminhao>

            {/* ------------------------------------------ cartão do número */}
            {/* O cartão começa exatamente nos últimos 5% da foto. A moldura da
                imagem tem a proporção 1536×1024 (altura = largura ÷ 1,5), logo
                5% da altura = 3,3333% da largura. A margem negativa em % é
                resolvida contra a largura do elemento pai — por isso este
                invólucro tem a MESMA largura da foto (full-bleed, -mx-3). */}
            <div className="-mx-3">
              <motion.section
                initial={reduzido ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.2, 0.7, 0.3, 1] }}
                data-cartao="numero"
                className="cartao-monitor relative mx-3 -mt-[3.3333%] overflow-hidden rounded-[24px] px-3 pt-3 pb-2"
              >
                <div className="varredura" aria-hidden />

                {/* tipo/livro + seta, no topo à direita: abre/fecha o painel completo */}
                <div className="relative z-10 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setExpandido((v) => !v)}
                    aria-expanded={expandido}
                    title={expandido ? "Toque para recolher" : "Toque para abrir o painel"}
                    className="-my-[11px] -mr-1 flex min-h-[44px] max-w-full items-center gap-1 rounded-full pl-3 text-white transition-colors hover:text-ciano"
                  >
                    <span className="min-w-0 truncate font-display text-[14.5px] leading-[22px] font-bold">
                      {alvo
                        ? `${ROTULO[alvo.tipo]} - LIVRO ${alvo.livro}`
                        : "Toque para cadastrar um ponto"}
                    </span>
                    {expandido ? (
                      <ChevronUp size={28} className="shrink-0 text-azulclaro" />
                    ) : (
                      <ChevronDown size={28} className="shrink-0 text-azulclaro" />
                    )}
                  </button>
                </div>

                {/* número com o status AO LADO (toque = abrir o painel; arrastar = trocar de ponto) */}
                <motion.div
                  key={idx}
                  initial={reduzido ? false : { opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.35 }}
                  drag={total > 1 ? "x" : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.12}
                  onDragStart={() => {
                    arrastou.current = true;
                  }}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -60 && idx < total - 1) setIdx(idx + 1);
                    else if (info.offset.x > 60 && idx > 0) setIdx(idx - 1);
                    setTimeout(() => {
                      arrastou.current = false;
                    }, 60);
                  }}
                  className="mt-0.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (!arrastou.current) setExpandido((v) => !v);
                    }}
                    aria-expanded={expandido}
                    title={expandido ? "Toque para recolher" : "Toque para abrir o painel"}
                    // Se um dia o selo não couber (letra de reserva mais larga), ele desce inteiro: nunca é cortado.
                    className="flex w-full flex-wrap items-center gap-y-2 pl-2 text-left"
                    style={{ columnGap: VAO_NUMERO_SELO }}
                  >
                    <span
                      data-numero
                      className={`numero-gradiente tabular shrink-0 font-display leading-[0.9] font-black tracking-[-0.04em] text-[#12C8D4] ${
                        alvo && alvo.codigo.length > 3
                          ? "text-[clamp(42px,13.2vw,56px)]"
                          : "text-[clamp(54px,18.3vw,78px)]"
                      }`}
                    >
                      {alvo ? alvo.codigo : "—"}
                    </span>
                    {alvo && selo && (
                      <span
                        data-selo
                        className="flex translate-y-1 items-center rounded-full border border-[#183341]/80 bg-[#071A28]/90"
                        style={{
                          fontSize: selo.letra,
                          gap: `${SELO.vao}em`,
                          paddingInline: `${SELO.folga}em`,
                          paddingBlock: seloEmDuasLinhas ? "0.27em" : "0.6em",
                        }}
                      >
                        <Led cor={corLedAlvo} pulsante tamanho={`${SELO.bolinha}em`} />
                        <span className="flex flex-col">
                          <span className={`font-display font-bold whitespace-nowrap ${selo.linhas.length > 1 ? "leading-[1.08]" : "leading-[1.25]"} ${corStatus}`}>
                            {selo.linhas.map((linha) => (
                              <span key={linha} className="block">
                                {linha}
                              </span>
                            ))}
                          </span>
                          {segundaLinhaDoSelo && (
                            <span
                              className="tabular font-semibold whitespace-nowrap text-gelo/75"
                              style={{ fontSize: `${LETRA_DA_SEGUNDA_LINHA}em`, lineHeight: 1.2 }}
                            >
                              {segundaLinhaDoSelo}
                            </span>
                          )}
                        </span>
                        {/* A posição completa continua acessível sem repetir o contador visível. */}
                        <span className="sr-only">
                          {alvo.status === "SAIU"
                            ? alvo.detalhe
                            : alvo.status === "AGUARDANDO" && alvo.vistoEm
                              ? `fila nº ${alvo.posicao}`
                              : `nº ${alvo.posicao} · ${alvo.detalhe}`}
                        </span>
                      </span>
                    )}
                  </button>
                </motion.div>

                {/* “Você vai receber”: o saldo do motorista (todos os pontos dele). Tocar abre o Saldo de Ganhos. */}
                <Link
                  href="/consulta-ponto"
                  data-saldo
                  title="Abrir o Saldo de Ganhos"
                  className="mt-[13px] block border-t border-[#183341] pt-[7px] transition-opacity active:opacity-75"
                >
                  <span className="flex items-center gap-[11px] pl-1 text-[14px] leading-6 font-medium text-gelo/85">
                    <Wallet size={24} strokeWidth={2} className="shrink-0 text-ouro" aria-hidden />
                    Você vai receber
                  </span>
                  {/* Dinheiro nunca é cortado nem quebrado: a letra encolhe o que for preciso para caber numa linha. */}
                  <span
                    data-saldo-valor
                    className={`tabular -mt-px block pl-[11px] font-display leading-none font-black whitespace-nowrap ${
                      saldo.temValor
                        ? "text-[#FFC02E] [text-shadow:0_0_12px_rgba(255,192,46,0.22)]"
                        : saldo.valor === FALTA_PORCENTAGEM
                          ? "text-ambar"
                          : "text-[#FFC02E]/45"
                    } ${saldo.velho ? "opacity-70" : ""}`}
                    style={{ fontSize: letraDoSaldo(saldo.valor) }}
                  >
                    {ganhosOcultos ? "*****" : saldo.valor}
                  </span>
                  {saldo.nota && (
                    <span
                      data-saldo-nota
                      className={`mt-1 block pb-0.5 pl-[11px] text-[12.5px] leading-[16px] ${saldo.atencao ? "text-ambar" : "text-gelo/70"}`}
                    >
                      {saldo.nota}
                    </span>
                  )}
                </Link>
                {ticket.resumo?.ligado && !ticket.resumo.historico?.length && (
                  <p className="mt-2 border-t border-[#183341] pt-2 text-xs text-gelo/70">
                    Semanas anteriores: aguardando leitura do portal ou nenhum período anterior disponível.
                  </p>
                )}
                {Boolean(ticket.resumo?.historico?.length) && (
                  <div className="mt-2 border-t border-[#183341] pt-2">
                    <p className="text-xs text-gelo/70">Semanas anteriores · arraste para o lado</p>
                    <div className="mt-2 flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2" aria-label="Saldos das semanas anteriores">
                      {semanasAnteriores.map((h, i) => (
                        <button
                          type="button"
                          key={h.semana.inicio}
                          onClick={() => void abrirSemana(i)}
                          aria-label={`Ver as viagens de ${rotuloDaSemana(h.semana)}`}
                          className="min-w-[85%] snap-start rounded-xl bg-white/5 p-3 text-left text-sm text-gelo"
                        >
                          <span className="block font-bold">{h.semana.inicio.split("-").reverse().join("/")} a {h.semana.fim.split("-").reverse().join("/")}</span>
                          <span className="mt-1 block text-ouro">Total: {ganhosOcultos ? "*****" : h.conta.comissao === null ? FALTA_PORCENTAGEM : brl(h.conta.comissao)}</span>
                          {!h.completo && <span className="block text-xs text-ambar">Soma parcial · aguardando leitura dos demais pontos</span>}
                          {h.pontos.map((p) => <span key={p.codigo} className="mt-1 block text-xs text-gelo/75">{p.codigo}: {ganhosOcultos ? "*****" : !p.conta ? "Aguardando leitura" : p.conta.comissao === null ? FALTA_PORCENTAGEM : brl(p.conta.comissao)}</span>)}
                          <span className="mt-2 flex items-center gap-1 text-[12px] font-bold text-ciano">Ver viagens <ChevronRight size={14} aria-hidden /></span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </motion.section>
            </div>

            {/* painel completo: abre ao tocar no número, logo abaixo do cartão */}
            {expandido && (
              <motion.div
                initial={reduzido ? false : { opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mt-2.5 space-y-2.5"
              >
                <CadastroInline
                  tipo={tipo}
                  livro={livro}
                  numero={numero}
                  ocupado={ocupado || ativando}
                  onTipo={setTipo}
                  onLivro={setLivro}
                  onNumero={setNumero}
                  onConfirmar={() => void confirmar()}
                />
                {blocoSeusPontos}
                {/* a leitura do monitor e o botão de reler ficam aqui dentro */}
                {linhaDaLeitura}
              </motion.div>
            )}

            {/* a fila: um cartão para cada quadro */}
            <div className="mt-3.5 flex flex-col gap-[13px]">
              <FaixaInfo
                faixa="truck"
                icone={<Truck strokeWidth={2} className="h-[52%] w-[52%] text-[#FFB52E]" />}
                anel="border-[#FFB52E]/70 bg-[#FFB52E]/10 shadow-[0_0_14px_-5px_rgba(255,181,46,0.38)]"
                rotulo="Pontos no quadro"
                destaque={{ texto: "TRUCK", cor: "text-[#FFB52E]" }}
                valor={cardFila.truck.valor}
                corValor="text-[#FFB52E] [text-shadow:0_0_10px_rgba(255,181,46,0.22)]"
                sub={cardFila.truck.sub}
              />
              <FaixaInfo
                faixa="cavalo"
                icone={<Truck strokeWidth={2} className="h-[52%] w-[52%] text-[#20D879]" />}
                anel="border-[#20D879]/70 bg-[#20D879]/10 shadow-[0_0_14px_-5px_rgba(32,216,121,0.38)]"
                rotulo="Pontos no quadro"
                destaque={{ texto: "CAVALO/C", cor: "text-[#20D879]" }}
                valor={cardFila.cavalo.valor}
                corValor="text-[#20D879] [text-shadow:0_0_10px_rgba(32,216,121,0.22)]"
                sub={cardFila.cavalo.sub}
              />
            </div>

            {/* Quem avisa a saída é o Status do Portal do Motorista: sem o
                acesso cadastrado (ou com a senha recusada) não há aviso. */}
            {chamadaPortal && (
              <button
                type="button"
                onClick={abrirPortal}
                className="mt-2.5 flex w-full items-center gap-3 rounded-[16px] border border-[#FFB82E]/45 bg-[#FFB82E]/[0.07] px-4 py-3 text-left transition-colors hover:bg-[#FFB82E]/[0.12]"
              >
                <BellOff size={22} strokeWidth={2} className="shrink-0 text-ambar" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[15px] leading-5 font-bold text-ambar">{chamadaPortal.titulo}</span>
                  <span className="mt-0.5 block text-[13px] leading-[18px] text-gelo/85">{chamadaPortal.texto}</span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-ambar" />
              </button>
            )}

            {/* A leitura do monitor só aparece aqui quando há o que avisar (sem
                1ª leitura, OFFLINE, sem conexão). Com o painel aberto ela já está lá. */}
            {avisarLeitura && !expandido && <div className="mt-2.5">{linhaDaLeitura}</div>}

            <motion.div
              initial={reduzido ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12 }}
              className="mt-4"
            >
              <Servicos onSemLink={semLink} ticket={cartaoTicket} ganhosOcultos={ganhosOcultos} />
            </motion.div>
          </>
        )}

        {/* =============================================== SOBRE */}
        {aba === "sobre" && (
          <div className="space-y-4">
            <div className="flex flex-col items-center pt-2 text-center">
              <img
                src={LOGO.src}
                alt="CopaLinks"
                width={LOGO.largura}
                height={LOGO.altura}
                className="h-auto w-[min(260px,72vw)]"
              />
              <h1 className="mt-4 font-display text-[24px] font-extrabold text-white">
                Monitor Ponto CopaLinks
              </h1>
              <p className="mt-2 max-w-[380px] text-[15px] leading-relaxed text-gelo/80">
                Acompanha a fila de ponto do site da Copadubo a cada 5 segundos
                e avisa quando o seu número é chamado.
              </p>
            </div>

            {/* Acesso à CÓPIA IDÊNTICA do COPALINKS de navios, no ícone Sobre:
                monitora APPA + SINPRAPAR e mostra só navios de fertilizantes. */}
            <Painel
              titulo="Navios · cópia do COPALINKS"
              corTitulo="text-white"
              icone={<Ship size={22} className="text-ciano" />}
              className="border-ciano/50"
            >
              <p className="text-[14px] leading-relaxed text-gelo/85">
                Painel idêntico ao aplicativo de navios, com todas as
                funcionalidades e o mesmo tema do CopaLinks. Monitora os 2 sites
                oficiais (APPA e SINPRAPAR) e busca apenas dados de navios de
                fertilizantes: berço, operadoras, saldos, descarga e manobras
                previstas.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                <Link
                  href="/navios"
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-ciano/15 px-3 text-center font-display text-[13.5px] font-extrabold text-ciano transition-colors hover:bg-ciano/25"
                >
                  <Ship size={16} /> Navios Atracados
                </Link>
                <Link
                  href="/navios/sinprapar"
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-borda px-3 text-center font-display text-[13.5px] font-extrabold text-gelo transition-colors hover:border-ciano/60 hover:text-ciano"
                >
                  <Anchor size={16} /> Manobras Previstas
                </Link>
              </div>
              <p className="mt-3 flex items-start gap-2 text-[12px] leading-snug text-aco">
                <Info size={14} className="mt-0.5 shrink-0 text-discreto" />
                Atualização automática, filtros de manobras, progresso de
                descarga e links para os sites oficiais.
              </p>
            </Painel>

            {/* motoristas: contagem + o próprio nome (com troca) */}
            <section className="painel p-4">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#00B8BC] text-[#000D16] shadow-[0_0_22px_-4px_rgba(0, 184, 188, 0.8)]">
                  <Users size={23} strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <div className="tabular font-display text-[30px] leading-none font-extrabold text-white">
                    {totalMotoristas ?? "—"}
                  </div>
                  <div className="mt-1 text-[14px] text-gelo/80">
                    motorista{totalMotoristas === 1 ? "" : "s"} usando o CopaLinks
                  </div>
                </div>
              </div>

              {motorista && (
                <div className="mt-3 flex min-h-[48px] items-center gap-2 rounded-[14px] border border-[#183341]/55 bg-[#071A28]/70 px-3 py-2">
                  {editandoNome ? (
                    <>
                      <input
                        value={novoNome}
                        onChange={(e) => setNovoNome(e.target.value)}
                        onKeyDown={async (e) => {
                          if (e.key === "Enter" && (await renomear(novoNome))) setEditandoNome(false);
                        }}
                        maxLength={60}
                        autoFocus
                        aria-label="Seu nome"
                        className="min-w-0 flex-1 rounded-full border-[1.5px] border-ouro/60 bg-[#071A28] px-3.5 py-2 font-display text-[15px] font-bold text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (await renomear(novoNome)) setEditandoNome(false);
                        }}
                        aria-label="Salvar nome"
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ouro text-[#000D16]"
                      >
                        <CheckCircle2 size={19} strokeWidth={2.6} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditandoNome(false)}
                        aria-label="Cancelar"
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gelo/25 text-gelo"
                      >
                        <X size={18} />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="shrink-0 rounded-full bg-ouro px-2 py-0.5 font-display text-[11px] font-extrabold tracking-[0.06em] text-[#000D16] uppercase">
                        Você
                      </span>
                      <span className="min-w-0 flex-1 font-display text-[16px] leading-tight font-bold text-white [overflow-wrap:anywhere]">
                        {motorista.nome}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNovoNome(motorista.nome);
                          setEditandoNome(true);
                        }}
                        aria-label="Trocar meu nome"
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gelo/20 bg-black/25 text-gelo/80 hover:border-ciano/60 hover:text-ciano"
                      >
                        <Pencil size={16} />
                      </button>
                    </>
                  )}
                </div>
              )}
            </section>

            <Painel titulo="Notificações" corTitulo="text-white">
              <p className="text-[15px] text-gelo/85">
                {assinada
                  ? "Este aparelho está recebendo os avisos."
                  : "Ative para receber aviso quando o seu número for chamado."}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setPainelNotif("geral")}
                  className="ouro flex items-center gap-2 rounded-full px-5 py-3 font-display text-[15px] font-extrabold uppercase"
                >
                  <Bell size={16} /> Ativar notificações
                </button>
              </div>
              {teste && (
                <p className="mt-3 rounded-2xl border border-gelo/12 bg-black/30 px-4 py-3 text-[14px] text-ciano">
                  {teste}
                </p>
              )}
            </Painel>

            {/* O material de divulgação do app (QR Code, mensagem e artes) fica
                na área do administrador: em /admin → Divulgação do app. */}

            {/* Acesso discreto à Área do Administrador */}
            <div className="pt-2 pb-1 text-center">
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-gelo/40 transition-colors hover:text-gelo/80"
              >
                <ShieldCheck size={14} className="opacity-60" />
                <span>Painel de administração</span>
              </Link>
            </div>

          </div>
        )}
      </div>

      <NavInferior
        aba={aba}
        onTrocar={setAba}
        naviosAtracados={naviosAtracados}
        onChat={() => setChatAberto(true)}
        naoLidas={naoLidas}
      />

      <ChatMotoristas
        aberto={chatAberto}
        onFechar={() => setChatAberto(false)}
        motorista={motoristaChat}
        onLido={marcarChatLido}
      />

      {cadastroAberto && (
        <FolhaCadastro
          tipo={tipo}
          livro={livro}
          numero={numero}
          ocupado={ocupado || ativando}
          onTipo={setTipo}
          onLivro={setLivro}
          onNumero={setNumero}
          onConfirmar={() => void confirmar()}
          onFechar={() => setCadastroAberto(false)}
        />
      )}

      {perfilPronto && !motorista && (
        <BoasVindas
          enviando={entrando}
          erro={erroEntrada}
          onEntrar={(d) => void entrar(d)}
        />
      )}

      {carregando && <CarregamentoLogo pronto={perfilPronto} onTerminar={terminarCarregamento} />}

      {/* Alerta individual do administrador: só fecha ativando as notificações. */}
      {motorista && <AlertaAdmin motoristaId={motorista.id} onAtivada={() => setAssinada(true)} />}

      {/* Portal da Copadubo: o motorista digita o próprio CPF/senha e o
          servidor lê a página dele (nada de credencial fica no aparelho). */}
      {portalAberto && motorista && (
        <PortalMotorista
          inicial={portalInicial}
          onFechar={() => {
            setPortalAberto(false);
            setPortalInicial(null);
          }}
        />
      )}

      {painelNotif && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-abismo/80 p-3 backdrop-blur-md sm:items-center">
          <div className="vidro largura-aparelho rounded-[30px] p-6">
            <PainelNotificacoes
              modo={painelNotif}
              ativas={ativas}
              assinada={assinada}
              ativando={ativando}
              resultado={teste}
              onAtivar={ativarNotificacoes}
              onAlternarAlertas={() => setAtivas((v) => !v)}
              onContinuar={continuarSemNotificacoes}
              onFechar={() => {
                // Fechou o pedido de notificação com um ponto na mão:
                // o ponto entra no monitoramento mesmo assim.
                if (painelNotif === "pedir" && pendente) void continuarSemNotificacoes();
                else setPainelNotif(null);
              }}
            />
          </div>
        </div>
      )}

      {/* Semanas anteriores → a lista de viagens da semana no formato do relatório
          do portal. Arraste para o lado (ou use as setas) para trocar de semana. */}
      {semanaAberta !== null && semanasAnteriores[semanaAberta] && (
        <div
          className="fixed inset-0 z-[65] flex items-end justify-center bg-abismo/85 backdrop-blur-md sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Viagens de ${rotuloDaSemana(semanasAnteriores[semanaAberta].semana)}`}
          onClick={(e) => e.target === e.currentTarget && setSemanaAberta(null)}
        >
          <div className="largura-aparelho flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[30px] border border-[#183341] bg-[#0A1F2D] shadow-[0_-20px_80px_-20px_rgba(0,184,188,0.35)] sm:rounded-[30px]">
            <div className="flex items-center justify-between gap-3 border-b border-[#183341] px-4 py-3">
              <div className="min-w-0">
                <h2 className="font-display text-[15px] font-extrabold tracking-[0.03em] text-white uppercase">Viagens do ponto</h2>
                <p className="tabular truncate text-[13px] text-gelo/70">{rotuloDaSemana(semanasAnteriores[semanaAberta].semana)}</p>
              </div>
              <button type="button" aria-label="Fechar viagens" onClick={() => setSemanaAberta(null)} className="shrink-0 p-2">
                <X size={20} />
              </button>
            </div>
            <div
              className="min-h-0 flex-1 overflow-y-auto px-4 py-3"
              onTouchStart={(e) => { arrasteSemana.current = e.touches[0].clientX; }}
              onTouchEnd={(e) => {
                if (arrasteSemana.current !== null) {
                  const d = e.changedTouches[0].clientX - arrasteSemana.current;
                  if (Math.abs(d) > 55) moverSemana(d < 0 ? 1 : -1);
                }
                arrasteSemana.current = null;
              }}
            >
              {carregandoViagens && <p className="py-8 text-center text-sm text-gelo/70">Carregando as viagens…</p>}
              {!carregandoViagens && erroViagens && (
                <p role="alert" className="py-8 text-center text-sm text-red-300">
                  {erroViagens}{" "}
                  <button type="button" onClick={() => void abrirSemana(semanaAberta)} className="font-bold underline">Tentar de novo</button>
                </p>
              )}
              {!carregandoViagens && !erroViagens && viagensDaSemana && (
                <>
                  {viagensDaSemana.pontos.every((p) => !p.viagens?.length) && (
                    <p className="py-8 text-center text-sm text-gelo/70">Nenhuma viagem registrada nesta semana.</p>
                  )}
                  <ul className="space-y-2">
                    {viagensDaSemana.pontos.filter((p) => p.viagens?.length).map((p) => (
                      <li key={p.codigo} className="rounded-[18px] border border-[#183341]/70 bg-[#071A28]/70 px-3.5 py-3">
                        <div className="flex items-baseline gap-2">
                          <span className="tabular font-display text-[18px] leading-tight font-extrabold text-ciano">{p.codigo}</span>
                          <span className="text-[13.5px] font-semibold text-gelo/85">{textoDeViagens((p.viagens ?? []).length).toLowerCase()}</span>
                        </div>
                        {p.conta && (
                          <span className="tabular mt-0.5 block text-[13px] text-gelo/80">
                            <span className="inline-block">
                              Bruto <span className="font-bold text-white">{ganhosOcultos ? "*****" : brl(p.conta.bruto)}</span> ·&nbsp;
                            </span>
                            {p.conta.comissao === null || p.porcentagem === null ? (
                              <span className="inline-block font-bold text-ambar">falta a % deste ponto</span>
                            ) : (
                              <span className="inline-block">
                                Comissão <span className="font-bold text-ouro">{ganhosOcultos ? "*****" : brl(p.conta.comissao)}</span>
                              </span>
                            )}
                          </span>
                        )}
                        <ViagensDoPonto p={p} ocultar={ganhosOcultos} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-[#183341] px-4 py-3">
              <button
                type="button"
                disabled={semanaAberta <= 0}
                onClick={() => moverSemana(-1)}
                aria-label="Semana mais recente"
                className="flex items-center gap-1 rounded-full border border-[#183341] px-3 py-1.5 text-[13px] font-bold text-gelo disabled:opacity-40"
              >
                <ChevronLeft size={16} /> Recente
              </button>
              <span className="tabular text-center text-[11.5px] leading-tight text-gelo/60">
                Arraste para o lado<br />{semanaAberta + 1} de {semanasAnteriores.length}
              </span>
              <button
                type="button"
                disabled={semanaAberta >= semanasAnteriores.length - 1}
                onClick={() => moverSemana(1)}
                aria-label="Semana mais antiga"
                className="flex items-center gap-1 rounded-full border border-[#183341] px-3 py-1.5 text-[13px] font-bold text-gelo disabled:opacity-40"
              >
                Antiga <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {aviso && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-[104px] z-[70] flex justify-center px-4"
        >
          <div
            className={`pill flex items-center gap-2.5 px-4 py-3 text-[14px] font-medium ${
              aviso.erro ? "border-red-400/50 text-red-200" : "text-gelo"
            }`}
          >
            {aviso.erro ? (
              <X size={15} className="text-red-300" />
            ) : (
              <CheckCircle2 size={15} className="text-verde" />
            )}
            {aviso.texto}
          </div>
        </div>
      )}
    </div>
  );
}
