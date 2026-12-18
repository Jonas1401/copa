/** O servidor limita cada envio; fotos maiores são reduzidas no aparelho antes do upload. */
export const LIMITE_MIDIA_STATUS = 3 * 1024 * 1024;
/** Tamanho máximo do arquivo de origem, antes da redução no aparelho. */
export const LIMITE_ARQUIVO_STATUS = 50_000_000;
const TIPOS_IMAGEM = ["image/jpeg", "image/png", "image/webp"];

export function imagemStatus(tipo: string) {
  return TIPOS_IMAGEM.includes(tipo);
}

/** Reduz uma imagem grande preservando suas proporções. Não envia o original ao servidor. */
export async function prepararImagemStatus(arquivo: File): Promise<File> {
  if (!imagemStatus(arquivo.type) || arquivo.size <= LIMITE_MIDIA_STATUS) return arquivo;
  const url = URL.createObjectURL(arquivo);
  try {
    const imagem = new Image();
    await new Promise<void>((resolve, reject) => {
      imagem.onload = () => resolve();
      imagem.onerror = () => reject(new Error("Não foi possível abrir a imagem. Escolha outra foto."));
      imagem.src = url;
    });
    if (!imagem.naturalWidth || !imagem.naturalHeight) throw new Error("Não foi possível abrir a imagem. Escolha outra foto.");
    const canvas = document.createElement("canvas");
    const escala = Math.min(1, 1600 / Math.max(imagem.naturalWidth, imagem.naturalHeight));
    canvas.width = Math.max(1, Math.round(imagem.naturalWidth * escala));
    canvas.height = Math.max(1, Math.round(imagem.naturalHeight * escala));
    const contexto = canvas.getContext("2d");
    if (!contexto) throw new Error("Não foi possível preparar a imagem neste aparelho.");
    // JPEG não tem transparência: use fundo branco em vez de preto.
    contexto.fillStyle = "#fff";
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
    for (const qualidade of [0.85, 0.7, 0.5]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", qualidade));
      if (blob && blob.size > 0 && blob.size <= LIMITE_MIDIA_STATUS) {
        return new File([blob], "status.jpg", { type: "image/jpeg" });
      }
    }
    throw new Error("Não foi possível reduzir esta imagem. Tente outra foto.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
