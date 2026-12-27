import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");
const TELAS = [
  "src/components/MonitorApp.tsx",
  "src/components/frete/FreteApp.tsx",
  "src/components/consulta/ConsultaPontoApp.tsx",
  "src/components/motoristas/BoasVindas.tsx",
  "src/components/divulgacao/DivulgacaoApp.tsx",
  "src/app/contatos/page.tsx",
];

/** Telas do app do motorista (fora o painel /admin, que é uma tela de mesa). */
const TELAS_COMPLETAS = [
  ...TELAS,
  "src/app/page.tsx",
  "src/components/inicio/NavInferior.tsx",
  "src/components/tempo/TempoApp.tsx",
  "src/components/chat/ChatMotoristas.tsx",
  "src/components/chat/AssistenteIA.tsx",
  "src/components/alerta/AlertaAdmin.tsx",
  "src/components/inicio/BannerCaminhao.tsx",
];

test("telas não usam mais a foto do navio como fundo", () => {
  for (const p of TELAS) {
    const s = ler(p);
    assert.ok(!s.includes("FUNDO.src"), `${p} ainda usa a foto de fundo`);
    assert.ok(
      s.includes("bg-fundo") && s.includes("fundo-app"),
      `${p} sem o fallback sólido (bg-fundo) e sem a classe do degradê (fundo-app)`,
    );
    assert.ok(!s.includes("#002b6b"), `${p} ainda repete à mão o azul-marinho antigo`);
  }
});

test("o fundo Dark Navy tem uma única fonte de verdade em globals.css", () => {
  const css = ler("src/app/globals.css");
  // Tema Dark Navy (FertNavios): fundo sólido #000D16 — os nomes --fundo-*
  // antigos seguem como alias do fundo único, sem degradê (ver tema-dark-navy.test.ts)
  for (const cor of ["--fundo-brilho: #000D16", "--fundo-meio: #000D16", "--fundo-borda: #000D16", "--fundo-base: #000D16"]) {
    assert.ok(css.includes(cor), `globals.css sem ${cor}`);
  }
  assert.ok(
    css.includes("--fundo-gradiente: none"),
    "globals.css voltou a ter degradê no fundo (o tema Dark Navy é sólido)",
  );
  // o degradê é o mesmo do body, da tela de carregamento e de todas as telas
  assert.ok(css.includes("background-image: var(--fundo-gradiente)"), "html/body não usam --fundo-gradiente");
  assert.ok(css.includes(".fundo-app"), "globals.css sem a classe .fundo-app");
  assert.ok(ler("src/components/inicio/CarregamentoLogo.tsx").includes("var(--fundo-gradiente)"), "a tela de carregamento saiu do degradê único");
  assert.ok(!css.includes("#002b6b") && !css.includes("#00479e"), "globals.css ainda tem cor fora do tema Dark Navy");
  assert.ok(css.includes("--color-fundo:"), "@theme sem o token de cor do fundo (bg-fundo)");
});

