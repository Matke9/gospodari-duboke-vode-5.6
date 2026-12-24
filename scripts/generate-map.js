#!/usr/bin/env node
// Generates the Floodmark city map as an original SVG: art/map.svg.
// Run: node scripts/generate-map.js, then node scripts/build-map.js to export the WebP images the game shows.
// Every run gives the same map: all randomness comes from SEED.
// Coordinates are world coordinates (public/theme/layout.js). The artwork is 3840 x 2160 and the
// 2560 x 1440 world sits in its centre, so the whole drawing is wrapped in translate(640 360).
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORLD, ART, BOX, LOC, LANDMARK } from '../public/theme/layout.js';

// ---------- constants ----------
const SEED = 1857921;
const PALETTE = {
  ink: '#3A2A1C', land: '#D8B47C', stains: ['#C79C62', '#E6CB98', '#B98E58'], sea: '#8FAAA6', deepSea: '#4E6E70',
  stone: '#A9A69E', stoneLight: '#C4C1B8', stoneDark: '#7E7B74', olive: ['#8E8A55', '#A79C62'], oliveDark: '#6C683E',
  tree: ['#7E8048', '#8E8A55', '#727640'], treeDark: '#585C30', highlight: '#F3EAD0',
};
const DENSITY = {
  stains: 52, // 40 to 60
  waveGroups: 190, // groups of 2 or 3 strokes
  hills: 78,
  treeClumps: 110,
};
const CANAL = { width: 40, bank: 11, points: [[640, -420], [626, -160], [646, 150], [660, 480], [775, 640], [830, 850], [846, 1000], [852, 1130]], bridgesAtY: [-140, 395, 835, 955] };

// ---------- helpers ----------
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'art', 'map.svg');
const X0 = ART.x, Y0 = ART.y, X1 = ART.x + ART.w, Y1 = ART.y + ART.h;
let s = SEED >>> 0;
const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = (a, b) => a + rnd() * (b - a), I = (a, b) => Math.floor(R(a, b + 1)), pick = a => a[Math.floor(rnd() * a.length)];
const f1 = n => n.toFixed(1);
// Smooth 1D noise in [-1, 1]: a few sines with seeded phases.
const noise1 = (() => { const p = [R(0, 9), R(0, 9), R(0, 9)]; return x => (Math.sin(x / 260 + p[0]) * .55 + Math.sin(x / 97 + p[1]) * .3 + Math.sin(x / 41 + p[2]) * .15); })();
const noise2 = (() => { const p = Array.from({ length: 4 }, () => R(0, 9)); return (x, y) => (Math.sin(x / 310 + p[0]) * Math.cos(y / 230 + p[1]) + Math.sin((x + y) / 170 + p[2]) * .6 + Math.cos((x - y) / 120 + p[3]) * .4) / 2; })();
// Catmull-Rom through points, as a smooth path.
function smooth(pts, closed = false) {
  const P = closed ? [pts.at(-1), ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts.at(-1)];
  let d = `M${f1(P[1][0])} ${f1(P[1][1])}`;
  for (let i = 1; i < P.length - 2; i++) { const [a, b, c, e] = [P[i - 1], P[i], P[i + 1], P[i + 2]]; d += `C${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (e[0] - b[0]) / 6)} ${f1(c[1] - (e[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`; }
  return d + (closed ? 'Z' : '');
}
// Catmull-Rom sampled into a dense polyline.
function sample(pts, step = 6) {
  const P = [pts[0], ...pts, pts.at(-1)], out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [a, b, c, e] = [P[i - 1], P[i], P[i + 1], P[i + 2]], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(j => .5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + e[j]) * t3))); }
  }
  out.push(pts.at(-1)); return out;
}
// Hand-drawn line: no line is perfectly straight. Split into short segments, offset each point 0.5 to 1.5 units.
function wob(pts, seg = 9, closed = false, a0 = .5, a1 = 1.5) {
  const out = [], P = closed ? [...pts, pts[0]] : pts;
  for (let i = 0; i < P.length - 1; i++) {
    const [a, b] = [P[i], P[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / seg)), nx = -(b[1] - a[1]) / (L || 1), ny = (b[0] - a[0]) / (L || 1);
    for (let k = 0; k < n; k++) { const t = k / n, o = R(a0, a1) * (rnd() < .5 ? -1 : 1); out.push([a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + ny * o]); }
  }
  if (!closed) out.push(P.at(-1));
  return 'M' + out.map(p => `${f1(p[0])} ${f1(p[1])}`).join('L') + (closed ? 'Z' : '');
}
const ink = (w, op = 1) => `fill="none" stroke="${PALETTE.ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op < 1 ? ` stroke-opacity="${op}"` : ''}`;
// Offset a polyline sideways by d (positive: to the right of the direction of travel).
function offset(pts, d) {
  return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / L * d, p[1] + (b[0] - a[0]) / L * d]; });
}
// Irregular closed blob around (cx, cy).
const blob = (cx, cy, rx, ry, n = 14, j = .28) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, k = 1 + R(-j, j); return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; });

// ---------- coastline ----------
// Crosses the bottom of the map at about y 1060 between x 770 and 1790, and curves down to about y 1400 at the far left and right.
const ease = t => t * t * (3 - 2 * t);
function coast(x) {
  let y = 1060;
  if (x < 770) y += 340 * ease(Math.min(1, (770 - x) / (770 - X0)));
  if (x > 1790) y += 340 * ease(Math.min(1, (x - 1790) / (X1 - 1790)));
  return y + noise1(x) * 16;
}
const coastPts = []; for (let x = X0 - 40; x <= X1 + 40; x += 10) coastPts.push([x, coast(x)]);
const seaPoly = d => smooth([...coastPts.map(([x, y]) => [x, y + d]), [X1 + 60, Y1 + 60], [X0 - 60, Y1 + 60]], true);
const onLand = (x, y, m = 0) => y < coast(x) - m;

// ---------- defs ----------
const defs = `<defs>
  <filter id="blur35" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="35"/></filter>
  <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
  <filter id="blur24" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="24"/></filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="${SEED % 1000}"/><feColorMatrix type="matrix" values="0 0 0 0 .23  0 0 0 0 .16  0 0 0 0 .11  0 0 -1.6 0 1.05"/></filter>
  <filter id="mottle" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".008" numOctaves="3" seed="${(SEED >> 3) % 1000}"/><feColorMatrix type="matrix" values="0 0 0 0 .55  0 0 0 0 .42  0 0 0 0 .27  0 0 -1.2 0 .62"/></filter>
  <pattern id="hatch" width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4.5" stroke="${PALETTE.ink}" stroke-width=".8" stroke-opacity=".5"/></pattern>
  <clipPath id="land"><path d="${smooth([[X0 - 60, Y0 - 60], [X1 + 60, Y0 - 60], ...coastPts.slice().reverse().map(([x, y]) => [x, y + 3])], true)}"/></clipPath>
</defs>`;

// ---------- land ----------
function land() {
  let h = `<rect x="${X0}" y="${Y0}" width="${ART.w}" height="${ART.h}" fill="${PALETTE.land}"/>`;
  h += `<rect x="${X0}" y="${Y0}" width="${ART.w}" height="${ART.h}" filter="url(#mottle)" opacity=".5"/>`;
  let st = '';
  for (let i = 0; i < DENSITY.stains; i++) { const x = R(X0, X1), y = R(Y0, Y1 - 300), r = R(110, 380); st += `<path d="${smooth(blob(x, y, r, r * R(.5, 1), 12, .35), true)}" fill="${pick(PALETTE.stains)}" opacity="${f1(R(.15, .35) * 100) / 100}"/>`; }
  return h + `<g filter="url(#blur35)">${st}</g>`;
}

// ---------- sea ----------
function sea() {
  let h = `<path d="${seaPoly(0)}" fill="${PALETTE.sea}"/>`;
  // darker away from the shore
  h += `<g filter="url(#blur24)">${[70, 160, 270, 400, 560].map(d => `<path d="${seaPoly(d)}" fill="${PALETTE.deepSea}" opacity=".11"/>`).join('')}</g>`;
  return h;
}

// ---------- shore: a double ink line, then thinner lines following the coast into the water ----------
function shore() {
  const [mx] = CANAL.points.at(-1), my = coast(mx), gap = CANAL.width / 2 + 1;
  const line = (d, w, op) => `<path d="${wob(coastPts.map(([x, y]) => [x, y + d]), 10)}" ${ink(w, op)}/>`;
  const cut = `<clipPath id="mouth"><path clip-rule="evenodd" d="M${X0 - 99} ${Y0 - 99}H${X1 + 99}V${Y1 + 99}H${X0 - 99}ZM${f1(mx - gap)} ${f1(my - 30)}h${2 * gap}v${60}h${-2 * gap}Z"/></clipPath>`;
  return cut + `<g clip-path="url(#mouth)">` + line(0, 2.6, 1) + line(4.5, 1.5, .9) + '</g>' + [[15, 1.3, .55], [28, 1.15, .4], [44, 1, .28], [64, .9, .17]].map(([d, w, o]) => line(d, w, o)).join('');
}

// ---------- waves: short curved strokes in groups, following the coast, with calm patches ----------
function waves() {
  let h = '', placed = 0, tries = 0;
  while (placed < DENSITY.waveGroups && tries++ < 20000) {
    const x = R(X0 + 10, X1 - 10), y = R(coast(x) + 80, Y1 - 10);
    if (noise2(x * 1.6, y * 2.2) > .22) continue; // calm patch
    if (y > BOX.roundTrack[1] - 10 && y < BOX.roundTrack[1] + BOX.roundTrack[3] + 10 && x > BOX.roundTrack[0] - 10 && x < BOX.roundTrack[0] + BOX.roundTrack[2] + 10) continue;
    const ang = Math.atan2(coast(x + 20) - coast(x - 20), 40) * Math.max(0, 1 - (y - coast(x)) / 700) * 180 / Math.PI, n = I(2, 3);
    let g = '';
    for (let k = 0; k < n; k++) { const L = R(13, 24) * (1 - k * .18), dx = R(-3, 6) + k * 3, dy = k * 5.5; g += `<path d="M${f1(dx - L / 2)} ${f1(dy)}Q${f1(dx)} ${f1(dy - R(3.5, 6))} ${f1(dx + L / 2)} ${f1(dy + R(-.8, .8))}"/>`; }
    h += `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang + R(-4, 4))})">${g}</g>`; placed++;
  }
  return `<g ${ink(1.25, .5)}>${h}</g>`;
}

// ---------- canal with stone banks and four arched bridges ----------
function canal() {
  const c = sample(CANAL.points, 6), W = CANAL.width, B = CANAL.bank, side = d => offset(c, d);
  const strip = (a, b) => { const L = side(a), Rr = side(b).reverse(); return 'M' + [...L, ...Rr].map(p => `${f1(p[0])} ${f1(p[1])}`).join('L') + 'Z'; };
  let h = '';
  h += `<path d="${strip(-W / 2 - B, -W / 2)}" fill="${PALETTE.stoneLight}"/><path d="${strip(W / 2, W / 2 + B)}" fill="${PALETTE.stone}"/>`; // light from the top left: left bank lit
  h += `<path d="${strip(W / 2, W / 2 + B)}" fill="url(#hatch)" opacity=".6"/>`;
  h += `<path d="${strip(-W / 2, W / 2)}" fill="${PALETTE.sea}"/>`;
  h += `<path d="${strip(-W / 2, -W / 2 + 7)}" fill="${PALETTE.deepSea}" opacity=".28"/>`; // bank shadow on the water
  h += `<path d="${wob(side(W / 4), 10)}" fill="none" stroke="${PALETTE.highlight}" stroke-width="1.2" stroke-opacity=".35" stroke-dasharray="14 18"/>`;
  // stone blocks: joints across both banks
  let j = '';
  for (let i = 3; i < c.length - 1; i += 2) for (const sgn of [-1, 1]) { const a = offset([c[i - 1], c[i], c[i + 1]], sgn * W / 2)[1], b = offset([c[i - 1], c[i], c[i + 1]], sgn * (W / 2 + B))[1]; j += `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`; }
  h += `<path d="${j}" ${ink(.9, .45)}/>`;
  for (const d of [-W / 2 - B, W / 2 + B]) h += `<path d="${wob(side(d), 9)}" ${ink(2.2)}/>`;
  for (const d of [-W / 2, W / 2]) h += `<path d="${wob(side(d), 9)}" ${ink(1.5)}/>`;
  // bridges
  for (const ty of CANAL.bridgesAtY) {
    let i = 1; while (i < c.length - 2 && c[i][1] < ty) i++;
    const [x, y] = c[i], ang = Math.atan2(c[i + 1][1] - c[i - 1][1], c[i + 1][0] - c[i - 1][0]) * 180 / Math.PI, L = W + 2 * B + 26, T = 17;
    let b = '';
    b += `<rect x="${f1(-T / 2 + 3)}" y="${f1(-L / 2 + 3)}" width="${T}" height="${L}" fill="${PALETTE.ink}" opacity=".3"/>`; // shadow, down and right
    b += `<path d="M${-T / 2 - 1} ${-W / 2 + 2}Q${-T / 2 - 9} 0 ${-T / 2 - 1} ${W / 2 - 2}Z" fill="${PALETTE.ink}" opacity=".45"/>`; // arch shadow on the water
    b += `<rect x="${-T / 2}" y="${-L / 2}" width="${T}" height="${L}" fill="${PALETTE.stoneLight}"/>`;
    b += `<rect x="${T / 2 - 5}" y="${-L / 2}" width="5" height="${L}" fill="${PALETTE.stoneDark}"/><rect x="${T / 2 - 5}" y="${-L / 2}" width="5" height="${L}" fill="url(#hatch)"/>`;
    for (let k = -L / 2 + 6; k < L / 2 - 2; k += 6) b += `<path d="M${-T / 2 + 1} ${f1(k)}h${T - 7}" ${ink(.7, .45)}/>`;
    b += `<path d="${wob([[-T / 2 + 2.5, -L / 2 + 3], [-T / 2 + 2.5, L / 2 - 3]], 6)}M${-T / 2 + 2.5} ${-L / 2 + 3}" ${ink(1, .7)}/>`; // parapet
    b += `<path d="${wob([[-T / 2, -L / 2], [T / 2, -L / 2], [T / 2, L / 2], [-T / 2, L / 2]], 6, true)}" ${ink(1.8)}/>`;
    b += `<path d="M${-T / 2 + 1} ${-L / 2 + 1}V${L / 2 - 1}" stroke="${PALETTE.highlight}" stroke-width="1" stroke-opacity=".6"/>`;
    h += `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})">${b}</g>`;
  }
  return `<g clip-path="url(#land)">${h}</g>`;
}

