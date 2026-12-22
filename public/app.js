import { GOODS, TRADES, LEVELS, MODULES, SPOTS, PLOTS, PLOT_TERMS, COMMISSIONS, SITES, SCHEMES, PATRONS, DIVE, NICKNAMES, FERRY, describe, describePerk, describePatron, list } from '/shared/data.js';
import { spotInfo, whyNot, capacity, canPay, flooded, ferryCost, buildCost, plotTerms, scorePlayer, actor, canComplete, playsScheme } from '/shared/engine.js';

const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get(k) { try { return JSON.parse(localStorage.getItem('floodmark.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('floodmark.' + k, JSON.stringify(v)); } catch { /* storage may be blocked */ } } };
let ws, room = null, G = null, tab = 'mine', sel = null, mix = {}, give = {}, site = null, askKey = '', opened = false, resultsShown = false;

// ---------- icons: every good has its own silhouette as well as its own colour ----------
const SHAPES = {
  timber: '<path d="M2 6l12-3 4 2v5L6 14l-4-3z" fill="#a8641f" stroke="#14262e"/><path d="M2 6l4 3v5M6 9l12-4" stroke="#14262e" fill="none"/>',
  brass: '<circle cx="10" cy="10" r="6.5" fill="none" stroke="#14262e" stroke-width="5.5"/><circle cx="10" cy="10" r="6.5" fill="none" stroke="#e0aa1c" stroke-width="3.4"/>',
  glass: '<path d="M8 2h4v5l4 4v7H4v-7l4-4z" fill="#58c0b4" stroke="#14262e"/>',
  ink: '<path d="M10 2c4 5 6 7.500 6 10.500a6 6 0 0 1-12 0C4 9.500 6 7 10 2z" fill="#6a4bb0" stroke="#14262e"/>',
  coin: '<circle cx="10" cy="10" r="8" fill="#dfe3e2" stroke="#14262e"/><path d="M10 5v10M7 7.500h6M7 12.500h6" stroke="#14262e" fill="none"/>',
  renown: '<path d="M4 2h12v16l-6-4-6 4z" fill="#b5124f" stroke="#14262e"/>',
  any: '<rect x="3" y="3" width="14" height="14" fill="#fff" stroke="#14262e" stroke-dasharray="3 2"/><path d="M10 6v8M6 10h8" stroke="#14262e"/>',
  marker: '<path d="M10 2l8 15H2z" fill="#14262e"/><path d="M10 7v5M10 14v1.500" stroke="#fff"/>',
};
const LABEL = { any: 'goods of your choice', coin: 'coins', renown: 'renown', marker: 'markers' };
const icon = (k, n = '') => `<span class="i">${n}<svg viewBox="0 0 20 20" role="img" aria-label="${LABEL[k] || k}"><title>${LABEL[k] || k}</title>${SHAPES[k]}</svg></span>`;
const rich = t => esc(t).replace(/\{(\d+) (\w+)\}/g, (_, n, k) => icon(k, n));
const COLORS = ['#c8371b', '#1c66b8', '#2c7d3d', '#e8b11a', '#7c3a93', '#20292e'];
const PIECES = ['<circle cx="12" cy="12" r="10"/>', '<rect x="2.500" y="2.500" width="19" height="19"/>', '<path d="M12 1l11 21H1z"/>', '<path d="M12 1l11 11-11 11L1 12z"/>', '<path d="M7 2h10l6 10-6 10H7L1 12z"/>', '<path d="M8 1h8v7h7v8h-7v7H8v-7H1V8h7z"/>'];
// Pranks only change what is drawn, never what is legal.
const pranked = (i, type) => G?.pranks.some(x => x.on === i && x.type === type);
const nm = i => (pranked(i, 'name') ? NICKNAMES[i] + ' ' : '') + esc(G.players[i].name);
const GOOSE = '<path d="M3 13c2-1 4-1 6-1V6c0-4 6-5 7-1l5 2-5 1v4c4 3 2 9-4 9H9c-4 0-6-4-6-8z"/><circle cx="13.500" cy="5" r=".9" fill="#fff" stroke="none"/>';
const eel = id => ['Eel', 'More Eels', 'Eel Annexe', 'Regrettable Eel', 'Eel (Large)', 'House of Eels', 'Probably an Eel', 'Eel Street', 'Saint Eel'][[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 9];
const spotName = (id, s) => id && pranked(G.me, 'eels') ? eel(id) : esc(s.name);
const piece = i => `<svg class="pc ${pranked(i, 'spin') ? 'spin' : ''} ${pranked(i, 'tiny') ? 'tiny' : ''}" viewBox="0 0 24 24" role="img" aria-label="${esc(G ? G.players[i].name : room.seats[i].name)}" fill="${COLORS[i]}" stroke="#fff" stroke-width="1.500">${pranked(i, 'goose') ? GOOSE : PIECES[i]}</svg>`;

// ---------- connection ----------
let retry = 0, toastTimer;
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
    if (m.t === 'room') { const fresh = !G && m.game, was = G?.log.filter(l => l.chat).length ?? null; room = m; G = m.game; if (fresh) { opened = false; resultsShown = false; } render(); const said = G?.log.filter(l => l.chat) || [], c = said.at(-1); if (was !== null && said.length > was && c.p !== G.me && ![...document.querySelectorAll('.feed')].some(x => x.offsetParent)) toast(`${G.players[c.p].name}: ${c.chat}`); }
  };
}

// ---------- entry and lobby ----------
const contour = (y, a, s) => { let d = `M-20 ${y}`; for (let x = 0; x <= 2020; x += 40) d += ` L${x} ${(y + Math.sin(x / 210 + s) * a + Math.sin(x / 83 + s * 2) * a * .35).toFixed(1)}`; return d; };
const coverArt = () => `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${Array.from({ length: 17 }, (_, i) => `<path d="${contour(90 + i * 56, 34 - i, i * .33)} V1100 H-20Z" fill="${['#f0e4bd', '#e6d6a5', '#d8dcc0', '#a9d3df', '#7fb6c8', '#4d8ba1', '#2f6679', '#214d5e', '#16323f'][Math.min(8, Math.floor(i / 1.6))]}" stroke="#14262e" stroke-opacity=".35"/>`).join('')}</svg>`;
const optRow = (k, title, text, on, dis) => `<label class="opt"><input type="checkbox" name="${k}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}><div><b>${title}</b><span>${text}</span></div></label>`;
const optRows = (o, dis) => Object.entries(MODULES).map(([k, m]) => optRow(k, m.name, m.text, o[k], dis)).join('') + optRow('tide', 'Tides', 'Each round the water can flood lower parts of the map. Off by default.', o.tide, dis) + optRow('sixth', 'Sixth seat', 'Raises the limit from five players to six.', o.sixth, dis) + optRow('long', 'Long season', 'Ten rounds instead of eight, with another crew for the last two.', o.long, dis);
const readOpts = f => Object.fromEntries(['vaults', 'market', 'tide', 'sixth', 'long'].map(k => [k, f.elements[k].checked]));
const frame = html => { app.innerHTML = `<div class="door"><div class="cover">${coverArt()}<div><h1>Floodmark</h1><p>The city sinks a little every year. Your house intends to own what is left.</p></div></div><div class="desk">${html}</div></div>`; };
function door() {
  document.title = 'Floodmark'; const code = new URLSearchParams(location.search).get('room') || '', name = esc(store.get('name') || '');
  frame(`<form id="join"><h2>Join a room</h2><div class="row" style="margin-top:12px;flex-wrap:nowrap;align-items:flex-end"><label class="f" style="flex:2">Your name<input type="text" name="name" maxlength="18" required value="${name}" autocomplete="nickname"></label><label class="f" style="flex:1">Room code<input type="text" name="code" maxlength="4" required value="${esc(code)}" autocapitalize="characters" autocomplete="off"></label></div><p style="margin-top:12px"><button class="btn go">Join room</button></p></form>
  <form id="create"><h2>Create a room</h2><label class="f" style="margin:12px 0">Your name<input type="text" name="name" maxlength="18" required value="${name}" autocomplete="nickname"></label>${optRows({})}<p style="margin-top:12px"><button class="btn go">Create room</button></p></form><p><button class="btn" data-a="rules">How to play</button></p>`);
}
function lobby() {
  document.title = 'Floodmark: room ' + room.code; const host = room.me === room.host, n = room.seats.length;
  frame(`<div><p>Room code</p><p class="code">${room.code}</p><p style="margin-top:10px"><button class="btn" data-a="invite">Copy invite link</button></p></div>
  <div><h2>Players</h2>${room.seats.map((s, i) => `<div class="seat">${piece(i)}<b>${esc(s.name)}${i === room.me ? ' (you)' : ''}</b><span class="muted">${i === room.host ? 'Host' : s.online ? 'Ready' : 'Offline'}</span>${host && i !== room.me ? `<button class="btn" data-a="remove" data-i="${i}" aria-label="Remove ${esc(s.name)}">Remove</button>` : ''}</div>`).join('')}</div>
  <form id="opts"><h2>Modules</h2>${optRows(room.opts, !host)}</form>
  <div class="row">${host ? `<button class="btn go" data-a="start" ${n < 2 ? 'disabled' : ''}>Start game</button>${n < 2 ? '<span class="muted">Needs at least two players</span>' : ''}` : '<span class="muted">The host starts the game</span>'}<button class="btn" data-a="rules">How to play</button></div>`);
}

// ---------- map ----------
const cam = { x: 0, y: 0, k: 1 };
function applyCam(ease) {
  const m = $('.map'), w = $('.world'); if (!m) return; const W = m.clientWidth, H = m.clientHeight, a = 2000 * cam.k, b = 1090 * cam.k;
  cam.x = a < W ? (W - a) / 2 : Math.min(60, Math.max(W - a - 180, cam.x)); cam.y = b < H ? (H - b) / 2 : Math.min(60, Math.max(H - b - 120, cam.y));
  w.classList.toggle('ease', !!ease); w.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.k})`; w.style.setProperty('--k', cam.k);
}
function zoomAt(px, py, f, ease) { const k = Math.min(2.2, Math.max(.16, cam.k * f)); cam.x = px - (px - cam.x) * k / cam.k; cam.y = py - (py - cam.y) * k / cam.k; cam.k = k; applyCam(ease); }
function fit(ease) { // without a side module there is only open water there, so frame the city itself
  const m = $('.map'), x0 = G.opts.market ? 30 : 320, x1 = G.opts.vaults ? 1970 : 1690;
  const small = m.clientWidth < 600; cam.k = Math.max(small ? .34 : .2, Math.min(m.clientWidth / (x1 - x0), m.clientHeight / 1050)); cam.x = m.clientWidth / 2 - (x0 + x1) / 2 * cam.k; cam.y = m.clientHeight / 2 - 535 * cam.k; applyCam(ease);
}
const centre = f => { const m = $('.map'); zoomAt(m.clientWidth / 2, m.clientHeight / 2, f, true); };
let dragged = false;
function bindMap(m) {
  const pts = new Map(); let gap = 0;
  m.addEventListener('pointerdown', e => { if (e.target.closest('.zoom')) return; if (!pts.size) dragged = false; pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); gap = 0; });
  m.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!dragged && pts.size === 1 && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 7) return;
    if (!dragged) { dragged = true; m.classList.add('drag'); } p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1) { cam.x += dx; cam.y += dy; applyCam(); }
    else { const [a, b] = [...pts.values()], r = m.getBoundingClientRect(), d = Math.hypot(a.x - b.x, a.y - b.y); cam.x += dx / 2; cam.y += dy / 2; if (gap) zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / gap); gap = d; }
  });
  const up = e => { pts.delete(e.pointerId); gap = 0; if (!pts.size) m.classList.remove('drag'); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  m.addEventListener('click', e => { if (dragged && !e.target.closest('.zoom')) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
  m.addEventListener('wheel', e => { e.preventDefault(); const r = m.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.deltaMode ? .04 : .0014))); }, { passive: false });
  new ResizeObserver(() => applyCam()).observe(m);
}
function chart() {
  const t = G.tides[G.round - 1], land = (y, s) => `${contour(y, 13, s)} V-700 H-20Z`; let roofs = '', seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // small blocks of houses in the gaps between locations
  for (let i = 0; i < 480; i++) { const x = 310 + r() * 1390, y = -480 + r() * 1440, w = 10 + r() * 20, h = 8 + r() * 13; roofs += `<rect x="${x | 0}" y="${y | 0}" width="${w | 0}" height="${h | 0}" transform="rotate(${(r() * 24 - 12) | 0} ${x | 0} ${y | 0})"/>`; }
  let depths = ''; for (let i = 0; i < 90; i++) { const left = i % 3, x = left === 0 ? 20 + r() * 260 : left === 1 ? 1725 + r() * 255 : 20 + r() * 1960, y = left === 2 ? 1030 + r() * 50 : 40 + r() * 1030; if ((y > 262 && y < 325) || (y > 1025 && x > 740 && x < 1260)) continue; depths += `<text x="${x | 0}" y="${y | 0}">${2 + r() * 17 | 0}</text>`; }
  const isl = 'M322 -700 L322 -20 C300 120 334 260 306 400 S330 640 312 760 S322 960 420 1010 S900 1034 1180 1014 S1640 1030 1688 930 S1694 700 1706 560 S1682 240 1700 100 L1690 -20 L1690 -700Z';
  return `<svg viewBox="0 0 2000 1090" aria-hidden="true"><defs><clipPath id="isl"><path d="${isl}"/></clipPath><path id="c1" d="${contour(356, 13, .4)}"/><path id="c2" d="${contour(694, 13, 1.7)}"/></defs>
  <rect width="2000" height="1090" fill="#cfe5ea"/><path d="${isl}" fill="none" stroke="#b7d8e1" stroke-width="70"/><path d="${isl}" fill="none" stroke="#9ec9d6" stroke-width="30"/>
  <g clip-path="url(#isl)"><rect y="-700" width="2000" height="1790" fill="#dcd3a6"/><path d="${land(694, 1.7)}" fill="#ebdfb4"/><path d="${land(356, .4)}" fill="#f6ebc8"/><g fill="#c5b98a" fill-opacity=".6" stroke="#8f8559" stroke-opacity=".5">${roofs}</g>
  <path class="water" d="${contour(694, 13, 1.7)} V1100 H-20Z" fill="#86c0d1" opacity="${t >= 1 ? .86 : 0}"/><path class="water" d="${contour(356, 13, .4)} V1100 H-20Z" fill="#86c0d1" opacity="${t >= 2 ? .8 : 0}"/>
  ${G.opts.tide ? `<g fill="none" stroke="#b5124f" stroke-width="2.500" stroke-dasharray="16 7"><use href="#c1"/><use href="#c2"/></g>` : ''}<g fill="none" stroke="#5e5a3c" stroke-opacity=".35">${[176, 268, 470, 600, 800, 900].map((y, i) => `<path d="${contour(y, 12, i)}"/>`).join('')}</g></g>
  <path d="${isl}" fill="none" stroke="#14262e" stroke-width="2.500"/><g font-family="News,serif" font-style="italic" font-size="19" fill="#4b7c8c">${depths}</g>
  ${G.opts.tide ? `<g font-family="News,serif" font-style="italic" font-weight="600" font-size="24" fill="#8f0c3d"><text dy="-9"><textPath href="#c1" startOffset="355">Flood tide reaches here</textPath></text><text dy="-9"><textPath href="#c2" startOffset="960">High water reaches here</textPath></text></g>` : ''}
  <g font-family="News,serif" font-style="italic" font-weight="600" fill="#2f6679"><text x="1000" y="1072" text-anchor="middle" font-size="42" letter-spacing="14">The Slow Sea</text>${G.opts.market ? '<text x="152" y="306" text-anchor="middle" font-size="27">Brackwater Market</text>' : ''}${G.opts.vaults ? '<text x="1848" y="306" text-anchor="middle" font-size="27">Drowned Vaults</text>' : ''}</g></svg>`;
}
const myTurn = () => actor(G) === G.me, placing = () => myTurn() && !G.pending, pend = () => myTurn() ? G.pending : null;
function targetable(id) { const q = pend(); return placing() ? !whyNot(G, G.me, id) : q && ['block', 'copy', 'retrieve'].includes(q.type) && q.targets.includes(id); }
function nodes() {
  const q = pend(); let h = '';
  for (const [id, base] of [...Object.entries(SPOTS), ...Object.entries(PLOTS)]) {
    const s = spotInfo(G, id), pos = `left:${base.x}px;top:${base.y}px`;
    if (!s) { if (base.module) continue; const t = plotTerms(G, id), can = q?.type === 'build' && site !== null && buildCost(G, G.siteRow[site], id, q.off) <= G.players[G.me].res.coin;
      h += `<button class="node plot ${can ? 'can' : ''}" style="${pos}" data-a="plot" data-id="${id}"><span class="n">Empty plot</span>${G.opts.tide ? `<span>${LEVELS[base.level]} ground</span>` : ''}<span>${icon('renown', '+' + t.renown)} ${t.coin ? icon('coin', '-' + t.coin) : ''}</span></button>`; continue; }
    const occ = G.occ[id] || [], shut = G.blocked.includes(id), wet = flooded(G, s), next = s.berths[Math.min(occ.length, s.berths.length - 1)], cap = capacity(G, s);
    const text = id === 'wreck' ? (Object.keys(G.wreck).length ? `Holds ${list(G.wreck)}` : 'Stripped bare') : describe(next);
    h += `<button class="node ${wet ? 'wet' : ''} ${shut ? 'shut' : ''} ${targetable(id) ? 'can' : myTurn() ? 'no' : ''} ${sel === id ? 'sel' : ''}" style="${pos}" data-a="spot" data-id="${id}"><span class="n">${spotName(id, s)}</span><span class="t">${shut ? 'Closed this round' : rich(text)}</span><span class="slots">${occ.map(piece).join('')}${s.open ? '' : '<span class="slot"></span>'.repeat(Math.max(0, cap - occ.length))}${s.owner !== undefined ? `<span class="own">Owner ${piece(s.owner)}</span>` : wet ? `<span class="own">Ferry ${icon('coin', FERRY)}</span>` : ''}</span></button>`;
  }
  if (sel && placing() && !whyNot(G, G.me, sel)) { const s = SPOTS[sel] || PLOTS[sel]; h += `<button class="btn go sendit" style="left:${s.x}px;top:${s.y + 60}px" data-a="place">Send crew</button>`; }
  return h;
}

// ---------- cards ----------
const comCard = (id, attr = '', can = false) => { const c = COMMISSIONS[id], el = attr ? 'button' : 'div'; return `<${el} class="cd ${can ? 'can' : ''}" ${attr}><span class="h"><b>${esc(c.name)}</b>${icon('renown', c.renown)}</span><span class="tr ${c.trade || 'due'}">${c.summons ? 'Summons, complete this first' : TRADES[c.trade]}</span> <span>${rich(list(c.cost))}</span>${c.reward.length || c.perk ? `<br><small>${rich(describe(c.reward) + describePerk(c.perk))}</small>` : ''}</${el}>`; };
const siteCard = (id, attr = '', on = false) => { const s = SITES[id], el = attr ? 'button' : 'div'; return `<${el} class="cd ${on ? 'can' : ''}" ${attr}><span class="h"><b>${esc(s.name)}</b>${icon('coin', s.cost)}</span><span>${rich(describe(s.ops))}</span><br><small>Owner gains ${rich(list(s.toll))} when a rival visits.</small></${el}>`; };
const schemeCard = (id, attr = '') => { const s = SCHEMES[id], el = attr ? 'button' : 'div'; return `<${el} class="cd" ${attr}><b>${esc(s.name)}</b><br><span>${rich(describe(s.ops))}</span></${el}>`; };
const resRow = p => `<div class="res">${[...GOODS, 'coin', 'renown'].map(k => icon(k, p.res[k])).join('')}${G.opts.market ? icon('marker', p.markers) : ''}</div>`;
const stepper = (kind, o, max, left) => GOODS.map(k => `<div class="step"><span>${icon(k)} ${k[0].toUpperCase() + k.slice(1)}</span><button class="btn" data-a="mix" data-k="${k}" data-w="${kind}" data-d="-1" aria-label="Less ${k}" ${o[k] ? '' : 'disabled'}>-</button><output>${o[k] || 0}</output><button class="btn" data-a="mix" data-k="${k}" data-w="${kind}" data-d="1" aria-label="More ${k}" ${left > 0 && (o[k] || 0) < (max?.[k] ?? 99) ? '' : 'disabled'}>+</button></div>`).join('');
const total = o => Object.values(o).reduce((a, b) => a + b, 0);
const WAIT = { any: 'choosing goods', payAny: 'choosing goods to pay', com: 'choosing a commission', play: 'choosing a scheme', build: 'choosing a site', steal: 'choosing a rival', giveMark: 'choosing a rival', stealScheme: 'choosing a rival', summon: 'choosing who to summon', prank: 'planning something', duel: 'choosing an opponent', retrieve: 'taking back a crew', block: 'choosing a location', copy: 'choosing a location', tide: 'watching the tide', finish: 'reviewing commissions', swap: 'swapping goods', dive: 'on a dive' };

function diveView(seen) { return `<div class="row">${seen.map(i => DIVE[i].hazard ? `<span class="cd can" style="width:auto;margin:0">${DIVE[i].hazard}</span>` : `<span class="cd" style="width:auto;margin:0">${rich(list(DIVE[i].gain))}</span>`).join('')}</div>`; }
function prompt() {
  const a = actor(G), me = G.players[G.me], q = pend(), skip = q?.optional ? '<div class="row"><button class="btn" data-a="skip">Skip</button></div>' : '';
  if (a === null) return `<h2>${G.winners.map(i => nm(i)).join(' and ')} won</h2><div class="row"><button class="btn go" data-a="results">See the scores</button>${room.me === room.host ? '<button class="btn" data-a="start">Play again</button>' : ''}</div>`;
  if (a !== G.me) {
    const w = room.seats[a], dv = G.pending?.type === 'dive' ? diveView(G.pending.seen) : '';
    return `<h2>${esc(w.name)} is ${G.pending ? WAIT[G.pending.type] : 'placing a crew'}</h2>${dv}${sel ? spotDetail() : ''}${w.online ? '' : `<p class="muted">${esc(w.name)} is offline.</p>${room.me === room.host ? '<div class="row"><button class="btn" data-a="cover">Play one step for them</button></div>' : ''}`}`;
  }
  if (!q) return sel ? spotDetail() : `<h2>Place a ${G.recalling ? 'recalled ' : ''}crew</h2><p>${me.crew} ${G.recalling ? 'to place. Scheme locations are now closed' : 'left this round'}. Click a location outlined in magenta, then "Send crew".</p>`;
  const left = q.n - total(mix);
  switch (q.type) {
    case 'any': return `<h2>Choose ${q.n} good${q.n > 1 ? 's' : ''}</h2>${stepper('mix', mix, null, left)}<div class="row"><button class="btn go" data-a="ok" ${left ? 'disabled' : ''}>Take goods</button></div>`;
    case 'payAny': return `<h2>Pay ${q.n} good${q.n > 1 ? 's' : ''}</h2>${stepper('mix', mix, me.res, left)}<div class="row"><button class="btn go" data-a="ok" ${left ? 'disabled' : ''}>Pay goods</button></div>`;
    case 'swap': { const g = total(give), l = g - total(mix); return `<h2>Swap up to ${q.n} goods</h2><b>Give</b>${stepper('give', give, me.res, q.n - g)}<b>Receive</b>${stepper('mix', mix, null, l)}<div class="row"><button class="btn go" data-a="ok" ${g && !l ? '' : 'disabled'}>Swap goods</button><button class="btn" data-a="skip">Skip</button></div>`; }
    case 'com': return `<h2>Take a commission${q.left > 1 ? ` (${q.left} to take)` : ''}</h2>${G.comRow.map((id, i) => comCard(id, `data-a="index" data-i="${i}"`)).join('')}`;
    case 'play': return '<h2>Play a scheme</h2><p>Choose one from the bar at the bottom.</p>';
    case 'finish': return `<h2>Complete a commission?</h2>${canComplete(G, G.me).map(id => comCard(id, `data-a="card" data-id="${id}"`, true)).join('')}${skip}`;
    case 'build': return `<h2>${site === null ? 'Choose a site to build' : 'Now pick an empty plot on the map'}</h2>${q.off ? `<p>${q.off} coins off.</p>` : ''}${site === null ? '<p class="wide">Pick one from the left sidebar.</p>' : ''}<div class="narrow">${siteRow()}</div>${skip}`;
    case 'steal': case 'giveMark': case 'stealScheme': case 'summon': case 'prank': case 'duel': return `<h2>${{ summon: 'Who gets the summons?', prank: 'Choose your victim', duel: 'Choose an opponent' }[q.type] || 'Choose a rival'}</h2>${q.type === 'summon' ? comCard(q.card) : ''}<div class="row">${q.targets.map(i => `<button class="btn" data-a="target" data-i="${i}">${nm(i)}</button>`).join('')}</div>`;
    case 'block': return `<h2>Close a location</h2><p>Pick an empty location on the map.</p>`;
    case 'retrieve': return `<h2>Take back a crew</h2><p>Pick a location outlined in magenta. You can place that crew again.</p>`;
    case 'copy': return `<h2>Use an occupied location</h2><p>Pick one outlined in magenta.</p>`;
    case 'tide': { const t = G.tides[G.round]; return `<h2>Shift the next tide?</h2><p>Forecast: ${TIDE[t]}</p><div class="row"><button class="btn" data-a="shift" data-i="-1" ${t ? '' : 'disabled'}>Lower it</button><button class="btn" data-a="shift" data-i="1" ${t < 2 ? '' : 'disabled'}>Raise it</button><button class="btn" data-a="skip">Leave it</button></div>`; }
    case 'dive': return `<h2>Go deeper?</h2><p>A second hazard loses the whole haul. 5 of the 22 dive cards are hazards.</p>${diveView(q.seen)}<div class="row"><button class="btn go" data-a="more">Go deeper</button><button class="btn" data-a="stop">Surface with the haul</button></div>`;
  }
}
const TIDE = ['Low water, nothing floods', 'High water, Low ground floods', 'Flood tide, Low and Middle ground flood'];
function spotDetail() {
  const s = spotInfo(G, sel); if (!s) { sel = null; return ''; } const occ = G.occ[sel] || [], why = placing() ? whyNot(G, G.me, sel) : null, wet = flooded(G, s), fare = ferryCost(G, G.me, s), same = s.berths.every(b => b === s.berths[0]);
  return `<h2>${spotName(sel, s)}</h2><p class="muted">${G.opts.tide ? LEVELS[s.level] + (s.level < 4 ? ' ground. ' : ', never floods. ') : ''}${s.owner !== undefined ? `Owned by ${nm(s.owner)} (gains ${rich(list(s.toll))} when a rival visits)` : ''}</p>${same ? `<p>${rich(describe(s.berths[0]))}</p>` : s.berths.map((b, i) => `<p>${i < occ.length ? '<s>' : ''}Visitor ${i + 1}: ${rich(describe(b))}${i < occ.length ? '</s>' : ''}</p>`).join('')}${playsScheme(s) ? '<p>This crew is placed again after everyone has finished placing.</p>' : ''}${wet ? `<p>Flooded: ${fare ? `the ferry costs ${icon('coin', fare)}, and` : 'your ferry is free, and'} you gain ${icon('any', 1)} extra.</p>` : ''}${placing() ? `<div class="row"><button class="btn go" data-a="place" ${why ? 'disabled' : ''}>Send crew</button><button class="btn" data-a="unsel">Back</button>${why ? `<span>${esc(why)}</span>` : ''}</div>` : '<div class="row"><button class="btn" data-a="unsel">Close</button></div>'}`;
}
const siteRow = () => { const b = pend()?.type === 'build'; return G.siteRow.map((id, i) => siteCard(id, b ? `data-a="site" data-i="${i}"` : '', b && site === i)).join(''); };
const feedBox = () => '<section class="feed"><h3>Log and chat</h3><div class="feedlist log"></div><form class="chat"><input type="text" name="text" maxlength="240" placeholder="Message" aria-label="Message" autocomplete="off"><button class="btn">Send</button></form></section>';
const feed = () => G.log.map(l => l.chat ? `<p class="say"><b>${nm(l.p)}:</b> ${esc(l.chat)}</p>` : l.p === null ? `<p class="r">${rich(l.text)}</p>` : `<p><b>${nm(l.p)}</b> ${rich(l.text)}</p>`).join('');
function body() {
  const me = G.players[G.me];
  if (tab === 'mine') { const pa = PATRONS[me.patron], sc = scorePlayer(G, G.me); const ok = canComplete(G, G.me); return `${resRow(me)}<h3>Commissions in hand</h3>${me.coms.map(id => comCard(id, '', ok.includes(id))).join('') || '<p class="muted">None. Visit the Commission Hall to take one.</p>'}<h3>Your patron (secret)</h3><div class="cd"><b>${esc(pa.name)}</b> <span class="muted">${esc(pa.line)}</span><br>${rich(describePatron(pa))}<br><small>If the game ended now you would score ${sc.total}, with ${sc.patron} from your patron.</small></div><h3>Completed</h3>${me.done.map(id => comCard(id)).join('') || '<p class="muted">Nothing yet.</p>'}`; }
  if (tab === 'offers') return `<h3>Commissions on offer</h3>${G.comRow.map(id => comCard(id)).join('')}<div class="narrow"><h3>Sites to build</h3>${G.siteRow.map(id => siteCard(id)).join('')}</div>`;
  if (tab === 'rivals') return G.players.map((p, i) => `<div class="pl ${actor(G) === i ? 'on' : ''}"><div class="h">${piece(i)}<b>${nm(i)}</b><span class="muted">House ${p.house}${room.seats[i].online ? '' : ', offline'}</span></div>${resRow(p)}<p>${p.crew} crew left, ${p.handCount} scheme${p.handCount === 1 ? '' : 's'}, ${p.done.length} completed</p>${p.coms.length ? `<small>Working on: ${p.coms.map(id => esc(COMMISSIONS[id].name)).join(', ')}</small>` : ''}${p.done.length ? `<br><small>Completed: ${p.done.map(id => `<span class="tr ${COMMISSIONS[id].trade}">${esc(COMMISSIONS[id].name)}</span>`).join(' ')}</small>` : ''}</div>`).join('');
  return '';
}
function results() {
  const o = G.players.map((_, i) => i).sort((a, b) => G.results[b].total - G.results[a].total);
  dlg.innerHTML = `<h2>${G.winners.map(i => nm(i)).join(' and ')} won</h2>${o.map(i => { const r = G.results[i], pa = PATRONS[G.players[i].patron]; return `<div class="sc"><div class="h">${piece(i)}<b>${nm(i)}</b><b>${r.total}</b></div><p>Renown ${r.renown}, patron ${r.patron}, goods ${r.goods}, coins ${r.coins}${G.opts.market ? `, markers ${r.markers}` : ''}</p><p class="muted">Served ${esc(pa.name)}: ${rich(describePatron(pa))}</p></div>`; }).join('')}<div class="row" style="margin-top:16px"><button class="btn go" data-a="close">Close</button></div>`;
  if (!dlg.open) dlg.showModal();
}
function rules() {
  dlg.innerHTML = `<h2>How to play</h2><p>Score the most renown over eight rounds (ten in a long season).</p>
  <h3>Your turn</h3><p>Send one crew to a location with a free berth and take what it offers. You may then complete one commission by paying its cost. Play passes round the table until every crew is placed.</p>
  <h3>Tides (option)</h3><p>Each round the tide is at one of three heights. The next round's height is always forecast.</p><ul><li>High water floods Low ground. A flood tide also covers Middle ground.</li><li>A flooded location needs a ferry costing ${FERRY} coins, but whoever goes there gains one extra good of their choice.</li></ul>
  <h3>Building</h3><p>The Surveyors' Office lets you put a site on an empty plot. You gain a toll whenever a rival uses it. Each building earns ${icon('renown', 3)}. With tides on, it depends on the ground:</p><ul>${[1, 2, 3].map(l => `<li>${LEVELS[l]} ground: gain ${icon('renown', PLOT_TERMS[l].renown)}${PLOT_TERMS[l].coin ? `, pay ${icon('coin', PLOT_TERMS[l].coin)} extra` : ''}</li>`).join('')}</ul>
  <h3>Schemes and patron</h3><p>Schemes are secret cards, played at Whisper Bridge. Once every crew is placed, the crews that played schemes are recalled in order and placed again somewhere else.</p><p>A summons is a commission a rival forces on you. You must complete it before any other. Pranks change how things look, never the rules. Your patron is a secret goal scored at the end.</p>
  <h3>Final scoring</h3><p>Renown, plus your patron, plus 1 for every 3 goods and 1 for every 3 coins. Ties go to whoever completed more commissions.</p>
  <h3>${MODULES.vaults.name}</h3><p>On a dive you reveal cards one at a time and stop when you like. A second hazard loses the haul and leaves you 1 coin. The wreck gains goods every round until somebody strips it.</p>
  <h3>${MODULES.market.name}</h3><p>Markers cost renown at the end: 1 for the first, 2 for the second, 3 for the third, and so on.</p>
  <h3>Icons</h3><p class="row">${Object.keys(SHAPES).map(k => `<span>${icon(k)} ${LABEL[k] || k}</span>`).join('')}</p><div class="row" style="margin-top:16px"><button class="btn go" data-a="close">Close</button></div>`;
  if (!dlg.open) dlg.showModal();
}

function prankNote() { // always say why the screen looks wrong
  const mine = G.pranks.filter(x => x.on === G.me); if (!mine.length || G.step === 'over') return '';
  return `<p class="prank">${mine.map(x => `Pranked by ${nm(x.by)}: ${{ spin: 'your pieces spin', goose: 'your pieces are geese', tiny: 'your pieces are tiny', name: `you are now ${nm(G.me)}`, grey: 'you see no colour', flip: 'locations are upside down', eels: 'every location is eels', fog: 'there is fog on your map', wobble: 'your map will not hold still', scrawl: 'everything is badly handwritten' }[x.type]}${x.left ? ` (${x.left} turn${x.left > 1 ? 's' : ''} left)` : ''}`).join('<br>')}</p>`;
}
function render() {
  if (!G) { lobby(); return; }
  const acts = G.log.filter(l => !l.chat), key = JSON.stringify([G.pending, G.round, actor(G), acts.length, acts.at(-1)]); if (key !== askKey) { askKey = key; mix = {}; give = {}; site = null; sel = null; }
  if (!$('.table')) {
    app.innerHTML = `<div class="table"><header class="bar"></header><nav class="who" aria-label="Players"></nav><aside class="left"><div class="lsites"></div>${feedBox()}</aside><section class="map" aria-label="City map"><div class="world"></div><div class="zoom"><button data-a="zin" aria-label="Zoom in">+</button><button data-a="zout" aria-label="Zoom out">-</button><button class="fit" data-a="fit">Fit</button></div></section><aside class="side"><div class="now"></div><div class="tabs" role="tablist"></div><div class="body"></div>${feedBox()}</aside><footer class="hand" aria-label="Your schemes"></footer></div>`; bindMap($('.map'));
  }
  const t = G.tides[G.round - 1], f = G.tides[G.round], sq = n => `<span class="tide">${[1, 2].map(i => `<i class="${n >= i ? 'on' : ''}"></i>`).join('')}</span>`, short = ['Low water', 'High water', 'Flood tide'];
  $('.bar').innerHTML = `<h1>Floodmark</h1><span class="st">Round <b>${G.round}</b>/${G.rounds}</span>${G.opts.tide ? `<span class="st row" title="${TIDE[t]}" style="flex-wrap:nowrap">${sq(t)} ${short[t]}</span>` : ''}${!G.opts.tide || f === undefined || G.step === 'over' ? '' : `<span class="st row" title="${TIDE[f]}" style="flex-wrap:nowrap">Next ${sq(f)}</span>`}<span class="sp"></span><button data-a="rules">Rules</button>`;
  $('.world').innerHTML = chart() + nodes(); if (!opened) { opened = true; fit(); }
  $('.now').className = 'now' + (myTurn() ? ' me' : ''); $('.now').innerHTML = prompt() + prankNote();
  const on = t => pranked(G.me, t) ? t : ''; $('.table').className = ['table', ...['grey', 'flip', 'fog', 'wobble', 'scrawl'].map(on)].filter(Boolean).join(' ');
  $('.tabs').innerHTML = [['mine', 'My house'], ['offers', 'On offer'], ['rivals', 'Players'], ['log', 'Chat']].map(([k, n]) => `<button role="tab" class="${k === 'log' ? 'narrow' : ''}" aria-selected="${tab === k}" data-a="tab" data-k="${k}">${n}</button>`).join('');
  $('.body').innerHTML = body(); $('.side').classList.toggle('chatting', tab === 'log'); document.title = `${myTurn() ? 'Your turn: ' : ''}${G.players[G.me].name}, Floodmark`;
  $('.who').innerHTML = G.players.map((p, i) => { const on = actor(G) === i; return `<button class="${on ? 'on' : ''}" data-a="tab" data-k="rivals" ${on ? 'aria-current="true"' : ''}>${piece(i)}<span><b>${nm(i)}${i === G.me ? ' (you)' : ''}</b><small>${on ? 'Playing now' : room.seats[i].online ? 'Waiting' : 'Offline'}</small></span><span class="nums">${icon('renown', p.res.renown)}<small>${p.crew} crew</small></span></button>`; }).join('');
  const who = $('.who'), lit = who.querySelector('.on'); if (lit) who.scrollLeft = lit.offsetLeft - who.offsetLeft - (who.clientWidth - lit.offsetWidth) / 2;
  $('.lsites').innerHTML = `<h3>Sites to build</h3>${siteRow()}`;
  $('.hand').classList.toggle('pick', pend()?.type === 'play'); $('.hand').innerHTML = `<h3>${pend()?.type === 'play' ? 'Play one of these' : 'Your schemes'}</h3>${G.players[G.me].hand.map(id => schemeCard(id, `data-a="scheme" data-id="${id}"`)).join('') || '<p class="muted">None. The Bell Tower lets you draw one.</p>'}`;
  document.querySelectorAll('.feedlist').forEach(e => { const end = e.scrollHeight - e.scrollTop - e.clientHeight < 60; e.innerHTML = feed(); if (end) e.scrollTop = e.scrollHeight; });
  if (G.step === 'over' && !resultsShown) { resultsShown = true; results(); } if (G.step !== 'over' && resultsShown) { resultsShown = false; dlg.close(); }
}

// ---------- input ----------
const actions = {
  rules, results, close: () => dlg.close(), start: () => send({ t: 'start' }), cover: () => send({ t: 'cover' }), remove: d => send({ t: 'remove', seat: +d.i }),
  invite: async () => { const u = location.origin + '/?room=' + room.code; try { await navigator.clipboard.writeText(u); toast('Invite link copied'); } catch { toast(u); } },
  zin: () => centre(1.35), zout: () => centre(1 / 1.35), fit: () => fit(true), tab: d => { tab = d.k; render(); $('.body').scrollTop = 0; },
  spot: d => { const q = pend(); if (q) { if (targetable(d.id)) move({ spot: d.id }); return; } sel = sel === d.id ? null : d.id; render(); },
  scheme: d => {
    const play = pend()?.type === 'play';
    if (play && matchMedia('(min-width:1101px) and (min-height:701px)').matches) { move({ card: d.id }); return; } // full text is already visible
    dlg.innerHTML = `<h2>${play ? 'Play this scheme?' : 'Your scheme'}</h2>${schemeCard(d.id)}<div class="row" style="margin-top:14px">${play ? `<button class="btn go" data-a="card" data-id="${d.id}">Play scheme</button>` : ''}<button class="btn" data-a="close">Close</button></div>${play ? '' : '<p class="muted" style="margin-top:10px">Send a crew to Whisper Bridge to play a scheme.</p>'}`; dlg.showModal();
  },
  place: () => move({ spot: sel }), unsel: () => { sel = null; render(); }, skip: () => move({ skip: true }),
  site: d => { site = site === +d.i ? null : +d.i; render(); },
  plot: d => { if (pend()?.type !== 'build') { toast("Build here from the Surveyors' Office"); return; } if (site === null) { toast('Choose a site first'); return; } move({ index: site, plot: d.id }); },
  index: d => move({ index: +d.i }), card: d => { if (dlg.open) dlg.close(); move({ card: d.id }); }, target: d => move({ target: +d.i }), shift: d => move({ shift: +d.i }), more: () => move({ more: true }), stop: () => move({ stop: true }),
  mix: d => { const o = d.w === 'give' ? give : mix; o[d.k] = Math.max(0, (o[d.k] || 0) + +d.d); if (d.w === 'give' && total(mix) > total(give)) mix = {}; render(); },
  ok: () => move(pend().type === 'swap' ? { give, goods: mix } : { goods: mix }),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { e.preventDefault(); actions[b.dataset.a](b.dataset); } });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; if (f.matches('.chat')) { const t = f.elements.text; if (t.value.trim()) { send({ t: 'chat', text: t.value }); if (ws?.readyState === 1) t.value = ''; } return; }
  const name = f.elements.name.value; store.set('name', name); if (f.id === 'join') { const code = f.elements.code.value.trim().toUpperCase(), token = store.get('seat.' + code); send(token ? { t: 'resume', code, token } : { t: 'join', code, name }); } else send({ t: 'create', name, opts: readOpts(f) }); });
document.addEventListener('change', e => { const f = e.target.closest('#opts'); if (f) send({ t: 'options', opts: readOpts(f) }); });
connect();
