"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { motion } from "framer-motion";
import NextImage from "next/image";
import {
  ArrowLeft,
  AudioLines,
  BadgeCheck,
  Bell,
  BellOff,
  Bot,
  Camera,
  Check,
  ChevronRight,
  EllipsisVertical,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Info,
  LoaderCircle,
  MapPin,
  Mic,
  Pause,
  Paperclip,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Smile,
  Sticker,
  Trash2,
  Users,
  Waves,
  X,
} from "lucide-react";
import { EMOJIS, FIGURINHAS, figurinhaDe, soEmojis, textoDaFigurinha } from "@/lib/figurinhas";
import { REACOES_RAPIDAS, type ReacaoChat } from "@/lib/reacoes";
import {
  aplicarVelocidade,
  assinarVelocidade,
  ciclarVelocidade,
  rotuloVelocidade,
  velocidadeAtual,
  velocidadeNoServidor,
} from "@/lib/audio-velocidade";
import AssistenteIA from "@/components/chat/AssistenteIA";

export type MensagemChat = {
  id: number;
  motoristaId: number;
  nome: string;
  texto: string;
  criadoEm: string;
  tipo?: "texto" | "audio" | "imagem" | "arquivo" | string;
  mediaNome?: string | null;
  mediaTipo?: string | null;
  mediaUrl?: string | null;
  duracaoSegundos?: number | null;
  /** Versão da foto de perfil de quem enviou (null = sem foto). */
  fotoVersao?: string | null;
  /** Curtidas com emoji (vêm junto na lista e atualizam no polling). */
  reacoes?: ReacaoChat[];
};

/** Catálogo central de figurinhas com imagem (/api/figurinhas). */
type CategoriaFigurinhaPainel = { chave: string; nome: string; ordem: number };
type FigurinhaPainel = {
  id: number;
  nome: string;
  categoria: string;
  ordem: number;
  imagemUrl: string;
  animada: boolean;
};

/** Ícone da categoria no seletor; categorias novas ganham o ícone padrão. */
const ICONE_CATEGORIA: Record<string, string> = {
  recados: "📝",
  caminhoes: "🚛",
  motoristas: "👷",
  porto: "⚓",
  copalinks: "⭐",
};
const iconeCategoria = (chave: string) => ICONE_CATEGORIA[chave] ?? "🖼️";

export const CHAVE_CHAT_LIDO = "copalinks-chat-lido";
const TAMANHO_MAX = 500;
const TAMANHO_MAX_MIDIA = 4 * 1024 * 1024;
const FUSO = "America/Sao_Paulo";

// Nomes e avatares do chat: só cores da paleta Dark Navy (regra 9).
const CORES_NOME = [
  "text-[#00B8BC]",
  "text-[#FFB82E]",
  "text-[#00C853]",
  "text-[#129DFF]",
  "text-[#8FA8AC]",
  "text-[#EAF4F7]",
  "text-[#00B8BC]",
];
const FUNDOS_AVATAR = ["#00B8BC", "#129DFF", "#00C853", "#FFB82E", "#002F3B", "#003D35", "#183341"];
const ALTURAS_ONDA = [5, 9, 14, 8, 18, 11, 6, 15, 22, 10, 17, 7, 13, 20, 9, 16, 6, 12, 19, 8, 14, 22, 10, 17, 7, 13, 19, 9, 15, 6, 12, 18];

const diaDe = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: FUSO });
const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: FUSO });

function rotuloDia(dia: string) {
  const hoje = diaDe(new Date().toISOString());
  const ontem = diaDe(new Date(Date.now() - 86400000).toISOString());
  if (dia === hoje) return "Hoje";
  if (dia === ontem) return "Ontem";
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d, 12)).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    timeZone: "UTC",
  });
}

function formatarDuracao(segundos: number) {
  if (!Number.isFinite(segundos) || segundos <= 0) return "0:00";
  const inteiro = Math.floor(segundos);
  return `${Math.floor(inteiro / 60)}:${String(inteiro % 60).padStart(2, "0")}`;
}

function AvatarCopa({ tamanho = 42, classe = "", robo = false }: { tamanho?: number; classe?: string; robo?: boolean }) {
  return (
    <span
      role="img"
      aria-label={robo ? "Robô oficial do CopaLinks" : "CopaLinks"}
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border border-[#183341]/45 bg-[#071A28] shadow-[0_0_16px_-8px_rgba(0, 184, 188, .9)] ${classe}`}
      style={{ width: tamanho, height: tamanho }}
    >
      {robo ? (
        <span className="grid h-full w-full place-items-center bg-[#002F3B] text-[#8FA8AC]">
          <Bot size={Math.round(tamanho * 0.53)} strokeWidth={1.9} />
        </span>
      ) : (
        <NextImage src="/icons/copalinks-192.png" alt="" fill sizes={`${tamanho}px`} unoptimized className="rounded-full object-cover" />
      )}
    </span>
  );
}

function AvatarMotorista({ nome, id, tamanho = 34, fotoVersao = null }: { nome: string; id: number; tamanho?: number; fotoVersao?: string | null }) {
  const iniciais = nome
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() ?? "")
    .join("") || "M";
  const fundo = FUNDOS_AVATAR[Math.abs(id) % FUNDOS_AVATAR.length];
  // Foto de perfil de quem enviou; se falhar (ou a pessoa apagar), volta às iniciais.
  const [falhouEm, setFalhouEm] = useState<string | null>(null);
  const foto = fotoVersao && falhouEm !== fotoVersao
    ? `/api/social/media/${id}?perfil=1&v=${encodeURIComponent(fotoVersao)}`
    : null;
  return (
    <span
      aria-label={`Avatar de ${nome}`}
      className="grid shrink-0 place-items-center overflow-hidden rounded-full border border-white/15 font-display font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.16)]"
      style={{ width: tamanho, height: tamanho, background: fundo, fontSize: Math.max(11, tamanho * 0.34) }}
    >
      {foto ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={foto}
            alt={`Foto de ${nome}`}
            loading="lazy"
            onError={() => setFalhouEm(fotoVersao)}
            className="h-full w-full object-cover"
          />
        </>
      ) : (
        iniciais
      )}
    </span>
  );
}

type TipoPainel = null | "emojis" | "figurinhas" | "anexos";
type AudioGravacao = {
  gravador: MediaRecorder;
  fluxo: MediaStream;
  partes: BlobPart[];
  iniciouEm: number;
};

