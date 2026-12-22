import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';

const PORT = 38417, dir = mkdtempSync(join(tmpdir(), 'floodmark-')); let proc;
async function boot() { proc = spawn('node', ['server/index.js'], { env: { ...process.env, PORT, DATA_DIR: dir, TURN_SECOND_MS: 10 }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => proc.stdout.once('data', r)); }
const halt = () => new Promise(r => { proc.once('exit', r); proc.kill('SIGTERM'); });
async function client() {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`), box = [], waits = []; await new Promise(r => ws.once('open', r));
  ws.on('message', d => { const m = JSON.parse(d); const i = waits.findIndex(w => w.f(m)); if (i >= 0) waits.splice(i, 1)[0].r(m); else box.push(m); });
  return { ws, send: o => ws.send(JSON.stringify(o)), wait: f => { const i = box.findIndex(f); if (i >= 0) return Promise.resolve(box.splice(i, 1)[0]); return new Promise((r, j) => { waits.push({ f, r }); setTimeout(() => j(new Error('timeout')), 4000).unref(); }); } };
}
test('create, join, play, restart the server and resume', async t => {
  t.after(async () => { await halt(); rmSync(dir, { recursive: true }); }); await boot();
  const a = await client(), b = await client(), is = x => m => m.t === x;
  a.send({ t: 'create', name: 'Ana', opts: { vaults: true, long: true, sixth: true } }); const seat = await a.wait(is('joined'));
  b.send({ t: 'join', name: 'ana', code: seat.code }); assert.match((await b.wait(is('error'))).msg, /taken/);
  b.send({ t: 'join', name: 'Bo', code: seat.code.toLowerCase() }); await b.wait(is('joined'));
  b.send({ t: 'start' }); assert.match((await b.wait(is('error'))).msg, /host/);
  a.send({ t: 'start' }); const m = await a.wait(x => x.t === 'room' && x.game); await b.wait(x => x.t === 'room' && x.game);
  assert.equal(m.game.players[1].patron, null); assert.ok(!JSON.stringify(m).includes('token'));
  const [on, off] = m.game.turn === 0 ? [a, b] : [b, a];
  off.send({ t: 'move', move: { spot: 'dock' } }); assert.match((await off.wait(is('error'))).msg, /turn/);
  on.send({ t: 'move', move: { spot: 'dock' } }); await on.wait(x => x.t === 'room' && x.game?.occ.dock);
  b.send({ t: 'chat', text: '  <b>ahoy</b>\n ' }); await a.wait(x => x.game?.log.some(l => l.p === 1 && l.chat === '<b>ahoy</b>'));
  await halt(); await boot();
  const c = await client(); c.send({ t: 'resume', code: seat.code, token: 'wrong' }); await c.wait(is('gone'));
  c.send({ t: 'resume', code: seat.code, token: seat.token }); const back = await c.wait(is('room')); assert.equal(back.game.occ.dock.length, 1); assert.equal(back.me, 0);
  if (back.game.turn === 1) { c.send({ t: 'cover' }); await c.wait(x => x.t === 'room' && Object.values(x.game?.occ || {}).filter(o => o.length).length === 2); }
  for (const p of ['/../package.json', '/%2e%2e/package.json', '/shared/../server/index.js', '/shared/%2e%2e/package.json']) assert.equal((await fetch(`http://localhost:${PORT}${p}`)).status, 404);
  assert.equal((await fetch(`http://localhost:${PORT}/health`)).status, 200); c.ws.close();
  // lobby: pieces, options, and a timer that finishes turns by itself
  const d = await client(), e = await client(); d.send({ t: 'create', name: 'Cy' }); const s2 = await d.wait(is('joined')); e.send({ t: 'join', name: 'Di', code: s2.code }); await e.wait(is('joined'));
  e.send({ t: 'color', color: 0 }); assert.match((await e.wait(is('error'))).msg, /already/); e.send({ t: 'color', color: 7 }); await d.wait(x => x.seats?.[1]?.color === 7);
  e.send({ t: 'options', opts: { serious: true } }); assert.match((await e.wait(is('error'))).msg, /host/);
  d.send({ t: 'options', opts: { serious: true, pranks: true, timer: 31 } }); await e.wait(x => x.opts?.serious && !x.opts.pranks && x.opts.timer === 0);
  d.send({ t: 'options', opts: { serious: true, timer: 30 } }); await e.wait(x => x.opts?.timer === 30);
  d.send({ t: 'start' }); const g = await e.wait(x => x.game); assert.ok(g.left > 0 && g.left <= 300);
  await e.wait(x => x.game?.turnNo >= 3 && x.game.log.some(l => l.text === 'ran out of time'));
  d.send({ t: 'lobby' }); assert.match((await d.wait(is('error'))).msg, /still running/); d.ws.close(); e.ws.close();
});
