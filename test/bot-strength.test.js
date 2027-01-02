import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, act, actor } from '../shared/engine.js';
import { choose } from '../shared/bot.js';

const rng = s => () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
function play(levels, seed) { const r = rng(seed); let S = newGame(levels.map((_, i) => 'P' + i), {}, seed); while (actor(S) !== null) S = act(S, actor(S), choose(S, levels[actor(S)], r)); return S; }
const wins = (a, b, games) => { let n = 0; for (let g = 0; g < games; g++) { const S = play(g % 2 ? [a, b] : [b, a], 500 + g); if (S.winners.includes(g % 2 ? 0 : 1)) n++; } return n; };
test('medium beats easy', () => { const n = wins('medium', 'easy', 12); assert.ok(n >= 9, `${n} of 12`); });
test('hard beats medium', () => { const n = wins('hard', 'medium', 8); assert.ok(n >= 6, `${n} of 8`); });
