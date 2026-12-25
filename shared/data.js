// All game content. Card text is generated from the effect lists by describe(),
// so what a card says and what the engine does cannot drift apart.
export const GOODS = ['dockhand', 'smuggler', 'navigator', 'scholar']; // the four adventurer types
export const COMMON = ['dockhand', 'smuggler'], SCARCE = ['navigator', 'scholar'];
export const TRADES = { works: 'Works', salvage: 'Salvage', trade: 'Trade', lore: 'Lore', shadow: 'Shadow' };
export const HOUSES = ['Heron', 'Otter', 'Pike', 'Cormorant', 'Eel', 'Crab', 'Swan', 'Newt']; // one per piece a player can pick
export const TIMERS = [0, 30, 60, 90, 120, 180]; // seconds per turn, 0 is off
export const ROWS = { com: 4, site: 3 }; // commissions and sites on display
export const HARBOUR = ['q1', 'q2', 'q3']; // berths fill in this order
// Markers: a limited supply on a track. Once it is empty, each marker you should take costs EMPTY_TRACK renown at once.
export const TRACK = 25, EMPTY_TRACK = 10;
export const MODULES = {
  vaults: { name: 'The Drowned Vaults', text: 'A separate board, larger commissions and three patrons. Its sites leave adventurers or gold on locations for whoever goes there next, and draw and play more schemes.' },
  market: { name: 'The Brackwater Market', text: 'A separate board of rich deals that hand you markers. The supply of markers is limited, and every marker taken from it makes each marker cost more at the end.' },
};
// The sixth seat and the long game come with the expansion, so they need at least one module.
export const expansion = o => !!(o.vaults || o.market);

// ---------- Locations: each holds one crew. Boards: city, vaults, market ----------
const g = o => ['gain', o];
export const SPOTS = {
  purse:    { name: "Purser's Desk", group: 'Commission Hall', x: 560, y: 240, ops: [['com', 1], g({ gold: 2 })] },
  stair:    { name: 'Back Stair', group: 'Commission Hall', x: 780, y: 240, ops: [['com', 1], ['draw', 1]] },
  notice:   { name: 'Notice Board', group: 'Commission Hall', x: 1000, y: 240, ops: [['refresh'], ['com', 1]] },
  bell:     { name: 'Bell Tower', x: 1250, y: 240, ops: [['first'], ['draw', 1]] },
  dock:     { name: "Dockers' Gate", x: 560, y: 400, ops: [g({ dockhand: 2 })] },
  eel:      { name: 'Eel Stairs', x: 780, y: 400, ops: [g({ smuggler: 2 })] },
  pilot:    { name: 'Pilot House', x: 1000, y: 400, ops: [g({ navigator: 1 })] },
  lamp:     { name: 'Lamp Academy', x: 1220, y: 400, ops: [g({ scholar: 1 })] },
  counting: { name: 'Counting House', x: 670, y: 560, ops: [g({ gold: 4 })] },
  survey:   { name: "Surveyors' Office", x: 1110, y: 560, ops: [['build', 0]] },
  q1:       { name: 'North Berth', group: 'Whisper Harbour', x: 560, y: 720, ops: [['play']], harbour: true },
  q2:       { name: 'Middle Berth', group: 'Whisper Harbour', x: 780, y: 720, ops: [['play']], harbour: true },
  q3:       { name: 'South Berth', group: 'Whisper Harbour', x: 1000, y: 720, ops: [['play']], harbour: true },
  bellDive: { name: 'Diving Bell', x: 1765, y: 330, ops: [['com', 1], ['play']], module: 'vaults' },
  wreck:    { name: 'Wreck of the Meridian', x: 1765, y: 500, ops: [['choose', [[['any', 1]], [g({ dockhand: 1, smuggler: 1 })]]]], module: 'vaults' },
  salvors:  { name: "Salvors' Raft", x: 1765, y: 670, ops: [['draw', 2]], module: 'vaults' },
  lender:   { name: "Lender's Barge", x: 35, y: 330, ops: [['draw', 1], ['com', 1], g({ gold: 5 }), ['mark', 1]], module: 'market' },
  crates:   { name: 'Unmarked Crates', x: 35, y: 500, ops: [g({ dockhand: 2, smuggler: 2 }), ['mark', 1]], module: 'market' },
  quay:     { name: 'Gull Rock', x: 35, y: 670, ops: [['any', 2], ['mark', 1]], module: 'market' },
};
// Building spaces in two columns at the sides of the city board. The ids stay as they were so games in progress keep their sites.
export const PLOTS = {
  t1: { x: 325, y: 14 }, t2: { x: 325, y: 190 }, w1: { x: 325, y: 366 }, w2: { x: 325, y: 542 }, s1: { x: 325, y: 718 }, s2: { x: 325, y: 894 },
  t3: { x: 1475, y: 14 }, t4: { x: 1475, y: 190 }, e1: { x: 1475, y: 366 }, e2: { x: 1475, y: 542 }, s3: { x: 1475, y: 718 }, s4: { x: 1475, y: 894 },
};
// Once every space on the board is built on, further sites go beyond the walls, below the city board.
for (let i = 0; i < 24; i++) PLOTS['o' + (i + 1)] = { x: 300 + (i % 6) * 230, y: 1120 + Math.floor(i / 6) * 130, extra: true };
export const MAX_SITES = 9; // nobody may own more sites than this
export const BOARDS = { city: { x: 300, y: 0, w: 1400, h: 1090 }, market: { x: 10, y: 230, w: 250, h: 570 }, vaults: { x: 1740, y: 230, w: 250, h: 570 } };

