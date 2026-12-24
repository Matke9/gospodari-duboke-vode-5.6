import { GOODS, HOUSES, TIMERS, TRADES, MODULES, SPOTS, PLOTS, ROWS, COMMISSIONS, SITES, SCHEMES, PATRONS, PATRON_PER_COM, PATRON_PER_SITE, NICKNAMES, TRACK, EMPTY_TRACK, expansion, markRate, describe, describePerk, describePatron, describeToll, list, MAX_SITES } from '/shared/data.js';
import { WORLD, ART, INSET_ART, BOX, LOC, HALL, HARBOUR, MARKER_TRACK, MARKER_TILES, ROUND_TRACK, VIEW_TAB, COM_GAP, ZOOM } from '/theme/layout.js';
import { plate, hexTile, icon as ticon } from '/theme/icons.js';
import { spotInfo, whyNot, buildCost, siteRenown, scorePlayer, actor, canComplete, inHarbour, markTotal, trackLeft, CREW, EXTRA_CREW_ROUND, BOTH_OUT, supplyLeft, supplyCap } from '/shared/engine.js';

const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get(k) { try { return JSON.parse(localStorage.getItem('floodmark.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('floodmark.' + k, JSON.stringify(v)); } catch { /* storage may be blocked */ } } };
let unread = 0, seenLog = 0, flashT = {}; // log lines since the log drawer was last open; timer for the line shown under the ribbon
let oppView = null; // which rival the right-hand column shows; null: the rival playing now, else the next one
let ws, room = null, G = null, tab = 'coms', sel = null, mix = {}, give = {}, site = null, seedGood = null, askKey = '', opened = false, resultsShown = false, drawerOpen = false && true;

// ---------- icons: adventurers are cubes drawn as a hexagon with three edges meeting in the middle ----------
const cube = (fill, edge) => `<path d="M10 1.500l7.400 4.250v8.500L10 18.500l-7.400-4.250v-8.500z" fill="${fill}" stroke="#14262e" stroke-linejoin="round"/><path d="M10 10L2.600 5.750M10 10l7.400-4.250M10 10v8.500" stroke="${edge}" stroke-linecap="round"/>`;
const SHAPES = {
  dockhand: cube('#e0701a', '#14262e'),
  smuggler: cube('#14262e', '#fff'),
  navigator: cube('#7c3a93', '#14262e'),
  scholar: cube('#fff', '#14262e'),
  gold: '<path d="M4.500 2.500h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM10 7.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 1 0 0-5.400z" fill="#f1c84b" fill-rule="evenodd" stroke="#14262e"/>',
  renown: '<path d="M1 10l4.500-6h9l4.500 6-4.500 6h-9z" fill="#b5124f" stroke="#14262e"/><path d="M5.500 4l2.500 6h4l2.500-6M8 10l-2.500 6M12 10l2.500 6M1 10h7M12 10h7" fill="none" stroke="#f3a6c0" stroke-width=".8"/>',
  com: '<rect x="4" y="1.500" width="12" height="17" rx="1.500" fill="#c8211b" stroke="#1f8a3a" stroke-width="1.800"/><text x="10" y="14" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" font-weight="700" fill="#fff">Q</text>',
  scheme: '<rect x="4" y="1.500" width="12" height="17" rx="1.500" fill="#c8211b" stroke="#e8b11a" stroke-width="1.800"/><path d="M6.500 5h7v2.200h-2V12.800h2V15h-7v-2.200h2V7.200h-2z" fill="#fff"/>',
  any: '<rect x="3" y="3" width="14" height="14" fill="#fff" stroke="#14262e" stroke-dasharray="3 2"/><path d="M10 6v8M6 10h8" stroke="#14262e"/>',
  marker: '<path d="M5.500 16.500C2.500 14.500 1.500 11 2.500 7.500 3.500 3.500 7 1.500 10.500 1.500 14.500 1.500 17 4.500 17 8l1.500 3-1.500.500v1.500l-1 .500V16h-4.500l-.500-1.500-1 .500-.500 1.500z" fill="#2f6fd0" stroke="#14262e" stroke-linejoin="round"/><circle cx="12.800" cy="8" r="1.900" fill="#14262e"/><path d="M15.700 10.200l.900 1.100h-1.300z" fill="#14262e"/><path d="M11.500 14v2M13.500 14v2M11 14h5" stroke="#14262e" stroke-width=".8"/>',
};
const LABEL = { any: 'adventurers of your choice', dockhand: 'dockhands', smuggler: 'smugglers', navigator: 'navigators', scholar: 'scholars', gold: 'gold', renown: 'renown', marker: 'markers', com: 'commissions', scheme: 'schemes' };
const NAME = k => k[0].toUpperCase() + k.slice(1) + 's';
const icon = (k, n = '') => `<span class="i">${n}<svg viewBox="0 0 20 20" role="img" aria-label="${LABEL[k] || k}"><title>${LABEL[k] || k}</title>${SHAPES[k]}</svg></span>`;
const rich = t => esc(t).replace(/\{(?:(\d+) )?(\w+)\}/g, (m, n, k) => SHAPES[k] ? icon(k, n) : m);
const COLORS = ['#c8371b', '#1c66b8', '#2c7d3d', '#e8b11a', '#7c3a93', '#20292e', '#e0701a', '#d65a9a'];
const PIECES = ['<circle cx="12" cy="12" r="10"/>', '<rect x="2.500" y="2.500" width="19" height="19"/>', '<path d="M12 1l11 21H1z"/>', '<path d="M12 1l11 11-11 11L1 12z"/>', '<path d="M7 2h10l6 10-6 10H7L1 12z"/>', '<path d="M8 1h8v7h7v8h-7v7H8v-7H1V8h7z"/>', '<path d="M12 1l3.200 7.300 7.800.8-5.900 5.300 1.700 7.800-6.800-4-6.800 4 1.700-7.800L1 9.100l7.800-.8z"/>', '<path d="M12 22C4 16 1 12 1 7.500 1 4 3.500 2 6.500 2 9 2 11 3.500 12 5.500 13 3.500 15 2 17.500 2 20.500 2 23 4 23 7.500 23 12 20 16 12 22z"/>'];
// Pranks only change what is drawn, never what is legal.
const pranked = (i, type) => !!G?.pranks?.some(x => x.on === i && x.type === type);
const nm = i => (pranked(i, 'name') ? NICKNAMES[i] + ' ' : '') + esc(G.players[i].name);
const GOOSE = '<path d="M3 13c2-1 4-1 6-1V6c0-4 6-5 7-1l5 2-5 1v4c4 3 2 9-4 9H9c-4 0-6-4-6-8z"/><circle cx="13.500" cy="5" r=".9" fill="#fff" stroke="none"/>';
const eel = id => ['Eel', 'More Eels', 'Eel Annexe', 'Regrettable Eel', 'Eel (Large)', 'House of Eels', 'Probably an Eel', 'Eel Street', 'Saint Eel'][[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 9];
const spotName = (id, s) => pranked(G.me, 'eels') ? eel(id) : esc(s.name);
const COLOR_NAMES = ['Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Black', 'Orange', 'Pink'];
const mark = (c, label, cls = '', shape = PIECES[c]) => `<svg class="pc ${cls}" viewBox="0 0 24 24" role="img" aria-label="${esc(label)}" fill="${COLORS[c]}" stroke="#fff" stroke-width="1.500">${shape}</svg>`;
const piece = i => mark(room.seats[i].color, room.seats[i].name, ['spin', 'tiny'].filter(t => pranked(i, t)).join(' '), pranked(i, 'goose') ? GOOSE : undefined);

// ---------- connection ----------
let retry = 0, toastTimer, ends = null;
function tick() { // the server decides; this only shows it
  const e = $('.clock'); if (!e) return; e.hidden = ends === null; if (ends === null) return;
  const s = Math.max(0, Math.ceil((ends - Date.now()) / 1000)); e.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; e.classList.toggle('low', s <= 10);
}
setInterval(tick, 250);
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 3500); }
function send(o) { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); else toast('Reconnecting. Try again in a moment'); }
const move = m => send({ t: 'move', move: m });
function connect() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws.onopen = () => { retry = 0; const code = new URLSearchParams(location.search).get('room')?.toUpperCase(), token = code && store.get('seat.' + code); if (token) send({ t: 'resume', code, token }); else if (!room) door(); };
  ws.onclose = () => { if (room) toast('Connection lost. Reconnecting'); setTimeout(connect, Math.min(8000, 600 * 2 ** retry++)); };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'error') toast(m.msg);
    if (m.t === 'joined') { store.set('seat.' + m.code, m.token); history.replaceState(null, '', '?room=' + m.code); }
    if (m.t === 'gone') { store.set('seat.' + m.code, null); room = G = null; door(); toast('That seat is no longer available'); }
    if (m.t === 'room') { const fresh = !G && m.game, was = G?.log.filter(l => l.chat).length ?? null; room = m; G = m.game; ends = m.left === null ? null : Date.now() + m.left; if (!G) { if (resultsShown) { resultsShown = false; dlg.close(); } askKey = ''; } if (fresh) { opened = false; resultsShown = false; } render(); const said = G?.log.filter(l => l.chat) || [], c = said.at(-1); if (was !== null && said.length > was && c.p !== G.me && ![...document.querySelectorAll('.feed')].some(x => x.offsetParent)) toast(`${G.players[c.p].name}: ${c.chat}`); }
  };
}

