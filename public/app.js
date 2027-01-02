import { GOODS, HOUSES, TIMERS, TRADES, MODULES, SPOTS, PLOTS, ROWS, COMMISSIONS, SITES, SCHEMES, PATRONS, PATRON_PER_COM, PATRON_PER_SITE, NICKNAMES, TRACK, EMPTY_TRACK, expansion, markRate, describe, describePerk, comText, describePatron, describeToll, list, MAX_SITES } from '/shared/data.js';
import { WORLD, ART, INSET_ART, BOX, LOC, plotBoxes, SITE, HALL, HARBOUR, MARKER_TRACK, MARKER_TILES, ROUND_TRACK, SEND_GAP, COM_GAP, ZOOM, COACH } from '/theme/layout.js';
import { plate, hexTile, icon as themeIcon } from '/theme/icons.js';
import { rowPlaces, spotInfo, whyNot, buildCost, siteRenown, scorePlayer, actor, canComplete, inHarbour, markTotal, trackLeft, CREW, EXTRA_CREW_ROUND, BOTH_OUT, supplyLeft, supplyCap } from '/shared/engine.js';
import { LEVELS } from '/shared/bot.js';
import { startTutorial } from '/coach.js';

const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get(k) { try { return JSON.parse(localStorage.getItem('floodmark.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('floodmark.' + k, JSON.stringify(v)); } catch { /* storage may be blocked */ } } };
let soundOn = store.get('sound') ?? true, wasMine = false, lastActor = null, flagTimer, blinkTimer;
let ws, room = null, G = null, tab = 'mine', sel = null, mix = {}, give = {}, site = null, seedGood = null, askKey = '', opened = false, resultsShown = false, drawerOpen = store.get('drawer') ?? true;

// ---------- icons: adventurers are cubes drawn as a hexagon with three edges meeting in the middle ----------
const cube = (fill, edge) => `<path d="M10 1.500l7.400 4.250v8.500L10 18.500l-7.400-4.250v-8.500z" fill="${fill}" stroke="#14262e" stroke-linejoin="round"/><path d="M10 10L2.600 5.750M10 10l7.400-4.250M10 10v8.500" stroke="${edge}" stroke-linecap="round"/>`;
const SHAPES = {
  dockhand: cube('#e0701a', '#14262e'),
  smuggler: cube('#14262e', '#fff'),
  navigator: cube('#fff', '#14262e'),
  scholar: cube('#7c3a93', '#14262e'),
  gold: '<path d="M4.500 2.500h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM10 7.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 1 0 0-5.400z" fill="#f1c84b" fill-rule="evenodd" stroke="#14262e"/>',
  renown: '<path d="M1 10l4.500-6h9l4.500 6-4.500 6h-9z" fill="#b5124f" stroke="#14262e"/><path d="M5.500 4l2.500 6h4l2.500-6M8 10l-2.500 6M12 10l2.500 6M1 10h7M12 10h7" fill="none" stroke="#f3a6c0" stroke-width=".8"/>',
  com: '<rect x="4" y="1.500" width="12" height="17" rx="1.500" fill="#c8211b" stroke="#1f8a3a" stroke-width="1.800"/><text x="10" y="14" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" font-weight="700" fill="#fff">Q</text>',
  scheme: '<rect x="4" y="1.500" width="12" height="17" rx="1.500" fill="#c8211b" stroke="#e8b11a" stroke-width="1.800"/><path d="M6.500 5h7v2.200h-2V12.800h2V15h-7v-2.200h2V7.200h-2z" fill="#fff"/>',
  any: '<rect x="3" y="3" width="14" height="14" fill="#fff" stroke="#14262e" stroke-dasharray="3 2"/><path d="M10 6v8M6 10h8" stroke="#14262e"/>',
  marker: '<path d="M5.500 16.500C2.500 14.500 1.500 11 2.500 7.500 3.500 3.500 7 1.500 10.500 1.500 14.500 1.500 17 4.500 17 8l1.500 3-1.500.500v1.500l-1 .500V16h-4.500l-.500-1.500-1 .500-.500 1.500z" fill="#2f6fd0" stroke="#14262e" stroke-linejoin="round"/><circle cx="12.800" cy="8" r="1.900" fill="#14262e"/><path d="M15.700 10.200l.900 1.100h-1.300z" fill="#14262e"/><path d="M11.500 14v2M13.500 14v2M11 14h5" stroke="#14262e" stroke-width=".8"/>',
};
const LABEL = { any: 'adventurers of your choice', dockhand: 'dockhands', smuggler: 'smugglers', navigator: 'navigators', scholar: 'scholars', gold: 'gold', renown: 'victory points', marker: 'markers', com: 'quests', scheme: 'intrigue cards' };
const NAME = k => k[0].toUpperCase() + k.slice(1) + 's';
const icon = (k, n = '') => `<span class="i">${n}<svg viewBox="0 0 20 20" role="img" aria-label="${LABEL[k] || k}"><title>${LABEL[k] || k}</title>${SHAPES[k]}</svg></span>`;
// Board and HUD icons use the same symbols as the text: theme names map onto SHAPES. Only "refresh" has no SHAPES counterpart.
const T2S = { orange: 'dockhand', black: 'smuggler', white: 'navigator', purple: 'scholar', coin: 'gold', gem: 'renown', marker: 'marker', commission: 'com', scheme: 'scheme', any: 'any' };
const ticon = (name, o = {}) => { const k = T2S[name]; if (!k) return themeIcon(name, o); const l = esc(o.title || LABEL[k] || k); return `<svg class="ico ico-${name} ${o.cls || ''}" viewBox="0 0 20 20" role="img" aria-label="${l}"><title>${l}</title>${SHAPES[k]}</svg>`; };
const vp = t => t.replace(/\{[^}]*\}|\b([Rr])enown\b/g, (m, r) => r ? (r === 'R' ? 'Victory points' : 'victory points') : m); // display name only; data keeps renown
const rich = t => vp(esc(t)).replace(/\{(?:(\d+) )?(\w+)\}/g, (m, n, k) => SHAPES[k] ? icon(k, n) : m);
// A patron's trades carry the same swatch and colour as the quest labels, so the resource to collect shows from the first turn.
const TRADE_WORD = new RegExp(`\\bper (${Object.values(TRADES).join('|')})\\b`, 'g'), TRADE_KEY = Object.fromEntries(Object.entries(TRADES).map(([k, v]) => [v, k]));
const patronText = pa => rich(describePatron(pa)).replace(TRADE_WORD, (m, w) => `per <span class="tr ${TRADE_KEY[w]}">${w}</span>`);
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
let retry = 0, toastTimer, ends = null, leftCode = '';
function tick() { // the server decides; this only shows it
  const e = $('.clock'); if (!e) return; e.hidden = ends === null; if (ends === null) return;
  const s = Math.max(0, Math.ceil((ends - Date.now()) / 1000)); e.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; e.classList.toggle('low', s <= 10);
}
setInterval(tick, 250);
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 3500); }
// ---------- turn signal: a chime, a banner over the board, and a blinking tab title while the window is in the background ----------
const CHIME = [[659, 0], [988, .14]], CHIME_LEN = .5; // notes (Hz, start in seconds) and how long each rings
let audio;
function chime() {
  if (!soundOn) return;
  try {
    audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume();
    const t0 = audio.currentTime + .02;
    for (const [f, at] of CHIME) {
      const o = audio.createOscillator(), g = audio.createGain(); o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(.22, t0 + at + .015); g.gain.exponentialRampToValueAtTime(.001, t0 + at + CHIME_LEN);
      o.connect(g).connect(audio.destination); o.start(t0 + at); o.stop(t0 + at + CHIME_LEN + .05);
    }
  } catch { /* audio may be unavailable */ }
}
// Browsers only allow sound after the first click or key press on the page, so the audio is unlocked then.
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (soundOn && !audio) try { audio = new AudioContext(); } catch { /* no audio */ } }, { once: true, capture: true });
function turnSignal() {
  chime();
  const t = $('.table'); if (!t) return;
  let f = t.querySelector('.turnflag'); if (!f) { f = document.createElement('div'); f.className = 'turnflag'; f.setAttribute('role', 'status'); t.append(f); }
  f.textContent = G.pending ? 'Your turn: make a choice' : 'Your turn'; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
  clearTimeout(flagTimer); flagTimer = setTimeout(() => f.classList.remove('on'), ms('--t-turnflag'));
  clearInterval(blinkTimer); let n = 0;
  if (document.hidden) blinkTimer = setInterval(() => { if (!document.hidden || !G || !myTurn()) { clearInterval(blinkTimer); if (G) document.title = `${myTurn() ? 'Your turn: ' : ''}${G.players[G.me].name}, Floodmark`; return; } document.title = n++ % 2 ? `Your turn: ${G.players[G.me].name}, Floodmark` : '>>> YOUR TURN <<<'; }, 1000);
}
let tut = null; // the running tutorial: it plays in this browser and takes the server's place
function send(o) { if (tut) { tut.send(o); return; } if (ws?.readyState === 1) ws.send(JSON.stringify(o)); else toast('Reconnecting. Try again in a moment'); }
const move = m => send({ t: 'move', move: m });
// Back to the seat named in the address if this browser holds it, otherwise the start screen.
function arrive() { const code = new URLSearchParams(location.search).get('room')?.toUpperCase(), token = code && store.get('seat.' + code); if (token) send({ t: 'resume', code, token }); else if (!room) door(); }
function receive(m) { // the state of the room, from the server or from the tutorial
  const fresh = !G && m.game, was = G?.log.filter(l => l.chat).length ?? null; room = m; G = m.game; ends = m.left === null ? null : Date.now() + m.left; if (!G) { if (resultsShown) { resultsShown = false; dlg.close(); } askKey = ''; } if (fresh) { opened = false; resultsShown = false; } render(); const said = G?.log.filter(l => l.chat) || [], c = said.at(-1); if (was !== null && said.length > was && c.p !== G.me && ![...document.querySelectorAll('.feed')].some(x => x.offsetParent)) toast(`${G.players[c.p].name}: ${c.chat}`);
}
// Gets the screen ready for a tutorial step. On a narrow window the panel opens or closes as the step needs, and the board zooms in on the place it is about.
function aim({ panel, box }) {
  const narrow = innerWidth < COACH.narrow; tab = 'mine'; if (panel !== null) drawerOpen = panel || !narrow; render(); fit();
  if (!box || cam.k >= COACH.minZoom) return; const A = area(), [x, y, w, h] = box; cam.k = Math.min(COACH.zoom, .9 * A.w / w, .9 * A.h / h); cam.fitted = false; cam.x = A.l + A.w / 2 - (x + w / 2) * cam.k; cam.y = A.t + A.h / 2 - (y + h / 2) * cam.k; applyCam();
}
function tutor() {
  if (tut) return; if (dlg.open) dlg.close(); room = G = null; drawerOpen = true; tab = 'mine'; before = null; wasMine = false; app.innerHTML = '';
  // The tutorial calls back while it starts, before `tut` is set; nothing it does then needs `tut`.
  tut = startTutorial({ name: store.get('name'), show: receive, toast, rich, picked: () => ({ spot: sel, site }), aim, done: endTutorial });
}
function endTutorial() {
  if (!tut) return; tut.stop(); tut = null; store.set('tutorial', true); if (dlg.open) dlg.close(); room = G = null; before = null; resultsShown = false; opened = false; askKey = '';
  if (new URLSearchParams(location.search).has('tutorial')) history.replaceState(null, '', '/'); door(); if (ws?.readyState === 1) arrive();
}
function connect() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws.onopen = () => { retry = 0; if (!tut) arrive(); };
  ws.onclose = () => { if (room && !tut) toast('Connection lost. Reconnecting'); setTimeout(connect, Math.min(8000, 600 * 2 ** retry++)); };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'error') toast(m.msg);
    if (m.t === 'joined') { store.set('seat.' + m.code, m.token); history.replaceState(null, '', '?room=' + m.code); }
    if (m.t === 'gone') { store.set('seat.' + m.code, null); room = G = null; door(); toast('That seat is no longer available'); }
    if (m.t === 'room') receive(m);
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
  document.title = 'Floodmark'; const code = new URLSearchParams(location.search).get('room') || leftCode, name = esc(store.get('name') || '');
  frame(`<form id="enter"><h2>Take a seat</h2><label class="f" style="margin:14px 0">Your name<input type="text" name="name" maxlength="18" required value="${name}" autocomplete="nickname"></label>
  <label class="f">Room code<input type="text" name="code" maxlength="4" value="${esc(code)}" autocapitalize="characters" autocomplete="off"></label>
  <div class="row" style="margin-top:12px"><button class="btn go" value="join">Join room</button></div>
  <p class="muted" style="margin:22px 0 8px">No code yet? Create a room, then invite players or add bots, and pick the options in the lobby.</p><button class="btn" value="create">Create a new room</button></form><div class="newhere"><b>${store.get('tutorial') ? 'Learn the game' : 'New to Floodmark?'}</b><p class="muted">The tutorial takes you through your first round, one step at a time. No room needed.</p><div class="row"><button class="btn ${store.get('tutorial') ? '' : 'go'}" data-a="tutorial">Play the tutorial</button><button class="btn" data-a="rules">How to play</button></div></div>`);
}
const clockText = s => s < 60 ? `${s} seconds` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} minute${s > 60 ? 's' : ''}`;
const levelOpts = on => Object.entries(LEVELS).map(([k, l]) => `<option value="${k}" ${k === on ? 'selected' : ''}>${l.name}</option>`).join('');
function lobby() {
  document.title = 'Floodmark: room ' + room.code; const host = room.me === room.host, n = room.seats.length, max = room.opts.sixth ? 6 : 5, mine = room.seats[room.me].color;
  const act = document.activeElement, keep = act?.name && act.closest('#opts') ? `#opts [name=${act.name}]` : act?.dataset?.bot ? `[data-bot="${act.dataset.bot}"]` : act?.dataset?.a === 'color' ? `[data-a=color][data-i="${act.dataset.i}"]` : null, y = $('.lobby')?.scrollTop || 0;
  app.innerHTML = `<div class="lobby"><header class="lhead"><h1>Floodmark</h1><div><span>Room code</span><b class="code">${room.code}</b></div><button class="btn" data-a="invite">Copy invite link</button><button class="btn" data-a="rules">How to play</button><button class="btn" data-a="leave">Leave room</button></header>
  <div class="lgrid"><section><h2>Players <span class="muted">${n} of ${max}</span></h2>${room.seats.map((s, i) => `<div class="seat">${piece(i)}<b>${esc(s.name)}${i === room.me ? ' (you)' : ''}</b><span class="muted">House ${HOUSES[s.color]}${i === room.host ? ', host' : ''}${s.bot ? `, ${host ? 'bot' : LEVELS[s.bot].name.toLowerCase() + ' bot'}` : s.online ? '' : ', offline'}</span>${s.bot && host ? `<select data-bot="${i}" name="bot${i}" aria-label="Difficulty of ${esc(s.name)}">${levelOpts(s.bot)}</select>` : ''}${host && i !== room.me ? `<button class="btn" data-a="remove" data-i="${i}" aria-label="Remove ${esc(s.name)}">Remove</button>` : ''}</div>`).join('')}${n < max ? '<div class="seat muted">Waiting for more players</div>' : ''}${host && n < max ? `<div class="addbot"><h3>Add a bot</h3><div class="row">${Object.entries(LEVELS).map(([k, l]) => `<button class="btn" data-a="bot" data-k="${k}">${l.name}</button>`).join('')}</div><ul>${Object.values(LEVELS).map(l => `<li><b>${l.name}:</b> ${l.text}</li>`).join('')}</ul></div>` : ''}
  <h2 style="margin-top:26px">Your piece</h2><div class="swatches">${HOUSES.map((h, c) => { const by = room.seats.findIndex(s => s.color === c); return `<button class="sw ${c === mine ? 'on' : ''}" data-a="color" data-i="${c}" aria-pressed="${c === mine}" ${by >= 0 && c !== mine ? 'disabled' : ''}>${mark(c, COLOR_NAMES[c])}<b>${h}</b><small>${c === mine ? 'Yours' : by >= 0 ? esc(room.seats[by].name) : COLOR_NAMES[c]}</small></button>`; }).join('')}</div></section>
  <section><form id="opts"><h2>Options</h2>${host ? '' : '<p class="muted">Only the host can change these.</p>'}${optRows(room.opts, !host)}${optRow('serious', 'Serious mode', 'Leaves out the four intrigue cards that run on luck or chaos.', room.opts.serious, !host)}${optRow('pranks', 'Pranks', 'Adds ten intrigue cards that mess with what rivals see, such as geese, fog and spinning pieces. Not with serious mode.', room.opts.pranks, !host || room.opts.serious)}
  <label class="opt"><div style="flex:1"><b>Turn timer</b><span>When time runs out, the turn is finished automatically.</span></div><select name="timer" ${host ? '' : 'disabled'}>${TIMERS.map(s => `<option value="${s}" ${s === room.opts.timer ? 'selected' : ''}>${s ? clockText(s) : 'Off'}</option>`).join('')}</select></label></form></section></div>
  <footer class="lfoot">${host ? `<button class="btn go" data-a="start" ${n < 2 ? 'disabled' : ''}>Start game</button>${n < 2 ? '<span>Needs at least two players. Add a bot to play alone.</span>' : ''}` : '<span>Waiting for the host to start the game</span>'}</footer></div>`;
  $('.lobby').scrollTop = y; if (keep) $(keep)?.focus();
}

