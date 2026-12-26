// Board restyle: shared SVG icons and the raised plate. Colours come from public/theme/tokens.css.
// All icons use a 24-unit view box and are drawn to stay readable at 20px. Light comes from the top left.

const f = v => `style="fill:var(${v})"`;

// Isometric cube: top face lit, left face base colour, right face in shade, one ink outline.
const cube = (c, extra = '') => `
  <path d="M12 2.2L21 7.2L12 12.2L3 7.2Z" ${f(`--res-${c}-top`)}/>
  <path d="M3 7.2L12 12.2V22L3 17Z" ${f(`--res-${c}`)}/>
  <path d="M12 12.2L21 7.2V17L12 22Z" ${f(`--res-${c}-right`)}/>
  <path class="ink-fine" d="M3 7.2L12 12.2L21 7.2M12 12.2V22" style="stroke-opacity:.55"/>
  <path class="ink" fill="none" d="M12 2.2L21 7.2V17L12 22L3 17V7.2Z"/>${extra}`;

// Question mark drawn as a path so it does not depend on a font. Sits on the left and right faces.
const question = `
  <path d="M8.9 11.6a3.2 3.2 0 1 1 4.6 2.9c-1 .5-1.5 1.1-1.5 2.2" fill="none" stroke="var(--c-ink)" stroke-width="2.3" stroke-linecap="round"/>
  <circle cx="12" cy="19.6" r="1.35" style="fill:var(--c-ink)"/>`;