// ---------- Commissions ----------
const WORTH = { dockhand: 1, smuggler: 1, navigator: 2, scholar: 2, gold: 0.5, renown: 0.5 };
const worth = o => Object.entries(o).reduce((n, [k, v]) => n + WORTH[k] * v, 0);
const opsWorth = ops => ops.reduce((n, [k, a, b]) => n + (k === 'gain' ? worth(a) : k === 'any' ? a * 1.5 : k === 'mark' ? -2.5 * a : k === 'clear' || k === 'box' ? 1.5 * a : k === 'stash' || k === 'pile' || k === 'plant' || k === 'handOver' ? 0 : k === 'build' ? 3 : k === 'crew' ? 3 : k === 'mate' ? 6 : k === 'steal' ? (a === 'goods' ? b : worth({ [a]: b })) : a || 1), 0);
export const COMMISSIONS = {};
const c = (trade, name, cost, reward = [], perk = null, mod = null) => {
  const v = worth(cost);
  const renown = Math.max(2, Math.round(v * 2 + (v > 8 ? 4 : 0) - opsWorth(reward) * 1.5 - (perk ? 5 : 0)));
  COMMISSIONS[(mod ? mod[0] : 'b') + Object.keys(COMMISSIONS).length] = { name, trade, cost, reward, perk, renown, mod };
};
// Base commissions, from the card list. Renown is printed on the card, not computed. The id is "b" + the card number.
const bc = (no, trade, cost, renown, reward = [], perk = null) => { COMMISSIONS['b' + no] = { no, name: `Commission ${no}`, trade, cost, reward, perk, renown, mod: null }; };
bc(10, 'trade', { navigator: 1, smuggler: 3, scholar: 1, gold: 8 }, 25);
bc(37, 'works', { navigator: 1, dockhand: 3, smuggler: 1 }, 8, [g({ gold: 4 })]);
bc(38, 'works', { dockhand: 9, smuggler: 2 }, 25);
bc(58, 'works', { dockhand: 4, gold: 4 }, 6, [], { on: 'dockhand', give: { dockhand: 1 } });
bc(49, 'trade', { smuggler: 4, scholar: 1, gold: 4 }, 10, [], { on: 'gold', give: { smuggler: 1 } });
bc(28, 'salvage', { dockhand: 1, smuggler: 3, gold: 4 }, 10, [['draw', 1]]);
bc(39, 'works', { navigator: 1, dockhand: 4, smuggler: 2, scholar: 1 }, 20, [g({ gold: 2 })]);
bc(20, 'shadow', { navigator: 5, gold: 2 }, 25);
bc(40, 'works', { navigator: 1, dockhand: 3, smuggler: 1, gold: 2 }, 11, [g({ dockhand: 2 })]);
bc(41, 'works', { dockhand: 4, smuggler: 1, scholar: 1 }, 11, [g({ gold: 4 })]);
bc(42, 'works', { dockhand: 4, smuggler: 1, scholar: 1, gold: 2 }, 9, [g({ navigator: 2 })]);
bc(19, 'shadow', { navigator: 2, dockhand: 1 }, 8, [['com', 1]]);
bc(52, 'shadow', { navigator: 2, dockhand: 1, smuggler: 1, scholar: 1 }, 0, [], { round: { any: 1 } });
bc(21, 'shadow', { navigator: 2, dockhand: 1, smuggler: 1 }, 10, [['com', 1]]);
bc(9, 'lore', { navigator: 1, scholar: 2 }, 8, [g({ dockhand: 1, gold: 2 })]);
bc(22, 'shadow', { navigator: 2, dockhand: 2, smuggler: 1 }, 11, [g({ gold: 4 })]);
bc(29, 'salvage', { dockhand: 2, smuggler: 3, gold: 2 }, 8, [['per', 'sites', { renown: 2 }]]);
bc(50, 'trade', { navigator: 1, dockhand: 2, gold: 4 }, 8, [], { done: 'trade', give: { renown: 2 } });
bc(30, 'salvage', { dockhand: 1, smuggler: 8, scholar: 1 }, 25);
bc(46, 'lore', { dockhand: 1, scholar: 2, gold: 2 }, 6, [], { on: 'scholar', give: { draw: 1 } });
bc(31, 'salvage', { navigator: 1, smuggler: 4 }, 4, [g({ navigator: 2 })]);
bc(1, 'lore', { navigator: 1, dockhand: 1, smuggler: 2, scholar: 2, gold: 2 }, 20, [['draw', 1]]);
bc(55, 'salvage', { navigator: 1, smuggler: 3, gold: 4 }, 6, [], { on: 'smuggler', give: { gold: 2 } });
bc(23, 'shadow', { navigator: 2, scholar: 1 }, 10, [['com', 1]]);
bc(24, 'shadow', { navigator: 2, scholar: 1, gold: 4 }, 6, [g({ dockhand: 6 })]);
bc(2, 'lore', { dockhand: 2, scholar: 2, gold: 4 }, 9, [g({ navigator: 2 })]);
bc(11, 'trade', { navigator: 1, dockhand: 2, smuggler: 2, scholar: 1, gold: 4 }, 18, [['draw', 2]]);
bc(51, 'trade', { dockhand: 2, smuggler: 2, gold: 4 }, 6, [], { on: 'build', give: { renown: 4 } });
bc(3, 'lore', { scholar: 5, gold: 2 }, 25);
bc(56, 'salvage', { smuggler: 4, gold: 4 }, 8, [], { done: 'salvage', give: { renown: 2 } });
bc(4, 'lore', { navigator: 1, dockhand: 1, scholar: 2 }, 13, [['draw', 1]]);
bc(12, 'trade', { navigator: 1, smuggler: 3, gold: 2 }, 7, [['draw', 1], ['comTop']]);
bc(13, 'trade', { navigator: 1, dockhand: 1, smuggler: 1, gold: 2 }, 4, [['build', 'free']]);
bc(25, 'shadow', { navigator: 2, dockhand: 2, gold: 4 }, 12, [g({ navigator: 1, dockhand: 1 })]);
bc(14, 'trade', { navigator: 2, smuggler: 2, gold: 4 }, 10, [['buildTop']]);
bc(57, 'salvage', { dockhand: 1, smuggler: 4, scholar: 1 }, 0, [], { on: 'scheme', give: { renown: 2 } });
bc(32, 'salvage', { smuggler: 4, scholar: 2, gold: 2 }, 14, [g({ dockhand: 2 }), ['play']]);
bc(33, 'salvage', { smuggler: 3, gold: 6 }, 8, [['draw', 2]]);
bc(53, 'shadow', { navigator: 2, gold: 4 }, 5, [], { on: 'navigator', convert: [['dockhand', 'smuggler', 'scholar'], 'navigator'] });
bc(54, 'shadow', { navigator: 2, dockhand: 1, gold: 2 }, 8, [], { done: 'shadow', give: { renown: 2 } });
bc(59, 'works', { navigator: 1, dockhand: 4 }, 8, [], { done: 'works', give: { renown: 2 } });
bc(34, 'salvage', { navigator: 1, dockhand: 2, smuggler: 4, scholar: 1 }, 20, [g({ gold: 2 })]);
bc(43, 'works', { dockhand: 4, smuggler: 2 }, 8, [g({ gold: 4 })]);
bc(47, 'lore', { smuggler: 3, scholar: 2 }, 6, [], { join: true });
bc(5, 'lore', { dockhand: 1, smuggler: 1, scholar: 2, gold: 4 }, 6, [g({ scholar: 3 })]);
bc(60, 'works', { navigator: 1, dockhand: 5, smuggler: 1, scholar: 1 }, 0, [['mate']]);
bc(26, 'shadow', { navigator: 2, dockhand: 4, gold: 4 }, 10, [g({ navigator: 3 })]);
bc(44, 'works', { navigator: 1, dockhand: 4, scholar: 1 }, 15, [g({ gold: 2 })]);
bc(6, 'lore', { scholar: 2, gold: 4 }, 4, [g({ scholar: 1 }), ['retrieve']]);
bc(7, 'lore', { dockhand: 2, smuggler: 1, scholar: 2 }, 11, [g({ gold: 4 })]);
bc(15, 'trade', { dockhand: 1, smuggler: 1, scholar: 1, gold: 4 }, 4, [g({ scholar: 2 })]);
bc(27, 'shadow', { navigator: 2, smuggler: 3, gold: 4 }, 20);
bc(16, 'trade', { navigator: 1, dockhand: 1, smuggler: 1, gold: 4 }, 15, [['gift', { gold: 4 }]]);
bc(17, 'trade', { dockhand: 3, smuggler: 2, gold: 2 }, 6, [g({ gold: 6 })]);
bc(35, 'salvage', { dockhand: 1, smuggler: 4, scholar: 1 }, 10, [g({ gold: 6 })]);
bc(8, 'lore', { dockhand: 1, smuggler: 2, scholar: 2 }, 7, [g({ gold: 4 }), ['draw', 2]]);
bc(48, 'lore', { navigator: 1, scholar: 2 }, 8, [], { done: 'lore', give: { renown: 2 } });
bc(36, 'salvage', { dockhand: 1, smuggler: 2, scholar: 1, gold: 6 }, 10, [g({ smuggler: 4 })]);
bc(18, 'trade', { navigator: 1, dockhand: 1, smuggler: 1, gold: 4 }, 9, [g({ smuggler: 4 })]);
bc(45, 'works', { dockhand: 3, scholar: 1 }, 4, [g({ dockhand: 1, scholar: 1 })]);
// Module commissions, from the card list. Ids: "m" or "v" + the card number. `spent` pays extra for each adventurer of a kind spent on the card.
const mc = (mod, no, trade, cost, renown, reward = [], perk = null, spent = null) => { COMMISSIONS[mod[0] + no] = { no, name: `${mod === 'market' ? 'Brackwater' : 'Vaults'} commission ${no}`, trade, cost, reward, perk, renown, mod, ...(spent ? { spent } : {}) }; };
const bw = (...a) => mc('market', ...a), dv = (...a) => mc('vaults', ...a);
const spotPerk = (spot, give) => ({ spot, maybe: [g(give), ['mark', 1]] });
bw(17, 'works', { dockhand: 4, smuggler: 1 }, 16, [['mark', 2], ['othersPay', 1]]);
bw(9, 'shadow', { navigator: 2, dockhand: 2, scholar: 1 }, 5, [['any', 1], ['clear', 2]]);
bw(13, 'salvage', { dockhand: 2, smuggler: 3, gold: 2 }, 20, [['mark', 2]]);
bw(23, 'trade', { navigator: 1, dockhand: 2, smuggler: 2, gold: 4 }, 9, [], { on: 'build', ops: [['plant']] });
bw(5, 'trade', { navigator: 2, scholar: 1, gold: 10 }, 13, [['clear', 3]]);
bw(10, 'shadow', { any: 7 }, 19, [g({ navigator: 3 }), ['mark', 4]]);
bw(1, 'lore', { smuggler: 2, scholar: 2, gold: 3 }, 18, [g({ dockhand: 2, scholar: 1 }), ['draw', 1], ['mark', 3]]);
bw(27, 'salvage', { dockhand: 1, smuggler: 2, gold: 2 }, 8, [], spotPerk('eel', { smuggler: 2 }));
bw(24, 'trade', { smuggler: 2, gold: 4 }, 8, [], spotPerk('counting', { gold: 4 }));
bw(29, 'works', { dockhand: 3, gold: 2 }, 8, [], spotPerk('dock', { dockhand: 2 }));
bw(6, 'trade', { navigator: 1, smuggler: 1, scholar: 2, gold: 4 }, 20, [g({ gold: 12 }), ['mark', 3]]);
bw(7, 'trade', { navigator: 1, dockhand: 1, smuggler: 2, gold: 5 }, 16);
bw(25, 'shadow', { navigator: 1, smuggler: 1, gold: 2 }, 8, [], spotPerk('pilot', { navigator: 1 }));
bw(18, 'works', { navigator: 1, dockhand: 4, smuggler: 2, gold: 4 }, 8, [['box', 3]]);
bw(11, 'shadow', { navigator: 4, dockhand: 1, smuggler: 1, gold: 2 }, 13, [['clear', 3]]);
bw(2, 'lore', { navigator: 1, dockhand: 2, smuggler: 2, scholar: 2, gold: 2 }, 13, [['any', 2], ['draw', 2]]);
bw(19, 'works', { navigator: 1, dockhand: 3, smuggler: 2, gold: 2 }, 9, [g({ smuggler: 4 })]);
bw(8, 'trade', { navigator: 1, smuggler: 3, gold: 4 }, 4, [['clear', 2]]);
bw(26, 'shadow', { navigator: 3, dockhand: 2, scholar: 1 }, 10, [], { on: 'clear', once: 'turn', maybe: [['clear', 1]] });
bw(21, 'lore', { dockhand: 1, scholar: 1, gold: 2 }, 8, [], spotPerk('lamp', { scholar: 1 }));
bw(3, 'lore', { navigator: 1, dockhand: 1, scholar: 2, gold: 2 }, 9, [['clear', 2]]);
bw(14, 'salvage', { dockhand: 2, smuggler: 4, scholar: 1 }, 9, [['any', 1], ['clear', 1]]);
bw(12, 'shadow', { navigator: 2, scholar: 1, gold: 5 }, 18);
bw(15, 'salvage', { smuggler: 6, scholar: 2, gold: 5 }, 9, [g({ dockhand: 4 }), ['clear', 3]]);
bw(4, 'lore', { navigator: 1, dockhand: 2, smuggler: 2, scholar: 2 }, 10, [['clear', 3]]);
bw(28, 'salvage', { navigator: 1, dockhand: 3, scholar: 2 }, 16, [['mark', 1]], { on: 'mark', once: 'turn', ownTurn: true, give: { draw: 1 } });
bw(16, 'salvage', { navigator: 1, dockhand: 2, smuggler: 3, gold: 5 }, 18, [['mark', 3], ['build', 'free'], ['build', 'free']]);
bw(30, 'works', { dockhand: 2, scholar: 1, gold: 5 }, 10, [], { bell: { dockhand: 1 } });
bw(20, 'works', { navigator: 1, dockhand: 5, smuggler: 2, gold: 5 }, 18, [['clear', 2]]);
bw(22, 'lore', { smuggler: 2, scholar: 3 }, 17, [], { harbour: 2 });
dv(27, 'salvage', { dockhand: 2, smuggler: 5, scholar: 1, gold: 5 }, 10, [], { took: 'salvage', give: { smuggler: 2 } });
dv(17, 'works', { navigator: 2, dockhand: 7, scholar: 2, gold: 2 }, 40);
dv(13, 'salvage', { navigator: 1, smuggler: 7, scholar: 2, gold: 6 }, 40);
dv(1, 'lore', { dockhand: 1, smuggler: 4, scholar: 2, gold: 5 }, 10, [['drawPlay', 4]]);
dv(14, 'salvage', { dockhand: 3, smuggler: 6, scholar: 1, gold: 10 }, 12, [['any', 8]]);
dv(18, 'works', { navigator: 3, dockhand: 6, smuggler: 1, scholar: 1 }, 15, [['any', 2], ['retrieve', 3]]);
dv(19, 'works', { navigator: 1, dockhand: 2, gold: 2 }, 10, [g({ dockhand: 2 }), ['maybe', [g({ renown: 10 })], { dockhand: 4 }]]);
dv(25, 'shadow', { navigator: 3, dockhand: 3, gold: 3 }, 10, [], { rowFinish: true });
dv(9, 'shadow', { navigator: 3, smuggler: 4, gold: 5 }, 11, [g({ navigator: 1, dockhand: 1, smuggler: 1, scholar: 1 }), ['comAll']]);
dv(21, 'lore', { navigator: 1, dockhand: 1, smuggler: 3, scholar: 3 }, 12, [], { took: 'lore', give: { scholar: 1 } });
dv(2, 'lore', { dockhand: 2, smuggler: 3, scholar: 4, gold: 6 }, 40);
dv(28, 'salvage', { dockhand: 1, smuggler: 4, scholar: 1, gold: 5 }, 9, [], { ownToll: true });
dv(23, 'trade', { dockhand: 2, smuggler: 2, scholar: 1, gold: 10 }, 13, [], { rowPlace: true });
dv(10, 'shadow', { navigator: 5, dockhand: 2, smuggler: 2, scholar: 1 }, 40);
dv(5, 'trade', { navigator: 2, dockhand: 3, smuggler: 4, gold: 10 }, 40);
dv(29, 'works', { dockhand: 5, smuggler: 3, scholar: 1, gold: 3 }, 10, [], { took: 'works', give: { dockhand: 2 } });
dv(6, 'trade', { navigator: 1, scholar: 1 }, 8, [['maybe', [g({ dockhand: 3, smuggler: 3 })], { gold: 10 }]]);
dv(11, 'shadow', { dockhand: 6, scholar: 2 }, 10, [g({ navigator: 3 })]);
dv(3, 'lore', { navigator: 3, gold: 5 }, 6, [g({ scholar: 3 })]);
dv(12, 'shadow', { dockhand: 1, scholar: 1, any: 4 }, 15, [], null, { navigator: { renown: 2 } });
dv(26, 'shadow', { navigator: 4, dockhand: 2, gold: 5 }, 13, [], { took: 'shadow', give: { navigator: 1 } });
dv(30, 'works', { navigator: 1, dockhand: 4, scholar: 2 }, 6, [], { refund: true });
dv(24, 'trade', { navigator: 1, dockhand: 4, smuggler: 3, gold: 6 }, 12, [], { took: 'trade', give: { gold: 4 } });
dv(7, 'trade', { smuggler: 4, scholar: 2 }, 7, [g({ gold: 10 })]);
dv(22, 'lore', { smuggler: 2, scholar: 5, gold: 5 }, 11, [], { playDraw: true });
dv(4, 'lore', { navigator: 1, dockhand: 1, any: 4 }, 15, [], null, { scholar: { draw: 1 } });
dv(15, 'salvage', { dockhand: 6, gold: 5 }, 6, [g({ smuggler: 6 })]);
dv(8, 'trade', { dockhand: 2, smuggler: 4, scholar: 2, gold: 10 }, 13, [['buildRow']]);
dv(16, 'salvage', { navigator: 1, dockhand: 1, smuggler: 1, scholar: 1 }, 12, [['maybe', [g({ renown: 10 })], { smuggler: 4 }]]);
dv(20, 'works', { navigator: 3, smuggler: 3 }, 8, [g({ dockhand: 6 })]);

