// Testes de propriedade da lógica do index.html: escape de HTML, paginação por dia e agrupamento.
// Roda o <script> da página numa VM com um DOM mínimo de mentira.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { validate, load } from "./check-games.mjs";

const root = new URL("..", import.meta.url);
const html = readFileSync(new URL("index.html", root), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function page() {
  const el = { innerHTML: "", addEventListener() {} };
  const ctx = vm.createContext({
    Intl, Date, Map, Math, String, Array, Number, isNaN, console,
    window: { matchMedia: () => ({ matches: true }) },
    document: { getElementById: () => el, querySelectorAll: () => [] },
    fetch: () => new Promise(() => {}),
  });
  vm.runInContext(script, ctx);
  const run = src => vm.runInContext(src, ctx);
  return { run, el };
}

// Gerador pseudoaleatório determinístico (mulberry32), para que uma falha seja reproduzível pela semente.
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const NASTY = ['<', '>', '"', "'", "&", "`", "${", "</a>", "<img src=x onerror=alert(1)>", "\" onmouseover=\"x", "javascript:", " ", "é", "😀", " ", "media/", ".."];
const randStr = r => Array.from({ length: Math.floor(r() * 6) }, () => r() < 0.6 ? NASTY[Math.floor(r() * NASTY.length)] : String.fromCharCode(32 + Math.floor(r() * 95))).join("");
// Estrutura do HTML = sequência de caracteres que podem abrir/fechar tags ou atributos.
const shape = s => s.replace(/[^<>"']/g, "");

test("nenhum campo de jogo consegue alterar a estrutura do HTML gerado (XSS)", () => {
  const { run } = page();
  const leadHtml = run("leadHtml");
  const base = { t: "x", d: "2026-12-01T00:00:00Z", u: "https://online-fix.me/games/a/1-a.html", cat: "c", desc: "d", cap: "media/1-capsule.jpg", clip: "media/1-clip.mp4", coop: true, mp: false };
  const ref = shape(leadHtml(base));
  const r = rng(1);
  for (let i = 0; i < 5000; i++) {
    const g = { ...base };
    for (const k of ["t", "desc", "cat"]) g[k] = randStr(r) || "x";
    const out = leadHtml(g);
    assert.equal(shape(out), ref, `seed=1 iter=${i} ${JSON.stringify(g)}`);
  }
  // Link e mídia hostis: a estrutura fica igual a uma das 4 variantes válidas (com/sem capa, com/sem trailer)
  // e todo href/src aponta para online-fix.me ou para media/.
  const shapes = new Set([[1, 1], [1, 0], [0, 1], [0, 0]].map(([c, v]) => shape(leadHtml({ ...base, cap: c ? base.cap : "", clip: v ? base.clip : "" }))));
  for (let i = 0; i < 5000; i++) {
    const g = { ...base, u: randStr(r), cap: randStr(r), img: randStr(r), clip: randStr(r) };
    const out = leadHtml(g);
    assert.ok(shapes.has(shape(out)), `iter=${i} ${JSON.stringify(g)}`);
    for (const [, attr, v] of out.matchAll(/(href|src|data-src)="([^"]*)"/g)) assert.match(v, attr === "href" ? /^https:\/\/online-fix\.me\// : /^media\/[\w.-]+$/);
  }
});

test("a paginação nunca corta um dia ao meio e sempre avança", () => {
  const { run } = page();
  const visible = run("visible"), dayKey = run("dayKey");
  const r = rng(2);
  for (let iter = 0; iter < 3000; iter++) {
    const n = Math.floor(r() * 80);
    let t = Date.UTC(2026, 11, 31);
    const items = Array.from({ length: n }, () => ({ d: new Date((t -= Math.floor(r() * 3 ** (1 + Math.floor(r() * 10))) * 1000)).toISOString() }));
    const page = 1 + Math.floor(r() * 40);
    const v = visible(items, page);
    assert.ok(v.length >= Math.min(page, n), "mostra ao menos n jogos");
    for (let i = 0; i < v.length; i++) assert.equal(v[i], items[i], "é um prefixo da lista");
    if (v.length && v.length < n) assert.notEqual(dayKey(items[v.length]), dayKey(v.at(-1)), `dia cortado: page=${page} iter=${iter}`);
    if (v.length > page) assert.equal(dayKey(v[page - 1]), dayKey(v.at(-1)), "só estende para completar o último dia");
  }
});

test("contraexemplo antigo: 31 jogos no mesmo dia aparecem juntos na primeira página", () => {
  const { run } = page();
  const items = Array.from({ length: 31 }, (_, i) => ({ d: `2026-12-03T${String(10 + (i % 10)).padStart(2, "0")}:00:${String(59 - i).padStart(2, "0")}Z` }));
  assert.equal(run("visible")(items, 30).length, 31);
});

test("o agrupamento por dia usa o fuso de Brasília", () => {
  const { run } = page();
  const days = run("groupByDay")([{ d: "2026-12-03T02:59:59Z" }, { d: "2026-12-03T03:00:00Z" }]);
  assert.equal(days.size, 2, "02:59Z é 23:59 do dia anterior em São Paulo");
});

test("render() mostra todos os jogos com os dias completos", () => {
  // 45 jogos, 20 por dia (fuso de Brasília): com PAGE = 30 o segundo dia ficava cortado em 10.
  const { run, el } = page();
  run(`ITEMS = ${JSON.stringify(Array.from({ length: 45 }, (_, i) => ({ id: String(i), t: "J" + i, d: new Date(Date.UTC(2026, 11, 10 - Math.floor(i / 20), 20, 59 - i, 0)).toISOString(), coop: true })))}; shown = PAGE; render();`);
  // "N jogos" de cada dia exibido tem que ser o total real daquele dia, não só a parte que coube na página.
  const counts = [...el.innerHTML.matchAll(/(\d+) jogos?</g)].map(m => +m[1]);
  const totals = [...run("groupByDay")(run("ITEMS")).values()].map(g => g.length).slice(0, counts.length);
  assert.deepEqual(counts, totals);
  assert.equal(counts.reduce((a, b) => a + b, 0), (el.innerHTML.match(/class="lead"/g) || []).length);
});

test("o games.json do repositório passa no validador", () => {
  const { games, media } = load(fileURLToPath(root));
  const { errors } = validate(games, media);
  assert.deepEqual(errors, []);
});

test("o validador pega cada tipo de violação", () => {
  const ok = { t: "A", u: "https://online-fix.me/games/x/5-a.html", d: "2026-12-02T00:00:00Z", rel: "", via: "", coop: true, mp: false, cat: "Ação", id: "5" };
  const bad = [
    [{ ...ok, id: "6" }, /difere/], [{ ...ok, d: "2026-12-02 00:00" }, /UTC ISO/], [{ ...ok, d: "2026-02-30T00:00:00Z" }, /UTC ISO/], [{ ...ok, d: "2026-13-01T00:00:00Z" }, /UTC ISO/], [{ ...ok, upd: true, first: "2026-00-01T00:00:00Z" }, /first/],
    [{ ...ok, rel: "31/02/2026" }, /dd\/mm/], [{ ...ok, cap: "media/7-capsule.jpg" }, /deveria/], [{ ...ok, cap: "media/5-capsule.jpg" }, /não existe/],
    [{ ...ok, upd: true }, /first/], [{ ...ok, upd: true, first: "2026-12-03T00:00:00Z" }, /anterior/], [{ ...ok, extra: 1 }, /desconhecido/],
    [{ ...ok, coop: "true" }, /booleanos/], [{ ...ok, appid: 0 }, /appid/],
  ];
  for (const [g, re] of bad) assert.match(validate([g]).errors.join("\n"), re, JSON.stringify(g));
  assert.match(validate([ok, ok]).errors.join(), /repetido/);
  assert.match(validate([{ ...ok, id: "4", u: ok.u.replace("5-", "4-"), d: "2026-12-01T00:00:00Z" }, ok]).errors.join(), /fora de ordem/);
  assert.match(validate([{ ...ok, cat: "simulator" }]).warnings.join(), /sem tradução/);
  assert.deepEqual(validate([ok]).errors, []);
});
