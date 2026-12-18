/** Algumas versões de navegadores não informam o MIME ao escolher um arquivo local. */
export function tipoAudioArquivo(nome: string, tipo: string): string {
  const aliases: Record<string, string> = { "audio/mp3": "audio/mpeg", "audio/x-mpeg": "audio/mpeg" };
  if (aliases[tipo]) return aliases[tipo];
  if (tipo && tipo !== "application/octet-stream") return tipo;
  const extensoes: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", opus: "audio/ogg" };
  return extensoes[nome.split(".").pop()?.toLowerCase() ?? ""] ?? tipo;
}

/** Tipos de áudio aceitos e assinaturas binárias verificadas no servidor. */
export function tipoAudioStatus(tipo: string, bytes: Uint8Array): string | null {
  const ascii = (inicio: number, fim: number) => String.fromCharCode(...bytes.subarray(inicio, fim));
  if (tipo === "audio/mpeg" && (ascii(0, 3) === "ID3" || (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0))) return "audio/mpeg";
  if ((tipo === "audio/wav" || tipo === "audio/x-wav" || tipo === "audio/wave") && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return "audio/wav";
  if ((tipo === "audio/mp4" || tipo === "audio/x-m4a" || tipo === "audio/m4a") && ascii(4, 8) === "ftyp") return "audio/mp4";
  if ((tipo === "audio/ogg" || tipo === "audio/opus") && ascii(0, 4) === "OggS") return "audio/ogg";
  if (tipo === "audio/webm" && bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "audio/webm";
  return null;
}

export function tempoAudio(segundos: number) {
  const total = Number.isFinite(segundos) ? Math.max(0, Math.floor(segundos)) : 0;
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor(total / 60) % 60;
  const segundosRestantes = String(total % 60).padStart(2, "0");
  return horas ? `${horas}:${String(minutos).padStart(2, "0")}:${segundosRestantes}` : `${minutos}:${segundosRestantes}`;
}