// Summons: obligatory commissions handed out by schemes. They block every other commission until done.
const summons = (no, cost, renown) => { COMMISSIONS['s' + no] = { no, name: `Summons ${no}`, trade: null, cost, reward: [], perk: null, renown, mod: null, summons: true }; };
summons(45, { dockhand: 2, scholar: 1 }, 2);
summons(46, { dockhand: 1, smuggler: 1, scholar: 1 }, 2);
summons(47, { navigator: 1, dockhand: 1, scholar: 1 }, 4);
summons(48, { navigator: 2, dockhand: 1 }, 4);
summons(49, { navigator: 1, smuggler: 2 }, 2);
summons(50, { navigator: 1, dockhand: 1, smuggler: 1 }, 2);
// Module summons. A summons reward is paid on completion too.
const msum = (mod, no, cost, renown, reward = [], extra = {}) => { COMMISSIONS[mod[0] + 's' + no] = { no, name: `${mod === 'market' ? 'Brackwater' : 'Vaults'} summons ${no}`, trade: null, cost, reward, perk: null, renown, mod, summons: true, ...extra }; };
msum('market', 23, { dockhand: 1, scholar: 1, gold: 2 }, 2);
msum('market', 24, { navigator: 1, dockhand: 1, smuggler: 1, scholar: 1 }, 2, [['clear', 1]], { needMark: true });
msum('market', 25, { navigator: 1, smuggler: 1, gold: 2 }, 2);
msum('vaults', 23, { smuggler: 2, scholar: 1 }, 0, [['draw', 1]]);
msum('vaults', 24, { navigator: 1, dockhand: 2 }, 0, [['draw', 1]]);
msum('vaults', 25, { navigator: 1, scholar: 1 }, 0, [['draw', 1]]);