// ---------- map ----------
const cam = { x: 0, y: 0, k: 1, fitted: true };
const shownPlots = () => { const free = Object.keys(PLOTS).filter(i => !G.plots[i]), full = !free.some(i => !PLOTS[i].extra); return Object.keys(PLOTS).filter(i => !PLOTS[i].extra || G.plots[i] || (full && i === free[0])); };
// Board spaces take larger boxes while few sites are built (plotBoxes in layout.js); boxOf gives where anything stands now.
let plotAt = null;
const boxOf = id => plotAt?.[id] || LOC[id];
const layPlots = () => { const board = Object.keys(PLOTS).filter(i => !PLOTS[i].extra); plotAt = plotBoxes(board.filter(i => G.plots[i]), board.filter(i => !G.plots[i])); };
const worldH = () => Math.max(WORLD.h, ...shownPlots().map(i => boxOf(i)[1] + boxOf(i)[3] + 20));
const at = ([x, y, w, h]) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
// The part of the window the board may use: between the left column and the open panel, below the top bar, above the intrigue cards row.
function area() {
  const m = $('.map'), pad = 8, top = $('.hudtop').getBoundingClientRect().bottom, L = $('.left'), R = $('.table.open .side');
  const l = L && L.offsetParent ? L.getBoundingClientRect().right + pad : pad, r = R ? R.getBoundingClientRect().left - pad : m.clientWidth - pad, b = Math.min(m.clientHeight, $('.hand').getBoundingClientRect().top);
  return { l, t: top + pad, w: Math.max(50, r - l), h: Math.max(50, b - top - 2 * pad) };
}
const fitK = (A = area()) => Math.min(A.w / WORLD.w, A.h / worldH());
// Zoom never goes below the fitted view, and the board never leaves its area: centred while it is smaller, edge to edge once larger.
function applyCam(ease) {
  const w = $('.world'); if (!w) return; const A = area(); cam.k = Math.min(Math.max(ZOOM.max, fitK(A)), Math.max(fitK(A), cam.k));
  const a = WORLD.w * cam.k, b = worldH() * cam.k;
  cam.x = a <= A.w ? A.l + (A.w - a) / 2 : Math.min(A.l, Math.max(A.l + A.w - a, cam.x)); cam.y = b <= A.h ? A.t + (A.h - b) / 2 : Math.min(A.t, Math.max(A.t + A.h - b, cam.y));
  for (const e of [w, $('.maplayer')]) { e.classList.toggle('ease', !!ease); e.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.k})`; }
  // Text sizes depend on --k, so it is updated once zooming pauses, not on every frame; the transform alone moves the board meanwhile.
  clearTimeout(kTimer); const setK = () => { w.style.setProperty('--k', cam.k); w.classList.toggle('cramped', cam.k < .5); fitSites(); }; if (!w.style.getPropertyValue('--k')) setK(); else kTimer = setTimeout(setK, 140);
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
// The module insets' artwork sits in the map layer, made once with the table: rebuilt on every render, the images blanked out while they decoded again.
const insetArt = () => ['market', 'vaults'].filter(k => G.opts[k]).map(k => `<img class="insetart ${k}" src="${INSET_ART[k]}" alt="" draggable="false" style="${at(BOX[k])}">`).join('');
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
  return pl('plaque hall', BOX.comHall, 'Quest Hall', 'parchment', { corner: 'point', cut: HALL.point }) + harbourPlaque()
    + ['market', 'vaults'].filter(k => G.opts[k]).map(k => `<div class="inset ${k}" style="${at(BOX[k])}"><span class="nameplate">${esc(MODULES[k].name.replace('The ', ''))}</span></div>`).join('');
}
const myTurn = () => actor(G) === G.me, placing = () => myTurn() && !G.pending, pend = () => myTurn() ? G.pending : null;
function targetable(id) { const q = pend(); return placing() || q?.type === 'place' ? !whyNot(G, G.me, id) : q?.type === 'seed' ? !!seedGood && q.targets.includes(id) && !q.used.includes(id) : q && ['block', 'copy', 'retrieve', 'reassign', 'stash', 'claim', 'plant', 'harbourBack', 'raze', 'seize', 'shove', 'shoveTo'].includes(q.type) && q.targets.includes(id); }
const stashTag = id => (G.stash[id] ? `<span class="own stash">On it: ${rich(list(G.stash[id]))}</span>` : '') + (G.heap?.[id] ? `<span class="own stash">On it: ${icon('marker', G.heap[id])}</span>` : '') + (G.pile?.[id] && Object.keys(G.pile[id]).length ? `<span class="own stash">Piled: ${rich(list(G.pile[id]))}</span>` : '') + (G.pilot?.spot === id ? '<span class="own stash">Pilot</span>' : '');
// Quests on offer, shown on the board above the Quest Hall. While you are choosing one they can be clicked.
const offerRow = () => { const pick = pend()?.type === 'com'; return `<div class="offers" style="${at(BOX.comCards)};gap:${COM_GAP}px">${G.comRow.map((id, i) => comCard(id, pick ? `data-a="index" data-i="${i}"` : '', pick)).join('')}</div>`; };
// Round track: chipped stone tiles; past rounds dark, the current one with a gold rim and the gold round marker, a ruby on each round
// still to come (sites on offer gain 1 renown when it starts), and "+1" with a pawn above the round that brings the extra crew.
function roundTrack() {
  const { tileW: w, tileH: h } = ROUND_TRACK; let t = '';
  for (let r = 1; r <= G.rounds; r++) {
    const cls = r < G.round ? 'past' : r === G.round ? 'cur' : '', me = G.me ?? 0;
    t += `<span class="rd ${cls}" aria-label="Round ${r}${r < G.round ? ', played' : r === G.round ? ', now' : ''}">${plate(w, h, { kind: 'stone', cut: [7, 3, 9, 4], lower: .2 })}<b>${r}</b>${r > G.round ? ticon('gem') : ''}${r === G.round ? '<span class="rmark" aria-hidden="true"></span>' : ''}`
      + `${r === EXTRA_CREW_ROUND ? `<span class="plus" title="One more crew from round ${r}">+1 ${piece(me)}</span>` : ''}</span>`;
  }
  return `<div class="trk rounds" style="${at(BOX.roundTrack)};--gap:${ROUND_TRACK.gap}px" title="A ruby: each site on offer gains 1 victory point when that round starts"><span class="lbl">Rounds</span>${t}</div>`;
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
    const tip = sp === 10 ? `-${EMPTY_TRACK} victory points for each marker held, at once, when the track is empty` : `-${sp} victory points for each marker held at the end, once this space is emptied (${left} of ${n} left)`;
    h += `<span class="hex ${cur(sp) ? 'cur' : ''} ${n && !left ? 'pale' : ''}" style="${at([x - bx, y - by, w, hh])}" title="${tip}">${hexTile(w, hh)}<b>-${val}${ticon('gem', { title: 'renown' })}</b>${n ? `<span class="sk n${n}">${sk}</span>` : ''}</span>`;
  });
  return `<div class="trk pen" style="${at(BOX.markerTrack)}" title="Each marker held at the end costs the victory points of the farthest emptied space">${h}<span class="cnt" style="height:${MARKER_TRACK.label}px" title="Markers left on the track">${TRACK - Math.min(t, TRACK)}/${TRACK}</span></div>`;
}
// Compact copies at the window edge, shown while a track is out of view.
function edgeTracks() {
  let h = `<div class="edge-rounds" aria-hidden="true">${Array.from({ length: G.rounds }, (_, i) => `<span class="${i + 1 < G.round ? 'past' : i + 1 === G.round ? 'cur' : ''}">${i + 1}</span>`).join('')}</div>`;
  if (G.opts.market) { const { t, cur } = penState(); h += `<div class="edge-pen" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<span class="${cur(i + 1) ? 'cur' : ''}">-${i === 9 ? EMPTY_TRACK : i + 1}</span>`).join('')}<b>${TRACK - Math.min(t, TRACK)}/${TRACK}</b></div>`; }
  return h;
}
// ---------- location plaque: crew socket, title bar, reward strip ----------
// Game data keys to the theme's icons.
const TICON = { dockhand: 'orange', smuggler: 'black', navigator: 'white', scholar: 'purple', gold: 'coin', renown: 'gem', com: 'commission', scheme: 'scheme', any: 'any', marker: 'marker' };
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
const SHORT = { play: 'Play', first: 'First next round', build: 'Build a site', pile: 'Take the pile' };
const rewardStrip = ops => ops.map(o => { const i = opIcons(o); return `<span class="rw">${i ?? (o[0] === 'play' ? `<span class="rt">Play</span>${ticon('scheme')}` : `<span class="rt">${SHORT[o[0]] ?? rich(describe([o]).replace(/\.$/, ''))}</span>`)}</span>`; }).join('');
// Card text with icons spelled out, for accessible names.
const plain = t => t.replace(/\{(?:(\d+) )?(\w+)\}/g, (m, n, k) => `${n ? n + ' ' : ''}${LABEL[k] || k}`);
const LOC_SOCKET = .74, LOC_TITLE = .52, LOC_TITLE_BARE = .36; // bare: a space drawn on a group plaque, with no plates of its own // socket width and title-bar height, as parts of the plaque height
function locPlaque(id, s, box, st) {
  const [, , w, hh] = box, site = s.owner !== undefined, name = spotName(id, s), full = describe(s.ops);
  const sw = st.berth ? w : Math.round(site ? Math.min(hh * SITE.sock, SITE.sockMax) : hh * LOC_SOCKET), rx = sw - 8;
  const one = site && name.replace(/&#\d+;/g, "'").length * SITE.charW <= w - rx - SITE.namePad; // a site name that fits on one line
  const th = site ? (one ? SITE.titleOne : Math.min(Math.round(hh * SITE.title), SITE.titleMax)) : Math.round(hh * (st.bare ? LOC_TITLE_BARE : LOC_TITLE));
  const who = st.occ.map(i => G.players[i].name), seat = st.occ.length ? room.seats[st.occ[0]] : null;
  const label = `${name.replace(/&#\d+;/g, "'")}. ${st.shut ? 'Closed this round. ' : ''}${plain(full)}${who.length ? ` Occupied by ${who.join(' and ')}.` : ''}${s.owner !== undefined ? ` Owner: ${G.players[s.owner].name}.` : ''}`;
  const num = st.berth ? `<span class="num">${['I', 'II', 'III'][+id.slice(1) - 1]}</span>` : '';
  const kind = site ? 'stone' : 'parchment', oseat = site ? room.seats[s.owner] : null;
  const bars = st.bare ? ['', ''] : [plate(w - rx, th, { kind, cut: [0, 16, 0, 0] }), plate(w - rx - 10, hh - th - 4, { kind, cut: [0, 0, 8, 0], lower: .22 })];
  return `<button class="node loc ${site ? `site ${one ? 'one' : ''}` : ''} ${st.bare ? 'bare' : ''} ${st.berth ? 'berth' : ''} ${st.small} ${s.module ? 'mod' : ''} ${st.shut ? 'shut' : ''} ${st.can ? 'can' : st.no ? 'no' : ''} ${st.sel ? 'sel' : ''} ${st.occ.length ? 'full' : ''}" style="${at(box)};--sw:${sw}px;--th:${th}px;--rx:${rx}px" data-a="spot" data-id="${id}" aria-label="${esc(label)}">`
    + (st.berth ? '' : `<span class="ttlbar">${bars[0]}<span class="n">${name}</span></span>`
    + `<span class="strip">${bars[1]}<span class="rws">${st.shut ? '<span class="rw"><span class="rt">Closed this round</span></span>' : rewardStrip(s.ops)}</span></span>`)
    + `<span class="sock">${plate(sw, hh, { kind: 'gold', cut: 8 })}${plate(sw - 12, hh - 12, { kind: 'slate', cut: 5 })}${seat ? `<span class="pawn">${piece(st.occ[0])}</span>` : themeIcon('pawn', { title: 'Empty', cls: 'pawn empty' })}${st.occ.slice(1).map(i => `<span class="more">${piece(i)}</span>`).join('')}${num}</span>`
    + (site ? `<span class="ownbadge" style="--oc:${COLORS[oseat.color]}" title="Owner: ${esc(G.players[s.owner].name)}">${piece(s.owner)}</span>` : '')
    + `<span class="tags">${stashTag(id)}</span>`
    + `<span class="tip" role="tooltip"><b>${name}</b> ${rich(full)}</span></button>`;
}
// A built site's effect must fit its plaque: its icons shrink in steps down to SITE.fitMin, then its text keeps to one line (full text in the tooltip).
function fitSites() {
  for (const r of document.querySelectorAll('.loc.site .rws')) {
    const over = () => r.scrollHeight > r.clientHeight + 1 || r.scrollWidth > r.clientWidth + 1; let f = 1;
    r.classList.remove('tight'); r.style.setProperty('--fit', f);
    while (over() && f > SITE.fitMin) r.style.setProperty('--fit', f = Math.round((f - SITE.fitStep) * 100) / 100);
    if (over()) r.classList.add('tight');
  }
}
function nodes() {
  const q = pend(); let h = '';
  const show = new Set(shownPlots()); layPlots();
  for (const [id, base] of [...Object.entries(SPOTS), ...Object.entries(PLOTS).filter(([i]) => show.has(i))]) {
    const s = spotInfo(G, id), box = boxOf(id), pos = at(box), small = box[3] < 110 ? 'small' : '';
    if (!s) { if (base.module) continue; const can = q?.type === 'buildTop' ? q.targets.includes(id) : q?.type === 'build' && site !== null && buildCost(G, G.siteRow[site], q.off) <= G.players[G.me].res.gold;
      const what = base.extra ? 'Empty building space beyond the walls' : 'Empty building space';
      h += `<button class="node plot ${small} ${can ? 'can' : ''}" style="${pos}" data-a="plot" data-id="${id}" aria-label="${what}"><span class="tip" role="tooltip">${what}</span></button>`; continue; }
    const occ = G.occ[id] || [], shut = G.blocked.includes(id);
    h += locPlaque(id, s, box, { small, bare: SPOTS[id]?.group === 'Quest Hall', berth: !!SPOTS[id]?.harbour, shut, occ, can: targetable(id), no: myTurn() && !targetable(id), sel: sel === id });
  }
  h = offerRow() + plaques() + h + roundTrack() + penaltyTrack();
  $('.world').style.width = WORLD.w + 'px'; $('.world').style.height = worldH() + 'px';
  if (sel && placing() && !whyNot(G, G.me, sel) && boxOf(sel)) { const [x, y, , hh] = boxOf(sel); h += `<button class="btn go sendit" style="left:${x}px;top:${y + hh + SEND_GAP}px" data-a="place">${G.pilotDue ? 'Send the pilot' : 'Send crew'}</button>`; } // as before the restyle: the send button sits under the chosen location
  return h;
}

// ---------- cards ----------
const comCard = (id, attr = '', can = false) => { const c = COMMISSIONS[id], el = attr ? 'button' : 'div'; return `<${el} class="cd kcom ${can ? 'can' : ''}" ${attr}><span class="h"><b>${esc(c.name)}</b>${icon('renown', c.renown)}</span><span class="tr ${c.trade || 'due'}">${c.summons ? 'Summons, complete this first' : TRADES[c.trade]}</span> <span>${rich(list(c.cost))}</span>${comText(c) ? `<br><small>${rich(comText(c))}</small>` : ''}</${el}>`; };
const siteCard = (id, attr = '', on = false) => { const s = SITES[id], el = attr ? 'button' : 'div', r = siteRenown(G, id); return `<${el} class="cd ksite ${on ? 'can' : ''}" ${attr}><span class="h"><b>${esc(s.name)}</b>${icon('gold', s.cost)}</span><span>${rich(describe(s.ops))}${s.pile ? ` Piles up ${rich(list(s.pile))} when built and every round.` : ''}</span><br><small>Owner's share when a rival visits: ${describeToll(s.toll) ? rich(describeToll(s.toll)) : s.ops.some(o => o[0] === 'handOver') ? 'the adventurer they return' : 'nothing'}. ${r ? `Builder gains ${icon('renown', r)}.` : 'Gains 1 victory point at the start of each round it stays unbuilt.'}</small></${el}>`; };
const schemeCard = (id, attr = '') => { const s = SCHEMES[id], el = attr ? 'button' : 'div'; return `<${el} class="cd" ${attr}><b>${esc(s.name)}</b><br><span>${rich(describe(s.ops))}</span></${el}>`; };
const resRow = (p, i = G.players.indexOf(p)) => `<div class="res" data-p="${i}">${[...GOODS, 'gold', 'renown'].map(k => `<span data-k="${k}">${icon(k, `<b>${p.res[k]}</b>`)}</span>`).join('')}${G.opts.market ? `<span data-k="markers">${icon('marker', `<b>${p.markers}</b>`)}</span>` : ''}</div>`;
const stepper = (kind, o, max, left, only = GOODS) => only.map(k => `<div class="step"><span>${icon(k)} ${NAME(k)}</span><button class="btn" data-a="mix" data-k="${k}" data-w="${kind}" data-d="-1" aria-label="Fewer ${LABEL[k]}" ${o[k] ? '' : 'disabled'}>-</button><output>${o[k] || 0}</output><button class="btn" data-a="mix" data-k="${k}" data-w="${kind}" data-d="1" aria-label="More ${LABEL[k]}" ${left > 0 && (o[k] || 0) < (max?.[k] ?? 99) ? '' : 'disabled'}>+</button></div>`).join('');
const total = o => Object.values(o).reduce((a, b) => a + b, 0);
const WAIT = { any: 'choosing adventurers', payAny: 'choosing adventurers to pay', com: 'choosing a quest', play: 'choosing an intrigue card', build: 'choosing a site', steal: 'choosing a rival', giveMark: 'choosing a rival', stealScheme: 'choosing a rival', summon: 'choosing who to summon', prank: 'planning something', duel: 'choosing an opponent', retrieve: 'taking back a crew', reassign: 'calling back crews', plant: 'leaving a marker', choose: 'choosing', discard: 'discarding intrigue cards', dropCom: 'discarding a quest', seed: 'placing adventurers', block: 'choosing a location', copy: 'choosing a location', stash: 'choosing where to leave something', claim: 'choosing what to take', finish: 'reviewing quests', swap: 'swapping adventurers', buildTop: 'building a site', gift: 'choosing a rival', convert: 'exchanging an adventurer', harbourBack: 'taking back a crew', place: 'placing a crew', draft: 'choosing a quest', stealOne: 'choosing what to take', raze: 'choosing a site to discard', offer: 'considering an offer', rowSite: 'choosing a site in the row', maybe: 'deciding', refund: 'taking an adventurer back', spy: 'choosing a rival', giveFor: 'choosing a rival', passSummons: 'passing a summons', stealMix: 'choosing what to take', mug: 'choosing what to take', seize: 'choosing a site', shove: 'choosing a crew to move', shoveTo: 'moving a crew' };
const adv = n => `${n} adventurer${n > 1 ? 's' : ''}`;

function prompt() {
  const a = actor(G), me = G.players[G.me], q = pend(), skip = q?.optional ? '<div class="row"><button class="btn" data-a="skip">Skip</button></div>' : '';
  if (a === null) return `<h2>${G.winners.map(i => nm(i)).join(' and ')} won</h2><div class="row"><button class="btn go" data-a="results">See the scores</button>${room.me === room.host ? '<button class="btn" data-a="start">Play again</button><button class="btn" data-a="lobby">Back to lobby</button>' : ''}</div>`;
  if (a !== G.me) {
    const w = room.seats[a];
    return `<h2>${esc(w.name)} is ${G.pending ? WAIT[G.pending.type] : G.pilotDue ? 'placing the Harbour Pilot' : 'placing a crew'}</h2>${sel ? spotDetail() : ''}${w.online ? '' : `<p class="muted">${esc(w.name)} is offline.</p>${room.me === room.host ? '<div class="row"><button class="btn" data-a="cover">Play one step for them</button></div>' : ''}`}`;
  }
  if (!q && G.pilotDue) return sel ? spotDetail() : '<h2>Place the Harbour Pilot</h2><p>It goes out before anyone else this round and gives you what its location offers. Sent to a harbour berth, it plays an intrigue card but is not reassigned. Your own crews follow in the usual order.</p>';
  if (!q) return sel ? spotDetail() : `<h2>${G.recalling ? 'Reassign a crew from the harbour' : 'Place a crew'}</h2><p>${me.crew} ${G.recalling ? 'to place. The harbour is closed now' : 'left this round'}. Click a location whose crew socket glows gold, then "Send crew".${rowPlaces(G, G.me).length ? ' Or click a highlighted site on offer to use it as if you owned it.' : ''}</p>`;
  const av = supplyLeft(G), n = q.type === 'any' ? Math.min(q.n, (q.only || GOODS).reduce((t, x) => t + Math.max(0, av[x]), 0)) : q.n, left = n - total(mix);
  switch (q.type) {
    case 'any': return `<h2>Choose ${adv(n)}</h2>${n < q.n ? '<p>The supply is running short.</p>' : ''}${stepper('mix', mix, av, left, q.only)}<div class="row"><button class="btn go" data-a="ok" ${left ? 'disabled' : ''}>Take them</button></div>`;
    case 'payAny': return `<h2>${q.to != null ? `Return ${adv(q.n)}` : `Pay ${adv(q.n)}`}</h2>${q.com ? `<p>For ${esc(COMMISSIONS[q.com].name)}.</p>` : ''}${q.to != null ? `<p>${esc(G.players[q.to].name)} gains it.</p>` : ''}${stepper('mix', mix, me.res, left)}<div class="row"><button class="btn go" data-a="ok" ${left ? 'disabled' : ''}>Pay</button></div>`;
    case 'swap': { const g = total(give), l = g - total(mix); return `<h2>Swap up to ${adv(q.n)}</h2><b>Give</b>${stepper('give', give, me.res, q.n - g)}<b>Receive</b>${stepper('mix', mix, null, l)}<div class="row"><button class="btn go" data-a="ok" ${g && !l ? '' : 'disabled'}>Swap</button><button class="btn" data-a="skip">Skip</button></div>`; }
    case 'com': return `<h2>Take a quest${q.left > 1 ? ` (${q.left} to take)` : ''}</h2>${G.comRow.map((id, i) => comCard(id, `data-a="index" data-i="${i}"`)).join('')}`;
    case 'play': return `<h2>Play an intrigue card${q.optional ? '?' : ''}</h2><p>${q.only ? `You may play ${esc(SCHEMES[q.only].name)}, just drawn, from the bar at the bottom.` : 'Choose one from the bar at the bottom.'}${q.more && !q.marked ? ` Playing one takes ${icon('marker', 1)}.` : ''}</p>${skip}`;
    case 'finish': return `<h2>Complete ${q.only ? 'it now' : 'a quest'}?</h2>${q.bonus ? `<p>Completing it now gains ${icon('renown', q.bonus)} more.</p>` : ''}${(q.only ? [q.only] : canComplete(G, G.me)).map(id => comCard(id, `data-a="card" data-id="${id}"`, true)).join('')}${skip}`;
    case 'build': return `<h2>${site === null ? 'Choose a site to build' : 'Now pick an empty building space on the map'}</h2>${q.off ? `<p>${q.off === 'free' ? 'Free of charge.' : `${icon('gold', q.off)} off.`}</p>` : ''}${site === null ? '<p class="wide">Pick one from the sites on the left.</p>' : ''}<div class="narrow">${siteRow()}</div>${skip}`;
    case 'steal': case 'giveMark': case 'stealScheme': case 'summon': case 'prank': case 'duel': case 'gift': case 'spy': case 'giveFor': return `<h2>${({ summon: () => 'Who gets the summons?', prank: () => 'Choose your victim', duel: () => 'Choose an opponent', gift: () => `Who gains ${rich(list(q.what))}?`, spy: () => `Whose patron do you look at? You take up to ${icon('gold', q.n)}.`, giveFor: () => `Who gets ${rich(list(q.give))}? You gain ${rich(list(q.get))}.` }[q.type] || (() => 'Choose a rival'))()}</h2>${q.type === 'summon' ? comCard(q.card) : ''}<div class="row">${q.targets.map(i => `<button class="btn" data-a="target" data-i="${i}">${nm(i)}</button>`).join('')}</div>`;
    case 'buildTop': return `<h2>Pick an empty building space on the map</h2><p>You build this site for free.</p><div class="narrow">${siteCard(q.site)}</div>`;
    case 'convert': return `<h2>Exchange an adventurer?</h2><p>Give one of yours and take ${icon(q.to, 1)} from the supply.</p><div class="row">${q.from.map(k => `<button class="btn" data-a="good" data-k="${k}">${icon(k, me.res[k])}</button>`).join('')}</div>${skip}`;
    case 'maybe': return `<h2>${rich(describe([['maybe', q.ops, q.cost]]).replace(/\.$/, '?'))}</h2><div class="row"><button class="btn go" data-a="option" data-i="0">Yes</button><button class="btn" data-a="skip">No</button></div>`;
    case 'refund': return `<h2>Take back an adventurer?</h2><p>One of the kinds you spent on that quest.</p><div class="row">${q.from.map(k => `<button class="btn" data-a="good" data-k="${k}">${icon(k, 1)}</button>`).join('')}</div>${skip}`;
    case 'block': return '<h2>Close a location</h2><p>Pick an empty location on the map.</p>';
    case 'retrieve': return '<h2>Take back a crew</h2><p>Pick a location whose socket glows gold. You can place that crew again.</p>';
    case 'reassign': return `<h2>Call a crew back?</h2><p>Pick one of your crews whose socket glows gold. It returns to your pool and you can send it again on a later turn this round. A crew called back from the harbour is not reassigned.</p>${skip}`;
    case 'choose': return `<h2>Choose one</h2><div class="row">${q.options.map((o, i) => `<button class="btn" data-a="option" data-i="${i}">${rich(describe(o).replace(/\.$/, ''))}</button>`).join('')}</div>`;
    case 'discard': return `<h2>Discard ${q.left} intrigue card${q.left > 1 ? 's' : ''}</h2><p>Choose from the bar at the bottom.</p>`;
    case 'dropCom': return `<h2>Discard a quest${q.optional ? '?' : ''}</h2>${q.renown ? `<p>Discarding one gains ${icon('renown', q.renown)}.</p>` : ''}${q.targets.map(id => comCard(id, `data-a="card" data-id="${id}"`)).join('')}${skip}`;
    case 'seed': return `<h2>Put an adventurer on a location (${q.left} left)</h2><p>Choose one of yours, then a location whose socket glows gold. Each goes to a different location.</p><div class="row">${GOODS.map(k => `<button class="btn ${seedGood === k ? 'go' : ''}" data-a="seed" data-k="${k}" ${me.res[k] ? '' : 'disabled'}>${icon(k, me.res[k])}</button>`).join('')}</div>`;
    case 'copy': return `<h2>Use an occupied location</h2>${q.fee ? `<p>You pay ${rich(list(q.fee))} for it.</p>` : ''}<p>Pick one whose socket glows gold.</p>`;
    case 'harbourBack': return `<h2>Take back a crew from Whisper Harbour</h2><p>Pick one of your crews at a berth whose socket glows gold. Then you place ${q.n} crews at once.</p>`;
    case 'place': return `<h2>Place a crew now${q.left > 1 ? ` (${q.left} to place)` : ''}</h2><p>${me.crew} left. Pick a location whose socket glows gold.</p>`;
    case 'draft': return `<h2>Keep a quest</h2><p>The rest go to the player on your left.</p>${q.cards.map(id => comCard(id, `data-a="card" data-id="${id}"`)).join('')}`;
    case 'stealOne': return `<h2>Take an adventurer from a rival</h2>${[...new Set(q.options.map(o => o[0]))].map(i => `<p><b>${nm(i)}</b></p><div class="row">${q.options.filter(o => o[0] === i).map(([, k]) => `<button class="btn" data-a="steal1" data-i="${i}" data-k="${k}">${icon(k, G.players[i].res[k])}</button>`).join('')}</div>`).join('')}`;
    case 'passSummons': return `<h2>Pass a summons</h2><div class="row">${q.options.map(([c, i], k) => `<button class="btn" data-a="option" data-i="${k}">${esc(COMMISSIONS[c].name)} to ${nm(i)}</button>`).join('')}</div>`;
    case 'stealMix': return `<h2>Take from a rival</h2><div class="row">${q.options.map(([i, o], k) => `<button class="btn" data-a="option" data-i="${k}">${nm(i)}: ${rich(list(o))}</button>`).join('')}</div>`;
    case 'mug': return `<h2>Take an adventurer and ${icon('gold', q.n)} from a rival</h2><p>They get this intrigue card afterwards.</p>${[...new Set(q.options.map(o => o[0]))].map(i => `<p><b>${nm(i)}</b></p><div class="row">${q.options.filter(o => o[0] === i).map(([, k]) => k ? `<button class="btn" data-a="steal1" data-i="${i}" data-k="${k}">${icon(k, G.players[i].res[k])}</button>` : `<button class="btn" data-a="target" data-i="${i}">Gold only</button>`).join('')}</div>`).join('')}`;
    case 'seize': return "<h2>Take over a rival's site</h2><p>Pick one whose socket glows gold.</p>";
    case 'shove': return "<h2>Move a rival's crew</h2><p>Pick a location whose socket glows gold.</p>";
    case 'shoveTo': return `<h2>Move ${nm(q.who)}'s crew where?</h2><p>Pick an unoccupied location. They may use it.</p>`;
    case 'raze': return '<h2>Discard one of your sites</h2><p>Pick one of your sites with no crew on it. Then you build a site from the row for free.</p>';
    case 'offer': return `<h2>${esc(G.players[q.to].name)} makes an offer</h2><p>Give ${rich(list(q.give))} to gain ${rich(list(q.get))}?</p><div class="row"><button class="btn go" data-a="option" data-i="0">Give</button><button class="btn" data-a="skip">No thanks</button></div>`;
    case 'rowSite': return `<h2>Use a site in the row</h2><p>One of your unplaced crews goes there and you use the site as if you owned it.</p>${q.targets.map(i => siteCard(G.siteRow[i], `data-a="index" data-i="${i}"`, true)).join('')}`;
    case 'plant': return `<h2>Leave ${icon('marker', 1)} somewhere</h2><p>Pick a location whose socket glows gold. Whoever goes there next takes the marker.</p>`;
    case 'stash': return `<h2>Leave ${rich(list(q.what))} somewhere${q.left > 1 ? ` (${q.left} locations to go)` : ''}</h2><p>Pick a location whose socket glows gold, occupied or not. Whoever goes there next takes it, possibly you.</p>`;
    case 'claim': return '<h2>Take what was left on a location</h2><p>Pick one whose socket glows gold.</p>';
  }
}
function spotDetail() {
  const s = spotInfo(G, sel); if (!s) { sel = null; return ''; } const why = placing() ? whyNot(G, G.me, sel) : null;
  return `<h2>${spotName(sel, s)}</h2><p class="muted">${s.group ? esc(s.group) + '. ' : ''}${s.module ? esc(MODULES[s.module].name) + '. ' : ''}${s.owner !== undefined ? `Owned by ${nm(s.owner)} (owner's share when a rival visits: ${rich(describeToll(s.toll))})` : ''}</p><p>${rich(describe(s.ops))}</p>${G.stash[sel] ? `<p>Left here: ${rich(list(G.stash[sel]))}. The next visitor takes it.</p>` : ''}${inHarbour(s) ? `<p>${G.pilotDue ? 'The pilot plays an intrigue card here but is not reassigned.' : 'This crew is reassigned after everyone has finished placing.'}</p>` : ''}${placing() ? `<div class="row"><button class="btn go" data-a="place" ${why ? 'disabled' : ''}>${G.pilotDue ? 'Send the pilot' : 'Send crew'}</button><button class="btn" data-a="unsel">Back</button>${why ? `<span>${esc(why)}</span>` : ''}</div>` : '<div class="row"><button class="btn" data-a="unsel">Close</button></div>'}`;
}
const siteRow = () => { const b = pend()?.type === 'build', r = placing() ? rowPlaces(G, G.me) : []; return G.siteRow.map((id, i) => siteCard(id, b ? `data-a="site" data-i="${i}"` : r.includes(i) ? `data-a="rowsite" data-i="${i}" title="Send a crew here (once per round)"` : '', b ? site === i : r.includes(i))).join(''); };
const feedBox = () => '<section class="feed"><h3>Log and chat</h3><div class="feedlist log"></div><form class="chat"><input type="text" name="text" maxlength="240" placeholder="Message" aria-label="Message" autocomplete="off"><button class="btn">Send</button></form></section>';
const feed = () => G.log.map(l => l.chat ? `<p class="say"><b>${nm(l.p)}:</b> ${esc(l.chat)}</p>` : l.p === null ? `<p class="r">${rich(l.text)}</p>` : `<p><b>${nm(l.p)}</b> ${rich(l.text)}</p>`).join('');
const markNote = () => { const t = markTotal(G), left = trackLeft(G); return `<p class="muted">Markers off the track: ${t} of ${TRACK}. Each one held costs ${icon('renown', markRate(t) || 1)} at the end${t ? '' : ' (the first)'}, rising by 1 for every 3 more, up to 9. ${left ? `${left} left on the track.` : `The track is empty: every marker you should take costs ${icon('renown', EMPTY_TRACK)} at once.`}</p>`; };
function body() {
  const me = G.players[G.me];
  const ready = ids => { const ok = canComplete(G, G.me); return ids.map(id => `<div class="cdwrap ${ok.includes(id) ? 'ready' : ''}">${ok.includes(id) ? '<span class="badge" title="You can complete this now">Ready</span>' : ''}${comCard(id, '', ok.includes(id))}</div>`).join(''); };
  if (tab === 'mine') { const pa = PATRONS[me.patron], sc = scorePlayer(G, G.me), av = supplyLeft(G);
    return `${resRow(me)}<p class="muted">In the supply: ${GOODS.map(x => icon(x, av[x])).join(' ')}</p>${G.opts.market ? markNote() : ''}<p class="muted">${me.crew} crew left, ${me.hand.length} intrigue card${me.hand.length === 1 ? '' : 's'}${me.mate ? ', you have the First Mate' : ''}${G.pilot?.next === G.me ? ', you have engaged the Harbour Pilot' : ''}.</p>`
      + `<h3>Quests in hand</h3>${ready(me.coms) || '<p class="muted">None. Visit the Quest Hall to take one.</p>'}`
      + `<h3>Your patron (${me.revealed ? 'revealed' : 'secret'})</h3><div class="cd ksch patron"><b>${esc(pa.name)}</b>${pa.line ? ` <span class="muted">${esc(pa.line)}</span>` : ''}<br>${patronText(pa)}<br><small>If the game ended now you would score ${sc.total}: ${sc.renown} victory points, ${sc.patron} from your patron, ${sc.adventurers} for adventurers, ${sc.gold} for gold${G.opts.market ? `, ${sc.markers || 0} for ${me.markers} marker${me.markers === 1 ? '' : 's'} held` : ''}.</small></div>`
      + `<h3>Completed</h3>${me.done.map(id => comCard(id)).join('') || '<p class="muted">Nothing yet.</p>'}`; }
  if (/^p\d+$/.test(tab)) { const i = +tab.slice(1), p = G.players[i];
    return `<div class="pl ${actor(G) === i ? 'on' : ''}"><div class="h">${piece(i)}<b>${nm(i)}</b><span class="muted">House ${HOUSES[room.seats[i].color]}${room.seats[i].bot ? `, ${LEVELS[room.seats[i].bot].name.toLowerCase()} bot` : room.seats[i].online ? '' : ', offline'}</span></div>${resRow(p)}<p>${p.crew} crew left, ${p.handCount} intrigue card${p.handCount === 1 ? '' : 's'}, ${p.done.length} completed${p.mate ? ', has the First Mate' : ''}${G.pilot?.next === i ? ', has engaged the Harbour Pilot' : ''}.</p></div>`
      + `${p.patron ? `<h3>Patron (${p.revealed ? 'revealed' : 'seen'})</h3><div class="cd ksch patron"><b>${esc(PATRONS[p.patron].name)}</b><br>${patronText(PATRONS[p.patron])}</div>` : ''}<h3>Quests in hand</h3>${p.coms.map(id => comCard(id)).join('') || '<p class="muted">None.</p>'}<h3>Completed</h3>${p.done.map(id => comCard(id)).join('') || '<p class="muted">Nothing yet.</p>'}`; }
  if (tab === 'offers') return `<h3>Quests on offer</h3>${G.comRow.map(id => comCard(id)).join('')}`;
  if (tab === 'sites') return `<h3>Sites to build</h3>${siteRow()}`;
  return '';
}
function results() {
  const o = G.players.map((_, i) => i).sort((a, b) => G.results[b].total - G.results[a].total || G.players[b].res.gold - G.players[a].res.gold);
  dlg.innerHTML = `<h2>${G.winners.map(i => nm(i)).join(' and ')} won</h2>${o.map(i => { const r = G.results[i], pa = PATRONS[G.players[i].patron]; return `<div class="sc"><div class="h">${piece(i)}<b>${nm(i)}</b><b>${r.total}</b></div><p>Victory points ${r.renown}, patron ${r.patron}, adventurers ${r.adventurers}, gold ${r.gold}${G.opts.market ? `, markers ${r.markers}` : ''}. ${icon('gold', G.players[i].res.gold)} left.</p><p class="muted">Served ${esc(pa.name)}: ${patronText(pa)}</p></div>`; }).join('')}<div class="row" style="margin-top:16px"><button class="btn go" data-a="close">Close</button></div>`;
  if (!dlg.open) dlg.showModal();
}
// In the rules, each word that has a symbol is followed by that symbol in brackets. Headings and names are left alone.
const WORD = /\b(adventurers? of your choice|dockhands?|smugglers?|navigators?|scholars?|gold|victory points?|markers?|quests?(?! Hall)|intrigue cards?)\b/gi;
const wordKey = w => { w = w.toLowerCase(); return w.includes('choice') ? 'any' : w.startsWith('quest') ? 'com' : w.startsWith('intrigue') ? 'scheme' : w.startsWith('victory') ? 'renown' : w.replace(/s$/, ''); };
function tagWords(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('h2, h3, .i, .row') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }), found = [];
  while (walk.nextNode()) found.push(walk.currentNode);
  for (const n of found) { const h = esc(n.data).replace(WORD, w => `${w} <span style="white-space:nowrap">(${icon(wordKey(w))})</span>`); if (h === esc(n.data)) continue; const t = document.createElement('template'); t.innerHTML = h; n.replaceWith(t.content); }
}
function rules() {
  dlg.innerHTML = `<h2>How to play</h2><p>Score the most victory points over eight rounds.</p>
  <h3>Your turn</h3><p>Send one crew to an empty location and take what it offers. Every location holds one crew, whatever the player count. You may then complete one quest by paying its cost. Play passes round the table until every crew is placed.</p>
  <h3>Crews</h3><p>With 2, 3, 4, 5 or 6 players each house has ${[2, 3, 4, 5, 6].map(n => CREW[n]).join(', ')} crews. Everyone gets one more from round ${EXTRA_CREW_ROUND}. The long game (expansion) gives one more for the whole game below six players; six players always have two. If none of your crews has a legal location, you pass and may place later if one opens; once nobody can place, the remaining crews sit the round out.</p>
  <h3>Adventurers and gold</h3><p>The basic locations give 2 dockhands, 2 smugglers, 1 navigator, 1 scholar or 4 gold. Adventurers of your choice come mostly from sites and intrigue cards.</p>
  <h3>Quest Hall</h3><p>${ROWS.com} quests are on offer. The hall has three locations: take one and gain ${icon('gold', 2)}; take one and draw an intrigue card; or replace all ${ROWS.com} on offer first and then take one.</p>
  <h3>Building</h3><p>The Surveyors' Office lets you buy one of the ${ROWS.site} sites on offer and put it on an empty building space around the edge of the city. Each site on offer gains ${icon('renown', 1)} at the start of every round it stays unbuilt; whoever builds it takes those victory points. It starts with the first round. Six sites pile up goods or victory points when built and at the start of every round; their visitor takes the whole pile. You gain the owner's share whenever a rival uses your site. Nobody may own more than ${MAX_SITES} sites. Once the twelve building spaces are full, new sites go beyond the walls, below the city.</p>
  <h3>Harbour Pilot and First Mate</h3><p>The Pilotage Office, a site, engages the Harbour Pilot. Next round its holder places the pilot before anyone else and takes what that location offers; then the round starts as usual. Sent to a harbour berth, it plays an intrigue card but is not reassigned. Engaging the pilot while it is out calls it off its location; while it waits for next round, nobody else can engage it.</p>
  <h3>Intrigue cards and the harbour</h3><p>Intrigue cards are secret cards. The Bell Tower makes you first player and draws one. The three harbour berths each play one, without drawing. They fill in order: North, then Middle, then South. Once every crew is placed, harbour crews are reassigned in the order they arrived; the harbour is closed then. Every intrigue card changes the game. A summons is a quest a rival forces on you, which you must complete before any other.</p>
  <h3>Patron</h3><p>Your secret patron pays ${icon('renown', PATRON_PER_COM)} for each quest of two types, or one patron pays ${icon('renown', PATRON_PER_SITE)} for each site you own. ${MODULES.market.name} adds three patrons: one quest type of your choice at the end, its own quests and sites, and markers held. ${MODULES.vaults.name} adds three: every quest completed, its own quests and sites, and quests worth at least ${icon('renown', 10)}.</p>
  <h3>Supply</h3><p>There are ${supplyCap({ opts: {} })} adventurers of each kind, ${supplyCap({ opts: { market: true } })} when a module is in play. Those held by players, left on locations or piled on sites are not in the supply. When a kind runs out, nobody gains any more of it until some come back. Gold and victory points never run out.</p>
  <h3>Final scoring</h3><p>Victory points, plus your patron, plus 1 for every adventurer and 1 for every 2 gold left over. Ties go to whoever has the most gold.</p>
  <h3>${MODULES.vaults.name}</h3><p>A separate board with three locations: take a quest and play an intrigue card; take 1 adventurer of your choice or a dockhand and a smuggler; draw 2 intrigue cards. Its sites and cards put adventurers or gold on a location, occupied or not; the next crew sent there takes it first. Its quests are larger.</p>
  <h3>Both modules</h3><p>Playing with both always uses the long game, and ${BOTH_OUT.schemes} base intrigue cards, ${BOTH_OUT.coms} base quests and ${BOTH_OUT.sites} base sites are left out at random.</p>
  <h3>${MODULES.market.name}</h3><p>A separate board of rich deals that hand you markers. The track holds ${TRACK}. At the end each marker you hold costs the victory points shown by the track: 1 while up to 3 are off it, 2 with 4 to 6, 3 with 7 to 9, and so on up to 9. Markers held, sent out of the game and waiting on ${Object.values(SITES).find(x => x.ops.some(o => o[0] === 'collect')).name} all count. Returning a marker to the track lowers the cost for everyone; sending one out of the game does not. When the track is empty, each marker you should take costs ${icon('renown', EMPTY_TRACK)} at once instead. ${SITES[Object.keys(SITES).find(i => SITES[i].collect || SITES[i].ops.some(o => o[0] === 'collect'))].name} gains a marker from the track when built and at the start of each round; its visitor takes them all and, for each, may call one of their crews placed this round back to their pool.</p>
  <h3>Room options</h3><p>Serious mode leaves out the intrigue cards that run on luck or chaos. Pranks add intrigue cards that change how the game looks to a rival, never the rules. With a turn timer, a turn that runs out is finished automatically with simple legal choices.</p>
  <h3>Bots</h3><p>In the lobby the host can give free seats to bots and set each one's difficulty. They follow the same rules and see only what a player in their seat would see.</p>${Object.values(LEVELS).map(l => `<p><b>${l.name}.</b> ${l.text}</p>`).join('')}
  <h3>Icons</h3><p class="row">${Object.keys(SHAPES).map(k => `<span>${icon(k)} ${LABEL[k] || k}</span>`).join('')}</p><div class="row" style="margin-top:16px"><button class="btn go" data-a="close">Close</button>${tut ? '' : room ? '<a class="btn" href="/?tutorial" target="_blank" rel="noopener">Tutorial in a new tab</a>' : '<button class="btn" data-a="tutorial">Play the tutorial</button>'}</div>`;
  tagWords(dlg);
  if (!dlg.open) dlg.showModal();
}

