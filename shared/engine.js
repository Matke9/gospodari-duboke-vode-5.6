// Pure rules engine. State is plain JSON; every change goes through act().
import { GOODS, TRADES, SPOTS, PLOTS, ROWS, COMMISSIONS, SITES, SCHEMES, PATRONS, HOUSES, SILLY, HARBOUR, TRACK, EMPTY_TRACK, MAX_SITES, SUPPLY, CARAVANS, isPrank, expansion, markRate, list } from './data.js';

export class RuleError extends Error {}
const need = (ok, msg) => { if (!ok) throw new RuleError(msg); };
const own = (o, key) => typeof key === 'string' && Object.hasOwn(o, key);
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
export const CREW = { 2: 4, 3: 3, 4: 2, 5: 2, 6: 2 };
export const ROUNDS = 8, EXTRA_CREW_ROUND = 5, RULES = 7;
// Both modules at once: the long game, and half of the base cards and sites are left out.
export const BOTH_OUT = { schemes: 25, coms: 30, sites: 12 };
export const isLong = o => !!(o.long || (o.vaults && o.market)); // RULES: version of the saved state

export function rnd(S, n) { // mulberry32, seed kept in state
  S.seed = (S.seed + 0x6D2B79F5) | 0;
  let t = Math.imul(S.seed ^ (S.seed >>> 15), 1 | S.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * n);
}
function shuffle(S, a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(S, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// Chat shares the log so both stay in the order they happened.
export function say(S, p, chat) { S.log.push({ r: S.round, p, chat }); if (S.log.length > 250) S.log.shift(); }
const inPlay = (S, x) => !x.mod || S.opts[x.mod];
const ids = (S, o) => Object.keys(o).filter(i => inPlay(S, o[i]));
const log = (S, p, text) => { S.log.push({ r: S.round, p, text }); if (S.log.length > 250) S.log.shift(); };

export function newGame(names, opts, seed) {
  need(!opts.sixth && !opts.long || expansion(opts), 'The sixth seat and the long game need a module');
  need(names.length >= 2 && names.length <= (opts.sixth ? 6 : 5), 'Wrong number of players');
  const S = { v: RULES, opts, seed: seed | 0, round: 0, rounds: ROUNDS, step: 'setup', queue: [], pending: null, occ: {}, blocked: [], recallQ: [], recalling: false, plots: {}, pranks: [], stash: {}, siteBonus: {}, boxed: 0, heap: {}, pile: {}, pilot: { next: null, holder: null, spot: null }, pilotDue: false, afterPilot: false, comDiscard: [], log: [], results: null };
  S.first = rnd(S, names.length); S.nextFirst = S.first; S.turn = S.first;
  // With both modules, a random part of the base cards and sites stays in the box.
  const both = opts.vaults && opts.market, cut = (list, n, base) => { if (!both) return list; const out = new Set(shuffle(S, list.filter(base)).slice(0, n)); return list.filter(i => !out.has(i)); };
  S.comDeck = shuffle(S, cut(ids(S, COMMISSIONS).filter(i => !COMMISSIONS[i].summons), BOTH_OUT.coms, i => !COMMISSIONS[i].mod)); S.comRow = S.comDeck.splice(0, ROWS.com);
  S.siteDeck = shuffle(S, cut(ids(S, SITES), BOTH_OUT.sites, i => !SITES[i].mod)); S.siteRow = S.siteDeck.splice(0, ROWS.site);
  S.schemeDeck = shuffle(S, cut(ids(S, SCHEMES).filter(i => !(opts.serious && SILLY.includes(SCHEMES[i].name)) && (opts.pranks || !isPrank(SCHEMES[i]))), BOTH_OUT.schemes, i => !SCHEMES[i].mod && !isPrank(SCHEMES[i]))); S.schemeDiscard = [];
  const patrons = shuffle(S, ids(S, PATRONS));
  S.players = names.map((name, i) => ({
    name, house: HOUSES[i], res: { dockhand: 0, smuggler: 0, navigator: 0, scholar: 0, gold: 4 + (i - S.first + names.length) % names.length, renown: 0 },
    markers: 0, crew: 0, mate: false, hand: S.schemeDeck.splice(0, 2), coms: S.comDeck.splice(0, 2), done: [], patron: patrons[i], stats: { schemes: 0, cleared: 0, mvisits: 0, stashed: 0 },
  }));
  startRound(S); run(S);
  return S;
}

function startRound(S) {
  S.round++; S.occ = {}; S.blocked = []; S.recallQ = []; S.recalling = false; S.first = S.turn = S.nextFirst; S.step = 'setup'; S.afterPilot = false;
  // The long game adds one crew below six players; six players always count as a long game with two crews.
  const crew = CREW[S.players.length] + (S.round >= EXTRA_CREW_ROUND ? 1 : 0) + (isLong(S.opts) && S.players.length < 6 ? 1 : 0);
  log(S, null, `Round ${S.round} begins.`);
  // Sites nobody bought grow more valuable, from the first round on.
  for (const id of S.siteRow) S.siteBonus[id] = (S.siteBonus[id] || 0) + 1;
  // Each Tally House draws a marker from the track while any are left.
  for (const [plot, x] of Object.entries(S.plots)) if (SITES[x.site].ops.some(o => o[0] === 'collect') && trackLeft(S) > 0) S.heap[plot] = (S.heap[plot] || 0) + 1;
  // Sites with a pile gain it again.
  for (const [plot, x] of Object.entries(S.plots)) addPile(S, plot, x.site);
  // The Harbour Pilot comes back at the end of a round; whoever engaged it places it first.
  S.pilot.holder = S.pilot.next; S.pilot.next = null; S.pilot.spot = null; S.pilotDue = S.pilot.holder !== null;
  if (S.pilotDue) { S.turn = S.pilot.holder; log(S, S.turn, 'places the Harbour Pilot before anyone else'); }
  S.players.forEach((p, i) => {
    p.crew = crew + (p.mate ? 1 : 0);
    for (const id of p.done) { const perk = COMMISSIONS[id].perk; if (perk?.round) push(S, i, perk.round.draw ? [['draw', perk.round.draw]] : perk.round.any ? [['any', perk.round.any]] : [['gain', perk.round, 'perk']]); }
  });
}

export function spotInfo(S, id) {
  if (own(SPOTS, id)) return SPOTS[id].module && !S.opts[SPOTS[id].module] ? null : SPOTS[id];
  if (own(PLOTS, id) && S.plots[id]) { const st = SITES[S.plots[id].site]; return { ...st, ...PLOTS[id], owner: S.plots[id].owner }; }
  return null;
}
export const allSpots = S => [...Object.keys(SPOTS).filter(i => spotInfo(S, i)), ...Object.keys(S.plots)];
const hasPerk = (p, f) => p.done.some(i => COMMISSIONS[i].perk && f(COMMISSIONS[i].perk));
const goodsOf = p => GOODS.reduce((n, x) => n + p.res[x], 0);
// `any` in a cost is adventurers of any kind, on top of the named ones.
export const canPay = (p, cost) => Object.entries(cost).every(([x, n]) => x === 'any' || p.res[x] >= n) && (!cost.any || GOODS.reduce((t, x) => t + p.res[x] - (cost[x] || 0), 0) >= cost.any);
// Spaces on the board first; once they are all built on, the next space beyond the walls.
const freePlots = S => { const all = Object.keys(PLOTS).filter(i => !S.plots[i]), board = all.filter(i => !PLOTS[i].extra); return board.length ? board : all.slice(0, 1); };
export const sitesOf = (S, pi) => Object.values(S.plots).filter(x => x.owner === pi).length;
export const siteRenown = (S, id) => S.siteBonus[id] || 0;
export const buildCost = (S, site, off) => off === 'free' ? 0 : Math.max(0, SITES[site].cost - off);
const canBuild = (S, pi, gold, off) => freePlots(S).length > 0 && sitesOf(S, pi) < MAX_SITES && S.siteRow.some(i => buildCost(S, i, off) <= gold);
export const inHarbour = spot => !!spot.harbour;
const copyable = (S, pi) => allSpots(S).filter(i => S.occ[i]?.some(x => x !== pi) && !spotInfo(S, i).ops.some(o => o[0] === 'copy'));
const emptySpots = S => allSpots(S).filter(i => !S.occ[i]?.length);
// Resources can be left on any location in play, occupied or not.
const stashSpots = (S, used = []) => allSpots(S).filter(i => !used.includes(i));
// Every marker off the track: held, sent out of the game, or waiting on a Tally House.
export const markTotal = S => S.players.reduce((n, p) => n + p.markers, 0) + (S.boxed || 0) + Object.values(S.heap || {}).reduce((a, b) => a + b, 0) + Object.values(S.stash || {}).reduce((a, b) => a + (b.marker || 0), 0);
export const trackLeft = S => Math.max(0, TRACK - markTotal(S));
// Berths fill in number order; a closed berth counts as filled.
const berthOpen = (S, id) => HARBOUR.slice(0, HARBOUR.indexOf(id)).every(b => S.occ[b]?.length || S.blocked.includes(b));

// Returns null if the crew can go there, otherwise the reason it cannot.
export function whyNot(S, pi, id) {
  const spot = spotInfo(S, id), p = S.players[pi];
  if (!spot) return 'No such location';
  if (S.blocked.includes(id)) return 'Closed this round';
  if (S.recalling && inHarbour(spot)) return 'The harbour is closed while its crews are reassigned';
  if (S.occ[id]?.length && !(S.occ[id].every(x => x !== pi) && joinPerk(S, pi) !== null && !S.pilotDue && id !== S.pilot.spot)) return 'Already taken';
  if (inHarbour(spot) && !berthOpen(S, id)) return `Fill the berths in order: ${SPOTS[HARBOUR.find(b => !S.occ[b]?.length && !S.blocked.includes(b))].name} first`;
  return opsBlock(S, pi, spot.ops);
}
// Why the effects of a location cannot be used now, or null.
function opsBlock(S, pi, ops) {
  const p = S.players[pi]; let gold = p.res.gold; const plays = ops.filter(o => o[0] === 'play').length;
  for (const [op, a] of ops) {
    if (op === 'pay') { if (gold < a.gold) return `Needs ${a.gold} gold`; gold -= a.gold; }
    if (op === 'payAny' && goodsOf(p) < a) return `Needs ${a} adventurers`;
    if (op === 'handOver' && !goodsOf(p)) return 'Needs 1 adventurer to return';
    if (op === 'play' && p.hand.length < plays) return plays > 1 ? `You need ${plays} intrigue cards` : 'You have no intrigue cards';
    if (op === 'build' && !canBuild(S, pi, gold, a)) return sitesOf(S, pi) >= MAX_SITES ? `You already own ${MAX_SITES} sites` : 'You cannot afford any site';
    if (op === 'seed' && goodsOf(p) < a) return `Needs ${a} adventurers`;
    if (op === 'clearCost' && p.markers < a) return `Needs ${a} marker${a > 1 ? 's' : ''} to return`;
    if (op === 'dropCom' && !p.coms.some(i => !COMMISSIONS[i].summons)) return 'You hold no quest to discard';
    if (op === 'copy' && !copyable(S).length) return 'Nothing to copy yet';
  }
  return null;
}
const spotsOpen = (S, pi) => allSpots(S).some(i => !whyNot(S, pi, i));
const canPlace = (S, pi) => spotsOpen(S, pi) || rowPlaces(S, pi).length > 0;
// A summons has to be completed before anything else.
export function canComplete(S, pi) {
  const p = S.players[pi], due = p.coms.filter(i => COMMISSIONS[i].summons);
  return (due.length ? due : [...p.coms, ...(hasPerk(p, k => k.rowFinish) ? S.comRow : [])]).filter(i => canPay(p, COMMISSIONS[i].cost));
}
const retrievable = (S, pi) => allSpots(S).filter(i => S.occ[i]?.includes(pi) && !inHarbour(spotInfo(S, i)) && i !== S.pilot.spot);
// The Tally House can call back any of your crews placed this round, the harbour included (that crew is then not reassigned).
const recallable = (S, pi) => allSpots(S).filter(i => S.occ[i]?.includes(pi) && i !== S.pilot.spot);
// Take markers from the track; any that are not there cost EMPTY_TRACK renown each, straight away.
function takeMarks(S, pi, n) {
  const p = S.players[pi], got = Math.min(n, trackLeft(S)), short = n - got;
  p.markers += got; if (got) { log(S, pi, `takes {${got} marker}`); perks(S, pi, 'mark'); }
  if (short) { p.res.renown -= short * EMPTY_TRACK; log(S, pi, `finds the marker track empty and loses {${short * EMPTY_TRACK} renown}`); }
}
function addPile(S, plot, id) { const add = SITES[id].pile && fromSupply(S, null, SITES[id].pile); if (!add) return; const h = (S.pile[plot] ||= {}); for (const [x, n] of Object.entries(add)) h[x] = (h[x] || 0) + n; }
// What was left on a location goes to its next visitor; markers among it go straight to them, off the track already.
function takeStash(S, pi, st) {
  const { marker, ...rest } = st; if (Object.keys(rest).length) { gain(S, pi, rest); log(S, pi, `takes ${list(rest)}`); }
  if (marker) { S.players[pi].markers += marker; log(S, pi, `takes {${marker} marker}`); perks(S, pi, 'mark'); }
}
function addPrank(S, by, on, type, left = null) { S.pranks = S.pranks.filter(x => !(x.on === on && x.type === type)); S.pranks.push({ by, on, type, left }); }
const takeGood = (S, p) => { const bag = GOODS.flatMap(x => Array(p.res[x]).fill(x)); if (!bag.length) return null; const x = bag[rnd(S, bag.length)]; p.res[x]--; return x; };

function push(S, p, ops, front = false) { const items = ops.map(op => ({ p, op })); front ? S.queue.unshift(...items) : S.queue.push(...items); }
function perks(S, pi, event) {
  const p = S.players[pi];
  for (const id of p.done) {
    const k = COMMISSIONS[id].perk; if (k?.on !== event) continue;
    if (k.ownTurn && S.turn !== pi) continue;
    if (k.once && usedPerk(S, p, id, k.once)) continue;
    if (k.once && !k.maybe) usePerk(S, p, id, k.once);
    if (k.give) { const { draw: d, ...rest } = k.give; if (Object.keys(rest).length) gain(S, pi, rest, true); if (d) draw(S, pi, d); }
    if (k.ops) push(S, pi, k.ops, true);
    if (k.maybe) push(S, pi, [['maybe', k.maybe, null, id, k.once]], true);
    // Once per round: may exchange one adventurer of yours for one of the kind just gained.
    if (k.convert && !usedPerk(S, p, id)) push(S, pi, [['convert', k.convert, id]], true);
  }
}
// Once-per-round perks remember the round they were last used in.
const perkKey = (S, kind) => kind === 'turn' ? 't' + (S.turnNo || 0) : S.round;
const usedPerk = (S, p, id, kind = 'round') => (p.once || {})[id] === perkKey(S, kind);
const usePerk = (S, p, id, kind = 'round') => { (p.once ||= {})[id] = perkKey(S, kind); };
// Taking a quest of a trade can pay out through a perk.
function tookCom(S, pi, id) {
  for (const d of S.players[pi].done) { const k = COMMISSIONS[d].perk; if (k?.took && k.took === COMMISSIONS[id].trade) { gain(S, pi, k.give, true); log(S, pi, `gains ${list(k.give)} from "${COMMISSIONS[d].name}"`); } }
}
// A site's effects when used from the row: a pile it would have is taken as if it had just been built.
const rowOps = id => SITES[id].ops.map(o => o[0] === 'pile' ? ['gain', SITES[id].pile] : o);
// The sites on offer pi may send a crew to through a once-per-round perk.
export function rowPlaces(S, pi) {
  const p = S.players[pi], id = p.done.find(i => COMMISSIONS[i].perk?.rowPlace && !usedPerk(S, p, i));
  if (id === undefined || p.crew <= 0 || S.pilotDue || S.pending) return [];
  return S.siteRow.map((_, i) => i).filter(i => !opsBlock(S, pi, SITES[S.siteRow[i]].ops));
}
// The completed quest whose once-per-round perk lets pi place on a location an opponent holds, if it is unused this round.
const joinPerk = (S, pi) => { const p = S.players[pi]; return p.done.find(i => COMMISSIONS[i].perk?.join && !usedPerk(S, p, i)) ?? null; };
// Adventurers are limited: those held by players, left on locations or piled on sites are not in the supply.
export const supplyCap = S => SUPPLY + (expansion(S.opts) ? CARAVANS : 0);
export function supplyLeft(S) {
  const out = Object.fromEntries(GOODS.map(x => [x, supplyCap(S)]));
  for (const o of [...S.players.map(p => p.res), ...Object.values(S.stash || {}), ...Object.values(S.pile || {})]) for (const x of GOODS) out[x] -= o[x] || 0;
  return out;
}
// Takes as many of the wanted adventurers as the supply still has.
function fromSupply(S, pi, what) {
  const left = supplyLeft(S), out = {};
  for (const [x, n] of Object.entries(what)) { out[x] = GOODS.includes(x) && n > 0 ? Math.min(n, Math.max(0, left[x])) : n; if (out[x] < n) log(S, pi, `finds only {${out[x]} ${x}} left in the supply`); }
  return out;
}
function gain(S, pi, what, quiet = false) {
  const p = S.players[pi]; what = fromSupply(S, pi, what);
  for (const [x, n] of Object.entries(what)) p.res[x] += n;
  if (!quiet) for (const [x, n] of Object.entries(what)) if (n > 0) perks(S, pi, x);
  return what;
}
function draw(S, pi, n) {
  let got = 0;
  for (; got < n; got++) {
    if (!S.schemeDeck.length) S.schemeDeck = shuffle(S, S.schemeDiscard.splice(0));
    if (!S.schemeDeck.length) break;
    S.players[pi].hand.push(S.schemeDeck.pop());
  }
  if (got) log(S, pi, `draws ${got} intrigue card${got > 1 ? 's' : ''}`);
}
const ask = (S, p, type, extra = {}) => { S.pending = { p, type, ...extra }; };
const rivals = (S, pi, f) => S.players.map((_, i) => i).filter(i => i !== pi && f(S.players[i]));
// Rivals a harmful intrigue card or a summons can reach: Above Reproach (v14) protects its player for the rest of the game.
const victims = (S, pi, f = () => true) => rivals(S, pi, x => !x.immune && f(x));
function refresh(S) { S.comDeck = shuffle(S, [...S.comDeck, ...S.comRow]); S.comRow = S.comDeck.splice(0, ROWS.com); }

function exec(S, pi, [op, a, b, c, d]) {
  const p = S.players[pi];
  switch (op) {
    case 'gain': { const got = gain(S, pi, a, b === 'perk'); log(S, pi, `gains ${list(got)}`); break; }
    case 'pay': for (const x in a) p.res[x] -= a[x]; log(S, pi, `pays ${list(a)}`); break;
    case 'any': { const av = supplyLeft(S); if (!(b || GOODS).some(x => av[x] > 0)) { log(S, pi, 'finds the supply empty'); break; } ask(S, pi, 'any', b ? { n: a, only: b } : { n: a }); break; }
    case 'payAny': { const n = Math.min(a, goodsOf(p)); if (n) ask(S, pi, 'payAny', { n }); break; }
    case 'draw': draw(S, pi, a); break;
    case 'com': if (S.comRow.length) ask(S, pi, 'com', b ? { left: a, quick: b } : { left: a }); break;
    case 'quick': if (canComplete(S, pi).includes(a) && canPay(p, COMMISSIONS[a].cost)) ask(S, pi, 'finish', { optional: true, only: a, bonus: b }); break;
    case 'pile': { const st = S.pile[a]; delete S.pile[a]; if (st && Object.keys(st).length) { gain(S, pi, st); log(S, pi, `takes ${list(st)} piled on ${spotInfo(S, a).name}`); } else log(S, pi, 'finds nothing piled up'); break; }
    case 'plant': if (p.markers) ask(S, pi, 'plant', { targets: stashSpots(S) }); break;
    case 'handOver': { const o = S.plots[a]?.owner; if (goodsOf(p)) ask(S, pi, 'payAny', { n: 1, to: o !== undefined && o !== pi ? o : null }); break; }
    case 'play': if (p.hand.length) ask(S, pi, 'play'); break;
    case 'build': if (canBuild(S, pi, p.res.gold, a)) ask(S, pi, 'build', { off: a, optional: true }); else log(S, pi, 'cannot build'); break;
    case 'first': S.nextFirst = pi; log(S, pi, 'will go first next round'); break;
    case 'others': S.players.forEach((_, i) => { if (i !== pi) gain(S, i, a, true); }); log(S, pi, `lets each rival gain ${list(a)}`); break;
    case 'steal': { const t = rivals(S, pi, x => (a === 'goods' ? goodsOf(x) : x.res[a]) > 0); if (t.length) ask(S, pi, 'steal', { what: a, n: b, targets: t }); break; }
    case 'block': { const t = emptySpots(S).filter(i => !S.blocked.includes(i)); if (t.length) ask(S, pi, 'block', { targets: t }); break; }
    case 'copy': { const t = copyable(S, pi).filter(i => b !== 'moreMarks' || S.occ[i].some(x => x !== pi && S.players[x].markers > p.markers)); if (t.length && (!a || canPay(p, a))) ask(S, pi, 'copy', { targets: t, fee: a || null }); else if (a) log(S, pi, t.length ? `cannot pay ${list(a)}` : 'finds no location to use'); break; }
    case 'crew': p.crew++; log(S, pi, 'hires an extra crew'); break;
    case 'finish': if (canComplete(S, pi).length) ask(S, pi, 'finish', { optional: true }); break;
    case 'swap': if (goodsOf(p)) ask(S, pi, 'swap', { n: Math.min(a, goodsOf(p)), optional: true }); break;
    case 'stash': { const t = stashSpots(S, c || []); if (t.length) ask(S, pi, 'stash', { what: a, left: b || 1, used: c || [], targets: t }); break; }
    case 'choose': ask(S, pi, 'choose', { options: a }); break;
    case 'discard': { const n = Math.min(a, p.hand.length); if (n) ask(S, pi, 'discard', { left: n }); break; }
    case 'dropCom': { const t = p.coms.filter(i => !COMMISSIONS[i].summons); if (t.length) ask(S, pi, 'dropCom', { targets: t }); break; }
    case 'seed': if (goodsOf(p) >= a) ask(S, pi, 'seed', { left: a, used: [], renown: b, targets: stashSpots(S) }); break;
    case 'claim': { const t = Object.keys(S.stash); if (t.length) ask(S, pi, 'claim', { targets: t }); break; }
    case 'mark': takeMarks(S, pi, a); break;
    case 'clearCost':
    case 'clear': { const n = Math.min(a, p.markers); p.markers -= n; p.stats.cleared += n; if (n) { log(S, pi, `returns {${n} marker} to the track`); perks(S, pi, 'clear'); } break; }
    case 'box': { const n = Math.min(a, p.markers); p.markers -= n; S.boxed += n; p.stats.cleared += n; if (n) log(S, pi, `sends {${n} marker} out of the game`); break; }
    case 'pilot': // an engaged pilot waiting for next round cannot be taken; one already out this round is called off its location
      if (S.pilot.next !== null) { log(S, pi, 'finds the Harbour Pilot already engaged'); break; }
      if (S.pilot.spot) { S.occ[S.pilot.spot] = []; log(S, pi, `calls the Harbour Pilot off ${spotInfo(S, S.pilot.spot).name}`); S.pilot.spot = null; }
      S.pilot.next = pi; log(S, pi, 'engages the Harbour Pilot for next round'); break;
    case 'harbourBack': {
      const t = HARBOUR.filter(i => spotInfo(S, i) && S.occ[i]?.includes(pi) && i !== S.pilot.spot);
      if (t.length) ask(S, pi, 'harbourBack', { targets: t, n: a }); else log(S, pi, 'has no crew at Whisper Harbour'); break;
    }
    case 'place': if (p.crew > 0 && spotsOpen(S, pi)) ask(S, pi, 'place', { left: a || 1 }); break;
    case 'tax': {
      let miss = 0; for (const i of victims(S, pi)) { const v = S.players[i]; if (v.res[a] > 0) { v.res[a]--; log(S, i, `returns {1 ${a}} to the supply`); } else miss++; }
      if (!miss) break; const { draw: d, ...rest } = b, got = Object.fromEntries(Object.entries(rest).map(([x, v]) => [x, v * miss]));
      if (Object.keys(got).length) log(S, pi, `gains ${list(gain(S, pi, got))}`); if (d) draw(S, pi, d * miss); break;
    }
    case 'draft': {
      const cards = S.comDeck.splice(-Math.min(S.players.length, S.comDeck.length)).reverse();
      if (cards.length) { log(S, pi, `draws ${cards.length} quest${cards.length > 1 ? 's' : ''} to pass around`); ask(S, pi, 'draft', { cards }); } else log(S, pi, 'finds the quest deck empty'); break;
    }
    case 'othersAny': for (const i of rivals(S, pi, () => true).reverse()) push(S, i, [['anyQuiet', a]], true); break;
    case 'anyQuiet': { const av = supplyLeft(S); if (GOODS.some(x => av[x] > 0)) ask(S, pi, 'any', { n: a, quiet: true }); break; }
    case 'stealOne': { const options = victims(S, pi).flatMap(i => GOODS.filter(x => S.players[i].res[x] > 0).map(good => [i, good])); if (options.length) ask(S, pi, 'stealOne', { options }); break; }
    case 'dropFor': {
      for (const i of rivals(S, pi, () => true).reverse()) push(S, i, [['dropOffer', b]], true);
      if (p.coms.length) ask(S, pi, 'dropCom', { targets: [...p.coms], renown: a }); break;
    }
    case 'dropOffer': if (p.coms.length) ask(S, pi, 'dropCom', { targets: [...p.coms], renown: a, optional: true }); break;
    case 'raze': { // a === 'any': any site, paying its cost to its owner
      const ok = i => { const x = S.plots[i]; return !S.occ[i]?.length && (x.owner === pi || a === 'any' && !S.players[x.owner].immune && p.res.gold >= SITES[x.site].cost); };
      const t = Object.keys(S.plots).filter(ok); if (t.length) ask(S, pi, 'raze', { targets: t }); else log(S, pi, 'has no site to discard'); break;
    }
    case 'offer': for (const i of rivals(S, pi, x => canPay(x, a)).reverse()) push(S, i, [['offerAsk', pi, a, b]], true); break;
    case 'offerAsk': if (canPay(p, b)) ask(S, pi, 'offer', { to: a, give: b, get: c, optional: true }); break;
    case 'rowSite': {
      const t = S.siteRow.map((id, i) => i).filter(i => !opsBlock(S, pi, SITES[S.siteRow[i]].ops));
      if (p.crew > 0 && t.length) ask(S, pi, 'rowSite', { targets: t }); else log(S, pi, p.crew > 0 ? 'cannot use any site in the row' : 'has no crew left to place'); break;
    }
    case 'seekAny': ask(S, pi, 'choose', { options: Object.keys(TRADES).map(t => [['seek', t]]) }); break;
    case 'seek': {
      let got = null, n = 0; while (S.comDeck.length) { const id = S.comDeck.pop(); if (COMMISSIONS[id].trade === a) { got = id; break; } S.comDiscard.push(id); n++; }
      if (got) { p.coms.push(got); tookCom(S, pi, got); } log(S, pi, `reveals ${n + (got ? 1 : 0)} quest${n + (got ? 1 : 0) === 1 ? '' : 's'}${got ? ` and keeps "${COMMISSIONS[got].name}"` : ` without finding a ${TRADES[a]} one`}`); break;
    }
    case 'maybe': {
      const [ops, cost, perk, kind] = [a, b, c, d];
      if (cost && !canPay(p, cost)) break; if (perk && usedPerk(S, p, perk, kind)) break; if (ops.some(o => o[0] === 'clear') && !p.markers) break;
      ask(S, pi, 'maybe', { ops, cost: cost || null, perk: perk || null, kind: kind || null, optional: true }); break;
    }
    case 'morePlay': if (p.hand.length) { if (a > 1) push(S, pi, [['morePlay', a - 1, b]], true); ask(S, pi, 'play', { optional: true, more: true, marked: !!b }); } break;
    case 'drawPlay': { if (a > 1) push(S, pi, [['drawPlay', a - 1]], true); const h = p.hand.length; draw(S, pi, 1); if (p.hand.length > h) ask(S, pi, 'play', { optional: true, only: p.hand.at(-1) }); break; }
    case 'othersPay': for (const i of rivals(S, pi, x => goodsOf(x) > 0).reverse()) push(S, i, [['payAny', a]], true); break;
    case 'comAll': {
      const got = S.comRow.splice(0); p.coms.push(...got); while (S.comRow.length < ROWS.com && S.comDeck.length) S.comRow.push(S.comDeck.pop());
      if (got.length) log(S, pi, `takes every quest on offer (${got.length})`); for (const id of got) tookCom(S, pi, id); break;
    }
    case 'buildRow': push(S, pi, S.siteRow.map(id => ['buildRowOne', id]), true); break;
    case 'buildRowOne': if (S.siteRow.includes(a) && freePlots(S).length && sitesOf(S, pi) < MAX_SITES) ask(S, pi, 'buildTop', { site: a, from: 'row', targets: freePlots(S) }); break;
    case 'comPay': ask(S, pi, 'payAny', { n: Math.min(a, goodsOf(p)), com: b }); break;
    case 'spentBonus': for (const [x, v] of Object.entries(COMMISSIONS[a].spent)) { const k = (S.spent || {})[x] || 0; if (!k) continue; const { draw: d, ...rest } = v; if (Object.keys(rest).length) log(S, pi, `gains ${list(gain(S, pi, Object.fromEntries(Object.entries(rest).map(([y, n]) => [y, n * k])), true))}`); if (d) draw(S, pi, d * k); } break;
    case 'refund': { const from = GOODS.filter(x => (S.spent || {})[x] > 0); if (from.length) ask(S, pi, 'refund', { from, optional: true }); break; }
    case 'spy': { const t = victims(S, pi); if (t.length) ask(S, pi, 'spy', { n: a, targets: t }); break; }
    case 'othersMaybe': for (const i of rivals(S, pi, () => true).reverse()) push(S, i, [['maybe', a, b || null]], true); break;
    case 'fee': if (canPay(p, a)) { for (const x in a) p.res[x] -= a[x]; log(S, pi, `pays ${list(a)}`); push(S, pi, b, true); } else log(S, pi, `cannot pay ${list(a)}`); break;
    case 'markRich': for (const i of victims(S, pi, x => x.markers > p.markers)) takeMarks(S, i, a); break;
    case 'passSummons': { const options = p.coms.filter(i => COMMISSIONS[i].summons).flatMap(card => victims(S, pi, x => x.markers > 0).map(i => [card, i])); if (options.length) ask(S, pi, 'passSummons', { options }); break; }
    case 'seize': { const t = Object.keys(S.plots).filter(i => S.plots[i].owner !== pi && !S.players[S.plots[i].owner].immune); if (t.length && sitesOf(S, pi) < MAX_SITES) ask(S, pi, 'seize', { targets: t }); break; }
    case 'ifLeast': if (rivals(S, pi, () => true).every(i => S.players[i].markers > p.markers)) log(S, pi, `gains ${list(gain(S, pi, a, true))}`); else log(S, pi, 'does not hold the fewest markers'); break;
    case 'boxTrack': { const n = Math.min(a, trackLeft(S)); S.boxed += n; if (n) log(S, pi, `sends {${n} marker} from the track out of the game`); break; }
    case 'giveFor': if (canPay(p, a)) ask(S, pi, 'giveFor', { give: a, get: b, targets: rivals(S, pi, () => true) }); break;
    case 'stealMix': {
      const options = victims(S, pi).flatMap(i => { const v = S.players[i], seen = new Set(); return a.map(c => Object.fromEntries(Object.entries(c).map(([x, n]) => [x, Math.min(n, v.res[x])]).filter(([, n]) => n > 0)))
        .filter(o => Object.keys(o).length && !seen.has(JSON.stringify(o)) && seen.add(JSON.stringify(o))).map(o => [i, o]); });
      if (options.length) ask(S, pi, 'stealMix', { options }); break;
    }
    case 'mug': { const options = victims(S, pi).flatMap(i => { const has = GOODS.filter(x => S.players[i].res[x] > 0); return has.length ? has.map(x => [i, x]) : [[i, null]]; }); if (options.length) ask(S, pi, 'mug', { options, n: a, card: b }); break; }
    case 'othersDraw': for (const i of rivals(S, pi, () => true)) draw(S, i, a); break;
    case 'shove': {
      const from = allSpots(S).filter(i => i !== S.pilot.spot && !inHarbour(spotInfo(S, i)) && S.occ[i]?.some(x => x !== pi && !S.players[x].immune));
      const to = emptySpots(S).filter(i => !S.blocked.includes(i) && !inHarbour(spotInfo(S, i)));
      if (from.length && to.length) ask(S, pi, 'shove', { targets: from }); break;
    }
    case 'immune': {
      p.immune = true; p.revealed = true; const due = p.coms.filter(i => COMMISSIONS[i].summons); p.coms = p.coms.filter(i => !COMMISSIONS[i].summons);
      log(S, pi, `reveals their patron, ${PATRONS[p.patron].name}${due.length ? `, discards ${due.length} summons` : ''}, and can no longer be harmed by rivals' intrigue cards or summons`); break;
    }
    case 'comTop': if (S.comDeck.length) { const id = S.comDeck.pop(); p.coms.push(id); log(S, pi, `takes the quest "${COMMISSIONS[id].name}" from the deck`); tookCom(S, pi, id); } else log(S, pi, 'finds the quest deck empty'); break;
    case 'buildTop': {
      if (!S.siteDeck.length) { log(S, pi, 'finds the site stack empty'); break; }
      if (sitesOf(S, pi) >= MAX_SITES || !freePlots(S).length) { log(S, pi, 'cannot build'); break; }
      ask(S, pi, 'buildTop', { site: S.siteDeck.at(-1), targets: freePlots(S) }); break;
    }
    case 'gift': ask(S, pi, 'gift', { what: a, targets: rivals(S, pi, () => true) }); break;
    case 'convert': {
      const [from, to] = a, has = from.filter(x => p.res[x] > 0);
      if (has.length && supplyLeft(S)[to] > 0) ask(S, pi, 'convert', { from: has, to, perk: b, optional: true }); break;
    }
    case 'mate': if (!S.players.some(x => x.mate)) { p.mate = true; p.crew++; log(S, pi, 'gains the First Mate, an extra crew for the rest of the game'); } break;
    case 'collect': {
      const n = S.heap[a] || 0; delete S.heap[a];
      if (!n) { log(S, pi, 'finds no markers on the site'); break; }
      p.markers += n; log(S, pi, `takes {${n} marker} from the site`); perks(S, pi, 'mark');
      push(S, pi, Array.from({ length: n }, () => ['reassign']), true); break;
    }
    case 'reassign': { const t = recallable(S, pi); if (t.length) ask(S, pi, 'reassign', { targets: t, optional: true }); break; }
    case 'giveMark': if (p.markers) ask(S, pi, 'giveMark', { targets: rivals(S, pi, () => true) }); break;
    case 'per': {
      const n = { built: Object.keys(S.plots).length, sites: Object.values(S.plots).filter(x => x.owner === pi).length, done: p.done.length, kinds: new Set(p.done.map(i => COMMISSIONS[i].trade)).size }[a];
      if (n) { const got = Object.fromEntries(Object.entries(b).map(([x, v]) => [x, v * n])); log(S, pi, `gains ${list(gain(S, pi, got))}`); } break;
    }
    case 'under': ask(S, pi, 'any', { n: S.players.some(x => x.res.renown < p.res.renown) ? b : a }); break;
    case 'retrieve': { const t = retrievable(S, pi); if (t.length) ask(S, pi, 'retrieve', a ? { targets: t, left: a, optional: true } : { targets: t }); break; }
    case 'refresh': refresh(S); log(S, pi, 'replaces the quests on offer'); break;
    case 'levy': for (const i of rivals(S, pi, () => true)) S.players[i].res.gold -= Math.min(a, S.players[i].res.gold); log(S, pi, `makes each rival lose up to {${a} gold}`); break;
    case 'stealScheme': { const t = rivals(S, pi, x => x.hand.length > 0); if (t.length) ask(S, pi, 'stealScheme', { targets: t }); break; }
    case 'summon': { const t = victims(S, pi, x => !COMMISSIONS[a].needMark || x.markers > 0); if (t.length) ask(S, pi, 'summon', { card: a, targets: t }); else log(S, pi, 'finds nobody to serve the summons'); break; }
    case 'prank': ask(S, pi, 'prank', { prank: a, turns: b ?? null, targets: rivals(S, pi, () => true) }); break;
    case 'prankAll': for (const i of rivals(S, pi, () => true)) addPrank(S, pi, i, a, b); log(S, pi, 'plays a prank on every rival'); break;
    case 'gull': { const i = rnd(S, S.players.length), x = takeGood(S, S.players[i]); log(S, null, `A gull swoops at ${S.players[i].name} and ${x ? `leaves with {1 ${x}}` : 'finds nobody worth carrying off'}.`); break; }
    case 'passHands': { const h = S.players.map(x => x.hand); S.players.forEach((x, i) => { x.hand = h[(i + h.length - 1) % h.length]; }); log(S, pi, 'makes everyone pass their intrigue cards to the next player'); break; }
    case 'random': { const got = {}; for (let i = 0; i < a; i++) { const x = GOODS[rnd(S, 4)]; got[x] = (got[x] || 0) + 1; } log(S, pi, `opens a crate and gains ${list(gain(S, pi, got))}`); break; }
    case 'duel': ask(S, pi, 'duel', { n: a, targets: rivals(S, pi, () => true) }); break;
    default: throw new Error('Unknown effect ' + op);
  }
}

function run(S) {
  for (;;) {
    while (S.queue.length && !S.pending) { const it = S.queue.shift(); exec(S, it.p, it.op); }
    if (S.pending || S.step === 'over') return;
    if (S.step === 'setup') { S.step = 'place'; continue; }
    if (S.step === 'place') {
      if (S.pilotDue) {
        if (canPlace(S, S.turn)) { S.turnNo = (S.turnNo || 0) + 1; return; }
        log(S, S.turn, 'has nowhere to send the Harbour Pilot'); S.pilotDue = false; S.turn = S.first; continue;
      }
      if (S.players[S.turn].crew > 0 && canPlace(S, S.turn)) { S.turnNo = (S.turnNo || 0) + 1; return; } // exactly once per turn
      if (S.players[S.turn].crew > 0) log(S, S.turn, 'has nowhere to go and passes');
    }
    // the turn is finished: find the next player with crew left
    if (S.pranks) { for (const x of S.pranks) if (x.on === S.turn && x.left !== null) x.left--; S.pranks = S.pranks.filter(x => x.left !== 0); }
    if (S.afterPilot) { S.afterPilot = false; S.turn = S.first; S.step = 'place'; continue; } // the round proper starts with the first player
    // A player with crews but nowhere to go passes; once nobody can go anywhere, the remaining crews sit the round out.
    const n = S.players.length; let next = -1;
    for (let i = 1; i <= n; i++) { const j = (S.turn + i) % n; if (S.players[j].crew > 0 && canPlace(S, j)) { next = j; break; } }
    if (next >= 0) { S.turn = next; S.step = 'place'; continue; }
    S.players.forEach((x, i) => { if (x.crew > 0) { log(S, i, `has nowhere to send ${x.crew > 1 ? 'the remaining crews' : 'a crew'}`); x.crew = 0; } });
    // Crews in the harbour are reassigned, in the order they arrived.
    if (S.recallQ.length) {
      S.recalling = true; const { p, spot } = S.recallQ.shift(), occ = S.occ[spot]; occ.splice(occ.indexOf(p), 1);
      S.players[p].crew++; S.turn = p; S.step = 'place'; log(S, p, `reassigns a crew from ${spotInfo(S, spot).name}`); continue;
    }
    if (S.round >= S.rounds) { finish(S); return; }
    startRound(S);
  }
}

export function scorePlayer(S, pi) {
  const p = S.players[pi], done = p.done.map(i => COMMISSIONS[i]), mine = Object.values(S.plots).filter(x => x.owner === pi);
  const count = r => ({ sites: mine.length, msite: mine.filter(x => SITES[x.site].mod === 'market').length, mcom: done.filter(x => x.mod === 'market').length,
    vsite: mine.filter(x => SITES[x.site].mod === 'vaults').length, vcom: done.filter(x => x.mod === 'vaults').length, stashed: p.stats.stashed || 0,
    cleared: p.stats.cleared, held: p.markers, schemes: p.stats.schemes, mvisit: p.stats.mvisits, done: done.length, big: done.filter(x => x.renown >= 10).length,
    bestTrade: Math.max(...Object.keys(TRADES).map(t => done.filter(x => x.trade === t).length)) })[r] ?? done.filter(x => x.trade === r).length;
  const patron = PATRONS[p.patron].rules.reduce((n, [r, v]) => n + v * count(r), 0);
  const adventurers = goodsOf(p), gold = Math.floor(p.res.gold / 2), markers = -p.markers * markRate(markTotal(S));
  return { renown: p.res.renown, patron, adventurers, gold, markers, total: p.res.renown + patron + adventurers + gold + markers };
}
function finish(S) {
  S.step = 'over'; S.results = S.players.map((_, i) => scorePlayer(S, i));
  const key = i => S.results[i].total * 10000 + S.players[i].res.gold;
  const best = Math.max(...S.players.map((_, i) => key(i)));
  S.winners = S.players.map((_, i) => i).filter(i => key(i) === best);
  log(S, null, `The season ends. ${S.winners.map(i => S.players[i].name).join(' and ')} won.`);
}

function goodsArg(o, n, exact = true) {
  need(o && typeof o === 'object' && !Array.isArray(o), 'Choose adventurers');
  const out = {};
  for (const x of Object.keys(o)) { need(GOODS.includes(x) && Number.isInteger(o[x]) && o[x] >= 0, 'Invalid adventurers'); if (o[x]) out[x] = o[x]; }
  need(exact ? sum(out) === n : sum(out) <= n, `Choose ${exact ? 'exactly' : 'up to'} ${n}`);
  return out;
}
const fromRow = (row, i) => { need(Number.isInteger(i) && i >= 0 && i < row.length, 'Choose a card from the row'); return row.splice(i, 1)[0]; };

function resolve(S, pi, m) {
  const q = S.pending, p = S.players[pi];
  if (m.skip) { need(q.optional, 'This choice cannot be skipped'); S.pending = null; return; }
  switch (q.type) {
    case 'any': { const av = supplyLeft(S), only = q.only || GOODS, o = goodsArg(m.goods, Math.min(q.n, only.reduce((n, x) => n + Math.max(0, av[x]), 0))); need(Object.keys(o).every(x => o[x] <= av[x]), 'The supply does not have that many'); if (q.only) need(Object.keys(o).every(x => q.only.includes(x)), `Choose only ${q.only.join(' or ')}`); S.pending = null; gain(S, pi, o, !!q.quiet); log(S, pi, `gains ${list(o)}`); break; }
    case 'payAny': { const o = goodsArg(m.goods, q.n); need(canPay(p, o), 'You do not have those adventurers'); S.pending = null; for (const x in o) p.res[x] -= o[x]; log(S, pi, `pays ${list(o)}`); if (q.com) for (const x in o) S.spent[x] = (S.spent[x] || 0) + o[x]; if (q.to != null) { gain(S, q.to, o, true); log(S, q.to, `gains ${list(o)}`); } break; }
    case 'swap': {
      const give = goodsArg(m.give, q.n, false), get = goodsArg(m.goods, sum(give)), av = supplyLeft(S); need(Object.keys(get).every(x => get[x] <= av[x] + (give[x] || 0)), 'The supply does not have that many'); need(sum(give) > 0, 'Choose adventurers to swap'); need(canPay(p, give), 'You do not have those adventurers');
      S.pending = null; for (const x in give) p.res[x] -= give[x]; gain(S, pi, get, true); log(S, pi, `swaps ${list(give)} for ${list(get)}`); break;
    }
    case 'com': {
      const id = fromRow(S.comRow, m.index); p.coms.push(id); if (S.comDeck.length) S.comRow.push(S.comDeck.pop());
      S.pending = null; log(S, pi, `takes the quest "${COMMISSIONS[id].name}"`); tookCom(S, pi, id); if (q.left > 1) push(S, pi, [['com', q.left - 1, q.quick]], true); else if (q.quick) push(S, pi, [['quick', id, q.quick]], true); break;
    }
    case 'play': {
      const i = p.hand.indexOf(m.card); need(i >= 0, 'That intrigue card is not in your hand'); if (q.only) need(m.card === q.only, 'Only the intrigue card just drawn'); p.hand.splice(i, 1); S.schemeDiscard.push(m.card); p.stats.schemes++;
      if (q.more && !q.marked) { takeMarks(S, pi, 1); const c = S.queue.find(x => x.p === pi && x.op[0] === 'morePlay'); if (c) c.op[2] = true; }
      S.pending = null; log(S, pi, `plays the intrigue card "${SCHEMES[m.card].name}"`); perks(S, pi, 'scheme'); push(S, pi, SCHEMES[m.card].ops, true); break;
    }
    case 'build': {
      need(Number.isInteger(m.index) && S.siteRow[m.index] !== undefined, 'Choose a site'); need(own(PLOTS, m.plot) && !S.plots[m.plot], 'Choose an empty building space');
      const id = S.siteRow[m.index], cost = buildCost(S, id, q.off), r = siteRenown(S, id); need(cost <= p.res.gold, `That costs ${cost} gold`);
      S.siteRow.splice(m.index, 1); delete S.siteBonus[id]; if (S.siteDeck.length) S.siteRow.push(S.siteDeck.pop());
      need(freePlots(S).includes(m.plot), 'Use the building spaces on the board first'); need(sitesOf(S, pi) < MAX_SITES, `You already own ${MAX_SITES} sites`);
      p.res.gold -= cost; S.plots[m.plot] = { site: id, owner: pi }; S.pending = null; if (r) gain(S, pi, { renown: r }, true);
      if (SITES[id].ops.some(o => o[0] === 'collect') && trackLeft(S) > 0) S.heap[m.plot] = 1; // a Tally House starts with a marker
      addPile(S, m.plot, id);
      log(S, pi, `builds ${SITES[id].name} for {${cost} gold}${r ? ` and gains {${r} renown}` : ''}`); perks(S, pi, 'build'); break;
    }
    case 'steal': {
      need(q.targets.includes(m.target), 'Choose a rival'); const v = S.players[m.target], got = {};
      if (q.what === 'goods') for (let i = 0; i < q.n && goodsOf(v); i++) { const x = GOODS.reduce((a, b) => v.res[b] > v.res[a] ? b : a); v.res[x]--; got[x] = (got[x] || 0) + 1; }
      else { got[q.what] = Math.max(0, Math.min(q.n, v.res[q.what])); v.res[q.what] -= got[q.what]; } // renown can be negative
      S.pending = null; gain(S, pi, got, true); log(S, pi, `takes ${list(got)} from ${v.name}`); break;
    }
    case 'giveMark': need(q.targets.includes(m.target), 'Choose a rival'); S.pending = null; p.markers--; S.players[m.target].markers++; log(S, pi, `passes {1 marker} to ${S.players[m.target].name}`); break;
    case 'block': need(q.targets.includes(m.spot), 'Choose an empty location'); S.pending = null; S.blocked.push(m.spot); log(S, pi, `closes ${spotInfo(S, m.spot).name}`); break;
    case 'stash': {
      need(q.targets.includes(m.spot), 'Choose a location'); S.pending = null; const st = (S.stash[m.spot] ||= {}), put = fromSupply(S, pi, q.what); if (put.marker) put.marker = Math.min(put.marker, trackLeft(S));
      for (const [x, n] of Object.entries(put)) st[x] = (st[x] || 0) + n; p.stats.stashed++;
      log(S, pi, `puts ${list(put)} on ${spotInfo(S, m.spot).name}`); perks(S, pi, 'stash');
      if (q.left > 1) push(S, pi, [['stash', q.what, q.left - 1, [...q.used, m.spot]]], true); break;
    }
    case 'choose': { need(Number.isInteger(m.option) && q.options[m.option], 'Choose one of the options'); S.pending = null; push(S, pi, q.options[m.option], true); break; }
    case 'discard': {
      const i = p.hand.indexOf(m.card); need(i >= 0, 'That intrigue card is not in your hand'); p.hand.splice(i, 1); S.schemeDiscard.push(m.card); log(S, pi, 'discards an intrigue card');
      S.pending = q.left > 1 && p.hand.length ? { ...q, left: q.left - 1 } : null; break;
    }
    case 'dropCom': {
      need(q.targets.includes(m.card) && p.coms.includes(m.card), 'Choose one of your quests'); S.pending = null; p.coms.splice(p.coms.indexOf(m.card), 1);
      if (!COMMISSIONS[m.card].summons) S.comDiscard.push(m.card); // a discarded summons leaves the game
      log(S, pi, `discards the quest "${COMMISSIONS[m.card].name}"`); if (q.renown) { gain(S, pi, { renown: q.renown }, true); log(S, pi, `gains {${q.renown} renown}`); } break;
    }
    case 'seed': {
      need(GOODS.includes(m.good) && p.res[m.good] > 0, 'Choose one of your adventurers'); need(q.targets.includes(m.spot) && !q.used.includes(m.spot), 'Choose a different location');
      p.res[m.good]--; p.stats.stashed++; const st = (S.stash[m.spot] ||= {}); st[m.good] = (st[m.good] || 0) + 1; log(S, pi, `puts {1 ${m.good}} on ${spotInfo(S, m.spot).name}`);
      if (q.left > 1) S.pending = { ...q, left: q.left - 1, used: [...q.used, m.spot] }; else { S.pending = null; gain(S, pi, { renown: q.renown }); log(S, pi, `gains {${q.renown} renown}`); } break;
    }
    case 'claim': { need(q.targets.includes(m.spot), 'Choose a location with something on it'); const st = S.stash[m.spot]; delete S.stash[m.spot]; S.pending = null; log(S, pi, `empties ${spotInfo(S, m.spot).name}`); takeStash(S, pi, st); break; }
    case 'plant': { need(q.targets.includes(m.spot), 'Choose a location'); S.pending = null; p.markers--; p.stats.stashed++; const st = (S.stash[m.spot] ||= {}); st.marker = (st.marker || 0) + 1; log(S, pi, `leaves {1 marker} on ${spotInfo(S, m.spot).name}`); break; }
    case 'copy': {
      need(q.targets.includes(m.spot), 'Choose an occupied location'); const sp = spotInfo(S, m.spot), ops = sp.ops;
      const cost = ops.find(o => o[0] === 'pay')?.[1]; S.pending = null;
      if (q.fee) { for (const x in q.fee) p.res[x] -= q.fee[x]; log(S, pi, `pays ${list(q.fee)}`); }
      if (cost && !canPay(p, cost)) log(S, pi, `copies ${sp.name} but cannot pay`); else { log(S, pi, `copies ${sp.name}`); push(S, pi, here(ops, m.spot), true); } break;
    }
    case 'retrieve': { need(q.targets.includes(m.spot), 'Choose one of your crews'); const occ = S.occ[m.spot]; S.pending = null; occ.splice(occ.lastIndexOf(pi), 1); p.crew++; log(S, pi, `takes back a crew from ${spotInfo(S, m.spot).name}`); if (q.left > 1) push(S, pi, [['retrieve', q.left - 1]], true); break; }
    case 'reassign': {
      need(q.targets.includes(m.spot), 'Choose one of your crews'); const occ = S.occ[m.spot]; S.pending = null; occ.splice(occ.lastIndexOf(pi), 1); p.crew++;
      const r = S.recallQ.findIndex(x => x.p === pi && x.spot === m.spot); if (r >= 0) S.recallQ.splice(r, 1); // called back from the harbour: no reassignment
      log(S, pi, `calls back a crew from ${spotInfo(S, m.spot).name}`); break;
    }
    case 'stealScheme': { need(q.targets.includes(m.target), 'Choose a rival'); const v = S.players[m.target]; S.pending = null; p.hand.push(v.hand.splice(rnd(S, v.hand.length), 1)[0]); log(S, pi, `takes an intrigue card from ${v.name}`); break; }
    case 'summon': need(q.targets.includes(m.target), 'Choose a rival'); S.pending = null; S.players[m.target].coms.push(q.card); log(S, pi, `serves ${S.players[m.target].name} the summons "${COMMISSIONS[q.card].name}"`); break;
    case 'prank': need(q.targets.includes(m.target), 'Choose a rival'); S.pending = null; addPrank(S, pi, m.target, q.prank, q.turns); log(S, pi, `plays a prank on ${S.players[m.target].name}`); break;
    case 'duel': {
      need(q.targets.includes(m.target), 'Choose a rival'); S.pending = null; const x = 1 + rnd(S, 6), y = 1 + rnd(S, 6), v = S.players[m.target], [win, lose] = x > y ? [p, v] : [v, p], n = x === y ? 0 : Math.min(q.n, lose.res.gold);
      lose.res.gold -= n; win.res.gold += n; log(S, pi, `duels ${v.name}, ${x} against ${y}: ${x === y ? 'a draw' : `${win.name} takes {${n} gold}`}`); break;
    }
    case 'harbourBack': {
      need(q.targets.includes(m.spot), 'Choose one of your crews at Whisper Harbour'); const occ = S.occ[m.spot]; S.pending = null; occ.splice(occ.lastIndexOf(pi), 1); p.crew++;
      const r = S.recallQ.findIndex(x => x.p === pi && x.spot === m.spot); if (r >= 0) S.recallQ.splice(r, 1);
      log(S, pi, `takes back a crew from ${spotInfo(S, m.spot).name}`); push(S, pi, [['place', q.n]], true); break;
    }
    case 'place': {
      const why = whyNot(S, pi, m.spot); need(!why, why); need(p.crew > 0, 'You have no crew left to place'); S.pending = null;
      if (q.left > 1) push(S, pi, [['place', q.left - 1]], true); placeCrew(S, pi, m.spot, true); break;
    }
    case 'draft': {
      need(q.cards.includes(m.card), 'Choose one of the quests'); const rest = q.cards.filter(i => i !== m.card); p.coms.push(m.card); log(S, pi, `keeps the quest "${COMMISSIONS[m.card].name}"`); tookCom(S, pi, m.card);
      S.pending = rest.length ? { p: (pi + 1) % S.players.length, type: 'draft', cards: rest } : null; break;
    }
    case 'stealOne': {
      need(q.options.some(([i, x]) => i === m.target && x === m.good), 'Choose a rival and an adventurer they hold'); const v = S.players[m.target]; S.pending = null;
      v.res[m.good]--; gain(S, pi, { [m.good]: 1 }, true); log(S, pi, `takes {1 ${m.good}} from ${v.name}`); break;
    }
    case 'raze': {
      need(q.targets.includes(m.spot), 'Choose a site with no crew on it'); const name = spotInfo(S, m.spot).name, x = S.plots[m.spot]; S.pending = null;
      if (x.owner !== pi) { const c = SITES[x.site].cost; p.res.gold -= c; S.players[x.owner].res.gold += c; log(S, pi, `pays {${c} gold} to ${S.players[x.owner].name}`); }
      delete S.plots[m.spot]; delete S.pile[m.spot]; delete S.heap[m.spot]; delete S.stash[m.spot]; // what lay there goes back to the supply and the track
      log(S, pi, `discards ${name}`); push(S, pi, [['build', 'free']], true); break;
    }
    case 'offer': {
      need(m.option === 0, 'Accept or skip'); const to = S.players[q.to]; S.pending = null;
      for (const x in q.give) { p.res[x] -= q.give[x]; to.res[x] += q.give[x]; } gain(S, pi, q.get, true); log(S, pi, `gives ${list(q.give)} to ${to.name} and gains ${list(q.get)}`); break;
    }
    case 'rowSite': {
      need(q.targets.includes(m.index) && p.crew > 0, 'Choose a site in the row'); const id = S.siteRow[m.index], st = SITES[id]; S.pending = null; p.crew--;
      log(S, pi, `sends a crew to ${st.name} in the site row`);
      push(S, pi, rowOps(id), true); break;
    }
    case 'spy': {
      need(q.targets.includes(m.target), 'Choose a rival'); const v = S.players[m.target], n = Math.min(q.n, v.res.gold); S.pending = null;
      v.res.gold -= n; p.res.gold += n; p.peek = [...new Set([...(p.peek || []), m.target])]; log(S, pi, `takes {${n} gold} from ${v.name} and looks at their patron`); break;
    }
    case 'passSummons': { const o = q.options[m.option]; need(o, 'Choose a summons and a rival'); const [card, i] = o; S.pending = null; p.coms.splice(p.coms.indexOf(card), 1); S.players[i].coms.push(card); log(S, pi, `passes the summons "${COMMISSIONS[card].name}" to ${S.players[i].name}`); break; }
    case 'seize': { need(q.targets.includes(m.spot), "Choose a rival's site"); const x = S.plots[m.spot], was = S.players[x.owner].name; S.pending = null; x.owner = pi; log(S, pi, `takes ${SITES[x.site].name} from ${was}`); break; }
    case 'giveFor': {
      need(q.targets.includes(m.target), 'Choose a rival'); const v = S.players[m.target]; S.pending = null;
      for (const x in q.give) { p.res[x] -= q.give[x]; v.res[x] += q.give[x]; } gain(S, pi, q.get, true); log(S, pi, `gives ${list(q.give)} to ${v.name} and gains ${list(q.get)}`); break;
    }
    case 'stealMix': { const o = q.options[m.option]; need(o, 'Choose what to take'); const [i, take] = o, v = S.players[i]; S.pending = null; for (const x in take) { v.res[x] -= take[x]; p.res[x] += take[x]; } log(S, pi, `takes ${list(take)} from ${v.name}`); break; }
    case 'mug': {
      need(q.options.some(([i, x]) => i === m.target && x === (m.good ?? null)), 'Choose a rival and an adventurer they hold'); const v = S.players[m.target], n = Math.min(q.n, v.res.gold); S.pending = null;
      if (m.good) { v.res[m.good]--; p.res[m.good]++; } v.res.gold -= n; p.res.gold += n; log(S, pi, `takes ${m.good ? `{1 ${m.good}} and ` : ''}{${n} gold} from ${v.name}`);
      const d = S.schemeDiscard.lastIndexOf(q.card); if (d >= 0) { S.schemeDiscard.splice(d, 1); v.hand.push(q.card); log(S, pi, `gives ${v.name} the intrigue card`); } break;
    }
    case 'shove': {
      need(q.targets.includes(m.spot), "Choose a location with a rival's crew"); const who = S.occ[m.spot].find(x => x !== pi && !S.players[x].immune);
      S.pending = { p: pi, type: 'shoveTo', from: m.spot, who, targets: emptySpots(S).filter(i => !S.blocked.includes(i) && !inHarbour(spotInfo(S, i))) }; break;
    }
    case 'shoveTo': {
      need(q.targets.includes(m.spot), 'Choose an unoccupied location'); const occ = S.occ[q.from], sp = spotInfo(S, m.spot); S.pending = null;
      occ.splice(occ.indexOf(q.who), 1); S.occ[m.spot] = [q.who]; log(S, pi, `moves ${S.players[q.who].name}'s crew from ${spotInfo(S, q.from).name} to ${sp.name}`);
      if (!opsBlock(S, q.who, sp.ops)) push(S, q.who, [['maybe', here(sp.ops, m.spot)]], true); break;
    }
    case 'maybe': {
      need(m.option === 0, 'Accept or skip'); S.pending = null; const { any, ...fixed } = q.cost || {}; if (Object.keys(fixed).length) { for (const x in fixed) p.res[x] -= fixed[x]; log(S, pi, `pays ${list(fixed)}`); }
      if (q.perk) usePerk(S, p, q.perk, q.kind || 'round'); push(S, pi, [...(any ? [['payAny', any]] : []), ...q.ops], true); break;
    }
    case 'refund': { need(q.from.includes(m.good), 'Choose one of the kinds you spent'); S.pending = null; S.spent[m.good]--; log(S, pi, `takes back ${list(gain(S, pi, { [m.good]: 1 }, true))}`); break; }
    case 'buildTop': {
      need(q.targets.includes(m.plot), 'Choose an empty building space'); let id, r = 0;
      if (q.from === 'row') { const i = S.siteRow.indexOf(q.site); need(i >= 0, 'That site is no longer on offer'); id = q.site; S.siteRow.splice(i, 1); r = siteRenown(S, id); delete S.siteBonus[id]; if (S.siteDeck.length) S.siteRow.push(S.siteDeck.pop()); }
      else id = S.siteDeck.pop();
      S.pending = null; S.plots[m.plot] = { site: id, owner: pi }; if (r) gain(S, pi, { renown: r }, true);
      if (SITES[id].ops.some(o => o[0] === 'collect') && trackLeft(S) > 0) S.heap[m.plot] = 1;
      addPile(S, m.plot, id); log(S, pi, `builds ${SITES[id].name} for free${q.from === 'row' ? '' : ' from the top of the stack'}${r ? ` and gains {${r} renown}` : ''}`); perks(S, pi, 'build'); break;
    }
    case 'gift': need(q.targets.includes(m.target), 'Choose a rival'); S.pending = null; gain(S, m.target, q.what, true); log(S, pi, `lets ${S.players[m.target].name} gain ${list(q.what)}`); break;
    case 'convert': {
      need(q.from.includes(m.good) && p.res[m.good] > 0, 'Choose one of the adventurers offered'); need(supplyLeft(S)[q.to] > 0, 'The supply has none left');
      S.pending = null; usePerk(S, p, q.perk); p.res[m.good]--; p.res[q.to]++; log(S, pi, `exchanges {1 ${m.good}} for {1 ${q.to}}`); break;
    }
    case 'finish': {
      const id = m.card, held = p.coms.includes(id); need(held || S.comRow.includes(id) && hasPerk(p, k => k.rowFinish), 'You do not hold that quest'); if (q.only) need(id === q.only, 'Only the quest just taken'); const x = COMMISSIONS[id]; need(canPay(p, x.cost), 'You cannot pay for that yet'); need(canComplete(S, pi).includes(id), 'Complete your summons first');
      S.spent = {}; for (const y in x.cost) if (y !== 'any') { p.res[y] -= x.cost[y]; if (GOODS.includes(y)) S.spent[y] = x.cost[y]; } S.pending = null; p.res.renown += x.renown;
      if (held) p.coms.splice(p.coms.indexOf(id), 1); else { S.comRow.splice(S.comRow.indexOf(id), 1); if (S.comDeck.length) S.comRow.push(S.comDeck.pop()); } // completed straight from the row
      if (q.bonus) p.res.renown += q.bonus; log(S, pi, `completes "${x.name}" for {${x.renown + (q.bonus || 0)} renown}`);
      if (x.summons) { push(S, pi, x.reward, true); break; } // gone for good, and never counts as a completed quest
      for (const d of p.done) { const k = COMMISSIONS[d].perk; if (k?.done === x.trade) gain(S, pi, k.give, true); }
      const refund = hasPerk(p, k => k.refund); p.done.push(id);
      push(S, pi, [...(x.cost.any ? [['comPay', x.cost.any, id]] : []), ...(x.spent ? [['spentBonus', id]] : []), ...(refund ? [['refund']] : []), ...x.reward], true); break;
    }
  }
}

// Effects that act on the location they come from learn which one it is.
const here = (ops, spot) => ops.map(o => ['collect', 'pile', 'handOver'].includes(o[0]) ? [o[0], spot] : o);

// Puts a crew (or the Harbour Pilot) on a location and queues what it does. `now` runs it before anything else still queued.
function placeCrew(T, pi, id, now = false) {
  const p = T.players[pi], spot = spotInfo(T, id), crew = !(T.pilotDue && !now);
  if (T.occ[id]?.length) usePerk(T, p, joinPerk(T, pi)); // only possible through a once-per-round perk
  T.occ[id] = [...(T.occ[id] || []), pi]; if (spot.module === 'market') p.stats.mvisits++;
  if (T.pilotDue && !now) { T.pilotDue = false; T.afterPilot = true; T.pilot.spot = id; log(T, pi, `sends the Harbour Pilot to ${spot.name}`); }
  else { p.crew--; if (inHarbour(spot)) T.recallQ.push({ p: pi, spot: id }); log(T, pi, `sends a crew to ${spot.name}`); }
  const found = T.stash[id]; if (found) { delete T.stash[id]; takeStash(T, pi, found); }
  const items = here(spot.ops, id).map(op => ({ p: pi, op })), toll = t => Array.isArray(t) ? t : [['gain', t, 'perk']];
  // Perks that answer a crew being placed (the Harbour Pilot is not a crew).
  if (crew) for (const d of p.done) {
    const k = COMMISSIONS[d].perk; if (!k) continue;
    if (k.spot === id) items.push({ p: pi, op: ['maybe', k.maybe] });
    if (k.harbour && inHarbour(spot)) items.push({ p: pi, op: ['morePlay', k.harbour, false] });
    if (k.ownToll && spot.owner === pi) items.push(...toll(spot.toll).map(op => ({ p: pi, op })));
    if (k.playDraw && spot.ops.some(o => o[0] === 'play')) items.push({ p: pi, op: ['drawPlay', 1] });
  }
  if (id === 'bell') T.players.forEach((x, j) => { for (const d of x.done) { const b = COMMISSIONS[d].perk?.bell; if (!b) continue; gain(T, j, b, true); if (j !== pi) gain(T, pi, b, true); log(T, j, `gains ${list(b)}${j !== pi ? `, and so does ${p.name}` : ''}, from "${COMMISSIONS[d].name}"`); } });
  if (spot.owner !== undefined && spot.owner !== pi) items.push(...toll(spot.toll).map(op => ({ p: spot.owner, op })));
  if (now) T.queue.unshift(...items); else T.queue.push(...items);
}

// Whose input is needed right now (null when the game is over).
export const actor = S => S.step === 'over' ? null : S.pending ? S.pending.p : S.turn;

export function act(S, pi, m) { // throws RuleError and leaves S untouched on an illegal move
  need(m && typeof m === 'object', 'Bad move'); need(S.step !== 'over', 'The game is over'); need(actor(S) === pi, 'It is not your turn');
  const T = structuredClone(S);
  if (T.pending) resolve(T, pi, m);
  else {
    if (m.row !== undefined) { // a once-per-round perk: a crew on a site on offer, used as if owned
      need(rowPlaces(T, pi).includes(m.row), 'You cannot use that site now'); const p = T.players[pi], perk = p.done.find(i => COMMISSIONS[i].perk?.rowPlace && !usedPerk(T, p, i)), id = T.siteRow[m.row];
      usePerk(T, p, perk); p.crew--; T.step = 'acting'; log(T, pi, `sends a crew to ${SITES[id].name} on offer`); push(T, pi, rowOps(id));
    } else { const why = whyNot(T, pi, m.spot); need(!why, why); T.step = 'acting'; placeCrew(T, pi, m.spot); }
    push(T, pi, [['finish']]);
  }
  run(T);
  return T;
}

// Every legal move, with one random sample where the choice is a mix of adventurers.
export function moves(S, rand = Math.random) {
  const pi = actor(S); if (pi === null) return [];
  const p = S.players[pi], q = S.pending;
  if (!q) return [...allSpots(S).filter(i => !whyNot(S, pi, i)).map(spot => ({ spot })), ...rowPlaces(S, pi).map(row => ({ row }))];
  const pick = (n, from, only = GOODS) => { const o = {}; for (let i = 0; i < n; i++) { const c = only.filter(x => !from || from[x] > (o[x] || 0)); const x = c[Math.floor(rand() * c.length)]; o[x] = (o[x] || 0) + 1; } return o; };
  const av = supplyLeft(S), only = (q?.type === 'any' && q.only) || GOODS, n = q?.type === 'any' ? Math.min(q.n, only.reduce((t, x) => t + Math.max(0, av[x]), 0)) : 0;
  const out = { any: () => [{ goods: pick(n, av, only) }], payAny: () => [{ goods: pick(q.n, p.res) }], swap: () => { const give = pick(q.n, p.res), room = Object.fromEntries(GOODS.map(x => [x, Math.max(0, av[x]) + (give[x] || 0)])); return [{ give, goods: pick(q.n, room) }]; },
    com: () => S.comRow.map((_, index) => ({ index })), play: () => (q.only ? [q.only] : p.hand).map(card => ({ card })), finish: () => (q.only ? [q.only] : canComplete(S, pi)).map(card => ({ card })),
    build: () => S.siteRow.flatMap((id, index) => buildCost(S, id, q.off) <= p.res.gold ? freePlots(S).map(plot => ({ index, plot })) : []),
    choose: () => q.options.map((_, option) => ({ option })), discard: () => p.hand.map(card => ({ card })), dropCom: () => q.targets.map(card => ({ card })),
    seed: () => GOODS.filter(x => p.res[x] > 0).flatMap(good => q.targets.filter(i => !q.used.includes(i)).map(spot => ({ good, spot }))),
    buildTop: () => q.targets.map(plot => ({ plot })), place: () => allSpots(S).filter(i => !whyNot(S, pi, i)).map(spot => ({ spot })),
    draft: () => q.cards.map(card => ({ card })), passSummons: () => q.options.map((_, option) => ({ option })), stealMix: () => q.options.map((_, option) => ({ option })), mug: () => q.options.map(([target, good]) => good ? { target, good } : { target }), maybe: () => [{ option: 0 }], refund: () => q.from.map(good => ({ good })), stealOne: () => q.options.map(([target, good]) => ({ target, good })), offer: () => [{ option: 0 }], rowSite: () => q.targets.map(index => ({ index })), convert: () => q.from.map(good => ({ good })),
    ...Object.fromEntries(['steal', 'stealScheme', 'summon', 'prank', 'duel', 'giveMark', 'gift', 'spy', 'giveFor'].map(x => [x, () => q.targets.map(target => ({ target }))])),
    ...Object.fromEntries(['retrieve', 'reassign', 'block', 'copy', 'stash', 'claim', 'plant', 'harbourBack', 'raze', 'seize', 'shove', 'shoveTo'].map(x => [x, () => q.targets.map(spot => ({ spot }))])),
  }[q.type]();
  if (q.optional) out.push({ skip: true });
  return out;
}

// Plays out the current turn for somebody who ran out of time, avoiding commitments where it can.
export function timeout(S, rand = Math.random) {
  const no = S.turnNo, pi = actor(S); let T = structuredClone(S); log(T, pi, 'ran out of time');
  for (let i = 0; i < 100 && T.turnNo === no && actor(T) !== null; i++) {
    const all = moves(T, rand), calm = all.filter(m => m.skip || (!T.pending && m.spot && !spotInfo(T, m.spot).ops.some(o => ['play', 'build', 'mark', 'pay', 'payAny'].includes(o[0]))));
    const from = calm.length ? calm : all; T = act(T, actor(T), from[Math.floor(rand() * from.length)]);
  }
  return T;
}

// What player pi is allowed to see. pi = null for a spectator.
export function view(S, pi) {
  const { seed, comDeck, siteDeck, schemeDeck, schemeDiscard, queue, ...open } = S, over = S.step === 'over';
  return { ...open, me: pi, decks: { com: comDeck.length, site: siteDeck.length, scheme: schemeDeck.length },
    pending: S.pending && (S.pending.p === pi ? S.pending : { p: S.pending.p, type: S.pending.type }),
    players: S.players.map((p, i) => i === pi || over ? { ...p, handCount: p.hand.length } : { ...p, hand: null, handCount: p.hand.length, patron: p.revealed || S.players[pi]?.peek?.includes(i) ? p.patron : null }) };
}
