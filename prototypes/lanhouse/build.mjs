// Protótipo "Lan house": gera prototypes/lanhouse/index.html a partir do games.json.
// Uso: node prototypes/lanhouse/build.mjs [--root ../../]   (--root é onde ficam games.json, media/ e favicon.svg)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ISO_CSS } from "./vendor/anatomy/iso-kit.mjs";
import { figure, FIG_CSS, SEATS, WIDTH, HEIGHT } from "./figure.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const ROOT = arg("--root", "../../");
const OUT = arg("--out", join(HERE, "index.html"));
const games = JSON.parse(readFileSync(join(HERE, "../../games.json"), "utf8"))
  .filter((g) => g && g.t && g.d && !isNaN(new Date(g.d)))
  .sort((a, b) => new Date(b.d) - new Date(a.d));

// Quantos jogam: tirado só do texto de cada descrição. Onde a descrição não diz, fica sem número.
const PLAYERS = {
  18311: { min: 1, max: 6, text: "1 a 6" }, // "solo or online co-op up to 6 players"
  18313: { min: 1, max: 8, text: "1 a 8" }, // "sozinho ou em cooperativo online para até 8"
  18312: { min: 2, max: 12, text: "2 a 12" }, // "from 1v1s & 2v2s to full team-based 6v6"
  18310: { min: 2, max: 8, text: "2 a 8" }, // "assimétrico ... para até 8": um professor e os alunos
  18309: { min: 1, max: 4, plus: true, text: "1 a 4+" }, // "co-op para 1 a 4+ jogadores"
  18308: { min: 1, max: 5, text: "1 a 5" }, // "solo ou em coop para até 5"
  18307: { min: 1, max: 6, text: "até 6" }, // "até 6 jogadores"
  18306: { min: 2, max: 4, text: "2 a 4" }, // "2–4 jogadores"
  18300: { min: 3, max: 6, text: "3 a 6" }, // "3–6 jogadores"
  18295: { min: 1, max: 4, text: "1 a 4" }, // "1–4 jogadores"
  18299: { min: 1, max: 6, text: "1 a 6" }, // "1–6 jogadores"
};

