// Valida games.json e a pasta media/ contra as invariantes que o site e os scripts assumem.
// Uso: node tests/check-games.mjs [pasta-do-site]   (sai com código 1 se houver erro)
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KEYS = new Set(["t", "u", "d", "rel", "via", "coop", "mp", "cat", "id", "cap", "img", "clip", "appid", "desc", "upd", "first"]);
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const MEDIA = { cap: "capsule.jpg", img: "img.jpg", clip: "clip.mp4" };

function isIso(s) {
  if (typeof s !== "string" || !ISO.test(s)) return false;
  const d = new Date(s);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 19) + "Z" === s;
}
function isDmy(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return d.getUTCDate() === +m[1] && d.getUTCMonth() === +m[2] - 1;
}

// games: o conteúdo de games.json; media: Map nome -> tamanho em bytes dos arquivos em media/.
export function validate(games, media = new Map()) {
  const errors = [], warnings = [];
  if (!Array.isArray(games)) return { errors: ["games.json não é uma lista"], warnings };
  const seen = new Set(), used = new Set();
  games.forEach((g, i) => {
    const at = `#${i} (${g && g.id})`;
    const err = m => errors.push(`${at}: ${m}`);
    if (!g || typeof g !== "object" || Array.isArray(g)) return err("não é um objeto");
    for (const k of Object.keys(g)) if (!KEYS.has(k)) err(`campo desconhecido "${k}"`);
    if (typeof g.id !== "string" || !/^\d+$/.test(g.id)) err("id deve ser texto só com dígitos");
    else if (seen.has(g.id)) err("id repetido"); else seen.add(g.id);
    if (typeof g.t !== "string" || !g.t.trim()) err("t (título) vazio");
    const u = typeof g.u === "string" && /^https:\/\/online-fix\.me\/games\/[^/]+\/(\d+)-[^/]*\.html$/.exec(g.u);
    if (!u) err(`u fora do formato esperado: ${g.u}`); else if (u[1] !== g.id) err(`id ${g.id} difere do número no link (${u[1]})`);
    if (!isIso(g.d)) err(`d não é data UTC ISO (aaaa-mm-ddThh:mm:ssZ): ${g.d}`);
    if (g.rel !== "" && !isDmy(g.rel)) err(`rel não é dd/mm/aaaa: ${g.rel}`);
    if (typeof g.via !== "string") err("via deve ser texto");
    if (typeof g.coop !== "boolean" || typeof g.mp !== "boolean") err("coop e mp devem ser booleanos");
    if (typeof g.cat !== "string" || !g.cat) err("cat vazio");
    else if (/^[a-z]+$/.test(g.cat)) warnings.push(`${at}: categoria sem tradução "${g.cat}" (adicione ao mapa em scripts/sync-feed.ps1)`);
    if ("desc" in g && typeof g.desc !== "string") err("desc deve ser texto");
    if ("appid" in g && !(Number.isInteger(g.appid) && g.appid > 0)) err("appid deve ser inteiro positivo");
    for (const [k, suffix] of Object.entries(MEDIA)) {
      if (!(k in g)) continue;
      const want = `media/${g.id}-${suffix}`;
      if (g[k] !== want) { err(`${k} deveria ser ${want}, é ${g[k]}`); continue; }
      const name = want.slice(6);
      used.add(name);
      if (!media.has(name)) err(`${want} não existe`);
      else if (!media.get(name)) err(`${want} está vazio`);
    }
    if ("upd" in g || "first" in g) {
      if (g.upd !== true) err("upd, quando presente, deve ser true");
      if (!isIso(g.first)) err("jogo atualizado precisa de first (data da primeira publicação)");
      else if (isIso(g.d) && !(g.first < g.d)) err(`first (${g.first}) deve ser anterior a d (${g.d})`);
    }
    if (i > 0 && isIso(g.d) && isIso(games[i - 1]?.d) && games[i - 1].d < g.d) err("lista fora de ordem (d deve ser decrescente)");
  });
  for (const name of media.keys()) if (!used.has(name)) warnings.push(`media/${name} não é usado por nenhum jogo`);
  return { errors, warnings };
}

export function load(site) {
  const games = JSON.parse(readFileSync(join(site, "games.json"), "utf8").replace(/^﻿/, ""));
  const dir = join(site, "media");
  const media = new Map(existsSync(dir) ? readdirSync(dir).map(f => [f, statSync(join(dir, f)).size]) : []);
  return { games, media };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const site = resolve(process.argv[2] || join(fileURLToPath(import.meta.url), "..", ".."));
  const { games, media } = load(site);
  const { errors, warnings } = validate(games, media);
  for (const w of warnings) console.log(process.env.GITHUB_ACTIONS ? `::warning::${w}` : `aviso: ${w}`);
  for (const e of errors) console.log(process.env.GITHUB_ACTIONS ? `::error::${e}` : `erro: ${e}`);
  console.log(`${games.length} jogos, ${errors.length} erros, ${warnings.length} avisos`);
  process.exit(errors.length ? 1 : 0);
}