// ---------- entry and lobby ----------
const contour = (y, a, s) => { let d = `M-20 ${y}`; for (let x = 0; x <= 2020; x += 40) d += ` L${x} ${(y + Math.sin(x / 210 + s) * a + Math.sin(x / 83 + s * 2) * a * .35).toFixed(1)}`; return d; };
const coverArt = () => `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${Array.from({ length: 17 }, (_, i) => `<path d="${contour(90 + i * 56, 34 - i, i * .33)} V1100 H-20Z" fill="${['#f0e4bd', '#e6d6a5', '#d8dcc0', '#a9d3df', '#7fb6c8', '#4d8ba1', '#2f6679', '#214d5e', '#16323f'][Math.min(8, Math.floor(i / 1.6))]}" stroke="#14262e" stroke-opacity=".35"/>`).join('')}</svg>`;
const optRow = (k, title, text, on, dis) => `<label class="opt"><input type="checkbox" name="${k}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}><div><b>${title}</b><span>${text}</span></div></label>`;
// The sixth seat and the long game come with the expansion: they need at least one module.
const optRows = (o, dis) => { const x = !expansion(o); return Object.entries(MODULES).map(([k, m]) => optRow(k, m.name, m.text, o[k], dis)).join('') + optRow('sixth', 'Sixth seat (expansion)', 'Raises the limit from five players to six. Needs a module.', o.sixth && !x, dis || x) + optRow('long', 'Long game (expansion)', `Below six players, everyone gets one more crew for the whole game. Six players always play it, with two crews. Still eight rounds. Needs a module; both modules together always use it.`, (o.long || (o.vaults && o.market)) && !x, dis || x || (o.vaults && o.market)); };
const readOpts = f => { const o = Object.fromEntries(['vaults', 'market', 'sixth', 'long', 'serious', 'pranks'].map(k => [k, f.elements[k].checked])); o.timer = +f.elements.timer.value; if (o.vaults && o.market) o.long = true; if (!expansion(o)) o.sixth = o.long = false; if (o.serious) o.pranks = false; return o; };
const frame = html => { app.innerHTML = `<div class="door"><div class="cover">${coverArt()}<div><h1>Floodmark</h1><p>The city sinks a little every year. Your house intends to own what is left.</p></div></div><div class="desk">${html}</div></div>`; };
function door() {
  document.title = 'Floodmark'; const code = new URLSearchParams(location.search).get('room') || '', name = esc(store.get('name') || '');
  frame(`<form id="enter"><h2>Take a seat</h2><label class="f" style="margin:14px 0">Your name<input type="text" name="name" maxlength="18" required value="${name}" autocomplete="nickname"></label>
  <label class="f">Room code<input type="text" name="code" maxlength="4" value="${esc(code)}" autocapitalize="characters" autocomplete="off"></label>
  <div class="row" style="margin-top:12px"><button class="btn go" value="join">Join room</button></div>
  <p class="muted" style="margin:22px 0 8px">No code yet? Create a room, then pick the options with everyone in the lobby.</p><button class="btn" value="create">Create a new room</button></form><p><button class="btn" data-a="rules">How to play</button></p>`);
}
const clockText = s => s < 60 ? `${s} seconds` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} minute${s > 60 ? 's' : ''}`;
function lobby() {
  document.title = 'Floodmark: room ' + room.code; const host = room.me === room.host, n = room.seats.length, max = room.opts.sixth ? 6 : 5, mine = room.seats[room.me].color;
  const act = document.activeElement, keep = act?.name && act.closest('#opts') ? `#opts [name=${act.name}]` : act?.dataset?.a === 'color' ? `[data-a=color][data-i="${act.dataset.i}"]` : null, y = $('.lobby')?.scrollTop || 0;
  app.innerHTML = `<div class="lobby"><header class="lhead"><h1>Floodmark</h1><div><span>Room code</span><b class="code">${room.code}</b></div><button class="btn" data-a="invite">Copy invite link</button><button class="btn" data-a="rules">How to play</button></header>
  <div class="lgrid"><section><h2>Players <span class="muted">${n} of ${max}</span></h2>${room.seats.map((s, i) => `<div class="seat">${piece(i)}<b>${esc(s.name)}${i === room.me ? ' (you)' : ''}</b><span class="muted">House ${HOUSES[s.color]}${i === room.host ? ', host' : ''}${s.online ? '' : ', offline'}</span>${host && i !== room.me ? `<button class="btn" data-a="remove" data-i="${i}" aria-label="Remove ${esc(s.name)}">Remove</button>` : ''}</div>`).join('')}${n < max ? '<div class="seat muted">Waiting for more players</div>' : ''}
  <h2 style="margin-top:26px">Your piece</h2><div class="swatches">${HOUSES.map((h, c) => { const by = room.seats.findIndex(s => s.color === c); return `<button class="sw ${c === mine ? 'on' : ''}" data-a="color" data-i="${c}" aria-pressed="${c === mine}" ${by >= 0 && c !== mine ? 'disabled' : ''}>${mark(c, COLOR_NAMES[c])}<b>${h}</b><small>${c === mine ? 'Yours' : by >= 0 ? esc(room.seats[by].name) : COLOR_NAMES[c]}</small></button>`; }).join('')}</div></section>
  <section><form id="opts"><h2>Options</h2>${host ? '' : '<p class="muted">Only the host can change these.</p>'}${optRows(room.opts, !host)}${optRow('serious', 'Serious mode', 'Leaves out the four schemes that run on luck or chaos.', room.opts.serious, !host)}${optRow('pranks', 'Pranks', 'Adds ten schemes that mess with what rivals see, such as geese, fog and spinning pieces. Not with serious mode.', room.opts.pranks, !host || room.opts.serious)}
  <label class="opt"><div style="flex:1"><b>Turn timer</b><span>When time runs out, the turn is finished automatically.</span></div><select name="timer" ${host ? '' : 'disabled'}>${TIMERS.map(s => `<option value="${s}" ${s === room.opts.timer ? 'selected' : ''}>${s ? clockText(s) : 'Off'}</option>`).join('')}</select></label></form></section></div>
  <footer class="lfoot">${host ? `<button class="btn go" data-a="start" ${n < 2 ? 'disabled' : ''}>Start game</button>${n < 2 ? '<span>Needs at least two players</span>' : ''}` : '<span>Waiting for the host to start the game</span>'}</footer></div>`;
  $('.lobby').scrollTop = y; if (keep) $(keep)?.focus();
}