test("imagens de topo se fundem ao fundo azul (foto do caminhão: só a base em degradê)", () => {
  const css = ler("src/app/globals.css");
  assert.ok(css.includes(".imagem-degrade"), "globals.css sem a classe .imagem-degrade");
  assert.ok(css.includes(".imagem-nitida"), "globals.css sem a classe .imagem-nitida (foto nítida)");
  // A máscara da foto do caminhão tem de deixar o topo 100% nítido: nada de
  // máscara antes dos 95% da altura (o degradê é só na base).
  const mask = css.slice(css.indexOf(".imagem-nitida"), css.indexOf(".imagem-degrade"));
  assert.ok(/#000\s+0%,\s*#000\s+95%/.test(mask), ".imagem-nitida não mantém a foto nítida até 95%");
  for (const p of ["src/components/tempo/TempoApp.tsx"]) {
    const s = ler(p);
    assert.ok(/imagem-(degrade|nitida)/.test(s), `${p} sem degradê de máscara na imagem`);
    assert.ok(
      s.includes("var(--fundo-meio)"),
      `${p} não funde a base da foto no fundo Dark Navy do app (var(--fundo-meio))`,
    );
    assert.ok(!s.includes("#002b6b"), `${p} ainda dissolve na cor azul antiga`);
  }
});

test("a viewport usa a largura em dp configurada no aparelho (device-width)", () => {
  const s = ler("src/app/layout.tsx");
  assert.ok(s.includes('width: "device-width"'), "layout.tsx sem width: device-width");
  assert.ok(!s.includes("maximumScale"), "layout.tsx não deve travar o zoom do aparelho");
});

test("globals.css define a coluna com a largura do aparelho", () => {
  const css = ler("src/app/globals.css");
  assert.ok(css.includes(".largura-aparelho"), "globals.css sem a classe .largura-aparelho");
  const bloco = css.slice(css.indexOf(".largura-aparelho"));
  assert.ok(/width:\s*100%/.test(bloco), ".largura-aparelho sem width: 100%");
  assert.ok(/max-width:\s*100%/.test(bloco), ".largura-aparelho sem max-width: 100%");
  // Só em telas grandes (tablet/desktop) o conteúdo é centralizado com um teto.
  assert.ok(
    /@media \(min-width: 768px\)[\s\S]{0,120}max-width: 768px/.test(css),
    "sem o teto de 768 px para tablet/desktop",
  );
});

test("o app usa a largura do aparelho e não uma coluna fixa de 360 px", () => {
  for (const p of TELAS_COMPLETAS) {
    const s = ler(p);
    assert.ok(!s.includes("max-w-[360px]"), `${p} ainda tem a coluna fixa de 360 px`);
    assert.ok(!s.includes("max-w-[390px]"), `${p} ainda tem a coluna fixa de 390 px`);
    assert.ok(!s.includes("max-w-[460px]"), `${p} ainda tem a coluna fixa de 460 px`);
  }
  // As telas que montam a estrutura do app precisam da classe da largura do aparelho.
  for (const p of [
    "src/components/MonitorApp.tsx",
    "src/components/inicio/NavInferior.tsx",
    "src/components/frete/FreteApp.tsx",
    "src/components/consulta/ConsultaPontoApp.tsx",
    "src/components/tempo/TempoApp.tsx",
    "src/app/contatos/page.tsx",
    "src/components/motoristas/BoasVindas.tsx",
    "src/components/chat/ChatMotoristas.tsx",
    "src/components/chat/AssistenteIA.tsx",
  ]) {
    assert.ok(ler(p).includes("largura-aparelho"), `${p} não usa a largura do aparelho`);
  }
});

test("topo separa banner padrão dos status publicados e mantém proporção original", () => {
  const s = ler("src/components/inicio/BannerCaminhao.tsx");
  assert.ok(s.includes("aspect-[1771/762]"));
  assert.ok(s.includes("<StatusUsuarios motoristaId={motoristaId}"));
  assert.ok(!s.includes('fetch("/api/motoristas/banner"'));
  const status = ler("src/components/inicio/StatusUsuarios.tsx");
  assert.ok(status.includes("overflow-x-auto"));
  assert.ok(status.includes("snap-mandatory"));
  assert.ok(status.includes("onTouchEnd"));
});

test("logo e nome do motorista abaixo do banner", () => {
  const banner = ler("src/components/inicio/BannerCaminhao.tsx");
  // A saudação fica fora da imagem para não cobrir a arte do banner.
  assert.ok(
    banner.includes("flex items-center gap-2 px-3 py-2"),
    "a identidade (logo + nome) deve aparecer abaixo do banner",
  );
  assert.ok(banner.includes("LOGO.src"), "a foto do topo não mostra a logo");
  assert.ok(banner.includes("Olá"), "a foto do topo não mostra a saudação");
  // O topo da foto ficou só com os controles: nada de logo/saudação lá em cima.
  const cabecalho = ler("src/components/inicio/Cabecalho.tsx");
  assert.ok(!cabecalho.includes("LOGO"), "a logo voltou para o topo da foto");
  assert.ok(!cabecalho.includes("<h1"), "a saudação voltou para o topo da foto");
  assert.ok(!/\bnome\b/.test(cabecalho.replace(/nome-?\w*/g, "")), "o cabeçalho ainda cuida do nome do motorista");
  // O app passa o nome para o banner (é ele que desenha a identidade agora).
  assert.ok(
    /<BannerCaminhao[\s\S]{0,200}nome=\{motorista \? primeiroNome\(motorista\.nome\) : null\}/.test(ler("src/components/MonitorApp.tsx")),
    "o app não passa mais o primeiro nome do motorista para a foto do topo",
  );
});

test("rodapé de navegação estreito (sobra mais tela para o conteúdo)", () => {
  const nav = ler("src/components/inicio/NavInferior.tsx");
  assert.ok(nav.includes("py-1.5"), "o rodapé voltou a ter folga grande em cima/embaixo");
  assert.ok(nav.includes("text-[12.5px]"), "o rótulo do rodapé não é mais estreito");
  assert.ok(nav.includes("size={22}"), "o ícone do rodapé não é mais estreito");
  assert.ok(nav.includes("h-[48px]") && nav.includes("size={21}"), "o botão do chat não ficou mais estreito");
  assert.ok(!nav.includes("h-[62px]") && !nav.includes("size={27}"), "o rodapé voltou ao tamanho antigo");
  assert.ok(ler("src/components/MonitorApp.tsx").includes("pb-[92px]"), "o espaço do conteúdo não acompanhou o rodapé estreito");
});

test("ícones do cabeçalho (compartilhar e tempo) ficam discretos sobre a foto", () => {
  const s = ler("src/components/inicio/Cabecalho.tsx");
  assert.ok(!s.includes("bg-[#0b2152]/80"), "os controles do cabeçalho voltaram a ter a caixa azul pesada");
  assert.ok(!s.includes("border-[#2a5bb0]/70"), "os controles do cabeçalho voltaram a ter borda destacada");
  assert.ok(s.includes("bg-black/20"), "os controles do cabeçalho sem fundo discreto");
  assert.ok(s.includes("h-11 w-11"), "o botão de compartilhar perdeu o ganho de toque de 44 px");
  assert.ok(s.includes("size={17}"), "os ícones do cabeçalho deixaram de ser pequenos");
});


test("fogos ficam no banner, não bloqueiam controles e respeitam movimento reduzido", () => {
  const banner = ler("src/components/inicio/BannerCaminhao.tsx");
  const fogos = ler("src/components/inicio/FogosBanner.tsx");
  const css = ler("src/app/globals.css");
  const inicio = banner.indexOf('className="relative aspect-[1771/762]"');
  const efeito = banner.indexOf('<FogosBanner />');
  const controles = banner.indexOf('{children}', efeito);
  const status = banner.indexOf('<StatusUsuarios', efeito);
  assert.ok(inicio >= 0 && inicio < efeito && efeito < controles && controles < status);
  assert.ok(fogos.includes('aria-hidden="true" focusable="false"'));
  assert.ok(fogos.includes("pointer-events-none"));
  const configuracoes = fogos.match(/\{ x: \d+, y: \d+, cor: "#[a-f0-9]+", raio: \d+, atraso: "-?\d+s", pontas: \d+ \}/g) ?? [];
  assert.equal(configuracoes.length, 6, "são seis fogos configurados");
  assert.equal(new Set(configuracoes.map((linha) => linha.match(/cor: "(#[a-f0-9]+)"/)?.[1])).size, 6);
  assert.equal(new Set(configuracoes.map((linha) => linha.match(/raio: (\d+)/)?.[1])).size, 6);
  assert.equal(new Set(configuracoes.map((linha) => linha.match(/atraso: "(-?\d+s)"/)?.[1])).size, 6);
  assert.ok(css.includes("animation-duration: 24s"));
  assert.ok(banner.includes("banner-ano-novo-2027.webp"));
  assert.ok(!banner.includes("neve-banner"));
  assert.ok(!css.includes("neve-cair"));
  assert.ok(css.includes("@keyframes fogos-subir"));
  assert.ok(css.includes("@keyframes fogos-abrir"));
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.fogos-banner\s*\{\s*display:\s*none/);
});
