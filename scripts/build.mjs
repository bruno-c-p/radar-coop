// Grava a primeira página do feed já renderizada dentro do index.html, a partir do games.json.
// Usa o próprio <script> da página (numa VM do Node), então o HTML gerado é o mesmo que o navegador montaria.
// O navegador mostra os jogos e começa a baixar a primeira capa sem esperar JS nem o pedido do games.json.
// Uso: node scripts/build.mjs          (o GitHub Actions roda depois de atualizar o games.json)
//      node scripts/build.mjs --check  (sai com código 1 se o index.html estiver desatualizado)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import vm from "node:vm";

const FEED = /<main id="feed"[^>]*>[\s\S]*?<\/main>/;
const EMPTY = `<main id="feed"><p class="empty">Carregando jogos…</p></main>`;

export function feedHtml(html, games) {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const el = { innerHTML: "", hasAttribute: () => true, addEventListener() {} };
  const ctx = vm.createContext({
    Intl, Date, Map, Math, String, Array, Number, isNaN,
    window: { matchMedia: () => ({ matches: true }) },
    document: { getElementById: () => el, querySelectorAll: () => [] },
    fetch: () => new Promise(() => {}),
  });
  vm.runInContext(script, ctx);
  ctx.games = games;
  return vm.runInContext("feedHtml(clean(games), PAGE)", ctx);
}
export function prerender(html, games) {
  if (!FEED.test(html)) throw new Error('index.html: <main id="feed"> não encontrado');
  return html.replace(FEED, () => `<main id="feed" data-ready>${feedHtml(html, games)}</main>`);
}
// O index.html sem a página pronta: o navegador cai no caminho antigo (baixa o games.json e renderiza).
export const unprerender = html => html.replace(FEED, () => EMPTY);

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  const root = new URL("..", import.meta.url);
  const htmlPath = new URL("index.html", root);
  const html = readFileSync(htmlPath, "utf8");
  const games = JSON.parse(readFileSync(new URL("games.json", root), "utf8").replace(/^﻿/, ""));
  const out = prerender(html, games);
  if (process.argv.includes("--check")) {
    if (out !== html) { console.error("index.html desatualizado em relação ao games.json: rode node scripts/build.mjs"); process.exit(1); }
    console.log("index.html em dia");
  } else {
    writeFileSync(htmlPath, out);
    console.log(`index.html: primeira página pré-renderizada (${games.length} jogos no games.json)`);
  }
}