// ---------- map ----------
const cam = { x: 0, y: 0, k: 1, fitted: true };
const shownPlots = () => { const free = Object.keys(PLOTS).filter(i => !G.plots[i]), full = !free.some(i => !PLOTS[i].extra); return Object.keys(PLOTS).filter(i => !PLOTS[i].extra || G.plots[i] || (full && i === free[0])); };
const worldH = () => Math.max(WORLD.h, ...shownPlots().map(i => LOC[i][1] + LOC[i][3] + 20));
const at = ([x, y, w, h]) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
// The part of the window the board may use: below the top HUD, above the schemes row, beside or above an open drawer.
// Drawers slide over the board and do not resize it; the player columns and a prompt card that asks something do.
function area() {
  const m = $('.map'), pad = 8, top = $('.hudtop').getBoundingClientRect().bottom; let r = m.clientWidth, b = Math.min(m.clientHeight, $('.hand').getBoundingClientRect().top);
  let l = pad; const L = $('.pcolL .pcol'), Rc = $('.table.reserve') ? $('.promptcard') : $('.pcolR .pcol') && $('.pcolR'); if (L) l = L.getBoundingClientRect().right + pad; if (Rc) { const cs = getComputedStyle($('.table')), w = Rc.matches('.promptcard') ? Rc.offsetWidth : parseFloat(cs.getPropertyValue('--pcol-w')); r = Math.min(r, m.clientWidth - w - parseFloat(cs.getPropertyValue('--hud-gap'))); } // the rival column keeps its room even while a location's details cover it
  return { l, t: top + pad, w: Math.max(50, r - l - pad), h: Math.max(50, b - top - 2 * pad) };
}
const fitK = (A = area()) => Math.min(A.w / WORLD.w, A.h / worldH());
// Zoom never goes below the fitted view, and the board never leaves its area: centred while it is smaller, edge to edge once larger.
function applyCam(ease) {
  const w = $('.world'); if (!w) return; const A = area(); cam.k = Math.min(Math.max(ZOOM.max, fitK(A)), Math.max(fitK(A), cam.k));
  const a = WORLD.w * cam.k, b = worldH() * cam.k;
  cam.x = a <= A.w ? A.l + (A.w - a) / 2 : Math.min(A.l, Math.max(A.l + A.w - a, cam.x)); cam.y = b <= A.h ? A.t + (A.h - b) / 2 : Math.min(A.t, Math.max(A.t + A.h - b, cam.y));
  for (const e of [w, $('.maplayer')]) { e.classList.toggle('ease', !!ease); e.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.k})`; }
  // Text sizes depend on --k, so it is updated once zooming pauses, not on every frame; the transform alone moves the board meanwhile.
  clearTimeout(kTimer); const setK = () => { w.style.setProperty('--k', cam.k); w.classList.toggle('cramped', cam.k < .5); }; if (!w.style.getPropertyValue('--k')) setK(); else kTimer = setTimeout(setK, 140);
  // A track partly out of view gets its compact copy at the window edge.
  const out = ([x, y, bw, bh]) => cam.x + x * cam.k < A.l - 2 || cam.y + y * cam.k < A.t - 2 || cam.x + (x + bw) * cam.k > A.l + A.w + 2 || cam.y + (y + bh) * cam.k > A.t + A.h + 2;
  const tb = $('.table'); tb.classList.toggle('pen-out', !!G?.opts.market && out(BOX.markerTrack)); tb.classList.toggle('rounds-out', out([BOX.roundTrack[0], BOX.roundTrack[1] - 12, BOX.roundTrack[2], BOX.roundTrack[3] + 44]));
  const img = $('.maplayer .art'), want = ART.w * cam.k * devicePixelRatio > 2100 ? ART.images[3840] : null; if (want && !img.src.endsWith(want) && !img.dataset.want) { img.dataset.want = want; const big = img.cloneNode(); big.src = want; big.decode().then(() => img.replaceWith(big), () => {}); } // the small image shows until the large one is decoded, then the two swap
}
function zoomAt(px, py, f, ease) { const A = area(), k = Math.min(Math.max(ZOOM.max, fitK(A)), Math.max(fitK(A), cam.k * f)); cam.x = px - (px - cam.x) * k / cam.k; cam.y = py - (py - cam.y) * k / cam.k; cam.k = k; cam.fitted = false; applyCam(ease); }
function fit(ease) { cam.k = fitK(); cam.fitted = true; applyCam(ease); }
const centre = f => { const A = area(); zoomAt(A.l + A.w / 2, A.t + A.h / 2, f, true); };
// HUD heights decide where the drawer sits and how much room the board has.
function frameStage() {
  const t = $('.table'); if (!t || !G) return; t.style.setProperty('--hud-t', $('.hudtop').offsetHeight + 'px'); t.style.setProperty('--hud-b', $('.hand').offsetHeight + 'px');
  if (cam.fitted) fit(); else applyCam();
}
let dragged = false, kTimer = 0;
function bindMap(m) {
  const pts = new Map(); let gap = 0;
  m.addEventListener('pointerdown', e => { if (!pts.size) dragged = false; pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); gap = 0; });
  m.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!dragged && pts.size === 1 && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 7) return;
    if (!dragged) { dragged = true; m.classList.add('drag'); } p.x = e.clientX; p.y = e.clientY; cam.fitted = false;
    if (pts.size === 1) { cam.x += dx; cam.y += dy; applyCam(); }
    else { const [a, b] = [...pts.values()], r = m.getBoundingClientRect(), d = Math.hypot(a.x - b.x, a.y - b.y); cam.x += dx / 2; cam.y += dy / 2; if (gap) zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / gap); gap = d; }
  });
  const up = e => { pts.delete(e.pointerId); gap = 0; if (!pts.size) m.classList.remove('drag'); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  m.addEventListener('click', e => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true); // a drag is never a click on a location
  // Long press on a touch screen shows a location's full text; the tooltip stays up briefly after the finger lifts.
  let press = null;
  m.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; const n = e.target.closest('.loc,.plot'); clearTimeout(press); if (n) press = setTimeout(() => { if (!dragged) { m.querySelectorAll('.press').forEach(x => x.classList.remove('press')); n.classList.add('press'); setTimeout(() => n.classList.remove('press'), 2500); } }, 450); });
  m.addEventListener('pointerup', () => clearTimeout(press)); m.addEventListener('pointercancel', () => clearTimeout(press));
  m.addEventListener('wheel', e => { e.preventDefault(); const r = m.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.deltaMode ? .04 : .0014))); }, { passive: false });
  const ro = new ResizeObserver(frameStage); for (const e of [m, $('.hudtop'), $('.hand'), $('.side')]) ro.observe(e);
}
// Plaques that hold locations, and the two module insets. Their names were drawn on the old board; they stay visible here.
// Whisper Harbour: stone plaque with a parchment header, gold links between the three berths, one Play tab for all of them.
function harbourPlaque() {
  const [x, y, w, h] = BOX.harbour, links = [0, 1].map(i => { const a = LOC['q' + (i + 1)], b = LOC['q' + (i + 2)]; return `<span class="link" style="${at([a[0] + a[2] - x - 6, a[1] + a[3] / 2 - y - 9, b[0] - a[0] - a[2] + 12, 18])}"></span>`; }).join('');
  const { w: tw, h: th } = HARBOUR.tab;
  return `<div class="plaque harbour" style="${at(BOX.harbour)}">${plate(w, h, { kind: 'stone', cut: 12 })}<span class="head" style="height:${HARBOUR.header}px">${plate(w - 24, HARBOUR.header, { cut: [0, 0, 10, 10] })}<span class="ttl">Whisper Harbour</span></span>${links}`
    + `<span class="tab" style="${at([(w - tw) / 2, h - th / 2, tw, th])}">${plate(tw, th, { cut: 8 })}<span>Play ${ticon('scheme')}</span></span></div>`;
}
function plaques() {
  const pl = (cls, box, name, kind, opt = {}) => `<div class="${cls}" style="${at(box)}">${plate(box[2], box[3], { kind, ...opt })}<span class="ttl">${name}</span></div>`;
  return pl('plaque hall', BOX.comHall, 'Commission Hall', 'parchment', { corner: 'point', cut: HALL.point }) + harbourPlaque()
    + ['market', 'vaults'].filter(k => G.opts[k]).map(k => `<div class="inset ${k}" style="${at(BOX[k])}"><img class="art" src="${INSET_ART[k]}" alt="" draggable="false" decoding="async"><span class="nameplate">${esc(MODULES[k].name.replace('The ', ''))}</span></div>`).join('');
}
const myTurn = () => actor(G) === G.me, placing = () => myTurn() && !G.pending, pend = () => myTurn() ? G.pending : null;
function targetable(id) { const q = pend(); return placing() ? !whyNot(G, G.me, id) : q?.type === 'seed' ? !!seedGood && q.targets.includes(id) && !q.used.includes(id) : q && ['block', 'copy', 'retrieve', 'reassign', 'stash', 'claim', 'plant'].includes(q.type) && q.targets.includes(id); }
const stashTag = id => (G.stash[id] ? `<span class="own stash">On it: ${rich(list(G.stash[id]))}</span>` : '') + (G.heap?.[id] ? `<span class="own stash">On it: ${icon('marker', G.heap[id])}</span>` : '') + (G.pile?.[id] && Object.keys(G.pile[id]).length ? `<span class="own stash">Piled: ${rich(list(G.pile[id]))}</span>` : '') + (G.pilot?.spot === id ? '<span class="own stash">Pilot</span>' : '');
// Commissions on offer, shown on the board above the Commission Hall. While you are choosing one they can be clicked.
const offerRow = () => { const pick = pend()?.type === 'com'; return `<div class="offers" style="${at(BOX.comCards)};gap:${COM_GAP}px">${G.comRow.map((id, i) => comCard(id, pick ? `data-a="index" data-i="${i}"` : '', pick)).join('')}</div>`; };
// Round track: chipped stone tiles; past rounds dark, the current one with a gold rim and the gold round marker, a ruby on each round
// still to come (sites on offer gain 1 renown when it starts), and "+1" with a pawn above the round that brings the extra crew.
function roundTrack() {
  const { tileW: w, tileH: h } = ROUND_TRACK; let t = '';
  for (let r = 1; r <= G.rounds; r++) {
    const cls = r < G.round ? 'past' : r === G.round ? 'cur' : '', me = G.me ?? 0;
    t += `<span class="rd ${cls}" aria-label="Round ${r}${r < G.round ? ', played' : r === G.round ? ', now' : ''}">${plate(w, h, { kind: 'stone', cut: [7, 3, 9, 4], lower: .2 })}<b>${r}</b>${r > G.round ? ticon('gem') : ''}${r === G.round ? '<span class="rmark" aria-hidden="true"></span>' : ''}`
      + `${r === EXTRA_CREW_ROUND ? `<span class="plus" title="One more crew from round ${r}">+1 ${ticon('pawn', { title: 'crew', color: COLORS[room.seats[me]?.color ?? 0] })}</span>` : ''}</span>`;
  }
  return `<div class="trk rounds" style="${at(BOX.roundTrack)};--gap:${ROUND_TRACK.gap}px" title="A ruby: each site on offer gains 1 renown when that round starts"><span class="lbl">Rounds</span>${t}</div>`;
}
// Marker track (Brackwater Market): hex tiles -1 to -10; each holds its markers (1 on the first, then 3 each, none on the last),
// an empty recess where one was taken. The current cost glows red; emptied tiles turn pale.
const penState = () => { const t = markTotal(G), rate = markRate(t); return { t, rate, cur: sp => sp === 10 ? t >= TRACK : rate === sp && t < TRACK }; };
function penaltyTrack() {
  if (!G.opts.market) return '';
  const { t, cur } = penState(), [bx, by] = BOX.markerTrack; let h = '', j = 0;
  MARKER_TILES.forEach(([x, y, w, hh], i) => {
    const sp = i + 1, n = sp === 1 ? 1 : sp === 10 ? 0 : 3, val = sp === 10 ? EMPTY_TRACK : sp; let sk = '', left = 0;
    for (let k = 0; k < n; k++) { const gone = j++ < t; if (!gone) left++; sk += gone ? '<span class="rec" title="Taken"></span>' : ticon('marker'); }
    const tip = sp === 10 ? `-${EMPTY_TRACK} renown for each marker held, at once, when the track is empty` : `-${sp} renown for each marker held at the end, once this space is emptied (${left} of ${n} left)`;
    h += `<span class="hex ${cur(sp) ? 'cur' : ''} ${n && !left ? 'pale' : ''}" style="${at([x - bx, y - by, w, hh])}" title="${tip}">${hexTile(w, hh)}<b>-${val}${ticon('gem', { title: 'renown' })}</b>${n ? `<span class="sk n${n}">${sk}</span>` : ''}</span>`;
  });
  return `<div class="trk pen" style="${at(BOX.markerTrack)}" title="Each marker held at the end costs the renown of the farthest emptied space">${h}<span class="cnt" style="height:${MARKER_TRACK.label}px" title="Markers left on the track">${TRACK - Math.min(t, TRACK)}/${TRACK}</span></div>`;
}
// Compact copies at the window edge, shown while a track is out of view.
function edgeTracks() {
  let h = `<div class="edge-rounds" aria-hidden="true">${Array.from({ length: G.rounds }, (_, i) => `<span class="${i + 1 < G.round ? 'past' : i + 1 === G.round ? 'cur' : ''}">${i + 1}</span>`).join('')}</div>`;
  if (G.opts.market) { const { t, cur } = penState(); h += `<div class="edge-pen" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<span class="${cur(i + 1) ? 'cur' : ''}">-${i === 9 ? EMPTY_TRACK : i + 1}</span>`).join('')}<b>${TRACK - Math.min(t, TRACK)}/${TRACK}</b></div>`; }
  return h;
}
// ---------- location plaque: crew socket, title bar, reward strip ----------
// Game data keys to the theme's icons.
const TICON = { dockhand: 'orange', smuggler: 'black', navigator: 'purple', scholar: 'white', gold: 'coin', renown: 'gem', com: 'commission', scheme: 'scheme', any: 'any', marker: 'marker' };
// One reward: the icon repeated up to 4 times; above 4, the number and one icon.
const rIcons = (k, n = 1) => TICON[k] ? (n > 4 ? `<b class="rn">${n}</b>${ticon(TICON[k])}` : ticon(TICON[k]).repeat(n)) : null;
// Each effect as icons where icons can say it; null where they cannot (then the strip shows short text).
function opIcons([op, a, b]) {
  switch (op) {
    case 'gain': { const p = Object.entries(a).map(([k, n]) => rIcons(k, n)); return p.includes(null) ? null : p.join(''); }
    case 'any': return b ? null : rIcons('any', a);
    case 'draw': return rIcons('scheme', a);
    case 'com': return b ? null : rIcons('com', a);
    case 'mark': return rIcons('marker', a);
    case 'clear': return `<span class="rt">Return</span>${rIcons('marker', a)}`;
    case 'per': return null;
    case 'refresh': return ticon('refresh');
    case 'choose': { const o = a.map(x => x.map(opIcons)); return o.some(x => x.includes(null)) ? null : o.map(x => x.join('<i class="sep"></i>')).join('<i class="or">/</i>'); }
  }
  return null;
}
const SHORT = { play: 'Play', first: 'First next round', build: 'Build a site' };
const rewardStrip = ops => ops.map(o => { const i = opIcons(o); return `<span class="rw">${i ?? (o[0] === 'play' ? `<span class="rt">Play</span>${ticon('scheme')}` : `<span class="rt">${SHORT[o[0]] ?? rich(describe([o]).replace(/\.$/, ''))}</span>`)}</span>`; }).join('');
// Card text with icons spelled out, for accessible names.
const plain = t => t.replace(/\{(?:(\d+) )?(\w+)\}/g, (m, n, k) => `${n ? n + ' ' : ''}${LABEL[k] || k}`);
const LOC_SOCKET = .74, LOC_TITLE = .52, LOC_TITLE_BARE = .36; // bare: a space drawn on a group plaque, with no plates of its own // socket width and title-bar height, as parts of the plaque height
function locPlaque(id, s, box, st) {
  const [, , w, hh] = box, sw = st.berth ? w : Math.round(hh * LOC_SOCKET), th = Math.round(hh * (st.bare ? LOC_TITLE_BARE : LOC_TITLE)), rx = sw - 8, name = spotName(id, s), full = describe(s.ops);
  const who = st.occ.map(i => G.players[i].name), seat = st.occ.length ? room.seats[st.occ[0]] : null;
  const pawn = ticon('pawn', { title: seat ? seat.name : 'Empty', color: seat ? COLORS[seat.color] : null, cls: seat ? 'pawn' : 'pawn empty' });
  const label = `${name.replace(/&#\d+;/g, "'")}. ${st.shut ? 'Closed this round. ' : ''}${plain(full)}${who.length ? ` Occupied by ${who.join(' and ')}.` : ''}${s.owner !== undefined ? ` Owner: ${G.players[s.owner].name}.` : ''}`;
  const num = st.berth ? `<span class="num">${['I', 'II', 'III'][+id.slice(1) - 1]}</span>` : '';
  const site = s.owner !== undefined, kind = site ? 'stone' : 'parchment', oseat = site ? room.seats[s.owner] : null;
  const bars = st.bare ? ['', ''] : [plate(w - rx, th, { kind, cut: [0, 16, 0, 0] }), plate(w - rx - 10, hh - th - 4, { kind, cut: [0, 0, 8, 0], lower: .22 })];
  return `<button class="node loc ${site ? 'site' : ''} ${st.bare ? 'bare' : ''} ${st.berth ? 'berth' : ''} ${st.small} ${s.module ? 'mod' : ''} ${st.shut ? 'shut' : ''} ${st.can ? 'can' : st.no ? 'no' : ''} ${st.sel ? 'sel' : ''} ${st.occ.length ? 'full' : ''}" style="${at(box)};--sw:${sw}px;--th:${th}px;--rx:${rx}px" data-a="spot" data-id="${id}" aria-label="${esc(label)}">`
    + (st.berth ? '' : `<span class="ttlbar">${bars[0]}<span class="n">${name}</span></span>`
    + `<span class="strip">${bars[1]}<span class="rws">${st.shut ? '<span class="rw"><span class="rt">Closed this round</span></span>' : rewardStrip(s.ops)}</span></span>`)
    + `<span class="sock">${plate(sw, hh, { kind: 'gold', cut: 8 })}${plate(sw - 12, hh - 12, { kind: 'slate', cut: 5 })}${pawn}${seat ? `<span class="shape">${piece(st.occ[0])}</span>` : ''}${st.occ.slice(1).map(i => `<span class="more">${piece(i)}</span>`).join('')}${num}</span>`
    + (site ? `<span class="ownstrip" style="--oc:${COLORS[oseat.color]}" title="Owner: ${esc(G.players[s.owner].name)}">${piece(s.owner)}</span>` : '')
    + `<span class="tags">${stashTag(id)}</span>`
    + `<span class="tip" role="tooltip"><b>${name}</b> ${rich(full)}</span></button>`;
}
function nodes() {
  const q = pend(); let h = '';
  const show = new Set(shownPlots());
  for (const [id, base] of [...Object.entries(SPOTS), ...Object.entries(PLOTS).filter(([i]) => show.has(i))]) {
    const s = spotInfo(G, id), box = LOC[id], pos = at(box), small = box[3] < 110 ? 'small' : '';
    if (!s) { if (base.module) continue; const can = q?.type === 'build' && site !== null && buildCost(G, G.siteRow[site], q.off) <= G.players[G.me].res.gold;
      const what = base.extra ? 'Empty building space beyond the walls' : 'Empty building space';
      h += `<button class="node plot ${small} ${can ? 'can' : ''}" style="${pos}" data-a="plot" data-id="${id}" aria-label="${what}"><span class="tip" role="tooltip">${what}</span></button>`; continue; }
    const occ = G.occ[id] || [], shut = G.blocked.includes(id);
    h += locPlaque(id, s, box, { small, bare: SPOTS[id]?.group === 'Commission Hall', berth: !!SPOTS[id]?.harbour, shut, occ, can: targetable(id), no: myTurn() && !targetable(id), sel: sel === id });
  }
  h = offerRow() + plaques() + h + roundTrack() + penaltyTrack();
  $('.world').style.width = WORLD.w + 'px'; $('.world').style.height = worldH() + 'px';
  if (LOC.survey) { const [x, y, w, hh] = LOC.survey; h += `<button class="viewtab" style="${at([x + w - VIEW_TAB.w - VIEW_TAB.inset, y + hh - 2, VIEW_TAB.w, VIEW_TAB.h])}" data-a="dr" data-k="sites" title="Look at the sites on offer">View sites</button>`; } // looking never places a crew
  return h;
}

