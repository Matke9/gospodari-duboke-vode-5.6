// Temporary page for the board restyle: renders every token and icon. Remove once the restyle is done.
import { ICONS, icon, plate } from '/theme/icons.js';

const css = getComputedStyle(document.documentElement);
const COLOURS = ['ink', 'parchment', 'parchment-dim', 'slate', 'slate-light', 'gold', 'gold-light', 'stone', 'stone-dark', 'hud-black', 'crimson', 'map-tan', 'map-sea', 'vault-teal', 'market-ash'];
const RES = ['orange', 'black', 'purple', 'white', 'coin', 'gem', 'marker'];
const chip = v => `<div><i style="background:var(${v})"></i><b>${v.replace('--c-', '').replace('--res-', '')}</b><span>${css.getPropertyValue(v).trim()}</span></div>`;
const box = (w, h, opt, inner, cls = '') => `<div class="pl ${cls}" style="width:${w}px;height:${h}px">${plate(w, h, opt)}${inner}</div>`;
const HOUSE = ['#c8371b', '#1c66b8', '#2c7d3d', '#e8b11a', '#7c3a93', '#20292e'];
const strip = cls => `<div class="ib ${cls} ${cls === 'p' ? '' : 'on-dark'}"><span></span><span>20px</span><span>32px</span><span>64px</span>${Object.keys(ICONS).map(k => `<span>${ICONS[k].label}</span>${[20, 32, 64].map(s => icon(k, { size: s })).join('')}`).join('')}</div>`;

document.getElementById('sp').innerHTML = `
<h1>Floodmark: style preview</h1>
<p class="note">Temporary page for the board restyle. Tokens: public/theme/tokens.css. Icons and plates: public/theme/icons.js. The game screen does not use these yet.</p>
<section><h2>Colours</h2><div class="sw">${COLOURS.map(c => chip('--c-' + c)).join('')}</div></section>
<section><h2>Resource colours (kept)</h2><div class="sw">${RES.flatMap(r => [chip('--res-' + r)]).join('')}</div></section>
<section><h2>Fonts</h2><div class="type">
  <div class="d" style="font-size:var(--fs-region)">Brackwater Market</div><div class="t5" style="font-size:var(--fs-text)">Alegreya Sans medium 18: take 2 dockhands and 1 marker.</div>
  <div class="d" style="font-size:var(--fs-plaque-title)">Commission Hall, Dockers' Gate</div><div class="t7" style="font-size:var(--fs-text)">Alegreya Sans bold 18: Send crew, 12 renown</div>
  <div class="d" style="font-size:var(--fs-hud)">Round 3 of 8, House Heron</div><div class="t5" style="font-size:var(--fs-small)">Alegreya Sans medium 14: Ada placed a crew on the Counting House.</div>
</div></section>
<section><h2>Depth and corners</h2><p class="note">Every raised object: 2px ink outline, 1px light bevel on top and left, soft shadow down and right. Corners are SVG paths, so the outline and shadow follow the cut.</p><div class="plates">
  ${box(290, 124, { kind: 'parchment' }, `<span class="ttl">Dockers' Gate</span><span>Take 2 ${icon('orange')}</span>`)}
  ${box(290, 124, { kind: 'parchment', corner: 'notch', cut: 14 }, `<span class="ttl">Pilot House</span><span>Take 1 ${icon('purple')}</span>`)}
  ${box(200, 90, { kind: 'slate', cut: 8 }, `<span class="ttl on-dark" style="font-size:20px">Crew socket</span><span>${icon('pawn', { size: 28, color: HOUSE[0] })}${icon('pawn', { size: 28, color: HOUSE[1] })}</span>`, 'dark')}
  ${box(160, 60, { kind: 'gold', cut: 6 }, `<b class="t7">Send crew</b>`)}
  ${box(70, 70, { kind: 'stone', cut: 5 }, `<b class="d" style="font-size:28px;color:var(--c-stone-dark)">3</b>`)}
</div></section>
<section><h2>Icons</h2><div class="icons">${strip('p')}${strip('s')}${strip('h')}</div></section>
<section><h2>Icons in text, 20px</h2><div class="inline">Pay 2 ${icon('orange')} 1 ${icon('black')} and 1 ${icon('any')} to gain 5 ${icon('gem')} and 3 ${icon('coin')}. Take 1 ${icon('marker')}, draw 1 ${icon('scheme')}, take 1 ${icon('commission')}. Crews: ${HOUSE.map(c => icon('pawn', { color: c })).join(' ')}</div></section>`;
