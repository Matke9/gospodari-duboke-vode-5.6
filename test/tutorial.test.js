import test from 'node:test';
import assert from 'node:assert/strict';
import { tutorial, deal, STEPS, RIVAL } from '../shared/tutorial.js';
import { COMMISSIONS, SCHEMES, SITES } from '../shared/data.js';
import { actor } from '../shared/engine.js';

test('the tutorial deal keeps every card exactly once', () => {
  const S = deal('Ana'), same = (a, all) => assert.deepEqual([...a].sort(), Object.keys(all).filter(i => !all[i].mod && !all[i].summons && !all[i].ops?.some(o => /^prank/.test(o[0]))).sort());
  same([...S.comDeck, ...S.comRow, ...S.players.flatMap(p => p.coms)], COMMISSIONS);
  same([...S.schemeDeck, ...S.players.flatMap(p => p.hand)], SCHEMES); same([...S.siteDeck, ...S.siteRow], SITES);
  assert.notEqual(S.players[0].patron, S.players[1].patron);
});
test('following the steps works, from the first to the last', () => {
  const t = tutorial(), seen = [];
  for (let n = 0; n < 200 && !t.step.last; n++) {
    if (!t.mine) { t.rival(); continue; }
    const s = t.step; seen.push(s.title); if (!s.move) { assert.ok(t.play({ spot: 'dock' }), 'no moves while reading'); t.next(); continue; }
    assert.equal(t.play({ spot: 'nowhere' }), s.hint); assert.equal(t.play(s.move(t.S)), null, s.title);
  }
  assert.equal(seen.length, STEPS.length - 1); assert.equal(t.S.round, 2); assert.equal(actor(t.S), 0);
  const me = t.S.players[0]; assert.deepEqual(me.done, ['b43']); assert.equal(Object.values(t.S.plots)[0].owner, 0); assert.ok(me.coms.includes('b19'));
  // What the steps say happened did happen.
  const log = t.S.log.filter(l => l.p === 1).map(l => l.text); assert.ok(log.includes('sends a crew to Lamp Academy')); assert.ok(me.res.renown >= 8);
  t.playOn(); assert.equal(t.step, null); assert.equal(t.play({ spot: 'pilot' }), null); while (!t.mine) t.rival(); assert.equal(t.S.players[1].name, RIVAL);
});
