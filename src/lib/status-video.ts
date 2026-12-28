import { LIMITE_MIDIA_STATUS } from "@/lib/status-imagem";

export const DURACAO_VIDEO_STATUS = 30;

/** É necessário regravar quando a duração ou o tamanho excede o permitido. */
export function precisaPrepararVideo(tamanho: number, duracao: number): boolean {
  return tamanho > LIMITE_MIDIA_STATUS || !Number.isFinite(duracao) || duracao > DURACAO_VIDEO_STATUS;
}

/**
 * Reduz para os primeiros 30 segundos no aparelho, incluindo áudio, sem enviar
 * o vídeo original ao servidor. Alguns navegadores não oferecem gravação de
 * canvas; nesses casos mostramos erro, sem publicar vídeo incompleto/mudo.
 */
export async function prepararVideoStatus(arquivo: File, progresso: (n: number) => void = () => {}, signal?: AbortSignal): Promise<File> {
  const url = URL.createObjectURL(arquivo);
  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";
  let stream: MediaStream | null = null;
  let contexto: AudioContext | null = null;
  let recorder: MediaRecorder | null = null;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abortar: (() => void) | undefined;
  let ocultar: (() => void) | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Não foi possível abrir o vídeo. Tente outro arquivo.")), 20_000);
      video.onloadedmetadata = () => { clearTimeout(timeout); resolve(); };
      video.onerror = () => { clearTimeout(timeout); reject(new Error("Este vídeo não pode ser aberto neste aparelho.")); };
      video.src = url;
    });
    if (signal?.aborted) throw new Error("Preparação cancelada.");
    if (!video.videoWidth || !video.videoHeight) throw new Error("Este arquivo não contém um vídeo compatível.");
    if (!precisaPrepararVideo(arquivo.size, video.duration)) return arquivo;
    const canvas = document.createElement("canvas");
    const escala = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(2, Math.floor(video.videoWidth * escala / 2) * 2);
    canvas.height = Math.max(2, Math.floor(video.videoHeight * escala / 2) * 2);
    const desenho = canvas.getContext("2d");
    const AudioCtor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!desenho || !canvas.captureStream || !window.MediaRecorder || !AudioCtor) throw new Error("Este navegador não consegue cortar o vídeo. Tente outro navegador ou envie um vídeo de até 30 segundos e 3 MB.");
    const formatos = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm"];
    const formato = formatos.find((f) => MediaRecorder.isTypeSupported(f));
    if (!formato) throw new Error("Este navegador não consegue gravar o vídeo cortado. Tente outro navegador.");
    contexto = new AudioCtor();
    const origem = contexto.createMediaElementSource(video);
    const destino = contexto.createMediaStreamDestination();
    origem.connect(destino);
    stream = canvas.captureStream(24);
    destino.stream.getAudioTracks().forEach((track) => stream!.addTrack(track));
    recorder = new MediaRecorder(stream, { mimeType: formato, videoBitsPerSecond: 480_000, audioBitsPerSecond: 64_000 });
    const partes: Blob[] = [];
    const arquivoCortado = await new Promise<Blob>((resolve, reject) => {
      let encerrado = false;
      const falhar = (erro: string) => { if (!encerrado) { encerrado = true; reject(new Error(erro)); } };
      abortar = () => falhar("Preparação cancelada.");
      ocultar = () => { if (document.hidden) falhar("Mantenha o aplicativo aberto enquanto o vídeo é preparado."); };
      signal?.addEventListener("abort", abortar, { once: true });
      document.addEventListener("visibilitychange", ocultar);
      if (signal?.aborted || document.hidden) { falhar("Mantenha o aplicativo aberto enquanto o vídeo é preparado."); return; }
      timer = setTimeout(() => falhar("A preparação do vídeo demorou demais. Tente novamente."), 120_000);
      recorder!.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
      recorder!.onerror = () => falhar("Não foi possível preparar o vídeo neste aparelho.");
      recorder!.onstop = () => { if (!encerrado) { encerrado = true; resolve(new Blob(partes, { type: recorder!.mimeType.split(";")[0] })); } };
      video.onerror = () => falhar("Não foi possível ler o vídeo neste aparelho.");
      video.onended = () => { if (recorder?.state === "recording") recorder.stop(); };
      const desenhar = () => {
        if (encerrado) return;
        desenho.drawImage(video, 0, 0, canvas.width, canvas.height);
        progresso(Math.min(100, Math.round(video.currentTime / Math.min(DURACAO_VIDEO_STATUS, Number.isFinite(video.duration) ? video.duration : DURACAO_VIDEO_STATUS) * 100)));
        // Uma pequena margem compensa atrasos de gravação e evita ultrapassar 30 s.
        if (video.currentTime >= DURACAO_VIDEO_STATUS - 0.4) { if (recorder?.state === "recording") recorder.stop(); return; }
        frame = requestAnimationFrame(desenhar);
      };
      void (async () => {
        try {
          if (contexto!.state === "suspended") await contexto!.resume();
          if (encerrado) return;
          recorder!.start();
          await video.play();
          if (!encerrado) frame = requestAnimationFrame(desenhar);
        } catch { falhar("Não foi possível preparar o vídeo. Tente novamente ou use outro navegador."); }
      })();
    });
    if (!arquivoCortado.size || arquivoCortado.size > LIMITE_MIDIA_STATUS) throw new Error("O vídeo preparado ainda ultrapassa 3 MB. Tente um arquivo de qualidade menor.");
    if (!["video/mp4", "video/webm"].includes(arquivoCortado.type)) throw new Error("O formato gerado não é compatível neste aparelho.");
    return new File([arquivoCortado], arquivoCortado.type === "video/mp4" ? "status.mp4" : "status.webm", { type: arquivoCortado.type });
  } finally {
    if (frame) cancelAnimationFrame(frame);
    if (timer) clearTimeout(timer);
    if (abortar) signal?.removeEventListener("abort", abortar);
    if (ocultar) document.removeEventListener("visibilitychange", ocultar);
    video.pause(); video.removeAttribute("src"); video.load();
    if (recorder && recorder.state !== "inactive") recorder.stop();
    stream?.getTracks().forEach((track) => track.stop());
    if (contexto && contexto.state !== "closed") await contexto.close().catch(() => {});
    URL.revokeObjectURL(url);
  }
}
