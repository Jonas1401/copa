/** Decoração silenciosa: três fogos alternados, apenas no céu do banner. */
const FOGOS = [
  { x: 275, y: 88, cor: "#ffcd73", raio: 48, atraso: "0s", pontas: 12 },
  { x: 725, y: 76, cor: "#48d5f5", raio: 42, atraso: "-4s", pontas: 10 },
  { x: 325, y: 82, cor: "#f6a7ce", raio: 33, atraso: "-8s", pontas: 8 },
] as const;

export default function FogosBanner() {
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 1000 430" preserveAspectRatio="none" className="fogos-banner pointer-events-none absolute inset-0 h-full w-full overflow-hidden">
    {FOGOS.map(({ x, y, cor, raio, atraso, pontas }) => <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
      <circle className="fogos-reflexo" cx="0" cy="0" r={raio * 1.2} fill={cor} style={{ animationDelay: atraso }} />
      <g className="fogos-foguete" style={{ animationDelay: atraso }}>
        <path d="M 0 0 L -2 17 L 2 17 Z" fill={cor} opacity="0.85" />
        <circle r="2.5" fill="#fff" />
      </g>
      <g className="fogos-explosao" style={{ animationDelay: atraso }}>
        {Array.from({ length: pontas }, (_, i) => {
          const angulo = 2 * Math.PI * i / pontas;
          const comprimento = raio * (i % 2 ? 0.72 : 1);
          return <line key={i} x1={Math.cos(angulo) * 9} y1={Math.sin(angulo) * 9} x2={Math.cos(angulo) * comprimento} y2={Math.sin(angulo) * comprimento} stroke={cor} strokeWidth={i % 2 ? 1.5 : 2.2} strokeLinecap="round" />;
        })}
        <circle r="3" fill="#fff" />
      </g>
    </g>)}
  </svg>;
}
