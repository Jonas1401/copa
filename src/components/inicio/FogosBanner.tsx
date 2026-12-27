/** Fogos silenciosos em camadas, distribuídos apenas nas laterais do céu. */
const FOGOS = [
  { x: 278, y: 83, cor: "#ffca76", raio: 64, atraso: "0s", pontas: 28 },
  { x: 733, y: 77, cor: "#65d9ff", raio: 59, atraso: "-4s", pontas: 26 },
  { x: 330, y: 72, cor: "#ffb7ce", raio: 42, atraso: "-8s", pontas: 22 },
  { x: 680, y: 88, cor: "#a5f2bf", raio: 35, atraso: "-12s", pontas: 20 },
  { x: 250, y: 96, cor: "#ffc1ee", raio: 54, atraso: "-16s", pontas: 24 },
  { x: 765, y: 85, cor: "#ffd47b", raio: 47, atraso: "-20s", pontas: 24 },
] as const;

export default function FogosBanner() {
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 1000 430" preserveAspectRatio="none" className="fogos-banner pointer-events-none absolute inset-0 h-full w-full overflow-hidden">
    <defs>
      {FOGOS.map((f, i) => <radialGradient key={i} id={`fogos-halo-${i}`}>
        <stop offset="0%" stopColor={f.cor} stopOpacity="0.5" />
        <stop offset="100%" stopColor={f.cor} stopOpacity="0" />
      </radialGradient>)}
    </defs>
    {FOGOS.map(({ x, y, cor, raio, atraso, pontas }, indice) => <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
      <circle className="fogos-reflexo" cx="0" cy="0" r={raio * 1.65} fill={`url(#fogos-halo-${indice})`} style={{ animationDelay: atraso }} />
      <g className="fogos-foguete" style={{ animationDelay: atraso }}>
        <path d="M 0 1 Q -2 14 0 25 Q 2 14 0 1" fill={cor} opacity="0.6" />
        <circle r="1.8" fill="#fff" />
      </g>
      <g className="fogos-explosao" style={{ animationDelay: atraso }}>
        {Array.from({ length: pontas }, (_, i) => {
          const angulo = 2 * Math.PI * i / pontas;
          const comprimento = raio * (0.7 + ((i * 7) % 11) / 36);
          const dx = Math.cos(angulo) * comprimento;
          const dy = Math.sin(angulo) * comprimento;
          const queda = 3 + (i % 4) * 2;
          return <g key={i}>
            <path d={`M ${dx * 0.2} ${dy * 0.2} Q ${dx * 0.7} ${dy * 0.7} ${dx} ${dy + queda}`} fill="none" stroke={cor} strokeWidth={i % 3 === 0 ? 1.25 : 0.75} strokeOpacity={i % 2 ? 0.7 : 0.9} strokeLinecap="round" />
            <circle cx={dx} cy={dy + queda} r={i % 3 === 0 ? 1.5 : 0.9} fill={i % 4 === 0 ? "#fff" : cor} opacity="0.9" />
            {i % 2 === 0 && <circle cx={dx * 0.73} cy={dy * 0.73 + queda * 0.6} r="0.65" fill="#fff" opacity="0.7" />}
          </g>;
        })}
        <circle className="fogos-centro" r="4" fill="#fff" />
      </g>
    </g>)}
  </svg>;
}
