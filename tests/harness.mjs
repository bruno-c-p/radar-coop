// Loads index.html in jsdom with a stubbed games.json, so properties can run against the real page script.
// INDEX_HTML points the suite at another copy of the page (used to replay the tests against pre-fix commits).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { unprerender } from "../scripts/build.mjs";

const indexPath = process.env.INDEX_HTML || fileURLToPath(new URL("../index.html", import.meta.url));
// Sem a primeira página pré-renderizada, para a página montar o feed a partir do games.json de mentira.
const html = unprerender(readFileSync(indexPath, "utf8"));

export const PAGE = 30;

export async function loadPage(games, { reduceMotion = false } = {}) {
  const plays = [];
  const dom = new JSDOM(html, {
    url: "https://radar.example/",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    beforeParse(window) {
      window.fetch = async () => ({ ok: true, status: 200, json: async () => structuredClone(games) });
      window.matchMedia = q => ({ matches: reduceMotion && /reduce/.test(q), media: q, addEventListener() {}, removeEventListener() {} });
      const proto = window.HTMLMediaElement.prototype;
      Object.defineProperty(proto, "paused", { configurable: true, get() { return !this.__playing; } });
      proto.play = function () { this.__playing = true; plays.push(this); return Promise.resolve(); };
      proto.pause = function () { this.__playing = false; };
      proto.load = function () {};
    },
  });
  await settle(dom.window);
  return { window: dom.window, document: dom.window.document, plays, close: () => dom.window.close() };
}

// Lets the fetch().then(render) chain and any play().then(...) callbacks run.
export async function settle(window) {
  for (let i = 0; i < 5; i++) await new Promise(r => window.setTimeout(r, 0));
}