export const ICONS = {
  orange: { label: 'dockhand (orange cube)', body: cube('orange') },
  black: { label: 'smuggler (black cube)', body: cube('black') },
  purple: { label: 'scholar (purple cube)', body: cube('purple') },
  white: { label: 'navigator (white cube)', body: cube('white') },
  any: { label: 'adventurer of your choice', body: cube('white', question) },
  coin: { label: 'gold', body: `
    <circle cx="12" cy="12" r="9.6" ${f('--res-coin-dark')}/>
    <circle cx="11.3" cy="11.3" r="8.6" ${f('--res-coin')}/>
    <path d="M5.2 13.4A6.8 6.8 0 0 1 13.4 4.6" fill="none" stroke="var(--res-coin-light)" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="12" cy="12" r="5.2" fill="none" stroke="var(--res-coin-dark)" stroke-width="1.3"/>
    <circle class="ink" cx="12" cy="12" r="9.8" fill="none"/>` },
  gem: { label: 'renown', body: `
    <path d="M6 3.5H18L22.5 9.5H1.5Z" ${f('--res-gem-light')}/>
    <path d="M1.5 9.5H12V21.5Z" ${f('--res-gem')}/>
    <path d="M12 9.5H22.5L12 21.5Z" ${f('--res-gem-dark')}/>
    <path class="ink-fine" d="M1.5 9.5H22.5M8.5 3.5L7 9.5L12 21.5L17 9.5L15.5 3.5" style="stroke-opacity:.6"/>
    <path d="M7.4 5.2H10.6" stroke="#fff" stroke-width="1.2" stroke-linecap="round" stroke-opacity=".85"/>
    <path class="ink" fill="none" d="M6 3.5H18L22.5 9.5L12 21.5L1.5 9.5Z"/>` },
  marker: { label: 'marker', body: `
    <path d="M12 2.2C6.8 2.2 3.4 5.8 3.4 10.4c0 2.8 1.3 4.6 3.1 5.7V20.2c0 .9.7 1.6 1.6 1.6h7.8c.9 0 1.6-.7 1.6-1.6V16.1c1.8-1.1 3.1-2.9 3.1-5.7C20.6 5.8 17.2 2.2 12 2.2Z" ${f('--res-marker')}/>
    <path d="M12 2.2C17.2 2.2 20.6 5.8 20.6 10.4c0 2.8-1.3 4.6-3.1 5.7V20.2c0 .9-.7 1.6-1.6 1.6H12Z" ${f('--res-marker-dark')}/>
    <path d="M5.6 9.6C5.9 6.7 8 4.6 11 4.3" fill="none" stroke="var(--res-marker-light)" stroke-width="1.5" stroke-linecap="round"/>
    <ellipse cx="8.6" cy="11.4" rx="2.1" ry="2.4" style="fill:var(--c-ink)"/>
    <ellipse cx="15.4" cy="11.4" rx="2.1" ry="2.4" style="fill:var(--c-ink)"/>
    <path d="M12 14.2L10.9 16.4H13.1Z" style="fill:var(--c-ink)"/>
    <path class="ink-fine" d="M10 18.6V21.6M14 18.6V21.6"/>
    <path class="ink" fill="none" d="M12 2.2C6.8 2.2 3.4 5.8 3.4 10.4c0 2.8 1.3 4.6 3.1 5.7V20.2c0 .9.7 1.6 1.6 1.6h7.8c.9 0 1.6-.7 1.6-1.6V16.1c1.8-1.1 3.1-2.9 3.1-5.7C20.6 5.8 17.2 2.2 12 2.2Z"/>` },
  commission: { label: 'quest', body: `
    <path d="M6.5 1.8H19.5L20.8 3.1V20.9L19.5 22.2H6.5L5.2 20.9V3.1Z" ${f('--c-parchment')}/>
    <path d="M14.2 1.8H19.5L20.8 3.1V20.9L19.5 22.2H14.2Z" ${f('--c-parchment-dim')} opacity=".7"/>
    <path class="ink-fine" d="M8 6H18M8 9H18M8 12H15" style="stroke-opacity:.7"/>
    <circle cx="13" cy="17.4" r="3.3" ${f('--c-crimson')}/>
    <path d="M11.4 16.3a1.9 1.9 0 0 1 1.7-1.2" fill="none" stroke="#E36A74" stroke-width="1" stroke-linecap="round"/>
    <circle class="ink-fine" cx="13" cy="17.4" r="3.3"/>
    <path class="ink" fill="none" d="M6.5 1.8H19.5L20.8 3.1V20.9L19.5 22.2H6.5L5.2 20.9V3.1Z"/>` },
  scheme: { label: 'intrigue card', body: `
    <path d="M6.5 1.8H19.5L20.8 3.1V20.9L19.5 22.2H6.5L5.2 20.9V3.1Z" ${f('--c-slate')}/>
    <path d="M6.3 3.4V20.6M6.6 2.9H18.8" stroke="var(--c-slate-light)" stroke-width="1"/>
    <path d="M7.6 4H18.4V20H7.6Z" fill="none" stroke="var(--c-gold)" stroke-width="1"/>
    <path d="M7.4 12C9.2 8.6 16.8 8.6 18.6 12C16.8 15.4 9.2 15.4 7.4 12Z" ${f('--c-gold')}/>
    <circle cx="13" cy="12" r="2" style="fill:var(--c-ink)"/>
    <path d="M9.6 11C10.6 10.1 11.6 9.8 12.6 9.8" fill="none" stroke="var(--c-gold-light)" stroke-width=".9" stroke-linecap="round"/>
    <path class="ink" fill="none" d="M6.5 1.8H19.5L20.8 3.1V20.9L19.5 22.2H6.5L5.2 20.9V3.1Z"/>` },
  // Crew pawn: round head, standing body, flared base. Takes the house colour from --c (default slate).
  // Refresh: two curved arrows chasing each other.
  refresh: { label: 'replace all on offer', body: `
    <path d="M19.2 9.2A7.6 7.6 0 0 0 5.4 7.6" fill="none" stroke="var(--c-ink)" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M4.8 14.8A7.6 7.6 0 0 0 18.6 16.4" fill="none" stroke="var(--c-ink)" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M3 3.6L4.6 9.6L10.2 7.4Z" style="fill:var(--c-ink)"/><path d="M21 20.4L19.4 14.4L13.8 16.6Z" style="fill:var(--c-ink)"/>` },
  pawn: { label: 'crew', body: `
    <path d="M9.6 10.4H14.4C14.6 13 15.4 16 17.2 18.2H19.4C20.2 18.2 20.8 18.8 20.8 19.6V21.8H3.2V19.6C3.2 18.8 3.8 18.2 4.6 18.2H6.8C8.6 16 9.4 13 9.6 10.4Z" style="fill:var(--c,var(--c-slate-light))"/>
    <circle cx="12" cy="6" r="4" style="fill:var(--c,var(--c-slate-light))"/>
    <path d="M12 10.4H14.4C14.6 13 15.4 16 17.2 18.2H19.4C20.2 18.2 20.8 18.8 20.8 19.6V21.8H12ZM12 2A4 4 0 0 1 12 10Z" fill="#000" fill-opacity=".28"/>
    <path d="M9.6 5.2A2.6 2.6 0 0 1 11.6 3.3M8.9 12.8C8.6 14.9 7.8 16.8 6.6 18.2M4.6 19.4H8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/>
    <circle class="ink" cx="12" cy="6" r="4" fill="none"/>
    <path class="ink" fill="none" d="M9.6 10.4H14.4C14.6 13 15.4 16 17.2 18.2H19.4C20.2 18.2 20.8 18.8 20.8 19.6V21.8H3.2V19.6C3.2 18.8 3.8 18.2 4.6 18.2H6.8C8.6 16 9.4 13 9.6 10.4Z"/>` },
};

