/** Intervalo HTTP de uma única faixa; null significa intervalo inválido ou insatisfatório. */
export function intervaloAudio(cabecalho: string, tamanho: number): { inicio: number; fim: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(cabecalho.trim());
  if (!match || tamanho <= 0 || (!match[1] && !match[2])) return null;
  const a = match[1] ? Number(match[1]) : null;
  const b = match[2] ? Number(match[2]) : null;
  if ((a !== null && !Number.isSafeInteger(a)) || (b !== null && !Number.isSafeInteger(b))) return null;
  if (a === null) {
    if (b === null || b <= 0) return null;
    return { inicio: Math.max(0, tamanho - b), fim: tamanho - 1 };
  }
  if (a >= tamanho || (b !== null && b < a)) return null;
  return { inicio: a, fim: Math.min(b ?? tamanho - 1, tamanho - 1) };
}