const TZ = "America/Sao_Paulo";
const fKey = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const fNum = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric" });
const fMonth = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, month: "long" });
const fWeek = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long" });
const fMon = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, month: "short" });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const site = (u) => (/^https:\/\/online-fix\.me\//.test(u || "") ? u : "https://online-fix.me/");
const media = (u) => (/^media\/[\w.-]+$/.test(u || "") ? ROOT + u : "");
const modes = (g) => [g.coop && "co-op", g.mp && "multiplayer"].filter(Boolean).join(" e ") || "online";
const weekday = (d) => fWeek.format(d).replace("-feira", "");
const dayLabel = (d) => `${weekday(d)}, ${fNum.format(d)} de ${fMonth.format(d)}`;
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const fits = (g, n) => { const p = PLAYERS[g.id]; return p ? n >= p.min && (n <= p.max || p.plus) : null; };

const last = new Date(games[0].d);
const known = games.filter((g) => PLAYERS[g.id]).length;
const countFor = (n) => games.filter((g) => fits(g, n)).length;
const COUNTS = Array.from({ length: SEATS }, (_, i) => countFor(i + 1));
const START = 4;

function seats(g) {
  const p = PLAYERS[g.id];
  const cells = Array.from({ length: SEATS }, (_, i) => {
    const n = i + 1;
    const on = p && n >= p.min && (n <= p.max || p.plus);
    return `<i${on ? " data-on" : ""}></i>`;
  }).join("");
  const more = p && (p.max > SEATS || p.plus) ? `<b aria-hidden="true">+</b>` : "";
  if (!p) return `<span class="seats seats-q"><span class="q" aria-hidden="true">?</span><span class="seats-t">A descrição não diz quantos jogam</span></span>`;
  const label = `${p.text} jogadores`;
  return `<span class="seats" aria-label="${esc(label)}"><span class="cells" aria-hidden="true">${cells}${more}</span><span class="seats-t">${esc(label)}</span></span>`;
}

function row(g, first) {
  const img = media(g.cap), clip = media(g.clip);
  const p = PLAYERS[g.id];
  const d = new Date(g.d);
  return `<li class="game" data-id="${esc(g.id)}" data-min="${p ? p.min : ""}" data-max="${p ? (p.plus ? 99 : p.max) : ""}" data-day="${fKey.format(d)}">
  <a class="game-a" href="${esc(site(g.u))}" target="_blank" rel="noopener">
    <span class="crt">${img ? `<img src="${img}" alt="" width="460" height="215" ${first ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>` : ""}${clip ? `<video data-src="${clip}" muted playsinline preload="none" aria-hidden="true"></video>` : ""}</span>
    <span class="game-b">
      <span class="game-t">${esc(g.t)}</span>
      ${g.desc ? `<span class="game-d">${esc(g.desc)}</span>` : ""}
      <span class="game-m">${cap1(modes(g))}${g.cat ? ` · ${esc(g.cat)}` : ""} · <time datetime="${esc(g.d)}">${fNum.format(d)} ${fMon.format(d).replace('.', '')}</time></span>
    </span>
    ${seats(g)}
    <span class="go"><span class="go-in"><span>Abrir</span><span aria-hidden="true">Abrir</span></span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 9 9 3M4 3h5v5"/></svg></span>
  </a>
</li>`;
}

function byDay() {
  const days = new Map();
  for (const g of games) { const k = fKey.format(new Date(g.d)); if (!days.has(k)) days.set(k, []); days.get(k).push(g); }
  let first = true;
  return [...days].map(([k, gs]) => {
    const d = new Date(gs[0].d);
    const html = `<section class="day" data-group="day">
  <h3 class="day-h"><span class="day-n">${fNum.format(d)}</span><span class="day-l">${cap1(weekday(d))}, ${fMonth.format(d)}<small>${plural(gs.length, "jogo novo", "jogos novos")}</small></span></h3>
  <ol class="games">${gs.map((g) => { const r = row(g, first); first = false; return r; }).join("")}</ol>
</section>`;
    return html;
  }).join("");
}

const LOGO = `<svg width="28" height="28" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--accent)" stroke-width="7"/><path d="M32 32 L32 6 A26 26 0 0 1 54.5 19 Z" fill="var(--accent)" opacity=".5"/><circle cx="23" cy="38" r="7" fill="currentColor"/><circle cx="40" cy="42" r="7" fill="currentColor"/></svg>`;

const CSS = `
/*
VOICE   A lan house de bairro numa sexta à noite: direto, de amigo, sem enfeite.
IDEA    Diga quantos vocês são, ligue essas máquinas, veja quais jogos novos cabem a galera.
PICTURE Fig 1, a fileira: oito estações isométricas e o quadro de força do caixa.
COLOUR  Bege de gabinete antigo (chão), tinta quase preta, vermelho de LED só no que está ligado.
TYPE    Archivo, larguras 62 a 125: condensada nos números grandes, expandida no nome.
LAYOUT  Pôster no topo, a fileira como par assimétrico, a lista como fichas de estação, rodapé com o nome.
*/
@font-face { font-family: "Archivo h1"; src: local("Arial"), local("Helvetica"), local("Roboto"); size-adjust: 74%; }
@font-face { font-family: "Archivo"; font-style: normal; font-weight: 400 900; font-stretch: 62% 125%; font-display: swap; src: url(fonts/archivo.woff2) format("woff2"); }
:root {
  --ground: #e4dfd3; --ground-2: #ece8de; --ink: #161514; --muted: #5b564d; --line: rgba(22, 21, 20, .14); --accent: #d81f2a; --curtain: #161514;
  --ease: cubic-bezier(.23, 1, .32, 1); --ease-drawer: cubic-bezier(.32, .72, 0, 1);
  --f: "Archivo", "Arial Narrow", system-ui, sans-serif;
  --gutter: clamp(16px, 2.2vw, 32px);
  color-scheme: light;
}
* { box-sizing: border-box; }
html { scroll-padding-top: 24px; }
body { margin: 0; background: var(--ground); color: var(--ink); font: 400 17px/1.5 var(--f); -webkit-font-smoothing: antialiased; overflow-x: clip; }
::selection { background: var(--ink); color: var(--ground); }
a { color: inherit; }
img, video { display: block; max-width: 100%; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.skip { position: absolute; left: 12px; top: -60px; z-index: 10; background: var(--ink); color: var(--ground); padding: 10px 14px; border-radius: 6px; text-decoration: none; font-weight: 600; }
.skip:focus { top: 12px; }
.wrap { width: 100%; max-width: 1360px; margin: 0 auto; padding: 0 var(--gutter); }

/* Cabeçalho: os quatro cantos */
.top { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding-top: 22px; font-size: 14px; }
.brand svg path { transform-origin: 32px 32px; transition: transform 600ms var(--ease); }
@media (hover: hover) { .brand:hover svg path { transform: rotate(240deg); } }
.brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 800; font-stretch: 112%; font-size: 17px; letter-spacing: -.01em; text-decoration: none; }
.top nav { display: flex; gap: 22px; }
.top nav a, .foot a { text-decoration: none; position: relative; display: inline-block; padding: 4px 0; }
.top nav a::after, .foot a::after { content: ""; position: absolute; left: 0; right: 0; bottom: 1px; height: 1.5px; background: currentColor; transform: scaleX(0); transform-origin: right; transition: transform 280ms var(--ease); }
@media (hover: hover) { .top nav a:hover::after, .foot a:hover::after { transform: scaleX(1); transform-origin: left; } }
.stamp { color: var(--muted); font-variant-numeric: tabular-nums; }

/* Pôster */
.hero { padding: clamp(28px, 3.4vw, 52px) 0 clamp(20px, 2.4vw, 32px); }
h1 { font-family: "Archivo", "Archivo h1", sans-serif; margin: 0; font-weight: 800; font-stretch: 64%; font-size: clamp(56px, 10.2vw, 168px); line-height: .84; letter-spacing: -.035em; margin-left: -.04em; }
h1 span { display: block; white-space: nowrap; }
.lede { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gutter); margin-top: clamp(18px, 2vw, 28px); align-items: end; }
.lede p { grid-column: 1 / span 5; margin: 0; font-size: clamp(17px, 1.5vw, 20px); color: var(--muted); max-width: 44ch; }
.lede p strong { color: var(--ink); font-weight: 600; }
.latest { grid-column: 9 / -1; display: grid; grid-template-columns: 132px minmax(0, 1fr); gap: 14px; align-items: center; text-decoration: none; padding: 10px; margin: -10px; border-radius: 10px; transition: background-color 200ms ease; }
.latest .crt { width: 132px; }
.latest small { display: block; color: var(--muted); font-size: 13px; }
.latest b { display: block; font-weight: 700; font-stretch: 90%; font-size: 22px; line-height: 1.1; letter-spacing: -.01em; }
@media (hover: hover) { .latest:hover { background: var(--ground-2); } }

/* A fileira */
.row-sec { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gutter); padding: clamp(12px, 2vw, 24px) 0 clamp(48px, 6vw, 88px); align-items: start; }
.row-sec .iso { grid-column: 1 / span 8; grid-row: 1; --anatomy-page: var(--ground); --anatomy-card: var(--ground-2); --anatomy-paper: #fbfaf6; --anatomy-text: var(--muted); --anatomy-strong: var(--ink); --anatomy-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace; --lh-accent: var(--accent); --lh-font: var(--f); --anatomy-muted: #5f5a50; }
.row-sec .iso-caption { color: var(--muted); }
.row-sec .iso-plate { border-radius: 14px; }
.row-sec .iso-stage { aspect-ratio: ${WIDTH} / ${HEIGHT}; }
.row-sec .iso-stage > svg, .row-sec .iso-stage img { display: block; width: 100%; height: auto; }
.ctl { grid-column: 9 / -1; grid-row: 1; position: sticky; top: 24px; padding-top: 8px; }
.ctl h2 { margin: 0 0 6px; font-weight: 800; font-stretch: 80%; font-size: clamp(34px, 3.6vw, 52px); line-height: .95; letter-spacing: -.025em; text-wrap: balance; }
.ctl > p { margin: 0 0 14px; color: var(--muted); max-width: 34ch; }
.dial { display: flex; align-items: center; gap: 14px; }
.big { font-weight: 800; font-stretch: 62%; font-size: clamp(110px, 10vw, 160px); line-height: .78; letter-spacing: -.04em; font-variant-numeric: tabular-nums; min-width: .62em; text-align: center; }
.step { width: 52px; height: 52px; border-radius: 50%; border: 1.5px solid var(--ink); background: transparent; color: var(--ink); font: 700 24px/1 var(--f); cursor: pointer; display: grid; place-items: center; transition: background-color 180ms var(--ease), color 180ms var(--ease), transform 140ms var(--ease); }
@media (hover: hover) { .step:hover { background: var(--ink); color: var(--ground); } }
.step:active { transform: scale(.94); }
.step:disabled { opacity: .3; pointer-events: none; }
.verdict { margin: 14px 0 18px; font-size: 19px; line-height: 1.35; max-width: 30ch; }
.verdict b { font-weight: 700; }
.cta { display: inline-flex; align-items: center; gap: 10px; height: 52px; padding: 0 22px; border-radius: 999px; background: var(--ink); color: var(--ground); text-decoration: none; font-weight: 600; overflow: hidden; position: relative; isolation: isolate; }
.cta::before { content: ""; position: absolute; inset: 0; background: var(--accent); z-index: -1; transform: scaleY(.04); opacity: 0; transition: transform 320ms var(--ease), opacity 120ms; }
@media (hover: hover) { .cta:hover::before { transform: none; opacity: 1; } }
.cta:active { transform: scale(.97); }
.note { margin-top: 18px; font-size: 13px; color: var(--muted); max-width: 40ch; }

/* Monitor (capas) */
.crt { position: relative; display: block; aspect-ratio: 460 / 215; border-radius: 9px; overflow: hidden; background: #1a1a19; box-shadow: 0 0 0 5px #fbfaf6, 0 0 0 6px var(--line), 0 10px 24px -12px rgba(22,21,20,.5); }
.crt img, .crt video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.crt video { opacity: 0; transform: scaleY(.012); filter: brightness(2.2); transition: transform 300ms var(--ease), filter 300ms var(--ease), opacity 60ms; }
.crt.on video { opacity: 1; transform: none; filter: none; }
.crt::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(0,0,0,.08) 0 1px, transparent 1px 3px); mix-blend-mode: multiply; }

/* Jogos */
.list { padding: clamp(40px, 5vw, 72px) 0 0; border-top: 1px solid var(--line); }
.list-h { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gutter); align-items: end; margin-bottom: 28px; }
.list-h h2 { grid-column: 1 / span 7; margin: 0; font-weight: 800; font-stretch: 72%; font-size: clamp(48px, 7vw, 112px); line-height: .88; letter-spacing: -.035em; }
.list-h p { grid-column: 9 / -1; margin: 0; color: var(--muted); }
.list-h p b { color: var(--ink); }
.reset { margin-left: 6px; border: 0; background: none; padding: 0; font: inherit; color: var(--ink); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.day, .fitgrp { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gutter); padding: 28px 0 8px; border-top: 1px solid var(--line); }
.day-h, .fitgrp h3 { grid-column: 1 / span 2; margin: 0; position: sticky; top: 20px; align-self: start; }
.day-n { display: block; font-weight: 800; font-stretch: 62%; font-size: 76px; line-height: .8; letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
.day-l { display: block; margin-top: 10px; font-size: 14px; font-weight: 600; }
.day-l small, .fitgrp h3 small { display: block; font-weight: 400; color: var(--muted); }
.fitgrp h3 { font-weight: 800; font-stretch: 75%; font-size: 30px; line-height: .95; letter-spacing: -.02em; }
.fitgrp h3 small { margin-top: 8px; font: 400 14px/1.4 var(--f); letter-spacing: 0; }
.games { grid-column: 3 / -1; list-style: none; margin: 0; padding: 0; }
.game + .game { border-top: 1px solid var(--line); }
.game-a { display: grid; grid-template-columns: minmax(0, 228px) minmax(0, 1fr) 170px 92px; gap: 24px; align-items: center; padding: 18px 0; text-decoration: none; }
.game-t { display: block; font-weight: 700; font-stretch: 92%; font-size: 23px; line-height: 1.1; letter-spacing: -.012em; }
.game-d { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-top: 6px; font-size: 15px; color: var(--muted); max-width: 60ch; }
.game-m { display: block; margin-top: 8px; font-size: 13px; color: var(--muted); }
.seats { display: grid; gap: 8px; font-size: 13px; color: var(--muted); }
.cells { display: flex; gap: 3px; align-items: center; }
.cells i { width: 14px; height: 14px; border-radius: 3px; border: 1.5px solid rgba(22,21,20,.22); }
.cells i[data-on] { background: var(--ink); border-color: var(--ink); }
.cells i[data-here] { box-shadow: 0 0 0 2px var(--ground), 0 0 0 3.5px var(--accent); }
.cells i[data-here][data-on] { background: var(--accent); border-color: var(--accent); }
.seats-q { grid-template-columns: 26px minmax(0, 1fr); align-items: center; gap: 10px; }
.seats-q .q { width: 26px; height: 26px; border-radius: 6px; border: 1.5px dashed rgba(22,21,20,.35); display: grid; place-items: center; font-weight: 700; color: var(--muted); }
.cells b { margin-left: 3px; font-weight: 700; color: var(--ink); }
.go { justify-self: end; display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 14px; border-radius: 999px; border: 1.5px solid var(--ink); font-size: 14px; font-weight: 600; transition: background-color 200ms var(--ease), color 200ms var(--ease); }
.go-in { display: grid; height: 1.3em; overflow: hidden; line-height: 1.3; }
.go-in span { transition: transform 300ms var(--ease); }
.go svg { width: 11px; height: 11px; fill: none; stroke: currentColor; stroke-width: 1.6; transition: transform 300ms var(--ease); }
@media (hover: hover) {
  .game-a:hover .go { background: var(--ink); color: var(--ground); }
  .game-a:hover .go-in span { transform: translateY(-100%); }
  .game-a:hover .go svg { transform: translate(2px, -2px); }
  .game-a:hover .game-t { text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 4px; }
}
.game-a:active .crt { transform: scale(.985); }
.game[data-fit="no"] .crt img { filter: grayscale(1) brightness(.45); }
.game[data-fit="no"] .game-t, .game[data-fit="no"] .game-d { color: var(--muted); }

/* Ligar como tubo: a capa abre de um traço quando entra na tela */
.js .crt.boot img { animation: boot 420ms var(--ease) both; }
@keyframes boot { 0% { transform: scaleY(.012); filter: brightness(3); } 55% { transform: scaleY(1); filter: brightness(1.4); } 100% { transform: none; filter: none; } }

/* Rodapé */
.foot { margin-top: clamp(80px, 10vw, 140px); background: var(--curtain); color: var(--ground); padding: clamp(40px, 5vw, 64px) 0 28px; }
.foot .name { font-weight: 800; font-stretch: 125%; font-size: clamp(44px, 10.6vw, 172px); line-height: .85; letter-spacing: -.045em; margin: 0 0 clamp(28px, 4vw, 48px) -.03em; white-space: nowrap; }
.foot-g { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gutter); font-size: 14px; color: #b9b3a6; }
.foot-g p { margin: 0; grid-column: span 4; max-width: 44ch; }
.foot-g p:last-child { grid-column: 10 / -1; text-align: right; }
.foot-g strong { color: var(--ground); font-weight: 600; }

@media (max-width: 1100px) {
  .game-a { grid-template-columns: minmax(0, 200px) minmax(0, 1fr) 150px; }
  .go { display: none; }
}
@media (max-width: 900px) {
  .row-sec .iso, .ctl { grid-column: 1 / -1; }
  .row-sec .iso { grid-row: 2; }
  .ctl { position: static; display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 20px; align-items: end; }
  .ctl h2, .ctl > p, .verdict, .ctl .cta, .note { grid-column: 1; }
  .dial { grid-column: 2; grid-row: 1 / span 3; }
  .lede p, .latest { grid-column: 1 / -1; }
  .day-h, .fitgrp h3 { grid-column: 1 / -1; position: static; display: flex; gap: 12px; align-items: baseline; }
  .day-n { font-size: 44px; }
  .day-l { margin: 0; }
  .games { grid-column: 1 / -1; }
  .list-h h2, .list-h p { grid-column: 1 / -1; }
}
@media (max-width: 600px) {
  body { font-size: 16px; }
  .top nav { display: none; }
  h1 { font-size: clamp(52px, 18.4vw, 88px); }
  h1 span { white-space: normal; }
  .ctl { display: block; }
  .ctl .note, .ctl .cta { display: none; }
  .verdict { margin: 12px 0 16px; }
  .row-sec .iso-stage { margin: 0 -10px; }
  .dial { margin: 8px 0 0; }
  .big { font-size: 128px; }
  .game-a { grid-template-columns: 112px minmax(0, 1fr); gap: 8px 14px; align-items: start; padding: 16px 0; }
  .game-a .crt { border-radius: 6px; box-shadow: 0 0 0 3px #fbfaf6, 0 0 0 4px var(--line); }
  .game-t { font-size: 19px; }
  .game-d { -webkit-line-clamp: 2; font-size: 14px; }
  .seats { grid-column: 2; }
  .cells i { width: 12px; height: 12px; }
  .foot-g p, .foot-g p:last-child { grid-column: 1 / -1; text-align: left; }
}
@media (prefers-reduced-motion: reduce) {
  .js .crt.boot img { animation: none; }
  .crt video { display: none; }
  * { transition-duration: 0ms !important; }
}
`;

const JS = `
{
const SEATS = ${SEATS};
const START = ${START};
const COUNTS = ${JSON.stringify(COUNTS)};
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
document.documentElement.classList.add("js");

/* ── A fileira: o modelo é um número só, quantos jogam. Tudo na figura e no texto sai dele. ── */
const stage = document.querySelector(".iso-stage");
const readout = document.querySelector("[data-readout]");
const big = document.querySelector("[data-big]");
const verdict = document.querySelector("[data-verdict]");
const minus = document.querySelector("[data-step='-1']"), plus = document.querySelector("[data-step='1']");
let fig = null, screens = [], beams = [], leds = [], levers = [];
const power = [...Array(SEATS)].map((_, i) => (i < START ? 1 : 0));
let n = START, touring = !reduce.matches, clock = 0, visible = false;

const say = (k) => k === 1 ? "1 pessoa" : k + " pessoas";
function show(k) {
  if (fig) for (let i = 0; i < SEATS; i++) {
    const on = i < k;
    levers[i][0].style.display = on ? "none" : "";
    levers[i][1].style.display = on ? "" : "none";
    leds[i].forEach((g) => g.toggleAttribute("data-on", on));
  }
  const c = COUNTS[k - 1];
  const text = k + (k === 1 ? " jogador" : " jogadores") + " · " + c + (c === 1 ? " jogo cabe" : " jogos cabem");
  if (readout.textContent !== text) readout.textContent = text;
  big.textContent = k;
  verdict.innerHTML = "<b>" + c + (c === 1 ? " jogo novo cabe " : " jogos novos cabem ") + say(k) + "</b> jogando junto.";
  minus.disabled = k <= 1; plus.disabled = k >= SEATS;
  stage.setAttribute("aria-valuenow", k);
  stage.setAttribute("aria-valuetext", text);
}
function paint() {
  if (!fig) return;
  for (let i = 0; i < SEATS; i++) {
    const s = power[i], el = screens[i];
    const sy = Math.max(0.012, Math.min(1, s * 1.6));
    const cx = +el.dataset.cx, cz = -el.dataset.cz;
    el.style.opacity = s > 0.01 ? Math.min(1, 0.35 + s) : 0;
    el.setAttribute("transform", "translate(" + cx + " " + cz + ") scale(1 " + sy.toFixed(3) + ") translate(" + (-cx) + " " + (-cz) + ")");
    beams[i].style.opacity = s > 0.01 && s < 0.6 ? (1 - s / 0.6).toFixed(2) : 0;
  }
}
// A volta sozinha só acontece até a pessoa mexer; a lista nunca segue a volta, só a escolha.
const TOUR = [4, 2, 6, 3, 8, 5];
function step(time, deltaTime) {
  const dt = Math.min(deltaTime / 1000, 1 / 20);
  if (touring && visible) { clock += dt; const k = TOUR[Math.floor(clock / 2.6) % TOUR.length]; if (k !== n) { n = k; show(n); } }
  let moving = false;
  for (let i = 0; i < SEATS; i++) {
    const want = i < n ? 1 : 0;
    // Liga como tubo esquentando; desliga mais rápido, colapsando no traço.
    const rate = want ? 7 : 14;
    const next = reduce.matches ? want : power[i] + (want - power[i]) * (1 - Math.exp(-dt * rate));
    power[i] = Math.abs(want - next) < 0.003 ? want : next;
    if (power[i] !== want) moving = true;
  }
  paint();
  if (!moving && !touring) gsap.ticker.remove(step);
}
const run = () => { if (!fig || !window.gsap) return; gsap.ticker.remove(step); if (visible || !touring) gsap.ticker.add(step); };
new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) run(); else if (touring && window.gsap) gsap.ticker.remove(step); }, { rootMargin: "80px 0px" }).observe(stage);

function choose(k) {
  k = Math.max(1, Math.min(SEATS, k));
  touring = false;
  n = k; show(n); run();
  filter(n);
}
document.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => choose(n + +b.dataset.step)));
stage.addEventListener("keydown", (e) => {
  let k = null;
  if (e.key === "ArrowRight" || e.key === "ArrowUp") k = n + 1;
  if (e.key === "ArrowLeft" || e.key === "ArrowDown") k = n - 1;
  if (e.key === "Home") k = 1;
  if (e.key === "End") k = SEATS;
  if (/^[1-8]$/.test(e.key)) k = +e.key;
  if (k === null) return;
  e.preventDefault(); choose(k);
});
show(n);

// A figura vem num arquivo à parte (o HTML da lista chega antes); o espaço dela já está reservado.
fetch(stage.dataset.src).then((r) => r.ok ? r.text() : Promise.reject(r.status)).then((svg) => {
  stage.innerHTML = svg;
  fig = stage.querySelector(".lh-fig");
  screens = [...fig.querySelectorAll("[data-screen]")].sort((a, b) => a.dataset.screen - b.dataset.screen);
  beams = [...fig.querySelectorAll("[data-beam]")].sort((a, b) => a.dataset.beam - b.dataset.beam);
  leds = [...Array(SEATS)].map((_, i) => fig.querySelectorAll("[data-led='" + i + "']"));
  levers = [...Array(SEATS)].map((_, i) => [fig.querySelector("[data-switch='" + i + "'][data-pos='off']"), fig.querySelector("[data-switch='" + i + "'][data-pos='on']")]);
  fig.querySelectorAll("[data-station]").forEach((g) => g.addEventListener("click", () => choose(+g.dataset.station + 1)));
  show(n); paint(); run();
}).catch(() => {});

/* ── A lista: por dia, ou separada pelo que cabe a galera ── */
const list = document.querySelector("[data-list]");
const head = document.querySelector("[data-list-state]");
const original = list.innerHTML;
function filter(k) {
  if (!k) { list.innerHTML = original; head.innerHTML = head.dataset.base; wireRows(); return; }
  const rows = [...new DOMParser().parseFromString("<ol>" + original.replace(/<\\/?section[^>]*>|<h3[\\s\\S]*?<\\/h3>|<\\/?ol[^>]*>/g, "") + "</ol>", "text/html").querySelectorAll(".game")];
  const yes = [], unknown = [], no = [];
  rows.forEach((r) => {
    const min = +r.dataset.min, max = +r.dataset.max;
    r.querySelectorAll(".cells i").forEach((c, i) => c.toggleAttribute("data-here", i === k - 1));
    if (!r.dataset.min) { r.dataset.fit = "unknown"; unknown.push(r); }
    else if (k >= min && k <= max) { r.dataset.fit = "yes"; yes.push(r); }
    else { r.dataset.fit = "no"; no.push(r); }
  });
  const grp = (title, sub, rs) => rs.length ? '<section class="fitgrp"><h3>' + title + "<small>" + sub + '</small></h3><ol class="games">' + rs.map((r) => r.outerHTML).join("") + "</ol></section>" : "";
  list.innerHTML =
    grp("Cabe todo mundo", yes.length + (yes.length === 1 ? " jogo para " : " jogos para ") + say(k), yes) +
    grp("Não dizem quantos", "A descrição não fala de número de jogadores. Vale conferir na página.", unknown) +
    grp("Não cabem " + k, "Pedem " + (k < 3 ? "mais" : "outro número de") + " jogadores.", no);
  head.innerHTML = "Mostrando para <b>" + say(k) + "</b>. <button class='reset' type='button'>Voltar para a lista por dia</button>";
  head.querySelector(".reset").addEventListener("click", () => { chosen = false; filter(0); });
  wireRows();
}

/* ── Capas: ligam como tubo ao entrar na tela; o trecho do trailer liga ao passar o mouse ── */
const skip = (v) => (v.duration > 6 || !isFinite(v.duration) ? 3 : 0);
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("boot"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
function wireRows() {
  document.querySelectorAll(".game .crt").forEach((c) => { if (!c.dataset.w) { c.dataset.w = 1; if (c.getBoundingClientRect().top > innerHeight) io.observe(c); } });
  if (reduce.matches || !matchMedia("(hover: hover)").matches) return;
  document.querySelectorAll(".game-a, .latest").forEach((a) => {
    if (a.dataset.w) return; a.dataset.w = 1;
    const crt = a.querySelector(".crt"), v = crt.querySelector("video");
    if (!v) return;
    let t;
    const on = () => { clearTimeout(t); t = setTimeout(() => { if (!v.src) { v.src = v.dataset.src; v.addEventListener("loadedmetadata", () => { v.currentTime = skip(v); }, { once: true }); v.addEventListener("ended", () => { v.currentTime = skip(v); v.play().catch(() => {}); }); } v.play().then(() => crt.classList.add("on")).catch(() => {}); }, 110); };
    const off = () => { clearTimeout(t); crt.classList.remove("on"); setTimeout(() => v.pause(), 300); };
    a.addEventListener("pointerenter", on); a.addEventListener("pointerleave", off);
    a.addEventListener("focus", on); a.addEventListener("blur", off);
  });
}
wireRows();
}
`;

const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Radar Co-op · jogos novos para jogar com a galera</title>
<meta name="description" content="Todo dia, os jogos co-op e multiplayer que acabaram de sair. Diga quantos vocês são e veja quais cabem a galera.">
<meta property="og:title" content="Radar Co-op">
<meta property="og:description" content="Jogos novos para jogar com a galera, atualizado todo dia.">
<meta property="og:locale" content="pt_BR">
<meta property="og:image" content="og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#e4dfd3">
<link rel="icon" type="image/svg+xml" href="${ROOT}favicon.svg">
<link rel="preload" href="fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<style>${ISO_CSS}${FIG_CSS}${CSS}</style>
</head>
<body>
<a class="skip" href="#jogos">Pular para a lista de jogos</a>
<div class="wrap">
  <header class="top">
    <a class="brand" href="#">${LOGO}Radar Co-op</a>
    <nav aria-label="Seções"><a href="#fileira">Quantos vocês são</a><a href="#jogos">Jogos</a></nav>
    <span class="stamp">Atualizado ${fNum.format(last)} de ${fMonth.format(last)}</span>
  </header>

  <main>
    <section class="hero">
      <h1><span>Jogos novos para</span> <span>jogar com a galera</span></h1>
      <div class="lede">
        <p>Todo dia, os jogos <strong>co-op e multiplayer</strong> que acabaram de sair, com capa e trecho do trailer. São ${games.length} na lista agora.</p>
        <a class="latest" href="${esc(site(games[0].u))}" target="_blank" rel="noopener">
          <span class="crt"><img src="${media(games[0].cap)}" alt="" width="460" height="215" fetchpriority="high">${media(games[0].clip) ? `<video data-src="${media(games[0].clip)}" muted playsinline preload="none" aria-hidden="true"></video>` : ""}</span>
          <span><small>Chegou por último, ${weekday(last)}</small><b>${esc(games[0].t)}</b></span>
        </a>
      </div>
    </section>

    <section class="row-sec" id="fileira" aria-labelledby="fileira-h">
      <div class="ctl">
        <h2 id="fileira-h">Quantos vão jogar?</h2>
        <p>Ligue uma máquina para cada um. A lista separa os jogos em que todo mundo cabe.</p>
        <div class="dial">
          <button class="step" type="button" data-step="-1" aria-label="Menos uma pessoa">−</button>
          <output class="big" data-big aria-live="polite">${START}</output>
          <button class="step" type="button" data-step="1" aria-label="Mais uma pessoa">+</button>
        </div>
        <p class="verdict" data-verdict><b>${COUNTS[START - 1]} jogos novos cabem ${START} pessoas</b> jogando junto.</p>
        <a class="cta" href="#jogos">Ver os jogos</a>
        <p class="note">O número de jogadores vem da descrição de cada jogo. ${games.length - known} de ${games.length} não dizem, e esses a gente não chuta.</p>
      </div>
      <div class="iso" data-theme="light">
        <figure class="iso-figure"><div class="iso-plate"><div class="iso-plate-corners" aria-hidden="true"><span class="iso-plate-corner" data-corner="fig">Fig 1</span><span class="iso-plate-corner" data-corner="title">A fileira</span><span class="iso-plate-corner" data-corner="hint">Clique numa máquina</span><span class="iso-plate-corner" data-corner="readout" data-readout></span></div>
          <div class="iso-stage" data-src="fileira.svg" tabindex="0" role="slider" aria-label="Quantas pessoas vão jogar. Setas mudam o número." aria-valuemin="1" aria-valuemax="${SEATS}" aria-valuenow="${START}"><noscript><img src="fileira.svg" alt="" width="${WIDTH}" height="${HEIGHT}"></noscript></div>
        </div><figcaption class="iso-legend"><span class="iso-caption">Oito máquinas e o quadro de força do caixa. Cada chave ligada acende uma estação; o número de telas acesas é o tamanho da galera.</span></figcaption></figure>
      </div>
    </section>

    <section class="list" id="jogos" aria-labelledby="jogos-h">
      <div class="list-h">
        <h2 id="jogos-h">Chegaram agora</h2>
        <p data-list-state data-base="Do mais novo para o mais antigo, por dia. Escolha quantos vocês são para separar o que cabe.">Do mais novo para o mais antigo, por dia. Escolha quantos vocês são para separar o que cabe.</p>
      </div>
      <div data-list>${byDay()}</div>
    </section>
  </main>
</div>
<footer class="foot">
  <div class="wrap">
    <p class="name" aria-hidden="true">Radar Co-op</p>
    <div class="foot-g">
      <p><strong>Página não oficial</strong>, sem vínculo com online-fix.me. Imagens, descrições e trechos de trailer vêm da página de cada jogo na Steam.</p>
      <p>A lista é atualizada todo dia. Cada jogo abre a página original, em russo.</p>
      <p><a href="#">Voltar ao topo</a></p>
    </div>
  </div>
</footer>
<script src="vendor/gsap.min.js"></script>
<script>${JS}</script>
</body>
</html>`;

writeFileSync(OUT, html);
writeFileSync(join(dirname(OUT), "fileira.svg"), figure().replace("<svg", `<svg data-power="${START}"`));
console.log("wrote", OUT, (html.length / 1024).toFixed(0) + " KB", "counts", COUNTS.join(","));
