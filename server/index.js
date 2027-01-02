import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomInt } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { WebSocketServer } from 'ws';
import { newGame, say, act, view, actor, moves, RuleError, RULES, timeout } from '../shared/engine.js';
import { expansion, HOUSES, TIMERS } from '../shared/data.js';
import { choose, LEVELS, BOT_NAMES } from '../shared/bot.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DATA = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || join(ROOT, 'data');
const KEEP_MS = 14 * 864e5, MAX_ROOMS = 200;
mkdirSync(DATA, { recursive: true });
const db = new DatabaseSync(join(DATA, 'floodmark.db'));
db.exec('CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, body TEXT NOT NULL, updated INTEGER NOT NULL)');
const q = { get: db.prepare('SELECT body FROM rooms WHERE code = ?'), put: db.prepare('INSERT OR REPLACE INTO rooms VALUES (?, ?, ?)'), purge: db.prepare('DELETE FROM rooms WHERE updated < ?'), count: db.prepare('SELECT count(*) AS n FROM rooms') };
const purge = () => q.purge.run(Date.now() - KEEP_MS);
purge(); setInterval(purge, 36e5).unref();

// ---------- static files ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8' };
const server = http.createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/health') { res.end('ok'); return; }
    const base = path.startsWith('/shared/') ? ROOT : join(ROOT, 'public'), file = normalize(join(base, path === '/' ? 'index.html' : path));
    const allowed = path.startsWith('/shared/') ? join(ROOT, 'shared') + sep : base + sep;
    if (!file.startsWith(allowed) || !TYPES[extname(file)]) throw 0;
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)], 'cache-control': ['.woff2', '.webp'].includes(extname(file)) ? 'public, max-age=604800' : 'no-cache', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors 'none'" });
    res.end(body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); }
});