// ---------- hills and trees along the far left, far right and top edges ----------
const inHillBand = (x, y) => (x < -170 || x > WORLD.w + 170 || y < -130) && onLand(x, y, 120);
function hill(x, y, w, hgt) {
  // asymmetric, rounded crest; the peak is not always in the middle
  const base = y, top = y - hgt, tp = R(.36, .64), pts = [];
  for (let i = 0; i <= 18; i++) { const t = i / 18, u = t < tp ? t / tp * .5 : .5 + (t - tp) / (1 - tp) * .5; pts.push([x - w / 2 + t * w, base - Math.sin(u * Math.PI) ** .65 * hgt * (1 + R(-.05, .05))]); }
  const peak = pts[Math.round(tp * 18)], outline = [...pts, [x + w / 2, base + 4], [x - w / 2, base + 4]], fill = pick(PALETTE.olive), id = 'h' + Math.floor(rnd() * 1e9).toString(36);
  // shadow side: from the crest down to the right foot, the divide curving a little towards the viewer
  const shade = [...pts.slice(Math.round(tp * 18)), [x + w / 2, base + 6], [peak[0] + w * .16, base + 6], [peak[0] + w * .07, base - hgt * .45]];
  let g = `<clipPath id="${id}"><path d="${smooth(outline, true)}"/></clipPath>`;
  g += `<path d="${smooth(outline, true)}" transform="translate(6 5)" fill="${PALETTE.ink}" opacity=".18"/>`;
  g += `<path d="${smooth(outline, true)}" fill="${fill}"/>`;
  g += `<g clip-path="url(#${id})"><path d="${smooth(shade, true)}" fill="${PALETTE.oliveDark}" opacity=".42"/><path d="${smooth(shade, true)}" fill="url(#hatch)"/>`;
  g += `<path d="${smooth(blob(peak[0] - w * .14, top + hgt * .42, w * .2, hgt * .24, 10, .2), true)}" fill="${PALETTE.highlight}" opacity=".16"/>`;
  // contour hatching: smaller copies of the crest
  for (let k = 1; k <= 3; k++) { const sc = 1 - k * R(.18, .26); g += `<path d="${wob(pts.map(([px, py]) => [x + (px - x) * sc, base - (base - py) * sc + k * 3]).slice(2, -2), 8)}" ${ink(.9, .36)}/>`; }
  g += '</g>' + `<path d="${wob(pts, 8)}" ${ink(2.2)}/>`;
  return g;
}
function tree(x, y, r) {
  // a small round crown seen from above at an angle: lit upper left, shaded and hatched lower right
  const c = pick(PALETTE.tree), cy = y - r, pts = blob(x, cy, r, r * .95, 9, .1), id = 't' + Math.floor(rnd() * 1e9).toString(36);
  return `<ellipse cx="${f1(x + r * .55)}" cy="${f1(y + 1)}" rx="${f1(r * 1.05)}" ry="${f1(r * .42)}" fill="${PALETTE.ink}" opacity=".22"/>`
    + `<clipPath id="${id}"><path d="${smooth(pts, true)}"/></clipPath><path d="${smooth(pts, true)}" fill="${c}"/>`
    + `<g clip-path="url(#${id})"><circle cx="${f1(x + r * .55)}" cy="${f1(cy + r * .5)}" r="${f1(r * 1.05)}" fill="${PALETTE.treeDark}" opacity=".55"/><circle cx="${f1(x + r * .55)}" cy="${f1(cy + r * .5)}" r="${f1(r * 1.05)}" fill="url(#hatch)"/></g>`
    + `<circle cx="${f1(x - r * .35)}" cy="${f1(cy - r * .35)}" r="${f1(r * .32)}" fill="${PALETTE.highlight}" opacity=".32"/>`
    + `<path d="${smooth(pts, true)}" ${ink(1.2)}/>`; // small round outline: the crown shape itself is already irregular
}
// Hills and tree clumps keep outside the wall, with a margin.
const clearOfCity = (x, y, m) => !pip(cityPoly, x, y) && lineDist(wallLine, x, y) > m;
function hills() {
  const items = [];
  let n = 0, tries = 0;
  while (n < DENSITY.hills && tries++ < 20000) {
    const x = R(X0 - 40, X1 + 40), y = R(Y0 + 40, Y1); if (!inHillBand(x, y)) continue;
    const w = R(150, 330), hg = w * R(.3, .45); if (clearOfCity(x, y, w / 2 + 24)) items.push({ y, svg: hill(x, y, w, hg) }); n++;
  }
  n = 0; tries = 0;
  while (n < DENSITY.treeClumps && tries++ < 20000) {
    const x = R(X0, X1), y = R(Y0 + 20, Y1); if (!inHillBand(x, y)) continue;
    const k = I(5, 13); for (let i = 0; i < k; i++) { const tx = x + R(-46, 46), ty = y + R(-24, 24); if (inHillBand(tx, ty) && clearOfCity(tx, ty, 18)) items.push({ y: ty, svg: tree(tx, ty, R(8, 13)) }); }
    n++;
  }
  return items;
}

// ---------- city: constants ----------
const CITY = {
  plazas: [[1360, 765, 74], [1690, 395, 62]],
  avenues: [
    [[1360, 765], [1345, 900], [1305, 1000], [1288, 1085]], // to the harbour
    [[1360, 765], [1200, 772], [1000, 780], [826, 835], [600, 852], [300, 868], [-96, 880]], // west, over the canal bridge
    [[1360, 765], [1480, 715], [1545, 590], [1690, 395]], // plaza to plaza
    [[1690, 395], [1610, 230], [1500, 60], [1450, -98]], // north gate
    [[1690, 395], [1800, 520], [1960, 542], [2300, 530], [2652, 520]], // east gate
    [[1360, 765], [1190, 650], [1040, 452], [780, 410], [655, 395], [560, 285], [380, 266], [-88, 235]], // north-west, over the canal bridge
  ],
  avenueHW: 13, streetHW: 7, laneHW: 5.5,
  wall: [[-118, 1300], [-72, 1150], [-108, 990], [-92, 880], [-122, 700], [-84, 520], [-108, 360], [-88, 235], [-60, 60], [-20, -62], [180, -108], [420, -80], [700, -118], [950, -86], [1200, -116], [1450, -98], [1700, -124], [1950, -86], [2200, -110], [2440, -66], [2590, 40], [2668, 300], [2652, 520], [2690, 720], [2646, 900], [2684, 1100], [2664, 1300]],
  gates: [[1450, -98], [2652, 520]],
  towerEvery: [150, 220],
  roofs: ['#C98F4E', '#B9783F', '#D9A866', '#A8683A', '#C4A074'], slate: '#6E7F88', slateEvery: 12, wallFill: '#EAD7AE', wallShade: '#B9A27A',
  block: '#CBA46B', street: '#DDBF89', field: ['#C2A866', '#B4AC66', '#D1B47A', '#A9A35E', '#C9B072'],
  landmarkMargin: 22, houseGap: [.3, 1.4], fillStep: 14, fields: 70, farms: 40, outsideTrees: 90,
};

// ---------- city: geometry ----------
const pip = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const wallLine = sample(CITY.wall.map(([x, y], i) => [x, i === 0 || i === CITY.wall.length - 1 ? coast(x) + 6 : y]), 6);
const cityPoly = [...wallLine, ...coastPts.filter(([x]) => x > wallLine[0][0] && x < wallLine.at(-1)[0]).reverse()];
const inCity = (x, y) => pip(cityPoly, x, y) && onLand(x, y, 4);
const segDist = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)); return Math.hypot(x - ax - t * dx, y - ay - t * dy); };
const lineDist = (pts, x, y) => { let m = 1e9; for (let i = 1; i < pts.length; i++) m = Math.min(m, segDist(x, y, ...pts[i - 1], ...pts[i])); return m; };
const canalLine = sample(CANAL.points, 6);
const inCanal = (x, y, m = 0) => lineDist(canalLine, x, y) < CANAL.width / 2 + CANAL.bank + m;
const inBox = ([bx, by, bw, bh], x, y, m = 0) => x > bx - m && x < bx + bw + m && y > by - m && y < by + bh + m;
const inLandmark = (x, y, m = CITY.landmarkMargin) => Object.values(LANDMARK).some(b => inBox(b, x, y, m));
// Building spaces are see-through chalk outlines, so the city is drawn under them.
const PLAQUES = [...Object.entries(LOC).filter(([k]) => !/^o\d|^[tswe]\d$/.test(k)).map(([, b]) => b), BOX.comCards, BOX.comHall, BOX.harbour, BOX.markerTrack, BOX.roundTrack];
const hiddenByPlaque = (x, y, r) => PLAQUES.some(([bx, by, bw, bh]) => x - r > bx && x + r < bx + bw && y - r > by && y + r < by + bh);

// Streets as segments in a grid, for fast distance queries.
const streets = [], segGrid = new Map(), CELL = 80;
const cellKey = (i, j) => i * 10007 + j;
function addStreet(pts, hw, kind) {
  const id = streets.length; streets.push({ pts, hw, kind });
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], seg = { ax, ay, bx, by, hw, id };
    for (let ci = Math.floor((Math.min(ax, bx) - 40) / CELL); ci <= Math.floor((Math.max(ax, bx) + 40) / CELL); ci++) for (let cj = Math.floor((Math.min(ay, by) - 40) / CELL); cj <= Math.floor((Math.max(ay, by) + 40) / CELL); cj++) { const k = cellKey(ci, cj); if (!segGrid.has(k)) segGrid.set(k, []); segGrid.get(k).push(seg); }
  }
  return id;
}
// Distance from (x, y) to the edge of the nearest street (negative inside a street), and which street.
function nearStreet(x, y) {
  let best = 1e9, id = -1, ang = 0; const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of segGrid.get(cellKey(ci + a, cj + b)) || []) { const d = segDist(x, y, s.ax, s.ay, s.bx, s.by) - s.hw; if (d < best) { best = d; id = s.id; ang = Math.atan2(s.by - s.ay, s.bx - s.ax); } }
  return { d: best, id, ang };
}
const plazaDist = (x, y) => Math.min(...CITY.plazas.map(([px, py, r]) => Math.hypot(x - px, y - py) - r));

// ---------- city: street network ----------
for (const a of CITY.avenues) addStreet(sample(a, 8), CITY.avenueHW, 'avenue');
function grow(x, y, ang, hw, maxLen) {
  const pts = [[x, y]]; let len = 0;
  while (len < maxLen) {
    ang += R(-.07, .07); const nx = x + Math.cos(ang) * 16, ny = y + Math.sin(ang) * 16;
    if (!inCity(nx, ny) || inCanal(nx, ny, 4) || inLandmark(nx, ny, CITY.landmarkMargin - 6) || plazaDist(nx, ny) < 0) break;
    const ns = nearStreet(nx, ny); pts.push([nx, ny]); len += 16; x = nx; y = ny;
    if (len > 40 && ns.d < hw + 4) break; // met another street: stop there
  }
  return len > 70 ? pts : null;
}
function branch(from, spacing, hw, maxLen, chance) {
  const out = [];
  for (const id of from) {
    const pts = streets[id].pts; let acc = R(30, spacing[0]), side = rnd() < .5 ? 1 : -1;
    for (let i = 1; i < pts.length; i++) {
      acc -= Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc > 0) continue; acc = R(...spacing);
      if (rnd() > chance) continue;
      const dir = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) + side * (Math.PI / 2 + R(-.38, .38)); side = -side;
      const st = streets[id].hw + 2, p = grow(pts[i][0] + Math.cos(dir) * st, pts[i][1] + Math.sin(dir) * st, dir, hw, R(...maxLen));
      if (p) out.push(addStreet([pts[i], ...p], hw, 'street'));
    }
  }
  return out;
}
const avenueIds = streets.map((_, i) => i);
const secondary = branch(avenueIds, [120, 175], CITY.streetHW, [260, 620], .95);
const tertiary = branch(secondary, [90, 140], CITY.laneHW, [150, 380], .9);
branch(tertiary, [110, 170], CITY.laneHW, [90, 240], .6);

// ---------- city: ground (blocks, streets, plazas, clear ground round landmarks) ----------
function cityGround() {
  let h = `<path d="${smooth(cityPoly, true)}" fill="${CITY.block}" clip-path="url(#land)"/>`;
  h += `<g filter="url(#blur24)" opacity=".55">${Object.values(LANDMARK).map(([x, y, w, hh]) => `<ellipse cx="${x + w / 2}" cy="${y + hh * .62}" rx="${w * .72}" ry="${hh * .62}" fill="${CITY.street}"/>`).join('')}</g>`;
  const by = { avenue: '', street: '' };
  for (const st of streets) by[st.kind] += `<path d="${smooth(st.pts)}" stroke-width="${st.hw * 2}"/>`;
  h += `<g fill="none" stroke="${CITY.street}" stroke-linecap="round" stroke-linejoin="round" clip-path="url(#land)">${by.street}${by.avenue}</g>`;
  for (const [px, py, r] of CITY.plazas) {
    const pts = blob(px, py, r, r * .86, 14, .1);
    h += `<path d="${smooth(pts, true)}" fill="${CITY.street}"/><path d="${wob(pts, 8, true, .4, .9)}" ${ink(1.1, .35)}/>`;
    let paving = ''; for (let i = 0; i < 70; i++) { const a = R(0, 6.28), d = Math.sqrt(rnd()) * r * .8; paving += `<circle cx="${f1(px + Math.cos(a) * d)}" cy="${f1(py + Math.sin(a) * d * .86)}" r=".9"/>`; }
    h += `<g fill="${PALETTE.ink}" opacity=".25">${paving}</g>`;
    // fountain
    h += `<ellipse cx="${px + 3}" cy="${py + 4}" rx="17" ry="11" fill="${PALETTE.ink}" opacity=".2"/><ellipse cx="${px}" cy="${py}" rx="17" ry="11" fill="${PALETTE.stoneLight}"/><ellipse cx="${px}" cy="${py - 1}" rx="12" ry="7.5" fill="${PALETTE.sea}"/><path d="M${px - 3} ${py - 1}h6" ${ink(.8, .5)}/><circle cx="${px}" cy="${py - 4}" r="2.6" fill="${PALETTE.stone}"/><path d="${wob(blob(px, py, 17, 11, 12, .02), 4, true, .2, .5)}" ${ink(1.4)}/>`;
  }
  return h;
}

// ---------- fields and farms outside the wall ----------
function fields() {
  let h = '';
  for (let n = 0, tries = 0; n < CITY.fields && tries < 8000; tries++) {
    const x = R(X0, X1), y = R(Y0, Y1); if (!onLand(x, y, 40) || inCity(x, y) || inCanal(x, y, 30) || lineDist(wallLine, x, y) < 40) continue;
    const w = R(70, 150), d = R(50, 110), a = R(-.5, .5), c = Math.cos(a), sn = Math.sin(a), q = [[-w / 2, -d / 2], [w / 2, -d / 2 + R(-8, 8)], [w / 2 + R(-8, 8), d / 2], [-w / 2 + R(-8, 8), d / 2]].map(([u, v]) => [x + u * c - v * sn, y + u * sn + v * c]);
    let furrows = ''; const k = I(6, 12); for (let i = 1; i < k; i++) { const t = i / k, a1 = [q[0][0] + (q[1][0] - q[0][0]) * t, q[0][1] + (q[1][1] - q[0][1]) * t], b1 = [q[3][0] + (q[2][0] - q[3][0]) * t, q[3][1] + (q[2][1] - q[3][1]) * t]; furrows += `<path d="${wob([a1, b1], 10, false, .3, .8)}"/>`; }
    h += `<path d="${smooth(q.concat([q[0]]).slice(0, 4), true)}" fill="${pick(CITY.field)}" opacity=".85"/><g ${ink(.8, .3)}>${furrows}</g><path d="${wob(q, 10, true, .4, 1)}" ${ink(1.1, .6)}/>`;
    n++;
  }
  return h;
}

