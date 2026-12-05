// Fig 1: a fileira da lan house. Oito estações em duas fileiras e o quadro de força do caixa.
// Cada chave ligada no quadro liga uma estação: monitor de tubo, LED do gabinete.
// Desenhado com o kit do anatomy (MIT, wheresryan22/anatomy), em SVG puro gerado no build.
import * as k from "./vendor/anatomy/iso-kit.mjs";

export const WIDTH = 760;
export const HEIGHT = 430;
export const SEATS = 8;

const PITCH = 78;
const COLS = [-117, -39, 39, 117];
const ROWS_Y = [-46, 50];
const DESK = { w: 66, d: 40 };
const DESK_Z = 44;
const DESK_T = 3;
const TOP = DESK_Z + DESK_T;
const PLATE = { x: -168, y: -86, w: 336 + 62, d: 186, r: 10 };
const PLATE_H = 8;
const FOOT_H = 4;
const PANEL = { x: 172, y: -58, w: 34, d: 122, r: 3 };
const PANEL_H = 34;

const MON = { w: 36, d: 25, h: 32, z: TOP + 4 };
const BEZEL = { inset: 3, depth: 1.2 };
const GLASS = { inset: 6.2, depth: 2.6 };

export const STATIONS = Array.from({ length: SEATS }, (_, i) => {
  const row = i < 4 ? 1 : 0; // as 4 primeiras ficam na fileira da frente
  const col = i % 4;
  const cx = COLS[col];
  const cy = ROWS_Y[row];
  return { i, cx, cy, row, col };
});

export const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [COLS[0], ROWS_Y[0] - 14, MON.z + MON.h + 2], [COLS[3] + 20, ROWS_Y[0] - 14, MON.z + MON.h + 2]],
  WIDTH,
  HEIGHT,
  { pad: 26, azimuth: 38 },
);

const at = (point) => k.iso(point, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const planeOf = (y) => k.sideMatrix([0, y], 0, P, "left");
const flat = (x0, z0, x1, z1, r, steps = 6) => k.pathOf(k.roundedPlan({ x: x0, y: z0, w: x1 - x0, d: z1 - z0, r }, steps).map(([u, z]) => [u, -z]), true);
const byDepth = (items, key) => [...items].sort((a, b) => k.depthOf(key(a), P) - k.depthOf(key(b), P));

// Um rebaixo no plano frontal (y): paredes sombreadas e o fundo com o conteúdo. Mesmo método do exemplo desk-computer.
let clips = 0;
function recess({ x0, x1, z0, z1, r, depth }, y, back = "", backClass = "lh-dark", inside = "") {
  const id = `lh-clip-${clips++}`;
  const ring = k.roundedPlan({ x: x0, y: z0, w: x1 - x0, d: z1 - z0, r }, 5);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const { sinA } = k.cameraOf(P);
  const tops = [];
  const sides = [[], [], [], []];
  ring.forEach(([ax, az], index) => {
    const [bx, bz] = ring[(index + 1) % ring.length];
    const length = Math.hypot(bx - ax, bz - az) || 1;
    let [nx, nz] = [(bz - az) / length, -(bx - ax) / length];
    if (nx * (cx - (ax + bx) / 2) + nz * (cz - (az + bz) / 2) < 0) [nx, nz] = [-nx, -nz];
    if (nx <= 0 && nz <= 0) return;
    const quad = k.pathOf([at([ax, y, az]), at([bx, y, bz]), at([bx, y - depth, bz]), at([ax, y - depth, az])], true);
    if (nz >= nx) tops.push(quad);
    else sides[Math.min(3, Math.max(0, Math.floor(((nx * -sinA + 1) / 2) * 4)))].push(quad);
  });
  const shape = flat(x0, z0, x1, z1, r);
  return [
    `<clipPath id="${id}"><path transform="${planeOf(y)}" d="${shape}"/></clipPath>`,
    `<g clip-path="url(#${id})">`,
    `<path class="iso-top" d="${tops.join("")}"/>`,
    ...sides.map((d, shade) => (d.length ? `<path class="iso-shade" data-shade="${shade}" d="${d.join("")}"/>` : "")),
    `<g transform="${planeOf(y - depth)}"><path class="${backClass}" d="${shape}"/>${back}<path class="iso-line" data-tone="faint" d="${shape}"/></g>`,
    inside,
    `</g>`,
    `<g transform="${planeOf(y)}"><path class="iso-line" data-tone="lo" d="${shape}"/></g>`,
  ].join("");
}

function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 20), ([x, y]) => [x, y, 0])) {
    out.push(S(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.4, P, 24), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.2, -PLATE_H - FOOT_H + 1.4, FOOT_H - 1.4, P, 24), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  // Piso de lajotas: juntas de parede a parede, dentro do friso.
  const inner = k.insetPlan(PLATE, 5);
  const joints = [];
  for (let x = inner.x + 26; x < inner.x + inner.w - 4; x += 26) joints.push(k.lineOnTop([x, inner.y], [x, inner.y + inner.d], 0, P));
  for (let y = inner.y + 26; y < inner.y + inner.d - 4; y += 26) joints.push(k.lineOnTop([inner.x, y], [inner.x + inner.w, y], 0, P));
  out.push(L(joints.join(""), { tone: "faint" }));
  const screws = k.corners(PLATE, 9);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2, 0, P, 14)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // Plaqueta do salão, na beira da frente.
  const label = { x: PLATE.x + 14, y: PLATE.y + PLATE.d - 15, w: 46, d: 8, r: 1.2 };
  out.push(S(k.slabOf(label, 0, 0.7, P, 3), { tone: "lo", crease: "none" }));
  out.push(L([34, 24].map((w, j) => k.lineOnTop([label.x + 4, label.y + 2.8 + j * 2.6], [label.x + 4 + w, label.y + 2.8 + j * 2.6], 0.7, P)).join(""), { tone: "lo", free: true }));
  out.push(D([at([label.x + label.w - 3, label.y + label.d / 2, 0.7])], { size: 0.45 }));
  return out.join("");
}

