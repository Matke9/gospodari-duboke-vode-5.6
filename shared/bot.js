// Computer players. A bot only ever returns a move the rules allow, and decides from what its seat can see:
// before it looks ahead, everything hidden from it (decks, rivals' hands and patrons) is replaced by a guess.
import { GOODS, TRADES, SPOTS, COMMISSIONS, SITES, PATRONS, HARBOUR, EMPTY_TRACK, markRate } from './data.js';
import { act, moves, actor, supplyLeft, markTotal, trackLeft, isLong, CREW, EXTRA_CREW_ROUND } from './engine.js';

// steps: how many positions it may look at per decision. noise: how far its judgement is off, in points.
// patron: counts its secret patron. rivals: weight of what a move does to the others. ahead: guesses tried on the best few moves, each played on to its own next turn.
export const LEVELS = {
  easy: { name: 'Easy', text: 'Plays what looks useful right now, forgets its patron and often misjudges. For a first game.', steps: 40, noise: 6, patron: false, rivals: 0, ahead: 0 },
  medium: { name: 'Medium', text: 'Collects for its quests and its patron, with a slip now and then.', steps: 250, noise: 2.5, patron: true, rivals: 0.1, ahead: 0 },
  hard: { name: 'Hard', text: 'Thinks a whole turn through, guesses what rivals do next and gets in their way.', steps: 900, noise: 0, patron: true, rivals: 0.35, ahead: 3 },
};
export const BOT_NAMES = ['Captain Marrow', 'Widow Tansy', 'Old Barnaby', 'Sister Osier', 'Pell the Younger', 'Doctor Wick', 'Mister Silt', 'Aunt Quill'];
const TURN = 4.5; // what one crew placement is worth, in victory points
const EACH_TURN = { dockhand: 1 / 2, smuggler: 1 / 2, navigator: 1, scholar: 1, gold: 1 / 4 }; // placements it takes to fetch one
const LOOSE = { dockhand: 0.8, smuggler: 0.8, navigator: 2, scholar: 2, gold: 0.35 }; // extra worth of goods no quest asks for yet, while there is time to use them
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