// ---------- houses: six to eight types, three drawings of each ----------
const HOUSE_TYPES = [
  { k: 'long', w: 34, d: 16, fh: 4.5, chimney: true }, { k: 'short', w: 18, d: 14, fh: 4 }, { k: 'ell', w: 28, d: 22, fh: 4, ell: true },
  { k: 'tall', w: 14, d: 18, fh: 8, tall: true }, { k: 'mid', w: 24, d: 16, fh: 4.5, chimney: true }, { k: 'gables', w: 28, d: 18, fh: 5, gables: true },
  { k: 'hip', w: 20, d: 20, fh: 4.5, hip: true }, { k: 'cottage', w: 22, d: 15, fh: 4, dormer: true },
];
const HW_INK = (w, op = 1) => ink(w, op);
function houseSymbol(T, v) {
  const { w, d, fh } = T, sx = Math.min(5, w * .18), top = -d / 2, eave = d / 2 - fh, rx = w / 2 - sx, ry = top + (eave - top) * R(.42, .55), L = -w / 2;
  const sil = [[L, top], [rx, top], [w / 2, top + sx * .7], [w / 2, d / 2 - .5], [rx, d / 2], [L, d / 2]];
  let g = `<path d="M${sil.map(p => p.map(f1).join(' ')).join('L')}Z" transform="translate(3 3)" fill="${PALETTE.ink}" opacity=".22"/>`;
  // side wall (shade, hatched) and front wall
  const side = [[rx, top + 1], [w / 2, top + 1 + sx * .7], [w / 2, d / 2 - .5], [rx, d / 2]];
  g += `<path d="M${side.map(p => p.map(f1).join(' ')).join('L')}Z" fill="${CITY.wallShade}"/><path d="M${side.map(p => p.map(f1).join(' ')).join('L')}Z" fill="url(#hatch)"/>`;
  g += `<rect x="${f1(L)}" y="${f1(eave)}" width="${f1(rx - L)}" height="${f1(fh)}" fill="${CITY.wallFill}"/>`;
  if (T.gables) { // two gables facing the street: ridges run front to back
    const m = (L + rx) / 2;
    for (const [a, b] of [[L, m], [m, rx]]) { const c = (a + b) / 2; g += `<rect x="${f1(a)}" y="${f1(top)}" width="${f1(c - a)}" height="${f1(eave - top)}" fill="currentColor"/><rect x="${f1(c)}" y="${f1(top)}" width="${f1(b - c)}" height="${f1(eave - top)}" fill="currentColor"/><rect x="${f1(c)}" y="${f1(top)}" width="${f1(b - c)}" height="${f1(eave - top)}" fill="#000" opacity=".2"/><path d="M${f1(a)} ${f1(eave)}L${f1(c)} ${f1(eave - 3.5)}L${f1(b)} ${f1(eave)}" fill="${CITY.wallFill}"/><path d="M${f1(c)} ${f1(top)}V${f1(eave - 3.5)}" ${HW_INK(.7, .7)}/>`; }
  } else if (T.hip) { // four slopes
    const cx = (L + rx) / 2, cy = (top + eave) / 2;
    g += `<path d="M${f1(L)} ${f1(top)}H${f1(rx)}L${f1(cx)} ${f1(cy)}Z" fill="currentColor"/><path d="M${f1(L)} ${f1(top)}L${f1(cx)} ${f1(cy)}L${f1(L)} ${f1(eave)}Z" fill="currentColor"/><path d="M${f1(L)} ${f1(top)}L${f1(cx)} ${f1(cy)}L${f1(L)} ${f1(eave)}Z" fill="#fff" opacity=".1"/>`;
    g += `<path d="M${f1(rx)} ${f1(top)}L${f1(cx)} ${f1(cy)}L${f1(rx)} ${f1(eave)}Z" fill="currentColor"/><path d="M${f1(rx)} ${f1(top)}L${f1(cx)} ${f1(cy)}L${f1(rx)} ${f1(eave)}Z" fill="#000" opacity=".25"/><path d="M${f1(L)} ${f1(eave)}L${f1(cx)} ${f1(cy)}L${f1(rx)} ${f1(eave)}Z" fill="currentColor"/><path d="M${f1(L)} ${f1(eave)}L${f1(cx)} ${f1(cy)}L${f1(rx)} ${f1(eave)}Z" fill="#000" opacity=".15"/>`;
    g += `<path d="M${f1(L)} ${f1(top)}L${f1(rx)} ${f1(eave)}M${f1(rx)} ${f1(top)}L${f1(L)} ${f1(eave)}" ${HW_INK(.6, .55)}/>`;
  } else { // ridge along the street: back slope lit, front slope in shade
    g += `<rect x="${f1(L)}" y="${f1(top)}" width="${f1(rx - L)}" height="${f1(ry - top)}" fill="currentColor"/><rect x="${f1(L)}" y="${f1(top)}" width="${f1(rx - L)}" height="${f1(ry - top)}" fill="#fff" opacity=".1"/>`;
    g += `<rect x="${f1(L)}" y="${f1(ry)}" width="${f1(rx - L)}" height="${f1(eave - ry)}" fill="currentColor"/><rect x="${f1(L)}" y="${f1(ry)}" width="${f1(rx - L)}" height="${f1(eave - ry)}" fill="#000" opacity=".22"/>`;
    g += `<path d="M${f1(rx)} ${f1(top)}L${f1(w / 2)} ${f1(ry + sx * .35)}L${f1(rx)} ${f1(eave)}Z" fill="${CITY.wallFill}"/><path d="M${f1(rx)} ${f1(top)}L${f1(w / 2)} ${f1(ry + sx * .35)}L${f1(rx)} ${f1(eave)}Z" fill="#000" opacity=".18"/>`;
    for (let x = L + 3; x < rx - 1; x += R(3, 4.5)) g += `<path d="M${f1(x)} ${f1(top + .8)}v${f1(ry - top - 1.6)}" ${HW_INK(.35, .35)}/>`;
    g += `<path d="${wob([[L, ry], [rx, ry]], 6, false, .15, .4)}" ${HW_INK(.8)}/>`;
  }
  if (T.ell) { // wing towards the street on the left
    const ww = w * .38, wy = eave, wd = d * .42, a = L, b = L + ww, c = (a + b) / 2;
    g += `<rect x="${f1(a)}" y="${f1(wy - 1)}" width="${f1(ww)}" height="${f1(wd)}" fill="currentColor"/><rect x="${f1(c)}" y="${f1(wy - 1)}" width="${f1(b - c)}" height="${f1(wd)}" fill="#000" opacity=".22"/><rect x="${f1(a)}" y="${f1(wy + wd - 1)}" width="${f1(ww)}" height="${f1(fh)}" fill="${CITY.wallFill}"/><path d="M${f1(c)} ${f1(wy - 1)}v${f1(wd)}" ${HW_INK(.7, .8)}/><path d="${wob([[a, wy - 1], [b, wy - 1], [b, wy + wd + fh - 1], [a, wy + wd + fh - 1]], 5, true, .15, .4)}" ${HW_INK(1.2)}/>`;
  }
  if (T.dormer) g += `<rect x="${f1(L + (rx - L) * .4)}" y="${f1(ry + .6)}" width="4" height="${f1(Math.max(2, eave - ry - 1))}" fill="${CITY.wallFill}"/><path d="M${f1(L + (rx - L) * .4)} ${f1(ry + .6)}h4" ${HW_INK(.6)}/>`;
  // windows and door
  const rows = T.tall ? 2 : 1;
  for (let r = 0; r < rows; r++) for (let x = L + 2.5; x < rx - 3; x += R(4.5, 6.5)) if (rnd() < .75) g += `<rect x="${f1(x)}" y="${f1(eave + 1 + r * (fh / rows))}" width="1.6" height="${f1(Math.min(2.2, fh / rows - 1.3))}" fill="${PALETTE.ink}" opacity=".75"/>`;
  if (v !== 1) g += `<rect x="${f1(L + (rx - L) * R(.3, .6))}" y="${f1(d / 2 - Math.min(3.4, fh - .6))}" width="2.3" height="${f1(Math.min(3.4, fh - .6))}" fill="#5A3E26"/>`;
  if (T.chimney || v === 2) { const cx = L + (rx - L) * R(.15, .8); g += `<rect x="${f1(cx)}" y="${f1(top + 1.2)}" width="3" height="4" fill="${PALETTE.stone}"/><rect x="${f1(cx + 1.6)}" y="${f1(top + 1.2)}" width="1.4" height="4" fill="${PALETTE.stoneDark}"/><rect x="${f1(cx)}" y="${f1(top + 1.2)}" width="3" height="4" ${HW_INK(.6)}/>`; }
  g += `<path d="${wob(sil, 6, true, .15, .45)}" ${HW_INK(1.3)}/><path d="M${f1(L)} ${f1(eave)}H${f1(rx)}V${f1(d / 2)}M${f1(rx)} ${f1(top)}V${f1(eave)}" ${HW_INK(.7, .8)}/>`;
  return `<g id="h-${T.k}-${v}">${g}</g>`;
}
const houseDefs = HOUSE_TYPES.flatMap(T => [0, 1, 2].map(v => houseSymbol(T, v))).join('');

// ---------- houses: rows that follow the nearest street ----------
const houseGrid = new Map(), HG = 40, houses = [];
function free(x, y, r) { const ci = Math.floor(x / HG), cj = Math.floor(y / HG); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of houseGrid.get(cellKey(ci + a, cj + b)) || []) if (Math.hypot(o.x - x, o.y - y) < (o.r + r) * .74) return false; return true; }
function put(o) {
  const ci = Math.floor(o.x / HG), cj = Math.floor(o.y / HG), near = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const n of houseGrid.get(cellKey(ci + a, cj + b)) || []) if (Math.hypot(n.x - o.x, n.y - o.y) < n.r + o.r + 6) near.push(n);
  for (let k = 0; k < 24 && near.some(n => n.ti === o.ti && n.v === o.v); k++) o.v = (o.v + 1) % 3, k % 3 === 2 && (o.ti = (o.ti + 1) % HOUSE_TYPES.length);
  const k = cellKey(Math.floor(o.x / HG), Math.floor(o.y / HG)); if (!houseGrid.has(k)) houseGrid.set(k, []); houseGrid.get(k).push(o); houses.push(o); }
const harbourNear = (x, y) => Math.max(0, 1 - (coast(x) - y) / 320) * (x > 600 && x < 2000 ? 1 : .5);
const core = (x, y) => Math.min(1, Math.max(Math.exp(-Math.max(0, plazaDist(x, y)) / 420), harbourNear(x, y)));
const nearWall = (x, y) => Math.min(1, lineDist(wallLine, x, y) / 260);
function placeHouses() {
  for (const st of streets) {
    const pts = st.pts;
    for (const sgn of [-1, 1]) for (let row = 0; row < 4; row++) {
      let prev = -1, depthAcc = 0;
      // walk along the street
      let i = 1, along = R(0, 6);
      const segLen = j => Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      while (i < pts.length) {
        let T, ti; do { ti = I(0, HOUSE_TYPES.length - 1); } while (ti === prev && HOUSE_TYPES.length > 1); T = HOUSE_TYPES[ti];
        const sc = R(.88, 1.12), w = T.w * sc, d = T.d * sc;
        along += w / 2; while (i < pts.length && along > segLen(i)) { along -= segLen(i); i++; } if (i >= pts.length) break;
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = segLen(i) || 1, ux = (bx - ax) / L, uy = (by - ay) / L, t = along / L;
        const off = st.hw + 2.5 + row * (d + R(3, 6)) + d / 2, x = ax + (bx - ax) * t - uy * off * sgn, y = ay + (by - ay) * t + ux * off * sgn;
        let ang = Math.atan2(uy, ux) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180; // front walls face down the screen
        const r = Math.max(w, d) / 2, ns = nearStreet(x, y), c = core(x, y), rows = 1 + Math.round(3 * Math.max(c, .5) * nearWall(x, y));
        const ok = row < rows && inCity(x, y) && !inCanal(x, y, r) && onLand(x, y + d / 2, 6) && !inLandmark(x, y, CITY.landmarkMargin + r * .6) && plazaDist(x, y) > r && ns.d > r * .55 && lineDist(wallLine, x, y) > r + 14 && free(x, y, r) && !hiddenByPlaque(x, y, r) && rnd() < .72 + .28 * c;
        if (ok && lineDist(st.pts, x, y) - st.hw <= ns.d + 2) { put({ x, y, r, ang: ang + R(-6, 6), sc, ti, v: I(0, 2), base: y + d / 2 }); prev = ti; along += w / 2 + R(...CITY.houseGap); }
        else along += R(3, 8) - w / 2;
      }
    }
  }
}
placeHouses();
// Fill the inside of each block: houses aligned to the nearest street, thinning towards the wall.
function fillBlocks() {
  const st = CITY.fillStep;
  for (let gy = -110; gy < 1300; gy += st) for (let gx = -130; gx < 2700; gx += st) {
    const x = gx + R(-st * .4, st * .4), y = gy + R(-st * .4, st * .4); if (!inCity(x, y)) continue;
    const c = core(x, y), nw = nearWall(x, y); if (rnd() > (.5 + .5 * c) * (.45 + .55 * nw)) continue;
    const ti = I(0, HOUSE_TYPES.length - 1), T = HOUSE_TYPES[ti], sc = R(.85, 1.1), w = T.w * sc, d = T.d * sc, r = Math.max(w, d) / 2, ns = nearStreet(x, y);
    if (ns.d < r * .6 || inCanal(x, y, r) || !onLand(x, y + d / 2, 6) || inLandmark(x, y, CITY.landmarkMargin + r * .6) || plazaDist(x, y) < r || lineDist(wallLine, x, y) < r + 14 || hiddenByPlaque(x, y, r) || !free(x, y, r)) continue;
    let ang = ns.ang * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
    put({ x, y, r, ang: ang + R(-6, 6), sc, ti, v: I(0, 2), base: y + d / 2 });
  }
}
fillBlocks(); fillBlocks();
const roofColour = () => (rnd() * CITY.slateEvery < 1 ? CITY.slate : pick(CITY.roofs));
const houseItems = () => houses.map(h => ({ y: h.base, svg: `<use href="#h-${HOUSE_TYPES[h.ti].k}-${h.v}" transform="translate(${f1(h.x)} ${f1(h.y)}) rotate(${f1(h.ang)}) scale(${h.sc.toFixed(2)})" color="${roofColour()}"/>` }));

// farms: houses outside the wall, near fields
function farmItems() {
  const out = [];
  for (let n = 0, tries = 0; n < CITY.farms && tries < 6000; tries++) {
    const x = R(X0 + 30, X1 - 30), y = R(Y0 + 30, Y1); if (!onLand(x, y, 40) || inCity(x, y) || inCanal(x, y, 20) || lineDist(wallLine, x, y) < 45) continue;
    const k = I(1, 3); for (let i = 0; i < k; i++) { const ti = pick([0, 1, 4, 7]), sc = R(.85, 1.05); out.push({ y: y + i * 6 + 10, svg: `<use href="#h-${HOUSE_TYPES[ti].k}-${I(0, 2)}" transform="translate(${f1(x + i * 26)} ${f1(y + i * 6)}) rotate(${f1(R(-8, 8))}) scale(${sc.toFixed(2)})" color="${pick(CITY.roofs)}"/>` }); }
    n++;
  }
  for (let n = 0, tries = 0; n < CITY.outsideTrees && tries < 6000; tries++) { const x = R(X0, X1), y = R(Y0 + 20, Y1); if (!onLand(x, y, 30) || inCity(x, y) || inCanal(x, y, 16) || lineDist(wallLine, x, y) < 30) continue; out.push({ y, svg: tree(x, y, R(7, 12)) }); n++; }
  return out;
}

