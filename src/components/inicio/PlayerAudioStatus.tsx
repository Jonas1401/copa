"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2 } from "lucide-react";
import { tempoAudio } from "@/lib/status-audio";

/** Um único elemento de áudio: o analisador é opcional e nunca baixa outra cópia. */
export default function PlayerAudioStatus({ src, onProgress }: { src: string; onProgress?: (progresso: number) => void }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const contextoRef = useRef<AudioContext | null>(null);
  const analisadorRef = useRef<AnalyserNode | null>(null);
  const barrasRef = useRef<HTMLDivElement>(null);
  const [tocando, setTocando] = useState(false);
  const [tempo, setTempo] = useState(0);
  const [duracao, setDuracao] = useState(0);
  const [erro, setErro] = useState("");

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      audio?.pause();
      const contexto = contextoRef.current;
      contextoRef.current = null;
      analisadorRef.current = null;
      if (contexto && contexto.state !== "closed") void contexto.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!tocando) return;
    let frame = 0;
    const barras = barrasRef.current;
    const atualizar = (agora: number) => {
      const analisador = analisadorRef.current;
      const dados = analisador ? new Uint8Array(analisador.frequencyBinCount) : null;
      if (analisador && dados) analisador.getByteFrequencyData(dados);
      barrasRef.current?.querySelectorAll<HTMLElement>("[data-onda]").forEach((barra, i) => {
        // Se o navegador não oferecer análise, a animação é apenas ilustrativa.
        const valor = dados ? dados[Math.min(dados.length - 1, Math.floor(i * dados.length / 48))] / 255 : (Math.sin(agora / 220 + i * 1.7) + 1) / 2;
        barra.style.transform = `scaleY(${0.2 + valor * 0.8})`;
      });
      frame = requestAnimationFrame(atualizar);
    };
    frame = requestAnimationFrame(atualizar);
    return () => {
      cancelAnimationFrame(frame);
      barras?.querySelectorAll<HTMLElement>("[data-onda]").forEach((barra) => { barra.style.transform = "scaleY(0.35)"; });
    };
  }, [tocando]);

  async function alternar() {
    const audio = audioRef.current;
    if (!audio) return;
    setErro("");
    if (!audio.paused) { audio.pause(); return; }
    if (audio.ended || (Number.isFinite(audio.duration) && audio.currentTime >= audio.duration)) audio.currentTime = 0;
    // A API de áudio pode não existir ou ser bloqueada; o player nativo continua funcionando.
    try {
      const Construtor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!contextoRef.current && Construtor) {
        const contexto = new Construtor();
        contextoRef.current = contexto;
        const fonte = contexto.createMediaElementSource(audio);
        try {
          const analisador = contexto.createAnalyser();
          analisador.fftSize = 128;
          fonte.connect(analisador);
          analisador.connect(contexto.destination);
          analisadorRef.current = analisador;
        } catch {
          // Após criar a fonte, ela precisa continuar conectada para haver som.
          fonte.disconnect();
          fonte.connect(contexto.destination);
        }
      }
      if (contextoRef.current?.state === "suspended") await contextoRef.current.resume();
    } catch { /* Segue com reprodução normal quando a análise não está disponível. */ }
    try { await audio.play(); } catch { setErro("Não foi possível reproduzir este áudio neste aparelho."); }
  }

  return <div className="mx-4 w-full max-w-md rounded-3xl bg-[#001d2b] p-5 text-gelo shadow-xl" onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
    <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Status com áudio</h2><Volume2 size={22} className="text-ciano" aria-hidden /></div>
    <audio ref={audioRef} src={src} preload="metadata" onPlay={() => setTocando(true)} onPause={() => setTocando(false)} onEnded={() => setTocando(false)} onTimeUpdate={(e) => { const audio = e.currentTarget; setTempo(audio.currentTime); if (Number.isFinite(audio.duration) && audio.duration > 0) onProgress?.(Math.min(1, audio.currentTime / audio.duration)); }} onDurationChange={(e) => setDuracao(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)} onError={() => setErro("Não foi possível carregar este áudio neste aparelho.")} />
    <div className="mt-5 flex items-center gap-4">
      <button type="button" onClick={() => void alternar()} aria-label={tocando ? "Pausar áudio" : tempo > 0 && duracao > 0 && tempo >= duracao ? "Reiniciar áudio" : "Reproduzir áudio"} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gelo text-[#001d2b]"><span aria-hidden>{tocando ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}</span></button>
      <div ref={barrasRef} aria-hidden="true" className="flex h-16 flex-1 items-center justify-between gap-1 overflow-hidden motion-reduce:hidden">
        {Array.from({ length: 32 }, (_, i) => <span key={i} data-onda className={`h-full min-w-[3px] flex-1 rounded-full ${duracao > 0 && i / 32 < tempo / duracao ? "bg-ciano" : "bg-ciano/35"}`} style={{ transform: "scaleY(0.35)" }} />)}
      </div>
    </div>
    <input type="range" aria-label="Progresso do áudio" min={0} max={duracao || 0} step="0.1" value={Math.min(tempo, duracao || 0)} disabled={!duracao} onChange={(e) => { const t = Number(e.target.value); if (audioRef.current) audioRef.current.currentTime = t; setTempo(t); }} className="mt-4 w-full accent-ciano" />
    <div className="mt-1 flex justify-between text-sm text-gelo/75"><span>{tocando ? "Reproduzindo" : "Pausado"}</span><span>{tempoAudio(tempo)} / {tempoAudio(duracao)}</span></div>
    {erro && <p role="alert" className="mt-3 text-sm text-red-300">{erro}</p>}
  </div>;
}
