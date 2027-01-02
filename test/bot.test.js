import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, act, actor } from '../shared/engine.js';
import { choose, LEVELS, BOT_NAMES } from '../shared/bot.js';
import { PATRONS } from '../shared/data.js';

const rng = s => () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
function play(levels, opts, seed, each = () => {}) {
  const r = rng(seed); let S = newGame(levels.map((_, i) => 'P' + i), opts, seed), steps = 0;
  while (actor(S) !== null) { assert.ok(++steps < 3000, 'game must end'); each(S, steps); S = act(S, actor(S), choose(S, levels[actor(S)], r)); } // act throws on an illegal move
  return S;
}
test('three difficulties, and a name for every seat', () => {
  assert.deepEqual(Object.keys(LEVELS), ['easy', 'medium', 'hard']); assert.equal(new Set(BOT_NAMES).size, BOT_NAMES.length); assert.ok(BOT_NAMES.length >= 6); for (const n of BOT_NAMES) assert.ok(n.length <= 18);
});
for (const [name, opts, seats] of [['base', { pranks: true }, 5], ['vaults', { vaults: true }, 3], ['market', { market: true }, 4], ['both modules, six seats', { vaults: true, market: true, sixth: true, long: true, pranks: true }, 6]])
  test(`bots finish legal games: ${name}`, () => { for (let s = 1; s <= 6; s++) play(Array.from({ length: seats }, (_, i) => s === 1 && i === 0 ? 'hard' : i % 2 ? 'medium' : 'easy'), opts, s * 97); });

test('a bot never uses what its seat cannot see', () => {
  const patrons = Object.keys(PATRONS).filter(i => !PATRONS[i].mod); let checked = 0;
  play(['medium', 'medium', 'medium'], {}, 31, (S, n) => {
    if (n % 9 || S.pending?.type === 'buildTop') return; const pi = actor(S), T = structuredClone(S), r = rng(n);
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const cards = mix([...T.schemeDeck, ...T.players.flatMap((p, i) => i === pi ? [] : p.hand)]), free = mix(patrons.filter(x => x !== T.players[pi].patron && !T.players.some((p, i) => T.players[pi].peek?.includes(i) && p.patron === x)));
    T.players.forEach((p, i) => { if (i === pi) return; p.hand = cards.splice(0, p.hand.length); if (!T.players[pi].peek?.includes(i) && !p.revealed) p.patron = free.pop(); });
    T.schemeDeck = cards; mix(T.comDeck); mix(T.siteDeck); T.seed = n;
    for (const level of Object.keys(LEVELS)) assert.deepEqual(choose(T, level, rng(n + 1)), choose(S, level, rng(n + 1)), level); checked++;
  });
  assert.ok(checked > 5);
});
