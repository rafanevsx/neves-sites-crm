// Gera a pasta previa/ (HTML estático que abre com dois cliques) a partir do painel rodando de verdade.
//
// Como usar (precisa do painel rodando com os dados de exemplo e você logado):
//   1. npm run build && npm start            (ou npm run dev)
//   2. No navegador, entre no painel, abra as Ferramentas do desenvolvedor > Application > Cookies
//      e copie os cookies do localhost no formato "nome=valor; nome2=valor2".
//   3. PREVIA_COOKIE="cole aqui" node scripts/previa/gerar-previa.mjs
//
// O resultado é só visual: sem JavaScript do app, nada é salvo, nenhum WhatsApp é aberto.

import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const BASE = (process.env.PREVIA_URL ?? "http://localhost:3000").replace(/\/$/, "");
const COOKIE = process.env.PREVIA_COOKIE ?? "";
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "..");
const SAIDA = path.join(RAIZ, "previa");

if (!COOKIE) {
  console.error("Defina PREVIA_COOKIE com os cookies de uma sessão logada (veja o topo deste arquivo).");
  process.exit(1);
}

// página da prévia -> rota do painel
const PAGINAS = [
  ["visao-geral.html", "/", "Visão geral"],
  ["clientes.html", "/clientes", "Clientes"],
  ["cliente.html", "/clientes/c0000000-0000-4000-8000-000000000001", "Cliente"],
  ["sites.html", "/sites", "Sites"],
  ["site.html", "/sites/50000000-0000-4000-8000-000000000009", "Site"],
  ["financeiro.html", "/financeiro", "Financeiro"],
  ["agenda.html", "/financeiro?ver=agenda", "Agenda"],
  ["vendas.html", "/vendas", "Vendas"],
];
const ROTA_PARA_ARQUIVO = new Map(PAGINAS.map(([arq, rota]) => [rota, arq]));

const baixar = async (url, binario = false) => {
  const r = await fetch(url.startsWith("http") ? url : `${BASE}${url}`, { headers: { cookie: COOKIE }, redirect: "manual" });
  if (r.status >= 300) throw new Error(`${url} respondeu ${r.status}. O cookie ainda vale?`);
  return binario ? Buffer.from(await r.arrayBuffer()) : r.text();
};

fs.rmSync(path.join(SAIDA, "img"), { recursive: true, force: true });
fs.mkdirSync(path.join(SAIDA, "assets", "fonts"), { recursive: true });
fs.mkdirSync(path.join(SAIDA, "img", "icones-3d"), { recursive: true });

// O painel usa streaming (loading.tsx): o HTML chega com o esqueleto de carregamento no lugar do
// conteúdo, e o conteúdo vem depois num <div hidden id="S:n">, que um script do Next troca de lugar.
// Sem scripts na prévia, fazemos a troca aqui.
function encaixarStreaming(html) {
  for (;;) {
    const abre = html.match(/<div hidden id="S:([0-9a-z]+)">/);
    if (!abre) return html;
    const id = abre[1];
    const ini = abre.index;
    let i = ini + abre[0].length;
    let nivel = 1;
    const tag = /<div\b|<\/div>/g;
    tag.lastIndex = i;
    let m;
    while (nivel > 0 && (m = tag.exec(html))) nivel += m[0] === "</div>" ? -1 : 1;
    const fim = tag.lastIndex;
    const conteudo = html.slice(i, fim - "</div>".length);
    html = html.slice(0, ini) + html.slice(fim);
    // trecho de segmento: <template id="P:n"></template> vira o conteúdo
    const segmento = `<template id="P:${id}"></template>`;
    if (html.includes(segmento)) {
      html = html.replace(segmento, () => conteudo);
      continue;
    }
    // bloco com esqueleto de carregamento: troca o esqueleto pelo conteúdo
    const marca = `<template id="B:${id}"></template>`;
    const a = html.indexOf(marca);
    if (a === -1) continue;
    const inicioBloco = html.lastIndexOf("<!--$?-->", a);
    const fimBloco = html.indexOf("<!--/$-->", a);
    html = html.slice(0, inicioBloco) + conteudo + html.slice(fimBloco + "<!--/$-->".length);
  }
}

const cssBaixado = new Set();
let css = "";
const icones = new Set();