// ---------- city wall: crenellated, round towers every 150 to 220 units, two gates ----------
function wallItems() {
  const out = [], T = 12, W = wallLine;
  const nearGate = (x, y, m) => CITY.gates.some(([gx, gy]) => Math.hypot(x - gx, y - gy) < m);
  const nearCanal = (x, y, m) => inCanal(x, y, m);
  for (let i = 0; i < W.length - 1; i += 6) {
    const seg = W.slice(i, i + 7); if (seg.length < 2) break;
    const mid = seg[Math.floor(seg.length / 2)]; if (nearGate(...mid, 24) || nearCanal(...mid, 4)) continue;
    const out1 = offset(seg, -T / 2), in1 = offset(seg, T / 2), poly = [...out1, ...in1.slice().reverse()];
    let g = `<path d="M${poly.map(p => p.map(f1).join(' ')).join('L')}Z" fill="${PALETTE.stone}"/><path d="M${in1.map(p => p.map(f1).join(' ')).join('L')}" ${ink(.8, .4)} transform="translate(0 -3)"/>`;
    // merlons on the outer edge
    for (let k = 0; k < seg.length - 1; k++) { const [a, b] = [out1[k], out1[k + 1]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g += `<rect x="${f1(m[0] - 2.5)}" y="${f1(m[1] - 3.5)}" width="5" height="5" fill="${PALETTE.stoneLight}" stroke="${PALETTE.ink}" stroke-width=".8"/>`; }
    g += `<path d="${wob(out1, 8, false, .3, .8)}" ${ink(2.2)}/><path d="${wob(in1, 8, false, .3, .8)}" ${ink(1.6)}/>`;
    out.push({ y: Math.max(...seg.map(p => p[1])) + 6, svg: g });
  }
  // towers
  const tower = (x, y, r) => {
    let g = `<ellipse cx="${f1(x + 4)}" cy="${f1(y + r * .55 + 4)}" rx="${f1(r * 1.05)}" ry="${f1(r * .5)}" fill="${PALETTE.ink}" opacity=".25"/>`;
    g += `<path d="M${f1(x - r)} ${f1(y - 4)}V${f1(y + 8)}A${f1(r)} ${f1(r * .5)} 0 0 0 ${f1(x + r)} ${f1(y + 8)}V${f1(y - 4)}Z" fill="${PALETTE.stone}"/>`;
    g += `<path d="M${f1(x + r * .2)} ${f1(y - 4)}V${f1(y + 8 + r * .48)}A${f1(r)} ${f1(r * .5)} 0 0 0 ${f1(x + r)} ${f1(y + 8)}V${f1(y - 4)}Z" fill="url(#hatch)"/>`;
    g += `<ellipse cx="${f1(x)}" cy="${f1(y - 4)}" rx="${f1(r)}" ry="${f1(r * .5)}" fill="${PALETTE.stoneLight}"/><ellipse cx="${f1(x)}" cy="${f1(y - 4)}" rx="${f1(r * .66)}" ry="${f1(r * .32)}" fill="${PALETTE.stoneDark}" opacity=".7"/>`;
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g += `<rect x="${f1(x + Math.cos(a) * r * .84 - 2)}" y="${f1(y - 4 + Math.sin(a) * r * .42 - 2.5)}" width="4" height="4" fill="${PALETTE.stoneLight}" stroke="${PALETTE.ink}" stroke-width=".7"/>`; }
    g += `<path d="${wob([[x - r, y - 4], [x - r, y + 8]], 5, false, .2, .5)}${wob([[x + r, y - 4], [x + r, y + 8]], 5, false, .2, .5).replace('M', 'M')}" ${ink(2)}/><path d="M${f1(x - r)} ${f1(y + 8)}A${f1(r)} ${f1(r * .5)} 0 0 0 ${f1(x + r)} ${f1(y + 8)}" ${ink(2)}/><ellipse cx="${f1(x)}" cy="${f1(y - 4)}" rx="${f1(r)}" ry="${f1(r * .5)}" ${ink(1.8)}/>`;
    return { y: y + 8 + r * .5, svg: g };
  };
  let acc = R(...CITY.towerEvery) * .5;
  for (let i = 1; i < W.length; i++) {
    acc -= Math.hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1]); if (acc > 0) continue;
    if (nearGate(...W[i], 60) || nearCanal(...W[i], 30) || !onLand(...W[i], 20)) { acc = 20; continue; }
    out.push(tower(...W[i], R(13, 16))); acc = R(...CITY.towerEvery);
  }
  // towers where the wall meets the canal
  for (let i = 1; i < W.length; i++) if (inCanal(...W[i], 0) !== inCanal(...W[i - 1], 0)) out.push(tower(W[i][0] + (inCanal(...W[i], 0) ? -18 : 18), W[i][1], 14));
  // gates: a gatehouse with two towers and an arch
  for (const [gx, gy] of CITY.gates) {
    let i = 0, best = 1e9; W.forEach((p, k) => { const dd = Math.hypot(p[0] - gx, p[1] - gy); if (dd < best) { best = dd; i = k; } });
    const a = W[Math.max(0, i - 3)], b = W[Math.min(W.length - 1, i + 3)], ux = (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), uy = (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ang = Math.atan2(uy, ux) * 180 / Math.PI, vertical = Math.abs(uy) > .7;
    let g = `<g transform="translate(${f1(gx)} ${f1(gy)}) rotate(${f1(vertical ? ang - 90 : ang)})"><rect x="-26" y="-9" width="52" height="18" fill="${PALETTE.ink}" opacity=".25" transform="translate(4 4)"/><rect x="-26" y="-11" width="52" height="16" fill="${PALETTE.stoneLight}"/><rect x="-26" y="5" width="52" height="7" fill="${PALETTE.stone}"/><path d="M-9 12V5A9 8 0 0 1 9 5V12Z" fill="#2E2218"/>`;
    for (let k = -22; k <= 22; k += 7) g += `<rect x="${k - 2}" y="-14" width="4" height="4" fill="${PALETTE.stoneLight}" stroke="${PALETTE.ink}" stroke-width=".7"/>`;
    g += `<path d="M-8 6h16M-8 8.5h16M-5 5v4M0 4v5M5 5v4" ${ink(.6, .8)}/><path d="${wob([[-26, -11], [26, -11], [26, 12], [-26, 12]], 6, true, .3, .7)}" ${ink(2.2)}/></g>`;
    out.push({ y: gy + 14, svg: g });
    out.push(tower(gx - ux * 34, gy - uy * 34 - 2, 17)); out.push(tower(gx + ux * 34, gy + uy * 34 - 2, 17));
  }
  return out;
}

// ---------- landmarks: hand-drawn, larger and more detailed than houses ----------
const Lm = {
  P: pts => 'M' + pts.map(p => `${f1(p[0])} ${f1(p[1])}`).join('L') + 'Z',
  R: (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]],
};
const fillP = (pts, fill, op = 1) => `<path d="${Lm.P(pts)}" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ''}/>`;
const hatchP = pts => `<path d="${Lm.P(pts)}" fill="url(#hatch)"/>`;
const edge = (pts, w = 2, closed = true) => `<path d="${wob(pts, 7, closed, .3, .8)}" ${ink(w)}/>`;
const line = (a, b, w = .8, op = .6) => `<path d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}" ${ink(w, op)}/>`;
// A block seen from the front, with its right side receding up and to the right (shade, hatched) and its top lit.
function prism(x, y, w, h, s, face = PALETTE.stoneLight, sideFill = PALETTE.stone, topFill = '#D6D2C6') {
  const ox = s, oy = -s * .55, front = Lm.R(x, y, w, h), side = [[x + w, y], [x + w + ox, y + oy], [x + w + ox, y + h + oy], [x + w, y + h]], top = [[x, y], [x + ox, y + oy], [x + w + ox, y + oy], [x + w, y]];
  return fillP(top, topFill) + fillP(front, face) + fillP(side, sideFill) + hatchP(side) + edge(top, 1.4) + edge(side, 1.8) + edge(front, 2.2);
}
const courses = (x, y, w, h, step = 8, op = .35) => { let g = ''; for (let yy = y + step, r = 0; yy < y + h - 1; yy += step, r++) { g += line([x + 1, yy], [x + w - 1, yy], .6, op); for (let xx = x + (r % 2 ? 6 : 2) + step; xx < x + w - 2; xx += step * 1.6) g += line([xx, yy - step + 1], [xx, yy - 1], .5, op * .8); } return g; };
const archWin = (x, y, w, h, glow = false) => `<path d="M${f1(x)} ${f1(y + h)}V${f1(y + w / 2)}A${f1(w / 2)} ${f1(w / 2)} 0 0 1 ${f1(x + w)} ${f1(y + w / 2)}V${f1(y + h)}Z" fill="${glow ? '#E9C46A' : '#2E2218'}"/><path d="M${f1(x)} ${f1(y + h)}V${f1(y + w / 2)}A${f1(w / 2)} ${f1(w / 2)} 0 0 1 ${f1(x + w)} ${f1(y + w / 2)}V${f1(y + h)}" ${ink(.9)}/><path d="M${f1(x - 1)} ${f1(y + h + .8)}h${f1(w + 2)}" ${ink(1.1)}/>`;
const lancet = (x, y, w, h, fill = '#2E2218') => `<path d="M${f1(x)} ${f1(y + h)}V${f1(y + w * .7)}Q${f1(x)} ${f1(y)} ${f1(x + w / 2)} ${f1(y - w * .2)}Q${f1(x + w)} ${f1(y)} ${f1(x + w)} ${f1(y + w * .7)}V${f1(y + h)}Z" fill="${fill}"/><path d="M${f1(x)} ${f1(y + h)}V${f1(y + w * .7)}Q${f1(x)} ${f1(y)} ${f1(x + w / 2)} ${f1(y - w * .2)}Q${f1(x + w)} ${f1(y)} ${f1(x + w)} ${f1(y + w * .7)}V${f1(y + h)}Z" ${ink(.9)}/>`;
const flag = (x, y, h, c = '#A3121F', dir = 1) => `<path d="M${f1(x)} ${f1(y)}V${f1(y - h)}" ${ink(1.2)}/><path d="M${f1(x)} ${f1(y - h)}q${f1(dir * 9)} 2 ${f1(dir * 17)} 4q${f1(-dir * 7)} 2 ${f1(-dir * 17)} 5Z" fill="${c}"/><path d="M${f1(x)} ${f1(y - h)}q${f1(dir * 9)} 2 ${f1(dir * 17)} 4q${f1(-dir * 7)} 2 ${f1(-dir * 17)} 5" ${ink(.9)}/>`;
const groundShadow = (x, y, w, h) => `<ellipse cx="${f1(x + w / 2 + 8)}" cy="${f1(y + h - 2)}" rx="${f1(w * .56)}" ry="${f1(Math.max(8, h * .08))}" fill="${PALETTE.ink}" opacity=".25" filter="url(#soft)"/>`;
const glowAt = (x, y, r) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="#F0D778" opacity=".55" filter="url(#soft)"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * .35)}" fill="#FFF3B0"/>`;
const merlons = (x, y, w, n, sz = 5) => { let g = ''; const step = w / n; for (let i = 0; i < n; i++) if (i % 2 === 0) { const xx = x + i * step; g += fillP(Lm.R(xx, y - sz, step, sz), PALETTE.stoneLight) + edge(Lm.R(xx, y - sz, step, sz), 1); } return g; };

function dockGate([x, y, w, h]) { // twin towers, arch, raised portcullis
  const tw = 38, base = y + h - 6, tTop = y + 22, wallTop = y + 62, s = 10;
  let g = groundShadow(x, y, w, h);
  // gate wall between towers
  g += prism(x + tw - 4, wallTop, w - 2 * tw - s + 8, base - wallTop, 6);
  g += courses(x + tw - 4, wallTop, w - 2 * tw - s + 8, base - wallTop, 7);
  g += merlons(x + tw - 4, wallTop, w - 2 * tw - s + 8, 7);
  const ax = x + w / 2 - s / 2 - 17, aw = 34, ay = wallTop + 26;
  g += `<path d="M${f1(ax)} ${f1(base)}V${f1(ay + 17)}A17 17 0 0 1 ${f1(ax + aw)} ${f1(ay + 17)}V${f1(base)}Z" fill="#1F1710"/>`;
  // raised portcullis: bars and cross bars in the top of the arch, spikes below
  for (let k = 1; k < 6; k++) g += line([ax + k * aw / 6, ay + 4], [ax + k * aw / 6, ay + 24], 1.3, .95) + `<path d="M${f1(ax + k * aw / 6 - 1.5)} ${f1(ay + 24)}l1.5 3l1.5 -3Z" fill="${PALETTE.ink}"/>`;
  g += line([ax + 2, ay + 10], [ax + aw - 2, ay + 10], 1.2, .9) + line([ax + 1, ay + 18], [ax + aw - 1, ay + 18], 1.2, .9);
  for (let k = 0; k < 9; k++) { const a = Math.PI + k / 8 * Math.PI; g += line([ax + 17 + Math.cos(a) * 17, ay + 17 + Math.sin(a) * 17], [ax + 17 + Math.cos(a) * 23, ay + 17 + Math.sin(a) * 23], .9, .7); } // voussoirs
  g += `<path d="M${f1(ax)} ${f1(base)}V${f1(ay + 17)}A17 17 0 0 1 ${f1(ax + aw)} ${f1(ay + 17)}V${f1(base)}" ${ink(2)}/>`;
  // two towers
  for (const tx of [x, x + w - tw - s]) {
    g += prism(tx, tTop, tw, base - tTop, s);
    g += courses(tx, tTop, tw, base - tTop, 8);
    g += merlons(tx - 2, tTop, tw + 4, 7, 6);
    for (const wy of [tTop + 22, tTop + 52, tTop + 82]) g += `<rect x="${f1(tx + tw / 2 - 1.8)}" y="${f1(wy)}" width="3.6" height="12" fill="#1F1710"/>` + line([tx + tw / 2 - 5, wy + 6], [tx + tw / 2 + 5, wy + 6], 1, .9);
    g += line([tx + 1, tTop + 2], [tx + 1, base - 2], 1, .5).replace(PALETTE.ink, PALETTE.highlight);
    g += flag(tx + tw / 2 + 3, tTop - 6, 26, tx === x ? '#A3121F' : '#C9A227', 1);
  }
  // quay posts in front
  for (let k = 0; k < 4; k++) { const px = x + 16 + k * (w - 32) / 3; g += `<rect x="${f1(px - 2.5)}" y="${f1(base + 2)}" width="5" height="7" fill="${PALETTE.stoneDark}"/>` + edge(Lm.R(px - 2.5, base + 2, 5, 7), .9); }
  return g;
}

