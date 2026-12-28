"use client";
import { useEffect, useRef, useState } from "react";
import { Plus, X, ChevronLeft, ChevronRight, Trash2, Clock3, CircleDashed, UserRound, Heart, Volume2, Eye } from "lucide-react";

import { agruparStatus, type StatusPublicacao as Status } from "@/lib/status-feed";
import PlayerAudioStatus from "./PlayerAudioStatus";
import { tipoAudioArquivo } from "@/lib/status-audio";
import { imagemStatus, LIMITE_ARQUIVO_STATUS, LIMITE_MIDIA_STATUS, prepararImagemStatus } from "@/lib/status-imagem";
import { prepararVideoStatus } from "@/lib/status-video";
const botao = "rounded-full border border-white/20 px-4 py-2 text-sm font-bold disabled:opacity-50";
export default function StatusUsuarios({ motoristaId }: { motoristaId: number | null }) {
  const [lista, setLista] = useState<Status[]>([]);
  const [atual, setAtual] = useState<number | null>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [progressoVideo, setProgressoVideo] = useState<number | null>(null);
  const preparo = useRef<AbortController | null>(null);
  useEffect(() => () => { preparo.current?.abort(); }, []);
  const [curtindo, setCurtindo] = useState(false);
  const [vendoCurtidas, setVendoCurtidas] = useState(false);
  const [vendoVisualizacoes, setVendoVisualizacoes] = useState(false);
  const [progressoStatus, setProgressoStatus] = useState(0);
  const [imagemPronta, setImagemPronta] = useState(false);
  const [pausadoPorToque, setPausadoPorToque] = useState(false);
  const progressoImagem = useRef(0);
  const avancarStatus = useRef<() => void>(() => {});
  const [fotoPerfil, setFotoPerfil] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const toque = useRef<number | null>(null);
  async function carregar() {
    try {
      const r = await fetch("/api/social", { cache: "no-store" });
      if (!r.ok) throw new Error();
      setLista((await r.json()).status);
    } catch { setErro("Não foi possível carregar os status. Tente atualizar."); }
  }
  useEffect(() => {
    if (!motoristaId) { setLista([]); return; }
    void carregar();
    let vivo = true;
    async function carregarPerfil() {
      try {
        const r = await fetch("/api/social/perfil", { cache: "no-store" });
        if (r.ok) { const d = await r.json(); if (vivo) setFotoPerfil(d.foto); }
      } catch { /* O avatar neutro continua disponível. */ }
    }
    void carregarPerfil();
    window.addEventListener("copalinks:perfil-atualizado", carregarPerfil);
    const timer = setInterval(() => { void carregar(); }, 30_000);
    return () => { vivo = false; clearInterval(timer); window.removeEventListener("copalinks:perfil-atualizado", carregarPerfil); };
  }, [motoristaId]);
  useEffect(() => {
    if (!arquivo) { setPreview(""); return; }
    const url = URL.createObjectURL(arquivo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);
  const grupos = agruparStatus(lista);
  const meusStatus = grupos.find((grupo) => grupo[0].motoristaId === motoristaId);
  const outrosGrupos = grupos.filter((grupo) => grupo[0].motoristaId !== motoristaId);
  const visiveis = [...(meusStatus ? [meusStatus] : []), ...outrosGrupos].flat();
  const indice = visiveis.findIndex((s) => s.id === atual);
  const s = visiveis[indice];
  const idAberto = s?.id;
  const donoAberto = s?.motoristaId;
  const tipoAberto = s?.tipo;
  const grupoAberto = grupos.find((grupo) => grupo[0].motoristaId === donoAberto) ?? [];
  const indiceNoGrupo = grupoAberto.findIndex((status) => status.id === idAberto);
  const barras = useRef<HTMLDivElement>(null);
  useEffect(() => {
    progressoImagem.current = 0;
    setProgressoStatus(0);
    setImagemPronta(false);
    setPausadoPorToque(false);
    const ativa = barras.current?.querySelector<HTMLElement>('[aria-current="true"]');
    if (ativa && barras.current) barras.current.scrollLeft = Math.max(0, ativa.offsetLeft - barras.current.offsetLeft - barras.current.clientWidth / 2);
  }, [idAberto]);
  useEffect(() => {
    if (!idAberto || !tipoAberto?.startsWith("image/") || !imagemPronta || pausadoPorToque || vendoCurtidas || vendoVisualizacoes) return;
    let anterior = Date.now();
    const timer = window.setInterval(() => {
      const agora = Date.now();
      if (!document.hidden) progressoImagem.current += Math.min(250, agora - anterior) / 5000;
      anterior = agora;
      setProgressoStatus(Math.min(1, progressoImagem.current));
      if (progressoImagem.current >= 1) { clearInterval(timer); avancarStatus.current(); }
    }, 100);
    return () => clearInterval(timer);
  }, [idAberto, tipoAberto, imagemPronta, pausadoPorToque, vendoCurtidas, vendoVisualizacoes]);
  useEffect(() => {
    if (!idAberto || !motoristaId || !donoAberto) return;
    if (donoAberto === motoristaId) { void carregar(); return; }
    // Somente ao abrir, não ao carregar a imagem da faixa de status.
    void fetch("/api/social/visualizacoes", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statusId: idAberto }),
    }).catch(() => {});
  }, [idAberto, donoAberto, motoristaId]);
  function mover(delta: number) {
    setVendoCurtidas(false);
    setVendoVisualizacoes(false);
    setAtual(visiveis[indice + delta]?.id ?? null);
  }
  avancarStatus.current = () => mover(1);
  useEffect(() => {
    if (atual === null) { setVendoCurtidas(false); setVendoVisualizacoes(false); }
  }, [atual]);
  useEffect(() => {
    if (atual === null && !arquivo) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape" && !ocupado) {
        if (vendoCurtidas) { setVendoCurtidas(false); return; }
        if (vendoVisualizacoes) { setVendoVisualizacoes(false); return; }
        setAtual(null); setArquivo(null);
      }
    }
    window.addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = overflow; window.removeEventListener("keydown", tecla); };
  }, [atual, arquivo, ocupado, vendoCurtidas, vendoVisualizacoes]);
  async function publicar() {
    if (!arquivo || ocupado) return;
    setOcupado(true); setErro("");
    const controller = new AbortController();
    preparo.current = controller;
    try {
      const midia = arquivo.type.startsWith("video/")
        ? await prepararVideoStatus(arquivo, setProgressoVideo, controller.signal)
        : await prepararImagemStatus(arquivo);
      const form = new FormData(); form.set("midia", midia); form.set("confirmado", "sim");
      const r = await fetch("/api/social", { method: "POST", body: form, signal: controller.signal });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro);
      setArquivo(null); await carregar();
    } catch (e) { if (!controller.signal.aborted) setErro(e instanceof Error ? e.message : "Não foi possível publicar."); }
    finally { preparo.current = null; setProgressoVideo(null); setOcupado(false); }
  }
  async function apagar() {
    if (!s || ocupado || !window.confirm("Apagar este status para todos?")) return;
    setOcupado(true); setErro("");
    try {
      const r = await fetch(`/api/social/media/${s.id}`, { method: "DELETE" });
      if (!r.ok) throw new Error();
      setAtual(null); await carregar();
    } catch { setErro("Não foi possível apagar. Tente novamente."); }
    finally { setOcupado(false); }
  }
  /** ❤️ no status de alguém: uma curtida por pessoa; tocar de novo descurte. */
  async function curtir() {
    if (!s || curtindo || s.motoristaId === motoristaId) return;
    setCurtindo(true); setErro("");
    try {
      const r = await fetch("/api/social/curtidas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ statusId: s.id }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro);
      const curtiu = !!d.curtiu;
      setLista((prev) => prev.map((x) => (x.id === s.id ? { ...x, curtiu } : x)));
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível curtir agora."); }
    finally { setCurtindo(false); }
  }
  function escolherArquivo() { setErro(""); input.current?.click(); }
  const cartao = "relative h-40 w-24 shrink-0 snap-start overflow-hidden rounded-2xl bg-[#102733] text-left sm:h-48 sm:w-28";
  const avatar = "grid h-11 w-11 overflow-hidden rounded-full border-[3px] border-ciano bg-[#071A28] p-0.5 shadow-md";
  function miniatura(status: Status) {
    const src = `/api/social/media/${status.id}`;
    if (status.tipo.startsWith("audio/")) return <span className="absolute inset-0 grid place-items-center bg-[#102733] text-ciano/70"><Volume2 size={32} aria-hidden /></span>;
    return status.tipo.startsWith("video/")
      ? <video src={`${src}#t=0.1`} muted playsInline preload="metadata" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
      : <img src={src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />;
  }
  return <section aria-label="Status dos usuários" className="bg-[linear-gradient(180deg,#001D2B_0%,#000D16_100%)] px-3 pb-7 pt-2 text-white sm:px-4">
    <div className="mb-4 flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-xl font-bold sm:text-2xl"><CircleDashed className="text-ciano" size={24} strokeWidth={3} />Status</h2>
      <span className="flex items-center gap-1.5 whitespace-nowrap text-[11px] text-gelo/70 sm:text-sm"><Clock3 size={15} />Visível por 24 horas</span>
    </div>
    {motoristaId && <p className="mb-2 text-xs text-gelo/70">Ao abrir um status, quem publicou pode ver seu nome.</p>}
    <div className="flex snap-x snap-mandatory items-start gap-3 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-5" aria-label="Arraste para ver os status">
      <div className={cartao}>
        <button type="button" className="absolute inset-0 w-full text-left disabled:opacity-60" disabled={!motoristaId} aria-label={meusStatus ? "Ver meu status" : "Adicionar meu status"} onClick={() => meusStatus ? setAtual(meusStatus[0].id) : escolherArquivo()}>
          {meusStatus && miniatura(meusStatus[meusStatus.length - 1])}
          <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/25" />
          <span className={`absolute left-2 top-2 ${avatar}`}>
            {fotoPerfil ? <img src={fotoPerfil} alt="" className="h-full w-full rounded-full object-cover" /> : <UserRound size={24} className="m-auto text-gelo/70" />}
          </span>
          <span className="absolute bottom-2 left-2 right-2 text-xs font-bold leading-tight text-white sm:text-sm">Meu status</span>
        </button>
        <button type="button" onClick={escolherArquivo} disabled={!motoristaId} aria-label="Adicionar foto, vídeo ou áudio ao meu status" className="absolute left-9 top-9 grid h-6 w-6 place-items-center rounded-full border-2 border-[#001D2B] bg-ciano text-[#071A28] shadow-md"><Plus size={16} strokeWidth={3} /></button>
      </div>
      {outrosGrupos.map((grupo) => {
        const perfil = grupo[grupo.length - 1];
        return <button type="button" key={perfil.motoristaId} aria-label={`Ver status de ${perfil.nome}`} onClick={() => { setErro(""); setAtual(grupo[0].id); }} className={cartao}>
          {miniatura(perfil)}
          <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/25" />
          <span className={`absolute left-2 top-2 ${avatar}`}>{perfil.fotoVersao ? <img alt="" src={`/api/social/media/${perfil.motoristaId}?perfil=1&v=${encodeURIComponent(perfil.fotoVersao)}`} className="h-full w-full rounded-full object-cover" loading="lazy" /> : <span className="m-auto text-lg font-bold text-gelo">{perfil.nome.charAt(0).toUpperCase()}</span>}</span>
          <span className="absolute bottom-2 left-2 right-2 line-clamp-2 break-words text-xs font-bold leading-tight text-white sm:text-sm">{perfil.nome}</span>
        </button>;
      })}
    </div>
    {!motoristaId && <p className="text-xs text-white/60">Crie seu cadastro para publicar e ver os status.</p>}
    {motoristaId && !visiveis.length && <p className="text-xs text-white/60">Nenhum status ainda. Compartilhe um momento!</p>}
    {erro && !arquivo && !s && <p role="alert" className="mt-2 text-sm text-red-300">{erro} <button onClick={() => void carregar()} className="underline">Atualizar</button></p>}
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/mpeg,audio/mp4,audio/x-m4a,audio/m4a,audio/wav,audio/x-wav,audio/wave,audio/ogg,audio/opus,audio/webm,.mp3,.m4a,.wav,.ogg,.opus" className="hidden" onChange={(e) => {
      const selecionado = e.target.files?.[0]; e.target.value = "";
      if (!selecionado) return;
      const tipo = tipoAudioArquivo(selecionado.name, selecionado.type);
      const f = tipo === selecionado.type ? selecionado : new File([selecionado], selecionado.name, { type: tipo, lastModified: selecionado.lastModified });
      if (f.size > LIMITE_ARQUIVO_STATUS) { setErro("Escolha um arquivo de até 50 MB."); return; }
      if (f.type.startsWith("audio/") && f.size > LIMITE_MIDIA_STATUS) { setErro("Escolha um áudio de até 3 MB."); return; }
      setArquivo(f);
    }} />
    {arquivo && <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Confirmar compartilhamento">
      <div className="w-full max-w-md rounded-3xl bg-[#102733] p-5">
        <h2 className="text-xl font-bold">Compartilhar com todos?</h2>
        <p className="my-3 text-sm text-white/80">Esta foto, vídeo ou áudio será compartilhado com todos os usuários do CopaLinks por 24 horas. Verifique se não há informações pessoais ou pessoas que não autorizaram aparecer. Tem certeza que deseja publicar?</p>
        {imagemStatus(arquivo.type) && arquivo.size > LIMITE_MIDIA_STATUS && <p className="my-2 text-sm text-gelo/80">A foto será reduzida automaticamente para poder ser enviada.</p>}
        {arquivo.type.startsWith("video/") && <p className="my-2 text-sm text-gelo/80">Serão publicados até os primeiros 30 segundos. Vídeos maiores serão preparados neste aparelho e reduzidos para até 3 MB.</p>}
        {progressoVideo !== null && <p role="status" className="my-2 text-sm text-ciano">Preparando vídeo: {progressoVideo}% · mantenha o app aberto</p>}
        {preview && (arquivo.type.startsWith("audio/") ? <audio src={preview} controls preload="metadata" className="w-full" /> : arquivo.type.startsWith("video/") ? <video src={preview} controls playsInline className="max-h-[35dvh] w-full rounded-xl" /> : <img src={preview} alt="Prévia do status" className="max-h-[35dvh] w-full rounded-xl object-contain" />)}
        {erro && <p role="alert" className="my-3 text-sm text-red-300">{erro}</p>}
        <div className="mt-4 flex justify-end gap-2"><button disabled={ocupado} onClick={() => setArquivo(null)} className={botao}>Cancelar</button><button disabled={ocupado} onClick={() => void publicar()} className={`${botao} bg-ciano text-[#071A28]`}>{ocupado ? "Publicando…" : "Sim, compartilhar"}</button></div>
      </div>
    </div>}
    {s && <div className="fixed inset-0 z-[100] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={`Status de ${s.nome}`} onKeyDown={(e) => { if (e.key === "ArrowRight") mover(1); if (e.key === "ArrowLeft") mover(-1); }}>
      <header className="shrink-0 bg-black px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div ref={barras} className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label={`Publicações de ${s.nome}`}>
          {grupoAberto.map((publicacao, i) => <button key={publicacao.id} type="button" aria-label={`Ver status ${i + 1} de ${grupoAberto.length}`} aria-current={publicacao.id === s.id ? "true" : undefined} onClick={() => { setVendoCurtidas(false); setVendoVisualizacoes(false); setAtual(publicacao.id); }} className="flex h-6 min-w-3 flex-1 items-center">
            <span className="h-1 w-full overflow-hidden rounded-full bg-white/35"><span className="block h-full bg-white" style={{ width: `${i < indiceNoGrupo ? 100 : i === indiceNoGrupo ? progressoStatus * 100 : 0}%` }} /></span>
          </button>)}
        </div>
        <div className="flex items-center gap-2">
          <button autoFocus aria-label="Fechar status" onClick={() => setAtual(null)} className="grid h-11 w-11 shrink-0 place-items-center"><ChevronLeft size={27} /></button>
          <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-white bg-[#102733]">
            {(s.motoristaId === motoristaId ? fotoPerfil : s.fotoVersao ? `/api/social/media/${s.motoristaId}?perfil=1&v=${encodeURIComponent(s.fotoVersao)}` : null) ? <img alt="" className="h-full w-full object-cover" src={(s.motoristaId === motoristaId ? fotoPerfil : `/api/social/media/${s.motoristaId}?perfil=1&v=${encodeURIComponent(s.fotoVersao ?? "")}`) ?? ""} /> : <span className="text-lg font-bold">{s.nome.charAt(0).toUpperCase()}</span>}
          </span>
          <div className="min-w-0 flex-1"><p className="truncate font-bold">{s.nome}</p><p className="text-xs text-white/70">{new Date(s.criadoEm).toLocaleString("pt-BR")}</p></div>
          {s.motoristaId === motoristaId && <button disabled={ocupado} onClick={() => void apagar()} aria-label="Apagar meu status" className="grid h-11 w-11 place-items-center"><Trash2 size={20} /></button>}
        </div>
      </header>
      <div className="relative flex min-h-0 flex-1 items-center justify-center" onTouchStart={(e) => { toque.current = e.touches[0].clientX; if (s.tipo.startsWith("image/")) setPausadoPorToque(true); }} onTouchEnd={(e) => { setPausadoPorToque(false); if (toque.current !== null) { const d = e.changedTouches[0].clientX - toque.current; if (Math.abs(d) > 55) mover(d < 0 ? 1 : -1); } toque.current = null; }} onTouchCancel={() => { toque.current = null; setPausadoPorToque(false); }}>
        {s.tipo.startsWith("audio/") ? <PlayerAudioStatus key={s.id} src={`/api/social/media/${s.id}`} onProgress={setProgressoStatus} /> : s.tipo.startsWith("video/") ? <video key={s.id} src={`/api/social/media/${s.id}`} controls autoPlay playsInline className="h-full w-full object-contain" onTimeUpdate={(e) => { const video = e.currentTarget; if (Number.isFinite(video.duration) && video.duration > 0) setProgressoStatus(Math.min(1, video.currentTime / video.duration)); }} onEnded={() => mover(1)} /> : <img key={s.id} src={`/api/social/media/${s.id}`} alt={`Status de ${s.nome}`} onLoad={() => setImagemPronta(true)} className="h-full w-full object-contain" />}
        <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2">
          {s.motoristaId === motoristaId ? (
            <>
              <button type="button" onClick={() => { void carregar(); setVendoVisualizacoes(true); }} aria-label="Ver quem visualizou meu status" className="flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-2 text-sm font-bold text-white backdrop-blur">
                <Eye size={19} className="text-ciano" aria-hidden /><span>{s.visualizacoes ?? "—"}</span>
              </button>
              <button type="button" onClick={() => setVendoCurtidas(true)} aria-label="Ver quem curtiu meu status" className="flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-2 text-sm font-bold text-white backdrop-blur">
                <Heart size={19} className="text-red-500" fill="currentColor" strokeWidth={2.5} />
                <span>{s.curtidas ?? 0}</span>
              </button>
            </>
          ) : (
            <button type="button" onClick={() => void curtir()} disabled={curtindo} aria-label={s.curtiu ? "Remover curtida do status" : "Curtir este status"} title={s.curtiu ? "Remover curtida" : "Curtir este status"} className="grid h-12 w-12 place-items-center rounded-full bg-black/55 backdrop-blur">
              <Heart size={24} strokeWidth={2.5} className={s.curtiu ? "text-red-500" : "text-white"} fill={s.curtiu ? "currentColor" : "none"} />
            </button>
          )}
        </div>
      </div>
      {erro && <p role="alert" className="p-2 text-red-300">{erro}</p>}
      <div className="flex items-center justify-between p-4"><button className={botao} aria-label="Status anterior" disabled={indice === 0} onClick={() => mover(-1)}><ChevronLeft /></button><span className="text-sm">{indice + 1} / {visiveis.length} · Arraste para o lado</span><button className={botao} aria-label="Próximo status" onClick={() => mover(1)}><ChevronRight /></button></div>
    </div>}
    {vendoVisualizacoes && s && s.motoristaId === motoristaId && <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/70 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Visualizações do meu status" onClick={() => setVendoVisualizacoes(false)}>
      <div className="w-full max-w-md rounded-3xl bg-[#102733] p-5 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Eye size={20} className="text-ciano" aria-hidden />Visualizações ({s.visualizacoes ?? "—"})</h2>
          <button type="button" aria-label="Fechar lista de visualizações" onClick={() => setVendoVisualizacoes(false)} className="p-2"><X size={20} /></button>
        </div>
        {s.visualizacoes == null ? <p className="mt-3 text-sm text-white/70">Não foi possível carregar as visualizações. Tente novamente.</p> : (s.visualizadores ?? []).length ? <ul className="mt-3 max-h-[50dvh] space-y-2 overflow-y-auto pr-1">
          {(s.visualizadores ?? []).map((v) => <li key={v.motoristaId} className="flex items-center gap-2 text-sm">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ciano/20 text-base font-bold text-ciano">{v.nome.charAt(0).toUpperCase()}</span>
            <span className="truncate">{v.nome}</span>
          </li>)}
        </ul> : <p className="mt-3 text-sm text-white/70">Ninguém visualizou ainda.</p>}
        <p className="mt-3 text-xs text-white/60">Contamos visualizações a partir da ativação deste recurso.</p>
      </div>
    </div>}
    {vendoCurtidas && s && s.motoristaId === motoristaId && <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/70 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Curtidas do meu status" onClick={() => setVendoCurtidas(false)}>
      <div className="w-full max-w-md rounded-3xl bg-[#102733] p-5 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Heart size={20} className="text-red-500" fill="currentColor" strokeWidth={2.5} />Curtidas ({s.curtidas ?? 0})</h2>
          <button type="button" aria-label="Fechar lista de curtidas" onClick={() => setVendoCurtidas(false)} className="p-2"><X size={20} /></button>
        </div>
        {(s.curtidores ?? []).length ? <ul className="mt-3 max-h-[50dvh] space-y-2 overflow-y-auto pr-1">
          {(s.curtidores ?? []).map((c) => <li key={c.motoristaId} className="flex items-center gap-2 text-sm">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ciano/20 text-base font-bold text-ciano">{c.nome.charAt(0).toUpperCase()}</span>
            <span className="truncate">{c.nome}</span>
            <Heart size={15} className="ml-auto shrink-0 text-red-500" fill="currentColor" />
          </li>)}
        </ul> : <p className="mt-3 text-sm text-white/70">Ninguém curtiu ainda. Assim que alguém curtir, o nome aparece aqui.</p>}
      </div>
    </div>}
  </section>;
}