function prankNote() { // always say why the screen looks wrong
  const mine = (G.pranks || []).filter(x => x.on === G.me); if (!mine.length || G.step === 'over') return '';
  return `<p class="prank">${mine.map(x => `Pranked by ${nm(x.by)}: ${{ spin: 'your pieces spin', goose: 'your pieces are geese', tiny: 'your pieces are tiny', name: `you are now ${nm(G.me)}`, grey: 'you see no colour', flip: 'locations are upside down', eels: 'every location is eels', fog: 'there is fog on your map', wobble: 'your map will not hold still', scrawl: 'everything is badly handwritten' }[x.type]}${x.left ? ` (${x.left} turn${x.left > 1 ? 's' : ''} left)` : ''}`).join('<br>')}</p>`;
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
  for (const col of document.querySelectorAll('[data-p]')) {
    const i = +col.dataset.p, a = was.res[i], b = now.res[i]; if (!a || !b) continue;
    for (const cell of col.querySelectorAll('[data-k]')) {
      const k = cell.dataset.k; if (!(b[k] > a[k])) continue; countUp(cell.querySelector('b'), a[k], b[k]); cell.classList.add('gain');
      const src = k === 'markers' ? document.querySelectorAll('.trk.pen .hex')[tileOf(was.taken + 1)] : from;
      if (cell.offsetParent) fly(src, cell, cell.querySelector('svg'));
    }
  }
  if (now.round === was.round + 1) { const m = $('.rd.cur .rmark'), tile = m?.closest('.rd'), prev = tile?.previousElementSibling; if (prev) m.animate([{ transform: `translateX(${prev.offsetLeft - tile.offsetLeft}px)` }, { transform: 'none' }], { duration: ms('--t-slide'), easing: 'cubic-bezier(.3,0,.2,1)' }); }
}
function render() {
  if (!G) { lobby(); return; }
  const acts = G.log.filter(l => !l.chat), key = JSON.stringify([G.pending, G.round, actor(G), acts.length, acts.at(-1)]); if (key !== askKey) { askKey = key; mix = {}; give = {}; site = null; sel = null; seedGood = null; if (G.pending && myTurn() && !drawerOpen) { drawerOpen = true; store.set('drawer', true); } } // a new choice for you opens the panel that asks it
  if (!$('.table')) {
    app.innerHTML = `<div class="table"><div class="mapback" aria-hidden="true" style="background-image:url(${ART.images[1920]})"></div><div class="maplayer" aria-hidden="true"><img class="art" alt="" draggable="false" decoding="async" src="${ART.images[1920]}" style="${at([ART.x, ART.y, ART.w, ART.h])}">${insetArt()}</div><section class="map" aria-label="City board"><div class="world"></div></section><div class="hudtop"><header class="bar"></header><nav class="who" aria-label="Players"></nav><div class="hudr"></div></div><aside class="left" aria-label="Sites and chat"><section class="lsites"></section>${feedBox()}</aside><div class="edgetrk"></div><div class="zoom"><button class="brass" data-a="zin" aria-label="Zoom in">+</button><button class="brass" data-a="zout" aria-label="Zoom out">-</button><button class="brass fit" data-a="fit">Fit</button></div><aside class="side" id="panel"><div class="now"></div><div class="tabs" role="tablist"></div><div class="body"></div>${feedBox()}</aside><footer class="hand" aria-label="Your intrigue cards"></footer></div>`; bindMap($('.map'));
  }
  $('.bar').innerHTML = `<h1>Floodmark</h1><span class="st">Round <b>${G.round}</b>/${G.rounds}</span>${G.round < EXTRA_CREW_ROUND && G.step !== 'over' ? `<span class="st">Extra crew from round ${EXTRA_CREW_ROUND}</span>` : ''}`;
  $('.hudr').innerHTML = `<span class="clock" aria-label="Time left this turn" hidden></span><button class="brass" data-a="drawer" aria-controls="panel" aria-expanded="${drawerOpen}">${drawerOpen ? 'Hide panel' : 'Show panel'}</button><button class="brass" data-a="sound" aria-pressed="${soundOn}" title="Chime when it is your turn">${soundOn ? 'Sound on' : 'Sound off'}</button><button class="brass" data-a="rules">Rules</button><button class="brass" data-a="leave">Leave</button>`; tick();
  $('.world').innerHTML = nodes(); fitSites(); $('.edgetrk').innerHTML = edgeTracks();
  $('.lsites').innerHTML = `<h3>Sites to build</h3>${pend()?.type === 'build' && myTurn() ? `<p class="hint">${site === null ? 'Click a site, then an empty building space on the map.' : 'Now click an empty building space on the map.'}</p>` : ''}${siteRow()}`;
  $('.now').className = 'now' + (myTurn() ? ' me' : ''); $('.now').innerHTML = prompt() + prankNote();
  $('.table').className = ['table', drawerOpen ? 'open' : '', ['play', 'discard'].includes(pend()?.type) ? 'handup' : '', ...['grey', 'flip', 'fog', 'wobble', 'scrawl'].filter(t => pranked(G.me, t))].join(' ');
  // Right panel tabs: your house, one per other player, the offer, and at narrow sizes the sites and the chat from the left column.
  const tabs = [['mine', 'My house'], ...G.players.map((p, i) => i === G.me ? null : ['p' + i, `${piece(i)} ${nm(i)}`]).filter(Boolean), ['offers', 'On offer'], ['sites', 'Sites', 'narrow'], ['log', 'Chat', 'narrow']];
  if (!tabs.some(([k]) => k === tab)) tab = 'mine';
  $('.tabs').innerHTML = tabs.map(([k, n, c]) => `<button role="tab" class="${c || ''}" aria-selected="${tab === k}" data-a="tab" data-k="${k}">${n}</button>`).join('');
  $('.body').innerHTML = body(); $('.side').classList.toggle('chatting', tab === 'log'); document.title = `${myTurn() ? 'Your turn: ' : ''}${G.players[G.me].name}, Floodmark`;
  $('.who').innerHTML = G.players.map((p, i) => { const on = actor(G) === i; return `<button class="chip ${on ? 'on' : ''}" data-a="tab" data-k="${i === G.me ? 'mine' : 'p' + i}" data-p="${i}" ${on ? 'aria-current="true"' : ''}>${piece(i)}<span><b>${nm(i)}${i === G.me ? ' (you)' : ''}</b><small>${on ? 'Playing now' : room.seats[i].online ? 'Waiting' : 'Offline'}</small></span><span class="nums" title="Victory points"><span data-k="renown">${ticon('gem')}<b>${p.res.renown}</b></span><small>${p.crew} crew</small></span>${G.first === i ? `<span class="first" title="First player this round">1st</span>` : ''}</button>`; }).join('');
  const who = $('.who'), lit = who.querySelector('.on'); if (lit) who.scrollLeft = lit.offsetLeft - who.offsetLeft - (who.clientWidth - lit.offsetWidth) / 2;
  $('.hand').classList.toggle('pick', ['play', 'discard'].includes(pend()?.type)); $('.hand').innerHTML = `<h3>${pend()?.type === 'play' ? 'Play one of these' : pend()?.type === 'discard' ? 'Discard one' : 'Your intrigue cards'}</h3>${G.players[G.me].hand.map(id => schemeCard(id, `data-a="scheme" data-id="${id}"`)).join('') || '<p class="muted">None. The Bell Tower and the Back Stair let you draw one.</p>'}`;
  if (!opened) { opened = true; cam.fitted = true; } frameStage(); motion();
  document.querySelectorAll('.feedlist').forEach(e => { const end = e.scrollHeight - e.scrollTop - e.clientHeight < 60; e.innerHTML = feed(); if (end) e.scrollTop = e.scrollHeight; });
  const mine = myTurn() && G.step !== 'over'; if (mine && !wasMine) turnSignal(); wasMine = mine;
  const now = G.step === 'over' ? null : actor(G); if (now !== lastActor && now !== null) $('.who .chip.on')?.classList.add('flash'); lastActor = now; // whoever's turn it is now: their chip flashes for everyone
  if (G.step === 'over' && !resultsShown) { resultsShown = true; results(); } if (G.step !== 'over' && resultsShown) { resultsShown = false; dlg.close(); }
}