function legs(s, front) {
  const { cx, cy } = s;
  const x0 = cx - DESK.w / 2 + 3, x1 = cx + DESK.w / 2 - 6;
  const y = front ? cy + DESK.d / 2 - 6 : cy - DESK.d / 2 + 3;
  return [x0, x1]
    .map((x) => S(k.slabOf({ x, y, w: 3, d: 3, r: 0.6 }, 0, DESK_Z, P, 2), { tone: "mid", crease: "none" }))
    .join("");
}

function tower(s) {
  const { cx, cy } = s;
  const plan = { x: cx + 6, y: cy - DESK.d / 2 + 6, w: 15, d: 30, r: 1.2 };
  const front = plan.y + plan.d;
  const out = [`<path class="iso-halo" d="${k.haloOf(plan, 0, 2, P)}" style="filter:blur(3px)"/>`];
  out.push(S(k.slabOf(plan, 0.6, 36, P, 3, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf(k.insetPlan({ ...plan, h: 0 }, 1), 0, 0.6, P, 2), { tone: "lo", crease: "none" }));
  // Frente do gabinete: duas baias, um botão e o LED de atividade.
  const g = [];
  g.push(flat(plan.x + 2.5, 29, plan.x + plan.w - 2.5, 32.5, 0.6, 3));
  g.push(flat(plan.x + 2.5, 24.5, plan.x + plan.w - 2.5, 27.5, 0.6, 3));
  g.push(`M${plan.x + 2.5} ${-6}H${plan.x + plan.w - 2.5}`);
  out.push(`<g transform="${planeOf(front)}">${L(g.join(""), { tone: "lo" })}</g>`);
  out.push(D([at([plan.x + plan.w / 2, front, 18])], { size: 1.1, tone: "mid" }));
  out.push(`<g data-led="${s.i}" class="lh-led">${D([at([plan.x + 4, front, 12])], { size: 0.75, tone: "mid" })}</g>`);
  // Grelha de ventilação na lateral visível.
  const side = plan.x + plan.w;
  const vents = [];
  for (let y = plan.y + 6; y < plan.y + plan.d - 6; y += 2.4) vents.push(k.segment([side, y, 22], [side, y, 30], P));
  out.push(L(vents.join(""), { tone: "faint" }));
  return out.join("");
}

function desk(s) {
  const { cx, cy } = s;
  const plan = { x: cx - DESK.w / 2, y: cy - DESK.d / 2, w: DESK.w, d: DESK.d, r: 1.6 };
  const out = [S(k.slabOf(plan, DESK_Z, DESK_T, P, 3, 0.6), { tone: "hi", crease: "lo" })];
  // Número da estação gravado na borda da frente.
  const num = String(s.i + 1).padStart(2, "0");
  out.push(`<g transform="${planeOf(plan.y + plan.d)}">${k.faceTextSvg(`translate(${cx - DESK.w / 2 + 3} ${-(DESK_Z + 0.7)})`, num, { size: 2.2, tone: "mid" })}</g>`);
  return out.join("");
}

function keyboard(s) {
  const { cx, cy } = s;
  const plan = { x: cx - 16, y: cy + 7, w: 30, d: 10, r: 1 };
  const out = [S(k.slabOf(plan, TOP, 1.8, P, 3, 0.3), { tone: "mid" })];
  const rows = [];
  for (let r = 0; r < 4; r++) {
    const y = plan.y + 2 + r * 2;
    for (let x = plan.x + 2; x < plan.x + plan.w - 2.2; x += 2.4) rows.push(k.planOutline({ x, y, w: 1.8, d: 1.5, r: 0.3 }, TOP + 1.8, P, 1));
  }
  out.push(L(rows.join(""), { tone: "lo" }));
  return out.join("");
}

function mouse(s) {
  const { cx, cy } = s;
  const pad = { x: cx + 17, y: cy + 5, w: 12, d: 12, r: 1.2 };
  const out = [S(k.slabOf(pad, TOP, 0.5, P, 3), { tone: "lo", crease: "none" })];
  out.push(S(k.slabOf({ x: pad.x + 4, y: pad.y + 3.5, w: 4.2, d: 6.4, r: 2 }, TOP + 0.5, 1.8, P, 4), { tone: "mid" }));
  out.push(L(k.lineOnTop([pad.x + 6.1, pad.y + 3.6], [pad.x + 6.1, pad.y + 6.2], TOP + 2.3, P), { tone: "lo" }));
  return out.join("");
}

function monitor(s) {
  const { cx, cy } = s;
  const body = { x: cx - MON.w / 2, y: cy - DESK.d / 2 + 2, w: MON.w, d: MON.d, r: 2.4 };
  const front = body.y + body.d;
  const z0 = MON.z, z1 = MON.z + MON.h;
  const out = [];
  // Pé giratório e pescoço.
  out.push(S(k.cylinder(cx, body.y + 13, 10, TOP, 1.6, P, 28), { tone: "lo" }));
  out.push(S(k.slabOf({ x: cx - 6, y: body.y + 9, w: 12, d: 9, r: 1.5 }, TOP + 1.6, MON.z - TOP - 1.6, P, 3), { tone: "mid", crease: "none" }));
  // Traseira do tubo, mais estreita.
  out.push(S(k.slabOf({ x: cx - 12, y: body.y - 7, w: 24, d: 9, r: 3 }, z0 + 4, MON.h - 9, P, 4, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf(body, z0, MON.h, P, 4, 0.8), { tone: "mid" }));
  const vents = [];
  for (let x = cx - 9; x <= cx + 9; x += 2.25) vents.push(k.lineOnTop([x, body.y + 4], [x, body.y + 10], z1, P));
  out.push(L(vents.join(""), { tone: "faint" }));
  // Tela: moldura, vidro e o que o tubo mostra. O conteúdo fica num grupo que o script estica do traço central.
  const bz0 = z0 + 3.4, bz1 = z1 - 2.4;
  const gx0 = cx - MON.w / 2 + GLASS.inset, gx1 = cx + MON.w / 2 - GLASS.inset;
  const gz0 = bz0 + 3, gz1 = bz1 - 3;
  const mid = (gz0 + gz1) / 2;
  const lines = [];
  for (let z = gz0 + 0.8; z < gz1; z += 1.3) lines.push(`M${gx0} ${(-z).toFixed(1)}H${gx1}`);
  const num = String(s.i + 1);
  const content = [
    `<path class="lh-glow" d="${flat(gx0, gz0, gx1, gz1, 2.4)}"/>`,
    `<path class="lh-scan" d="${lines.join("")}"/>`,
    `<text class="lh-num" x="${cx}" y="${-(mid - 3.6)}" font-size="10.5" text-anchor="middle">P${num}</text>`,
  ].join("");
  const back = [
    `<path class="lh-reflex" d="M${gx0 + 2.5} ${-(gz1 - 5)}Q${gx0 + 3} ${-(gz1 - 1.6)} ${gx0 + 7} ${-(gz1 - 1.2)}"/>`,
    `<g data-screen="${s.i}" data-cx="${cx}" data-cz="${mid}" style="opacity:0">${content}</g>`,
    `<path class="lh-beam" data-beam="${s.i}" d="M${gx0 + 1.5} ${-mid}H${gx1 - 1.5}" style="opacity:0"/>`,
  ].join("");
  out.push(
    recess(
      { x0: cx - MON.w / 2 + BEZEL.inset, x1: cx + MON.w / 2 - BEZEL.inset, z0: bz0, z1: bz1, r: 2.6, depth: BEZEL.depth },
      front,
      "",
      "lh-bezel",
      recess({ x0: gx0, x1: gx1, z0: gz0, z1: gz1, r: 3, depth: GLASS.depth }, front - BEZEL.depth, back, "lh-glass"),
    ),
  );
  out.push(`<g transform="${planeOf(front)}">${L(flat(cx + MON.w / 2 - 9, z0 + 1, cx + MON.w / 2 - 4.5, z0 + 2.4, 0.6, 2), { tone: "lo" })}</g>`);
  out.push(`<g data-led="${s.i}" class="lh-led">${D([at([cx - MON.w / 2 + 4.5, front, z0 + 1.7])], { size: 0.6, tone: "mid" })}</g>`);
  return out.join("");
}

function station(s) {
  return [legs(s, false), tower(s), legs(s, true), desk(s), monitor(s), keyboard(s), mouse(s)].join("");
}

// Quadro de força do caixa: uma chave de alavanca por estação, na ordem dos números.
export const SWITCH_Y = Array.from({ length: SEATS }, (_, i) => PANEL.y + 10 + i * 14);
function panel() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PANEL, 0, 6, P)}"/>`];
  out.push(S(k.slabOf(k.insetPlan(PANEL, 1.5), 0, 3, P, 3), { tone: "lo" }));
  out.push(S(k.slabOf(PANEL, 3, PANEL_H - 3, P, 3, 0.8), { tone: "mid" }));
  const lid = k.insetPlan(PANEL, 3);
  out.push(L(k.planOutline(lid, PANEL_H, P, 3), { tone: "lo" }));
  out.push(D(k.corners(lid, 2.2).map(([x, y]) => at([x, y, PANEL_H])), { size: 0.45 }));
  // Régua de fusíveis na lateral visível.
  const side = PANEL.x + PANEL.w;
  const slots = [];
  for (let y = PANEL.y + 8; y < PANEL.y + PANEL.d - 8; y += 4) slots.push(k.segment([side, y, 8], [side, y, 14], P));
  out.push(L(slots.join(""), { tone: "faint" }));
  SWITCH_Y.forEach((y, i) => {
    const cx = PANEL.x + PANEL.w / 2;
    out.push(S(k.slabOf({ x: cx - 5, y: y - 3.5, w: 10, d: 7, r: 1 }, PANEL_H, 1, P, 2), { tone: "lo" }));
    out.push(L(k.ring(cx, y, 1.6, PANEL_H + 1, P, 12), { tone: "lo" }));
    // Alavanca: deitada para trás (desligada) ou para a frente (ligada).
    const lever = (on) => S(k.slabOf({ x: cx - 0.9, y: on ? y : y - 4.2, w: 1.8, d: 4.2, r: 0.8 }, PANEL_H + 1, 3.2, P, 2), { tone: "hi", lit: on });
    out.push(`<g data-switch="${i}" data-pos="off">${lever(false)}</g><g data-switch="${i}" data-pos="on" style="display:none">${lever(true)}</g>`);
    out.push(k.faceTextSvg(k.topMatrix([PANEL.x + 4.5, y + 1.2], PANEL_H, P, "x"), String(i + 1), { size: 2.6, tone: "mid" }));
  });
  return out.join("");
}