// <svg> for one icon. size in px; colour sets --c for the pawn (a house colour).
export function icon(name, { size, title, color, cls = '' } = {}) {
  const i = ICONS[name], label = title ?? i.label, s = size ? ` style="width:${size}px;height:${size}px${color ? `;--c:${color}` : ''}"` : color ? ` style="--c:${color}"` : '';
  return `<svg class="ico ico-${name} ${cls}" viewBox="0 0 24 24" role="img" aria-label="${label}"${s}><title>${label}</title>${i.body}</svg>`;
}

// Raised plate: ink outline, light bevel on the top and left edges, lower-edge shading, drop shadow (via CSS).
// corner: 'chamfer' cuts the corners straight, 'notch' cuts them concave. The outline follows the cut.
// kind: parchment | slate | gold | stone. Put it as the first child of a positioned element of size w x h.
export function plate(w, h, { kind = 'parchment', corner = 'chamfer', cut = 10, lower = .16 } = {}) {
  // cut: one size for every corner, or [top left, top right, bottom right, bottom left] for a chamfer
  const o = 1, R = w - o, B = h - o, lim = v => Math.max(0, Math.min(v, w / 2 - o, h / 2 - o)), [ca, cb, cc, cd] = (Array.isArray(cut) ? cut : [cut, cut, cut, cut]).map(lim), c = cc;
  const P = cut, mid = h / 2; // corner 'point': ends drawn as arrow points, cut long
  const edge = corner === 'point' ? `M${o + P} ${o}H${R - P}L${R} ${mid}L${R - P} ${B}H${o + P}L${o} ${mid}Z` : corner === 'notch'
    ? `M${o + c} ${o}H${R - c}A${c} ${c} 0 0 0 ${R} ${o + c}V${B - c}A${c} ${c} 0 0 0 ${R - c} ${B}H${o + c}A${c} ${c} 0 0 0 ${o} ${B - c}V${o + c}A${c} ${c} 0 0 0 ${o + c} ${o}Z`
    : `M${o + ca} ${o}H${R - cb}L${R} ${o + cb}V${B - cc}L${R - cc} ${B}H${o + cd}L${o} ${B - cd}V${o + ca}Z`;
  const y0 = corner === 'point' ? B - Math.max(3, h * lower) : Math.min(B - c, B - Math.max(3, h * lower)), d = 1.5; // lower band starts above the bottom cut
  const band = corner === 'point' ? `M${o} ${y0}H${R}V${B}H${o}Z` : corner === 'notch'
    ? `M${o} ${y0}H${R}V${B - c}A${c} ${c} 0 0 0 ${R - c} ${B}H${o + c}A${c} ${c} 0 0 0 ${o} ${B - c}Z`
    : `M${o} ${y0}H${R}V${B - cc}L${R - cc} ${B}H${o + cd}L${o} ${B - cd}Z`;
  const bevel = corner === 'point' ? `M${o + d * 2} ${mid}L${o + P + d * .6} ${o + d}H${R - P}` : corner === 'notch'
    ? `M${o + d} ${B - c - d}V${o + c + d}A${c + d} ${c + d} 0 0 0 ${o + c + d} ${o + d}H${R - c - d}`
    : `M${o + d} ${B - cd}V${o + ca + d * .4}L${o + ca + d * .4} ${o + d}H${R - cb}`;
  const id = 'pl' + Math.random().toString(36).slice(2, 8);
  return `<svg class="plate ${kind}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><defs><clipPath id="${id}"><path d="${edge}"/></clipPath></defs>
    <path class="face" d="${edge}"/><path class="lower" d="${band}" clip-path="url(#${id})"/><path class="bevel" d="${bevel}"/><path class="edge" d="${edge}"/></svg>`;
}

// Hex stone tile (flat top) for the marker track: lit top-left edges, shaded lower band, ink outline, two small chips.
export function hexTile(w, h, kind = 'stone') {
  const o = 1.2, P = [[w * .25, o], [w * .75, o], [w - o, h / 2], [w * .75, h - o], [w * .25, h - o], [o, h / 2]], d = 'M' + P.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
  const id = 'hx' + Math.random().toString(36).slice(2, 8), band = h * .8;
  return `<svg class="plate hex ${kind}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs>
    <path class="face" d="${d}"/><path class="lower" d="M0 ${band}H${w}V${h}H0Z" clip-path="url(#${id})"/>
    <path class="bevel" d="M${(o + 2.5).toFixed(1)} ${h / 2}L${(w * .25 + 1.5).toFixed(1)} ${o + 2}H${(w * .75 - 1).toFixed(1)}"/>
    <path d="M${w * .62} ${o}l3 4l4 -4ZM${w - o} ${h / 2}l-5 3l2 3Z" style="fill:var(--c-stone-dark)"/><path class="edge" d="${d}"/></svg>`;
}
