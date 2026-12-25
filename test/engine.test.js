import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, act, moves, actor, view, RuleError, whyNot, scorePlayer, siteRenown, CREW, timeout, canComplete } from '../shared/engine.js';
import { COMMISSIONS, SITES, SCHEMES, PATRONS, SPOTS, PLOTS, describe, describePerk, describePatron, markRate, SILLY, isPrank, TRACK, EMPTY_TRACK } from '../shared/data.js';
import { markTotal, trackLeft, buildCost, sitesOf, BOTH_OUT, supplyLeft, supplyCap } from '../shared/engine.js';
import { MAX_SITES } from '../shared/data.js';

const rng = s => () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const scheme = name => Object.keys(SCHEMES).find(i => SCHEMES[i].name === name);
function play(n, opts, seed) {
  const r = rng(seed); let S = newGame(Array.from({ length: n }, (_, i) => 'P' + i), opts, seed), steps = 0;
  const total = S.schemeDeck.length + n * 2, coms = S.comDeck.length + S.comRow.length + S.players.reduce((a, p) => a + p.coms.length, 0), seen = new Set();
  while (actor(S) !== null) {
    assert.ok(++steps < 5000, 'game must end');
    if (S.pending) seen.add(S.pending.type);
    let ms = moves(S, r); assert.ok(ms.length, 'a move must exist: ' + JSON.stringify(S.pending));
    if (S.pending?.type === 'finish') ms = ms.slice(0, 1);
    S = act(S, actor(S), ms[Math.floor(r() * ms.length)]);
    for (const p of S.players) { for (const [k, v] of Object.entries(p.res)) assert.ok(Number.isInteger(v) && (k === 'renown' || v >= 0)); for (const v of [p.markers, p.crew]) assert.ok(Number.isInteger(v) && v >= 0); }
    assert.ok(markTotal(S) <= TRACK, 'the track never goes below empty');
    assert.ok(Object.values(supplyLeft(S)).every(v => v >= 0), 'never more adventurers than the supply holds');
    for (const occ of Object.values(S.occ)) assert.ok(occ.length <= 2 && new Set(occ).size === occ.length, 'one crew per location, two through Commission 47');
    assert.equal(S.schemeDeck.length + S.schemeDiscard.length + S.players.reduce((a, p) => a + p.hand.length, 0), total);
    assert.equal(S.comDeck.length + S.comRow.length + S.comDiscard.length + S.players.reduce((a, p) => a + p.coms.filter(i => !COMMISSIONS[i].summons).length + p.done.length, 0) + (S.pending?.type === 'draft' ? S.pending.cards.length : 0), coms);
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
  for (const x of ['any', 'build', 'buildTop', 'choose', 'com', 'convert', 'copy', 'draft', 'dropCom', 'finish', 'gift', 'giveFor', 'harbourBack', 'maybe', 'mug', 'offer', 'passSummons', 'payAny', 'place', 'play', 'raze', 'refund', 'retrieve', 'rowSite', 'seize', 'shove', 'shoveTo', 'spy', 'stash', 'stealMix', 'stealOne', 'summon']) assert.ok(seen.has(x), x);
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
  // The module's commissions keep the row full.
  let S = newGame(['A', 'B'], { vaults: true }, 5); const me = actor(S), row = [...S.comRow], gold = S.players[me].res.gold;
  S = act(S, me, { spot: 'purse' }); S = act(S, me, { index: 0 }); while (S.pending) S = act(S, me, { skip: true });
  assert.equal(S.players[me].res.gold, gold + 2); assert.ok(S.players[me].coms.includes(row[0]));
  S = act(S, actor(S), { spot: 'notice' }); assert.equal(S.pending.type, 'com'); assert.equal(S.comRow.length, 4);
});
test('the first-player spot draws without gold, the harbour plays without drawing', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), h = S.players[me].hand.length, gold = S.players[me].res.gold;
  S = act(S, me, { spot: 'bell' }); assert.equal(S.players[me].hand.length, h + 1); assert.equal(S.players[me].res.gold, gold); assert.equal(S.nextFirst, me);
  const o = actor(S); S.players[o].hand.unshift(scheme('Scheme 1-2')); const h2 = S.players[o].hand.length;
  S = act(S, o, { spot: 'q1' }); S = act(S, o, { card: scheme('Scheme 1-2') }); assert.equal(S.players[o].hand.length, h2 - 1);
});
test('harbour crews are reassigned once every crew is down; buildings that play schemes are not', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S); for (const p of S.players) { p.crew = 1; p.hand = [scheme('Scheme 1-2'), ...p.hand]; }
  const skip = () => { while (S.pending) S = act(S, actor(S), { skip: true }); };
  S = act(S, me, { spot: 'q1' }); S = act(S, me, { card: S.players[me].hand[0] }); skip(); S = act(S, 1 - me, { spot: 'counting' }); skip();
  assert.equal(S.round, 1); assert.equal(actor(S), me); assert.deepEqual(S.occ.q1, []); assert.match(whyNot(S, me, 'q1'), /harbour/);
  S = act(S, me, { spot: 'dock' }); skip(); assert.equal(S.round, 2); assert.equal(S.recalling, false);
});
test('a player with nowhere legal to go loses the crew instead of stalling', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S); S.players[me].crew = 2; S.players[1 - me].crew = 0;
  S.blocked = Object.keys(SPOTS).filter(i => i !== 'dock');
  S = act(S, me, { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  assert.equal(S.round, 2); assert.ok(S.log.some(l => /nowhere/.test(l.text || '')));
});
test('unbuilt sites gain renown each round, the first included, and pay it to the builder', () => {
  let S = newGame(['A', 'B'], {}, 5); const id = S.siteRow[0]; assert.equal(siteRenown(S, id), 1);
  while (S.round < 3) { const ms = moves(S, rng(2)).filter(x => !x.spot || !['survey'].includes(x.spot)); S = act(S, actor(S), ms.find(x => x.skip) || ms[0]); }
  assert.equal(siteRenown(S, id), 3);
  const me = actor(S); S.players[me].res.gold = 20; const before = S.players[me].res.renown;
  S = act(S, me, { spot: 'survey' }); S = act(S, me, { index: S.siteRow.indexOf(id), plot: 't1' });
  assert.equal(S.players[me].res.renown, before + 3); assert.equal(S.plots.t1.site, id); assert.equal(siteRenown(S, id), 0);
});
test('resources put on a location go to the next visitor, even onto an occupied one', () => {
  let S = newGame(['A', 'B'], { vaults: true }, 5); const me = actor(S), p = S.players[me]; p.hand.unshift(scheme('Vaults scheme 19'));
  S = act(S, me, { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  const o = actor(S); S.players[o].hand.unshift(scheme('Vaults scheme 19'));
  S = act(S, o, { spot: 'q1' }); S = act(S, o, { card: scheme('Vaults scheme 19') }); assert.equal(S.pending.type, 'stash'); assert.ok(S.pending.targets.includes('dock'), 'occupied locations can hold resources');
  S = act(S, o, { spot: 'counting' }); assert.deepEqual(S.stash.counting, { gold: 2 }); S = act(S, o, { spot: 'eel' }); while (S.pending) S = act(S, actor(S), { skip: true });
  const t = actor(S), gold = S.players[t].res.gold; S = act(S, t, { spot: 'counting' });
  assert.equal(S.players[t].res.gold, gold + 6); assert.ok(!S.stash.counting);
});
test('marker penalty rises with every marker off the track and stops at 9', () => {
  assert.deepEqual([0, 1, 3, 4, 6, 7, 10, 22, 25, 30].map(markRate), [0, 1, 1, 2, 2, 3, 4, 8, 9, 9]);
  const S = newGame(['A', 'B'], { market: true }, 5); S.players[0].markers = 2; assert.equal(scorePlayer(S, 0).markers, -2);
  S.players[1].markers = 2; assert.equal(scorePlayer(S, 0).markers, -4);
});
test('leftovers score 1 per adventurer and 1 per 2 gold; ties go to most gold', () => {
  const S = newGame(['A', 'B'], {}, 5); Object.assign(S.players[0].res, { dockhand: 2, scholar: 1, gold: 5, renown: 0 });
  const r = scorePlayer(S, 0); assert.equal(r.adventurers, 3); assert.equal(r.gold, 2);
});
test('patrons score two trades at 4 each, or sites at 6; each module adds three of its own', () => {
  const kinds = Object.values(PATRONS).filter(p => !p.mod).map(p => p.rules.map(r => r.join(':')).join(' '));
  assert.equal(Object.values(PATRONS).filter(p => p.mod === 'market').length, 3);
  const dealt = o => { const ids = new Set(); for (let s = 1; s < 40; s++) newGame(['A', 'B', 'C', 'D', 'E'], o, s).players.forEach(p => ids.add(p.patron)); return [...ids]; };
  assert.ok(!dealt({}).some(i => PATRONS[i].mod)); assert.ok(dealt({ market: true }).some(i => PATRONS[i].mod === 'market'));
  assert.equal(Object.values(PATRONS).filter(p => p.mod === 'vaults').length, 3); assert.ok(dealt({ vaults: true }).some(i => PATRONS[i].mod === 'vaults')); assert.ok(!dealt({ vaults: true }).some(i => PATRONS[i].mod === 'market'));
  assert.equal(kinds.filter(k => k === 'sites:6').length, 1); assert.equal(new Set(kinds).size, 11);
  assert.ok(kinds.filter(k => k !== 'sites:6').every(k => /^\w+:4 \w+:4$/.test(k)));
});
test('a summons blocks other commissions and vanishes when completed', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), p = S.players[me]; Object.assign(p.res, { dockhand: 20, smuggler: 20, navigator: 20, scholar: 20, gold: 40 }); const other = p.coms[0]; p.coms.push('s45');
  S = act(S, me, { spot: 'counting' }); assert.equal(S.pending.type, 'finish'); assert.throws(() => act(S, me, { card: other }), RuleError);
  S = act(S, me, { card: 's45' }); assert.equal(S.players[me].done.length, 0); assert.ok(!S.players[me].coms.includes('s45')); assert.equal(S.players[me].res.renown, 2);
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

const base = o => Object.keys(o).filter(i => !o[i].mod && !o[i].summons);
test('base decks: 60 commissions, 50 schemes without pranks', () => {
  assert.equal(base(COMMISSIONS).length, 60); assert.equal(base(SCHEMES).filter(i => !isPrank(SCHEMES[i])).length, 50);
});
test('harbour berths fill in number order; a closed berth counts as filled', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S);
  assert.match(whyNot(S, me, 'q2'), /order/); assert.match(whyNot(S, me, 'q3'), /order/); assert.equal(whyNot(S, me, 'q1'), null);
  S.blocked.push('q1'); assert.equal(whyNot(S, me, 'q2'), null); assert.match(whyNot(S, me, 'q3'), /order/);
});
test('free builds cost nothing and still pay the renown on the site', () => {
  // Scheme 30: discard a site you own with no crew on it, then build one from the row for free
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), id = S.siteRow[0], p = S.players[me]; p.res.gold = 0; p.hand = [scheme('Scheme 30')];
  S.plots.t1 = { site: S.siteDeck[0], owner: me }; S.siteDeck.shift();
  assert.equal(buildCost(S, id, 'free'), 0);
  S = act(S, me, { spot: 'q1' }); S = act(S, me, { card: scheme('Scheme 30') }); assert.equal(S.pending.type, 'raze'); S = act(S, me, { spot: 't1' }); assert.equal(S.plots.t1, undefined);
  S = act(S, me, { index: 0, plot: 't1' });
  assert.equal(S.plots.t1.site, id); assert.equal(S.players[me].res.renown, 1); assert.equal(S.players[me].res.gold, 0);
});
test('the marker track: limited supply, returned or sent away, and 10 renown per missing marker', () => {
  let S = newGame(['A', 'B'], { market: true }, 5); const me = actor(S);
  S.players[1 - me].markers = TRACK - 1; assert.equal(trackLeft(S), 1);
  S = act(S, me, { spot: 'lender' }); S = act(S, me, { index: 0 }); assert.equal(S.players[me].markers, 1); assert.equal(trackLeft(S), 0);
  while (S.pending) S = act(S, actor(S), { skip: true });
  const o = actor(S), r = S.players[o].res.renown; S = act(S, o, { spot: 'crates' }); assert.equal(S.players[o].res.renown, r - EMPTY_TRACK); assert.equal(S.players[o].markers, TRACK - 1);
  // returning lowers the count off the track, sending out of the game does not
  const T = newGame(['A', 'B'], { market: true }, 5); T.players[0].markers = 6;
  const r1 = scorePlayer(T, 0).markers; assert.equal(r1, -12);
  T.players[0].markers = 3; T.boxed = 3; assert.equal(scorePlayer(T, 0).markers, -6); T.boxed = 0; assert.equal(scorePlayer(T, 0).markers, -3);
  assert.deepEqual(COMMISSIONS.m18.reward, [['box', 3]]); // Brackwater commission 18 boxes markers from your supply
});
test('the Harbour Pilot goes out before anyone else next round; from the harbour it is not reassigned', () => {
  let S = newGame(['A', 'B', 'C'], {}, 5); const me = actor(S), office = Object.keys(SITES).find(i => SITES[i].name === 'Pilotage Office');
  S.plots.t1 = { site: office, owner: (me + 1) % 3 }; S = act(S, me, { spot: 't1' }); assert.equal(S.pilot.next, me);
  while (S.round < 2) { const ms = moves(S, rng(4)).filter(x => x.spot !== 't1'); S = act(S, actor(S), ms.find(x => x.skip) || ms[0]); }
  assert.equal(actor(S), me); assert.ok(S.pilotDue); assert.equal(whyNot(S, me, 'q1'), null);
  S.players[me].hand.unshift(scheme('Scheme 1-2')); const crew = S.players[me].crew;
  S = act(S, me, { spot: 'q1' }); S = act(S, me, { card: scheme('Scheme 1-2') }); while (S.pending) S = act(S, actor(S), { skip: true });
  assert.equal(S.players[me].crew, crew); assert.equal(S.pilot.spot, 'q1'); assert.equal(S.recallQ.length, 0); assert.equal(actor(S), S.first); assert.ok(!S.pilotDue);
  // engaging it again calls it off its location, which opens up
  const o = actor(S); S = act(S, o, { spot: 't1' }); assert.equal(S.pilot.next, o); assert.deepEqual(S.occ.q1, []); assert.equal(S.pilot.spot, null);
  while (S.pending) S = act(S, actor(S), { skip: true });
  const x = actor(S), before = S.log.length; S = act(S, x, { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  if (actor(S) !== null && S.round === 2 && !S.occ.t1?.length && whyNot(S, actor(S), 't1') === null) { const y = actor(S); S = act(S, y, { spot: 't1' }); assert.equal(S.pilot.next, o); assert.ok(S.log.slice(before).some(l => /already engaged/.test(l.text || ''))); }
});
test('the First Mate is one more crew at once and every round after', () => {
  // No base card gives the First Mate at the moment, so the test brings its own.
  const id = 'tmate'; COMMISSIONS[id] = { name: 'Test Mate', trade: 'works', cost: { dockhand: 1 }, reward: [['mate']], perk: null, renown: 2, mod: null };
  try {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), p = S.players[me]; Object.assign(p.res, { dockhand: 9, smuggler: 9, navigator: 9, scholar: 9 }); p.coms.push(id);
  S = act(S, me, { spot: 'counting' }); S = act(S, me, { card: id }); assert.ok(S.players[me].mate); assert.equal(S.players[me].crew, 4);
  while (S.round < 2) { const ms = moves(S, rng(3)); S = act(S, actor(S), ms.find(x => x.skip) || ms[0]); }
  assert.equal(S.players[me].crew, 5); assert.equal(S.players[1 - me].crew, 4);
  } finally { delete COMMISSIONS[id]; }
});
test('the Tally House starts with a marker, gains one each round, and calls crews back to the pool', () => {
  const th = Object.keys(SITES).find(i => SITES[i].name === 'Brackwater site 3'); assert.equal(SITES[th].cost, 3);
  let S = newGame(['A', 'B'], { market: true }, 5); const me = actor(S); S.players[me].res.gold = 10; S.siteRow[0] = th;
  S = act(S, me, { spot: 'survey' }); S = act(S, me, { index: 0, plot: 't1' }); assert.equal(S.heap.t1, 1);
  while (S.round < 2) { const ms = moves(S, rng(5)).filter(x => x.spot !== 't1'); S = act(S, actor(S), ms.find(x => x.skip) || ms[0]); }
  assert.equal(S.heap.t1, 2); const a = actor(S), before = markTotal(S);
  S = act(S, a, { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  S = act(S, actor(S), { spot: 'eel' }); while (S.pending) S = act(S, actor(S), { skip: true });
  assert.equal(actor(S), a); const crew = S.players[a].crew;
  S = act(S, a, { spot: 't1' }); assert.equal(S.players[a].markers, 2); assert.equal(markTotal(S), before); assert.equal(S.pending.type, 'reassign');
  assert.ok(S.pending.targets.includes('dock') && S.pending.targets.includes('t1'));
  S = act(S, a, { spot: 'dock' }); assert.equal(S.pending.type, 'reassign'); S = act(S, a, { skip: true }); while (S.pending) S = act(S, actor(S), { skip: true });
  assert.equal(S.players[a].crew, crew - 1 + 1, 'the called-back crew is in the pool'); assert.deepEqual(S.occ.dock, []); assert.notEqual(actor(S), a, 'play moves on');
});

test('the Drowned Vaults: 30 commissions, 25 schemes, 12 sites, and its three locations', () => {
  const n = (o, m) => Object.values(o).filter(x => x.mod === m && !x.summons).length;
  assert.equal(n(COMMISSIONS, 'vaults'), 30); assert.equal(n(SCHEMES, 'vaults'), 25); assert.equal(n(SITES, 'vaults'), 12);
  assert.deepEqual(SPOTS.salvors.ops, [['draw', 2]]); assert.deepEqual(SPOTS.bellDive.ops, [['com', 1], ['play']]);
  let S = newGame(['A', 'B'], { vaults: true }, 5); const me = actor(S); S.players[me].hand = [];
  assert.match(whyNot(S, me, 'bellDive'), /schemes/);
  S = act(S, me, { spot: 'wreck' }); assert.equal(S.pending.type, 'choose'); S = act(S, me, { option: 1 });
  assert.equal(S.players[me].res.dockhand, 1); assert.equal(S.players[me].res.smuggler, 1);
});
test('vaults site effects: seeding three locations, discarding schemes and commissions, owner choices', () => {
  const site = name => Object.keys(SITES).find(i => SITES[i].name === name);
  let S = newGame(['A', 'B'], { vaults: true }, 5); const me = actor(S), o = 1 - me, p = S.players[me]; Object.assign(p.res, { dockhand: 3, smuggler: 0 });
  S.plots.t1 = { site: site('Vaults site 5'), owner: o }; S.plots.t2 = { site: site('Vaults site 12'), owner: o }; S.plots.t3 = { site: site('Vaults site 11'), owner: o }; S.plots.t4 = { site: site('Vaults site 4'), owner: o };
  const r = p.res.renown; S = act(S, me, { spot: 't1' }); assert.equal(S.pending.type, 'seed');
  for (const spot of ['dock', 'eel', 'pilot']) S = act(S, me, { good: 'dockhand', spot });
  assert.throws(() => act(S, me, { good: 'dockhand', spot: 'dock' }), RuleError);
  assert.equal(S.players[me].res.renown, r + 10); assert.deepEqual(S.stash.dock, { dockhand: 1 });
  assert.equal(S.players[o].res.renown, 2, 'owner toll');
  while (S.pending) S = act(S, actor(S), { skip: true });
  S = act(S, o, { spot: 'counting' }); while (S.pending) S = act(S, actor(S), { skip: true });
  const h = S.players[me].hand.length; S = act(S, me, { spot: 't2' }); assert.equal(S.pending.type, 'discard');
  S = act(S, me, { card: S.players[me].hand[0] }); S = act(S, me, { card: S.players[me].hand[0] }); assert.equal(S.players[me].hand.length, h);
  while (S.pending) S = act(S, actor(S), { skip: true });
  S = act(S, o, { spot: 't4' }); while (S.pending && S.pending.p === o) S = act(S, o, S.pending.type === 'finish' ? { skip: true } : moves(S)[0]);
  assert.equal(S.pending?.p ?? actor(S), me); if (S.pending?.type === 'choose') S = act(S, me, { option: 0 });
});
test('building: at most 9 sites each; beyond the walls once the board is full', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), p = S.players[me]; p.res.gold = 99;
  const plots = Object.keys(PLOTS).filter(i => !PLOTS[i].extra); assert.equal(plots.length, 12);
  plots.forEach((id, i) => { S.plots[id] = { site: Object.keys(SITES)[i], owner: i < 3 ? me : 1 - me }; });
  S = act(S, me, { spot: 'survey' }); assert.equal(S.pending.type, 'build'); assert.ok(moves(S).every(m => m.skip || m.plot === 'o1'));
  S = act(S, me, { index: 0, plot: 'o1' }); assert.equal(S.plots.o1.owner, me);
  while (S.pending) S = act(S, actor(S), { skip: true });
  S.plots.o2 = S.plots.o3 = S.plots.o4 = S.plots.o5 = S.plots.o6 = { site: Object.keys(SITES)[20], owner: me }; assert.equal(sitesOf(S, me), MAX_SITES);
  const T = structuredClone(S); T.occ = {}; assert.match(whyNot(T, me, 'survey'), /9 sites/);
});
test('a player with nowhere to go passes and keeps the crew for later in the round', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), o = 1 - me; S.players[me].crew = 2; S.players[o].crew = 2;
  S.blocked = Object.keys(SPOTS).filter(i => !['dock', 'eel', 'counting'].includes(i));
  S.players[me].res.gold = 0; S = act(S, me, { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  S = act(S, o, { spot: 'eel' }); while (S.pending) S = act(S, actor(S), { skip: true });
  S = act(S, me, { spot: 'counting' }); while (S.pending) S = act(S, actor(S), { skip: true });
  assert.equal(S.round, 2); assert.ok(S.log.some(l => /nowhere/.test(l.text || '')));
});
test('long game: one more crew below six players; six players always have two; both modules force it and cut the base decks', () => {
  assert.equal(newGame(['A', 'B', 'C', 'D', 'E', 'F'], { vaults: true, long: true, sixth: true }, 3).players[0].crew, 2);
  assert.equal(newGame(['A', 'B'], { vaults: true, long: true }, 3).players[0].crew, 5);
  const S = newGame(['A', 'B', 'C'], { vaults: true, market: true }, 3); assert.equal(S.players[0].crew, 4);
  const all = [...S.schemeDeck, ...S.players.flatMap(p => p.hand)], base = o => Object.keys(o).filter(i => !o[i].mod && !o[i].summons);
  assert.equal(all.filter(i => !SCHEMES[i].mod).length, 50 - BOTH_OUT.schemes);
  assert.equal([...S.comDeck, ...S.comRow, ...S.players.flatMap(p => p.coms)].filter(i => !COMMISSIONS[i].mod).length, Math.max(0, base(COMMISSIONS).length - BOTH_OUT.coms));
  assert.equal([...S.siteDeck, ...S.siteRow].filter(i => !SITES[i].mod).length, base(SITES).length - BOTH_OUT.sites);
});
test('base and market sites match the translated originals: 24 base, 12 market, 12 vaults', () => {
  const n = m => Object.values(SITES).filter(x => x.mod === m).length;
  assert.equal(n(null), 24); assert.equal(n('market'), 12); assert.equal(n('vaults'), 12);
  assert.equal(Object.values(SITES).filter(x => x.pile).length, 6);
});
const siteId = name => Object.keys(SITES).find(i => SITES[i].name === name);
test('piled sites fill when built and every round; the visitor takes it all', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), o = 1 - me; S.players[me].res.gold = 9; S.siteRow[0] = siteId('Pawnbroker');
  S = act(S, me, { spot: 'survey' }); S = act(S, me, { index: 0, plot: 't1' }); assert.deepEqual(S.pile.t1, { gold: 4 });
  while (S.pending) S = act(S, actor(S), { skip: true });
  const g = S.players[o].res.gold, mg = S.players[me].res.gold; S = act(S, o, { spot: 't1' });
  assert.equal(S.players[o].res.gold, g + 4); assert.equal(S.players[me].res.gold, mg + 2); assert.ok(!S.pile.t1);
  while (S.round < 2) { const ms = moves(S, rng(6)); S = act(S, actor(S), ms.find(x => x.skip) || ms[0]); }
  assert.deepEqual(S.pile.t1, { gold: 4 });
});
test('restricted choices, quick completion, returned adventurers going to the owner', () => {
  let S = newGame(['A', 'B'], { market: true }, 5); const me = actor(S), o = 1 - me, p = S.players[me];
  S.plots.t1 = { site: siteId('Observatory'), owner: o }; S.plots.t2 = { site: siteId('Public Gardens'), owner: o }; S.plots.t3 = { site: siteId('Brackwater site 8'), owner: o };
  S = act(S, me, { spot: 't1' }); assert.deepEqual(S.pending.only, ['navigator', 'scholar']);
  assert.throws(() => act(S, me, { goods: { dockhand: 2 } }), RuleError); S = act(S, me, { goods: { scholar: 2 } });
  while (S.pending) S = act(S, actor(S), { skip: true });
  S = act(S, o, { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  const id = S.comRow[0]; Object.assign(S.players[me].res, { dockhand: 9, smuggler: 9, navigator: 9, scholar: 9, gold: 30 });
  const r = S.players[me].res.renown; S = act(S, me, { spot: 't2' }); S = act(S, me, { index: 0 });
  assert.equal(S.pending.type, 'finish'); assert.equal(S.pending.only, id); S = act(S, me, { card: id });
  assert.ok(S.players[me].res.renown >= r + COMMISSIONS[id].renown + 4);
  while (S.pending) S = act(S, actor(S), moves(S).find(x => x.skip) || moves(S)[0]);
  S = act(S, o, { spot: 'eel' }); while (S.pending) S = act(S, actor(S), { skip: true });
  const os = S.players[o].res.smuggler; S = act(S, me, { spot: 't3' }); assert.equal(S.pending.type, 'payAny'); S = act(S, me, { goods: { smuggler: 1 } });
  assert.equal(S.players[o].res.smuggler, os + 1);
});
test('a planted marker goes to the next visitor and still counts off the track', () => {
  let S = newGame(['A', 'B'], { market: true }, 5); const me = actor(S), o = 1 - me; S.players[me].markers = 1;
  S.plots.t1 = { site: siteId('Brackwater site 2'), owner: o };
  const total = markTotal(S); S = act(S, me, { spot: 't1' }); S = act(S, me, { spot: 'eel' });
  assert.equal(S.players[me].markers, 0); assert.equal(markTotal(S), total); while (S.pending) S = act(S, actor(S), { skip: true });
  S = act(S, o, { spot: 'eel' }); assert.equal(S.players[o].markers, 1); assert.equal(markTotal(S), total);
});
test('the copying site only uses a location a rival occupies', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), o = 1 - me; S.plots.t1 = { site: siteId("Copyists' Loft"), owner: me };
  S.occ.dock = [me]; S.occ.eel = [o]; S.players[o].crew = 0; S.turn = me;
  S = act(S, me, { spot: 't1' }); assert.deepEqual(S.pending.targets, ['eel']);
});

