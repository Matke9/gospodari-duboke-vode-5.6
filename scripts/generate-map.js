#!/usr/bin/env node
// Generates the Floodmark city map as an original SVG: art/map.svg.
// Run: node scripts/generate-map.js, then node scripts/build-map.js to export the WebP images the game shows.
// Every run gives the same map: all randomness comes from SEED.
// Coordinates are world coordinates (public/theme/layout.js). The artwork is 3840 x 2160 and the
// 2560 x 1440 world sits in its centre, so the whole drawing is wrapped in translate(640 360).
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORLD, ART, BOX, LOC } from '../public/theme/layout.js';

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
function wob(pts, seg = 9, closed = false) {
  const out = [], P = closed ? [...pts, pts[0]] : pts;
  for (let i = 0; i < P.length - 1; i++) {
    const [a, b] = [P[i], P[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / seg)), nx = -(b[1] - a[1]) / (L || 1), ny = (b[0] - a[0]) / (L || 1);
    for (let k = 0; k < n; k++) { const t = k / n, o = R(.5, 1.5) * (rnd() < .5 ? -1 : 1); out.push([a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + ny * o]); }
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
function hills() {
  const items = [];
  let n = 0, tries = 0;
  while (n < DENSITY.hills && tries++ < 20000) {
    const x = R(X0 - 40, X1 + 40), y = R(Y0 + 40, Y1); if (!inHillBand(x, y)) continue;
    const w = R(150, 330), hg = w * R(.3, .45); items.push({ y, svg: hill(x, y, w, hg) }); n++;
  }
  n = 0; tries = 0;
  while (n < DENSITY.treeClumps && tries++ < 20000) {
    const x = R(X0, X1), y = R(Y0 + 20, Y1); if (!inHillBand(x, y)) continue;
    const k = I(5, 13); for (let i = 0; i < k; i++) { const tx = x + R(-46, 46), ty = y + R(-24, 24); if (inHillBand(tx, ty)) items.push({ y: ty, svg: tree(tx, ty, R(8, 13)) }); }
    n++;
  }
  // back to front, by the y of each object's base
  return items.sort((a, b) => a.y - b.y).map(i => i.svg).join('');
}

// ---------- paper grain over everything ----------
const grain = () => `<rect x="${X0}" y="${Y0}" width="${ART.w}" height="${ART.h}" filter="url(#grain)" opacity=".55"/>`;

// ---------- assemble ----------
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ART.w} ${ART.h}" width="${ART.w}" height="${ART.h}">
${defs}
<g transform="translate(${-ART.x} ${-ART.y})">
<g id="land">${land()}</g>
<g id="hills">${hills()}</g>
<g id="sea">${sea()}</g>
<g id="shore">${shore()}</g>
<g id="waves">${waves()}</g>
<g id="canal">${canal()}</g>
<g id="grain">${grain()}</g>
</g>
</svg>
`;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, svg);
console.log(`wrote ${OUT} (${(svg.length / 1024).toFixed(0)} KB)`);