// ---------- Sites players can build. Flexible adventurers come mostly from here and from schemes ----------
export const SITES = {};
const s = (name, cost, ops, toll, mod = null) => { SITES[(mod ? mod[0] : 'b') + Object.keys(SITES).length] = { name, cost, ops, toll, mod }; };
// Base sites. `pile` is put on the site when it is built and again at the start of every round; its visitor takes it all.
const pileSite = (name, cost, pile, ops, toll) => { s(name, cost, [['pile'], ...ops], toll); SITES[Object.keys(SITES).at(-1)].pile = pile; };
pileSite('Sawpit', 4, { dockhand: 2 }, [], { dockhand: 1 });
pileSite('Pawnbroker', 4, { gold: 4 }, [], { gold: 2 });
pileSite('Puppet Theatre', 4, { smuggler: 2 }, [], { smuggler: 1 });
pileSite('Lantern Spire', 4, { navigator: 1 }, [], { renown: 2 });
pileSite('Reading Room', 4, { scholar: 1 }, [], [['draw', 1]]);
pileSite('Assembly Rooms', 4, { renown: 3 }, [['com', 1]], { renown: 2 });
s('Scriveners Row', 3, [g({ scholar: 1 }), ['draw', 1]], [['draw', 1]]);
s('Kiln Yard', 8, [g({ dockhand: 2, scholar: 1 })], [['any', 1, ['dockhand', 'scholar']]]);
s('Bonded Warehouse', 3, [g({ smuggler: 2, gold: 2 })], { smuggler: 1 });
s('Public Gardens', 4, [['com', 1, 4]], { renown: 2 });
s('Oyster House', 3, [g({ dockhand: 1 }), ['any', 1]], { dockhand: 1 });
s('Bellfounder', 8, [g({ navigator: 1, dockhand: 2 })], [['any', 1, ['navigator', 'dockhand']]]);
s('Quiet Chapel', 3, [g({ navigator: 1 }), ['com', 1]], { gold: 2 });
s('Observatory', 4, [['pay', { gold: 2 }], ['any', 2, ['navigator', 'scholar']]], { gold: 2 });
s('Printworks', 8, [g({ smuggler: 2, scholar: 1 })], [['any', 1, ['smuggler', 'scholar']]]);
s('Pilots Lodge', 3, [['any', 1], g({ gold: 2 })], { renown: 2 });
s('Rope Walk', 4, [g({ dockhand: 1, smuggler: 1, gold: 2 })], [['any', 1, ['dockhand', 'smuggler']]]);
s('Barter Steps', 4, [['pay', { gold: 2 }], ['any', 4, ['dockhand', 'smuggler']]], { gold: 2 });
s("Builders' Guildhall", 4, [['per', 'built', { gold: 1 }]], { gold: 2 });
s('Clearing House', 4, [['payAny', 2], ['any', 3]], { gold: 2 });
s('Lens Grinder', 8, [g({ navigator: 1, smuggler: 2 })], [['any', 1, ['navigator', 'smuggler']]]);
s('Tide Mill', 4, [['any', 2]], [['any', 1]]);
s("Copyists' Loft", 8, [['copy']], { renown: 2 });
s('Pilotage Office', 4, [['pilot']], { renown: 2 });
// Vaults sites. A toll can also be a list of effects for the owner.
s('Vaults site 1', 5, [g({ gold: 5 }), ['play']], { gold: 2 }, 'vaults');
s('Vaults site 2', 7, [g({ dockhand: 4 }), ['stash', { dockhand: 1 }, 2]], { dockhand: 2 }, 'vaults');
s('Vaults site 3', 5, [['draw', 3]], [['draw', 1]], 'vaults');
s('Vaults site 4', 4, [g({ dockhand: 1, smuggler: 1 }), ['play']], [['choose', [[g({ dockhand: 1 })], [g({ smuggler: 1 })]]]], 'vaults');
s('Vaults site 5', 6, [['seed', 3, 10]], { renown: 2 }, 'vaults');
s('Vaults site 6', 7, [g({ gold: 8 }), ['stash', { gold: 2 }, 2]], { gold: 4 }, 'vaults');
s('Vaults site 10', 7, [g({ scholar: 2 }), ['stash', { scholar: 1 }]], { scholar: 1 }, 'vaults');
s('Vaults site 7', 7, [g({ navigator: 2 }), ['stash', { navigator: 1 }]], { navigator: 1 }, 'vaults');
s('Vaults site 8', 7, [g({ smuggler: 4 }), ['stash', { smuggler: 1 }, 2]], { smuggler: 2 }, 'vaults');
s('Vaults site 12', 3, [g({ gold: 4 }), ['draw', 2], ['discard', 2]], [['draw', 1]], 'vaults');
s('Vaults site 9', 3, [['any', 1], ['play']], { renown: 2 }, 'vaults');
s('Vaults site 11', 6, [['dropCom'], g({ dockhand: 1, smuggler: 1 }), ['any', 1]], [['any', 1]], 'vaults');
s('Brackwater site 1', 7, [g({ smuggler: 3, gold: 5 }), ['mark', 1]], { gold: 3 }, 'market');
s('Brackwater site 7', 6, [g({ gold: 5 }), ['any', 1], ['mark', 1], ['com', 1]], { renown: 3 }, 'market');
s('Brackwater site 2', 6, [['plant']], { renown: 2 }, 'market');
s('Brackwater site 8', 4, [['handOver'], g({ scholar: 3 }), ['mark', 1]], [], 'market');
s('Brackwater site 9', 8, [g({ dockhand: 1, smuggler: 1, navigator: 1, scholar: 1 }), ['mark', 1]], [['any', 1]], 'market');
s('Brackwater site 10', 5, [['clearCost', 1], ['draw', 1]], [['draw', 1]], 'market');
s('Brackwater site 4', 9, [['box', 2]], { renown: 3 }, 'market');
s('Brackwater site 5', 8, [['clearCost', 1], g({ navigator: 1 })], { navigator: 1 }, 'market');
s('Brackwater site 6', 6, [g({ dockhand: 3, navigator: 1 }), ['mark', 1]], { gold: 3 }, 'market');
s('Brackwater site 12', 4, [['clearCost', 1], g({ gold: 1 })], { gold: 2 }, 'market');
s('Brackwater site 11', 8, [g({ dockhand: 3, smuggler: 3 }), ['mark', 1]], { dockhand: 1, smuggler: 1 }, 'market');
// Gains a marker from the track when built and at the start of every round.
s('Brackwater site 3', 3, [['collect']], { renown: 2 }, 'market');