export function figure() {
  clips = 0;
  const items = [
    ...STATIONS.map((s) => ({ key: [s.cx, s.cy, 0], svg: `<g data-station="${s.i}">${station(s)}</g>` })),
    { key: [PANEL.x + PANEL.w / 2, PANEL.y + PANEL.d / 2, 0], svg: panel() },
  ];
  return k.figureSvg({
    width: WIDTH,
    height: HEIGHT,
    className: "lh-fig",
    label:
      "Uma lan house em miniatura: oito estações em duas fileiras, cada uma com mesa, monitor de tubo, teclado, mouse e gabinete, e um quadro de força com oito chaves. Cada chave ligada acende uma estação.",
    body: [plate(), ...byDepth(items, (it) => it.key).map((it) => it.svg)],
  });
}

export const FIG_CSS = `
.lh-fig .lh-glass{fill:#22211f}
.lh-fig .lh-bezel{fill:var(--anatomy-shade-1)}
.lh-fig .lh-dark{fill:#1a1a19}
.lh-fig .lh-reflex{fill:none;stroke:#ffffff;stroke-opacity:.16;stroke-width:.6;stroke-linecap:round}
.lh-fig .lh-glow{fill:#f3efe2}
.lh-fig .lh-scan{fill:none;stroke:#d9d2bd;stroke-width:.35}
.lh-fig .lh-num{font:800 10.5px var(--lh-font, sans-serif);fill:var(--lh-accent,#d81f2a);letter-spacing:-.3px;font-stretch:80%}
.lh-fig .lh-beam{fill:none;stroke:#fffbee;stroke-width:1.1;stroke-linecap:round}
.lh-fig .lh-led[data-on] circle{fill:var(--lh-accent,#d81f2a)}
.lh-fig [data-station]{cursor:pointer}
`;