// ---------- cards ----------
const comCard = (id, attr = '', can = false) => { const c = COMMISSIONS[id], el = attr ? 'button' : 'div'; return `<${el} class="cd ${can ? 'can' : ''}" ${attr}><span class="h"><b>${esc(c.name)}</b>${icon('renown', c.renown)}</span><span class="tr ${c.trade || 'due'}">${c.summons ? 'Summons, complete this first' : TRADES[c.trade]}</span> <span>${rich(list(c.cost))}</span>${c.reward.length || c.perk ? `<br><small>${rich(describe(c.reward) + describePerk(c.perk))}</small>` : ''}</${el}>`; };
const siteCard = (id, attr = '', on = false) => { const s = SITES[id], el = attr ? 'button' : 'div', r = siteRenown(G, id); return `<${el} class="cd ${on ? 'can' : ''}" ${attr}><span class="h"><b>${esc(s.name)}</b>${icon('gold', s.cost)}</span><span>${rich(describe(s.ops))}${s.pile ? ` Piles up ${rich(list(s.pile))} when built and every round.` : ''}</span><br><small>Owner's share when a rival visits: ${rich(describeToll(s.toll))}. ${r ? `Builder gains ${icon('renown', r)}.` : 'Gains 1 renown at the start of each round it stays unbuilt.'}</small></${el}>`; };
const schemeCard = (id, attr = '') => { const s = SCHEMES[id], el = attr ? 'button' : 'div'; return `<${el} class="cd" ${attr}><b>${esc(s.name)}</b><br><span>${rich(describe(s.ops))}</span></${el}>`; };
const resRow = p => `<div class="res">${[...GOODS, 'gold', 'renown'].map(k => icon(k, p.res[k])).join('')}${G.opts.market ? icon('marker', p.markers) : ''}</div>`;
const stepper = (kind, o, max, left, only = GOODS) => only.map(k => `<div class="step"><span>${icon(k)} ${NAME(k)}</span><button class="btn" data-a="mix" data-k="${k}" data-w="${kind}" data-d="-1" aria-label="Fewer ${LABEL[k]}" ${o[k] ? '' : 'disabled'}>-</button><output>${o[k] || 0}</output><button class="btn" data-a="mix" data-k="${k}" data-w="${kind}" data-d="1" aria-label="More ${LABEL[k]}" ${left > 0 && (o[k] || 0) < (max?.[k] ?? 99) ? '' : 'disabled'}>+</button></div>`).join('');
const total = o => Object.values(o).reduce((a, b) => a + b, 0);
const WAIT = { any: 'choosing adventurers', payAny: 'choosing adventurers to pay', com: 'choosing a commission', play: 'choosing a scheme', build: 'choosing a site', steal: 'choosing a rival', giveMark: 'choosing a rival', stealScheme: 'choosing a rival', summon: 'choosing who to summon', prank: 'planning something', duel: 'choosing an opponent', retrieve: 'taking back a crew', reassign: 'calling back crews', plant: 'leaving a marker', choose: 'choosing', discard: 'discarding schemes', dropCom: 'discarding a commission', seed: 'placing adventurers', block: 'choosing a location', copy: 'choosing a location', stash: 'choosing where to leave something', claim: 'choosing what to take', finish: 'reviewing commissions', swap: 'swapping adventurers' };
const adv = n => `${n} adventurer${n > 1 ? 's' : ''}`;