export default function ChatMotoristas({
  aberto,
  onFechar,
  motorista,
  onLido,
}: {
  aberto: boolean;
  onFechar: () => void;
  motorista: { id: number; nome: string } | null;
  /** Avisa o app até qual mensagem o motorista já viu (zera a bolinha). */
  onLido: (ultimoId: number) => void;
}) {
  const [msgs, setMsgs] = useState<MensagemChat[]>([]);
  const [reacoes, setReacoes] = useState<Record<number, ReacaoChat[]>>({});
  const [seletorReacao, setSeletorReacao] = useState<number | null>(null);
  const [detalheReacao, setDetalheReacao] = useState<number | null>(null);
  const [carregado, setCarregado] = useState(false);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviandoMidia, setEnviandoMidia] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [iaAberta, setIaAberta] = useState(false);
  const [silenciado, setSilenciado] = useState(false);
  const [trocandoSilencio, setTrocandoSilencio] = useState(false);
  const [participantes, setParticipantes] = useState<number | null>(null);
  const [painel, setPainel] = useState<TipoPainel>(null);
  const [figurinhasPainel, setFigurinhasPainel] = useState<{ categorias: CategoriaFigurinhaPainel[]; figurinhas: FigurinhaPainel[] } | null>(null);
  const [categoriaFigurinha, setCategoriaFigurinha] = useState("caminhoes");
  const [enviandoFigurinha, setEnviandoFigurinha] = useState<number | null>(null);
  const [menuAberto, setMenuAberto] = useState(false);
  const [infoAberta, setInfoAberta] = useState(false);
  const [mensagensNovas, setMensagensNovas] = useState(0);
  const [gravando, setGravando] = useState(false);
  const [solicitandoMicrofone, setSolicitandoMicrofone] = useState(false);
  const [tempoGravacao, setTempoGravacao] = useState(0);
  const [alturaVisual, setAlturaVisual] = useState<{ altura: number; topo: number } | null>(null);

  const campo = useRef<HTMLTextAreaElement>(null);
  const ultimoId = useRef(0);
  const idsConhecidos = useRef(new Set<number>());
  const reagindo = useRef(new Set<number>());
  const colado = useRef(true);
  const lista = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const gravacao = useRef<AudioGravacao | null>(null);
  const cancelarGravacao = useRef(false);
  const fotoInput = useRef<HTMLInputElement>(null);
  const galeriaInput = useRef<HTMLInputElement>(null);
  const arquivoInput = useRef<HTMLInputElement>(null);
  const audioInput = useRef<HTMLInputElement>(null);
  const motoristaId = motorista?.id;

  // Guarda as curtidas que vêm junto das mensagens (lista inicial e polling).
  const guardarReacoes = useCallback((lista: MensagemChat[]) => {
    setReacoes((atual) => {
      let mudou = false;
      const proximo = { ...atual };
      for (const mensagem of lista) {
        if (!mensagem.reacoes) continue;
        proximo[mensagem.id] = mensagem.reacoes;
        mudou = true;
      }
      return mudou ? proximo : atual;
    });
  }, []);

  const juntar = useCallback((novas: MensagemChat[]) => {
    const unicas = novas.filter((mensagem) => {
      if (idsConhecidos.current.has(mensagem.id)) return false;
      idsConhecidos.current.add(mensagem.id);
      return true;
    });
    if (!unicas.length) return;
    ultimoId.current = Math.max(ultimoId.current, ...unicas.map((mensagem) => mensagem.id));
    if (!colado.current) setMensagensNovas((quantidade) => quantidade + unicas.length);
    setMsgs((atual) => [...atual, ...unicas].sort((a, b) => a.id - b.id).slice(-200));
    guardarReacoes(unicas);
  }, [guardarReacoes]);

  // A viewport visual encolhe ao abrir o teclado no iOS/Android. Usá-la como
  // altura do diálogo mantém o compositor acima do teclado, sem rolar a página.
  useEffect(() => {
    if (!aberto) return;
    const atualizar = () => {
      const visual = window.visualViewport;
      setAlturaVisual({ altura: visual?.height ?? window.innerHeight, topo: visual?.offsetTop ?? 0 });
    };
    atualizar();
    window.visualViewport?.addEventListener("resize", atualizar);
    window.visualViewport?.addEventListener("scroll", atualizar);
    window.addEventListener("resize", atualizar);
    return () => {
      window.visualViewport?.removeEventListener("resize", atualizar);
      window.visualViewport?.removeEventListener("scroll", atualizar);
      window.removeEventListener("resize", atualizar);
    };
  }, [aberto]);

  // Bloqueia a rolagem da tela anterior enquanto a conversa estiver aberta.
  useEffect(() => {
    if (!aberto) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = anterior; };
  }, [aberto]);

  // Carrega as últimas mensagens e consulta novidades a cada 4 s. O corpo da
  // mídia nunca é puxado junto com o polling: só vem quando alguém dá play.
  useEffect(() => {
    if (!aberto || iaAberta) return;
    let vivo = true;
    colado.current = true;
    setMensagensNovas(0);
    setCarregado(false);
    const controller = new AbortController();

    void (async () => {
      try {
        const resposta = await fetch("/api/chat", { cache: "no-store", signal: controller.signal });
        if (!resposta.ok) throw new Error("Falha ao carregar o chat.");
        const dados = await resposta.json();
        if (!vivo) return;
        const iniciais = (dados.mensagens ?? []) as MensagemChat[];
        idsConhecidos.current = new Set(iniciais.map((mensagem) => mensagem.id));
        ultimoId.current = iniciais.at(-1)?.id ?? 0;
        setMsgs(iniciais);
        guardarReacoes(iniciais);
        setErro("");
      } catch {
        if (vivo) setErro("Sem conexão com o chat. Vou tentar novamente em instantes.");
      } finally {
        if (vivo) setCarregado(true);
      }
    })();

    const intervalo = setInterval(async () => {
      try {
        const resposta = await fetch(`/api/chat?depois=${ultimoId.current || 0}`, { cache: "no-store" });
        if (!resposta.ok) throw new Error("Falha ao atualizar o chat.");
        const dados = await resposta.json();
        if (!vivo) return;
        juntar((dados.mensagens ?? []) as MensagemChat[]);
        setErro("");
      } catch {
        // Uma indisponibilidade momentânea não interrompe as próximas consultas.
      }
      // Curtidas novas nas mensagens que já estão na tela (silenciosas, sem push).
      try {
        const visiveis = [...idsConhecidos.current].slice(-80);
        if (!visiveis.length) return;
        const resposta = await fetch(`/api/chat/reacoes?ids=${visiveis.join(",")}`, { cache: "no-store" });
        if (!resposta.ok) return;
        const dados = await resposta.json();
        if (!vivo || !dados.reacoes) return;
        const vindas = dados.reacoes as Record<number, ReacaoChat[]>;
        // Quem está com curtida voando para o servidor não é sobrescrito aqui:
        // a confirmação do POST atualiza logo em seguida.
        for (const id of reagindo.current) delete vindas[id];
        setReacoes((atual) => ({ ...atual, ...vindas }));
      } catch {
        // Reação é detalhe: nunca quebra o polling das mensagens.
      }
    }, 4000);

    return () => {
      vivo = false;
      controller.abort();
      clearInterval(intervalo);
    };
  }, [aberto, iaAberta, juntar, guardarReacoes]);

  // Estado do "silenciar chat" deste motorista, sincronizado entre aparelhos.
  useEffect(() => {
    if (!aberto || !motoristaId) return;
    let vivo = true;
    fetch("/api/chat/silencio", { cache: "no-store" })
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .then((dados) => { if (vivo && dados) setSilenciado(Boolean(dados.silenciado)); })
      .catch(() => {});
    return () => { vivo = false; };
  }, [aberto, motoristaId]);

  // Biblioteca de figurinhas: recarrega toda vez que a aba abre — figurinhas
  // publicadas no painel admin aparecem sozinhas para todos os motoristas.
  useEffect(() => {
    if (!aberto || painel !== "figurinhas") return;
    let vivo = true;
    fetch("/api/figurinhas", { cache: "no-store" })
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .then((dados) => {
        if (!vivo || !dados) return;
        setFigurinhasPainel({
          categorias: (dados.categorias ?? []) as CategoriaFigurinhaPainel[],
          figurinhas: (dados.figurinhas ?? []) as FigurinhaPainel[],
        });
      })
      .catch(() => { /* indisponibilidade momentânea: mantém a lista anterior */ });
    return () => { vivo = false; };
  }, [aberto, painel]);

  // Marca como lido e rola somente a lista das mensagens.
  useEffect(() => {
    if (!aberto || iaAberta) return;
    const ultimo = msgs.at(-1)?.id;
    if (ultimo) onLido(ultimo);
  }, [msgs, aberto, iaAberta, onLido]);

  useLayoutEffect(() => {
    if (!aberto || iaAberta || !colado.current) return;
    const conteudo = lista.current;
    if (conteudo) conteudo.scrollTop = conteudo.scrollHeight;
  }, [msgs, aberto, iaAberta]);

  useEffect(() => {
    if (!aberto || !motoristaId) return;
    let vivo = true;
    const carregarContagem = async () => {
      try {
        const resposta = await fetch("/api/motoristas", { cache: "no-store" });
        const dados = resposta.ok ? await resposta.json() : null;
        if (vivo && dados) setParticipantes(Number(dados.total) || 0);
      } catch { /* a contagem é apenas indicativa */ }
    };
    void carregarContagem();
    const timer = setInterval(() => void carregarContagem(), 60_000);
    return () => { vivo = false; clearInterval(timer); };
  }, [aberto, motoristaId]);

  // Fecha menus com Esc/clique fora. O foco volta ao compositor após fechar.
  useEffect(() => {
    if (!menuAberto) return;
    const fora = (evento: PointerEvent) => {
      if (evento.target instanceof Node && !menuRef.current?.contains(evento.target)) setMenuAberto(false);
    };
    const esc = (evento: KeyboardEvent) => { if (evento.key === "Escape") setMenuAberto(false); };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [menuAberto]);

  // Fecha o seletor de reação e a lista de "quem curtiu" com Esc/clique fora.
  useEffect(() => {
    if (seletorReacao === null && detalheReacao === null) return;
    const fora = (evento: PointerEvent) => {
      if (!(evento.target instanceof Node)) return;
      const alvo = evento.target as HTMLElement;
      // Clique dentro da área da reação (bolha, pílula, seletor, lista): mantém aberto.
      if (alvo.closest?.("[data-reacao-area]") || alvo.closest?.("[data-botao-reacao]")) return;
      setSeletorReacao(null);
      setDetalheReacao(null);
    };
    const esc = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") { setSeletorReacao(null); setDetalheReacao(null); }
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [seletorReacao, detalheReacao]);

  useEffect(() => {
    if (!gravando) return;
    const timer = setInterval(() => {
      const atual = gravacao.current;
      if (atual) setTempoGravacao(Math.floor((Date.now() - atual.iniciouEm) / 1000));
    }, 250);
    return () => clearInterval(timer);
  }, [gravando]);

  useEffect(() => {
    if (aberto) return;
    cancelarGravacao.current = true;
    const atual = gravacao.current;
    if (atual) {
      atual.fluxo.getTracks().forEach((trilha) => trilha.stop());
      if (atual.gravador.state !== "inactive") atual.gravador.stop();
      gravacao.current = null;
    }
    setGravando(false);
    setTempoGravacao(0);
  }, [aberto]);

  async function alternarSilencio() {
    if (!motorista || trocandoSilencio) return;
    const novo = !silenciado;
    setTrocandoSilencio(true);
    try {
      const resposta = await fetch("/api/chat/silencio", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ silenciado: novo }),
      });
      if (!resposta.ok) throw new Error();
      setSilenciado(novo);
      setAviso(novo
        ? "Notificações do chat silenciadas. Os avisos do seu ponto continuam chegando."
        : "Notificações do chat ativadas novamente.");
      setTimeout(() => setAviso(""), 4000);
    } catch {
      setAviso("Não foi possível mudar as notificações agora. Tente novamente.");
      setTimeout(() => setAviso(""), 4000);
    } finally {
      setTrocandoSilencio(false);
    }
  }

  function inserirEmoji(emoji: string) {
    const el = campo.current;
    const inicio = el?.selectionStart ?? texto.length;
    const fim = el?.selectionEnd ?? texto.length;
    const novo = (texto.slice(0, inicio) + emoji + texto.slice(fim)).slice(0, TAMANHO_MAX);
    setTexto(novo);
    requestAnimationFrame(() => {
      if (!el) return;
      const posicao = Math.min(inicio + emoji.length, novo.length);
      el.focus();
      el.setSelectionRange(posicao, posicao);
    });
  }

  async function enviar(conteudo?: string) {
    const mensagem = (conteudo ?? texto).trim();
    if (!mensagem || enviando || !motorista) return;
    setEnviando(true);
    setErro("");
    try {
      const resposta = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ motoristaId: motorista.id, texto: mensagem }),
      });
      const dados = await resposta.json();
      if (!resposta.ok) {
        setErro(dados.erro ?? "Não foi possível enviar o recado.");
        return;
      }
      if (conteudo === undefined) setTexto("");
      setPainel(null);
      colado.current = true;
      setMensagensNovas(0);
      juntar([dados.mensagem as MensagemChat]);
      } catch {
        setErro("Sem conexão. A mensagem não foi enviada.");
      } finally {
        setEnviando(false);
      }
  }

  /** Envia uma figurinha do catálogo com um toque (imagem copiada no servidor). */
  async function enviarFigurinha(figurinhaId: number) {
    if (!motorista || enviando || enviandoFigurinha !== null) return;
    setEnviandoFigurinha(figurinhaId);
    setErro("");
    try {
      const resposta = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ motoristaId: motorista.id, figurinhaId }),
      });
      const dados = await resposta.json();
      if (!resposta.ok) {
        setErro(dados.erro ?? "Não foi possível enviar a figurinha.");
        return;
      }
      setPainel(null);
      colado.current = true;
      setMensagensNovas(0);
      juntar([dados.mensagem as MensagemChat]);
    } catch {
      setErro("Sem conexão. A figurinha não foi enviada.");
    } finally {
      setEnviandoFigurinha(null);
    }
  }

  async function enviarMidia(arquivo: Blob, tipo: "audio" | "imagem" | "arquivo", duracao?: number, nome?: string) {
    if (!motorista || enviandoMidia) return;
    if (!arquivo.size || arquivo.size > TAMANHO_MAX_MIDIA) {
      setErro("O anexo precisa ter até 4 MB.");
      return;
    }
    setEnviandoMidia(true);
    setErro("");
    try {
      const form = new FormData();
      form.set("motoristaId", String(motorista.id));
      form.set("tipo", tipo);
      if (duracao) form.set("duracaoSegundos", String(duracao));
      form.set("arquivo", arquivo, nome || (tipo === "audio" ? "recado-de-voz.webm" : "anexo"));
      const resposta = await fetch("/api/chat", { method: "POST", body: form });
      const dados = await resposta.json();
      if (!resposta.ok) {
        setErro(dados.erro ?? "Não foi possível enviar o anexo.");
        return;
      }
      setPainel(null);
      colado.current = true;
      setMensagensNovas(0);
      juntar([dados.mensagem as MensagemChat]);
      setAviso(tipo === "audio" ? "Áudio enviado para os motoristas." : "Anexo enviado para os motoristas.");
      setTimeout(() => setAviso(""), 2800);
    } catch {
      setErro("Sem conexão. O anexo não foi enviado.");
    } finally {
      setEnviandoMidia(false);
    }
  }

  async function duracaoDeAudio(arquivo: File) {
    const url = URL.createObjectURL(arquivo);
    try {
      const duracao = await new Promise<number>((resolve) => {
        const elemento = new Audio();
        const limpar = () => {
          elemento.onloadedmetadata = null;
          elemento.onerror = null;
          URL.revokeObjectURL(url);
        };
        const limite = setTimeout(() => { limpar(); resolve(0); }, 2500);
        elemento.onloadedmetadata = () => {
          clearTimeout(limite);
          const valor = Number.isFinite(elemento.duration) ? Math.round(elemento.duration) : 0;
          limpar();
          resolve(valor);
        };
        elemento.onerror = () => { clearTimeout(limite); limpar(); resolve(0); };
        elemento.src = url;
      });
      return duracao;
    } catch {
      URL.revokeObjectURL(url);
      return 0;
    }
  }

  async function escolherAnexo(arquivo: File, tipo: "audio" | "imagem" | "arquivo") {
    if (tipo === "audio") {
      const duracao = await duracaoDeAudio(arquivo);
      await enviarMidia(arquivo, tipo, duracao, arquivo.name);
      return;
    }
    await enviarMidia(arquivo, tipo, undefined, arquivo.name);
  }

  function mudouArquivo(evento: ChangeEvent<HTMLInputElement>, tipo: "audio" | "imagem" | "arquivo") {
    const input = evento.currentTarget;
    const arquivo = input.files?.[0];
    input.value = "";
    if (arquivo) void escolherAnexo(arquivo, tipo);
  }

  function iniciarGravacao() {
    if (!motorista || gravando || solicitandoMicrofone) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErro("Este navegador não oferece gravação de áudio. Escolha um arquivo de áudio no botão +.");
      return;
    }
    setSolicitandoMicrofone(true);
    setErro("");
    void navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then((fluxo) => {
        if (!aberto) {
          fluxo.getTracks().forEach((trilha) => trilha.stop());
          return;
        }
        const formatos = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"];
        const mime = formatos.find((formato) => MediaRecorder.isTypeSupported(formato));
        let gravador: MediaRecorder;
        try {
          gravador = mime ? new MediaRecorder(fluxo, { mimeType: mime }) : new MediaRecorder(fluxo);
        } catch (erro) {
          fluxo.getTracks().forEach((trilha) => trilha.stop());
          throw erro;
        }
        const partes: BlobPart[] = [];
        const iniciouEm = Date.now();
        gravacao.current = { gravador, fluxo, partes, iniciouEm };
        cancelarGravacao.current = false;
        gravador.ondataavailable = (evento) => { if (evento.data.size) partes.push(evento.data); };
        gravador.onerror = () => {
          fluxo.getTracks().forEach((trilha) => trilha.stop());
          gravacao.current = null;
          setGravando(false);
          setErro("A gravação foi interrompida. Tente novamente.");
        };
        gravador.onstop = () => {
          fluxo.getTracks().forEach((trilha) => trilha.stop());
          gravacao.current = null;
          if (cancelarGravacao.current) {
            cancelarGravacao.current = false;
            setTempoGravacao(0);
            return;
          }
          const blob = new Blob(partes, { type: gravador.mimeType || "audio/webm" });
          const duracao = Math.max(1, Math.round((Date.now() - iniciouEm) / 1000));
          if (!blob.size) {
            setErro("Não foi possível capturar o áudio. Grave novamente.");
            return;
          }
          void enviarMidia(blob, "audio", duracao, `recado-${Date.now()}.${(gravador.mimeType || "audio/webm").includes("mp4") ? "m4a" : "webm"}`);
        };
        try {
          gravador.start(250);
        } catch (erro) {
          fluxo.getTracks().forEach((trilha) => trilha.stop());
          gravacao.current = null;
          throw erro;
        }
        setTempoGravacao(0);
        setGravando(true);
        setPainel(null);
      })
      .catch(() => setErro("Não foi possível acessar o microfone. Verifique a permissão do navegador."))
      .finally(() => setSolicitandoMicrofone(false));
  }

  function encerrarGravacao(enviarAudio: boolean) {
    const atual = gravacao.current;
    if (!atual) return;
    cancelarGravacao.current = !enviarAudio;
    setGravando(false);
    if (!enviarAudio) {
      atual.fluxo.getTracks().forEach((trilha) => trilha.stop());
      setTempoGravacao(0);
      setAviso("Gravação cancelada.");
      setTimeout(() => setAviso(""), 1800);
    }
    if (atual.gravador.state !== "inactive") atual.gravador.stop();
  }

  function compartilharLocalizacao() {
    setPainel(null);
    if (!navigator.geolocation) {
      setErro("Seu navegador não permite compartilhar localização.");
      return;
    }
    setErro("");
    navigator.geolocation.getCurrentPosition(
      (posicao) => {
        const latitude = posicao.coords.latitude.toFixed(5);
        const longitude = posicao.coords.longitude.toFixed(5);
        void enviar(`📍 Localização compartilhada:\nhttps://www.google.com/maps?q=${latitude},${longitude}`);
      },
      () => setErro("Não foi possível obter a localização. Confira a permissão do navegador."),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60_000 },
    );
  }

  async function apagar(mensagem: MensagemChat) {
    if (!motorista || !confirm("Apagar esta mensagem para todos?")) return;
    try {
      const resposta = await fetch(`/api/chat/${mensagem.id}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ motoristaId: motorista.id }),
      });
      if (!resposta.ok) throw new Error();
      idsConhecidos.current.delete(mensagem.id);
      setMsgs((anteriores) => anteriores.filter((item) => item.id !== mensagem.id));
      setReacoes((anteriores) => {
        const proximo = { ...anteriores };
        delete proximo[mensagem.id];
        return proximo;
      });
    } catch {
      setErro("Não foi possível apagar a mensagem.");
    }
  }

  /**
   * Curte com emoji (ou descurte, se repetir). Otimista: a pílula atualiza na
   * hora e o servidor confirma em seguida — sem push e sem mensagem nova.
   */
  async function reagir(mensagem: MensagemChat, emoji: string | null) {
    if (!motorista || reagindo.current.has(mensagem.id)) return;
    const lista = reacoes[mensagem.id] ?? [];
    const minhaAtual = lista.find((r) => r.motoristaId === motorista.id)?.emoji ?? null;
    const vaiFicar = emoji && emoji !== minhaAtual ? emoji : null;
    reagindo.current.add(mensagem.id);
    setSeletorReacao(null);
    setDetalheReacao(null);
    setReacoes((atual) => {
      const semMim = (atual[mensagem.id] ?? []).filter((r) => r.motoristaId !== motorista.id);
      return {
        ...atual,
        [mensagem.id]: vaiFicar ? [...semMim, { emoji: vaiFicar, motoristaId: motorista.id, nome: motorista.nome }] : semMim,
      };
    });
    try {
      const resposta = await fetch("/api/chat/reacoes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mensagemId: mensagem.id, motoristaId: motorista.id, emoji: vaiFicar ?? "" }),
      });
      const dados = await resposta.json().catch(() => ({}));
      if (!resposta.ok) throw new Error(dados.erro || "Falha ao curtir.");
      setReacoes((atual) => ({ ...atual, [mensagem.id]: (dados.reacoes ?? []) as ReacaoChat[] }));
    } catch {
      // Volta ao que estava: a curtida não foi gravada.
      setReacoes((atual) => ({ ...atual, [mensagem.id]: lista }));
      setAviso("Não foi possível curtir agora. Tente novamente.");
      setTimeout(() => setAviso(""), 2500);
    } finally {
      reagindo.current.delete(mensagem.id);
    }
  }

  async function atualizarAgora() {
    setMenuAberto(false);
    setErro("");
    try {
      const url = ultimoId.current ? `/api/chat?depois=${ultimoId.current}` : "/api/chat";
      const resposta = await fetch(url, { cache: "no-store" });
      if (!resposta.ok) throw new Error();
      const dados = await resposta.json();
      if (ultimoId.current) juntar((dados.mensagens ?? []) as MensagemChat[]);
      else {
        const mensagens = (dados.mensagens ?? []) as MensagemChat[];
        idsConhecidos.current = new Set(mensagens.map((mensagem) => mensagem.id));
        ultimoId.current = mensagens.at(-1)?.id ?? 0;
        setMsgs(mensagens);
        guardarReacoes(mensagens);
      }
      setAviso("Conversa atualizada.");
      setTimeout(() => setAviso(""), 1800);
    } catch {
      setErro("Não foi possível atualizar a conversa.");
    }
  }

  function abrirSeletor(mensagem: MensagemChat) {
    setDetalheReacao(null);
    setSeletorReacao((atual) => (atual === mensagem.id ? null : mensagem.id));
  }

  function alternarDetalheReacao(mensagem: MensagemChat) {
    setSeletorReacao(null);
    setDetalheReacao((atual) => (atual === mensagem.id ? null : mensagem.id));
  }

  function irParaUltimaMensagem() {
    const conteudo = lista.current;
    if (!conteudo) return;
    colado.current = true;
    setMensagensNovas(0);
    conteudo.scrollTo({ top: conteudo.scrollHeight, behavior: "smooth" });
  }

  function ajustarAlturaCampo() {
    const el = campo.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(112, Math.max(52, el.scrollHeight))}px`;
  }

  useEffect(() => { ajustarAlturaCampo(); }, [texto]);

  // Seletor de figurinhas: "Recados" (as figurinhas de texto/emoji de sempre) +
  // categorias do catálogo central. Pacotes publicados no admin entram sozinhos.
  const categoriasSeletor = [
    { chave: "recados", nome: "Recados" },
    ...(figurinhasPainel?.categorias ?? []),
  ];
  const categoriaAtual = categoriasSeletor.some((c) => c.chave === categoriaFigurinha)
    ? categoriaFigurinha
    : categoriasSeletor[0]?.chave ?? "recados";
  const figurinhasVisiveis = (figurinhasPainel?.figurinhas ?? []).filter((f) => f.categoria === categoriaAtual);

  if (!aberto) return null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Chat dos motoristas"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="fundo-app fixed inset-x-0 z-[65] flex flex-col overflow-hidden text-gelo"
      style={{
        top: alturaVisual ? `${alturaVisual.topo}px` : 0,
        height: alturaVisual ? `${alturaVisual.altura}px` : "100dvh",
      }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(115%_48%_at_50%_0%,rgba(0, 184, 188, .27),transparent_68%)]" />

      <header className="largura-aparelho relative z-20 w-full shrink-0 border-b border-[#183341]/60 px-3 pb-2.5 pt-[max(8px,env(safe-area-inset-top))] sm:px-5">
        <div className="flex min-h-[54px] items-center gap-2">
          <button
            type="button"
            onClick={onFechar}
            aria-label="Voltar para o CopaLinks"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-[#071A28]/75 text-white transition-colors hover:border-[#00B8BC]/50 hover:bg-[#071A28]"
          >
            <ArrowLeft size={21} strokeWidth={2.3} />
          </button>
          <AvatarCopa tamanho={42} />
          <div className="min-w-0 flex-1 pl-0.5 text-center">
            <h2 className="truncate font-display text-[16.5px] leading-tight font-extrabold text-white sm:text-[18px]">Chat dos motoristas</h2>
            <p className="mt-0.5 flex min-w-0 items-center justify-center gap-1 truncate text-[11px] leading-tight text-gelo/65 sm:text-[12px]">
              <span className="truncate">Recados sobre o trabalho</span>
              <span className="shrink-0 text-gelo/30">·</span>
              <Users size={11} className="shrink-0 text-[#00B8BC]" />
              <span className="shrink-0">{participantes === null ? "motoristas" : `${participantes} motorista${participantes === 1 ? "" : "s"}`}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => void alternarSilencio()}
            disabled={!motorista || trocandoSilencio}
            aria-pressed={silenciado}
            aria-label={silenciado ? "Ativar notificações do chat" : "Silenciar notificações do chat"}
            title={silenciado ? "Ativar notificações do chat" : "Silenciar notificações do chat"}
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border transition-colors disabled:opacity-45 ${silenciado ? "border-amber-300/20 bg-amber-400/10 text-amber-200" : "border-white/10 bg-[#071A28]/75 text-gelo/90 hover:border-[#00B8BC]/45 hover:text-ciano"}`}
          >
            {silenciado ? <BellOff size={18} /> : <Bell size={18} />}
          </button>
          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuAberto((aberto) => !aberto)}
              aria-expanded={menuAberto}
              aria-label="Mais opções do chat"
              className={`grid h-10 w-10 place-items-center rounded-full border transition-colors ${menuAberto ? "border-[#183341]/50 bg-[#071A28] text-ciano" : "border-white/10 bg-[#071A28]/75 text-gelo/90 hover:border-[#00B8BC]/45 hover:text-ciano"}`}
            >
              <EllipsisVertical size={20} />
            </button>
            {menuAberto && (
              <div role="menu" className="absolute right-0 top-[48px] z-30 w-[236px] overflow-hidden rounded-[20px] border border-[#183341]/50 bg-[#071A28]/[.98] p-1.5 shadow-[0_18px_50px_-18px_rgba(0,0,0,.85)] backdrop-blur-xl">
                <button type="button" role="menuitem" onClick={() => void atualizarAgora()} className="flex min-h-11 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[13px] font-semibold text-gelo/90 hover:bg-white/[.07]">
                  <RefreshCw size={16} className="text-[#00B8BC]" /> Atualizar conversa
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuAberto(false); void alternarSilencio(); }} disabled={!motorista} className="flex min-h-11 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[13px] font-semibold text-gelo/90 hover:bg-white/[.07] disabled:opacity-45">
                  {silenciado ? <Bell size={16} className="text-ciano" /> : <BellOff size={16} className="text-[#00B8BC]" />}
                  {silenciado ? "Ativar notificações" : "Silenciar notificações"}
                </button>
                <div className="my-1 h-px bg-white/[.08]" />
                <button type="button" role="menuitem" onClick={() => { setMenuAberto(false); setInfoAberta(true); }} className="flex min-h-11 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[13px] font-semibold text-gelo/90 hover:bg-white/[.07]">
                  <Info size={16} className="text-[#00B8BC]" /> Sobre este grupo
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Atalho permanente para o Assistente Mecânico CopaLinks. */}
      <div className="largura-aparelho relative z-10 w-full shrink-0 px-3 pt-2.5 pb-2 sm:px-5">
        <button
          type="button"
          onClick={() => setIaAberta(true)}
          aria-label="Abrir o Assistente Mecânico CopaLinks"
          className="group relative flex min-h-[78px] w-full items-center gap-3 overflow-hidden rounded-[22px] border border-[#183341]/40 bg-[#071A28] px-3.5 py-3 text-left shadow-[0_10px_32px_-22px_rgba(0, 184, 188, .85),inset_0_1px_0_rgba(255,255,255,.09)] transition duration-200 hover:border-[#00B8BC]/70 hover:shadow-[0_12px_34px_-18px_rgba(0, 184, 188, .75)] active:scale-[.99] sm:px-4"
        >
          <span aria-hidden className="pointer-events-none absolute -right-8 -top-16 h-36 w-36 rounded-full bg-[#00B8BC]/15 blur-2xl" />
          <span className="relative grid h-[48px] w-[48px] shrink-0 place-items-center rounded-[17px] border border-white/15 bg-[#00B8BC] text-[#000D16] shadow-[0_0_24px_-8px_rgba(0, 184, 188, .9)]">
            <Bot size={24} strokeWidth={2.1} />
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="block font-display text-[15.5px] leading-tight font-extrabold text-white">Assistente Mecânico</span>
            <span className="mt-1 block truncate text-[12px] leading-tight text-[#8FA8AC]/75 sm:text-[12.5px]">Identifique peças e investigue problemas do seu veículo.</span>
          </span>
          <ChevronRight size={21} className="relative shrink-0 text-[#8FA8AC] transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>

      <main className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={lista}
          role="log"
          aria-label="Mensagens do chat"
          aria-live="polite"
          aria-relevant="additions"
          onScroll={(evento) => {
            const elemento = evento.currentTarget;
            colado.current = elemento.scrollHeight - elemento.scrollTop - elemento.clientHeight < 72;
            if (colado.current) setMensagensNovas(0);
          }}
          className="barra-rolagem largura-aparelho relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 sm:px-5"
        >
          {/* Sem gap no empilhamento: a distância entre as bolhas é dada por
              cada recado (5 px na mesma conversa, 8 px de um para o outro),
              como numa conversa de aplicativo de mensagens. */}
          <div className="mx-auto flex min-h-full w-full max-w-[728px] flex-col py-3.5 sm:py-5">
            {!carregado && msgs.length === 0 && (
              <div className="flex flex-1 items-center justify-center py-12 text-center text-[13px] text-gelo/55">
                <span className="inline-flex items-center gap-2"><LoaderCircle size={17} className="animate-spin text-[#00B8BC]" /> Carregando recados…</span>
              </div>
            )}
            {carregado && msgs.length === 0 && (
              <div className="my-auto rounded-[25px] border border-[#183341]/55 bg-[#071A28] px-5 py-7 text-center shadow-[inset_0_1px_0_rgba(255,255,255,.06)] sm:px-8">
                <span className="mx-auto grid h-[58px] w-[58px] place-items-center rounded-[20px] border border-[#183341]/20 bg-[#00B8BC]/15 text-[#8FA8AC]">
                  <Waves size={27} />
                </span>
                <h3 className="mt-4 font-display text-[17px] font-extrabold text-white">A conversa começa aqui</h3>
                <p className="mx-auto mt-1.5 max-w-[330px] text-[13.5px] leading-relaxed text-gelo/70">Compartilhe uma informação da estrada, da fila ou do porto com os motoristas do CopaLinks.</p>
                {motorista && (
                  <button type="button" onClick={() => campo.current?.focus()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full border border-[#183341]/30 bg-[#00B8BC]/10 px-4 text-[12.5px] font-bold text-[#8FA8AC] transition-colors hover:bg-[#00B8BC]/20">
                    <Send size={14} /> Enviar o primeiro recado
                  </button>
                )}
              </div>
            )}

            {msgs.map((mensagem, indice) => {
              const anterior = msgs[indice - 1];
              const novoDia = !anterior || diaDe(anterior.criadoEm) !== diaDe(mensagem.criadoEm);
              const sistema = mensagem.motoristaId === 0;
              const oficial = sistema && /copa\s*links/i.test(mensagem.nome.replace(/[^a-zA-Z]/g, ""));
              const meu = !sistema && motorista?.id === mensagem.motoristaId;
              const seguida = !sistema && !novoDia && anterior?.motoristaId === mensagem.motoristaId &&
                new Date(mensagem.criadoEm).getTime() - new Date(anterior.criadoEm).getTime() < 5 * 60_000;
              const tipo = mensagem.tipo ?? "texto";
              const temImagem = tipo === "imagem" && Boolean(mensagem.mediaUrl);
              const temAudio = tipo === "audio";
              const temArquivo = tipo === "arquivo" && Boolean(mensagem.mediaUrl);
              const temMidia = temImagem || temArquivo || temAudio;
              // Figurinha com imagem (catálogo central): desenhada sem balão,
              // com fundo transparente — mantém autor e horário.
              const temFigurinha = tipo === "figurinha" && Boolean(mensagem.mediaUrl);
              // Só emojis: a bolha acompanha o tamanho deles — o rodapé desce
              // para a linha de baixo em vez de esticar a bolha na horizontal.
              const soEmoji = !temMidia && tipo === "texto" && soEmojis(mensagem.texto);
              // Bolha compacta: a largura acompanha o conteúdo (w-fit) e para no
              // teto de 80% da coluna de mensagens (≈75% da tela) — nada de bolha ocupando a linha inteira.
              // Áudio e imagem precisam de largura própria para o player/foto
              // caberem sem esticar a bolha além do necessário.
              const larguraBolha =
                temImagem ? { width: "min(80%, 330px)" } : temAudio ? { width: "min(80%, 272px)" } : undefined;
              const classesLargura = larguraBolha ? "" : "w-fit max-w-[80%]";
              const recuo = novoDia ? "" : seguida ? "mt-[5px]" : "mt-2";
              // Curtidas desta bolha (a pílula gruda na borda de baixo, como no WhatsApp).
              const listaReacoes = reacoes[mensagem.id] ?? [];
              const minhaReacao = motorista ? listaReacoes.find((r) => r.motoristaId === motorista.id)?.emoji ?? null : null;
              return (
                <div key={mensagem.id} className={`${recuo}${listaReacoes.length ? " mb-3" : ""}`}>
                  {novoDia && (
                    <div className="my-2.5 flex justify-center">
                      <span className="rounded-full border border-white/[.06] bg-[#071A28]/85 px-3.5 py-1 text-[11px] font-bold capitalize tracking-wide text-gelo/65 shadow-sm">
                        {rotuloDia(diaDe(mensagem.criadoEm))}
                      </span>
                    </div>
                  )}
                  {temFigurinha ? (
                    <div className={`flex w-full items-end gap-2 ${meu ? "flex-row-reverse" : ""}`}>
                      <AvatarMotorista nome={mensagem.nome} id={mensagem.motoristaId} fotoVersao={mensagem.fotoVersao} />
                      <div
                        data-reacao-area
                        onDoubleClick={() => { if (motorista) void reagir(mensagem, "👍"); }}
                        title={motorista ? "Toque duas vezes para curtir com 👍" : undefined}
                        className="relative min-w-0"
                      >
                        <div className={`flex flex-col ${meu ? "items-end" : "items-start"}`}>
                          {mensagem.mediaUrl && (
                            <a href={mensagem.mediaUrl} target="_blank" rel="noreferrer" className="block">
                              <NextImage
                                src={mensagem.mediaUrl}
                                alt={mensagem.mediaNome || "Figurinha do CopaLinks"}
                                width={148}
                                height={148}
                                unoptimized
                                className="h-[136px] w-[136px] object-contain drop-shadow-[0_6px_16px_rgba(0,0,0,.45)] sm:h-[152px] sm:w-[152px]"
                              />
                            </a>
                          )}
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span className={`font-display text-[11px] leading-none font-extrabold ${meu ? "text-[#8FA8AC]" : CORES_NOME[Math.abs(mensagem.motoristaId) % CORES_NOME.length]}`}>
                              {meu ? "Você" : mensagem.nome}
                            </span>
                            <MetaMensagem mensagem={mensagem} meu={meu} onApagar={apagar} onReagir={motorista ? abrirSeletor : undefined} minhaReacao={minhaReacao} />
                          </div>
                        </div>
                        <PilulaReacoes lista={listaReacoes} motoristaId={motorista?.id} lado={meu ? "left-3" : "right-3"} onVerQuem={() => alternarDetalheReacao(mensagem)} />
                        {seletorReacao === mensagem.id && motorista && (
                          <SeletorReacao minhaReacao={minhaReacao} lado={meu ? "right-0" : "left-0"} onEscolher={(emoji) => void reagir(mensagem, emoji)} />
                        )}
                        {detalheReacao === mensagem.id && (
                          <DetalheReacoes lista={listaReacoes} motoristaId={motorista?.id} lado={meu ? "right-0" : "left-0"} />
                        )}
                      </div>
                    </div>
                  ) : sistema ? (
                    <div className={`flex max-w-full items-end gap-2 ${oficial ? "" : "opacity-95"}`}>
                      <AvatarCopa tamanho={35} robo={oficial} classe={oficial ? "border-[#183341]/55" : "border-white/10 opacity-85"} />
                      <div
                        className="relative min-w-0 max-w-[80%]"
                        data-reacao-area
                        onDoubleClick={() => { if (motorista) void reagir(mensagem, "👍"); }}
                        title={motorista ? "Toque duas vezes para curtir com 👍" : undefined}
                      >
                        <div className={`relative min-w-0 w-fit max-w-full overflow-hidden rounded-[20px] border px-3 pt-2.5 pb-2 ${oficial ? "border-[#183341]/55 bg-[#002F3B] shadow-[0_10px_26px_-24px_rgba(0, 184, 188, .8)]" : "border-[#183341]/45 bg-[#071A28]/85"}`}>
                          {oficial && <span aria-hidden className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-[#00B8BC]" />}
                          <div className="flex items-center gap-1.5 pl-1">
                            {oficial ? (
                              <>
                                <span className="font-display text-[13px] font-extrabold text-white">CopaLinks</span>
                                <BadgeCheck size={15} className="fill-[#00B8BC] text-white" aria-label="Conta oficial verificada" />
                                <span className="ml-auto rounded-full border border-[#183341]/20 bg-[#00B8BC]/10 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[.13em] text-[#8FA8AC]">Oficial</span>
                              </>
                            ) : (
                              <span className="font-display text-[12.5px] font-bold text-[#8FA8AC]">{mensagem.nome}</span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-end gap-x-2 pl-1">
                            <div className="min-w-0"><ConteudoMensagem texto={mensagem.texto} meu={false} /></div>
                            <MetaMensagem mensagem={mensagem} meu={false} className="ml-auto" onReagir={motorista ? abrirSeletor : undefined} minhaReacao={minhaReacao} />
                          </div>
                        </div>
                        <PilulaReacoes lista={listaReacoes} motoristaId={motorista?.id} lado="right-3" onVerQuem={() => alternarDetalheReacao(mensagem)} />
                        {seletorReacao === mensagem.id && motorista && (
                          <SeletorReacao minhaReacao={minhaReacao} lado="left-0" onEscolher={(emoji) => void reagir(mensagem, emoji)} />
                        )}
                        {detalheReacao === mensagem.id && (
                          <DetalheReacoes lista={listaReacoes} motoristaId={motorista?.id} lado="left-0" />
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className={`flex w-full items-end gap-2 ${meu ? "flex-row-reverse" : ""}`}>
                      <AvatarMotorista nome={mensagem.nome} id={mensagem.motoristaId} fotoVersao={mensagem.fotoVersao} />
                      <div
                        style={larguraBolha}
                        data-reacao-area
                        onDoubleClick={() => { if (motorista) void reagir(mensagem, "👍"); }}
                        title={motorista ? "Toque duas vezes para curtir com 👍" : undefined}
                        className={`${classesLargura} relative min-w-0 rounded-[20px] border shadow-[0_8px_22px_-20px_rgba(0,0,0,.9)] ${temMidia ? "px-2.5 pt-2.5 pb-2" : "px-3 pt-2.5 pb-2"} ${meu ? "border-[#183341]/45 bg-[#002F3B]" : "border-[#183341]/55 bg-[#071A28]"}`}
                      >
                        {!seguida && <div className={`mb-1 font-display text-[12px] leading-tight font-extrabold ${meu ? "text-[#8FA8AC]" : CORES_NOME[Math.abs(mensagem.motoristaId) % CORES_NOME.length]}`}>{meu ? "Você" : mensagem.nome}</div>}
                        {temAudio ? (
                          <>
                            <PlayerAudio mensagem={mensagem} />
                            <MetaMensagem mensagem={mensagem} meu={meu} onApagar={apagar} onReagir={motorista ? abrirSeletor : undefined} minhaReacao={minhaReacao} className="mt-1" />
                          </>
                        ) : temImagem && mensagem.mediaUrl ? (
                          <>
                            <div>
                              <a href={mensagem.mediaUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-[14px] border border-white/10 bg-black/20">
                                {/* A altura acompanha a foto, como no assistente, sem cortar a imagem. */}
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={mensagem.mediaUrl}
                                  alt={mensagem.mediaNome || "Imagem enviada ao chat"}
                                  loading="lazy"
                                  className="block max-h-72 w-full object-contain"
                                  onLoad={() => {
                                    if (colado.current && lista.current) lista.current.scrollTop = lista.current.scrollHeight;
                                  }}
                                />
                              </a>
                              {mensagem.mediaNome && <p className="mt-1 truncate text-[11px] text-gelo/60">{mensagem.mediaNome}</p>}
                            </div>
                            <MetaMensagem mensagem={mensagem} meu={meu} onApagar={apagar} onReagir={motorista ? abrirSeletor : undefined} minhaReacao={minhaReacao} className="mt-1" />
                          </>
                        ) : temArquivo && mensagem.mediaUrl ? (
                          <>
                            <a href={mensagem.mediaUrl} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-[14px] border border-[#183341]/20 bg-[#071A28]/65 p-2.5 transition-colors hover:bg-[#071A28]">
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-[#00B8BC]/15 text-[#8FA8AC]"><FileText size={19} /></span>
                              <span className="min-w-0 flex-1"><span className="block truncate text-[12.5px] font-bold text-white">{mensagem.mediaNome || "Arquivo"}</span><span className="mt-0.5 block text-[10.5px] text-gelo/50">Toque para abrir ou baixar</span></span>
                              <ExternalLink size={15} className="shrink-0 text-gelo/45" />
                            </a>
                            <MetaMensagem mensagem={mensagem} meu={meu} onApagar={apagar} onReagir={motorista ? abrirSeletor : undefined} minhaReacao={minhaReacao} className="mt-1" />
                          </>
                        ) : soEmoji ? (
                          <div className="flex flex-col items-end gap-0.5">
                            <div className="min-w-0"><ConteudoMensagem texto={mensagem.texto} meu={meu} /></div>
                            <MetaMensagem mensagem={mensagem} meu={meu} onApagar={apagar} onReagir={motorista ? abrirSeletor : undefined} minhaReacao={minhaReacao} />
                          </div>
                        ) : (
                          // Texto, figurinha ou localização: o horário sobe para a
                          // mesma linha quando sobra espaço (bolha curta não ganha
                          // uma linha extra só para o rodapé).
                          <div className="flex flex-wrap items-end gap-x-2">
                            <div className="min-w-0"><ConteudoMensagem texto={mensagem.texto} meu={meu} /></div>
                            <MetaMensagem mensagem={mensagem} meu={meu} onApagar={apagar} onReagir={motorista ? abrirSeletor : undefined} minhaReacao={minhaReacao} className="ml-auto" />
                          </div>
                        )}
                        <PilulaReacoes lista={listaReacoes} motoristaId={motorista?.id} lado={meu ? "left-3" : "right-3"} onVerQuem={() => alternarDetalheReacao(mensagem)} />
                        {seletorReacao === mensagem.id && motorista && (
                          <SeletorReacao minhaReacao={minhaReacao} lado={meu ? "right-0" : "left-0"} onEscolher={(emoji) => void reagir(mensagem, emoji)} />
                        )}
                        {detalheReacao === mensagem.id && (
                          <DetalheReacoes lista={listaReacoes} motoristaId={motorista?.id} lado={meu ? "right-0" : "left-0"} />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {erro && !motorista && <p role="status" className="mt-2 rounded-xl border border-amber-300/20 bg-amber-300/[.07] px-3 py-2 text-center text-[12px] text-amber-100/85">{erro}</p>}
          </div>
        </div>
        {mensagensNovas > 0 && (
          <button type="button" onClick={irParaUltimaMensagem} className="absolute bottom-3 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#183341]/35 bg-[#071A28]/95 px-4 py-2.5 text-[12px] font-extrabold text-white shadow-[0_12px_26px_-12px_rgba(0,0,0,.8)] backdrop-blur-lg">
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#00B8BC] px-1 tabular text-[10px]">{mensagensNovas > 9 ? "9+" : mensagensNovas}</span>
            Nova mensagem
            <ChevronRight size={14} className="rotate-90 text-ciano" />
          </button>
        )}
      </main>

      <footer className="relative z-20 w-full shrink-0 border-t border-[#183341]/60 bg-[#071A28]/[.96] px-3 pt-2.5 backdrop-blur-xl sm:px-5" style={{ paddingBottom: "max(8px, env(safe-area-inset-bottom))" }}>
        <div className="largura-aparelho">
          {erro && motorista && <p role="alert" className="mb-1.5 rounded-xl border border-amber-300/20 bg-amber-300/[.07] px-3 py-2 text-[12px] leading-snug text-amber-100/90">{erro}</p>}
          {aviso && <p role="status" className="mb-1.5 flex items-center gap-2 rounded-xl border border-[#183341]/15 bg-[#00B8BC]/[.08] px-3 py-1.5 text-[11.5px] text-[#8FA8AC]"><Check size={14} />{aviso}</p>}

          {painel === "anexos" && (
            <div className="mb-2.5 rounded-[19px] border border-[#183341]/55 bg-[#071A28]/[.98] p-2.5 shadow-[0_12px_30px_-20px_rgba(0,0,0,.8)]">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="font-display text-[12px] font-extrabold text-white">Compartilhar com o grupo</span>
                <button type="button" onClick={() => setPainel(null)} aria-label="Fechar menu de anexos" className="grid h-8 w-8 place-items-center rounded-full text-gelo/55 hover:bg-white/10 hover:text-white"><X size={16} /></button>
              </div>
              <div className="grid grid-cols-5 gap-1">
                <AcaoAnexo icone={Camera} rotulo="Foto" onClick={() => { setPainel(null); fotoInput.current?.click(); }} />
                <AcaoAnexo icone={ImageIcon} rotulo="Galeria" onClick={() => { setPainel(null); galeriaInput.current?.click(); }} />
                <AcaoAnexo icone={FileText} rotulo="Arquivo" onClick={() => { setPainel(null); arquivoInput.current?.click(); }} />
                <AcaoAnexo icone={MapPin} rotulo="Localização" onClick={compartilharLocalizacao} />
                <AcaoAnexo icone={Mic} rotulo="Áudio" onClick={() => { setPainel(null); audioInput.current?.click(); }} />
              </div>
            </div>
          )}

          {(painel === "emojis" || painel === "figurinhas") && (
            <div className="mb-2.5 rounded-[20px] border border-[#183341]/60 bg-[#071A28]/[.98] p-2.5 shadow-[0_12px_30px_-20px_rgba(0,0,0,.8)]">
              <div className="mb-2 flex gap-1.5" role="tablist" aria-label="Emojis e figurinhas">
                {(["emojis", "figurinhas"] as const).map((aba) => (
                  <button key={aba} type="button" role="tab" aria-selected={painel === aba} onClick={() => setPainel(aba)} className={`flex-1 rounded-full px-3 py-2 text-[12px] font-extrabold transition-colors ${painel === aba ? "bg-[#00B8BC] text-[#000D16]" : "bg-white/[.05] text-gelo/65 hover:bg-white/10"}`}>
                    {aba === "emojis" ? "😀 Emojis" : "🚛 Figurinhas"}
                  </button>
                ))}
                <button type="button" onClick={() => setPainel(null)} aria-label="Fechar emojis e figurinhas" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[.05] text-gelo/70 hover:text-white"><X size={16} /></button>
              </div>
              <div className="max-h-[190px] overflow-y-auto">
                {painel === "emojis" ? (
                  <div className="grid grid-cols-8 gap-0.5 sm:grid-cols-10">
                    {EMOJIS.map((emoji) => <button key={emoji} type="button" onClick={() => inserirEmoji(emoji)} aria-label={`Inserir ${emoji}`} className="grid aspect-square place-items-center rounded-xl text-[23px] transition-colors hover:bg-white/10 active:scale-90">{emoji}</button>)}
                  </div>
                ) : (
                  <div>
                    <div className="mb-2 flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Categorias de figurinhas">
                      {categoriasSeletor.map((categoria) => (
                        <button
                          key={categoria.chave}
                          type="button"
                          role="tab"
                          aria-selected={categoriaAtual === categoria.chave}
                          onClick={() => setCategoriaFigurinha(categoria.chave)}
                          className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-extrabold whitespace-nowrap transition-colors ${categoriaAtual === categoria.chave ? "bg-[#00B8BC] text-[#000D16]" : "bg-white/[.05] text-gelo/70 hover:bg-white/10"}`}
                        >
                          <span aria-hidden>{iconeCategoria(categoria.chave)}</span>
                          {categoria.nome}
                        </button>
                      ))}
                    </div>
                    {categoriaAtual === "recados" ? (
                      <div className="grid grid-cols-2 gap-2">
                        {FIGURINHAS.map((figurinha) => (
                          <button key={figurinha.texto} type="button" disabled={enviando || !motorista} onClick={() => void enviar(textoDaFigurinha(figurinha))} aria-label={`Enviar figurinha: ${figurinha.texto}`} className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[.035] px-2.5 py-2 text-left transition-colors hover:bg-white/10 active:scale-[.98] disabled:opacity-45">
                            <span className="shrink-0 text-[27px] leading-none">{figurinha.emoji}</span>
                            <span className="text-[11.5px] leading-tight font-bold text-white">{figurinha.texto}</span>
                          </button>
                        ))}
                      </div>
                    ) : figurinhasVisiveis.length === 0 ? (
                      <p className="py-6 text-center text-[11.5px] text-gelo/50">Nenhuma figurinha nesta categoria ainda.</p>
                    ) : (
                      <div className="grid grid-cols-4 gap-2">
                        {figurinhasVisiveis.map((figurinha) => (
                          <button
                            key={figurinha.id}
                            type="button"
                            disabled={enviando || enviandoFigurinha !== null || !motorista}
                            onClick={() => void enviarFigurinha(figurinha.id)}
                            aria-label={`Enviar figurinha: ${figurinha.nome}`}
                            title={figurinha.nome}
                            className={`relative grid aspect-square place-items-center overflow-hidden rounded-2xl border bg-white/[.04] transition-colors hover:bg-white/10 active:scale-95 disabled:opacity-45 ${enviandoFigurinha === figurinha.id ? "border-ciano/70 ring-1 ring-ciano/60" : "border-white/10"}`}
                          >
                            <NextImage src={figurinha.imagemUrl} alt="" width={120} height={120} unoptimized className="h-full w-full object-contain p-1" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {painel === "figurinhas" && <p className="mt-1.5 text-center text-[10px] text-gelo/45">Toque numa figurinha para enviar</p>}
            </div>
          )}

          <form
            onSubmit={(evento) => { evento.preventDefault(); void enviar(); }}
            className="flex items-end gap-2"
          >
            <button
              type="button"
              onClick={() => { setPainel((atual) => atual === "anexos" ? null : "anexos"); campo.current?.blur(); }}
              disabled={!motorista || enviando || enviandoMidia || gravando}
              aria-label={painel === "anexos" ? "Fechar anexos" : "Adicionar anexo"}
              aria-expanded={painel === "anexos"}
              className={`grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full border transition-colors disabled:opacity-40 ${painel === "anexos" ? "rotate-45 border-[#183341]/40 bg-[#00B8BC]/20 text-ciano" : "border-white/10 bg-white/[.07] text-gelo/90 hover:border-[#00B8BC]/35 hover:bg-white/10"}`}
            >
              <Plus size={23} strokeWidth={2.1} />
            </button>

            {gravando ? (
              <div className="flex min-h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-[22px] border border-rose-300/25 bg-[#071A28]/85 px-3.5">
                <span className="relative grid h-2.5 w-2.5 shrink-0 place-items-center rounded-full bg-rose-400 shadow-[0_0_13px_rgba(255, 184, 46, .65)]"><span className="absolute h-full w-full animate-ping rounded-full bg-rose-400/70" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-[.08em] text-rose-100"><AudioLines size={14} /> Gravando áudio</span>
                  <span className="tabular mt-0.5 block font-display text-[13px] font-bold text-white">{formatarDuracao(tempoGravacao)} <span className="font-sans text-[10px] font-normal text-rose-100/55">· toque em enviar para compartilhar</span></span>
                </span>
                <button type="button" onClick={() => encerrarGravacao(false)} aria-label="Cancelar gravação" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[.07] text-gelo/75 hover:bg-white/15 hover:text-white"><X size={17} /></button>
              </div>
            ) : solicitandoMicrofone ? (
              <div className="flex min-h-[52px] min-w-0 flex-1 items-center gap-2 rounded-[22px] border border-[#183341]/55 bg-[#071A28]/75 px-4 text-[12.5px] text-gelo/65"><LoaderCircle size={16} className="animate-spin text-ciano" /> Aguardando acesso ao microfone…</div>
            ) : (
              <div className="relative min-w-0 flex-1">
                <textarea
                  ref={campo}
                  value={texto}
                  onChange={(evento) => setTexto(evento.target.value.slice(0, TAMANHO_MAX))}
                  onKeyDown={(evento) => {
                    if (evento.key === "Enter" && !evento.shiftKey) {
                      evento.preventDefault();
                      void enviar();
                    }
                  }}
                  rows={1}
                  disabled={!motorista || enviando || enviandoMidia}
                  placeholder={motorista ? "Escreva um recado para os motoristas…" : "Cadastre seu nome para participar…"}
                  aria-label="Mensagem para o chat dos motoristas"
                  className="barra-rolagem block max-h-[112px] min-h-[52px] w-full resize-none rounded-[23px] border border-[#183341]/75 bg-[#071A28]/80 py-[15px] pl-4 pr-[76px] text-[13px] leading-[20px] text-white outline-none transition-colors placeholder:text-gelo/40 focus:border-[#00B8BC]/65 focus:ring-2 focus:ring-[#00B8BC]/10 disabled:opacity-50 sm:text-[14px]"
                />
                <div className="absolute right-1.5 bottom-1.5 flex items-center gap-0.5">
                  <button type="button" onClick={() => setPainel((atual) => atual === "emojis" ? null : "emojis")} disabled={!motorista || enviando || enviandoMidia} aria-label="Abrir emojis" aria-expanded={painel === "emojis" || painel === "figurinhas"} className={`grid h-9 w-8 place-items-center rounded-full transition-colors disabled:opacity-35 ${painel === "emojis" || painel === "figurinhas" ? "text-ciano" : "text-gelo/55 hover:bg-white/[.07] hover:text-gelo"}`}>
                    {painel === "figurinhas" ? <Sticker size={18} /> : <Smile size={18} />}
                  </button>
                  <button type="button" onClick={() => { setPainel("anexos"); campo.current?.blur(); }} disabled={!motorista || enviando || enviandoMidia} aria-label="Anexar arquivo" className="grid h-9 w-8 place-items-center rounded-full text-gelo/55 transition-colors hover:bg-white/[.07] hover:text-gelo disabled:opacity-35"><Paperclip size={17} /></button>
                </div>
                {texto.length > TAMANHO_MAX - 80 && <span className="absolute -top-5 right-1 tabular text-[9.5px] text-gelo/45">{texto.length}/{TAMANHO_MAX}</span>}
              </div>
            )}

            {gravando ? (
              <button type="button" onClick={() => encerrarGravacao(true)} aria-label="Enviar gravação de áudio" className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full bg-[#00B8BC] text-[#000D16] shadow-[0_0_22px_-7px_rgba(0, 184, 188, .9)] transition-transform hover:scale-[1.03] active:scale-95"><Send size={19} strokeWidth={2.3} /></button>
            ) : (
              <button
                type="button"
                onClick={() => texto.trim() ? void enviar() : iniciarGravacao()}
                disabled={!motorista || enviando || enviandoMidia || solicitandoMicrofone || (!texto.trim() && !carregado)}
                aria-label={texto.trim() ? "Enviar mensagem" : enviandoMidia ? "Enviando anexo" : "Gravar áudio"}
                title={texto.trim() ? "Enviar mensagem" : "Gravar áudio"}
                className={`grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full text-[#000D16] transition-all disabled:opacity-40 ${texto.trim() ? "bg-[#00B8BC] shadow-[0_0_22px_-8px_rgba(0, 184, 188, .85)]" : "bg-[#00B8BC] shadow-[0_0_22px_-7px_rgba(0, 184, 188, .85)] hover:shadow-[0_0_26px_-6px_rgba(0, 184, 188, .9)]"}`}
              >
                {enviando || enviandoMidia ? <LoaderCircle size={20} className="animate-spin" /> : texto.trim() ? <Send size={19} strokeWidth={2.3} /> : <Mic size={20} strokeWidth={2.2} />}
              </button>
            )}
          </form>

          <div className="mt-1.5 flex min-h-[17px] items-center justify-center gap-1.5 pb-0.5 text-center text-[10.5px] leading-tight text-gelo/45 sm:text-[11px]">
            <Users size={12} className="shrink-0 text-[#00B8BC]/70" />
            <span>Aparece para todos os motoristas do CopaLinks</span>
          </div>

          <input ref={fotoInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(evento) => mudouArquivo(evento, "imagem")} />
          <input ref={galeriaInput} type="file" accept="image/*" className="hidden" onChange={(evento) => mudouArquivo(evento, "imagem")} />
          <input ref={arquivoInput} type="file" accept=".pdf,.txt,.csv,.doc,.docx,.xls,.xlsx,application/pdf,text/plain" className="hidden" onChange={(evento) => mudouArquivo(evento, "arquivo")} />
          <input ref={audioInput} type="file" accept="audio/*,.m4a,.mp3,.wav,.ogg,.webm" className="hidden" onChange={(evento) => mudouArquivo(evento, "audio")} />
        </div>
      </footer>

      {infoAberta && (
        <div className="absolute inset-0 z-[68] flex items-end justify-center bg-[#071A28]/70 p-3 backdrop-blur-sm sm:items-center" onClick={() => setInfoAberta(false)}>
          <section role="dialog" aria-modal="true" aria-label="Sobre o chat dos motoristas" onClick={(evento) => evento.stopPropagation()} className="largura-aparelho relative overflow-hidden rounded-[26px] border border-[#183341]/45 bg-[#071A28] p-5 shadow-[0_24px_80px_-30px_rgba(0,0,0,.9)] sm:max-w-[440px]">
            <button type="button" onClick={() => setInfoAberta(false)} aria-label="Fechar detalhes" className="absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-white/[.06] text-gelo/70 hover:bg-white/10 hover:text-white"><X size={18} /></button>
            <div className="flex items-center gap-3 pr-9"><AvatarCopa tamanho={48} /><div><h3 className="font-display text-[17px] font-extrabold text-white">Chat dos motoristas</h3><p className="mt-0.5 text-[11.5px] text-gelo/55">Comunidade CopaLinks · Paranaguá</p></div></div>
            <div className="mt-4 space-y-2.5">
              <p className="flex items-start gap-2.5 rounded-[15px] bg-white/[.04] px-3 py-3 text-[12.5px] leading-relaxed text-gelo/80"><Users size={16} className="mt-0.5 shrink-0 text-[#00B8BC]" />{participantes === null ? "Motoristas CopaLinks" : `${participantes} motorista${participantes === 1 ? "" : "s"}`} na comunidade. Seus recados podem ser vistos por todos.</p>
              <p className="flex items-start gap-2.5 rounded-[15px] bg-white/[.04] px-3 py-3 text-[12.5px] leading-relaxed text-gelo/80"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-ciano" />As mensagens ficam disponíveis por até 7 dias. Áudios e anexos são armazenados junto da mensagem.</p>
            </div>
            <button type="button" onClick={() => setInfoAberta(false)} className="mt-4 min-h-11 w-full rounded-full bg-[#00B8BC] font-display text-[13px] font-extrabold text-[#000D16] shadow-[0_8px_24px_-12px_rgba(0, 184, 188, .9)]">Entendi</button>
          </section>
        </div>
      )}

      <AssistenteIA aberto={iaAberta} onFechar={() => setIaAberta(false)} motorista={motorista} />
    </motion.div>
  );
}

function AcaoAnexo({ icone: Icone, rotulo, onClick }: { icone: typeof Camera; rotulo: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-w-0 flex-col items-center gap-1.5 rounded-[15px] px-1 py-2.5 text-center transition-colors hover:bg-white/[.07] active:scale-95">
      <span className="grid h-10 w-10 place-items-center rounded-[14px] border border-[#183341]/20 bg-[#00B8BC]/[.13] text-[#8FA8AC]"><Icone size={19} strokeWidth={1.9} /></span>
      <span className="max-w-full truncate text-[9.5px] font-bold leading-tight text-gelo/75 sm:text-[10.5px]">{rotulo}</span>
    </button>
  );
}

/**
 * Pílula de curtidas grudada na borda de baixo da bolha (como no WhatsApp):
 * mostra até 3 emojis + total. Tocar abre quem curtiu.
 */
function PilulaReacoes({
  lista,
  motoristaId,
  lado,
  onVerQuem,
}: {
  lista: ReacaoChat[];
  motoristaId?: number;
  lado: string;
  onVerQuem: () => void;
}) {
  if (!lista.length) return null;
  const emojis = [...new Set(lista.map((r) => r.emoji))].slice(0, 3);
  const eu = motoristaId != null && lista.some((r) => r.motoristaId === motoristaId);
  return (
    <button
      type="button"
      data-botao-reacao
      onClick={onVerQuem}
      aria-label={`${lista.length} ${lista.length === 1 ? "curtida" : "curtidas"}: ${emojis.join(" ")}. Toque para ver quem curtiu.`}
      title="Ver quem curtiu"
      className={`absolute -bottom-3 z-10 flex items-center gap-[3px] rounded-full border px-1.5 py-[3px] leading-none shadow-[0_4px_14px_-6px_rgba(0,0,0,.8)] backdrop-blur transition-transform hover:scale-[1.05] active:scale-95 ${lado} ${eu ? "border-[#183341]/55 bg-[#071A28]" : "border-white/15 bg-[#071A28]"}`}
    >
      {emojis.map((emoji) => (
        <span key={emoji} className="text-[13px] leading-none">{emoji}</span>
      ))}
      {lista.length > 1 && (
        <span className="tabular pl-[1px] text-[10.5px] font-bold text-gelo/80">{lista.length}</span>
      )}
    </button>
  );
}

/**
 * Escolha rápida de emoji para curtir: aparece acima da bolha. Tocar no emoji
 * que já está ativo remove a curtida (descurtir).
 */
function SeletorReacao({
  minhaReacao,
  lado,
  onEscolher,
}: {
  minhaReacao: string | null;
  lado: string;
  onEscolher: (emoji: string | null) => void;
}) {
  return (
    <div
      role="toolbar"
      aria-label="Curtir com emoji"
      className={`absolute bottom-full z-20 mb-2 flex max-w-[176px] flex-wrap items-center gap-0.5 rounded-[20px] border border-[#183341]/55 bg-[#071A28]/[.98] p-1.5 shadow-[0_18px_50px_-18px_rgba(0,0,0,.85)] backdrop-blur-xl ${lado}`}
    >
      {REACOES_RAPIDAS.map((emoji) => {
        const ativo = minhaReacao === emoji;
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => onEscolher(ativo ? null : emoji)}
            aria-label={ativo ? `Remover curtida ${emoji}` : `Curtir com ${emoji}`}
            aria-pressed={ativo}
            title={ativo ? "Remover curtida" : `Curtir com ${emoji}`}
            className={`grid h-9 w-9 place-items-center rounded-full text-[21px] transition-all hover:bg-white/10 active:scale-90 ${ativo ? "bg-[#00B8BC]/25 ring-1 ring-[#183341]/60" : ""}`}
          >
            {emoji}
          </button>
        );
      })}
    </div>
  );
}

