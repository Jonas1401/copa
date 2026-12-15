"use client";
import { useEffect, useState } from "react";
export default function FotoPerfil() {
  const [foto, setFoto] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function carregar() {
    const r = await fetch("/api/social/perfil", { cache: "no-store" });
    if (!r.ok) throw new Error();
    setFoto((await r.json()).foto);
  }
  useEffect(() => { void carregar().catch(() => setErro("Não foi possível carregar a foto.")); }, []);
  async function enviar(f?: File) {
    if (!f) return;
    setOcupado(true); setErro("");
    try {
      if (f.size > 3 * 1024 * 1024) throw new Error("Máximo de 3 MB.");
      const form = new FormData(); form.set("foto", f);
      const r = await fetch("/api/social/perfil", { method: "POST", body: form });
      const d = await r.json(); if (!r.ok) throw new Error(d.erro);
      await carregar();
      window.dispatchEvent(new Event("copalinks:perfil-atualizado"));
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível salvar a foto."); }
    finally { setOcupado(false); }
  }
  return <div className="mb-4 text-sm text-white">
    <h2 className="mb-2 font-bold">Perfil</h2>
    <div className="flex items-center gap-3">{foto ? <img src={foto} alt="Sua foto de perfil" className="h-14 w-14 rounded-full object-cover" /> : <span className="grid h-14 w-14 place-items-center rounded-full bg-white/10 text-xl">👤</span>}
      <label className={`cursor-pointer text-ciano ${ocupado ? "opacity-50" : ""}`}>{ocupado ? "Salvando…" : "Escolher foto"}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={ocupado} onChange={(e) => { void enviar(e.target.files?.[0]); e.target.value = ""; }} /></label>
    </div><p className="mt-2 text-xs text-white/60">A foto identifica você nos status. Não será publicada como status. Até 3 MB.</p>
    {erro && <p role="alert" className="mt-2 text-xs text-red-300">{erro}</p>}
  </div>;
}