// ---------- what the bot does not know ----------
const inPlay = (S, x) => !x.mod || S.opts[x.mod];
function shuffled(list, rand) { const a = [...list].sort(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function imagine(S, pi, rand) {
  const T = structuredClone({ ...S, log: [] }), me = T.players[pi], known = i => i === pi || T.players[i].revealed || me.peek?.includes(i);
  const cards = shuffled([...T.schemeDeck, ...T.players.flatMap((p, i) => i === pi ? [] : p.hand)], rand);
  T.players.forEach((p, i) => { if (i !== pi) p.hand = cards.splice(0, p.hand.length); }); T.schemeDeck = cards;
  T.comDeck = shuffled(T.comDeck, rand);
  const top = T.pending?.type === 'buildTop' && T.pending.from !== 'row' ? T.siteDeck.pop() : null; // already shown to the player
  T.siteDeck = shuffled(T.siteDeck, rand); if (top) T.siteDeck.push(top);
  const seen = T.players.filter((_, i) => known(i)).map(p => p.patron), patrons = shuffled(Object.keys(PATRONS).filter(i => inPlay(T, PATRONS[i]) && !seen.includes(i)), rand);
  T.players.forEach((p, i) => { if (!known(i)) p.patron = patrons.pop(); });
  T.seed = Math.floor(rand() * 2 ** 31); return T;
}

// ---------- what a position is worth ----------
const roundsAfter = S => S.rounds - S.round;
function turnsLeft(S, pi) { // placements still to come, this round and later ones
  const p = S.players[pi], each = CREW[S.players.length] + (isLong(S.opts) && S.players.length < 6 ? 1 : 0) + (p.mate ? 1 : 0), extra = Math.min(roundsAfter(S), S.rounds - EXTRA_CREW_ROUND + 1);
  return S.step === 'over' ? 0 : p.crew + S.recallQ.filter(x => x.p === pi).length * 0.7 + each * roundsAfter(S) + extra;
}
const goodsWorth = (o, f) => Object.entries(o).reduce((n, [k, v]) => n + v * (k === 'renown' ? 1 : k === 'draw' ? 2.2 * f : (k === 'gold' ? 0.5 : 1) + (LOOSE[k] || 0) * f), 0);
// Rough worth of effects not carried out yet, for rewards printed on quests and for owner's shares.
const opsWorth = (ops, f) => ops.reduce((n, [op, a, b]) => n + ({
  gain: () => goodsWorth(a, f), any: () => a * (1 + 1.6 * f), draw: () => a * 2.2 * f, com: () => a * 3 * f, play: () => 3, build: () => a === 'free' ? 7 * f : 2 * f, buildTop: () => 5 * f,
  mark: () => -3 * a, clear: () => 2.5 * a, box: () => 2.5 * a, mate: () => 0, retrieve: () => TURN * (a || 1) * 0.7, choose: () => Math.max(...a.map(o => opsWorth(o, f))),
  buildRow: () => 18 * f, comAll: () => 8 * f, comTop: () => 2.5 * f, per: () => 3, gift: () => -1, othersPay: () => 1, drawPlay: () => a * 2.5,
}[op]?.() ?? 1), 0);
function perkWorth(k, S, turns) {
  if (!k) return 0; const r = roundsAfter(S);
  if (k.round) return r * (k.round.any ? 2.6 : goodsWorth(k.round, 1));
  if (k.on) return k.give ? turns * 0.22 * goodsWorth(k.give, 1) : turns * 0.15;
  if (k.done) return r * 0.8;
  if (k.took) return r * 0.5 * goodsWorth(k.give, 1);
  return r * 1.2;
}
function patronPays(id, c) { // what a patron pays for one more completed quest of this kind
  return PATRONS[id].rules.reduce((n, [r, v]) => n + (r === c.trade || r === 'done' || r === 'mcom' && c.mod === 'market' || r === 'vcom' && c.mod === 'vaults' || r === 'big' && c.renown >= 10 ? v : r === 'bestTrade' ? v * 0.6 : 0), 0);
}
function patronScore(S, pi) { // for what is already done
  const p = S.players[pi], done = p.done.map(i => COMMISSIONS[i]), mine = Object.values(S.plots).filter(x => x.owner === pi).map(x => SITES[x.site]);
  const count = { sites: mine.length, done: done.length, big: done.filter(c => c.renown >= 10).length, held: p.markers, mcom: done.filter(c => c.mod === 'market').length, vcom: done.filter(c => c.mod === 'vaults').length,
    msite: mine.filter(s => s.mod === 'market').length, vsite: mine.filter(s => s.mod === 'vaults').length };
  const trade = t => done.filter(c => c.trade === t).length; count.bestTrade = Math.max(...Object.keys(TRADES).map(trade));
  return PATRONS[p.patron].rules.reduce((n, [r, v]) => n + v * (count[r] ?? trade(r)), 0);
}
export function worth(S, pi, L = LEVELS.hard) {
  const p = S.players[pi], turns = turnsLeft(S, pi), f = Math.min(1, turns / 7), pays = id => L.patron ? patronPays(p.patron, COMMISSIONS[id]) : 0;
  let v = p.res.renown + TURN * turns + (L.patron ? patronScore(S, pi) : 0);
  // Quests in hand, best first and summons before all: each is worth what it pays, less the placements still needed for it.
  const have = { ...p.res }, plans = p.coms.map(id => {
    const c = COMMISSIONS[id]; return { c, pay: c.renown + pays(id) + opsWorth(c.reward, f) + perkWorth(c.perk, S, turns) + (c.reward.some(o => o[0] === 'mate') && !S.players.some(x => x.mate) ? TURN * (roundsAfter(S) + 1) : 0), size: Object.entries(c.cost).reduce((n, [x, k]) => n + k * (EACH_TURN[x] ?? 0.6), 0) };
  }).sort((a, b) => (b.c.summons ? 1 : 0) - (a.c.summons ? 1 : 0) || b.pay / b.size - a.pay / a.size);
  let busy = 0;
  for (const { c, pay } of plans) {
    let need = 0; const use = {};
    for (const [x, n] of Object.entries(c.cost)) { if (x === 'any') continue; use[x] = Math.min(n, Math.max(0, have[x])); need += (n - use[x]) * EACH_TURN[x]; }
    if (c.cost.any) { let any = c.cost.any; for (const x of GOODS) { const k = Math.min(any, Math.max(0, have[x] - (use[x] || 0))); use[x] = (use[x] || 0) + k; any -= k; } need += any * 0.6; }
    const spare = goodsWorth(use, f), gain = pay - TURN * need - 0.5; // the half point: better done than pending
    const fits = busy + need <= turns * 0.85 + (need ? 0 : 1);
    if (c.summons) { v += Math.max(-9, gain - (plans.length > 1 ? 2 : 0)); for (const x in use) have[x] -= use[x]; busy += need; } // blocks the others until done
    else if (fits && gain > spare) { v += gain; for (const x in use) have[x] -= use[x]; busy += need; }
  }
  for (const x of GOODS) { const n = have[x]; v += Math.min(n, 6) * (1 + LOOSE[x] * f) + Math.max(0, n - 6); }
  v += Math.min(have.gold, 12) * (0.5 + LOOSE.gold * f) + Math.max(0, have.gold - 12) * 0.5;
  v += [0, 2.6, 4.6, 6, 6.8][Math.min(4, p.hand.length)] * f;
  const r = roundsAfter(S), often = Math.min(0.7, 0.22 * (S.players.length - 1));
  for (const x of Object.values(S.plots)) if (x.owner === pi) { const s = SITES[x.site]; v += r * (0.9 + often * (Array.isArray(s.toll) ? opsWorth(s.toll, 1) : goodsWorth(s.toll, 1))); }
  if (p.markers) v -= p.markers * (S.step === 'over' ? markRate(markTotal(S)) : Math.max(1, markRate(Math.min(25, markTotal(S) + r * S.players.length * 0.5))));
  if (S.opts.market && !trackLeft(S)) v -= r * EMPTY_TRACK * 0.05;
  if (S.pilot.next === pi && r) v += TURN * 0.9; if (S.nextFirst === pi && r) v += 1.2;
  return v;
}
// A position as seen from seat pi: its own worth, less a part of what the others have.
function judge(S, pi, L) {
  let v = worth(S, pi, L); if (!L.rivals) return v;
  const n = S.players.length; for (let i = 0; i < n; i++) if (i !== pi) v -= L.rivals * worth(S, i, LEVELS.easy) / (n - 1);
  return v;
}

// ---------- choosing ----------
function mixes(n, max, only = GOODS) { // every way to take n from the kinds allowed
  const out = []; const go = (i, left, o) => { if (i === only.length) { if (!left) out.push(o); return; } for (let k = Math.min(left, Math.max(0, max[only[i]])); k >= 0; k--) go(i + 1, left - k, k ? { ...o, [only[i]]: k } : o); };
  go(0, n, {}); return out;
}
const some = (list, n, rand) => { const a = [...list]; while (a.length > n) a.splice(Math.floor(rand() * a.length), 1); return a; };
// The legal moves worth telling apart: mixes of adventurers are spelled out, and equal building spaces count once.
export function options(S, rand) {
  const q = S.pending, p = S.players[actor(S)], av = supplyLeft(S);
  if (q?.type === 'any') { const only = q.only || GOODS, n = Math.min(q.n, only.reduce((t, x) => t + Math.max(0, av[x]), 0)); return some(mixes(n, av, only), 24, rand).map(goods => ({ goods })); }
  if (q?.type === 'payAny') return some(mixes(q.n, p.res), 24, rand).map(goods => ({ goods }));
  const all = moves(S, rand);
  if (q?.type === 'swap') { const out = []; for (const a of GOODS) for (const b of GOODS) for (let k = Math.min(q.n, p.res[a]); a !== b && k > 0; k--) if (av[b] >= k) out.push({ give: { [a]: k }, goods: { [b]: k } }); return [...some(out, 24, rand), { skip: true }]; }
  if (q?.type === 'build' || q?.type === 'buildTop') { const seen = new Set(); return shuffled(all, rand).filter(m => { const k = m.skip ? 'skip' : m.index ?? 'top'; return !seen.has(k) && seen.add(k); }); }
  return some(all, 30, rand);
}
const sameTurn = (S, no) => S.turnNo === no && actor(S) !== null;
// The worth, for seat pi, of this turn played to its end. Each player in it picks their own best; once the budget is spent, the first judgement stands.
function finishTurn(S, pi, L, no, budget, rand) {
  if (!sameTurn(S, no)) return judge(S, pi, L);
  const who = actor(S), list = options(S, rand); if (list.length === 1) return finishTurn(act(S, who, list[0]), pi, L, no, budget, rand);
  if (budget < list.length * 2) return judge(S, pi, L);
  if (who !== pi) return finishTurn(act(S, who, quick(S, who, rand)), pi, L, no, budget - list.length, rand);
  let best = -Infinity; const each = (budget - list.length) / list.length;
  for (const m of list) best = Math.max(best, finishTurn(act(S, who, m), pi, L, no, each, rand));
  return best;
}
// A fast choice, for everybody else in the bot's head: the best position right after the move.
function quick(S, who, rand) {
  let best = null, top = -Infinity; for (const m of options(S, rand)) { const v = worth(act(S, who, m), who, LEVELS.medium) + rand() * 0.5; if (v > top) { top = v; best = m; } } return best;
}
// Plays on with quick choices until seat pi has to place again, or the game ends.
function playOn(S, pi, no, rand) {
  for (let i = 0; i < 60 && actor(S) !== null && !(S.turnNo !== no && actor(S) === pi && !S.pending); i++) S = act(S, actor(S), quick(S, actor(S), rand));
  return S;
}
const gauss = rand => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

// The move a bot of this level makes for whoever has to act now.
export function choose(S, level, rand = Math.random) {
  const L = LEVELS[level], pi = actor(S), no = S.turnNo, T = imagine(S, pi, rand), list = options(T, rand);
  if (list.length === 1) return list[0];
  const rated = list.map(m => ({ m, v: finishTurn(act(T, pi, m), pi, L, no, L.steps / list.length, rand) + L.noise * gauss(rand) })).sort((a, b) => b.v - a.v);
  if (!L.ahead || S.pending) return rated[0].m;
  const few = rated.filter(x => x.v > rated[0].v - TURN).slice(0, 4); if (few.length === 1) return few[0].m;
  const worlds = Array.from({ length: S.players.length > 4 ? L.ahead - 1 : L.ahead }, () => imagine(S, pi, rand));
  for (const x of few) x.w = worlds.reduce((n, W) => { try { return n + judge(playOn(act(W, pi, x.m), pi, no, rand), pi, L); } catch { return n + x.v; } }, 0) / worlds.length;
  return few.sort((a, b) => b.w + b.v * 0.5 - a.w - a.v * 0.5)[0].m;
}