// ---------- Schemes (one copy of each). Every one changes the game state ----------
export const SCHEMES = {};
// Luck and chaos: serious mode leaves these out. The card list has none at the moment; serious mode still turns pranks off.
export const SILLY = [];
const k = (name, ops, mod = null) => { const id = (mod ? mod[0] : 'b') + Object.keys(SCHEMES).length; if (SCHEMES[id]) throw new Error('Duplicate scheme id ' + id); SCHEMES[id] = { name, ops, mod }; };
// Base schemes, from the card list. One id per copy: "b" + the card number. Cards printed as a range ("Scheme 1-2") are copies of one scheme.
const bk = (name, nos, ops) => { for (const no of nos) SCHEMES['b' + no] = { no, name, ops, mod: null }; };
const rng = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
bk('Scheme 13', [13], [['harbourBack', 2]]);
bk('Scheme 1-2', rng(1, 2), [['tax', 'dockhand', { dockhand: 1 }]]);
bk('Scheme 3-4', rng(3, 4), [['tax', 'scholar', { draw: 1 }]]);
bk('Scheme 5-6', rng(5, 6), [['tax', 'smuggler', { gold: 2 }]]);
bk('Scheme 14-16', rng(14, 16), [['draft']]);
bk('Scheme 7-8', rng(7, 8), [['copy', { gold: 2 }]]);
bk('Scheme 17-18', rng(17, 18), [['any', 2], ['othersAny', 1]]);
bk('Scheme 19-20', rng(19, 20), [['choose', [[g({ gold: 4 })], [g({ dockhand: 2 })], [g({ smuggler: 2 })], [g({ scholar: 1 })], [g({ navigator: 1 })]]]]);
bk('Scheme 21', [21], [['dropFor', 6, 3]]);
bk('Scheme 22-23', rng(22, 23), [g({ dockhand: 2 }), ['gift', { dockhand: 1 }]]);
bk('Scheme 24-25', rng(24, 25), [g({ smuggler: 2 }), ['gift', { smuggler: 1 }]]);
bk('Scheme 9-10', rng(9, 10), [['stealOne']]);
bk('Scheme 26-27', rng(26, 27), [g({ navigator: 2 }), ['gift', { navigator: 1 }]]);
bk('Scheme 28-29', rng(28, 29), [g({ scholar: 2 }), ['gift', { scholar: 1 }]]);
bk('Scheme 11-12', rng(11, 12), [['tax', 'navigator', { renown: 2 }]]);
bk('Scheme 30', [30], [['raze']]);
bk('Scheme 31-32', rng(31, 32), [['retrieve']]);
bk('Scheme 33', [33], [g({ smuggler: 2 }), ['offer', { smuggler: 1 }, { renown: 3 }]]);
bk('Scheme 34', [34], [g({ dockhand: 2 }), ['offer', { dockhand: 1 }, { renown: 3 }]]);
bk('Scheme 35', [35], [g({ scholar: 1 }), ['offer', { scholar: 1 }, { renown: 5 }]]);
bk('Scheme 36-37', rng(36, 37), [['rowSite']]);
bk('Scheme 38-39', rng(38, 39), [['seekAny']]);
bk('Scheme 40-41', rng(40, 41), [g({ gold: 4 }), ['gift', { gold: 2 }]]);
bk('Scheme 42', [42], [g({ navigator: 1 }), ['offer', { navigator: 1 }, { renown: 5 }]]);
bk('Scheme 43-44', rng(43, 44), [g({ gold: 4 }), ['offer', { gold: 4 }, { renown: 4 }]]);
// Summons cards sit in the scheme deck; playing one serves that summons to a rival.
for (const no of rng(45, 50)) bk(`Summons ${no}`, [no], [['summon', 's' + no]]);
// Module schemes, from the card list. Ids: "m" or "v" + the card number. `harm` marks effects Vaults scheme 14 protects against.
const mk = (mod, name, nos, ops) => { for (const no of nos) SCHEMES[mod[0] + no] = { no, name, ops, mod }; };
const bs = (name, nos, ops) => mk('market', name, nos, ops), vs = (name, nos, ops) => mk('vaults', name, nos, ops);
const deal = (mine, theirs) => [g(mine), ['mark', 1], ['othersMaybe', [g(theirs), ['mark', 1]]]];
bs('Brackwater scheme 1', [1], [['spy', 2]]);
bs('Brackwater scheme 7', [7], deal({ gold: 8 }, { gold: 4 }));
bs('Brackwater scheme 8', [8], [['fee', { gold: 2 }, [['clear', 2], ['othersMaybe', [['clear', 1]], { gold: 4 }]]]]);
bs('Brackwater summons 23', [23], [['summon', 'ms23']]);
bs('Brackwater scheme 9-10', rng(9, 10), [['stash', { marker: 1 }, 2]]);
bs('Brackwater summons 24', [24], [['summon', 'ms24']]);
bs('Brackwater scheme 11', [11], deal({ smuggler: 4 }, { smuggler: 2 }));
bs('Brackwater scheme 12', [12], deal({ navigator: 2 }, { navigator: 1 }));
bs('Brackwater scheme 2', [2], [['copy', null, 'moreMarks']]);
bs('Brackwater scheme 3-4', rng(3, 4), [['markRich', 1]]);
bs('Brackwater scheme 5', [5], [['mark', 1], ['passSummons']]);
bs('Brackwater scheme 6', [6], [['mark', 2], ['seize']]);
bs('Brackwater scheme 13', [13], [['ifLeast', { renown: 6 }]]);
bs('Brackwater summons 25', [25], [['summon', 'ms25']]);
bs('Brackwater scheme 14', [14], deal({ dockhand: 4 }, { dockhand: 2 }));
bs('Brackwater scheme 15', [15], deal({ scholar: 1 }, { scholar: 1 }));
bs('Brackwater scheme 16-17', rng(16, 17), [['boxTrack', 2]]);
bs('Brackwater scheme 18-20', rng(18, 20), [['clear', 1]]);
bs('Brackwater scheme 21-22', rng(21, 22), [['payAny', 1], ['clear', 2], ['othersMaybe', [['clear', 1]], { any: 2 }]]);
vs('Vaults scheme 7', [7], [['giveFor', { navigator: 1 }, { renown: 8 }]]);
vs('Vaults scheme 8', [8], [g({ gold: 2 }), ['build', 0]]);
vs('Vaults scheme 1-2', rng(1, 2), [['stealMix', [{ dockhand: 2 }, { smuggler: 2 }, { dockhand: 1, smuggler: 1 }]]]);
vs('Vaults scheme 3', [3], [['raze', 'any']]);
vs('Vaults summons 23', [23], [['summon', 'vs23']]);
vs('Vaults scheme 9', [9], [['giveFor', { gold: 4 }, { renown: 8 }]]);
vs('Vaults scheme 10', [10], [['giveFor', { smuggler: 2 }, { renown: 8 }]]);
vs('Vaults scheme 4', [4], [['mug', 2, 'v4']]);
vs('Vaults scheme 11-12', rng(11, 12), [['draw', 3], ['othersDraw', 1]]);
vs('Vaults scheme 5', [5], [['shove'], ['place']]);
vs('Vaults scheme 13', [13], [['giveFor', { dockhand: 2 }, { renown: 8 }]]);
vs('Vaults scheme 14', [14], [['immune']]);
vs('Vaults scheme 15', [15], [g({ smuggler: 2 }), ['stash', { smuggler: 1 }, 2]]);
vs('Vaults scheme 6', [6], [g({ gold: 2 }), ['first']]);
vs('Vaults scheme 16', [16], [g({ navigator: 1 }), ['stash', { navigator: 1 }]]);
vs('Vaults scheme 17', [17], [g({ dockhand: 2 }), ['stash', { dockhand: 1 }, 2]]);
vs('Vaults scheme 18', [18], [g({ scholar: 1 }), ['stash', { scholar: 1 }]]);
vs('Vaults summons 24', [24], [['summon', 'vs24']]);
vs('Vaults scheme 19', [19], [g({ gold: 5 }), ['stash', { gold: 2 }, 2]]);
vs('Vaults scheme 20-21', rng(20, 21), [['drawPlay', 2]]);
vs('Vaults scheme 22', [22], [['giveFor', { scholar: 1 }, { renown: 8 }]]);
vs('Vaults summons 25', [25], [['summon', 'vs25']]);
// Effects that harm a rival who has not agreed to it. Vaults scheme 14 makes its player immune to these from rivals' schemes, and to summons.
export const HARMFUL = ['tax', 'stealOne', 'stealMix', 'mug', 'spy', 'summon', 'passSummons', 'seize', 'markRich', 'raze', 'shove'];
// Pranks: a lobby option. They change what somebody sees, never what is legal.
k('Dizzy Spell', [['prank', 'spin'], ['any', 1]]);
k('Honk', [['prank', 'goose'], ['any', 1]]);
k('Budget Cuts', [['prank', 'tiny'], g({ gold: 3 })]);
k('Unflattering Nickname', [['prank', 'name'], g({ gold: 3 })]);
k('The Colour Tax', [['prankAll', 'grey', 3], g({ gold: 2 })]);
k('Chart Printed Upside Down', [['prank', 'flip', 2], ['any', 1], g({ gold: 1 })]);
k('Everything Is Eels', [['prank', 'eels', 3], ['any', 1], g({ gold: 1 })]);
k('Sea Fog, Indoors', [['prank', 'fog', 3], ['any', 1], g({ gold: 1 })]);
k('Seasick on Dry Land', [['prankAll', 'wobble', 2], g({ gold: 2 })]);
k('Doctor Filled In the Forms', [['prank', 'scrawl', 3], ['any', 1], g({ gold: 1 })]);
export const isPrank = x => x.ops.some(o => o[0] === 'prank' || o[0] === 'prankAll');
export const PRANKS = {
  spin: 'pieces spin', goose: 'pieces are geese', tiny: 'pieces are tiny', name: 'gets an unflattering nickname', grey: 'sees no colour', flip: 'sees every location upside down',
  eels: 'sees every location named after eels', fog: 'has fog on the map', wobble: 'has a map that will not hold still', scrawl: 'reads everything in bad handwriting',
};
export const NICKNAMES = ['Soggy', 'Damp', 'Allegedly', 'Lesser', 'Barnacle', 'Moist'];
const prankText = (t, n) => PRANKS[t] + (n ? ` for their next ${n} turns` : ' until the end of the game');