/** Quem curtiu: nome + emoji de cada um, acima da bolha. */
function DetalheReacoes({
  lista,
  motoristaId,
  lado,
}: {
  lista: ReacaoChat[];
  motoristaId?: number;
  lado: string;
}) {
  if (!lista.length) return null;
  return (
    <div
      role="dialog"
      aria-label="Quem curtiu esta mensagem"
      className={`absolute bottom-full z-20 mb-2 max-h-[180px] w-max max-w-[220px] overflow-y-auto rounded-[16px] border border-[#183341]/55 bg-[#071A28]/[.98] p-1.5 shadow-[0_18px_50px_-18px_rgba(0,0,0,.85)] backdrop-blur-xl ${lado}`}
    >
      {lista.slice(0, 30).map((r) => (
        <div key={r.motoristaId} className="flex items-center gap-2 rounded-[10px] px-2 py-1.5 text-[12px] leading-tight">
          <span className="shrink-0 text-[15px] leading-none">{r.emoji}</span>
          <span className="truncate font-semibold text-gelo/90">
            {motoristaId != null && r.motoristaId === motoristaId ? "Você" : r.nome}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Rodapé da bolha: curtir, apagar (só nas minhas), horário e a confirmação de envio.
 * Fica no canto inferior direito e ocupa o mínimo: quando a mensagem é curta,
 * sobe para a mesma linha do texto e a bolha não ganha altura por causa dele —
 * o mesmo desenho das bolhas dos aplicativos de mensagem.
 */
function MetaMensagem({
  mensagem,
  meu,
  onApagar,
  onReagir,
  minhaReacao,
  className = "",
}: {
  mensagem: MensagemChat;
  meu: boolean;
  onApagar?: (mensagem: MensagemChat) => void;
  onReagir?: (mensagem: MensagemChat) => void;
  minhaReacao?: string | null;
  className?: string;
}) {
  return (
    <div className={`flex shrink-0 items-center justify-end gap-1.5 text-[10.5px] leading-none ${meu ? "text-[#8FA8AC]/60" : "text-gelo/45"} ${className}`}>
      {onReagir && (
        <button
          type="button"
          data-botao-reacao
          onClick={() => onReagir(mensagem)}
          aria-label={minhaReacao ? `Você curtiu com ${minhaReacao}. Toque para mudar ou remover.` : "Curtir mensagem com emoji"}
          title="Curtir com emoji"
          // Mesmo desenho baixo do apagar: não engrossa a bolha, toque folgado.
          className="relative inline-flex min-h-[18px] items-center rounded-full px-1.5 transition-colors after:absolute after:inset-x-0 after:-top-1.5 after:-bottom-1.5 after:content-[''] hover:bg-white/10 hover:text-white"
        >
          {minhaReacao ? <span className="text-[13px] leading-none">{minhaReacao}</span> : <Smile size={12} />}
        </button>
      )}
      {meu && onApagar && (
        <button
          type="button"
          onClick={() => void onApagar(mensagem)}
          aria-label="Apagar minha mensagem"
          // O botão é baixinho para não engrossar a bolha; o toque continua
          // folgado por conta da área extra acima e abaixo (after).
          className="relative inline-flex min-h-[18px] items-center gap-1 rounded-full px-1.5 transition-colors after:absolute after:inset-x-0 after:-top-1.5 after:-bottom-1.5 after:content-[''] hover:bg-white/10 hover:text-white"
        >
          <Trash2 size={11} /> apagar
        </button>
      )}
      <span className="tabular">{hora(mensagem.criadoEm)}</span>
      {meu && <Check size={13} className="text-[#8FA8AC]" aria-label="Enviada" />}
    </div>
  );
}

/**
 * Player do recado de voz: play/pausa, onda e a etiqueta de velocidade.
 * A etiqueta mostra 1x, 1,5x ou 2x e, a cada toque, passa para a próxima —
 * a troca vale na hora (sem reiniciar o áudio) e fica salva no aparelho.
 */
function PlayerAudio({ mensagem }: { mensagem: MensagemChat }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [tocando, setTocando] = useState(false);
  const [tempoAtual, setTempoAtual] = useState(0);
  const [duracaoReal, setDuracaoReal] = useState(0);
  // Velocidade do aparelho: 1× no servidor, 1,5×/2× assim que o cliente assume
  // a preferência (useSyncExternalStore, sem divergência de hidratação).
  const velocidade = useSyncExternalStore(assinarVelocidade, velocidadeAtual, velocidadeNoServidor);
  // A velocidade também é reaplicada quando o arquivo carrega: alguns motores
  // (Safari) ignoram o playbackRate definido antes do áudio ter metadados.
  const velocidadeRef = useRef(velocidade);
  const barras = useMemo(() => ALTURAS_ONDA.map((altura, indice) => {
    const deslocamento = Math.abs(((mensagem.id * 11 + indice * 17) % 13) - 6);
    return Math.max(5, altura + deslocamento - 3);
  }), [mensagem.id]);

  useEffect(() => {
    const elemento = audio.current;
    if (!elemento) return;
    const atualizarTempo = () => setTempoAtual(elemento.currentTime || 0);
    const carregarDuracao = () => { if (Number.isFinite(elemento.duration)) setDuracaoReal(elemento.duration); };
    const terminou = () => { setTocando(false); setTempoAtual(0); };
    const pausado = () => setTocando(false);
    const pausarOutro = () => { if (!elemento.paused) elemento.pause(); };
    const garantirVelocidade = () => aplicarVelocidade(elemento, velocidadeRef.current);
    elemento.addEventListener("timeupdate", atualizarTempo);
    elemento.addEventListener("loadedmetadata", carregarDuracao);
    elemento.addEventListener("loadedmetadata", garantirVelocidade);
    elemento.addEventListener("play", garantirVelocidade);
    elemento.addEventListener("ended", terminou);
    elemento.addEventListener("pause", pausado);
    window.addEventListener("copalinks-pausar-outros-audios", pausarOutro);
    return () => {
      elemento.removeEventListener("timeupdate", atualizarTempo);
      elemento.removeEventListener("loadedmetadata", carregarDuracao);
      elemento.removeEventListener("loadedmetadata", garantirVelocidade);
      elemento.removeEventListener("play", garantirVelocidade);
      elemento.removeEventListener("ended", terminou);
      elemento.removeEventListener("pause", pausado);
      window.removeEventListener("copalinks-pausar-outros-audios", pausarOutro);
    };
  }, []);

  // A velocidade entra no <audio> sem reiniciar: quem já está ouvindo passa a
  // ouvir mais rápido na hora, mantendo o ponto em que estava.
  useEffect(() => {
    velocidadeRef.current = velocidade;
    const elemento = audio.current;
    if (elemento) aplicarVelocidade(elemento, velocidade);
  }, [velocidade]);

  const duracao = mensagem.duracaoSegundos || duracaoReal;
  const progresso = duracao > 0 ? Math.min(1, tempoAtual / duracao) : 0;

  async function alternar() {
    const elemento = audio.current;
    if (!elemento || !mensagem.mediaUrl) return;
    if (tocando) {
      elemento.pause();
      setTocando(false);
      return;
    }
    window.dispatchEvent(new Event("copalinks-pausar-outros-audios"));
    try {
      await elemento.play();
      setTocando(true);
    } catch {
      setTocando(false);
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <audio ref={audio} src={mensagem.mediaUrl ?? undefined} preload={mensagem.duracaoSegundos ? "none" : "metadata"} className="hidden" />
      <button type="button" onClick={() => void alternar()} disabled={!mensagem.mediaUrl} aria-label={tocando ? "Pausar áudio" : "Reproduzir áudio"} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#183341]/25 bg-[#00B8BC] text-[#000D16] shadow-[0_0_18px_-8px_rgba(0, 184, 188, .8)] transition-transform hover:scale-[1.04] active:scale-95 disabled:opacity-40">
        {tocando ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="ml-0.5" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex h-[30px] min-w-0 items-center justify-between gap-[2px] overflow-hidden" aria-label="Forma de onda do áudio">
          {barras.map((altura, indice) => {
            const ativa = indice / barras.length <= progresso;
            return (
              <motion.span
                key={`${mensagem.id}-${indice}`}
                aria-hidden
                className={`chat-wave-bar w-[3px] shrink-0 rounded-full ${ativa ? "bg-[#00B8BC]" : "bg-[#00B8BC]/65"}`}
                style={{ height: `${Math.min(24, altura)}px`, transformOrigin: "center" }}
                animate={tocando ? { scaleY: [0.62, 1, 0.7, 0.92] } : { scaleY: 1 }}
                transition={tocando ? { duration: 0.58 + (indice % 4) * 0.09, repeat: Infinity, repeatType: "mirror", delay: (indice % 7) * 0.035, ease: "easeInOut" } : { duration: 0.15 }}
              />
            );
          })}
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] tabular text-gelo/55">
          <span>{tocando ? formatarDuracao(tempoAtual) : formatarDuracao(duracao)}</span>
          <span className="flex shrink-0 items-center gap-1.5">
            <span className="flex items-center gap-1"><AudioLines size={12} /> Áudio</span>
            <button
              type="button"
              onClick={() => ciclarVelocidade(velocidade)}
              aria-label={`Velocidade do áudio: ${rotuloVelocidade(velocidade)}. Toque para mudar (1,5x ou 2x)`}
              title="Velocidade do áudio (1x, 1,5x, 2x)"
              className={`relative grid h-6 min-w-[34px] place-items-center rounded-full border px-1.5 font-display text-[10.5px] font-extrabold tabular transition-colors after:absolute after:-inset-2 after:content-[''] active:scale-95 ${
                velocidade > 1
                  ? "border-[#183341]/55 bg-[#00B8BC]/15 text-[#00B8BC]"
                  : "border-white/15 bg-white/[.06] text-gelo/70 hover:bg-white/[.12]"
              }`}
            >
              {rotuloVelocidade(velocidade)}
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}

/** Texto comum, figurinha, emojis grandes ou link de localização compartilhada. */
function ConteudoMensagem({ texto, meu }: { texto: string; meu: boolean }) {
  const figurinha = figurinhaDe(texto);
  if (figurinha) {
    return (
      <div className="flex flex-col items-center px-2 pt-1 pb-0.5 text-center">
        <span className="text-[48px] leading-none drop-shadow-[0_4px_10px_rgba(0,0,0,.4)]">{figurinha.emoji}</span>
        <span className={`mt-1.5 rounded-full px-3 py-1 font-display text-[13px] font-extrabold ${meu ? "bg-white/15 text-white" : "bg-[#00B8BC]/20 text-[#8FA8AC]"}`}>{figurinha.texto}</span>
      </div>
    );
  }
  // Só emojis: a bolha cresce junto dos emojis, sem a caixa sobrando em volta.
  if (soEmojis(texto)) return <div className="text-[40px] leading-[1.15] break-words">{texto.trim()}</div>;

  const localizacao = texto.match(/📍\s*Localização compartilhada:\s*\n?(https:\/\/www\.google\.com\/maps\?q=[-\d.,]+)/i);
  if (localizacao) {
    return (
      <div className="rounded-[14px] border border-[#183341]/20 bg-[#071A28]/55 p-2.5">
        <div className="flex items-center gap-2 text-[13px] font-bold text-white"><MapPin size={16} className="text-ciano" /> Localização compartilhada</div>
        <a href={localizacao[1]} target="_blank" rel="noreferrer" className="mt-2 flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-[#00B8BC]/15 px-3 text-[11.5px] font-extrabold text-[#8FA8AC] transition-colors hover:bg-[#00B8BC]/25">Abrir no mapa <ExternalLink size={13} /></a>
      </div>
    );
  }

  return <div className="text-[14px] leading-[1.45] break-words whitespace-pre-wrap text-gelo">{texto}</div>;
}