for (const [arquivo, rota, titulo] of PAGINAS) {
  let html = encaixarStreaming(await baixar(rota));

  // CSS do app (junta tudo num arquivo só)
  for (const [, href] of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)) {
    if (cssBaixado.has(href)) continue;
    cssBaixado.add(href);
    css += `${await baixar(href)}\n`;
  }

  html = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
    .replace(/<link[^>]+rel="(?:stylesheet|preload|modulepreload|expect)"[^>]*>/g, "")
    .replace(/<link[^>]+rel="icon"[^>]*>/g, '<link rel="icon" href="img/icon.svg" type="image/svg+xml">')
    .replace(/<input type="hidden" name="\$ACTION[^>]*>/g, "")
    .replace(/<template[^>]*><\/template>/g, "")
    .replace(/ action="[^"]*"/g, ' action="#"')
    // o brilho dos ícones 3D usa mask-image, que o navegador bloqueia em arquivo aberto com dois cliques
    // (file://). Na prévia ele sai; o resto do ícone fica igual.
    .replace(/;?--mascara:url\([^)]*\)/g, "")
    .replace(/<span class="i3d-brilho"><\/span>/g, "")
    .replace(/src="\/icones-3d\/([^"]+)"/g, (_, nome) => {
      icones.add(nome);
      return `src="img/icones-3d/${nome}"`;
    })
    .replace(/src="\/assistente\/([^"]+)"/g, 'src="img/assistente/$1"')
    .replace(/href="(\/[^"]*)"/g, (_, rota) => {
      const r = rota.replace(/&amp;/g, "&");
      const arq = ROTA_PARA_ARQUIVO.get(r);
      return `href="${arq ?? "#"}"`;
    })
    .replace("</head>", `<link rel="stylesheet" href="assets/app.css"><link rel="stylesheet" href="assets/previa.css"><script src="assets/previa.js" defer></script></head>`)
    .replace(/<body([^>]*)>/, `<body$1><div class="previa-faixa" role="note"><span>Prévia estática com dados fictícios. Nada aqui é salvo.</span><a href="index.html">Todas as telas</a></div>`)
    .replace(/<title>[^<]*<\/title>/, `<title>${titulo} · Prévia do painel</title>`);

  fs.writeFileSync(path.join(SAIDA, arquivo), html);
  console.log("ok", arquivo);
}

// fontes citadas no CSS ("/_next/static/media/x" ou "../media/x", relativo a /_next/static/chunks/)
const FONTE = /url\((?:\/_next\/static|\.\.)\/media\/([^)]+)\)/g;
for (const [, nome] of css.matchAll(FONTE)) {
  fs.writeFileSync(path.join(SAIDA, "assets", "fonts", nome), await baixar(`/_next/static/media/${nome}`, true));
}
css = css.replace(FONTE, "url(fonts/$1)").replace(/url\(\/textura\//g, "url(../img/textura/");
fs.writeFileSync(path.join(SAIDA, "assets", "app.css"), css);

// mascote do assistente (botão flutuante)
fs.mkdirSync(path.join(SAIDA, "img", "assistente"), { recursive: true });
for (const nome of fs.readdirSync(path.join(RAIZ, "public", "assistente")).filter((f) => f.endsWith(".webp"))) {
  fs.copyFileSync(path.join(RAIZ, "public", "assistente", nome), path.join(SAIDA, "img", "assistente", nome));
}
for (const nome of new Set([...icones, ...fs.readdirSync(path.join(RAIZ, "public", "icones-3d")).filter((f) => f.endsWith(".webp"))])) {
  fs.copyFileSync(path.join(RAIZ, "public", "icones-3d", nome), path.join(SAIDA, "img", "icones-3d", nome));
}
fs.copyFileSync(path.join(RAIZ, "public", "icon.svg"), path.join(SAIDA, "img", "icon.svg"));
fs.mkdirSync(path.join(SAIDA, "img", "textura"), { recursive: true });
fs.copyFileSync(path.join(RAIZ, "public", "textura", "grao.png"), path.join(SAIDA, "img", "textura", "grao.png"));
// capa (index.html), CSS e JS da prévia: a fonte fica em scripts/previa/modelo/ (edite lá, não em previa/)
const MODELO = path.join(RAIZ, "scripts", "previa", "modelo");
const classeFonte = (fs.readFileSync(path.join(SAIDA, "visao-geral.html"), "utf8").match(/<html[^>]*class="([^"]*)"/) ?? [])[1] ?? "";
fs.writeFileSync(path.join(SAIDA, "index.html"), fs.readFileSync(path.join(MODELO, "index.html"), "utf8").replace("__CLASSE_FONTE__", classeFonte));
fs.copyFileSync(path.join(MODELO, "previa.css"), path.join(SAIDA, "assets", "previa.css"));
fs.copyFileSync(path.join(MODELO, "previa.js"), path.join(SAIDA, "assets", "previa.js"));

// telas reais usadas na capa (as mesmas do README, em docs/imagens/telas/)
fs.mkdirSync(path.join(SAIDA, "img", "telas"), { recursive: true });
for (const nome of ["visao-geral-claro", "visao-geral-escuro", "sites-claro", "sites-escuro"]) {
  fs.copyFileSync(path.join(RAIZ, "docs", "imagens", "telas", `${nome}.webp`), path.join(SAIDA, "img", "telas", `${nome}.webp`));
}
// um celular só, recortado do mosaico de três (margem de 28 px em volta de cada tela de 390 px)
const sharp = createRequire(import.meta.url)("sharp");
const mosaico = path.join(RAIZ, "docs", "imagens", "telas", "celular.webp");
const { height } = await sharp(mosaico).metadata();
await sharp(mosaico).extract({ left: 28, top: 28, width: 390, height: height - 56 }).webp({ quality: 82 }).toFile(path.join(SAIDA, "img", "telas", "celular-unico.webp"));

console.log("Prévia gerada em previa/. Abra previa/index.html.");