// ---------- rooms ----------
const live = new Map(); // code -> { room, sockets:Set }
function load(code) {
  if (typeof code !== 'string' || !/^[A-Z]{4}$/.test(code)) return null;
  if (!live.has(code)) {
    const row = q.get.get(code); if (!row) return null; const room = JSON.parse(row.body);
    if (room.game && room.game.v !== RULES) { room.game = null; room.opts = cleanOpts(room.opts); } // saved under older rules: back to the lobby
    room.seats.forEach((s, i) => { s.color ??= i; });
    live.set(code, { room, sockets: new Set() });
  }
  return live.get(code);
}
const save = r => q.put.run(r.room.code, JSON.stringify(r.room), Date.now());
const fail = (ok, msg) => { if (!ok) throw new RuleError(msg); };
const online = r => r.room.seats.map(s => !!s.bot || [...r.sockets].some(w => w.token === s.token));
// ---------- turn timer: a fresh allowance whenever a new turn starts ----------
const SECOND = Number(process.env.TURN_SECOND_MS) || 1000; // shortened by the tests
function arm(r) {
  const g = r.room.game, on = g && r.room.opts.timer && actor(g) !== null;
  if (!on) { clearTimeout(r.clock); r.turnNo = null; return; }
  if (r.turnNo === g.turnNo) return;
  clearTimeout(r.clock); r.turnNo = g.turnNo; const ms = r.room.opts.timer * SECOND; r.ends = Date.now() + ms;
  r.clock = setTimeout(() => {
    try { r.room.game = timeout(r.room.game); save(r); } catch (e) { console.error(e); r.turnNo = null; }
    broadcast(r);
  }, ms);
}
// ---------- bots: one move at a time, with a pause so people can follow; they stop while nobody is connected ----------
const simple = g => { const all = moves(g); return act(g, actor(g), all.find(x => x.skip) || all[0]); }; // one plain legal step
const BOT_MS = Number(process.env.BOT_MS ?? 1100);
function drive(r) {
  const due = () => { const g = r.room.game, who = g && actor(g); return g && who !== null && r.sockets.size ? r.room.seats[who]?.bot : null; };
  if (r.bot || !due()) return;
  r.bot = setTimeout(() => {
    r.bot = null; const level = due(); if (!level) return; const g = r.room.game;
    try { r.room.game = act(g, actor(g), choose(g, level)); }
    catch (e) { console.error(e); r.room.game = simple(g); } // never leave the table waiting for a bot
    save(r); broadcast(r);
  }, r.room.game.pending ? BOT_MS * 0.6 : BOT_MS);
}
function broadcast(r) {
  arm(r); drive(r);
  const up = online(r);
  for (const w of r.sockets) {
    const me = r.room.seats.findIndex(s => s.token === w.token);
    send(w, { t: 'room', code: r.room.code, me, host: r.room.host, opts: r.room.opts, seats: r.room.seats.map((s, i) => ({ name: s.name, color: s.color, online: up[i], bot: s.bot || null })), left: r.turnNo ? Math.max(0, r.ends - Date.now()) : null, game: r.room.game ? view(r.room.game, me) : null });
  }
}
const send = (w, o) => { if (w.readyState === 1) w.send(JSON.stringify(o)); };
const cleanName = n => { const s = String(n ?? '').replace(/[\p{C}<>{}]/gu, '').trim().slice(0, 18); fail(s, 'Enter a name'); return s; };
// The sixth seat and the long game come with the expansion, so they switch off without a module.
const cleanOpts = o => { const x = Object.fromEntries(['vaults', 'market', 'sixth', 'long', 'serious', 'pranks'].map(k => [k, o?.[k] === true])); if (x.serious) x.pranks = false; if (x.vaults && x.market) x.long = true; x.timer = TIMERS.includes(o?.timer) ? o.timer : 0; if (!expansion(x)) x.sixth = x.long = false; return x; };
const freeColor = s => HOUSES.findIndex((_, i) => !s.some(x => x.color === i));
const newToken = () => randomBytes(18).toString('base64url');
function enter(w, r, token) { leave(w); w.token = token; w.r = r; r.sockets.add(w); send(w, { t: 'joined', code: r.room.code, token }); broadcast(r); }
function leave(w) { const r = w.r; if (!r) return; r.sockets.delete(w); w.r = null; if (r.sockets.size) broadcast(r); else { clearTimeout(r.clock); clearTimeout(r.bot); r.bot = null; live.delete(r.room.code); } } // the clock stops while nobody is connected