function prompt() {
  const a = actor(G), me = G.players[G.me], q = pend(), skip = q?.optional ? '<div class="row"><button class="btn" data-a="skip">Skip</button></div>' : '';
  if (a === null) return `<h2>${G.winners.map(i => nm(i)).join(' and ')} won</h2><div class="row"><button class="btn go" data-a="results">See the scores</button>${room.me === room.host ? '<button class="btn" data-a="start">Play again</button><button class="btn" data-a="lobby">Back to lobby</button>' : ''}</div>`;
  if (a !== G.me) {
    const w = room.seats[a];
    return `<h2>${esc(w.name)} is ${G.pending ? WAIT[G.pending.type] : G.pilotDue ? 'placing the Harbour Pilot' : 'placing a crew'}</h2>${sel ? spotDetail() : ''}${w.online ? '' : `<p class="muted">${esc(w.name)} is offline.</p>${room.me === room.host ? '<div class="row"><button class="btn" data-a="cover">Play one step for them</button></div>' : ''}`}`;
  }
  if (!q && G.pilotDue) return sel ? spotDetail() : '<h2>Place the Harbour Pilot</h2><p>It goes out before anyone else this round and gives you what its location offers. Sent to a harbour berth, it plays a scheme but is not reassigned. Your own crews follow in the usual order.</p>';
  if (!q) return sel ? spotDetail() : `<h2>${G.recalling ? 'Reassign a crew from the harbour' : 'Place a crew'}</h2><p>${me.crew} ${G.recalling ? 'to place. The harbour is closed now' : 'left this round'}. Click a location whose crew socket glows gold, then "Send crew".</p>`;
  const av = supplyLeft(G), n = q.type === 'any' ? Math.min(q.n, (q.only || GOODS).reduce((t, x) => t + Math.max(0, av[x]), 0)) : q.n, left = n - total(mix);
  switch (q.type) {
    case 'any': return `<h2>Choose ${adv(n)}</h2>${n < q.n ? '<p>The supply is running short.</p>' : ''}${stepper('mix', mix, av, left, q.only)}<div class="row"><button class="btn go" data-a="ok" ${left ? 'disabled' : ''}>Take them</button></div>`;
    case 'payAny': return `<h2>${q.to != null ? `Return ${adv(q.n)}` : `Pay ${adv(q.n)}`}</h2>${q.to != null ? `<p>${esc(G.players[q.to].name)} gains it.</p>` : ''}${stepper('mix', mix, me.res, left)}<div class="row"><button class="btn go" data-a="ok" ${left ? 'disabled' : ''}>Pay</button></div>`;
    case 'swap': { const g = total(give), l = g - total(mix); return `<h2>Swap up to ${adv(q.n)}</h2><b>Give</b>${stepper('give', give, me.res, q.n - g)}<b>Receive</b>${stepper('mix', mix, null, l)}<div class="row"><button class="btn go" data-a="ok" ${g && !l ? '' : 'disabled'}>Swap</button><button class="btn" data-a="skip">Skip</button></div>`; }
    case 'com': return `<h2>Take a commission${q.left > 1 ? ` (${q.left} to take)` : ''}</h2>${G.comRow.map((id, i) => comCard(id, `data-a="index" data-i="${i}"`)).join('')}`;
    case 'play': return '<h2>Play a scheme</h2><p>Choose one from the bar at the bottom.</p>';
    case 'finish': return `<h2>Complete ${q.only ? 'it now' : 'a commission'}?</h2>${q.bonus ? `<p>Completing it now gains ${icon('renown', q.bonus)} more.</p>` : ''}${(q.only ? [q.only] : canComplete(G, G.me)).map(id => comCard(id, `data-a="card" data-id="${id}"`, true)).join('')}${skip}`;
    case 'build': return `<h2>${site === null ? 'Choose a site to build' : 'Now pick an empty building space on the map'}</h2>${q.off ? `<p>${q.off === 'free' ? 'Free of charge.' : `${q.off} gold off.`}</p>` : ''}<div class="row"><button class="btn ${site === null ? 'go' : ''}" data-a="dr" data-k="sites">${site === null ? 'Show the sites' : 'Change site'}</button></div>${skip}`;
    case 'steal': case 'giveMark': case 'stealScheme': case 'summon': case 'prank': case 'duel': return `<h2>${{ summon: 'Who gets the summons?', prank: 'Choose your victim', duel: 'Choose an opponent' }[q.type] || 'Choose a rival'}</h2>${q.type === 'summon' ? comCard(q.card) : ''}<div class="row">${q.targets.map(i => `<button class="btn" data-a="target" data-i="${i}">${nm(i)}</button>`).join('')}</div>`;
    case 'block': return '<h2>Close a location</h2><p>Pick an empty location on the map.</p>';
    case 'retrieve': return '<h2>Take back a crew</h2><p>Pick a location whose socket glows gold. You can place that crew again.</p>';
    case 'reassign': return `<h2>Call a crew back?</h2><p>Pick one of your crews whose socket glows gold. It returns to your pool and you can send it again on a later turn this round. A crew called back from the harbour is not reassigned.</p>${skip}`;
    case 'choose': return `<h2>Choose one</h2><div class="row">${q.options.map((o, i) => `<button class="btn" data-a="option" data-i="${i}">${rich(describe(o).replace(/\.$/, ''))}</button>`).join('')}</div>`;
    case 'discard': return `<h2>Discard ${q.left} scheme${q.left > 1 ? 's' : ''}</h2><p>Choose from the bar at the bottom.</p>`;
    case 'dropCom': return `<h2>Discard a commission</h2>${q.targets.map(id => comCard(id, `data-a="card" data-id="${id}"`)).join('')}`;
    case 'seed': return `<h2>Put an adventurer on a location (${q.left} left)</h2><p>Choose one of yours, then a location whose socket glows gold. Each goes to a different location.</p><div class="row">${GOODS.map(k => `<button class="btn ${seedGood === k ? 'go' : ''}" data-a="seed" data-k="${k}" ${me.res[k] ? '' : 'disabled'}>${icon(k, me.res[k])}</button>`).join('')}</div>`;
    case 'copy': return '<h2>Use an occupied location</h2><p>Pick one whose socket glows gold.</p>';
    case 'plant': return `<h2>Leave ${icon('marker', 1)} somewhere</h2><p>Pick a location whose socket glows gold. Whoever goes there next takes the marker.</p>`;
    case 'stash': return `<h2>Leave ${rich(list(q.what))} somewhere${q.left > 1 ? ` (${q.left} locations to go)` : ''}</h2><p>Pick a location whose socket glows gold, occupied or not. Whoever goes there next takes it, possibly you.</p>`;
    case 'claim': return '<h2>Take what was left on a location</h2><p>Pick one whose socket glows gold.</p>';
  }
}
function spotDetail() {
  const s = spotInfo(G, sel); if (!s) { sel = null; return ''; } const why = placing() ? whyNot(G, G.me, sel) : null;
  return `<h2>${spotName(sel, s)}</h2><p class="muted">${s.group ? esc(s.group) + '. ' : ''}${s.module ? esc(MODULES[s.module].name) + '. ' : ''}${s.owner !== undefined ? `Owned by ${nm(s.owner)} (owner's share when a rival visits: ${rich(describeToll(s.toll))})` : ''}</p><p>${rich(describe(s.ops))}</p>${G.stash[sel] ? `<p>Left here: ${rich(list(G.stash[sel]))}. The next visitor takes it.</p>` : ''}${inHarbour(s) ? `<p>${G.pilotDue ? 'The pilot plays a scheme here but is not reassigned.' : 'This crew is reassigned after everyone has finished placing.'}</p>` : ''}${placing() ? `<div class="row"><button class="btn go" data-a="place" ${why ? 'disabled' : ''}>${G.pilotDue ? 'Send the pilot' : 'Send crew'}</button><button class="btn" data-a="unsel">Back</button>${why ? `<span>${esc(why)}</span>` : ''}</div>` : '<div class="row"><button class="btn" data-a="unsel">Close</button></div>'}`;
}
const siteRow = () => { const b = pend()?.type === 'build'; return G.siteRow.map((id, i) => siteCard(id, b ? `data-a="site" data-i="${i}"` : '', b && site === i)).join(''); };
const feedBox = () => '<section class="feed"><h3>Log and chat</h3><div class="feedlist log"></div><form class="chat"><input type="text" name="text" maxlength="240" placeholder="Message" aria-label="Message" autocomplete="off"><button class="btn">Send</button></form></section>';
const feed = () => G.log.map(l => l.chat ? `<p class="say"><b>${nm(l.p)}:</b> ${esc(l.chat)}</p>` : l.p === null ? `<p class="r">${rich(l.text)}</p>` : `<p><b>${nm(l.p)}</b> ${rich(l.text)}</p>`).join('');
const markNote = () => { const t = markTotal(G), left = trackLeft(G); return `<p class="muted">Markers off the track: ${t} of ${TRACK}. Each one held costs ${icon('renown', markRate(t) || 1)} at the end${t ? '' : ' (the first)'}, rising by 1 for every 3 more, up to 9. ${left ? `${left} left on the track.` : `The track is empty: every marker you should take costs ${icon('renown', EMPTY_TRACK)} at once.`}</p>`; };
function body() {
  const me = G.players[G.me];
  if (tab === 'coms') { const pa = PATRONS[me.patron], sc = scorePlayer(G, G.me), ok = canComplete(G, G.me);
    return `<h3>Your patron (secret)</h3><div class="cd"><b>${esc(pa.name)}</b> <span class="muted">${esc(pa.line)}</span><br>${rich(describePatron(pa))}<br><small>If the game ended now you would score ${sc.total}, with ${sc.patron} from your patron.</small></div>`
      + `<h3>Commissions in hand</h3>${me.coms.map(id => `<div class="cdwrap ${ok.includes(id) ? 'ready' : ''}">${ok.includes(id) ? '<span class="badge" title="You can complete this now">Ready</span>' : ''}${comCard(id, '', ok.includes(id))}</div>`).join('') || '<p class="muted">None. Visit the Commission Hall to take one.</p>'}`
      + `<h3>Completed</h3>${me.done.map(id => comCard(id)).join('') || '<p class="muted">Nothing yet.</p>'}`; }
  if (tab === 'sites') return `${pend()?.type === 'build' ? '<p>Click a site, then an empty building space on the map.</p>' : '<p class="muted">Looking only: build from the Surveyors\' Office.</p>'}${siteRow()}`;
  if (tab === 'offers') { const av = supplyLeft(G); return `<h3>Supply</h3><p>${GOODS.map(x => icon(x, av[x])).join(' ')}</p>${G.opts.market ? markNote() : ''}<h3>Players</h3>${G.players.map((p, i) => `<div class="pl ${actor(G) === i ? 'on' : ''}"><div class="h">${piece(i)}<b>${nm(i)}</b><span class="muted">House ${HOUSES[room.seats[i].color]}${room.seats[i].online ? '' : ', offline'}</span></div>${resRow(p)}<p>${p.crew} crew left, ${p.handCount} scheme${p.handCount === 1 ? '' : 's'}, ${p.done.length} completed${p.mate ? ', has the First Mate' : ''}${G.pilot?.next === i ? ', has engaged the Harbour Pilot' : ''}</p>${p.coms.length ? `<small>Working on: ${p.coms.map(id => esc(COMMISSIONS[id].name)).join(', ')}</small>` : ''}${p.done.length ? `<br><small>Completed: ${p.done.map(id => `<span class="tr ${COMMISSIONS[id].trade}">${esc(COMMISSIONS[id].name)}</span>`).join(' ')}</small>` : ''}</div>`).join('')}<h3>Commissions on offer</h3>${G.comRow.map(id => comCard(id)).join('')}`; }
  return '';
}
function results() {
  const o = G.players.map((_, i) => i).sort((a, b) => G.results[b].total - G.results[a].total || G.players[b].res.gold - G.players[a].res.gold);
  dlg.innerHTML = `<h2>${G.winners.map(i => nm(i)).join(' and ')} won</h2>${o.map(i => { const r = G.results[i], pa = PATRONS[G.players[i].patron]; return `<div class="sc"><div class="h">${piece(i)}<b>${nm(i)}</b><b>${r.total}</b></div><p>Renown ${r.renown}, patron ${r.patron}, adventurers ${r.adventurers}, gold ${r.gold}${G.opts.market ? `, markers ${r.markers}` : ''}. ${G.players[i].res.gold} gold left.</p><p class="muted">Served ${esc(pa.name)}: ${rich(describePatron(pa))}</p></div>`; }).join('')}<div class="row" style="margin-top:16px"><button class="btn go" data-a="close">Close</button></div>`;
  if (!dlg.open) dlg.showModal();
}
// In the rules, each word that has a symbol is followed by that symbol in brackets. Headings and names are left alone.
const WORD = /\b(adventurers? of your choice|dockhands?|smugglers?|navigators?|scholars?|gold|renown|markers?|commissions?(?! Hall)|schemes?)\b/gi;
const wordKey = w => { w = w.toLowerCase(); return w.includes('choice') ? 'any' : w.startsWith('commission') ? 'com' : w.replace(/s$/, ''); };
function tagWords(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('h2, h3, .i, .row') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }), found = [];
  while (walk.nextNode()) found.push(walk.currentNode);
  for (const n of found) { const h = esc(n.data).replace(WORD, w => `${w} <span style="white-space:nowrap">(${icon(wordKey(w))})</span>`); if (h === esc(n.data)) continue; const t = document.createElement('template'); t.innerHTML = h; n.replaceWith(t.content); }
}
function rules() {
  dlg.innerHTML = `<h2>How to play</h2><p>Score the most renown over eight rounds.</p>
  <h3>Your turn</h3><p>Send one crew to an empty location and take what it offers. Every location holds one crew, whatever the player count. You may then complete one commission by paying its cost. Play passes round the table until every crew is placed.</p>
  <h3>Crews</h3><p>With 2, 3, 4, 5 or 6 players each house has ${[2, 3, 4, 5, 6].map(n => CREW[n]).join(', ')} crews. Everyone gets one more from round ${EXTRA_CREW_ROUND}. The long game (expansion) gives one more for the whole game below six players; six players always have two. If none of your crews has a legal location, you pass and may place later if one opens; once nobody can place, the remaining crews sit the round out.</p>
  <h3>Adventurers and gold</h3><p>The basic locations give 2 dockhands, 2 smugglers, 1 navigator, 1 scholar or 4 gold. Adventurers of your choice come mostly from sites and schemes.</p>
  <h3>Commission Hall</h3><p>${ROWS.com} commissions are on offer. The hall has three locations: take one and gain ${icon('gold', 2)}; take one and draw a scheme; or replace all ${ROWS.com} on offer first and then take one.</p>
  <h3>Building</h3><p>The Surveyors' Office lets you buy one of the ${ROWS.site} sites on offer and put it on an empty building space around the edge of the city. Each site on offer gains ${icon('renown', 1)} at the start of every round it stays unbuilt; whoever builds it takes that renown. It starts with the first round. Six sites pile up goods or renown when built and at the start of every round; their visitor takes the whole pile. You gain the owner's share whenever a rival uses your site. Nobody may own more than ${MAX_SITES} sites. Once the twelve building spaces are full, new sites go beyond the walls, below the city.</p>
  <h3>Harbour Pilot and First Mate</h3><p>The Pilotage Office, a site, engages the Harbour Pilot. Next round its holder places the pilot before anyone else and takes what that location offers; then the round starts as usual. Sent to a harbour berth, it plays a scheme but is not reassigned. Engaging the pilot while it is out calls it off its location; while it waits for next round, nobody else can engage it. The commission "Promote the Bosun" gives the First Mate: one more crew, at once and for the rest of the game.</p>
  <h3>Schemes and the harbour</h3><p>Schemes are secret cards. The Bell Tower makes you first player and draws one. The three harbour berths each play one, without drawing. They fill in order: North, then Middle, then South. Once every crew is placed, harbour crews are reassigned in the order they arrived; the harbour is closed then. Every scheme changes the game. A summons is a commission a rival forces on you, which you must complete before any other.</p>
  <h3>Patron</h3><p>Your secret patron pays ${icon('renown', PATRON_PER_COM)} for each commission of two trades, or one patron pays ${icon('renown', PATRON_PER_SITE)} for each site you own. ${MODULES.market.name} adds six patrons who reward dealings with markers and the market; ${MODULES.vaults.name} adds three who reward its commissions, its sites, and what you leave on locations.</p>
  <h3>Supply</h3><p>There are ${supplyCap({ opts: {} })} adventurers of each kind, ${supplyCap({ opts: { market: true } })} when a module is in play. Those held by players, left on locations or piled on sites are not in the supply. When a kind runs out, nobody gains any more of it until some come back. Gold and renown never run out.</p>
  <h3>Final scoring</h3><p>Renown, plus your patron, plus 1 for every adventurer and 1 for every 2 gold left over. Ties go to whoever has the most gold.</p>
  <h3>${MODULES.vaults.name}</h3><p>A separate board with three locations: take a commission and play a scheme; take 1 adventurer of your choice or a dockhand and a smuggler; draw 2 schemes. Its sites and cards put adventurers or gold on a location, occupied or not; the next crew sent there takes it first. Its commissions are larger.</p>
  <h3>Both modules</h3><p>Playing with both always uses the long game, and ${BOTH_OUT.schemes} base schemes, ${BOTH_OUT.coms} base commissions and ${BOTH_OUT.sites} base sites are left out at random.</p>
  <h3>${MODULES.market.name}</h3><p>A separate board of rich deals that hand you markers. The track holds ${TRACK}. At the end each marker you hold costs the renown shown by the track: 1 while up to 3 are off it, 2 with 4 to 6, 3 with 7 to 9, and so on up to 9. Markers held, sent out of the game and waiting on a Tally House all count. Returning a marker to the track lowers the cost for everyone; sending one out of the game does not. When the track is empty, each marker you should take costs ${icon('renown', EMPTY_TRACK)} at once instead. A Tally House gains a marker from the track when built and at the start of each round; its visitor takes them all and, for each, may call one of their crews placed this round back to their pool.</p>
  <h3>Room options</h3><p>Serious mode leaves out the schemes that run on luck or chaos. Pranks add schemes that change how the game looks to a rival, never the rules. With a turn timer, a turn that runs out is finished automatically with simple legal choices.</p>
  <h3>Icons</h3><p class="row">${Object.keys(SHAPES).map(k => `<span>${icon(k)} ${LABEL[k] || k}</span>`).join('')}</p><div class="row" style="margin-top:16px"><button class="btn go" data-a="close">Close</button></div>`;
  tagWords(dlg);
  if (!dlg.open) dlg.showModal();
}