test('Brackwater Market: 30 commissions and 25 schemes', () => {
  const n = (o, m) => Object.values(o).filter(x => x.mod === m && !x.summons).length;
  assert.equal(n(COMMISSIONS, 'market'), 30); assert.equal(n(SCHEMES, 'market'), 25);
});
test('adventurers are limited: 25 of each, 45 with a module; gains stop at what is left', () => {
  assert.equal(supplyCap(newGame(['A', 'B'], {}, 5)), 25); assert.equal(supplyCap(newGame(['A', 'B'], { market: true }, 5)), 45);
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), o = 1 - me; S.players[o].res.dockhand = 24;
  S = act(S, me, { spot: 'dock' }); assert.equal(S.players[me].res.dockhand, 1); assert.equal(supplyLeft(S).dockhand, 0);
  assert.ok(S.log.some(l => /only/.test(l.text || '')));
  while (S.pending) S = act(S, actor(S), { skip: true });
  S.players[o].res.smuggler = 25; S.players[o].res.navigator = 25; S.players[o].res.scholar = 24;
  S.plots.t1 = { site: Object.keys(SITES).find(i => SITES[i].name === 'Tide Mill'), owner: me };
  S = act(S, o, { spot: 't1' }); assert.equal(S.pending.type, 'any');
  assert.throws(() => act(S, o, { goods: { dockhand: 1, scholar: 1 } }), RuleError);
  S = act(S, o, { goods: { scholar: 1 } }); assert.equal(supplyLeft(S).scholar, 0);
});
test('module patrons: completed commissions, big ones, the best trade, module cards, markers held', () => {
  const S = newGame(['A', 'B'], { vaults: true, market: true }, 5), p = S.players[0]; p.done = ['v17', 'v3', 'b10', 'm7', 'm12'];
  p.patron = 'v1'; assert.equal(scorePlayer(S, 0).patron, 15);
  p.patron = 'v3'; assert.equal(scorePlayer(S, 0).patron, 20); // 40, 25, 16 and 18 renown count; 6 does not
  p.patron = 'v2'; S.plots.t1 = { site: Object.keys(SITES).find(i => SITES[i].mod === 'vaults'), owner: 0 }; assert.equal(scorePlayer(S, 0).patron, 12);
  p.patron = 'm1'; assert.equal(scorePlayer(S, 0).patron, 12); // trade: Commission 10 and Brackwater commission 7
  p.patron = 'm2'; assert.equal(scorePlayer(S, 0).patron, 8); p.patron = 'm3'; p.markers = 2; assert.equal(scorePlayer(S, 0).patron, 8);
});
test('card-list perks: extra dockhand, scheme on scholars, adventurer each round, joining a taken location', () => {
  const done = (S, pi, no) => S.players[pi].done.push('b' + no);
  let S = newGame(['A', 'B'], {}, 5); let me = actor(S); done(S, me, 58); done(S, me, 46);
  const d = S.players[me].res.dockhand; S = act(S, me, { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  assert.equal(S.players[me].res.dockhand, d + 3);
  const o = actor(S), h = S.players[me].hand.length; S = act(S, o, { spot: 'eel' }); while (S.pending) S = act(S, actor(S), { skip: true });
  S = act(S, me, { spot: 'lamp' }); while (S.pending) S = act(S, actor(S), { skip: true }); assert.equal(S.players[me].hand.length, h + 1);
  // Commission 47: once per round onto a location a rival holds
  S = newGame(['A', 'B'], {}, 5); me = actor(S); const r = 1 - me; done(S, r, 47);
  S = act(S, me, { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  assert.equal(whyNot(S, r, 'dock'), null); S = act(S, r, { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  assert.deepEqual(S.occ.dock, [me, r]);
  S = act(S, me, { spot: 'eel' }); while (S.pending) S = act(S, actor(S), { skip: true }); assert.match(whyNot(S, r, 'eel'), /taken/);
  // Commission 52: a free choice of adventurer at the start of each round
  S = newGame(['A', 'B'], {}, 5); me = actor(S); done(S, me, 52);
  while (S.round < 2) { const ms = moves(S, rng(3)); S = act(S, actor(S), ms.find(x => x.skip) || ms[0]); if (S.pending?.type === 'any' && S.round === 2) break; }
  assert.equal(S.pending?.type, 'any'); assert.equal(S.pending.p, me); assert.equal(S.pending.n, 1);
});
test('card-list effects: take from the commission deck, a free site from the stack, a gift to a rival', () => {
  let S = newGame(['A', 'B'], {}, 5); const me = actor(S), p = S.players[me], r = 1 - me;
  Object.assign(p.res, { navigator: 9, dockhand: 9, smuggler: 9, scholar: 9, gold: 30 });
  const top = S.comDeck.at(-1), site = S.siteDeck.at(-1), rg = S.players[r].res.gold;
  p.coms.push('b12', 'b14', 'b16');
  S = act(S, me, { spot: 'counting' }); S = act(S, me, { card: 'b12' }); assert.ok(S.players[me].coms.includes(top));
  while (S.pending) S = act(S, actor(S), { skip: true }); S = act(S, r, { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  S = act(S, me, { spot: 'pilot' }); S = act(S, me, { card: 'b14' }); assert.equal(S.pending.type, 'buildTop'); assert.equal(S.pending.site, site);
  S = act(S, me, { plot: S.pending.targets[0] }); assert.equal(Object.values(S.plots).find(x => x.owner === me).site, site);
  while (S.pending) S = act(S, actor(S), { skip: true }); S = act(S, r, { spot: 'eel' }); while (S.pending) S = act(S, actor(S), { skip: true });
  S = act(S, me, { spot: 'lamp' }); S = act(S, me, { card: 'b16' }); S = act(S, me, { target: r }); assert.equal(S.players[r].res.gold, rg + 4);
});
test('card-list schemes: tax, offers, draft, harbour return, discard for renown, seek a trade', () => {
  const play = (S, pi, name) => { const id = scheme(name); S.players[pi].hand.unshift(id); S = act(S, pi, { spot: 'q1' }); return act(S, pi, { card: id }); };
  // Scheme 1-2: a rival with no dockhand pays out
  let S = newGame(['A', 'B', 'C'], {}, 5), me = actor(S), [r1, r2] = [1, 2].map(d => (me + d) % 3);
  S.players[r1].res.dockhand = 2; S.players[r2].res.dockhand = 0; const d = S.players[me].res.dockhand;
  S = play(S, me, 'Scheme 1-2'); assert.equal(S.players[r1].res.dockhand, 1); assert.equal(S.players[me].res.dockhand, d + 1);
  // Scheme 43-44: each rival may pay 4 gold for 4 renown
  S = newGame(['A', 'B'], {}, 5); me = actor(S); let r = 1 - me; S.players[r].res.gold = 9; const g = S.players[me].res.gold;
  S = play(S, me, 'Scheme 43-44'); assert.equal(S.pending.type, 'offer'); assert.equal(S.pending.p, r); S = act(S, r, { option: 0 });
  assert.equal(S.players[r].res.gold, 5); assert.equal(S.players[r].res.renown, 4); assert.equal(S.players[me].res.gold, g + 8);
  // Scheme 14-16: one commission each, passed to the left
  S = newGame(['A', 'B', 'C'], {}, 5); me = actor(S); const before = S.players.map(p => p.coms.length);
  S = play(S, me, 'Scheme 14-16'); assert.equal(S.pending.cards.length, 3);
  for (let k = 0; k < 3; k++) { assert.equal(S.pending.p, (me + k) % 3); S = act(S, S.pending.p, { card: S.pending.cards[0] }); }
  assert.deepEqual(S.players.map(p => p.coms.length), before.map(n => n + 1));
  // Scheme 13: back from the harbour, then two crews at once
  S = newGame(['A', 'B'], {}, 5); me = actor(S); const crew = S.players[me].crew;
  S = play(S, me, 'Scheme 13'); assert.equal(S.pending.type, 'harbourBack'); S = act(S, me, { spot: 'q1' });
  assert.equal(S.pending.type, 'place'); S = act(S, me, { spot: 'dock' }); while (S.pending?.type !== 'place') S = act(S, actor(S), moves(S).find(x => x.skip) || moves(S)[0]);
  S = act(S, me, { spot: 'eel' }); while (S.pending && actor(S) === me) S = act(S, me, moves(S).find(x => x.skip) || moves(S)[0]);
  assert.equal(S.players[me].crew, crew - 2); assert.deepEqual(S.occ.q1, []); assert.ok(!S.recallQ.some(x => x.p === me));
  // Scheme 21: discard for 6, a rival may discard for 3; a summons leaves the game
  S = newGame(['A', 'B'], {}, 5); me = actor(S); r = 1 - me; S.players[me].coms = ['s45']; const rc = S.players[r].coms[0], disc = S.comDiscard.length;
  S = play(S, me, 'Scheme 21'); S = act(S, me, { card: 's45' }); assert.equal(S.players[me].res.renown, 6); assert.equal(S.comDiscard.length, disc);
  assert.equal(S.pending.p, r); S = act(S, r, { card: rc }); assert.equal(S.players[r].res.renown, 3); assert.ok(S.comDiscard.includes(rc));
  // Scheme 38-39: reveal until the chosen trade
  S = newGame(['A', 'B'], {}, 5); me = actor(S); S = play(S, me, 'Scheme 38-39'); const lore = Object.keys(TRADES_ORDER()).indexOf('lore');
  S = act(S, me, { option: lore }); assert.equal(COMMISSIONS[S.players[me].coms.at(-1)].trade, 'lore');
  // Scheme 9-10: pick the adventurer
  S = newGame(['A', 'B'], {}, 5); me = actor(S); r = 1 - me; Object.assign(S.players[r].res, { dockhand: 3, scholar: 1 });
  S = play(S, me, 'Scheme 9-10'); S = act(S, me, { target: r, good: 'scholar' }); assert.equal(S.players[r].res.scholar, 0); assert.equal(S.players[me].res.scholar, 1);
});
import { TRADES } from '../shared/data.js';
function TRADES_ORDER() { return TRADES; }
test('module commissions: costs in any adventurer, spent bonuses, row completion, refunds, optional payments', () => {
  const rich = p => Object.assign(p.res, { navigator: 9, dockhand: 9, smuggler: 9, scholar: 9, gold: 30 });
  // Vaults commission 12: 4 of any kind, 2 renown per navigator spent
  let S = newGame(['A', 'B'], { vaults: true }, 5), me = actor(S), p = S.players[me]; rich(p); p.coms = ['v12'];
  S = act(S, me, { spot: 'counting' }); S = act(S, me, { card: 'v12' }); assert.equal(S.pending.type, 'payAny'); assert.equal(S.pending.n, 4);
  S = act(S, me, { goods: { navigator: 3, smuggler: 1 } }); assert.equal(S.players[me].res.navigator, 6); assert.equal(S.players[me].res.renown, 15 + 6);
  // Vaults commission 25: complete one on offer; Vaults commission 30: take an adventurer back
  S = newGame(['A', 'B'], { vaults: true }, 5); me = actor(S); p = S.players[me]; rich(p); p.done = ['v25', 'v30']; p.coms = [];
  const row = S.comRow[0], cost = COMMISSIONS[row].cost; S = act(S, me, { spot: 'counting' }); assert.ok(S.pending.type === 'finish' && canComplete(S, me).includes(row));
  S = act(S, me, { card: row }); assert.ok(!S.comRow.includes(row)); assert.equal(S.comRow.length, 4); assert.ok(S.players[me].done.includes(row));
  if (S.pending?.type === 'payAny') S = act(S, me, moves(S, rng(1))[0]);
  assert.equal(S.pending.type, 'refund'); const k = S.pending.from[0], before = S.players[me].res[k]; S = act(S, me, { good: k }); assert.equal(S.players[me].res[k], before + 1);
  // Vaults commission 19: optional payment of 4 dockhands for 10 renown
  S = newGame(['A', 'B'], { vaults: true }, 5); me = actor(S); p = S.players[me]; rich(p); p.coms = ['v19'];
  S = act(S, me, { spot: 'counting' }); S = act(S, me, { card: 'v19' }); assert.equal(S.pending.type, 'maybe'); const dk = S.players[me].res.dockhand;
  S = act(S, me, { option: 0 }); assert.equal(S.players[me].res.dockhand, dk - 4); assert.equal(S.players[me].res.renown, 20);
});
test('module perks: location bonuses, taking a trade, the Bell Tower, extra plays at the harbour, a site on offer', () => {
  // Brackwater commission 27 at Eel Stairs; Vaults commission 24 on taking a Trade commission
  let S = newGame(['A', 'B'], { market: true, vaults: true }, 5), me = actor(S), r = 1 - me; S.players[me].done = ['m27', 'v24'];
  const sm = S.players[me].res.smuggler; S = act(S, me, { spot: 'eel' }); assert.equal(S.pending.type, 'maybe'); S = act(S, me, { option: 0 });
  assert.equal(S.players[me].res.smuggler, sm + 4); assert.equal(S.players[me].markers, 1);
  while (S.pending) S = act(S, actor(S), { skip: true });
  // Brackwater commission 30: both the owner and whoever takes the Bell Tower gain a dockhand
  S.players[me].done.push('m30'); const d0 = S.players[me].res.dockhand, d1 = S.players[r].res.dockhand;
  S = act(S, r, { spot: 'bell' }); assert.equal(S.players[me].res.dockhand, d0 + 1); assert.equal(S.players[r].res.dockhand, d1 + 1);
  while (S.pending) S = act(S, actor(S), { skip: true });
  const trade = Object.keys(COMMISSIONS).find(i => COMMISSIONS[i].trade === 'trade' && !COMMISSIONS[i].summons); S.comRow[0] = trade; const g = S.players[me].res.gold;
  S = act(S, me, { spot: 'stair' }); S = act(S, me, { index: 0 }); assert.equal(S.players[me].res.gold, g + 4);
  // Brackwater commission 22: up to 2 more schemes at the harbour, and a marker for it
  S = newGame(['A', 'B'], { market: true }, 5); me = actor(S); S.players[me].done = ['m22']; S.players[me].hand = [scheme('Scheme 1-2'), 'b31', 'b32'];
  S = act(S, me, { spot: 'q1' }); S = act(S, me, { card: S.players[me].hand.find(i => SCHEMES[i].ops[0][0] === 'tax') || S.players[me].hand[0] });
  while (S.pending && S.pending.type !== 'play') S = act(S, actor(S), moves(S).find(x => x.skip) || moves(S)[0]);
  assert.ok(S.pending?.optional); const m0 = S.players[me].markers; S = act(S, me, { card: S.players[me].hand[0] }); assert.equal(S.players[me].markers, m0 + 1);
  // Vaults commission 23: once per round, a crew on a site on offer
  S = newGame(['A', 'B'], { vaults: true }, 5); me = actor(S); S.players[me].done = ['v23']; S.players[me].res.gold = 20;
  assert.ok(moves(S).some(x => x.row !== undefined)); const crew = S.players[me].crew, i = moves(S).find(x => x.row !== undefined).row;
  S = act(S, me, { row: i }); assert.equal(S.players[me].crew, crew - 1);
  while (S.pending) S = act(S, actor(S), moves(S).find(x => x.skip) || moves(S)[0]); S = act(S, actor(S), { spot: 'dock' }); while (S.pending) S = act(S, actor(S), { skip: true });
  assert.ok(!moves(S).some(x => x.row !== undefined));
});
test('module schemes: shared deals, markers for the rich, immunity, a scheme handed over, summons rewards', () => {
  const play = (S, pi, id) => { S.players[pi].hand.unshift(id); S = act(S, pi, { spot: 'q1' }); return act(S, pi, { card: id }); };
  // Brackwater scheme 7: the rival may take 4 gold and a marker
  let S = newGame(['A', 'B'], { market: true }, 5), me = actor(S), r = 1 - me; const g = S.players[r].res.gold;
  S = play(S, me, 'm7'); assert.equal(S.players[me].markers, 1); assert.equal(S.pending.type, 'maybe'); assert.equal(S.pending.p, r);
  S = act(S, r, { option: 0 }); assert.equal(S.players[r].res.gold, g + 4); assert.equal(S.players[r].markers, 1);
  // Brackwater scheme 3-4: a rival with more markers takes another; Vaults scheme 14 stops it
  S = newGame(['A', 'B'], { market: true, vaults: true }, 5); me = actor(S); r = 1 - me; S.players[r].markers = 2;
  S = play(S, me, 'm3'); assert.equal(S.players[r].markers, 3);
  S = newGame(['A', 'B'], { market: true, vaults: true }, 5); me = actor(S); r = 1 - me; S.players[r].markers = 2; S.players[r].immune = true;
  S = play(S, me, 'm3'); assert.equal(S.players[r].markers, 2);
  S = newGame(['A', 'B'], { vaults: true }, 5); me = actor(S); S.players[me].coms.push('s45'); S = play(S, me, 'v14');
  assert.ok(S.players[me].immune); assert.ok(!S.players[me].coms.includes('s45')); assert.equal(view(S, 1 - me).players[me].patron, S.players[me].patron);
  // Vaults scheme 4: the scheme goes to the robbed rival
  S = newGame(['A', 'B'], { vaults: true }, 5); me = actor(S); r = 1 - me; Object.assign(S.players[r].res, { scholar: 1, gold: 5 });
  S = play(S, me, 'v4'); S = act(S, me, { target: r, good: 'scholar' }); assert.equal(S.players[me].res.scholar, 1); assert.equal(S.players[r].res.gold, 3); assert.ok(S.players[r].hand.includes('v4'));
  // Brackwater summons 24: only for a rival with a marker, and it clears one on completion
  S = newGame(['A', 'B'], { market: true }, 5); me = actor(S); r = 1 - me; S = play(S, me, 'm24'); assert.notEqual(S.pending?.type, 'summon');
  S = newGame(['A', 'B'], { market: true }, 5); me = actor(S); r = 1 - me; S.players[r].markers = 1; S = play(S, me, 'm24'); S = act(S, me, { target: r });
  assert.ok(S.players[r].coms.includes('ms24'));
});
