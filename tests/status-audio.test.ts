import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tempoAudio, tipoAudioArquivo, tipoAudioStatus } from "../src/lib/status-audio";
import { intervaloAudio } from "../src/lib/audio-range";

const bytes = (texto: string) => Buffer.from(texto, "binary");
test("aceita assinaturas de áudio suportadas e recusa conteúdo falso", () => {
  assert.equal(tipoAudioStatus("audio/mpeg", bytes("ID3abc")), "audio/mpeg");
  assert.equal(tipoAudioStatus("audio/mpeg", Buffer.from([0xff, 0xfb, 0, 0])), "audio/mpeg");
  assert.equal(tipoAudioStatus("audio/wav", bytes("RIFF1234WAVE")), "audio/wav");
  assert.equal(tipoAudioStatus("audio/x-m4a", bytes("1234ftypM4A ")), "audio/mp4");
  assert.equal(tipoAudioStatus("audio/ogg", bytes("OggSabc")), "audio/ogg");
  assert.equal(tipoAudioStatus("audio/webm", Buffer.from([0x1a, 0x45, 0xdf, 0xa3])), "audio/webm");
  assert.equal(tipoAudioStatus("audio/mpeg", bytes("<html>")), null);
  assert.equal(tipoAudioStatus("audio/wav", bytes("RIFF1234FAKE")), null);
  assert.equal(tipoAudioStatus("audio/webm", Buffer.alloc(0)), null);
});
test("normaliza áudio selecionado sem MIME sem modificar vídeos ou imagens", () => {
  assert.equal(tipoAudioArquivo("Mensagem.M4A", ""), "audio/mp4");
  assert.equal(tipoAudioArquivo("fala.mp3", "application/octet-stream"), "audio/mpeg");
  assert.equal(tipoAudioArquivo("fala.mp3", "audio/mp3"), "audio/mpeg");
  assert.equal(tipoAudioArquivo("video.mp4", "video/mp4"), "video/mp4");
});
test("intervalos permitem buscar partes do áudio e rejeitam faixas inválidas", () => {
  assert.deepEqual(intervaloAudio("bytes=10-19", 100), { inicio: 10, fim: 19 });
  assert.deepEqual(intervaloAudio("bytes=90-", 100), { inicio: 90, fim: 99 });
  assert.deepEqual(intervaloAudio("bytes=-10", 100), { inicio: 90, fim: 99 });
  assert.equal(intervaloAudio("bytes=100-", 100), null);
  assert.equal(intervaloAudio("bytes=20-10", 100), null);
  assert.equal(intervaloAudio("bytes=0-1,4-5", 100), null);
});
test("relógio lida com minutos, horas e duração ainda desconhecida", () => {
  assert.equal(tempoAudio(35), "0:35");
  assert.equal(tempoAudio(125), "2:05");
  assert.equal(tempoAudio(3661), "1:01:01");
  assert.equal(tempoAudio(Infinity), "0:00");
});
test("status de áudio tem player separado, prévia, consentimento e limpeza", () => {
  const ui = readFileSync("src/components/inicio/StatusUsuarios.tsx", "utf8");
  const player = readFileSync("src/components/inicio/PlayerAudioStatus.tsx", "utf8");
  const api = readFileSync("src/app/api/social/route.ts", "utf8");
  assert.ok(ui.includes('s.tipo.startsWith("audio/") ? <PlayerAudioStatus key={s.id}'));
  assert.ok(ui.includes('arquivo.type.startsWith("audio/") ? <audio'));
  assert.ok(ui.includes("audio/mpeg,audio/mp4"));
  assert.ok(api.includes("tipoAudioStatus(f.type, bytes)"));
  assert.ok(api.includes('form.get("confirmado") !== "sim"'));
  assert.ok(player.includes('aria-label="Progresso do áudio"'));
  assert.ok(player.includes("cancelAnimationFrame(frame)"));
  assert.ok(player.includes("contexto.close()"));
  assert.ok(player.includes("audio?.pause()"));
  assert.ok(player.includes('onEnded={() => setTocando(false)}'));
});
