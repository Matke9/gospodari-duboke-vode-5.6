// Pure rules engine. State is plain JSON; every change goes through act().
import { GOODS, SPOTS, PLOTS, PLOT_TERMS, FLAT_TERMS, needsTide, COMMISSIONS, SITES, SCHEMES, PATRONS, DIVE, HOUSES, FERRY, list } from './data.js';

export class RuleError extends Error {}
const need = (ok, msg) => { if (!ok) throw new RuleError(msg); };
const own = (o, key) => typeof key === 'string' && Object.hasOwn(o, key);
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
export const CREW = { 2: 4, 3: 3, 4: 3, 5: 2, 6: 2 };

export function rnd(S, n) { // mulberry32, seed kept in state
  S.seed = (S.seed + 0x6D2B79F5) | 0;
  let t = Math.imul(S.seed ^ (S.seed >>> 15), 1 | S.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * n);
}
function shuffle(S, a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(S, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// Chat shares the log so both stay in the order they happened.
export function say(S, p, chat) { S.log.push({ r: S.round, p, chat }); if (S.log.length > 250) S.log.shift(); }
const inPlay = (S, x) => (!x.mod || S.opts[x.mod]) && !(S.opts.tide ? x.dry : needsTide(x));
const ids = (S, o) => Object.keys(o).filter(i => inPlay(S, o[i]));
const log = (S, p, text) => { S.log.push({ r: S.round, p, text }); if (S.log.length > 250) S.log.shift(); };

export function newGame(names, opts, seed) {
  need(names.length >= 2 && names.length <= (opts.sixth ? 6 : 5), 'Wrong number of players');
  const S = { opts, seed: seed | 0, round: 0, rounds: opts.long ? 10 : 8, step: 'setup', queue: [], pending: null, occ: {}, blocked: [], recallQ: [], recalling: false, pranks: [], plots: {}, wreck: { timber: 1, brass: 1 }, log: [], results: null };
  S.first = rnd(S, names.length); S.nextFirst = S.first; S.turn = S.first;
  S.tides = opts.tide ? [0, ...shuffle(S, [0, 0, 0, 1, 1, 1, 1, 2, 2, 2])].slice(0, S.rounds) : Array(S.rounds).fill(0);
  S.comDeck = shuffle(S, ids(S, COMMISSIONS).filter(i => !COMMISSIONS[i].summons)); S.comRow = S.comDeck.splice(0, 5);
  S.siteDeck = shuffle(S, ids(S, SITES)); S.siteRow = S.siteDeck.splice(0, 3);
  S.schemeDeck = shuffle(S, ids(S, SCHEMES)); S.schemeDiscard = [];
  const patrons = shuffle(S, ids(S, PATRONS));
  S.players = names.map((name, i) => ({
    name, house: HOUSES[i], res: { timber: 1, brass: 1, glass: 0, ink: 0, coin: 4 + (i - S.first + names.length) % names.length, renown: 0 },
    markers: 0, crew: 0, hand: S.schemeDeck.splice(0, 2), coms: S.comDeck.splice(0, 2), done: [], patron: patrons[i], stats: { schemes: 0, flooded: 0, dives: 0 },
  }));
  startRound(S); run(S);
  return S;
}

function startRound(S) {
  S.round++; S.occ = {}; S.blocked = []; S.recallQ = []; S.recalling = false; S.first = S.turn = S.nextFirst; S.step = 'setup';
  const n = S.players.length, crew = CREW[n] + (S.round >= 4 ? 1 : 0) + (S.round >= 9 ? 1 : 0);
  log(S, null, `Round ${S.round} begins.${!S.opts.tide ? '' : [' The tide is out.', ' The tide covers Low ground.', ' Flood tide: Low and Middle ground are under water.'][S.tides[S.round - 1]]}`);
  if (S.opts.vaults && S.round > 1) for (const x of ['timber', 'brass', S.round % 2 ? 'glass' : 'ink']) S.wreck[x] = (S.wreck[x] || 0) + 1;
  S.players.forEach((p, i) => {
    p.crew = crew;
    for (const id of p.done) { const perk = COMMISSIONS[id].perk; if (perk?.round) push(S, i, perk.round.draw ? [['draw', perk.round.draw]] : [['gain', perk.round, 'perk']]); }
  });
}

export const tide = S => S.tides[S.round - 1];
export function spotInfo(S, id) {
  if (own(SPOTS, id)) return SPOTS[id].module && !S.opts[SPOTS[id].module] ? null : SPOTS[id];
  if (own(PLOTS, id) && S.plots[id]) { const st = SITES[S.plots[id].site]; return { ...st, ...PLOTS[id], berths: [st.ops], owner: S.plots[id].owner }; }
  return null;
}
export const allSpots = S => [...Object.keys(SPOTS).filter(i => spotInfo(S, i)), ...Object.keys(S.plots)];
export const flooded = (S, spot) => spot.level <= tide(S);
export function capacity(S, spot) { return spot.open ? Infinity : spot.berths.length + (spot.crowd && S.players.length >= 5 ? 1 : 0); }
const berth = (spot, i) => spot.berths[Math.min(i, spot.berths.length - 1)];
const hasPerk = (p, f) => p.done.some(i => COMMISSIONS[i].perk && f(COMMISSIONS[i].perk));
export const ferryCost = (S, pi, spot) => flooded(S, spot) && !hasPerk(S.players[pi], x => x.ferry) ? FERRY : 0;
const goodsOf = p => GOODS.reduce((n, x) => n + p.res[x], 0);
export const canPay = (p, cost) => Object.entries(cost).every(([x, n]) => p.res[x] >= n);
const freePlots = S => Object.keys(PLOTS).filter(i => !S.plots[i]);
export const plotTerms = (S, plot) => S.opts.tide ? PLOT_TERMS[PLOTS[plot].level] : FLAT_TERMS;
export const buildCost = (S, site, plot, off) => Math.max(0, SITES[site].cost - off) + plotTerms(S, plot).coin;
const canBuild = (S, coin, off) => S.siteRow.some(i => freePlots(S).some(x => buildCost(S, i, x, off) <= coin));
export const playsScheme = spot => spot.berths[0].some(o => o[0] === 'play');
const copyable = S => allSpots(S).filter(i => S.occ[i]?.length && !berth(spotInfo(S, i), 0).some(o => o[0] === 'copy'));

// Returns null if the crew can go there, otherwise the reason it cannot.
export function whyNot(S, pi, id) {
  const spot = spotInfo(S, id), p = S.players[pi];
  if (!spot) return 'No such location';
  if (S.blocked.includes(id)) return 'Closed this round';
  if (S.recalling && playsScheme(spot)) return 'Closed while scheming crews are recalled';
  const n = S.occ[id]?.length || 0;
  if (n >= capacity(S, spot)) return 'No free berth';
  const fare = ferryCost(S, pi, spot); let coin = p.res.coin - fare;
  if (coin < 0) return `Flooded: the ferry costs ${FERRY} coins`;
  for (const [op, a] of berth(spot, n)) {
    if (op === 'pay') { if (coin < a.coin) return `Needs ${a.coin + fare} coins`; coin -= a.coin; }
    if (op === 'payAny' && goodsOf(p) < a) return `Needs ${a} goods`;
    if (op === 'play' && !p.hand.length) return 'You have no schemes';
    if (op === 'build' && !canBuild(S, coin, a)) return 'You cannot afford any site';
    if (op === 'copy' && !copyable(S).length) return 'Nothing to copy yet';
  }
  return null;
}
// A summons has to be completed before anything else.
export function canComplete(S, pi) {
  const p = S.players[pi], due = p.coms.filter(i => COMMISSIONS[i].summons);
  return (due.length ? due : p.coms).filter(i => canPay(p, COMMISSIONS[i].cost));
}
const retrievable = (S, pi) => allSpots(S).filter(i => S.occ[i]?.includes(pi) && !playsScheme(spotInfo(S, i)));
function addPrank(S, by, on, type, left = null) { S.pranks = S.pranks.filter(x => !(x.on === on && x.type === type)); S.pranks.push({ by, on, type, left }); }
const takeGood = (S, p) => { const bag = GOODS.flatMap(x => Array(p.res[x]).fill(x)); if (!bag.length) return null; const x = bag[rnd(S, bag.length)]; p.res[x]--; return x; };

function push(S, p, ops, front = false) { const items = ops.map(op => ({ p, op })); front ? S.queue.unshift(...items) : S.queue.push(...items); }
function perks(S, pi, event) {
  for (const id of S.players[pi].done) { const k = COMMISSIONS[id].perk; if (k?.on === event) gain(S, pi, k.give, true); }
}
function gain(S, pi, what, quiet = false) {
  const p = S.players[pi];
  for (const [x, n] of Object.entries(what)) p.res[x] += n;
  if (!quiet) for (const [x, n] of Object.entries(what)) if (n > 0) perks(S, pi, x);
}
function draw(S, pi, n) {
  let got = 0;
  for (; got < n; got++) {
    if (!S.schemeDeck.length) S.schemeDeck = shuffle(S, S.schemeDiscard.splice(0));
    if (!S.schemeDeck.length) break;
    S.players[pi].hand.push(S.schemeDeck.pop());
  }
  if (got) log(S, pi, `draws ${got} scheme${got > 1 ? 's' : ''}`);
}
const ask = (S, p, type, extra = {}) => { S.pending = { p, type, ...extra }; };
const rivals = (S, pi, f) => S.players.map((_, i) => i).filter(i => i !== pi && f(S.players[i]));

function exec(S, pi, [op, a, b]) {
  const p = S.players[pi];
  switch (op) {
    case 'gain': gain(S, pi, a, b === 'perk'); log(S, pi, `gains ${list(a)}`); break;
    case 'pay': for (const x in a) p.res[x] -= a[x]; log(S, pi, `pays ${list(a)}`); break;
    case 'any': ask(S, pi, 'any', { n: a }); break;
    case 'payAny': { const n = Math.min(a, goodsOf(p)); if (n) ask(S, pi, 'payAny', { n }); break; }
    case 'draw': draw(S, pi, a); break;
    case 'com': if (S.comRow.length) ask(S, pi, 'com', { left: a }); break;
    case 'play': if (p.hand.length) ask(S, pi, 'play'); break;
    case 'build': if (canBuild(S, p.res.coin, a)) ask(S, pi, 'build', { off: a, optional: true }); else log(S, pi, 'cannot afford to build'); break;
    case 'first': S.nextFirst = pi; log(S, pi, 'will go first next round'); break;
    case 'others': S.players.forEach((_, i) => { if (i !== pi) gain(S, i, a, true); }); log(S, pi, `lets each rival gain ${list(a)}`); break;
    case 'steal': { const t = rivals(S, pi, x => (a === 'goods' ? goodsOf(x) : x.res[a]) > 0); if (t.length) ask(S, pi, 'steal', { what: a, n: b, targets: t }); break; }
    case 'block': { const t = allSpots(S).filter(i => !S.occ[i]?.length && !S.blocked.includes(i) && !spotInfo(S, i).open); if (t.length) ask(S, pi, 'block', { targets: t }); break; }
    case 'copy': { const t = copyable(S); if (t.length) ask(S, pi, 'copy', { targets: t }); break; }
    case 'tide': if (S.round < S.rounds) ask(S, pi, 'tide', { optional: true }); break;
    case 'crew': p.crew++; log(S, pi, 'hires an extra crew'); break;
    case 'finish': if (canComplete(S, pi).length) ask(S, pi, 'finish', { optional: true }); break;
    case 'swap': if (goodsOf(p)) ask(S, pi, 'swap', { n: Math.min(a, goodsOf(p)), optional: true }); break;
    case 'dive': p.stats.dives++; perks(S, pi, 'dive'); S.dive = shuffle(S, DIVE.map((_, i) => i)); ask(S, pi, 'dive', { seen: [] }); diveDraw(S); break;
    case 'wreck': if (sum(S.wreck)) { const w = S.wreck; S.wreck = {}; gain(S, pi, w); log(S, pi, `strips the wreck: ${list(w)}`); } break;
    case 'mark': p.markers += a; log(S, pi, `takes {${a} marker}`); perks(S, pi, 'mark'); break;
    case 'clear': { const n = Math.min(a, p.markers); p.markers -= n; if (n) log(S, pi, `discards {${n} marker}`); break; }
    case 'giveMark': if (p.markers) ask(S, pi, 'giveMark', { targets: rivals(S, pi, () => true) }); break;
    case 'per': {
      const n = { sites: Object.values(S.plots).filter(x => x.owner === pi).length, done: p.done.length, kinds: new Set(p.done.map(i => COMMISSIONS[i].trade)).size }[a];
      if (n) { const got = Object.fromEntries(Object.entries(b).map(([x, v]) => [x, v * n])); gain(S, pi, got); log(S, pi, `gains ${list(got)}`); } break;
    }
    case 'under': ask(S, pi, 'any', { n: S.players.some(x => x.res.renown < p.res.renown) ? b : a }); break;
    case 'retrieve': { const t = retrievable(S, pi); if (t.length) ask(S, pi, 'retrieve', { targets: t }); break; }
    case 'refresh': S.comDeck = shuffle(S, [...S.comDeck, ...S.comRow]); S.comRow = S.comDeck.splice(0, 5); log(S, pi, 'replaces the commissions on offer'); break;
    case 'levy': for (const i of rivals(S, pi, () => true)) S.players[i].res.coin -= Math.min(a, S.players[i].res.coin); log(S, pi, `makes each rival lose up to {${a} coin}`); break;
    case 'stealScheme': { const t = rivals(S, pi, x => x.hand.length > 0); if (t.length) ask(S, pi, 'stealScheme', { targets: t }); break; }
    case 'summon': ask(S, pi, 'summon', { card: a, targets: rivals(S, pi, () => true) }); break;
    case 'prank': ask(S, pi, 'prank', { prank: a, turns: b ?? null, targets: rivals(S, pi, () => true) }); break;
    case 'prankAll': for (const i of rivals(S, pi, () => true)) addPrank(S, pi, i, a, b); log(S, pi, 'plays a prank on every rival'); break;
    case 'gull': { const i = rnd(S, S.players.length), x = takeGood(S, S.players[i]); log(S, null, `A gull swoops at ${S.players[i].name} and ${x ? `leaves with {1 ${x}}` : 'finds nothing worth stealing'}.`); break; }
    case 'passHands': { const h = S.players.map(x => x.hand); S.players.forEach((x, i) => { x.hand = h[(i + h.length - 1) % h.length]; }); log(S, pi, 'makes everyone pass their schemes to the next player'); break; }
    case 'random': { const got = {}; for (let i = 0; i < a; i++) { const x = GOODS[rnd(S, 4)]; got[x] = (got[x] || 0) + 1; } gain(S, pi, got); log(S, pi, `opens a crate and gains ${list(got)}`); break; }
    case 'duel': ask(S, pi, 'duel', { n: a, targets: rivals(S, pi, () => true) }); break;
    default: throw new Error('Unknown effect ' + op);
  }
}
function diveDraw(S) {
  const d = S.pending; d.seen.push(S.dive.pop());
  if (d.seen.filter(i => DIVE[i].hazard).length >= 2) { S.pending = null; S.dive = null; gain(S, d.p, { coin: 1 }, true); log(S, d.p, 'hits a second hazard, loses the haul and surfaces with {1 coin}'); S.lastDive = { p: d.p, seen: d.seen, bust: true }; }
}

function run(S) {
  for (;;) {
    while (S.queue.length && !S.pending) { const it = S.queue.shift(); exec(S, it.p, it.op); }
    if (S.pending || S.step === 'over' || S.step === 'place') return;
    if (S.step === 'setup') { S.step = 'place'; return; }
    // the turn is finished: find the next player with crew left
    for (const x of S.pranks) if (x.on === S.turn && x.left !== null) x.left--;
    S.pranks = S.pranks.filter(x => x.left !== 0);
    const n = S.players.length; let next = -1;
    for (let i = 1; i <= n; i++) if (S.players[(S.turn + i) % n].crew > 0) { next = (S.turn + i) % n; break; }
    if (next >= 0) { S.turn = next; S.step = 'place'; return; }
    // Crews that played schemes are placed again, in the order they were first sent.
    if (S.recallQ.length) {
      S.recalling = true; const { p, spot } = S.recallQ.shift(), occ = S.occ[spot]; occ.splice(occ.indexOf(p), 1);
      S.players[p].crew++; S.turn = p; S.step = 'place'; log(S, p, `recalls a crew from ${spotInfo(S, spot).name}`); return;
    }
    if (S.round >= S.rounds) { finish(S); return; }
    startRound(S);
  }
}

export function scorePlayer(S, pi) {
  const p = S.players[pi], done = p.done.map(i => COMMISSIONS[i]), sites = Object.entries(S.plots).filter(([, x]) => x.owner === pi);
  const count = r => ({
    sites: sites.length, lowsites: sites.filter(([i]) => PLOTS[i].level === 1).length, flooded: p.stats.flooded, coins: Math.floor(p.res.coin / 3), perks: done.filter(x => x.perk).length,
    schemes: p.stats.schemes, kinds: new Set(done.map(x => x.trade)).size, big: done.filter(x => x.renown >= 12).length, done: done.length, dives: p.stats.dives, marks: p.markers, fewmarks: p.markers <= 1 ? 1 : 0,
  })[r] ?? done.filter(x => x.trade === r).length;
  const patron = PATRONS[p.patron].rules.reduce((n, [r, v]) => n + v * count(r), 0);
  const goods = Math.floor(goodsOf(p) / 3), coins = Math.floor(p.res.coin / 3), markers = -(p.markers * (p.markers + 1) / 2);
  return { renown: p.res.renown, patron, goods, coins, markers, total: p.res.renown + patron + goods + coins + markers };
}
function finish(S) {
  S.step = 'over'; S.results = S.players.map((_, i) => scorePlayer(S, i));
  const key = i => S.results[i].total * 1000 + S.players[i].done.length;
  const best = Math.max(...S.players.map((_, i) => key(i)));
  S.winners = S.players.map((_, i) => i).filter(i => key(i) === best);
  log(S, null, `The season ends. ${S.winners.map(i => S.players[i].name).join(' and ')} won.`);
}

function goodsArg(o, n, exact = true) {
  need(o && typeof o === 'object' && !Array.isArray(o), 'Choose goods');
  const out = {};
  for (const x of Object.keys(o)) { need(GOODS.includes(x) && Number.isInteger(o[x]) && o[x] >= 0, 'Invalid goods'); if (o[x]) out[x] = o[x]; }
  need(exact ? sum(out) === n : sum(out) <= n, `Choose ${exact ? 'exactly' : 'up to'} ${n}`);
  return out;
}
const fromRow = (row, i) => { need(Number.isInteger(i) && i >= 0 && i < row.length, 'Choose a card from the row'); return row.splice(i, 1)[0]; };

function resolve(S, pi, m) {
  const q = S.pending, p = S.players[pi];
  if (m.skip) { need(q.optional, 'This choice cannot be skipped'); S.pending = null; return; }
  switch (q.type) {
    case 'any': { const o = goodsArg(m.goods, q.n); S.pending = null; gain(S, pi, o); log(S, pi, `gains ${list(o)}`); break; }
    case 'payAny': { const o = goodsArg(m.goods, q.n); need(canPay(p, o), 'You do not have those goods'); S.pending = null; for (const x in o) p.res[x] -= o[x]; log(S, pi, `pays ${list(o)}`); break; }
    case 'swap': {
      const give = goodsArg(m.give, q.n, false), get = goodsArg(m.goods, sum(give)); need(sum(give) > 0, 'Choose goods to swap'); need(canPay(p, give), 'You do not have those goods');
      S.pending = null; for (const x in give) p.res[x] -= give[x]; gain(S, pi, get, true); log(S, pi, `swaps ${list(give)} for ${list(get)}`); break;
    }
    case 'com': {
      const id = fromRow(S.comRow, m.index); p.coms.push(id); if (S.comDeck.length) S.comRow.push(S.comDeck.pop());
      S.pending = null; log(S, pi, `takes the commission "${COMMISSIONS[id].name}"`); if (q.left > 1) push(S, pi, [['com', q.left - 1]], true); break;
    }
    case 'play': {
      const i = p.hand.indexOf(m.card); need(i >= 0, 'That scheme is not in your hand'); p.hand.splice(i, 1); S.schemeDiscard.push(m.card); p.stats.schemes++;
      S.pending = null; log(S, pi, `plays the scheme "${SCHEMES[m.card].name}"`); perks(S, pi, 'scheme'); push(S, pi, SCHEMES[m.card].ops, true); break;
    }
    case 'build': {
      need(Number.isInteger(m.index) && S.siteRow[m.index] !== undefined, 'Choose a site'); need(own(PLOTS, m.plot) && !S.plots[m.plot], 'Choose an empty plot');
      const id = S.siteRow[m.index], cost = buildCost(S, id, m.plot, q.off), t = plotTerms(S, m.plot); need(cost <= p.res.coin, `That costs ${cost} coins`);
      S.siteRow.splice(m.index, 1); if (S.siteDeck.length) S.siteRow.push(S.siteDeck.pop());
      p.res.coin -= cost; S.plots[m.plot] = { site: id, owner: pi }; S.pending = null; gain(S, pi, { renown: t.renown }, true);
      log(S, pi, `builds ${SITES[id].name} for {${cost} coin} and gains {${t.renown} renown}`); perks(S, pi, 'build'); break;
    }
    case 'steal': {
      need(q.targets.includes(m.target), 'Choose a rival'); const v = S.players[m.target], got = {};
      if (q.what === 'goods') for (let i = 0; i < q.n && goodsOf(v); i++) { const x = GOODS.reduce((a, b) => v.res[b] > v.res[a] ? b : a); v.res[x]--; got[x] = (got[x] || 0) + 1; }
      else { got[q.what] = Math.min(q.n, v.res[q.what]); v.res[q.what] -= got[q.what]; }
      S.pending = null; gain(S, pi, got, true); log(S, pi, `takes ${list(got)} from ${v.name}`); break;
    }
    case 'giveMark': need(q.targets.includes(m.target), 'Choose a rival'); S.pending = null; p.markers--; S.players[m.target].markers++; log(S, pi, `passes {1 marker} to ${S.players[m.target].name}`); break;
    case 'block': need(q.targets.includes(m.spot), 'Choose an empty location'); S.pending = null; S.blocked.push(m.spot); log(S, pi, `closes ${spotInfo(S, m.spot).name}`); break;
    case 'copy': {
      need(q.targets.includes(m.spot), 'Choose an occupied location'); const sp = spotInfo(S, m.spot), ops = berth(sp, 0);
      const cost = ops.find(o => o[0] === 'pay')?.[1]; S.pending = null;
      if (cost && !canPay(p, cost)) log(S, pi, `copies ${sp.name} but cannot pay`); else { log(S, pi, `copies ${sp.name}`); push(S, pi, ops, true); } break;
    }
    case 'retrieve': { need(q.targets.includes(m.spot), 'Choose one of your crews'); const occ = S.occ[m.spot]; S.pending = null; occ.splice(occ.lastIndexOf(pi), 1); p.crew++; log(S, pi, `takes back a crew from ${spotInfo(S, m.spot).name}`); break; }
    case 'stealScheme': { need(q.targets.includes(m.target), 'Choose a rival'); const v = S.players[m.target]; S.pending = null; p.hand.push(v.hand.splice(rnd(S, v.hand.length), 1)[0]); log(S, pi, `takes a scheme from ${v.name}`); break; }
    case 'summon': need(q.targets.includes(m.target), 'Choose a rival'); S.pending = null; S.players[m.target].coms.push(q.card); log(S, pi, `serves ${S.players[m.target].name} the summons "${COMMISSIONS[q.card].name}"`); break;
    case 'prank': need(q.targets.includes(m.target), 'Choose a rival'); S.pending = null; addPrank(S, pi, m.target, q.prank, q.turns); log(S, pi, `plays a prank on ${S.players[m.target].name}`); break;
    case 'duel': {
      need(q.targets.includes(m.target), 'Choose a rival'); S.pending = null; const x = 1 + rnd(S, 6), y = 1 + rnd(S, 6), v = S.players[m.target], [win, lose] = x > y ? [p, v] : [v, p], n = x === y ? 0 : Math.min(q.n, lose.res.coin);
      lose.res.coin -= n; win.res.coin += n; log(S, pi, `duels ${v.name}, ${x} against ${y}: ${x === y ? 'a draw' : `${win.name} takes {${n} coin}`}`); break;
    }
    case 'tide': { need(m.shift === 1 || m.shift === -1, 'Choose a direction'); const to = S.tides[S.round] + m.shift; need(to >= 0 && to <= 2, 'The tide cannot go further'); S.tides[S.round] = to; S.pending = null; log(S, pi, `shifts the next tide ${m.shift > 0 ? 'up' : 'down'}`); break; }
    case 'finish': {
      const id = m.card; need(p.coms.includes(id), 'You do not hold that commission'); const x = COMMISSIONS[id]; need(canPay(p, x.cost), 'You cannot pay for that yet'); need(canComplete(S, pi).includes(id), 'Complete your summons first');
      for (const y in x.cost) p.res[y] -= x.cost[y]; S.pending = null; p.coms.splice(p.coms.indexOf(id), 1); p.res.renown += x.renown;
      log(S, pi, `completes "${x.name}" for {${x.renown} renown}`);
      if (x.summons) break; // gone for good, and never counts as a completed commission
      for (const d of p.done) { const k = COMMISSIONS[d].perk; if (k?.done === x.trade) gain(S, pi, k.give, true); }
      p.done.push(id); push(S, pi, x.reward, true); break;
    }
    case 'dive':
      if (m.stop) { const got = {}; for (const i of q.seen) for (const [x, n] of Object.entries(DIVE[i].gain || {})) got[x] = (got[x] || 0) + n; S.pending = null; S.dive = null; S.lastDive = { p: pi, seen: q.seen, bust: false }; if (sum(got)) gain(S, pi, got); log(S, pi, sum(got) ? `surfaces with ${list(got)}` : 'surfaces empty-handed'); }
      else { need(m.more, 'Go deeper or surface'); diveDraw(S); }
      break;
  }
}

// Whose input is needed right now (null when the game is over).
export const actor = S => S.step === 'over' ? null : S.pending ? S.pending.p : S.turn;

export function act(S, pi, m) { // throws RuleError and leaves S untouched on an illegal move
  need(m && typeof m === 'object', 'Bad move'); need(S.step !== 'over', 'The game is over'); need(actor(S) === pi, 'It is not your turn');
  const T = structuredClone(S);
  if (T.pending) resolve(T, pi, m);
  else {
    const why = whyNot(T, pi, m.spot); need(!why, why);
    const p = T.players[pi], spot = spotInfo(T, m.spot), occ = (T.occ[m.spot] ||= []), fare = ferryCost(T, pi, spot), wet = flooded(T, spot);
    const ops = [...berth(spot, occ.length)];
    occ.push(pi); p.crew--; if (playsScheme(spot)) T.recallQ.push({ p: pi, spot: m.spot }); p.res.coin -= fare; T.step = 'acting';
    log(T, pi, `sends a crew to ${spot.name}${fare ? ` by ferry, paying {${fare} coin}` : ''}`);
    if (wet) { p.stats.flooded++; ops.push(['any', 1]); }
    push(T, pi, ops);
    if (spot.owner !== undefined && spot.owner !== pi) push(T, spot.owner, [['gain', spot.toll, 'perk']]);
    push(T, pi, [['finish']]);
  }
  run(T);
  return T;
}

// Every legal move, with one random sample where the choice is a mix of goods.
export function moves(S, rand = Math.random) {
  const pi = actor(S); if (pi === null) return [];
  const p = S.players[pi], q = S.pending;
  if (!q) return allSpots(S).filter(i => !whyNot(S, pi, i)).map(spot => ({ spot }));
  const pick = (n, from) => { const o = {}; for (let i = 0; i < n; i++) { const c = GOODS.filter(x => !from || from[x] > (o[x] || 0)); const x = c[Math.floor(rand() * c.length)]; o[x] = (o[x] || 0) + 1; } return o; };
  const out = { any: () => [{ goods: pick(q.n) }], payAny: () => [{ goods: pick(q.n, p.res) }], swap: () => [{ give: pick(q.n, p.res), goods: pick(q.n) }],
    com: () => S.comRow.map((_, index) => ({ index })), play: () => p.hand.map(card => ({ card })), finish: () => canComplete(S, pi).map(card => ({ card })),
    build: () => S.siteRow.flatMap((id, index) => freePlots(S).filter(x => buildCost(S, id, x, q.off) <= p.res.coin).map(plot => ({ index, plot }))),
    ...Object.fromEntries(['steal', 'stealScheme', 'summon', 'prank', 'duel'].map(x => [x, () => q.targets.map(target => ({ target }))])), retrieve: () => q.targets.map(spot => ({ spot })), giveMark: () => q.targets.map(target => ({ target })), block: () => q.targets.map(spot => ({ spot })), copy: () => q.targets.map(spot => ({ spot })),
    tide: () => [1, -1].filter(d => S.tides[S.round] + d >= 0 && S.tides[S.round] + d <= 2).map(shift => ({ shift })), dive: () => [{ stop: true }, { more: true }],
  }[q.type]();
  if (q.optional) out.push({ skip: true });
  return out;
}

// What player pi is allowed to see. pi = null for a spectator.
export function view(S, pi) {
  const { seed, comDeck, siteDeck, schemeDeck, schemeDiscard, dive, tides, queue, ...open } = S, over = S.step === 'over';
  return { ...open, me: pi, tides: over ? tides : tides.slice(0, S.round + 1), decks: { com: comDeck.length, site: siteDeck.length, scheme: schemeDeck.length },
    pending: S.pending && (S.pending.p === pi || S.pending.type === 'dive' ? S.pending : { p: S.pending.p, type: S.pending.type }),
    players: S.players.map((p, i) => i === pi || over ? { ...p, handCount: p.hand.length } : { ...p, hand: null, handCount: p.hand.length, patron: null }) };
}