// ---------- Patrons: secret end-of-game scoring ----------
export const PATRON_PER_COM = 4, PATRON_PER_SITE = 6;
const pt = (name, line, a, b) => ({ name, line, rules: b ? [[a, PATRON_PER_COM], [b, PATRON_PER_COM]] : [[a, PATRON_PER_SITE]] });
const mp = (name, line, ...rules) => ({ name, line, rules, mod: 'market' }), vp = (name, line, ...rules) => ({ name, line, rules, mod: 'vaults' });
export const PATRONS = {
  p1: pt('Patron 1', '', 'works', 'salvage'),
  p2: pt('Patron 2', '', 'works', 'trade'),
  p3: pt('Patron 3', '', 'works', 'shadow'),
  p4: pt('Patron 4', '', 'works', 'lore'),
  p5: pt('Patron 5', '', 'salvage', 'trade'),
  p6: pt('Patron 6', '', 'salvage', 'shadow'),
  p7: pt('Patron 7', '', 'salvage', 'lore'),
  p8: pt('Patron 8', '', 'trade', 'shadow'),
  p9: pt('Patron 9', '', 'trade', 'lore'),
  p10: pt('Patron 10', '', 'shadow', 'lore'),
  p11: pt('Patron 11', '', 'sites'),
  // Module patrons, from the card list.
  m1: mp('Brackwater patron 1', '', ['bestTrade', 6]),
  m2: mp('Brackwater patron 2', '', ['mcom', 4], ['msite', 4]),
  m3: mp('Brackwater patron 3', '', ['held', 4]),
  v1: vp('Vaults patron 1', '', ['done', 3]),
  v2: vp('Vaults patron 2', '', ['vcom', 4], ['vsite', 4]),
  v3: vp('Vaults patron 3', '', ['big', 5]),
};
export const RULE_TEXT = { works: 'Works {com}', salvage: 'Salvage {com}', trade: 'Trade {com}', lore: 'Lore {com}', shadow: 'Shadow {com}', sites: 'site you own',
  cleared: '{marker} you discarded or sent out of the game', held: '{marker} you hold at the end', mcom: 'Brackwater Market {com} you completed', msite: 'Brackwater Market site you own',
  schemes: '{scheme} you played', mvisit: 'crew you sent to a Brackwater Market location',
  vcom: 'Drowned Vaults {com} you completed', vsite: 'Drowned Vaults site you own', stashed: 'adventurer, {gold} pile or {marker} you left on a location',
  bestTrade: '{com} of one trade you completed, chosen at the end (the best one counts)', done: '{com} you completed (not summons)', big: '{com} you completed worth at least {10 renown}' };
