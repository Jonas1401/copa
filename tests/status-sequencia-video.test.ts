import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DURACAO_VIDEO_STATUS, precisaPrepararVideo } from "../src/lib/status-video";
import { LIMITE_MIDIA_STATUS } from "../src/lib/status-imagem";

const ler = (arquivo: string) => readFileSync(arquivo, "utf8");
test("vídeos de até 30 segundos e 3 MB mantêm o original; os demais precisam de preparo", () => {
  assert.equal(DURACAO_VIDEO_STATUS, 30);
  assert.equal(precisaPrepararVideo(LIMITE_MIDIA_STATUS, 30), false);
  assert.equal(precisaPrepararVideo(LIMITE_MIDIA_STATUS, 30.1), true);
  assert.equal(precisaPrepararVideo(LIMITE_MIDIA_STATUS + 1, 12), true);
  assert.equal(precisaPrepararVideo(100, Infinity), true);
});
test("preparo corta no início, conserva a faixa de áudio e libera os recursos", () => {
  const codigo = ler("src/lib/status-video.ts");
  assert.ok(codigo.includes("createMediaElementSource(video)"));
  assert.ok(codigo.includes("createMediaStreamDestination()"));
  assert.ok(codigo.includes("canvas.captureStream(24)"));
  assert.ok(codigo.includes("video.currentTime >= DURACAO_VIDEO_STATUS - 0.4"));
  assert.ok(codigo.includes("arquivoCortado.size > LIMITE_MIDIA_STATUS"));
  assert.ok(codigo.includes("stream?.getTracks().forEach((track) => track.stop())"));
  assert.ok(codigo.includes("URL.revokeObjectURL(url)"));
});
test("sequência mostra a foto do perfil e as barras dos status da mesma pessoa", () => {
  const ui = ler("src/components/inicio/StatusUsuarios.tsx");
  assert.ok(ui.includes("grupoAberto.map((publicacao, i)"));
  assert.ok(ui.includes("grupo[0].motoristaId === donoAberto"));
  assert.ok(ui.includes("setAtual(publicacao.id)"));
  assert.ok(ui.includes("progressoStatus * 100"));
  assert.ok(ui.includes("/api/social/media/${s.motoristaId}?perfil=1"));
  assert.ok(ui.includes("video.currentTime / video.duration"));
  assert.ok(ui.includes("prepararVideoStatus(arquivo"));
  assert.ok(!ui.includes("foto do usuário da imagem"));
});
test("a API não limita o número de status e mantém pausa curta entre publicações", () => {
  const api = ler("src/app/api/social/route.ts");
  assert.ok(!api.includes("Limite de 10 status"));
  assert.ok(!api.includes("count.rows[0].n) >= 10"));
  assert.ok(api.includes("interval '2 seconds'"));
  assert.ok(api.includes("FOR UPDATE"));
});