const handlers = {
  create(w, m) {
    const name = cleanName(m.name); purge(); fail(q.count.get().n < MAX_ROOMS, 'The server is full. Try again later');
    let code; do code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[randomInt(23)]).join(''); while (load(code));
    const token = newToken(), r = { room: { code, host: 0, opts: cleanOpts(m.opts), seats: [{ name, token, color: 0 }], game: null }, sockets: new Set() };
    live.set(code, r); save(r); enter(w, r, token);
  },
  join(w, m) {
    const r = load(String(m.code ?? '').trim().toUpperCase()); fail(r, 'No room with that code');
    const name = cleanName(m.name), s = r.room.seats; fail(!r.room.game, 'That game has already started');
    fail(s.length < (r.room.opts.sixth ? 6 : 5), 'That room is full'); fail(!s.some(x => x.name.toLowerCase() === name.toLowerCase()), 'That name is taken in this room');
    const token = newToken(); s.push({ name, token, color: freeColor(s) }); save(r); enter(w, r, token);
  },
  resume(w, m) { const r = load(m.code); if (!r || !r.room.seats.some(s => s.token === m.token)) { send(w, { t: 'gone', code: m.code }); return; } enter(w, r, m.token); },
  options(w, m, r, me) { fail(me === r.room.host, 'Only the host can do that'); fail(!r.room.game, 'The game has started'); const o = cleanOpts(m.opts); fail(o.sixth || r.room.seats.length < 6, 'Six players are seated: keep a module and the sixth seat on'); r.room.opts = o; },
  color(w, m, r, me) {
    fail(!r.room.game, 'The game has started'); fail(Number.isInteger(m.color) && m.color >= 0 && m.color < HOUSES.length, 'No such piece');
    fail(!r.room.seats.some((s, i) => i !== me && s.color === m.color), 'Somebody already has that piece'); r.room.seats[me].color = m.color;
  },
  lobby(w, m, r, me) { fail(me === r.room.host, 'Only the host can do that'); fail(r.room.game?.step === 'over', 'The game is still running'); r.room.game = null; },
  // A bot takes a seat like anybody else. Its token is never sent out, so nobody can sit in for it.
  bot(w, m, r, me) {
    const s = r.room.seats; fail(me === r.room.host, 'Only the host can do that'); fail(!r.room.game, 'The game has started'); fail(Object.hasOwn(LEVELS, m.level), 'No such difficulty');
    if (m.seat !== undefined) { fail(Number.isInteger(m.seat) && s[m.seat]?.bot, 'That is not a bot'); s[m.seat].bot = m.level; return; }
    fail(s.length < (r.room.opts.sixth ? 6 : 5), 'The room is full');
    s.push({ name: BOT_NAMES.find(n => !s.some(x => x.name.toLowerCase() === n.toLowerCase())), token: newToken(), color: freeColor(s), bot: m.level });
  },
  remove(w, m, r, me) {
    fail(!r.room.game, 'The game has started'); fail(me === r.room.host && Number.isInteger(m.seat) && m.seat !== me && r.room.seats[m.seat], 'You cannot remove that player');
    const [s] = r.room.seats.splice(m.seat, 1); if (m.seat < r.room.host) r.room.host--;
    for (const x of [...r.sockets]) if (x.token === s.token) { r.sockets.delete(x); x.r = null; send(x, { t: 'gone', code: r.room.code }); }
  },
  start(w, m, r, me) { fail(me === r.room.host, 'Only the host can do that'); fail(!r.room.game || r.room.game.step === 'over', 'The game has started'); r.turnNo = null; r.room.game = newGame(r.room.seats.map(s => s.name), { ...r.room.opts }, randomInt(2 ** 31)); },
  move(w, m, r, me) { fail(r.room.game, 'The game has not started'); r.room.game = act(r.room.game, me, m.move); },
  chat(w, m, r, me) {
    fail(r.room.game, 'Chat opens when the game starts'); const text = String(m.text ?? '').replace(/\p{C}/gu, ' ').trim().slice(0, 240);
    fail(text, 'Write a message first'); say(r.room.game, me, text);
  },
  // The host can play one simple step for somebody who has disconnected, so the table is never stuck.
  cover(w, m, r, me) {
    fail(me === r.room.host, 'Only the host can do that'); const g = r.room.game, who = g && actor(g); fail(g && who !== null, 'Nothing to cover'); fail(!online(r)[who], 'That player is connected');
    r.room.game = simple(g);
  },
};

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
wss.on('connection', w => {
  w.alive = true; w.budget = 40;
  w.on('pong', () => { w.alive = true; }); w.on('error', () => {}); w.on('close', () => leave(w));
  w.on('message', raw => {
    if (w.budget-- <= 0) { w.close(1008, 'Too many messages'); return; }
    try {
      const m = JSON.parse(raw); fail(m && Object.hasOwn(handlers, m.t), 'Unknown message');
      if (['create', 'join', 'resume'].includes(m.t)) { handlers[m.t](w, m); return; }
      const r = w.r, me = r ? r.room.seats.findIndex(s => s.token === w.token) : -1; fail(me >= 0, 'You are not in a room');
      handlers[m.t](w, m, r, me); save(r); broadcast(r);
    } catch (e) {
      if (!(e instanceof RuleError || e instanceof SyntaxError)) console.error(e);
      send(w, { t: 'error', msg: e instanceof RuleError ? e.message : 'Something went wrong on the server' });
    }
  });
});
setInterval(() => { for (const w of wss.clients) w.budget = Math.min(40, w.budget + 10); }, 2000).unref();
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 30000).unref();
server.listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('Floodmark listening on port ' + server.address().port));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { db.close(); process.exit(0); });