// Adventurers of each kind. The caravan tokens of the modules (4 per kind, worth 5 each) add 20 more of each.
export const SUPPLY = 25, CARAVANS = 20;

// The track: 1 marker on space 1, then 3 on each space from 2 to 9. Each marker costs the number of the
// emptied space farthest along, so 1 + floor((T - 1) / 3) where T is every marker off the track, at most 9.
export const markRate = total => total ? Math.min(9, 1 + Math.floor((total - 1) / 3)) : 0;

// ---------- Card text. {3 dockhand} is turned into an icon by the client ----------
export const list = o => Object.entries(o).map(([key, n]) => key === 'draw' ? `{${n} scheme}` : `{${n} ${key}}`).join(' ');
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function describe(ops) {
  return ops.map(([op, a, b, c]) => ({
    gain: () => `Gain ${list(a)}`, pay: () => `Pay ${list(a)}`, any: () => !b ? `Gain {${a} any}` : a === 1 ? `Gain ${b.map(x => `{1 ${x}}`).join(' or ')}` : `Gain ${a} in any mix of ${b.map(x => `{${x}}`).join(' and ')}`, payAny: () => `Pay {${a} any}`,
    draw: () => `Draw {${a} scheme}`, com: () => `Take {${a} com}${b ? `. You may complete it at once for {${b} renown} more` : ''}`, play: () => 'Play {1 scheme}',
    build: () => a === 'free' ? 'Build a site for free' : a ? `Build a site for up to {${a} gold} less` : 'Build a site', first: () => 'Go first next round',
    others: () => `Each rival gains ${list(a)}`, steal: () => a === 'goods' ? `Take up to ${b} adventurers from a rival` : `Take up to {${b} ${a}} from a rival`,
    block: () => 'Close an empty location this round', copy: () => b === 'moreMarks' ? "Use a location holding the crew of a rival with more {marker} than you, as if you had placed a crew there" : a ? `Pay ${list(a)} to use a location that holds a rival's crew, as if you had placed a crew there` : 'Use an occupied location',
    crew: () => 'Gain an extra crew this round', finish: () => 'You may complete {1 com}', swap: () => `Swap up to ${a} adventurers for others`,
    stash: () => `Put ${list(a)} on ${b > 1 ? `each of ${b} different locations` : 'a location'} for whoever goes there next`, claim: () => 'Take everything put on one location',
    choose: () => a.map(o => describe(o).replace(/\.$/, '')).join(', or '), discard: () => `Discard {${a} scheme}`, dropCom: () => 'Discard {1 com} you hold (not a summons)',
    seed: () => `Pay {${a} any}, putting each on a different location for whoever goes there next. Gain {${b} renown}`,
    refresh: () => 'Replace all {com} on offer', mark: () => `Take {${a} marker}`, clear: () => `Return up to {${a} marker} to the track`, clearCost: () => `Return {${a} marker} to the track`, giveMark: () => 'Pass {1 marker} to a rival',
    box: () => `Send up to {${a} marker} of yours out of the game (they still count against everyone)`,
    pilot: () => 'Engage the Harbour Pilot: next round you place it before anyone else', mate: () => 'Gain the First Mate: one more crew, starting now, for the rest of the game',
    pile: () => 'Take everything piled on this site', plant: () => 'Put {1 marker} of yours on a location for whoever goes there next',
    handOver: () => 'Return {1 any}; the owner gains it', 
    collect: () => 'Take every {marker} on this site. For each one, you may take back one of your crews placed this round to use again',
    per: () => `Gain ${list(b)} for each ${{ sites: 'site you own', built: 'site in play', done: '{com} you have completed', kinds: 'different trade you have completed' }[a]}`,
    under: () => `Gain {${b} any}, or {${a} any} if nobody has less renown than you`, retrieve: () => a ? `Take back up to ${a} crews you placed this round (not in the harbour)` : 'Take back a crew you placed this round (not one in the harbour)',
    levy: () => `Each rival loses up to {${a} gold}`, stealScheme: () => 'Take a random {scheme} from a rival',
    summon: () => `Give a rival the summons "${COMMISSIONS[a].name}" (${list(COMMISSIONS[a].cost)}). They must complete it before any other {com}`,
    gull: () => 'A gull steals 1 adventurer from a random player, possibly you', passHands: () => 'Everyone passes their {scheme} to the next player', random: () => `Gain ${a} random adventurers`, prank: () => `Choose a rival: ${['spin', 'goose', 'tiny'].includes(a) ? 'their ' : ''}${prankText(a, b)}`, prankAll: () => `Every rival ${prankText(a, b)}`,
    harbourBack: () => `Return 1 of your crews at Whisper Harbour to your pool, then place ${a} crews at once`, place: () => 'Place a crew at once',
    tax: () => `Each rival returns {1 ${a}} to the supply. For each who cannot, gain ${list(b)}`,
    draft: () => 'Draw as many {com} from the deck as there are players. Keep 1 and pass the rest to your left; each player in turn keeps 1 and passes the rest on',
    othersAny: () => `Each rival gains {${a} any}`, stealOne: () => 'Take {1 any} from a rival',
    dropFor: () => `Discard {1 com} you hold (a summons too) to gain {${a} renown}. Each rival may discard one to gain {${b} renown}`,
    raze: () => a === 'any' ? 'Discard any site with no crew on it, paying its cost to its owner if that is not you, then build a site from the row for free' : 'Discard a site you own that has no crew on it, then build a site from the row for free',
    offer: () => `Each rival may, once, give you ${list(a)} to gain ${list(b)}`,
    rowSite: () => 'Place 1 of your unplaced crews on a site in the row and use it as if you owned it',
    seekAny: () => 'Choose a trade. Reveal {com} from the deck until one of that trade; keep it and discard the rest',
    seek: () => `Reveal {com} until a ${TRADES[a]} one; keep it and discard the rest`,
    othersPay: () => `Each rival returns {${a} any} to the supply`, comAll: () => 'Take every {com} on offer at the Commission Hall',
    drawPlay: () => `Draw {${a} scheme}, one at a time; you may play each as you draw it`,
    maybe: () => `You may ${b ? `pay ${list(b)} to ` : ''}${describe(a).replace(/\.$/, '').replace(/\. (.)/g, (m, x) => ` and ${x.toLowerCase()}`).replace(/^./, x => x.toLowerCase())}`,
    buildRow: () => 'Build every site on offer for free', morePlay: () => `You may play up to {${a} scheme}`,
    spy: () => `Choose a rival: take up to {${a} gold} from them and look at their patron`,
    othersMaybe: () => `Each rival may ${b ? `pay ${list(b)} to ` : ''}${describe(a).replace(/\.$/, '').replace(/\. (.)/g, (m, x) => ` and ${x.toLowerCase()}`).replace(/^./, x => x.toLowerCase())}`,
    fee: () => `Pay ${list(a)} to ${describe(b).replace(/\.$/, '').replace(/^./, x => x.toLowerCase())}`, markRich: () => `Each rival with more {marker} than you takes {${a} marker}`,
    passSummons: () => 'Give one of your uncompleted summons to a rival holding at least {1 marker}', seize: () => 'Take ownership of a site a rival owns',
    ifLeast: () => `Gain ${list(a)} if every rival holds more {marker} than you`, boxTrack: () => `Send {${a} marker} from the track out of the game`,
    giveFor: () => `Give a rival ${list(a)} of yours and gain ${list(b)}`, stealMix: () => `Choose a rival and take ${a.map(list).join(', or ')} from them`,
    mug: () => `Choose a rival: take {1 any} and {${a} gold} from them, then give them this scheme`, othersDraw: () => `Each rival draws {${a} scheme}`,
    shove: () => "Move a rival's crew to an unoccupied location; they may use it", immune: () => 'Reveal your patron and discard your summons. For the rest of the game, rivals\' harmful schemes and summons cannot affect you',
    comTop: () => 'Take the top {1 com} of the deck', buildTop: () => 'Build the top site of the stack for free', gift: () => `A rival of your choice gains ${list(a)}`,
    duel: () => `Roll a die against a rival. The winner takes up to {${a} gold} from the loser. Ties do nothing`,
  })[op]()).join('. ') + (ops.length ? '.' : '');
}
export function describePerk(p) {
  if (!p) return '';
  if (p.round) return p.round.any ? `Standing: at the start of each round, gain {${p.round.any} any}.` : `Standing: each round, gain ${list(p.round)}.`;
  const turn = p.once === 'turn' ? 'once per turn, ' : '';
  if (p.spot) return `Standing: when you place a crew at ${SPOTS[p.spot].name}, ${describe([['maybe', p.maybe]]).replace(/\.$/, '').replace(/^Y/, 'y')}.`;
  if (p.bell) return `Standing: whenever anyone places at the ${SPOTS.bell.name}, you and that player each gain ${list(p.bell)}.`;
  if (p.harbour) return `Standing: when you place a crew at Whisper Harbour, you may play up to {${p.harbour} scheme} more; if you do, take {1 marker}.`;
  if (p.took) return `Standing: when you take a ${TRADES[p.took]} {com}, gain ${list(p.give)}.`;
  if (p.rowFinish) return 'Standing: you may complete {com} on offer at the Commission Hall as if you held them.';
  if (p.ownToll) return "Standing: when you place a crew on a site you own, you also gain its owner's share.";
  if (p.rowPlace) return 'Standing: once per round, you may place a crew on a site on offer and use it as if you owned it.';
  if (p.refund) return 'Standing: when you complete another {com}, you may take back {1 any} you spent on it.';
  if (p.playDraw) return 'Standing: after an action that lets you play schemes, draw {1 scheme}; you may play it at once.';
  if (p.on === 'clear' && p.maybe) return `Standing: ${turn}when you return markers to the track, you may return {1 marker} more.`;
  if (p.ops) return `Standing: when you build a site, ${describe(p.ops).replace(/\.$/, '').replace(/^./, x => x.toLowerCase())}.`;
  if (p.join) return 'Standing: once per round, you may place a crew on a location that holds a rival\'s crew.';
  if (p.convert) return `Standing: once per round, when you gain {1 ${p.on}} or more, you may exchange one of your ${p.convert[0].map(x => `{${x}}`).join(', ').replace(/, ([^,]*)$/, ' or $1')} for {1 ${p.convert[1]}}.`;
  const when = p.done ? `you complete another ${TRADES[p.done]} {com}` : { build: 'you build a site', scheme: 'you play {1 scheme}', stash: 'you put something on a location', mark: 'you take {1 marker}' }[p.on] || `you gain {1 ${p.on}} or more`;
  return `Standing: ${turn}when ${when}, ${p.give.draw && Object.keys(p.give).length === 1 ? `draw {${p.give.draw} scheme}` : `gain ${list(p.give)}`}.`;
}
// Everything a commission does beyond its cost: rewards, standing perk, and extras for what was spent.
export const comText = c => [describe(c.reward), describePerk(c.perk), ...Object.entries(c.spent || {}).map(([x, v]) => `${v.draw ? `Draw {${v.draw} scheme}` : `Gain ${list(v)}`} for each {${x}} spent on it.`)].filter(Boolean).join(' ');
export const describeToll = t => Array.isArray(t) ? describe(t).replace(/\.$/, '') : list(t);
export const describePatron = p => p.rules.map(([r, v]) => `{${v} renown} per ${RULE_TEXT[r]}`).join('. ') + '.';
