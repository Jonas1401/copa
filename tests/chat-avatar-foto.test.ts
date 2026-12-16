import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Foto de perfil no chat: a mensagem de quem enviou mostra a foto da pessoa
 * (social_perfis) no lugar das iniciais do avatar — com queda segura para as
 * iniciais quando não há foto, ela apaga ou o banco ainda não criou a tabela.
 * `tsx --test tests/chat-avatar-foto.test.ts`
 */
const tela = () => readFileSync("src/components/chat/ChatMotoristas.tsx", "utf8");
const rota = () => readFileSync("src/app/api/chat/route.ts", "utf8");

test("avatar do chat mostra a foto de quem enviou, com queda para as iniciais", () => {
  const s = tela();
  assert.ok(s.includes("fotoVersao?: string | null;"), "a mensagem perdeu o campo da foto do autor");
  assert.ok(
    s.includes("function AvatarMotorista({ nome, id, tamanho = 34, fotoVersao = null }"),
    "o avatar não recebe mais a versão da foto",
  );
  assert.ok(
    s.includes("`/api/social/media/${id}?perfil=1&v=${encodeURIComponent(fotoVersao)}`"),
    "a URL da foto precisa de ?perfil=1 e ?v= (cache troca quando muda)",
  );
  assert.ok(s.includes("onError={() => setFalhouEm(fotoVersao)}"), "foto quebrada precisa voltar às iniciais");
  assert.ok(s.includes("falhouEm !== fotoVersao"), "foto nova depois de uma falha não pode ficar presa nas iniciais");
  // As duas linhas de mensagem (figurinha e balão) passam a foto do autor.
  assert.equal(s.split("fotoVersao={mensagem.fotoVersao}").length - 1, 2, "toda linha de mensagem deve usar a foto");
  // Quem não tem foto continua com iniciais na cor da paleta.
  assert.ok(s.includes("FUNDOS_AVATAR[Math.abs(id) % FUNDOS_AVATAR.length]"));
});

test("listagem e envio trazem a versão da foto por autor, sem derrubar o chat", () => {
  const r = rota();
  assert.ok(r.includes("async function fotosDosAutores"), "sumiu a busca da foto de quem enviou");
  assert.ok(r.includes("FROM social_perfis"), "a foto vem da tabela de perfis");
  assert.ok(r.includes("fotoVersao: fotoVersao ?? null"), "paraTela não devolve mais a versão da foto");
  assert.ok(r.includes("garantirSocial()"), "a rota precisa garantir as tabelas sociais antes de ler a foto");
  assert.ok(
    r.includes("avatar continua com as iniciais"),
    "a busca da foto precisa degradação (try/catch) em vez de quebrar a leitura do chat",
  );
  // Cada caminho anexa a foto do autor: GET ?depois, GET ultimas e POST.
  assert.equal(r.split("fotos.get(m.motoristaId)").length - 1, 2, "os dois caminhos do GET devem anexar a foto");
  assert.ok(r.includes("fotos.get(nova.motoristaId)"), "a mensagem enviada também precisa da foto do autor");
});
