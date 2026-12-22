import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, act, moves, actor, view, RuleError, whyNot, plotTerms } from '../shared/engine.js';
import { COMMISSIONS, SITES, SCHEMES, PATRONS, SPOTS, PLOTS, needsTide, describe, describePerk, describePatron } from '../shared/data.js';

const rng = s => () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
function play(n, opts, seed) {
  const r = rng(seed); let S = newGame(Array.from({ length: n }, (_, i) => 'P' + i), opts, seed), steps = 0;
  const total = S.schemeDeck.length + n * 2, coms = S.comDeck.length + 5 + n * 2, seen = new Set();
  while (actor(S) !== null) {
    assert.ok(++steps < 5000, 'game must end');
    if (S.pending) seen.add(S.pending.type);
    let ms = moves(S, r); assert.ok(ms.length, 'a move must exist: ' + JSON.stringify(S.pending));
    if (S.pending?.type === 'finish') ms = ms.slice(0, 1);
    S = act(S, actor(S), ms[Math.floor(r() * ms.length)]);
    for (const p of S.players) for (const v of [...Object.values(p.res), p.markers, p.crew]) assert.ok(Number.isInteger(v) && v >= 0);
    assert.equal(S.schemeDeck.length + S.schemeDiscard.length + S.players.reduce((a, p) => a + p.hand.length, 0), total);
    assert.equal(S.comDeck.length + S.comRow.length + S.players.reduce((a, p) => a + p.coms.filter(i => !COMMISSIONS[i].summons).length + p.done.length, 0), coms);
  }
  assert.equal(S.round, opts.long ? 10 : 8);
  return { S, seen };
}
test('random games finish legally in every configuration', () => {
  const seen = new Set();
  for (const vaults of [false, true]) for (const market of [false, true]) for (const long of [false, true])
    for (let n = 2; n <= 6; n++) for (let s = 1; s <= 6; s++) play(n, { vaults, market, long, sixth: true, tide: s % 2 === 0 }, s * 7919 + n).seen.forEach(x => seen.add(x));
  assert.deepEqual([...seen].sort(), ['any', 'block', 'build', 'com', 'copy', 'dive', 'duel', 'finish', 'giveMark', 'payAny', 'play', 'prank', 'retrieve', 'steal', 'stealScheme', 'summon', 'swap', 'tide'].sort());
});
test('illegal moves are refused and change nothing', () => {
  const S = newGame(['A', 'B'], {}, 5), before = JSON.stringify(S), me = actor(S);
  for (const m of [null, {}, { spot: 'nope' }, { spot: '__proto__' }, { spot: 'lender' }, { spot: 'h1' }, { skip: true }]) assert.throws(() => act(S, me, m), RuleError);
  assert.throws(() => act(S, 1 - me, { spot: 'causeway' }), RuleError);
  const T = act(S, me, { spot: 'eel' });
  for (const goods of [{ timber: 3 }, { timber: -1, ink: 3 }, { coin: 2 }, { timber: 0.5, ink: 1.5 }, null]) assert.throws(() => act(T, me, { goods }), RuleError);
  assert.equal(JSON.stringify(S), before);
});
test('flooded ground costs a ferry and pays an extra good', () => {
  let S = newGame(['A', 'B'], { tide: true }, 5); S.tides[0] = 1; const me = actor(S), coin = S.players[me].res.coin;
  const T = act(S, me, { spot: 'boom' });
  assert.equal(T.players[me].res.coin, coin - 2); assert.equal(T.players[me].res.timber, 4); assert.deepEqual([T.pending.type, T.pending.n], ['any', 1]);
  S.players[me].res.coin = 1; assert.match(whyNot(S, me, 'boom'), /ferry/); assert.equal(whyNot(S, me, 'glass'), null);
});
test('without the tide nothing floods and no tide cards appear', () => {
  const S = newGame(['A', 'B'], { vaults: true, market: true, long: true }, 5); assert.deepEqual(S.tides, Array(10).fill(0));
  const cards = [...[...S.comDeck, ...S.comRow, ...S.players.flatMap(p => p.coms)].map(i => COMMISSIONS[i]), ...[...S.siteDeck, ...S.siteRow].map(i => SITES[i]), ...[...S.schemeDeck, ...S.players.flatMap(p => p.hand)].map(i => SCHEMES[i]), ...S.players.map(p => PATRONS[p.patron])];
  assert.ok(!cards.some(needsTide)); assert.equal(plotTerms(S, 'l1').renown, plotTerms(S, 'h1').renown);
});
test('scheming crews are placed again once every crew is down', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S); for (const p of S.players) { p.crew = 1; p.hand = ['b' + Object.values(SCHEMES).findIndex(x => x.name === 'Generous Accounting'), ...p.hand]; }
  S = act(S, me, { spot: 'bridge' }); S = act(S, me, { card: S.players[me].hand[0] }); S = act(S, 1 - me, { spot: 'causeway' });
  assert.equal(S.round, 1); assert.equal(actor(S), me); assert.deepEqual(S.occ.bridge, []); assert.match(whyNot(S, me, 'bridge'), /recalled/);
  S = act(S, me, { spot: 'counting' }); assert.equal(S.round, 2); assert.equal(S.recalling, false);
});
test('a summons blocks other commissions and vanishes when completed', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), p = S.players[me]; Object.assign(p.res, { timber: 20, brass: 20, glass: 20, ink: 20, coin: 40 }); const other = p.coms[0]; p.coms.push('s2');
  S = act(S, me, { spot: 'causeway' }); assert.equal(S.pending.type, 'finish'); assert.throws(() => act(S, me, { card: other }), RuleError);
  S = act(S, me, { card: 's2' }); assert.equal(S.players[me].done.length, 0); assert.ok(!S.players[me].coms.includes('s2')); assert.equal(S.players[me].res.renown, 2);
});
test('timed pranks run out after the victim has taken that many turns', () => {
  let S = newGame(['A', 'B'], {}, 5); const v = actor(S); S.pranks = [{ by: 1 - v, on: v, type: 'grey', left: 2 }, { by: 1 - v, on: v, type: 'spin', left: null }];
  for (let i = 0; i < 4; i++) { S = act(S, actor(S), { spot: 'causeway' }); while (S.pending) S = act(S, actor(S), { skip: true }); }
  assert.deepEqual(S.pranks.map(x => x.type), ['spin']);
});
test('views hide secrets', () => {
  const S = newGame(['A', 'B', 'C'], { vaults: true }, 9), v = view(S, 1);
  assert.equal(v.players[0].hand, null); assert.equal(v.players[0].patron, null); assert.ok(v.players[1].patron);
  for (const x of ['seed', 'comDeck', 'siteDeck', 'schemeDeck', 'schemeDiscard', 'dive', 'queue']) assert.ok(!(x in v)); assert.equal(v.tides.length, 2);
});
test('all content can be described and no locations overlap', () => {
  for (const c of Object.values(COMMISSIONS)) assert.doesNotMatch(describe(c.reward) + describePerk(c.perk), /undefined|NaN/);
  for (const c of [...Object.values(SITES), ...Object.values(SCHEMES)]) assert.doesNotMatch(describe(c.ops), /undefined|NaN/);
  for (const p of Object.values(PATRONS)) assert.doesNotMatch(describePatron(p), /undefined/);
  const all = [...Object.entries(SPOTS), ...Object.entries(PLOTS)];
  for (const [i, a] of all) for (const [j, b] of all) if (i < j) assert.ok(Math.abs(a.x - b.x) >= 208 || Math.abs(a.y - b.y) >= 116, i + ' overlaps ' + j);
});