// ---------- input ----------
const actions = {
  tutorial: tutor, tutnext: () => tut.next(), tutplay: () => tut.playOn(), tutend: endTutorial, bot: d => send({ t: 'bot', level: d.k }),
  rules, results, close: () => dlg.close(), start: () => send({ t: 'start' }), cover: () => send({ t: 'cover' }), lobby: () => send({ t: 'lobby' }), color: d => send({ t: 'color', color: +d.i }), remove: d => send({ t: 'remove', seat: +d.i }),
  // Leaving only disconnects this browser: the seat stays, shown offline, and the room code or the invite link takes you back to it.
  leave: () => { if (tut) { endTutorial(); return; } dlg.innerHTML = `<h2>Leave room ${room.code}?</h2><p>Your seat is kept. To come back, enter the room code ${room.code} on the start screen or open the invite link.${G && G.step !== 'over' ? ' Until then you show as offline, and the host can play simple steps for you when it is your turn.' : ''}</p><div class="row" style="margin-top:16px"><button class="btn go" data-a="leaveok">Leave</button><button class="btn" data-a="close">Stay</button></div>`; if (!dlg.open) dlg.showModal(); },
  leaveok: () => { leftCode = room.code; dlg.close(); room = G = null; ends = null; resultsShown = false; opened = false; askKey = ''; history.replaceState(null, '', '/'); ws.close(); door(); },
  invite: async () => { const u = location.origin + '/?room=' + room.code; try { await navigator.clipboard.writeText(u); toast('Invite link copied'); } catch { toast(u); } },
  sound: () => { soundOn = !soundOn; store.set('sound', soundOn); if (soundOn) chime(); render(); },
  zin: () => centre(ZOOM.step), zout: () => centre(1 / ZOOM.step), fit: () => fit(true), drawer: () => { drawerOpen = !drawerOpen; store.set('drawer', drawerOpen); cam.fitted = true; render(); }, tab: d => { tab = d.k; if (!drawerOpen) { drawerOpen = true; store.set('drawer', true); cam.fitted = true; } render(); $('.body').scrollTop = 0; if (tab === 'log') { const f = $('.side .feedlist'); f.scrollTop = f.scrollHeight; } },
  spot: d => { const q = pend(); if (q) { if (targetable(d.id)) move(q.type === 'seed' ? { spot: d.id, good: seedGood } : { spot: d.id }); else if (q.type === 'seed' && !seedGood) toast('Choose an adventurer first'); return; } sel = sel === d.id ? null : d.id; render(); },
  scheme: d => {
    if (pend()?.type === 'discard') { move({ card: d.id }); return; }
    const play = pend()?.type === 'play';
    if (play && matchMedia('(min-width:1101px) and (min-height:701px)').matches) { move({ card: d.id }); return; } // full text is already visible
    dlg.innerHTML = `<h2>${play ? 'Play this intrigue card?' : 'Your intrigue card'}</h2>${schemeCard(d.id)}<div class="row" style="margin-top:14px">${play ? `<button class="btn go" data-a="card" data-id="${d.id}">Play intrigue card</button>` : ''}<button class="btn" data-a="close">Close</button></div>${play ? '' : '<p class="muted" style="margin-top:10px">Send a crew to a Whisper Harbour berth to play an intrigue card.</p>'}`; dlg.showModal();
  },
  place: () => move({ spot: sel }), unsel: () => { sel = null; render(); }, skip: () => move({ skip: true }),
  site: d => { site = site === +d.i ? null : +d.i; render(); },
  plot: d => { if (pend()?.type === 'buildTop') { if (pend().targets.includes(d.id)) move({ plot: d.id }); return; } if (pend()?.type !== 'build') { toast("Build here from the Surveyors' Office"); return; } if (site === null) { toast('Choose a site first'); return; } move({ index: site, plot: d.id }); },
  option: d => move({ option: +d.i }), seed: d => { seedGood = d.k; render(); },
  index: d => move({ index: +d.i }), card: d => { if (dlg.open) dlg.close(); move({ card: d.id }); }, target: d => move({ target: +d.i }), good: d => move({ good: d.k }), steal1: d => move({ target: +d.i, good: d.k }), rowsite: d => move({ row: +d.i }),
  mix: d => { const o = d.w === 'give' ? give : mix; o[d.k] = Math.max(0, (o[d.k] || 0) + +d.d); if (d.w === 'give' && total(mix) > total(give)) mix = {}; render(); },
  ok: () => move(pend().type === 'swap' ? { give, goods: mix } : { goods: mix }),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { e.preventDefault(); actions[b.dataset.a](b.dataset); } });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; if (f.matches('.chat')) { const t = f.elements.text; if (t.value.trim()) { send({ t: 'chat', text: t.value }); if (ws?.readyState === 1) t.value = ''; } return; }
  const name = f.elements.name.value; store.set('name', name); if (e.submitter?.value !== 'create') { const code = f.elements.code.value.trim().toUpperCase(), token = store.get('seat.' + code); if (!code) { toast('Enter a room code, or create a new room'); return; } send(token ? { t: 'resume', code, token } : { t: 'join', code, name }); } else send({ t: 'create', name }); });
document.addEventListener('change', e => { const b = e.target.closest('[data-bot]'); if (b) { send({ t: 'bot', seat: +b.dataset.bot, level: b.value }); return; } const f = e.target.closest('#opts'); if (f) send({ t: 'options', opts: readOpts(f) }); });
if (new URLSearchParams(location.search).has('tutorial')) tutor();
connect();