function countingHouse([x, y, w, h]) { // dome, columns, wide steps
  const base = y + h - 4, stepsH = 28, colTop = y + 92, colBot = base - stepsH, s = 12, cx = x + w / 2 - s / 2;
  let g = groundShadow(x, y, w, h);
  // body behind the portico
  g += prism(x + 6, y + 78, w - 12 - s, colBot - (y + 78), s, '#E2D9C4', '#B8AE98', '#D8CFBA');
  for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) { g += archWin(x + 14 + k * 14, y + 96 + r * 24, 8, 15); g += archWin(x + w - s - 36 + k * 14, y + 96 + r * 24, 8, 15); }
  // drum and dome
  const dr = 46, dTop = y + 22, drumTop = y + 54;
  g += prism(cx - dr * .78, drumTop, dr * 1.56, 22, 6, '#E8E0CC', '#BDB39E');
  for (let k = 0; k < 7; k++) g += archWin(cx - dr * .7 + 4 + k * (dr * 1.4 - 8) / 7, drumTop + 5, 5, 11);
  g += `<path d="M${f1(cx - dr)} ${f1(drumTop)}A${dr} ${f1(drumTop - dTop)} 0 0 1 ${f1(cx + dr)} ${f1(drumTop)}Z" fill="#9FB0A8"/>`; // weathered copper
  g += `<path d="M${f1(cx + 4)} ${f1(dTop)}A${dr} ${f1(drumTop - dTop)} 0 0 1 ${f1(cx + dr)} ${f1(drumTop)}H${f1(cx + 10)}Z" fill="#6F837C"/><path d="M${f1(cx + 4)} ${f1(dTop)}A${dr} ${f1(drumTop - dTop)} 0 0 1 ${f1(cx + dr)} ${f1(drumTop)}H${f1(cx + 10)}Z" fill="url(#hatch)"/>`;
  for (let k = -3; k <= 3; k++) g += `<path d="M${f1(cx)} ${f1(dTop)}Q${f1(cx + k * dr * .36)} ${f1(dTop + 6)} ${f1(cx + k * dr * .3)} ${f1(drumTop)}" ${ink(.8, .6)}/>`; // ribs
  g += `<path d="M${f1(cx - dr * .8)} ${f1(drumTop - 14)}A${f1(dr * .6)} 16 0 0 1 ${f1(cx - dr * .2)} ${f1(dTop + 6)}" fill="none" stroke="${PALETTE.highlight}" stroke-width="2" stroke-opacity=".5"/>`;
  g += `<path d="M${f1(cx - dr)} ${f1(drumTop)}A${dr} ${f1(drumTop - dTop)} 0 0 1 ${f1(cx + dr)} ${f1(drumTop)}" ${ink(2.2)}/>`;
  // lantern and finial
  g += prism(cx - 6, dTop - 14, 12, 12, 4, '#E8E0CC', '#BDB39E') + `<path d="M${f1(cx - 7)} ${f1(dTop - 14)}A7 6 0 0 1 ${f1(cx + 7)} ${f1(dTop - 14)}Z" fill="#9FB0A8"/>` + edge([[cx - 7, dTop - 14], [cx, dTop - 20], [cx + 7, dTop - 14]], 1.2, false) + line([cx, dTop - 20], [cx, dTop - 30], 1.4, 1) + `<circle cx="${f1(cx)}" cy="${f1(dTop - 31)}" r="2.4" fill="#C9A227"/>`;
  for (let k = 0; k < 3; k++) g += `<rect x="${f1(cx - 4.5 + k * 3.5)}" y="${f1(dTop - 11)}" width="2" height="6" fill="#2E2218"/>`;
  // entablature with dentils and pediment
  const px = x + 30, pw = w - 60 - s;
  g += fillP([[px - 4, colTop - 14], [px + pw / 2, colTop - 34], [px + pw + 4, colTop - 14]], '#EDE5D2') + edge([[px - 4, colTop - 14], [px + pw / 2, colTop - 34], [px + pw + 4, colTop - 14]], 1.8);
  g += `<circle cx="${f1(px + pw / 2)}" cy="${f1(colTop - 21)}" r="4" fill="#C9A227"/>` + `<circle cx="${f1(px + pw / 2)}" cy="${f1(colTop - 21)}" r="4" ${ink(.9)}/>`;
  g += prism(px - 4, colTop - 14, pw + 8, 14, 5, '#EDE5D2', '#BDB39E');
  for (let k = 0; k < 16; k++) g += `<rect x="${f1(px - 2 + k * (pw + 4) / 16)}" y="${f1(colTop - 5)}" width="3" height="3" fill="${PALETTE.stoneDark}"/>`;
  // columns
  for (let k = 0; k < 6; k++) {
    const cxk = px + 6 + k * (pw - 12) / 5, cw = 9;
    g += `<rect x="${f1(cxk - cw / 2)}" y="${f1(colTop)}" width="${cw}" height="${f1(colBot - colTop)}" fill="#F1EAD8"/><rect x="${f1(cxk + 1)}" y="${f1(colTop)}" width="${f1(cw / 2 - 1)}" height="${f1(colBot - colTop)}" fill="#C8BFAA"/>`;
    g += line([cxk - 1.5, colTop + 3], [cxk - 1.5, colBot - 3], .5, .45) + line([cxk + 2.5, colTop + 3], [cxk + 2.5, colBot - 3], .5, .45);
    g += `<rect x="${f1(cxk - cw / 2 - 2)}" y="${f1(colTop)}" width="${cw + 4}" height="4" fill="#E2D9C4"/><rect x="${f1(cxk - cw / 2 - 2)}" y="${f1(colBot - 4)}" width="${cw + 4}" height="4" fill="#E2D9C4"/>`;
    g += edge(Lm.R(cxk - cw / 2, colTop, cw, colBot - colTop), 1.3);
  }
  g += `<path d="M${f1(px + pw / 2 - 8)} ${f1(colBot)}V${f1(colBot - 26)}A8 8 0 0 1 ${f1(px + pw / 2 + 8)} ${f1(colBot - 26)}V${f1(colBot)}Z" fill="#4A3424"/>`;
  // wide steps
  for (let k = 0; k < 5; k++) { const sy = colBot + k * stepsH / 5, inset = 16 - k * 3.5; g += fillP(Lm.R(x + inset, sy, w - s - 2 * inset + 6, stepsH / 5), k % 2 ? '#D8D0BD' : '#E6DFCD') + line([x + inset, sy], [x + w - s - inset + 6, sy], .9, .7); }
  g += edge([[x + 2, colBot], [x + w - s + 4, colBot], [x + w - s + 4, base], [x + 2, base]], 2);
  return g;
}

function bellTower([x, y, w, h]) { // tall square tower, open belfry with a visible bell
  const tw = 54, tx = x + (w - tw) / 2 - 8, s = 18, base = y + h - 4, bTop = y + 62, bBot = y + 96, roofTop = y + 6;
  let g = groundShadow(x, y, w, h);
  g += prism(tx - 4, base - 16, tw + 8, 14, s + 2); // plinth
  g += prism(tx, bBot, tw, base - 16 - bBot, s);
  g += courses(tx, bBot, tw, base - 16 - bBot, 8);
  for (let yy = bBot + 2; yy < base - 18; yy += 10) g += `<rect x="${f1(tx)}" y="${f1(yy)}" width="${yy % 20 < 10 ? 8 : 5}" height="8" fill="#DCD8CD"/>` + edge(Lm.R(tx, yy, yy % 20 < 10 ? 8 : 5, 8), .6); // quoins
  for (const wy of [bBot + 14, bBot + 40]) g += archWin(tx + tw / 2 - 4, wy, 8, 14);
  g += `<path d="M${f1(tx + tw / 2 - 7)} ${f1(base - 16)}V${f1(base - 30)}A7 7 0 0 1 ${f1(tx + tw / 2 + 7)} ${f1(base - 30)}V${f1(base - 16)}Z" fill="#4A3424"/>`;
  // clock face
  g += `<circle cx="${f1(tx + tw / 2)}" cy="${f1(bBot + 68)}" r="9" fill="#F3EAD0"/><circle cx="${f1(tx + tw / 2)}" cy="${f1(bBot + 68)}" r="9" ${ink(1.3)}/>` + line([tx + tw / 2, bBot + 68], [tx + tw / 2, bBot + 62], 1.1, 1) + line([tx + tw / 2, bBot + 68], [tx + tw / 2 + 4, bBot + 70], 1.1, 1);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g += `<circle cx="${f1(tx + tw / 2 + Math.cos(a) * 7)}" cy="${f1(bBot + 68 + Math.sin(a) * 7)}" r=".6" fill="${PALETTE.ink}"/>`; }
  // belfry: open, two arches, a bell inside
  g += prism(tx, bTop, tw, bBot - bTop, s);
  g += `<path d="M${f1(tx + 6)} ${f1(bBot - 2)}V${f1(bTop + 14)}A10 10 0 0 1 ${f1(tx + 26)} ${f1(bTop + 14)}V${f1(bBot - 2)}ZM${f1(tx + 28)} ${f1(bBot - 2)}V${f1(bTop + 14)}A10 10 0 0 1 ${f1(tx + 48)} ${f1(bTop + 14)}V${f1(bBot - 2)}Z" fill="#1F1710"/>`;
  const bx = tx + 27, by = bTop + 10;
  g += `<path d="M${f1(bx - 9)} ${f1(by + 21)}C${f1(bx - 9)} ${f1(by + 6)} ${f1(bx - 6)} ${f1(by + 2)} ${f1(bx)} ${f1(by + 2)}C${f1(bx + 6)} ${f1(by + 2)} ${f1(bx + 9)} ${f1(by + 6)} ${f1(bx + 9)} ${f1(by + 21)}Q${f1(bx)} ${f1(by + 24)} ${f1(bx - 9)} ${f1(by + 21)}Z" fill="#C9A227"/>`;
  g += `<path d="M${f1(bx + 2)} ${f1(by + 3)}C${f1(bx + 7)} ${f1(by + 4)} ${f1(bx + 9)} ${f1(by + 8)} ${f1(bx + 9)} ${f1(by + 21)}L${f1(bx + 3)} ${f1(by + 22)}Z" fill="#8F6F16"/><path d="M${f1(bx - 6)} ${f1(by + 18)}C${f1(bx - 6)} ${f1(by + 10)} ${f1(bx - 4)} ${f1(by + 6)} ${f1(bx - 2)} ${f1(by + 5)}" fill="none" stroke="#F0D778" stroke-width="1.4"/>`;
  g += `<path d="M${f1(bx - 9)} ${f1(by + 21)}C${f1(bx - 9)} ${f1(by + 6)} ${f1(bx - 6)} ${f1(by + 2)} ${f1(bx)} ${f1(by + 2)}C${f1(bx + 6)} ${f1(by + 2)} ${f1(bx + 9)} ${f1(by + 6)} ${f1(bx + 9)} ${f1(by + 21)}Q${f1(bx)} ${f1(by + 24)} ${f1(bx - 9)} ${f1(by + 21)}Z" ${ink(1.3)}/><circle cx="${f1(bx)}" cy="${f1(by + 24)}" r="2" fill="${PALETTE.ink}"/>` + line([bx - 14, by + 1], [bx + 14, by + 1], 2, 1);
  g += line([tx + 26, bTop + 4], [tx + 28, bBot - 2], 1, .4) + fillP(Lm.R(tx - 2, bBot - 3, tw + 4, 4), '#DCD8CD') + edge(Lm.R(tx - 2, bBot - 3, tw + 4, 4), 1.2);
  // cornice and pyramid roof
  g += prism(tx - 3, bTop - 6, tw + 6, 6, s + 1, '#E6E2D8');
  const apex = [tx + tw / 2 + s * .5, roofTop];
  g += fillP([[tx - 3, bTop - 6], [apex[0], apex[1]], [tx + tw + 3, bTop - 6]], '#7C5A3A') + fillP([[tx + tw + 3, bTop - 6], apex, [tx + tw + s + 4, bTop - 6 - (s + 1) * .55]], '#5A3F28') + hatchP([[tx + tw + 3, bTop - 6], apex, [tx + tw + s + 4, bTop - 6 - (s + 1) * .55]]);
  for (let k = 1; k < 6; k++) { const t = k / 6; g += line([tx - 3 + (apex[0] - tx + 3) * t, bTop - 6 + (apex[1] - bTop + 6) * t], [tx + tw + 3 + (apex[0] - tx - tw - 3) * t, bTop - 6 + (apex[1] - bTop + 6) * t], .7, .5); }
  g += edge([[tx - 3, bTop - 6], apex, [tx + tw + 3, bTop - 6]], 2) + edge([[tx + tw + 3, bTop - 6], apex, [tx + tw + s + 4, bTop - 6 - (s + 1) * .55]], 1.8, false);
  g += flag(apex[0], apex[1], 20, '#A3121F', 1) + `<circle cx="${f1(apex[0])}" cy="${f1(apex[1] - 20)}" r="1.8" fill="#C9A227"/>`;
  return g;
}

function stairQuay([x, y, w, h]) { // zigzag stone stairs, small arches, lanterns
  const base = y + h - 30, s = 10;
  let g = groundShadow(x, y, w, h);
  // water at the foot
  g += fillP(Lm.R(x - 4, base + 2, w + 8, 30), PALETTE.sea) + fillP(Lm.R(x - 4, base + 2, w + 8, 6), PALETTE.deepSea, .3);
  for (let k = 0; k < 6; k++) g += `<path d="M${f1(x + 8 + k * 22)} ${f1(base + 16 + (k % 2) * 6)}q5 -3 10 0" ${ink(1, .5)}/>`;
  g += edge([[x - 4, base + 2], [x + w + 4, base + 2]], 2.4, false);
  // quay wall
  g += prism(x + 4, y + 26, w - 8 - s, base - y - 26, s, '#CFCBC0', '#9F9B92', '#DAD6CC');
  g += courses(x + 4, y + 26, w - 8 - s, base - y - 26, 9, .3);
  // three flights in a zigzag, with landings and arches under them
  const flights = [[x + 10, y + 34, x + w - s - 34, y + 70], [x + w - s - 28, y + 74, x + 16, y + 110], [x + 16, y + 114, x + w - s - 30, base - 4]];
  flights.forEach(([x1, y1, x2, y2], fi) => {
    const sw = 18, dir = Math.sign(x2 - x1), poly = [[x1, y1], [x2, y2 - sw], [x2, y2], [x1, y1 + sw]];
    g += fillP(poly, '#E4E0D6');
    for (let k = 1; k < 9; k++) { const t = k / 9; g += line([x1 + (x2 - x1) * t, y1 + (y2 - sw - y1) * t], [x1 + (x2 - x1) * t, y1 + sw + (y2 - sw - y1) * t], .8, .55); }
    g += fillP([[x1, y1 + sw], [x2, y2], [x2, y2 + 4], [x1, y1 + sw + 4]], '#A9A59C') + edge(poly, 1.6);
    // balustrade posts along the outer edge
    for (let k = 0; k <= 6; k++) { const t = k / 6, px = x1 + (x2 - x1) * t, py = y1 + sw + (y2 - y1 - sw) * t; g += `<rect x="${f1(px - 1)}" y="${f1(py - 6)}" width="2" height="6" fill="${PALETTE.stoneDark}"/>`; }
    g += line([x1, y1 + sw - 6], [x2, y2 - 6], 1, .9);
    // landing
    const lx = dir > 0 ? x2 - 4 : x2 - 22; g += fillP(Lm.R(lx, y2 - 4, 26, 8), '#DCD8CD') + edge(Lm.R(lx, y2 - 4, 26, 8), 1.2);
    // small arch under the landing
    g += `<path d="M${f1(lx + 5)} ${f1(y2 + 20)}V${f1(y2 + 13)}A8 7 0 0 1 ${f1(lx + 21)} ${f1(y2 + 13)}V${f1(y2 + 20)}Z" fill="#2E2218"/><path d="M${f1(lx + 5)} ${f1(y2 + 20)}V${f1(y2 + 13)}A8 7 0 0 1 ${f1(lx + 21)} ${f1(y2 + 13)}V${f1(y2 + 20)}" ${ink(1)}/>`;
    // lantern on a post at each landing
    const lp = lx + (dir > 0 ? 22 : 4);
    g += line([lp, y2 - 4], [lp, y2 - 24], 1.4, 1) + glowAt(lp, y2 - 28, 9) + fillP(Lm.R(lp - 3, y2 - 31, 6, 7), '#F0D778') + edge(Lm.R(lp - 3, y2 - 31, 6, 7), 1) + fillP([[lp - 4, y2 - 31], [lp, y2 - 35], [lp + 4, y2 - 31]], PALETTE.ink);
  });
  // bollards and a moored skiff
  for (let k = 0; k < 3; k++) { const bx = x + 20 + k * 36; g += `<ellipse cx="${f1(bx)}" cy="${f1(base)}" rx="3.5" ry="2.5" fill="${PALETTE.stoneDark}"/><ellipse cx="${f1(bx)}" cy="${f1(base)}" rx="3.5" ry="2.5" ${ink(.9)}/>`; }
  g += `<path d="M${f1(x + 60)} ${f1(base + 14)}q16 8 34 0l-4 6h-26Z" fill="#7A5634"/><path d="M${f1(x + 60)} ${f1(base + 14)}q16 8 34 0l-4 6h-26Z" ${ink(1.2)}/>` + line([x + 66, base + 16], [x + 88, base + 16], .6, .6);
  return g;
}