function prankNote() { // always say why the screen looks wrong
  const mine = (G.pranks || []).filter(x => x.on === G.me); if (!mine.length || G.step === 'over') return '';
  return `<p class="prank">${mine.map(x => `Pranked by ${nm(x.by)}: ${{ spin: 'your pieces spin', goose: 'your pieces are geese', tiny: 'your pieces are tiny', name: `you are now ${nm(G.me)}`, grey: 'you see no colour', flip: 'locations are upside down', eels: 'every location is eels', fog: 'there is fog on your map', wobble: 'your map will not hold still', scrawl: 'everything is badly handwritten' }[x.type]}${x.left ? ` (${x.left} turn${x.left > 1 ? 's' : ''} left)` : ''}`).join('<br>')}</p>`;
}
const DRAWERS = { coms: 'Commissions and patron', sites: 'Sites to build', offers: 'Supply, players and offers', log: 'Log and chat' };
// ---------- HUD frame: a column for your house on the left, one for a rival on the right ----------
const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 2h3.4l.5 2.6 1.8.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.8 2.6.5v3.4l-2.6.5-.8 1.8 1.5 2.2-2.4 2.4-2.2-1.5-1.8.8-.5 2.6h-3.4l-.5-2.6-1.8-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.8L2 13.7v-3.4l2.6-.5.8-1.8-1.5-2.2 2.4-2.4 2.2 1.5 1.8-.8z" fill="currentColor" stroke="#1E1710" stroke-width="1.1"/><circle cx="12" cy="12" r="3.6" fill="#2a241c" stroke="#1E1710"/></svg>';
const oppShown = () => { const n = G.players.length; if (n < 2) return null; if (oppView !== null && oppView !== G.me && oppView < n) return oppView; const a = actor(G); return a !== null && a !== G.me ? a : (G.me + 1) % n; };
const RES_COL = [['gold', 'coin'], ['scholar', 'white'], ['dockhand', 'orange'], ['smuggler', 'black'], ['navigator', 'purple']];
function pcol(i, mine) {
  const p = G.players[i], seat = room.seats[i], on = actor(G) === i, hand = mine ? p.hand.length : p.handCount;
  const res = [...RES_COL.map(([k, ic]) => [LABEL[k], ticon(ic), p.res[k], k]), ...(G.opts.market ? [['markers', ticon('marker'), p.markers, 'markers']] : [])];
  return `<section class="pcol ${mine ? 'mine' : 'opp'} ${on ? 'on' : ''}" aria-label="${mine ? 'Your house' : `${esc(p.name)}, public information`}" style="--hc:${COLORS[seat.color]}" data-p="${i}">`
    + `<span class="portrait" title="House ${HOUSES[seat.color]}">${piece(i)}</span>`
    + `<span class="nameplate"><b>${nm(i)}</b><small ${mine ? `title="${G.round < EXTRA_CREW_ROUND && G.step !== 'over' ? `Extra crew from round ${EXTRA_CREW_ROUND}` : ''}"` : ''}>${mine ? `Round ${G.round}/${G.rounds}` : on ? 'Playing now' : seat.online ? 'Waiting' : 'Offline'}</small></span>`
    + `<span class="score" title="Renown" data-k="renown"><b>${p.res.renown}</b></span>`
    + `<span class="banner">${res.map(([l, ic, n, k]) => `<span title="${l}" data-k="${k}">${ic}<b>${n}</b></span>`).join('')}</span>`
    + `<${mine ? 'button data-a="dr" data-k="coms" aria-label="Commissions and patron"' : 'span'} class="stacks"><span class="stk" title="Commissions in hand">${ticon('commission')}<b>${p.coms.length}</b>${mine && canComplete(G, G.me).length ? '<i class="rdy" title="One can be completed now">!</i>' : ''}</span><span class="stk" title="Schemes in hand">${ticon('scheme')}<b>${hand}</b></span><span class="stk done" title="Commissions completed">${ticon('commission')}<b>${p.done.length}</b></span></${mine ? 'button' : 'span'}>`
    + `<span class="medal" title="Crew left this round">${ticon('pawn', { title: 'crew', color: COLORS[seat.color] })}<b>${p.crew}</b></span></section>`;
}
// Main action in the bottom-right corner: green when it can be used; the red cancel button only where "Back" exists.
function mainActs() {
  const ok = !!(sel && placing() && !whyNot(G, G.me, sel)), back = !!sel && !!spotInfo(G, sel);
  return `${back ? '<button class="act cancel" data-a="unsel">Back</button>' : ''}<button class="act main ${ok ? 'ready' : ''}" data-a="place" ${ok ? '' : 'disabled'}>${G.pilotDue ? 'Send the pilot' : 'Send crew'}</button>`;
}
// ---------- motion: shows what changed after the state has already changed; never waits, never blocks a click ----------
let before = null;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ms = name => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
function fly(from, to, glyph) { // a copy of the icon travels from one element to another over the HUD
  if (!from || !to || !glyph) return; const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), t = $('.table').getBoundingClientRect();
  const f = document.createElement('span'); f.className = 'flyer'; f.setAttribute('aria-hidden', 'true'); f.append(glyph.cloneNode(true)); $('.table').append(f);
  const x0 = a.left + a.width / 2 - t.left, y0 = a.top + a.height / 2 - t.top, x1 = b.left + b.width / 2 - t.left, y1 = b.top + b.height / 2 - t.top;
  f.animate([{ transform: `translate(${x0}px,${y0}px) scale(1.3)`, opacity: .2 }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 60}px) scale(1.5)`, opacity: 1, offset: .45 }, { transform: `translate(${x1}px,${y1}px) scale(1)`, opacity: 1 }],
    { duration: ms('--t-fly'), easing: 'cubic-bezier(.45,.05,.35,1)' }).finished.then(() => f.remove(), () => f.remove());
}
function countUp(el, a, b) { // the number counts from its old value; a re-render simply replaces it
  if (!el) return; const t0 = performance.now(), d = ms('--t-count'), wait = ms('--t-fly') * .6; el.textContent = a;
  const step = now => { const k = Math.min(1, Math.max(0, (now - t0 - wait) / d)); if (!el.isConnected) return; el.textContent = Math.round(a + (b - a) * k); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const tileOf = j => (j <= 0 ? 0 : Math.min(9, 1 + Math.floor((j - 1) / 3))); // the marker-track tile the j-th taken marker came from
function motion() {
  const now = { occ: Object.fromEntries(Object.entries(G.occ).map(([k, v]) => [k, (v || []).length])), res: G.players.map(p => ({ ...p.res, markers: p.markers })), round: G.round, me: G.me, taken: G.opts.market ? markTotal(G) : 0 };
  const was = before; before = now; if (!was || was.me !== now.me || calm()) return;
  let from = null;
  for (const [id, n] of Object.entries(now.occ)) if (n > (was.occ[id] || 0)) { const loc = $(`.loc[data-id="${id}"]`); loc?.querySelector('.pawn')?.classList.add('drop'); from = loc || from; }
  for (const col of document.querySelectorAll('.pcol[data-p]')) {
    const i = +col.dataset.p, a = was.res[i], b = now.res[i]; if (!a || !b) continue;
    for (const cell of col.querySelectorAll('[data-k]')) {
      const k = cell.dataset.k; if (!(b[k] > a[k])) continue; countUp(cell.querySelector('b'), a[k], b[k]); cell.classList.add('gain');
      const src = k === 'markers' ? document.querySelectorAll('.trk.pen .hex')[tileOf(was.taken + 1)] : from;
      fly(src, cell, cell.querySelector('.ico') || $('.ico-gem'));
    }
  }
  if (now.round === was.round + 1) { const m = $('.rd.cur .rmark'), tile = m?.closest('.rd'), prev = tile?.previousElementSibling; if (prev) m.animate([{ transform: `translateX(${prev.offsetLeft - tile.offsetLeft}px)` }, { transform: 'none' }], { duration: ms('--t-slide'), easing: 'cubic-bezier(.3,0,.2,1)' }); }
}
function render() {
  if (!G) { lobby(); return; }
  const acts = G.log.filter(l => !l.chat), key = JSON.stringify([G.pending, G.round, actor(G), acts.length, acts.at(-1)]); if (key !== askKey) { askKey = key; mix = {}; give = {}; site = null; sel = null; seedGood = null; if (G.pending?.type === 'build' && myTurn()) { drawerOpen = true; tab = 'sites'; } } // choosing a site opens the sites drawer
  if (!$('.table')) {
    app.innerHTML = `<div class="table"><div class="mapback" aria-hidden="true" style="background-image:url(${ART.images[1920]})"></div><div class="maplayer" aria-hidden="true"><img class="art" alt="" draggable="false" decoding="async" src="${ART.images[1920]}" style="${at([ART.x, ART.y, ART.w, ART.h])}"></div><section class="map" aria-label="City board"><div class="world"></div></section><div class="hudtop"><header class="bar"></header><nav class="who" aria-label="Rivals"></nav><div class="hudr"></div><p class="ribbon" aria-live="polite"></p><p class="flash" aria-hidden="true"></p></div><div class="pcolL"></div><div class="pcolR"></div><div class="edgetrk"></div><div class="corner"><div class="zoom"><button class="brass" data-a="zin" aria-label="Zoom in">+</button><button class="brass" data-a="zout" aria-label="Zoom out">-</button><button class="brass fit" data-a="fit">Fit</button></div><div class="acts"></div></div><aside class="side" id="panel" aria-label="Drawer"><div class="dhead"><h2></h2><button class="dclose" data-a="dclose" aria-label="Close drawer">×</button></div><div class="tabs" role="tablist"></div><div class="body"></div>${feedBox()}</aside><section class="promptcard" aria-live="polite"><div class="now"></div></section><button class="logbtn brass" data-a="dr" data-k="log" aria-label="Log and chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="#F3EAD0" stroke="#1E1710" stroke-width="1.4"/><path d="M8 8h8M8 11.5h8M8 15h5" stroke="#1E1710" stroke-width="1.4"/></svg><span class="badge" hidden></span></button><footer class="hand" aria-label="Your schemes"></footer></div>`; bindMap($('.map'));
  }
  $('.bar').innerHTML = `<h1>Floodmark</h1><button class="brass gear" data-a="rules" aria-label="Rules" title="Rules">${GEAR}</button>`;
  $('.hudr').innerHTML = `<span class="clock" aria-label="Time left this turn" hidden></span><button class="brass" data-a="drawer" aria-controls="panel" aria-expanded="${drawerOpen}">${drawerOpen ? 'Hide panel' : 'Show panel'}</button>`; tick();
  $('.pcolL').innerHTML = pcol(G.me, true); const opp = oppShown(); $('.pcolR').innerHTML = opp === null ? '' : pcol(opp, false);
  $('.acts').innerHTML = mainActs();
  $('.world').innerHTML = nodes(); $('.edgetrk').innerHTML = edgeTracks();
  $('.now').className = 'now' + (myTurn() ? ' me' : ''); $('.now').innerHTML = prompt() + prankNote();
  // The prompt card takes the right-hand column while it asks something (buttons, cards, a location's details); otherwise the ribbon says it.
  const asks = !!$('.now button, .now .cd, .now .stp') || !!sel || !!$('.now .prank');
  $('.table').className = ['table', drawerOpen ? 'open' : '', asks ? 'prompting' : '', asks && !(sel && !pend()) ? 'reserve' : '', // a location's details float over the board; a choice to make takes room from it
    ['play', 'discard'].includes(pend()?.type) ? 'handup' : '', ...['grey', 'flip', 'fog', 'wobble', 'scrawl'].filter(t => pranked(G.me, t))].join(' ');
  if (!DRAWERS[tab]) tab = 'coms';
  $('.dhead h2').textContent = DRAWERS[tab];
  $('.tabs').innerHTML = Object.entries(DRAWERS).map(([k, n]) => `<button role="tab" aria-selected="${tab === k}" data-a="tab" data-k="${k}">${n}</button>`).join('');
  $('.body').innerHTML = body(); $('.side').classList.toggle('chatting', tab === 'log'); document.title = `${myTurn() ? 'Your turn: ' : ''}${G.players[G.me].name}, Floodmark`;
  $('.who').innerHTML = G.players.map((p, i) => { if (i === G.me) return ''; const on = actor(G) === i; return `<button class="chip ${on ? 'on' : ''} ${oppShown() === i ? 'shown' : ''}" data-a="opp" data-i="${i}" ${on ? 'aria-current="true"' : ''} aria-label="Show ${esc(p.name)} in the right-hand column">${piece(i)}<span><b>${nm(i)}</b><small>${on ? 'Playing now' : room.seats[i].online ? 'Waiting' : 'Offline'}</small></span><span class="nums">${ticon('gem')}<b>${p.res.renown}</b><small>${p.crew} crew</small></span>${G.first === i ? `<span class="first" title="First player this round">1st</span>` : ''}</button>`; }).join('');
  const h2 = $('.now h2')?.textContent || '', line = asks ? '' : [...$('.now').querySelectorAll('p')].map(e => e.textContent).join(' ');
  $('.ribbon').innerHTML = `<b>${esc(h2)}</b>${G.first === G.me ? ' <span class="first" title="You are first player this round">1st</span>' : ''}${line ? `<small>${esc(line)}</small>` : ''}`;
  // Log: unread count on the left-edge button; each new line shows briefly under the ribbon.
  const lines = G.log.length; if (drawerOpen && tab === 'log') seenLog = lines; else if (lines < seenLog) seenLog = lines; unread = lines - seenLog;
  const bd = $('.logbtn .badge'); bd.hidden = !unread; bd.textContent = unread > 99 ? '99+' : unread;
  if (lines && lines !== flashT.n) { const fresh = flashT.n !== undefined, fl = $('.flash'); clearTimeout(flashT.t); flashT = { n: lines }; if (fresh) { const l = G.log.at(-1); fl.innerHTML = l.chat ? `<b>${nm(l.p)}:</b> ${esc(l.chat)}` : l.p === null ? rich(l.text) : `<b>${nm(l.p)}</b> ${rich(l.text)}`; fl.classList.add('on'); flashT.t = setTimeout(() => fl.classList.remove('on'), 4500); } }
  const who = $('.who'), lit = who.querySelector('.on'); if (lit) who.scrollLeft = lit.offsetLeft - who.offsetLeft - (who.clientWidth - lit.offsetWidth) / 2;
  $('.hand').classList.toggle('pick', ['play', 'discard'].includes(pend()?.type)); $('.hand').innerHTML = `<h3>${pend()?.type === 'play' ? 'Play one of these' : pend()?.type === 'discard' ? 'Discard one' : 'Your schemes'}</h3>${G.players[G.me].hand.map(id => schemeCard(id, `data-a="scheme" data-id="${id}"`)).join('') || '<p class="muted">None. The Bell Tower and the Back Stair let you draw one.</p>'}`;
  if (!opened) { opened = true; cam.fitted = true; } frameStage(); motion();
  document.querySelectorAll('.feedlist').forEach(e => { const end = e.scrollHeight - e.scrollTop - e.clientHeight < 60; e.innerHTML = feed(); if (end) e.scrollTop = e.scrollHeight; });
  if (G.step === 'over' && !resultsShown) { resultsShown = true; results(); } if (G.step !== 'over' && resultsShown) { resultsShown = false; dlg.close(); }
}

