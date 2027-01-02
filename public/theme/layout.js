// Board restyle: every board coordinate in one place (rule 9 of "Board restyle" in CLAUDE.md).
// Units are world units. Boxes are [x, y, width, height] from the top left of the 2560 x 1440 world.
// Also read by scripts/generate-map, so the artwork and the board stay in step.

export const WORLD = { w: 2560, h: 1440 };
// The map artwork is larger than the world and centred on it: world (x, y) is artwork (x + 640, y + 360).
export const ART = { x: -640, y: -360, w: 3840, h: 2160, images: { 1920: '/map/map-1920.webp', 3840: '/map/map-3840.webp' } };
// Module inset artwork (scripts/generate-map.js), drawn at twice the size of BOX.market and BOX.vaults.
export const INSET_ART = { market: '/map/inset-market.webp', vaults: '/map/inset-vaults.webp' };

const LOC_W = 290, LOC_H = 124;

// Plaques, insets, card rows and tracks. Small moves from the brief are noted.
export const BOX = {
  markerTrack: [160, 130, 230, 610],
  comCards: [540, 104, 1236, 200],
  comHall: [728, 276, 860, 176], // brief: height 150; raised to 176 so its three locations fit inside; y 276 so its pointed ends overlap the cards
  plots: [1925, 40, 615, 745], // brief: 10 spaces; the game has 12 board spaces, so two columns of six; enlarged to the world's right edge so built sites stay readable at the fitted zoom
  market: [150, 800, 620, 530],
  vaults: [1790, 800, 620, 530],
  harbour: [940, 1000, 680, 200], // brief: x 970, width 620; widened so "Middle Berth" fits
  roundTrack: [850, 1230, 856, 84],
  overflow: [150, 1362, 2260, 116], // sites built beyond the walls, once all 12 spaces are taken; as tall as the board spaces so built sites stay readable
};

// Locations that stand alone on the map.
export const LOC = {
  dock: [460, 480, LOC_W, LOC_H],
  bell: [1020, 500, LOC_W, LOC_H],
  eel: [1590, 480, LOC_W, LOC_H],
  pilot: [520, 650, LOC_W, LOC_H],
  counting: [860, 690, LOC_W, LOC_H],
  lamp: [1560, 650, LOC_W, LOC_H],
  survey: [1200, 830, LOC_W, LOC_H],
  lender: [200, 864, 300, 140], // brief: 200, 870, 290 x 124; enlarged for its four effects
  crates: [420, 1015, LOC_W, LOC_H],
  quay: [200, 1160, LOC_W, LOC_H],
  bellDive: [1830, 870, LOC_W, LOC_H],
  wreck: [2070, 1015, 330, LOC_H], // brief: x 2080, width 290; widened for the longest name
  salvors: [1830, 1160, LOC_W, LOC_H],
};

// Landmarks drawn on the map beside their plaques (scripts/generate-map.js). Houses keep clear of these.
export const LANDMARK = {
  dock: [398, 320, 136, 158], // dock gatehouse, for Dockers' Gate
  counting: [816, 500, 190, 185], // domed counting house
  bell: [1330, 476, 112, 190], // bell tower; brief: y 456, moved down 20 to clear the Quest Hall plaque
  eel: [1786, 312, 138, 162], // stairway quay, for Eel Stairs
  pilot: [398, 612, 116, 180], // pilot's house
  lamp: [1560, 782, 210, 188], // lamp academy
  survey: [1004, 822, 186, 168], // surveyors' hall
};

// Plaque title band, and inner padding, for plaques that hold locations.
export const PLAQUE = { title: 40, pad: 12, gap: 10 };
// Quest Hall: a wide plaque with pointed ends; its name sits along the bottom.
export const HALL = { point: 44, padX: 56, top: 14, title: 40, gap: 10 };

// n locations side by side inside a plaque. top and bottom: space kept above and below them; padX: at each end.
const inside = ([x, y, w, h], ids, { top = PLAQUE.title, bottom = PLAQUE.pad, padX = PLAQUE.pad, gap = PLAQUE.gap } = {}) => {
  const cw = (w - 2 * padX - gap * (ids.length - 1)) / ids.length, ch = h - top - bottom;
  ids.forEach((id, i) => { LOC[id] = [Math.round(x + padX + i * (cw + gap)), y + top, Math.floor(cw), ch]; });
};
inside(BOX.comHall, ['purse', 'stair', 'notice'], { top: HALL.top, bottom: HALL.title, padX: HALL.padX, gap: HALL.gap });
// Whisper Harbour: a parchment header, then three square berth sockets joined by gold links, and a shared Play tab at the bottom.
export const HARBOUR = { header: 44, top: 50, bottom: 24, padX: 84, tab: { w: 150, h: 40 } };
inside(BOX.harbour, ['q1', 'q2', 'q3'], { top: HARBOUR.top, bottom: HARBOUR.bottom, padX: HARBOUR.padX, gap: (BOX.harbour[2] - 2 * HARBOUR.padX - 3 * (BOX.harbour[3] - HARBOUR.top - HARBOUR.bottom)) / 2 });