function pilotHouse([x, y, w, h]) { // narrow two-storey house, roof lantern, small balcony
  const hw = 52, hx = x + 22, s = 16, base = y + h - 6, eave = y + 70, floor = y + 112;
  let g = groundShadow(x, y, w, h);
  g += prism(hx, eave, hw, base - eave, s, '#EAD7AE', '#B9A27A', '#D9C69C');
  g += courses(hx, eave, hw, base - eave, 10, .18);
  // storey band and windows
  g += fillP(Lm.R(hx - 2, floor - 3, hw + 4, 4), '#D2BE92') + edge(Lm.R(hx - 2, floor - 3, hw + 4, 4), 1);
  for (const wy of [eave + 12, floor + 12]) for (const wx of [hx + 8, hx + hw - 20]) { g += fillP(Lm.R(wx, wy, 12, 17), '#3A4B55') + line([wx + 6, wy], [wx + 6, wy + 17], .7, .9) + line([wx, wy + 8], [wx + 12, wy + 8], .7, .9) + edge(Lm.R(wx, wy, 12, 17), 1.2) + fillP(Lm.R(wx - 2, wy + 17, 16, 2.5), '#D2BE92'); g += fillP(Lm.R(wx - 4, wy, 3, 17), '#5B7A6E') + fillP(Lm.R(wx + 13, wy, 3, 17), '#5B7A6E'); }
  g += `<path d="M${f1(hx + hw / 2 - 6)} ${f1(base)}V${f1(base - 20)}A6 5 0 0 1 ${f1(hx + hw / 2 + 6)} ${f1(base - 20)}V${f1(base)}Z" fill="#5A3E26"/><circle cx="${f1(hx + hw / 2 + 3)}" cy="${f1(base - 10)}" r="1" fill="#C9A227"/>`;
  // balcony at the first floor
  const by = floor - 2;
  g += fillP([[hx - 8, by], [hx + hw + 8, by], [hx + hw + 4, by + 5], [hx - 4, by + 5]], '#7A5634') + edge([[hx - 8, by], [hx + hw + 8, by], [hx + hw + 4, by + 5], [hx - 4, by + 5]], 1.2);
  for (let k = 0; k <= 9; k++) g += line([hx - 6 + k * (hw + 12) / 9, by], [hx - 6 + k * (hw + 12) / 9, by - 10], 1, .95);
  g += line([hx - 7, by - 10], [hx + hw + 7, by - 10], 1.4, 1);
  for (const k of [0, 1]) g += `<path d="M${f1(hx + 4 + k * (hw - 8))} ${f1(by + 5)}l${k ? -4 : 4} 8" ${ink(1.1)}/>`;
  // steep gable roof
  const apex = [hx + hw / 2, y + 22], ridgeR = [apex[0] + s, apex[1] - s * .55];
  g += fillP([[hx - 4, eave], apex, [hx + hw + 4, eave]], '#A8683A') + fillP([[hx + hw + 4, eave], apex, ridgeR, [hx + hw + s + 3, eave - s * .55]], '#7E4C28') + hatchP([[hx + hw + 4, eave], apex, ridgeR, [hx + hw + s + 3, eave - s * .55]]);
  for (let k = 1; k < 6; k++) { const t = k / 6; g += line([hx - 4 + (apex[0] - hx + 4) * t, eave + (apex[1] - eave) * t], [hx + hw + 4 + (apex[0] - hx - hw - 4) * t, eave + (apex[1] - eave) * t], .7, .45); }
  g += archWin(apex[0] - 4, apex[1] + 20, 8, 12);
  g += edge([[hx - 4, eave], apex, [hx + hw + 4, eave]], 2) + edge([[hx + hw + 4, eave], apex, ridgeR, [hx + hw + s + 3, eave - s * .55]], 1.6);
  // roof lantern with a light, on the ridge
  const lx = apex[0] + s * .45 - 6, ly = apex[1] - s * .25 - 18;
  g += glowAt(lx + 6, ly + 8, 14) + fillP(Lm.R(lx, ly, 12, 14), '#F0D778') + line([lx + 4, ly], [lx + 4, ly + 14], .8, .9) + line([lx + 8, ly], [lx + 8, ly + 14], .8, .9) + edge(Lm.R(lx, ly, 12, 14), 1.4);
  g += fillP([[lx - 2, ly], [lx + 6, ly - 8], [lx + 14, ly]], '#3A4B55') + edge([[lx - 2, ly], [lx + 6, ly - 8], [lx + 14, ly]], 1.2) + line([lx + 6, ly - 8], [lx + 6, ly - 15], 1.2, 1) + `<path d="M${f1(lx + 6)} ${f1(ly - 15)}l7 2l-7 2" fill="#C9A227"/>`;
  // chimney
  g += prism(hx + 6, apex[1] + 18, 7, 16, 3, '#B9A27A', '#8F7B58') + fillP(Lm.R(hx + 5, apex[1] + 16, 9, 3), '#6F6C66');
  return g;
}

function lampAcademy([x, y, w, h]) { // pointed roofs, tall windows, lit lamp on top
  const s = 14, base = y + h - 4, eave = y + 92, bw = w - s - 8, bx = x + 4;
  let g = groundShadow(x, y, w, h);
  g += prism(bx, eave, bw, base - eave, s, '#D7D1C4', '#A49E92', '#E0DACD');
  g += courses(bx, eave, bw, base - eave, 9, .28);
  // buttresses
  for (let k = 0; k <= 4; k++) { const ux = bx + k * (bw - 8) / 4; g += fillP([[ux, eave + 6], [ux + 8, eave + 14], [ux + 8, base], [ux, base]], '#C9C3B6') + fillP([[ux + 5, eave + 11], [ux + 8, eave + 14], [ux + 8, base], [ux + 5, base]], '#9A948A') + edge([[ux, eave + 6], [ux + 8, eave + 14], [ux + 8, base], [ux, base]], 1.2); }
  // tall lancet windows with glowing glass on the ground floor
  for (let k = 0; k < 4; k++) { const wx = bx + 12 + k * (bw - 8) / 4; g += lancet(wx, eave + 22, 13, 46, k % 3 === 1 ? '#E9C46A' : '#33424C') + line([wx + 6.5, eave + 20], [wx + 6.5, eave + 68], .7, .9) + line([wx, eave + 44], [wx + 13, eave + 44], .7, .9); }
  g += `<path d="M${f1(bx + bw / 2 - 9)} ${f1(base)}V${f1(base - 18)}Q${f1(bx + bw / 2)} ${f1(base - 32)} ${f1(bx + bw / 2 + 9)} ${f1(base - 18)}V${f1(base)}Z" fill="#4A3424"/>`;
  // three pointed roofs: two side gables and a central spire
  const roof = (l, r, top, dark) => { const apex = [(l + r) / 2, top]; return fillP([[l, eave], apex, [r, eave]], '#5F6E78') + fillP([[(l + r) / 2, top], [r, eave], [r + 6, eave - 4]], dark) + hatchP([[(l + r) / 2, top], [r, eave], [r + 6, eave - 4]]) + (() => { let t = ''; for (let k = 1; k < 7; k++) { const q = k / 7; t += line([l + (apex[0] - l) * q, eave + (top - eave) * q], [r + (apex[0] - r) * q, eave + (top - eave) * q], .6, .45); } return t; })() + edge([[l, eave], apex, [r, eave]], 2); };
  g += roof(bx - 2, bx + bw * .38, y + 40, '#46525A') + roof(bx + bw * .62, bx + bw + 2, y + 40, '#46525A');
  const cl = bx + bw * .3, cr = bx + bw * .7, ctop = y + 18;
  g += roof(cl, cr, ctop, '#3E4950');
  // rose window in the central gable
  const rc = [(cl + cr) / 2, eave - 22];
  g += `<circle cx="${f1(rc[0])}" cy="${f1(rc[1])}" r="9" fill="#E9C46A"/>`; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g += line(rc, [rc[0] + Math.cos(a) * 9, rc[1] + Math.sin(a) * 9], .7, .9); } g += `<circle cx="${f1(rc[0])}" cy="${f1(rc[1])}" r="9" ${ink(1.3)}/>`;
  // finials on the side roofs and the lit lamp on top of the spire
  for (const fx of [(bx - 2 + bx + bw * .38) / 2, (bx + bw * .62 + bx + bw + 2) / 2]) g += line([fx, y + 40], [fx, y + 30], 1.2, 1) + `<circle cx="${f1(fx)}" cy="${f1(y + 29)}" r="2" fill="#C9A227"/>`;
  const lx = rc[0], ly = ctop - 10;
  g += line([lx, ctop], [lx, ly + 6], 1.4, 1) + glowAt(lx, ly, 18) + fillP([[lx - 6, ly + 6], [lx + 6, ly + 6], [lx + 4, ly - 4], [lx - 4, ly - 4]], '#F0D778') + edge([[lx - 6, ly + 6], [lx + 6, ly + 6], [lx + 4, ly - 4], [lx - 4, ly - 4]], 1.2) + fillP([[lx - 6, ly - 4], [lx, ly - 11], [lx + 6, ly - 4]], '#3E4950') + edge([[lx - 6, ly - 4], [lx, ly - 11], [lx + 6, ly - 4]], 1.1);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g += line([lx + Math.cos(a) * 10, ly + Math.sin(a) * 10], [lx + Math.cos(a) * 15, ly + Math.sin(a) * 15], .9, .35).replace(PALETTE.ink, '#B8860B'); }
  return g;
}

function surveyorsHall([x, y, w, h]) { // broad roof, observation platform, brass sighting tube
  const s = 16, base = y + h - 4, eave = y + 96, bw = w - s - 10, bx = x + 4;
  let g = groundShadow(x, y, w, h);
  g += prism(bx, eave, bw, base - eave, s, '#E3D3AE', '#B49F76', '#D8C79F');
  g += courses(bx, eave, bw, base - eave, 10, .2);
  for (let k = 0; k < 7; k++) { const wx = bx + 8 + k * (bw - 16) / 7; if (k === 3) continue; g += fillP(Lm.R(wx, eave + 14, 10, 18), '#33424C') + line([wx + 5, eave + 14], [wx + 5, eave + 32], .6, .9) + edge(Lm.R(wx, eave + 14, 10, 18), 1.1) + fillP(Lm.R(wx - 1, eave + 32, 12, 2.5), '#C8B68C'); }
  for (let k = 0; k < 6; k++) g += fillP(Lm.R(bx + 4 + k * (bw - 8) / 5 - 2, eave + 2, 4, base - eave - 2), '#D6C49C') + line([bx + 4 + k * (bw - 8) / 5 + 2, eave + 2], [bx + 4 + k * (bw - 8) / 5 + 2, base], .6, .5);
  g += `<path d="M${f1(bx + bw / 2 - 9)} ${f1(base)}V${f1(base - 22)}A9 8 0 0 1 ${f1(bx + bw / 2 + 9)} ${f1(base - 22)}V${f1(base)}Z" fill="#4A3424"/>`;
  // broad hipped roof
  const rt = y + 56, rl = bx - 6, rr = bx + bw + 6, il = bx + 24, ir = bx + bw - 24;
  g += fillP([[rl, eave], [il, rt], [ir, rt], [rr, eave]], '#8C6A48') + fillP([[rr, eave], [ir, rt], [ir + s, rt - s * .55], [rr + s, eave - s * .55]], '#634A31') + hatchP([[rr, eave], [ir, rt], [ir + s, rt - s * .55], [rr + s, eave - s * .55]]);
  for (let k = 1; k < 7; k++) { const t = k / 7; g += line([rl + (il - rl) * t, eave + (rt - eave) * t], [rr + (ir - rr) * t, eave + (rt - eave) * t], .7, .45); }
  for (let k = 1; k < 10; k++) { const t = k / 10; g += line([il + (ir - il) * t, rt], [rl + (rr - rl) * t, eave], .5, .3); }
  g += edge([[rl, eave], [il, rt], [ir, rt], [rr, eave]], 2) + edge([[rr, eave], [ir, rt], [ir + s, rt - s * .55], [rr + s, eave - s * .55]], 1.6, false);
  // observation platform with railing
  const pl = il + 8, pr = ir + 6, py = rt - 2;
  g += prism(pl, py - 6, pr - pl, 6, s * .7, '#B8A47C', '#8D7A56', '#C9B58C');
  for (let k = 0; k <= 10; k++) { const px = pl + k * (pr - pl) / 10; g += line([px, py - 6], [px, py - 15], .9, .95); }
  g += line([pl - 1, py - 15], [pr + 1, py - 15], 1.3, 1) + line([pl + s * .7, py - 15 - s * .38], [pr + s * .7, py - 15 - s * .38], 1, .8) + line([pr, py - 15], [pr + s * .7, py - 15 - s * .38], 1, .8);
  // brass sighting tube on a tripod
  const tx = (pl + pr) / 2 + 6, ty = py - 26;
  g += line([tx, ty + 4], [tx - 9, py - 7], 1.3, 1) + line([tx, ty + 4], [tx + 8, py - 7], 1.3, 1) + line([tx, ty + 4], [tx + 2, py - 5], 1.3, 1);
  g += `<g transform="translate(${f1(tx)} ${f1(ty)}) rotate(-24)"><rect x="-18" y="-3.5" width="40" height="7" fill="#C9A227"/><rect x="-18" y="0" width="40" height="3.5" fill="#8F6F16"/><rect x="-18" y="-3.5" width="40" height="1.4" fill="#F0D778"/><rect x="18" y="-5" width="7" height="10" fill="#B8901F"/><rect x="-22" y="-2.5" width="5" height="5" fill="#8F6F16"/><path d="M-18 -3.5h40v7h-40ZM18 -5h7v10h-7ZM-22 -2.5h5v5h-5Z" ${ink(1.1)}/><ellipse cx="25" cy="0" rx="1.6" ry="4.4" fill="#9FC3D0"/>${[-10, -2, 6].map(k => `<path d="M${k} -3.5v7" ${ink(.6, .8)}/>`).join('')}</g>`;
  // weather vane and survey staff
  g += line([il - 2, rt], [il - 2, rt - 24], 1.2, 1) + `<path d="M${f1(il - 10)} ${f1(rt - 22)}h16l-4 -3M${f1(il - 10)} ${f1(rt - 22)}l3 3" ${ink(1)}/>` + `<circle cx="${f1(il - 2)}" cy="${f1(rt - 25)}" r="1.8" fill="#C9A227"/>`;
  for (let k = 0; k < 5; k++) g += fillP(Lm.R(x + w - 10, base - 40 + k * 8, 4, 8), k % 2 ? '#F3EAD0' : '#A3121F');
  g += edge(Lm.R(x + w - 10, base - 40, 4, 40), .9);
  return g;
}

