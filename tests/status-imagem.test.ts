import test from "node:test";
import assert from "node:assert/strict";
import { imagemStatus, LIMITE_MIDIA_STATUS, prepararImagemStatus } from "../src/lib/status-imagem";

test("imagens pequenas e vídeos não são alterados", async () => {
  const foto = new File(["foto"], "foto.png", { type: "image/png" });
  const video = new File(["video"], "video.mp4", { type: "video/mp4" });
  assert.equal(await prepararImagemStatus(foto), foto);
  assert.equal(await prepararImagemStatus(video), video);
  assert.equal(imagemStatus("image/png"), true);
  assert.equal(imagemStatus("video/mp4"), false);
});

test("foto acima de 3 MB é reduzida no aparelho e a URL temporária é liberada", async () => {
  const originalImage = globalThis.Image;
  const originalDocument = globalThis.document;
  const criar = URL.createObjectURL;
  const liberar = URL.revokeObjectURL;
  let liberada = false;
  const canvas = {
    width: 0, height: 0,
    getContext: () => ({ fillStyle: "", fillRect() {}, drawImage() {} }),
    toBlob: (callback: (blob: Blob) => void) => callback(new Blob(["comprimida"], { type: "image/jpeg" })),
  };
  class ImagemFalsa {
    naturalWidth = 4000; naturalHeight = 2000;
    onload: (() => void) | null = null;
    set src(_url: string) { this.onload?.(); }
  }
  try {
    globalThis.Image = ImagemFalsa as unknown as typeof Image;
    Object.defineProperty(globalThis, "document", { value: { createElement: () => canvas }, configurable: true });
    URL.createObjectURL = () => "blob:teste";
    URL.revokeObjectURL = () => { liberada = true; };
    const foto = new File([new Uint8Array(LIMITE_MIDIA_STATUS + 1)], "grande.png", { type: "image/png" });
    const resultado = await prepararImagemStatus(foto);
    assert.equal(resultado.type, "image/jpeg");
    assert.ok(resultado.size <= LIMITE_MIDIA_STATUS);
    assert.equal(canvas.width, 1600);
    assert.equal(canvas.height, 800);
    assert.equal(liberada, true);
  } finally {
    globalThis.Image = originalImage;
    Object.defineProperty(globalThis, "document", { value: originalDocument, configurable: true, writable: true });
    URL.createObjectURL = criar;
    URL.revokeObjectURL = liberar;
  }
});