// ---------- input ----------
const actions = {
  rules, results, close: () => dlg.close(), start: () => send({ t: 'start' }), cover: () => send({ t: 'cover' }), lobby: () => send({ t: 'lobby' }), color: d => send({ t: 'color', color: +d.i }), remove: d => send({ t: 'remove', seat: +d.i }),
  invite: async () => { const u = location.origin + '/?room=' + room.code; try { await navigator.clipboard.writeText(u); toast('Invite link copied'); } catch { toast(u); } },
  zin: () => centre(ZOOM.step), zout: () => centre(1 / ZOOM.step), fit: () => fit(true), drawer: () => { drawerOpen = !drawerOpen; render(); }, tab: d => { tab = d.k; render(); $('.body').scrollTop = 0; },
  dr: d => { if (drawerOpen && tab === d.k) drawerOpen = false; else { drawerOpen = true; tab = d.k; } render(); $('.body').scrollTop = 0; if (tab === 'log') { const f = $('.feedlist'); f.scrollTop = f.scrollHeight; } }, dclose: () => { drawerOpen = false; render(); },
  spot: d => { const q = pend(); if (q) { if (targetable(d.id)) move(q.type === 'seed' ? { spot: d.id, good: seedGood } : { spot: d.id }); else if (q.type === 'seed' && !seedGood) toast('Choose an adventurer first'); return; } sel = sel === d.id ? null : d.id; render(); },
  scheme: d => {
    if (pend()?.type === 'discard') { move({ card: d.id }); return; }
    const play = pend()?.type === 'play';
    if (play && matchMedia('(min-width:1101px) and (min-height:701px)').matches) { move({ card: d.id }); return; } // full text is already visible
    dlg.innerHTML = `<h2>${play ? 'Play this scheme?' : 'Your scheme'}</h2>${schemeCard(d.id)}<div class="row" style="margin-top:14px">${play ? `<button class="btn go" data-a="card" data-id="${d.id}">Play scheme</button>` : ''}<button class="btn" data-a="close">Close</button></div>${play ? '' : '<p class="muted" style="margin-top:10px">Send a crew to a Whisper Harbour berth to play a scheme.</p>'}`; dlg.showModal();
  },
  opp: d => { oppView = +d.i; drawerOpen = true; tab = 'offers'; render(); },
  place: () => move({ spot: sel }), unsel: () => { sel = null; render(); }, skip: () => move({ skip: true }),
  site: d => { site = site === +d.i ? null : +d.i; render(); },
  plot: d => { if (pend()?.type !== 'build') { toast("Build here from the Surveyors' Office"); return; } if (site === null) { toast('Choose a site first'); return; } move({ index: site, plot: d.id }); },
  option: d => move({ option: +d.i }), seed: d => { seedGood = d.k; render(); },
  index: d => move({ index: +d.i }), card: d => { if (dlg.open) dlg.close(); move({ card: d.id }); }, target: d => move({ target: +d.i }),
  mix: d => { const o = d.w === 'give' ? give : mix; o[d.k] = Math.max(0, (o[d.k] || 0) + +d.d); if (d.w === 'give' && total(mix) > total(give)) mix = {}; render(); },
  ok: () => move(pend().type === 'swap' ? { give, goods: mix } : { goods: mix }),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { e.preventDefault(); actions[b.dataset.a](b.dataset); } });
// Drawers close on Escape or a click outside them (not on a button that opens one).
document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawerOpen && !dlg.open) { drawerOpen = false; render(); } });
document.addEventListener('pointerdown', e => { if (drawerOpen && G && !e.target.closest('.side,[data-a="dr"],[data-a="drawer"],[data-a="opp"],[data-a="tab"],dialog')) { drawerOpen = false; render(); } });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; if (f.matches('.chat')) { const t = f.elements.text; if (t.value.trim()) { send({ t: 'chat', text: t.value }); if (ws?.readyState === 1) t.value = ''; } return; }
  const name = f.elements.name.value; store.set('name', name); if (e.submitter?.value !== 'create') { const code = f.elements.code.value.trim().toUpperCase(), token = store.get('seat.' + code); if (!code) { toast('Enter a room code, or create a new room'); return; } send(token ? { t: 'resume', code, token } : { t: 'join', code, name }); } else send({ t: 'create', name }); });
document.addEventListener('change', e => { const f = e.target.closest('#opts'); if (f) send({ t: 'options', opts: readOpts(f) }); });
connect();