const LANDMARK_DRAW = { dock: dockGate, counting: countingHouse, bell: bellTower, eel: stairQuay, pilot: pilotHouse, lamp: lampAcademy, survey: surveyorsHall };
const landmarkItems = () => Object.entries(LANDMARK).map(([k, b]) => ({ y: b[1] + b[3], k, svg: `<g id="landmark-${k}">${LANDMARK_DRAW[k](b)}</g>` }));

// ---------- harbour: two piers with crates, barrels and cranes; ships of two designs ----------
const HARBOUR = {
  piers: [[790, 960], [1600, 1780]], // x ranges along the shore
  pierEnd: 1205, // ends above the round track
  ships: [[805, 1262, 78, 1, 'cog'], [1748, 1270, 96, .9, 'cog'], [1010, 1392, 4, 1.15, 'caravel'], [1470, 1398, -6, 1, 'cog'], [1240, 1540, 8, 1.25, 'caravel'], [620, 1560, -14, 1.05, 'caravel']], // x, y, heading in degrees, scale, design
  wood: '#9A6E44', woodDark: '#6E4B2C', woodLight: '#B98A5A', sail: '#EDE3C8', sailShade: '#CFC2A0', rope: '#5A4630',
};
const crate = (x, y, s = 9) => `<rect x="${f1(x + 2)}" y="${f1(y + 2)}" width="${s}" height="${s}" fill="${PALETTE.ink}" opacity=".25"/><rect x="${f1(x)}" y="${f1(y)}" width="${s}" height="${s}" fill="#B48A55"/><rect x="${f1(x + s * .62)}" y="${f1(y)}" width="${f1(s * .38)}" height="${s}" fill="#8C6438"/><path d="M${f1(x)} ${f1(y)}l${s} ${s}M${f1(x + s)} ${f1(y)}l${-s} ${s}" ${ink(.6, .6)}/><rect x="${f1(x)}" y="${f1(y)}" width="${s}" height="${s}" ${ink(1)}/>`;
const barrel = (x, y, r = 4) => `<circle cx="${f1(x + 1.5)}" cy="${f1(y + 1.5)}" r="${r}" fill="${PALETTE.ink}" opacity=".25"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="#8F6034"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * .62)}" fill="none" stroke="#3A2A1C" stroke-width=".6" opacity=".7"/><circle cx="${f1(x - r * .3)}" cy="${f1(y - r * .3)}" r="${f1(r * .3)}" fill="#C99A62"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" ${ink(1)}/>`;
function crane(x, y, dir = 1) { // a wooden quay crane seen from above: round base, jib, hanging hook
  const jx = x + dir * 38, jy = y + 14;
  return `<ellipse cx="${f1(x + 3)}" cy="${f1(y + 4)}" rx="12" ry="9" fill="${PALETTE.ink}" opacity=".25"/><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="12" ry="9" fill="${HARBOUR.woodLight}"/><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="7" ry="5" fill="${HARBOUR.woodDark}"/><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="12" ry="9" ${ink(1.4)}/>`
    + `<path d="M${f1(x)} ${f1(y - 2)}L${f1(jx)} ${f1(jy - 2)}L${f1(jx)} ${f1(jy + 2)}L${f1(x)} ${f1(y + 3)}Z" fill="${HARBOUR.wood}"/><path d="M${f1(x)} ${f1(y - 2)}L${f1(jx)} ${f1(jy - 2)}L${f1(jx)} ${f1(jy + 2)}L${f1(x)} ${f1(y + 3)}Z" ${ink(1.2)}/>`
    + `<path d="M${f1(x)} ${f1(y)}L${f1(x + dir * 18)} ${f1(y + 7)}" ${ink(.7, .8)}/><path d="M${f1(jx)} ${f1(jy)}v14" stroke="${HARBOUR.rope}" stroke-width="1" fill="none"/><path d="M${f1(jx - 2)} ${f1(jy + 14)}q2 4 4 0" ${ink(1.1)}/>` + crate(jx - 5, jy + 17, 10);
}
function pier([xa, xb]) {
  let h = '';
  const top = Math.min(coast(xa), coast(xb)) - 18, end = HARBOUR.pierEnd, mid = (xa + xb) / 2;
  // stone quay along the shore
  const q = [[xa, coast(xa) - 14], [xb, coast(xb) - 14], [xb, coast(xb) + 26], [xa, coast(xa) + 26]];
  h += `<path d="${smooth(q.map(p => [p[0], p[1] + 6]), true)}" fill="${PALETTE.ink}" opacity=".2"/><path d="M${q.map(p => p.map(f1).join(' ')).join('L')}Z" fill="${PALETTE.stoneLight}"/><path d="M${f1(xa)} ${f1(coast(xa) + 18)}L${f1(xb)} ${f1(coast(xb) + 18)}L${f1(xb)} ${f1(coast(xb) + 26)}L${f1(xa)} ${f1(coast(xa) + 26)}Z" fill="${PALETTE.stoneDark}"/>`;
  for (let x = xa + 12; x < xb - 4; x += R(16, 24)) h += `<path d="M${f1(x)} ${f1(coast(x) - 13)}v${f1(30)}" ${ink(.6, .4)}/>`;
  h += `<path d="${wob(q, 8, true, .3, .8)}" ${ink(2)}/>`;
  // wooden jetty out into the water, on piles
  const w = Math.min(54, (xb - xa) * .34), jx = mid - w / 2, j0 = coast(mid) + 24;
  for (let y = j0 + 10; y < end; y += 22) for (const px of [jx - 3, jx + w + 3]) h += `<ellipse cx="${f1(px)}" cy="${f1(y + 3)}" rx="4" ry="2.4" fill="${PALETTE.deepSea}" opacity=".35"/><circle cx="${f1(px)}" cy="${f1(y)}" r="3.4" fill="${HARBOUR.woodDark}"/><circle cx="${f1(px)}" cy="${f1(y)}" r="3.4" ${ink(.9)}/>`;
  h += `<rect x="${f1(jx + 4)}" y="${f1(j0 + 4)}" width="${f1(w)}" height="${f1(end - j0)}" fill="${PALETTE.deepSea}" opacity=".3"/><rect x="${f1(jx)}" y="${f1(j0)}" width="${f1(w)}" height="${f1(end - j0)}" fill="${HARBOUR.wood}"/>`;
  for (let y = j0 + 5; y < end; y += 5.5) h += `<path d="M${f1(jx + .5)} ${f1(y)}h${f1(w - 1)}" ${ink(.45, .45)}/>`;
  h += `<path d="M${f1(jx + w * .5)} ${f1(j0)}V${f1(end)}" ${ink(.4, .3)}/><path d="${wob([[jx, j0], [jx + w, j0], [jx + w, end], [jx, end]], 8, true, .3, .7)}" ${ink(1.6)}/>`;
  // side jetties, so ships can moor
  for (const [sy, d] of [[j0 + 40, -1], [j0 + 82, 1]]) { const sx = d < 0 ? jx - 44 : jx + w, sw = 44; h += `<rect x="${f1(sx)}" y="${f1(sy)}" width="${sw}" height="16" fill="${HARBOUR.woodLight}"/>`; for (let x = sx + 4; x < sx + sw; x += 5.5) h += `<path d="M${f1(x)} ${f1(sy + .5)}v15" ${ink(.45, .45)}/>`; h += `<path d="${wob([[sx, sy], [sx + sw, sy], [sx + sw, sy + 16], [sx, sy + 16]], 8, true, .3, .6)}" ${ink(1.3)}/>`; }
  // cargo on the quay and jetty
  for (let k = 0; k < 7; k++) { const x = R(xa + 10, xb - 22), y = coast(x) - R(10, 0) - 4; h += rnd() < .55 ? crate(x, y, R(8, 11)) : barrel(x + 4, y + 6, R(3.4, 4.6)); }
  for (let k = 0; k < 4; k++) h += crate(jx + R(4, w - 14), R(j0 + 12, end - 20), R(8, 10));
  for (let k = 0; k < 3; k++) h += barrel(jx + R(6, w - 6), R(j0 + 12, end - 12), 3.6);
  h += crane(xa + 18, coast(xa + 18) - 4, 1) + crane(xb - 16, coast(xb - 16) - 2, -1);
  // bollards with mooring ropes
  for (const x of [jx - 6, jx + w + 6]) h += `<circle cx="${f1(x)}" cy="${f1(end - 8)}" r="2.6" fill="${PALETTE.stoneDark}"/><circle cx="${f1(x)}" cy="${f1(end - 8)}" r="2.6" ${ink(.8)}/>`;
  return h;
}
function ship([x, y, deg, sc, kind]) { // drawn pointing along +x, then rotated; light from the top left
  const L = kind === 'cog' ? 62 : 84, B = kind === 'cog' ? 22 : 24, hl = L / 2, hb = B / 2;
  const hull = `M${-hl} 0C${-hl} ${-hb * .9} ${-hl * .3} ${-hb} ${hl * .3} ${-hb}C${hl * .75} ${-hb} ${hl} ${-hb * .4} ${hl + 6} 0C${hl} ${hb * .4} ${hl * .75} ${hb} ${hl * .3} ${hb}C${-hl * .3} ${hb} ${-hl} ${hb * .9} ${-hl} 0Z`;
  let g = `<path d="M${-hl - 22} 0q${f1(-14)} 6 ${-30} 2M${-hl - 18} ${f1(hb * .7)}q-16 6 -34 4" ${ink(1.1, .35)}/>`; // wake
  g += `<path d="${hull}" transform="translate(5 6)" fill="${PALETTE.deepSea}" opacity=".45"/>`;
  g += `<path d="${hull}" fill="${HARBOUR.woodDark}"/><path d="${hull}" transform="scale(.86 .76)" fill="${HARBOUR.wood}"/>`;
  for (let k = -3; k <= 3; k++) g += `<path d="M${f1(-hl * .82)} ${f1(k * hb * .2)}H${f1(hl * .7)}" ${ink(.4, .35)}/>`;
  g += `<path d="M${-hl + 4} ${f1(-hb * .6)}h${f1(L * .2)}v${f1(hb * 1.2)}h${f1(-L * .2)}Z" fill="${HARBOUR.woodLight}"/><path d="M${-hl + 4} ${f1(-hb * .6)}h${f1(L * .2)}v${f1(hb * 1.2)}h${f1(-L * .2)}Z" ${ink(.9)}/>`; // stern castle
  if (kind === 'caravel') g += `<path d="M${f1(hl * .5)} ${f1(-hb * .45)}h${f1(L * .14)}v${f1(hb * .9)}h${f1(-L * .14)}Z" fill="${HARBOUR.woodLight}"/><path d="M${f1(hl * .5)} ${f1(-hb * .45)}h${f1(L * .14)}v${f1(hb * .9)}h${f1(-L * .14)}Z" ${ink(.9)}/><path d="M${hl + 6} 0h14" ${ink(1.4)}/>`; // forecastle and bowsprit
  g += `<path d="${hull}" ${ink(1.8)}/>`;
  // masts and sails: a sail is a curved band across the ship, lit on its upper side
  const sail = (mx, w, d) => `<path d="M${f1(mx - d * .4)} ${f1(-w)}Q${f1(mx + d)} 0 ${f1(mx - d * .4)} ${f1(w)}L${f1(mx - d * .4 - 5)} ${f1(w - 1)}Q${f1(mx + d - 6)} 0 ${f1(mx - d * .4 - 5)} ${f1(-w + 1)}Z" fill="${HARBOUR.sail}"/><path d="M${f1(mx + d * .2)} ${f1(-w * .1)}Q${f1(mx + d)} 0 ${f1(mx - d * .4)} ${f1(w)}L${f1(mx - d * .4 - 5)} ${f1(w - 1)}Q${f1(mx + d - 6)} ${f1(w * .2)} ${f1(mx)} ${f1(w * .1)}Z" fill="${HARBOUR.sailShade}"/><path d="M${f1(mx - d * .4)} ${f1(-w)}Q${f1(mx + d)} 0 ${f1(mx - d * .4)} ${f1(w)}L${f1(mx - d * .4 - 5)} ${f1(w - 1)}Q${f1(mx + d - 6)} 0 ${f1(mx - d * .4 - 5)} ${f1(-w + 1)}Z" ${ink(1.2)}/><path d="M${f1(mx - d * .4)} ${f1(-w)}L${f1(mx - d * .4)} ${f1(w)}" ${ink(1.4)}/>`;
  const masts = kind === 'cog' ? [[2, hb * 1.5, 9]] : [[-hl * .2, hb * 1.35, 8], [hl * .42, hb * 1.15, 7]];
  for (const [mx, w, d] of masts) g += `<path d="M${f1(mx)} 0L${f1(-hl + 6)} ${f1(-hb * .6)}M${f1(mx)} 0L${f1(-hl + 6)} ${f1(hb * .6)}" stroke="${HARBOUR.rope}" stroke-width=".6" fill="none"/>` + sail(mx, w, d) + `<circle cx="${f1(mx)}" cy="0" r="2.2" fill="${HARBOUR.woodDark}"/><circle cx="${f1(mx)}" cy="0" r="2.2" ${ink(.8)}/>`;
  const fm = masts[0][0];
  g += `<path d="M${f1(fm)} 0l-11 -3l1 3l-1 3Z" fill="${pick(['#A3121F', '#2F5F8A', '#C9A227'])}"/><path d="M${f1(fm)} 0l-11 -3l1 3l-1 3Z" ${ink(.7)}/>`;
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(deg)}) scale(${sc})">${g}</g>`;
}
function harbour() { return HARBOUR.piers.map(pier).join('') + HARBOUR.ships.map(ship).join(''); }

// ---------- quieter ground under plaques: a soft wash lowers contrast and saturation where the board sits ----------
function plaqueWash() {
  const boxes = [...Object.entries(LOC).filter(([k]) => !/^o\d|^(purse|stair|notice|q\d|lender|crates|quay|bellDive|wreck|salvors)$/.test(k)).map(([, b]) => b), BOX.comCards, BOX.comHall, BOX.harbour, BOX.markerTrack, BOX.roundTrack, BOX.plots];
  return `<g filter="url(#blur24)" opacity=".42">${boxes.map(([x, y, w, h]) => `<rect x="${x - 16}" y="${y - 14}" width="${w + 32}" height="${h + 30}" rx="18" fill="#CDB487"/>`).join('')}</g>`;
}