// Building spaces: the twelve board spaces in two columns of six, keeping the ids of shared/data.js.
const PLOT_COLS = [['t1', 't2', 'w1', 'w2', 's1', 's2'], ['t3', 't4', 'e1', 'e2', 's3', 's4']], PLOT_GAP = 10;
{
  const [x, y, w, h] = BOX.plots, cw = (w - PLOT_GAP) / 2, ch = (h - PLOT_GAP * 5) / 6;
  PLOT_COLS.forEach((col, c) => col.forEach((id, r) => { LOC[id] = [Math.round(x + c * (cw + PLOT_GAP)), Math.round(y + r * (ch + PLOT_GAP)), Math.floor(cw), Math.floor(ch)]; }));
}
// While few sites are built, the board spaces inside BOX.plots are laid out afresh so built sites get large plaques:
// one wide column, then two columns of tall plaques; the empty spaces shrink to compact outlines in rows below them.
// Once the plaques would come out smaller than the fixed grid above, the fixed grid is used (plotBoxes returns null).
export const PLOT_FIT = { gap: PLOT_GAP, wideMin: 140, wideMax: 180, tallMax: 200, emptyH: 60, emptyCols: 4 };
export function plotBoxes(built, empty) {
  const [x, y, w, h] = BOX.plots, { gap, wideMin, wideMax, tallMax, emptyH, emptyCols } = PLOT_FIT, b = built.length;
  if (!b) return null;
  const all = b + empty.length;
  const rowH = (n, cols) => { const r = Math.ceil(n / cols), room = h - Math.ceil((all - n) / emptyCols) * (emptyH + gap); return (room - gap * (r - 1)) / r; };
  const colsFor = n => rowH(n, 1) >= wideMin ? 1 : 2, cols = colsFor(b);
  let ch = cols === 1 ? wideMax : tallMax;
  for (let n = 1; n <= b; n++) if (colsFor(n) === cols) ch = Math.min(ch, rowH(n, cols)); // plaques never grow as more sites are built
  ch = Math.floor(ch); if (ch < LOC.t1[3]) return null;
  const out = {}, cw = (w - gap * (cols - 1)) / cols, rows = Math.ceil(b / cols), ew = (w - gap * (emptyCols - 1)) / emptyCols, ey = y + rows * (ch + gap);
  built.forEach((id, i) => { out[id] = [Math.round(x + (i % cols) * (cw + gap)), y + Math.floor(i / cols) * (ch + gap), Math.floor(cw), ch]; });
  empty.forEach((id, i) => { out[id] = [Math.round(x + (i % emptyCols) * (ew + gap)), ey + Math.floor(i / emptyCols) * (emptyH + gap), Math.floor(ew), emptyH]; });
  return out;
}
// Built-site plaque: socket width as a part of the height (capped); title bar height for a two-line name (part of the height, capped)
// and for a one-line name, which a name gets when its letters (charW each at the fitted zoom) fit beside the owner badge (namePad).
export const SITE = { sock: .62, sockMax: 108, title: .52, titleMax: 64, titleOne: 44, charW: 17, namePad: 48, fitMin: .6, fitStep: .1 }; // fit: how far fitSites in app.js may shrink an effect's icons
// Spaces beyond the walls (o1 to o24): rows of seven along the bottom edge, continuing below the world if ever needed.
{
  const [x, y, w, h] = BOX.overflow, n = 7, cw = (w - PLOT_GAP * (n - 1)) / n;
  for (let i = 0; i < 24; i++) LOC['o' + (i + 1)] = [Math.round(x + (i % n) * (cw + PLOT_GAP)), y + Math.floor(i / n) * (h + PLOT_GAP), Math.floor(cw), h];
}

// Marker track: ten hex stone tiles in two interlocking columns, -1 at the top, zigzagging down; the count below them.
export const MARKER_TRACK = { hexW: 116, hexH: 104, label: 34 };
export const MARKER_TILES = (() => {
  const [x, y, w] = BOX.markerTrack, { hexW, hexH } = MARKER_TRACK, dx = hexW * .75, x0 = x + (w - hexW - dx) / 2;
  return Array.from({ length: 10 }, (_, i) => [Math.round(x0 + (i % 2) * dx), Math.round(y + i * hexH / 2), hexW, hexH]);
})();
// Round track: eight chipped stone tiles in a row filling BOX.roundTrack; its label and the extra-crew badge sit just below it.
export const ROUND_TRACK = { tileW: 100, tileH: 84, gap: 8 };

// Quest cards on offer: a row of four inside BOX.comCards. The hall plaque covers their lower edge.
export const COM_GAP = 10;


// Camera limits: zoom out stops at the fitted view; zoom in stops at this scale.
// "View sites" tab hanging under the Surveyors' Office plaque, right-aligned.
export const SEND_GAP = 14; // the Send crew button sits this far under the chosen location
export const ZOOM = { max: 2.2, step: 1.35 };

// The tutorial's card: kept this far from what it points at and from the window edge, pad: space inside the ring, top: where it waits with nothing
// to point at (screen pixels). rivalMs: pause before each step of the rival.
// Below window width `narrow` the side panel gives way to the board; a board shown smaller than minZoom is zoomed in, up to `zoom`, on what the step is about.
export const COACH = { gap: 14, pad: 6, top: 80, rivalMs: 1100, narrow: 820, minZoom: 0.35, zoom: 0.6 };
