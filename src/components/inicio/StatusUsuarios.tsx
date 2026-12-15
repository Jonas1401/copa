"use client";
import { useEffect, useRef, useState } from "react";
import { Plus, X, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";

type Status = { id: number; motoristaId: number; nome: string; tipo: string; criadoEm: string; expiraEm: string; fotoVersao: string | null };
const botao = "rounded-full border border-white/20 px-4 py-2 text-sm font-bold disabled:opacity-50";
export default function StatusUsuarios({ motoristaId }: { motoristaId: number | null }) {
  const [lista, setLista] = useState<Status[]>([]);
  const [atual, setAtual] = useState<number | null>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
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
    const timer = setInterval(() => { void carregar(); }, 30_000);
    return () => clearInterval(timer);
  }, [motoristaId]);
  useEffect(() => {
    if (!arquivo) { setPreview(""); return; }
    const url = URL.createObjectURL(arquivo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);
  const visiveis = lista.filter((s) => new Date(s.expiraEm).getTime() > Date.now());
  const indice = visiveis.findIndex((s) => s.id === atual);
  const s = visiveis[indice];
  function mover(delta: number) {
    setAtual(visiveis[indice + delta]?.id ?? null);
  }
  useEffect(() => {
    if (atual === null && !arquivo) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape" && !ocupado) { setAtual(null); setArquivo(null); }
    }
    window.addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = overflow; window.removeEventListener("keydown", tecla); };
  }, [atual, arquivo, ocupado]);
  async function publicar() {
    if (!arquivo || ocupado) return;
    setOcupado(true); setErro("");
    try {
      const form = new FormData(); form.set("midia", arquivo); form.set("confirmado", "sim");
      const r = await fetch("/api/social", { method: "POST", body: form });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro);
      setArquivo(null); await carregar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível publicar."); }
    finally { setOcupado(false); }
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
  return <section aria-label="Status dos usuários" className="px-3 pb-7 pt-3 text-white">
    <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Status</h2><span className="text-xs text-white/60">Visível por 24 horas</span></div>
    <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2" aria-label="Arraste para ver os status">
      <button className="relative flex h-48 w-32 shrink-0 snap-start flex-col items-center justify-center gap-3 rounded-3xl border border-ciano/30 bg-[#102733]" disabled={!motoristaId} onClick={() => { setErro(""); input.current?.click(); }}>
        <span className="grid h-14 w-14 place-items-center rounded-full bg-ciano text-[#071A28]"><Plus /></span><span className="text-sm font-bold">Meu status</span><span className="px-2 text-xs text-white/60">Adicionar foto ou vídeo</span>
      </button>
      {visiveis.map((st) => <button key={st.id} onClick={() => { setErro(""); setAtual(st.id); }} className="relative h-48 w-32 shrink-0 snap-start overflow-hidden rounded-3xl bg-[#102733] text-left">
        {st.tipo.startsWith("video/") ? <video src={`/api/social/media/${st.id}#t=0.1`} preload="metadata" muted playsInline className="h-full w-full object-cover" /> : <img src={`/api/social/media/${st.id}`} alt={`Status de ${st.nome}`} className="h-full w-full object-cover" loading="lazy" />}
        <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/20" />
        <span className="absolute left-2 top-2 grid h-11 w-11 place-items-center overflow-hidden rounded-full border-[3px] border-ciano bg-[#071A28] font-bold">{st.fotoVersao ? <img alt="" src={`/api/social/media/${st.motoristaId}?perfil=1&v=${encodeURIComponent(st.fotoVersao)}`} className="h-full w-full object-cover" /> : st.nome.charAt(0)}</span>
        <span className="absolute inset-x-3 bottom-3 line-clamp-2 text-sm font-bold">{st.motoristaId === motoristaId ? "Meu status" : st.nome}{st.tipo.startsWith("video/") && <span className="block text-xs font-normal">Vídeo</span>}</span>
      </button>)}
    </div>
    {!motoristaId && <p className="text-xs text-white/60">Crie seu cadastro para publicar e ver os status.</p>}
    {motoristaId && !visiveis.length && <p className="text-xs text-white/60">Nenhum status ainda. Compartilhe um momento!</p>}
    {erro && !arquivo && !s && <p role="alert" className="mt-2 text-sm text-red-300">{erro} <button onClick={() => void carregar()} className="underline">Atualizar</button></p>}
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" className="hidden" onChange={(e) => {
      const f = e.target.files?.[0]; e.target.value = "";
      if (!f) return;
      if (f.size > 3 * 1024 * 1024) { setErro("Escolha um arquivo de até 3 MB."); return; }
      setArquivo(f);
    }} />
    {arquivo && <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Confirmar compartilhamento">
      <div className="w-full max-w-md rounded-3xl bg-[#102733] p-5">
        <h2 className="text-xl font-bold">Compartilhar com todos?</h2>
        <p className="my-3 text-sm text-white/80">Esta foto ou vídeo será compartilhada com todos os usuários do CopaLinks por 24 horas. Verifique se não há informações pessoais ou pessoas que não autorizaram aparecer. Tem certeza que deseja publicar?</p>
        {preview && (arquivo.type.startsWith("video/") ? <video src={preview} controls playsInline className="max-h-[35dvh] w-full rounded-xl" /> : <img src={preview} alt="Prévia do status" className="max-h-[35dvh] w-full rounded-xl object-contain" />)}
        {erro && <p role="alert" className="my-3 text-sm text-red-300">{erro}</p>}
        <div className="mt-4 flex justify-end gap-2"><button disabled={ocupado} onClick={() => setArquivo(null)} className={botao}>Cancelar</button><button disabled={ocupado} onClick={() => void publicar()} className={`${botao} bg-ciano text-[#071A28]`}>{ocupado ? "Publicando…" : "Sim, compartilhar"}</button></div>
      </div>
    </div>}
    {s && <div className="fixed inset-0 z-[100] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={`Status de ${s.nome}`} onKeyDown={(e) => { if (e.key === "ArrowRight") mover(1); if (e.key === "ArrowLeft") mover(-1); }}>
      <div className="flex items-center gap-3 p-4"><div className="flex-1"><p className="font-bold">{s.nome}</p><p className="text-xs text-white/60">{new Date(s.criadoEm).toLocaleString("pt-BR")}</p></div>{s.motoristaId === motoristaId && <button disabled={ocupado} onClick={() => void apagar()} aria-label="Apagar meu status" className="p-3"><Trash2 size={20} /></button>}<button autoFocus aria-label="Fechar status" onClick={() => setAtual(null)} className="p-3"><X /></button></div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center" onTouchStart={(e) => { toque.current = e.touches[0].clientX; }} onTouchEnd={(e) => { if (toque.current !== null) { const d = e.changedTouches[0].clientX - toque.current; if (Math.abs(d) > 55) mover(d < 0 ? 1 : -1); } toque.current = null; }}>
        {s.tipo.startsWith("video/") ? <video key={s.id} src={`/api/social/media/${s.id}`} controls autoPlay playsInline className="h-full w-full object-contain" onEnded={() => mover(1)} /> : <img src={`/api/social/media/${s.id}`} alt={`Status de ${s.nome}`} className="h-full w-full object-contain" />}
      </div>
      {erro && <p role="alert" className="p-2 text-red-300">{erro}</p>}
      <div className="flex items-center justify-between p-4"><button className={botao} aria-label="Status anterior" disabled={indice === 0} onClick={() => mover(-1)}><ChevronLeft /></button><span className="text-sm">{indice + 1} / {visiveis.length} · Arraste para o lado</span><button className={botao} aria-label="Próximo status" onClick={() => mover(1)}><ChevronRight /></button></div>
    </div>}
  </section>;
}