// ---------- module insets: two separate 620 x 530 drawings with a torn edge ----------
const INSET = {
  w: 620, h: 530, tear: 9, // torn edge depth
  market: { tint: '#6B6862', water: ['#4A4E50', '#2F3335'], stone: '#8A8781', stoneDark: '#5E5B56', glow: '#F2C55C' },
  vaults: { tint: '#3F5F66', water: ['#4F8A8C', '#1E3A40'], stone: '#6E8C8A', stoneDark: '#3F5B5C', ray: '#CFEDE4' },
};
function tornEdge(w, h, d) { // jagged outline, a little inside the box
  const pts = [], step = 7;
  const push = (x, y, nx, ny) => { const o = d * (.35 + rnd() * .65); pts.push([x + nx * o, y + ny * o]); };
  for (let x = 0; x < w; x += step) push(x, 0, 0, 1);
  for (let y = 0; y < h; y += step) push(w, y, -1, 0);
  for (let x = w; x > 0; x -= step) push(x, h, 0, -1);
  for (let y = h; y > 0; y -= step) push(0, y, 1, 0);
  return 'M' + pts.map(p => p.map(f1).join(' ')).join('L') + 'Z';
}
function insetSvg(key, body) {
  const { w, h, tear } = INSET, c = INSET[key], edge = tornEdge(w, h, tear), inner = tornEdge(w, h, tear + 5);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<defs>
  <clipPath id="torn"><path d="${inner}"/></clipPath>
  <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="7"/><feColorMatrix type="matrix" values="0 0 0 0 .1  0 0 0 0 .1  0 0 0 0 .1  0 0 -1.5 0 .95"/></filter>
  <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="${PALETTE.ink}" stroke-width=".7" stroke-opacity=".5"/></pattern>
  <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.water[0]}"/><stop offset="1" stop-color="${c.water[1]}"/></linearGradient>
  <radialGradient id="vig" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
</defs>
<path d="${edge}" fill="#E9DDBF"/><path d="${edge}" fill="none" stroke="${PALETTE.ink}" stroke-width="1.6" stroke-opacity=".7"/>
<g clip-path="url(#torn)">
<rect width="${w}" height="${h}" fill="url(#water)"/>
${body}
<rect width="${w}" height="${h}" fill="${c.tint}" opacity=".28" style="mix-blend-mode:multiply"/>
<rect width="${w}" height="${h}" fill="url(#vig)"/>
<rect width="${w}" height="${h}" filter="url(#grain)" opacity=".35"/>
</g>
<path d="${inner}" fill="none" stroke="${PALETTE.ink}" stroke-width="2.2"/>
</svg>
`;
}
function marketArt() { // a harbour market at night: warehouses, quays, stalls, lanterns, moored boats
  const c = INSET.market; let g = '';
  // far shore: warehouse silhouettes along the top, some windows lit
  let sky = `<rect width="620" height="120" fill="#2A2D30"/>`;
  for (let i = 0; i < 26; i++) sky += `<circle cx="${f1(R(10, 610))}" cy="${f1(R(8, 60))}" r="${f1(R(.5, 1.2))}" fill="#E9E6DD" opacity="${f1(R(.3, .8))}"/>`;
  g += sky;
  for (let x = -10; x < 630;) { const w = R(46, 84), hh = R(40, 78), y = 120 - hh; g += `<path d="M${f1(x)} 120V${f1(y + 14)}L${f1(x + w / 2)} ${f1(y)}L${f1(x + w)} ${f1(y + 14)}V120Z" fill="#3B3C3D"/><path d="M${f1(x + w / 2)} ${f1(y)}L${f1(x + w)} ${f1(y + 14)}V120H${f1(x + w / 2)}Z" fill="#2B2C2D"/><path d="M${f1(x)} 120V${f1(y + 14)}L${f1(x + w / 2)} ${f1(y)}L${f1(x + w)} ${f1(y + 14)}V120" ${ink(1.4)}/>`; for (let k = 0; k < 4; k++) if (rnd() < .55) g += `<rect x="${f1(x + 8 + k * (w - 16) / 4)}" y="${f1(y + 26 + (k % 2) * 16)}" width="5" height="7" fill="${c.glow}" opacity=".9"/>`; x += w + R(-6, 4); }
  // quay across the middle
  g += `<rect x="0" y="118" width="620" height="44" fill="${c.stone}"/><rect x="0" y="152" width="620" height="10" fill="${c.stoneDark}"/>`;
  for (let x = 0; x < 620; x += R(22, 34)) g += `<path d="M${f1(x)} 120v32" ${ink(.6, .45)}/>`;
  g += `<path d="M0 136H620" ${ink(.5, .35)}/><path d="${wob([[0, 118], [620, 118]], 10, false, .3, .7)}M0 162H620" ${ink(1.6)}/>`;
  // a jetty down the left and a stone mole on the right, with the water between
  g += `<rect x="96" y="160" width="40" height="330" fill="#5E4A36"/>`; for (let y = 166; y < 490; y += 6) g += `<path d="M97 ${y}h38" ${ink(.4, .5)}/>`; g += `<path d="${wob([[96, 160], [136, 160], [136, 490], [96, 490]], 8, true, .3, .6)}" ${ink(1.5)}/>`;
  g += `<path d="M560 160H620V530H540Q548 340 560 160Z" fill="${c.stone}"/><path d="M560 160Q548 340 540 530" ${ink(1.8)}/>`;
  for (let y = 175; y < 520; y += R(18, 26)) g += `<path d="M${f1(560 - (y - 160) * .055)} ${f1(y)}H620" ${ink(.5, .4)}/>`;
  // stalls with striped awnings on the quay
  for (let k = 0; k < 6; k++) { const x = 30 + k * 98 + R(-8, 8), y = 124, w = 54; g += `<rect x="${f1(x)}" y="${f1(y + 12)}" width="${w}" height="16" fill="#4A3828"/>`; for (let s = 0; s < 6; s++) g += `<path d="M${f1(x - 3 + s * (w + 6) / 6)} ${f1(y)}h${f1((w + 6) / 6)}l-1 14h${f1(-(w + 6) / 6 + 2)}Z" fill="${s % 2 ? '#8A3F3A' : '#D8CDB2'}"/>`; g += `<path d="M${f1(x - 3)} ${y}h${w + 6}l-2 14h${-w - 2}Z" ${ink(1.1)}/>` + crate(x + 6, y + 18, 8) + barrel(x + w - 8, y + 24, 3.4); }
  // ripples and reflections in the water
  for (let i = 0; i < 70; i++) { const x = R(140, 540), y = R(175, 520), L = R(10, 22); g += `<path d="M${f1(x)} ${f1(y)}q${f1(L / 2)} -3 ${f1(L)} 0" fill="none" stroke="#9CA3A3" stroke-width="1" stroke-opacity=".35"/>`; }
  // lantern posts: glow, reflection
  for (const [x, y] of [[116, 168], [116, 300], [116, 430], [250, 150], [420, 150], [566, 250], [552, 410]]) g += `<circle cx="${x}" cy="${y}" r="26" fill="${c.glow}" opacity=".45" filter="url(#glow)"/><path d="M${x} ${y + 22}v-20" ${ink(1.6)}/><rect x="${x - 3.5}" y="${y - 6}" width="7" height="9" fill="${c.glow}"/><rect x="${x - 3.5}" y="${y - 6}" width="7" height="9" ${ink(1)}/><path d="M${x - 5} ${y - 6}l5 -5l5 5Z" fill="${PALETTE.ink}"/><path d="M${x - 8} ${y + 34}h16M${x - 5} ${y + 40}h10" stroke="${c.glow}" stroke-width="1.4" stroke-opacity=".5"/>`;
  // moored boats
  for (const [x, y, a] of [[190, 260, 84], [300, 380, 96], [470, 300, 80], [210, 470, 92], [460, 470, 100]]) g += `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-30 0C-30 -9 -10 -11 10 -11C24 -11 30 -5 36 0C30 5 24 11 10 11C-10 11 -30 9 -30 0Z" fill="#4E3A28"/><path d="M-24 0C-24 -6 -8 -8 8 -8C20 -8 25 -3 29 0C25 3 20 8 8 8C-8 8 -24 6 -24 0Z" fill="#6E5236"/><path d="M-14 -7v14M2 -8v16M16 -7v14" ${ink(.6, .6)}/><path d="M-30 0C-30 -9 -10 -11 10 -11C24 -11 30 -5 36 0C30 5 24 11 10 11C-10 11 -30 9 -30 0Z" ${ink(1.3)}/></g>`;
  return g;
}
function vaultsArt() { // a sunken hall under the sea: arches, a wreck, light rays, bubbles
  const c = INSET.vaults; let g = '';
  // back wall of arches
  g += `<rect x="0" y="40" width="620" height="230" fill="${c.stoneDark}" opacity=".55"/>`;
  for (let k = 0; k < 6; k++) { const x = 12 + k * 102, w = 80; g += `<path d="M${x} 270V120A${w / 2} ${w / 2} 0 0 1 ${x + w} 120V270Z" fill="#163036"/><path d="M${x} 270V120A${w / 2} ${w / 2} 0 0 1 ${x + w} 120V270" ${ink(2)}/>`; for (let v = 0; v < 9; v++) { const a = Math.PI + v / 8 * Math.PI; g += `<path d="M${f1(x + w / 2 + Math.cos(a) * w / 2)} ${f1(120 + Math.sin(a) * w / 2)}L${f1(x + w / 2 + Math.cos(a) * (w / 2 + 10))} ${f1(120 + Math.sin(a) * (w / 2 + 10))}" ${ink(1, .7)}/>`; } g += `<rect x="${x + w}" y="70" width="22" height="200" fill="${c.stone}"/><rect x="${x + w + 14}" y="70" width="8" height="200" fill="${c.stoneDark}"/><rect x="${x + w}" y="70" width="22" height="200" ${ink(1.4)}/>`; }
  // a fallen column and rubble on the floor
  g += `<path d="M0 300Q310 270 620 296V530H0Z" fill="#2C4A4E"/><path d="M0 300Q310 270 620 296" ${ink(1.6)}/>`;
  g += `<g transform="translate(110 330) rotate(-8)"><rect x="0" y="0" width="150" height="26" fill="${c.stone}"/><rect x="0" y="16" width="150" height="10" fill="${c.stoneDark}"/>${[30, 60, 90, 120].map(x => `<path d="M${x} 0v26" ${ink(.6, .6)}/>`).join('')}<rect x="0" y="0" width="150" height="26" ${ink(1.5)}/></g>`;
  for (let i = 0; i < 26; i++) { const x = R(10, 610), y = R(300, 520), r = R(4, 11); g += `<path d="${smooth(blob(x, y, r, r * .7, 7, .3), true)}" fill="${c.stoneDark}"/><path d="${smooth(blob(x, y, r, r * .7, 7, .3), true)}" ${ink(.9, .8)}/>`; }
  // the wreck: a broken hull lying on its side, ribs showing
  g += `<g transform="translate(400 400) rotate(-12)"><path d="M-150 10C-140 -40 -40 -60 80 -50C130 -45 160 -20 170 10C110 30 -60 40 -150 10Z" fill="#3A2C22"/><path d="M-130 4C-120 -30 -40 -46 70 -38" fill="none" stroke="#5E4732" stroke-width="10"/>${Array.from({ length: 11 }, (_, k) => `<path d="M${-120 + k * 25} ${f1(-30 + Math.abs(k - 5) * 3)}Q${-114 + k * 25} 0 ${-120 + k * 25} 24" stroke="#5E4732" stroke-width="4" fill="none"/><path d="M${-120 + k * 25} ${f1(-30 + Math.abs(k - 5) * 3)}Q${-114 + k * 25} 0 ${-120 + k * 25} 24" ${ink(1)}/>`).join('')}<path d="M-150 10C-140 -40 -40 -60 80 -50C130 -45 160 -20 170 10C110 30 -60 40 -150 10Z" ${ink(2)}/><path d="M20 -50L60 -150" stroke="#4A3828" stroke-width="7"/><path d="M20 -50L60 -150" ${ink(1.2)}/><path d="M60 -150l40 30" stroke="#C9BFA8" stroke-width="3" stroke-opacity=".5"/></g>`;
  // seaweed
  for (let i = 0; i < 18; i++) { const x = R(5, 615), y = R(310, 528), hh = R(30, 70); g += `<path d="M${f1(x)} ${f1(y)}q${f1(R(-10, 10))} ${f1(-hh / 2)} ${f1(R(-6, 6))} ${f1(-hh)}" stroke="#2F6B5A" stroke-width="${f1(R(2, 4))}" fill="none" stroke-linecap="round"/>`; }
  // light rays from the surface
  g += `<g opacity=".22" filter="url(#soft)">${[[60, 40], [190, 70], [330, 50], [470, 80]].map(([x, w]) => `<path d="M${x} 0h${w}L${x + w + 160} 530H${x + 120}Z" fill="${c.ray}"/>`).join('')}</g>`;
  // bubbles
  for (let i = 0; i < 60; i++) { const x = R(10, 610), y = R(20, 510), r = R(1.5, 5); g += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="none" stroke="#DFF5EE" stroke-width="1" stroke-opacity=".6"/><circle cx="${f1(x - r * .35)}" cy="${f1(y - r * .35)}" r="${f1(r * .25)}" fill="#FFFFFF" opacity=".6"/>`; }
  return g;
}

// ---------- paper grain over everything ----------
const grain = () => `<rect x="${X0}" y="${Y0}" width="${ART.w}" height="${ART.h}" filter="url(#grain)" opacity=".55"/>`;

// ---------- assemble ----------
const objects = [...hills(), ...farmItems(), ...houseItems(), ...wallItems(), ...landmarkItems()].sort((a, b) => a.y - b.y); // back to front, by the y of each base
const lmShapes = landmarkItems().map(l => `${l.k} ${(l.svg.match(/<(path|rect|circle|ellipse|polygon|line)\b/g) || []).length}`).join(', ');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ART.w} ${ART.h}" width="${ART.w}" height="${ART.h}">
${defs.replace('</defs>', houseDefs + '</defs>')}
<g transform="translate(${-ART.x} ${-ART.y})">
<g id="land">${land()}</g>
<g id="fields">${fields()}</g>
<g id="city-ground">${cityGround()}</g>
<g id="sea">${sea()}</g>
<g id="shore">${shore()}</g>
<g id="waves">${waves()}</g>
<g id="canal">${canal()}</g>
<g id="harbour">${harbour()}</g>
<g id="plaque-wash">${plaqueWash()}</g>
<g id="objects">${objects.map(o => o.svg).join('')}</g>
<g id="grain">${grain()}</g>
</g>
</svg>
`;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, svg);
const sizeCount = {}; houses.forEach(h => sizeCount[HOUSE_TYPES[h.ti].k] = (sizeCount[HOUSE_TYPES[h.ti].k] || 0) + 1);
let sameNeighbour = 0; houses.forEach(h => { const ci = Math.floor(h.x / HG), cj = Math.floor(h.y / HG); for (const o of houseGrid.get(cellKey(ci, cj)) || []) if (o !== h && o.ti === h.ti && o.v === h.v && Math.hypot(o.x - h.x, o.y - h.y) < h.r + o.r + 2) { sameNeighbour++; break; } });
console.error('types', JSON.stringify(sizeCount), 'identical touching neighbours', sameNeighbour);
// insets come last, so that they do not change the random numbers the map uses
for (const [k, art] of [['market', marketArt], ['vaults', vaultsArt]]) { const f = join(dirname(OUT), `inset-${k}.svg`); writeFileSync(f, insetSvg(k, art())); console.log(`wrote ${f}`); }
console.log(`wrote ${OUT} (${(svg.length / 1024).toFixed(0)} KB): ${houses.length} houses, ${streets.length} streets; landmark shapes: ${lmShapes}`);
