"use client";
import type { ReactNode } from "react";
import StatusUsuarios from "./StatusUsuarios";
import { LOGO } from "@/lib/logo";
export const BANNER_PADRAO = "/images/banner-natal-copalinks.png?v=1";
/** Banners privados legados não são publicados nem usados como avatar. */
export default function BannerCaminhao({ motoristaId, nome, children }: { motoristaId: number | null; nome?: string | null; children: ReactNode }) {
  return <div className="relative -mx-3 -mt-3 bg-[#071A28]">
    <div className="relative aspect-[1771/762]">
      <img src={BANNER_PADRAO} alt="" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
      <div aria-hidden="true" className="neve-banner pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 24 }, (_, i) => <span key={i} className="neve-floco" style={{ left: `${(i * 37 + 3) % 100}%`, width: `${3 + i % 4}px`, height: `${3 + i % 4}px`, animationDuration: `${5 + (i % 5)}s`, animationDelay: `-${(i * 1.7) % 9}s` }} />)}
      </div>
      <div className="absolute inset-x-0 top-0 px-3 pt-3">{children}</div>
    </div>
    <div className="flex items-center gap-2 px-3 py-2"><img src={LOGO.src} alt="CopaLinks" className="h-7 w-auto" /><span className="font-bold text-white">Olá{nome ? `, ${nome}!` : "!"}</span></div>
    <StatusUsuarios motoristaId={motoristaId} />
  </div>;
}
