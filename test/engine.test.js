import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, act, moves, actor, view, RuleError, whyNot, scorePlayer, siteRenown, CREW, timeout } from '../shared/engine.js';
import { COMMISSIONS, SITES, SCHEMES, PATRONS, SPOTS, PLOTS, describe, describePerk, describePatron, markRate, SILLY, isPrank } from '../shared/data.js';

const rng = s => () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const scheme = name => 'b' + Object.values(SCHEMES).findIndex(x => x.name === name);
function play(n, opts, seed) {
  const r = rng(seed); let S = newGame(Array.from({ length: n }, (_, i) => 'P' + i), opts, seed), steps = 0;
  const total = S.schemeDeck.length + n * 2, coms = S.comDeck.length + 4 + n * 2, seen = new Set();
  while (actor(S) !== null) {
    assert.ok(++steps < 5000, 'game must end');
    if (S.pending) seen.add(S.pending.type);
    let ms = moves(S, r); assert.ok(ms.length, 'a move must exist: ' + JSON.stringify(S.pending));
    if (S.pending?.type === 'finish') ms = ms.slice(0, 1);
    S = act(S, actor(S), ms[Math.floor(r() * ms.length)]);
    for (const p of S.players) for (const v of [...Object.values(p.res), p.markers, p.crew]) assert.ok(Number.isInteger(v) && v >= 0);
    for (const occ of Object.values(S.occ)) assert.ok(occ.length <= 1, 'one crew per location');
    assert.equal(S.schemeDeck.length + S.schemeDiscard.length + S.players.reduce((a, p) => a + p.hand.length, 0), total);
    assert.equal(S.comDeck.length + S.comRow.length + S.players.reduce((a, p) => a + p.coms.filter(i => !COMMISSIONS[i].summons).length + p.done.length, 0), coms);
    assert.ok(S.comRow.length <= 4 && S.siteRow.length <= 3);
  }
  assert.equal(S.round, 8);
  return { S, seen };
}
test('random games finish legally in every configuration', () => {
  const seen = new Set();
  for (const vaults of [false, true]) for (const market of [false, true]) for (const long of [false, true]) {
    const exp = vaults || market; if (long && !exp) continue;
    for (let n = 2; n <= (exp ? 6 : 5); n++) for (let s = 1; s <= 5; s++) play(n, { vaults, market, long, sixth: exp }, s * 7919 + n).seen.forEach(x => seen.add(x));
  }
  assert.deepEqual([...seen].sort(), ['any', 'block', 'build', 'claim', 'com', 'copy', 'duel', 'finish', 'giveMark', 'payAny', 'play', 'retrieve', 'stash', 'steal', 'stealScheme', 'summon', 'swap'].sort());
});
test('sixth seat and long game need a module', () => {
  assert.throws(() => newGame(['A', 'B', 'C', 'D', 'E', 'F'], { sixth: true }, 1), RuleError);
  assert.throws(() => newGame(['A', 'B'], { long: true }, 1), RuleError);
  assert.equal(newGame(['A', 'B', 'C', 'D', 'E', 'F'], { sixth: true, market: true }, 1).players.length, 6);
});
test('crew counts follow player count, round 5 and the long game', () => {
  for (const [n, c] of [[2, 4], [3, 3], [4, 2], [5, 2]]) { assert.equal(CREW[n], c); assert.equal(newGame(Array.from({ length: n }, (_, i) => 'P' + i), {}, 3).players[0].crew, c); }
  assert.equal(newGame(['A', 'B', 'C', 'D'], { vaults: true, long: true }, 3).players[0].crew, 3);
  let S = newGame(['A', 'B'], {}, 3);
  while (S.round < 5) { const ms = moves(S, rng(1)); S = act(S, actor(S), ms.find(x => x.skip) || ms[0]); }
  assert.equal(S.players[S.turn].crew, 5);
});
test('one crew per location, basic yields, no open location', () => {
  let S = newGame(['A', 'B', 'C', 'D', 'E'], {}, 5); const me = actor(S);
  S = act(S, me, { spot: 'dock' }); assert.equal(S.players[me].res.dockhand, 2);
  assert.match(whyNot(S, actor(S), 'dock'), /taken/);
  for (const [id, res, n] of [['eel', 'smuggler', 2], ['pilot', 'navigator', 1], ['lamp', 'scholar', 1], ['counting', 'gold', 4]]) assert.deepEqual(SPOTS[id].ops, [['gain', { [res]: n }]]);
  assert.ok(!Object.values(SPOTS).some(x => x.open));
});
test('the three hall spots are separate choices', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), row = [...S.comRow], gold = S.players[me].res.gold;
  S = act(S, me, { spot: 'purse' }); S = act(S, me, { index: 0 }); while (S.pending) S = act(S, me, { skip: true });
  assert.equal(S.players[me].res.gold, gold + 2); assert.ok(S.players[me].coms.includes(row[0]));
  S = act(S, actor(S), { spot: 'notice' }); assert.equal(S.pending.type, 'com'); assert.equal(S.comRow.length, 4);
});
test('the first-player spot draws without gold, the harbour plays without drawing', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), h = S.players[me].hand.length, gold = S.players[me].res.gold;
  S = act(S, me, { spot: 'bell' }); assert.equal(S.players[me].hand.length, h + 1); assert.equal(S.players[me].res.gold, gold); assert.equal(S.nextFirst, me);
  const o = actor(S); S.players[o].hand.unshift(scheme('Generous Accounting')); const h2 = S.players[o].hand.length;
  S = act(S, o, { spot: 'q1' }); S = act(S, o, { card: scheme('Generous Accounting') }); assert.equal(S.players[o].hand.length, h2 - 1);
});
test('harbour crews are reassigned once every crew is down; buildings that play schemes are not', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S); for (const p of S.players) { p.crew = 1; p.hand = [scheme('Generous Accounting'), ...p.hand]; }
  const skip = () => { while (S.pending) S = act(S, actor(S), { skip: true }); };
  S = act(S, me, { spot: 'q2' }); S = act(S, me, { card: S.players[me].hand[0] }); skip(); S = act(S, 1 - me, { spot: 'counting' }); skip();
  assert.equal(S.round, 1); assert.equal(actor(S), me); assert.deepEqual(S.occ.q2, []); assert.match(whyNot(S, me, 'q1'), /harbour/);
  S = act(S, me, { spot: 'dock' }); skip(); assert.equal(S.round, 2); assert.equal(S.recalling, false);
});
test('a player with nowhere legal to go loses the crew instead of stalling', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S); S.players[me].crew = 2; S.players[1 - me].crew = 0;
  S.blocked = Object.keys(SPOTS).filter(i => i !== 'dock');
  S = act(S, me, { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  assert.equal(S.round, 2); assert.ok(S.log.some(l => /nowhere/.test(l.text || '')));
});
test('unbuilt sites gain renown each round and pay it to the builder', () => {
  let S = newGame(['A', 'B'], {}, 5); const id = S.siteRow[0];
  while (S.round < 3) { const ms = moves(S, rng(2)).filter(x => !x.spot || !['survey'].includes(x.spot)); S = act(S, actor(S), ms.find(x => x.skip) || ms[0]); }
  assert.equal(siteRenown(S, id), 2);
  const me = actor(S); S.players[me].res.gold = 20; const before = S.players[me].res.renown;
  S = act(S, me, { spot: 'survey' }); S = act(S, me, { index: S.siteRow.indexOf(id), plot: 't1' });
  assert.equal(S.players[me].res.renown, before + 2); assert.equal(S.plots.t1.site, id); assert.equal(siteRenown(S, id), 0);
});
test('resources put on a location go to the next visitor', () => {
  let S = newGame(['A', 'B'], { vaults: true }, 5); const me = actor(S);
  S = act(S, me, { spot: 'bellDive' }); assert.equal(S.pending.type, 'stash'); S = act(S, me, { spot: 'dock' });
  assert.deepEqual(S.stash.dock, { gold: 2 }); while (S.pending) S = act(S, actor(S), { skip: true });
  const o = actor(S), gold = S.players[o].res.gold; S = act(S, o, { spot: 'dock' });
  assert.equal(S.players[o].res.gold, gold + 2); assert.equal(S.players[o].res.dockhand, 2); assert.ok(!S.stash.dock);
});
test('marker penalty rises with every marker held by anyone', () => {
  assert.deepEqual([0, 1, 3, 4, 6, 7, 10].map(markRate), [0, 1, 1, 2, 2, 3, 4]);
  const S = newGame(['A', 'B'], { market: true }, 5); S.players[0].markers = 2; assert.equal(scorePlayer(S, 0).markers, -2);
  S.players[1].markers = 2; assert.equal(scorePlayer(S, 0).markers, -4);
});
test('leftovers score 1 per adventurer and 1 per 2 gold; ties go to most gold', () => {
  const S = newGame(['A', 'B'], {}, 5); Object.assign(S.players[0].res, { dockhand: 2, scholar: 1, gold: 5, renown: 0 });
  const r = scorePlayer(S, 0); assert.equal(r.adventurers, 3); assert.equal(r.gold, 2);
});
test('patrons score two trades at 4 each, or sites at 6', () => {
  const kinds = Object.values(PATRONS).map(p => p.rules.map(r => r.join(':')).join(' '));
  assert.equal(kinds.filter(k => k === 'sites:6').length, 1); assert.equal(new Set(kinds).size, 11);
  assert.ok(kinds.filter(k => k !== 'sites:6').every(k => /^\w+:4 \w+:4$/.test(k)));
});
test('a summons blocks other commissions and vanishes when completed', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), p = S.players[me]; Object.assign(p.res, { dockhand: 20, smuggler: 20, navigator: 20, scholar: 20, gold: 40 }); const other = p.coms[0]; p.coms.push('s2');
  S = act(S, me, { spot: 'counting' }); assert.equal(S.pending.type, 'finish'); assert.throws(() => act(S, me, { card: other }), RuleError);
  S = act(S, me, { card: 's2' }); assert.equal(S.players[me].done.length, 0); assert.ok(!S.players[me].coms.includes('s2')); assert.equal(S.players[me].res.renown, 2);
});
test('illegal moves are refused and change nothing', () => {
  const S = newGame(['A', 'B'], {}, 5), before = JSON.stringify(S), me = actor(S);
  for (const m of [null, {}, { spot: 'nope' }, { spot: '__proto__' }, { spot: 'lender' }, { spot: 't1' }, { skip: true }]) assert.throws(() => act(S, me, m), RuleError);
  assert.throws(() => act(S, 1 - me, { spot: 'dock' }), RuleError);
  const T = act(S, me, { spot: 'pilot' });
  for (const goods of [{ dockhand: 3 }, { dockhand: -1 }, { gold: 2 }, null]) assert.throws(() => act(T, me, { goods }), RuleError);
  assert.equal(JSON.stringify(S), before);
});
test('views hide secrets', () => {
  const S = newGame(['A', 'B', 'C'], { vaults: true }, 9), v = view(S, 1);
  assert.equal(v.players[0].hand, null); assert.equal(v.players[0].patron, null); assert.ok(v.players[1].patron);
  for (const x of ['seed', 'comDeck', 'siteDeck', 'schemeDeck', 'schemeDiscard', 'queue']) assert.ok(!(x in v));
});
test('all content can be described and no locations overlap', () => {
  for (const c of Object.values(COMMISSIONS)) assert.doesNotMatch(describe(c.reward) + describePerk(c.perk), /undefined|NaN/);
  for (const c of [...Object.values(SITES), ...Object.values(SCHEMES)]) assert.doesNotMatch(describe(c.ops), /undefined|NaN/);
  for (const p of Object.values(PATRONS)) assert.doesNotMatch(describePatron(p), /undefined/);
  const all = [...Object.entries(SPOTS), ...Object.entries(PLOTS)];
  for (const [i, a] of all) for (const [j, b] of all) if (i < j) assert.ok(Math.abs(a.x - b.x) >= 208 || Math.abs(a.y - b.y) >= 116, i + ' overlaps ' + j);
});
test('serious mode leaves out the luck and chaos schemes', () => {
  const names = o => { const S = newGame(['A', 'B'], o, 3); return [...S.schemeDeck, ...S.players.flatMap(p => p.hand)].map(i => SCHEMES[i].name); };
  assert.ok(SILLY.every(n => names({}).includes(n))); assert.ok(!SILLY.some(n => names({ serious: true }).includes(n)));
});
test('running out of time finishes exactly one turn, legally, at any point', () => {
  for (let s = 1; s <= 15; s++) {
    let r = s; const rand = () => (r = r * 16807 % 2147483647) / 2147483647; let S = newGame(['A', 'B', 'C'], { vaults: true, market: true }, s), n = 0;
    while (actor(S) !== null) { const no = S.turnNo; if (rand() < .4) { const ms = moves(S, rand); S = act(S, actor(S), ms[Math.floor(rand() * ms.length)]); if (S.turnNo !== no) continue; }
      if (actor(S) === null) break; S = timeout(S, rand); assert.ok(actor(S) === null || S.turnNo === no + 1); assert.ok(++n < 500); }
    assert.equal(S.round, 8);
  }
});
test('pranks are opt-in, time out after the victim has taken that many turns, and always finish', () => {
  const has = o => { const S = newGame(['A', 'B'], o, 3); return [...S.schemeDeck, ...S.players.flatMap(p => p.hand)].filter(i => isPrank(SCHEMES[i])).length; };
  assert.equal(has({}), 0); assert.equal(has({ pranks: true }), 10);
  let S = newGame(['A', 'B'], { pranks: true }, 5); const v = actor(S); S.pranks = [{ by: 1 - v, on: v, type: 'grey', left: 2 }, { by: 1 - v, on: v, type: 'spin', left: null }];
  for (let i = 0; i < 3; i++) { const no = S.turnNo; S = timeout(S, () => 0); assert.equal(S.turnNo, no + 1); assert.equal(S.pranks.length, i < 2 ? 2 : 1); }
  let r = 9, seen = 0; const rand = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let s = 1; s <= 12; s++) { let T = newGame(['A', 'B', 'C'], { pranks: true }, s); while (actor(T) !== null) { const ms = moves(T, rand); T = act(T, actor(T), ms[Math.floor(rand() * ms.length)]); seen = Math.max(seen, T.pranks.length); } }
  assert.ok(seen > 0);
});
