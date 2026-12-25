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
  vaults: { name: 'The Drowned Vaults', text: 'A separate board, larger commissions and three patrons. Its sites leave adventurers or gold on locations for whoever goes there next, and play more schemes.' },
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
// Vaults: the larger commissions
c('salvage', 'Drain the First Vault', { dockhand: 6, smuggler: 5, gold: 4 }, [], null, 'vaults');
c('works', 'Iron Stair to the Seabed', { smuggler: 7, dockhand: 3 }, [g({ gold: 4 })], null, 'vaults');
c('lore', 'Read the Flooded Archive', { scholar: 4, navigator: 3 }, [['draw', 2]], null, 'vaults');
c('trade', "Auction the Founders' Treasure", { gold: 14, navigator: 2 }, [], null, 'vaults');
c('shadow', 'What the Founders Buried', { scholar: 4, smuggler: 3, gold: 4 }, [], null, 'vaults');
c('works', 'Seal the Undercroft', { dockhand: 7, navigator: 2, gold: 4 }, [], null, 'vaults');
c('salvage', 'Bring Up the Bronze Whale', { smuggler: 7, dockhand: 3, navigator: 2 }, [], null, 'vaults');
c('lore', 'A City Beneath the City', { dockhand: 3, smuggler: 3, navigator: 2, scholar: 2 }, [], null, 'vaults');
c('salvage', "Divers' Guild Charter", { smuggler: 2, navigator: 1, gold: 2 }, [], { on: 'stash', give: { gold: 2, renown: 1 } }, 'vaults');
c('trade', 'Sell Tickets to the Abyss', { gold: 6, navigator: 2 }, [g({ gold: 6 }), ['stash', { gold: 2 }]], null, 'vaults');
c('shadow', 'Unregistered Dive', { scholar: 2, dockhand: 2 }, [['any', 2]], null, 'vaults');
c('works', 'Bigger Bell, Better Air', { smuggler: 4, dockhand: 2 }, [['any', 2], ['stash', { dockhand: 1, smuggler: 1 }]], null, 'vaults');
c('works', 'Pump Out the Old Mint', { dockhand: 6, smuggler: 2, gold: 4 }, [], null, 'vaults');
c('works', 'Shore Up the Sinking Bank', { dockhand: 5, navigator: 2, gold: 3 }, [['stash', { dockhand: 1 }]], null, 'vaults');
c('works', 'Rebuild the Drowned Bridge', { dockhand: 6, scholar: 1, gold: 2 }, [['any', 1]], null, 'vaults');
c('works', 'Pilings for a New Quarter', { dockhand: 5, smuggler: 3 }, [g({ gold: 4 })], null, 'vaults');
c('salvage', "Raise the Admiral's Barge", { smuggler: 6, dockhand: 4 }, [], null, 'vaults');
c('salvage', 'Strip the Ironclad', { smuggler: 5, dockhand: 2, gold: 4 }, [['draw', 1]], null, 'vaults');
c('salvage', 'Recover the Bell of Saint Brine', { smuggler: 4, navigator: 2, gold: 3 }, [], null, 'vaults');
c('salvage', 'Haul Up the Drowned Organ', { dockhand: 3, smuggler: 4, scholar: 1 }, [['any', 2]], null, 'vaults');
c('trade', 'Corner the Pearl Market', { gold: 12, smuggler: 2 }, [['draw', 1]], null, 'vaults');
c('trade', 'Underwrite the Deep Fleet', { gold: 10, navigator: 2 }, [], null, 'vaults');
c('trade', 'Sell the Sea-Floor Deeds', { gold: 9, dockhand: 3, scholar: 1 }, [g({ gold: 4 })], null, 'vaults');
c('trade', 'Salvage Rights Auction', { gold: 11, smuggler: 3 }, [], null, 'vaults');
c('lore', 'Map the Lower Galleries', { navigator: 4, scholar: 2 }, [['draw', 1]], null, 'vaults');
c('lore', 'Decipher the Tide Engine', { scholar: 4, navigator: 2, gold: 2 }, [], null, 'vaults');
c('lore', 'Survey the Abyssal Shelf', { navigator: 3, scholar: 3, dockhand: 2 }, [], null, 'vaults');
c('shadow', 'Rob the Sealed Crypt', { smuggler: 5, scholar: 2, gold: 2 }, [], null, 'vaults');
c('shadow', 'Bribe the Deep Wardens', { scholar: 3, smuggler: 3, gold: 5 }, [['stash', { gold: 2 }]], null, 'vaults');
c('shadow', 'Fake a Treasure Map', { scholar: 3, smuggler: 2, gold: 4 }, [g({ gold: 6 })], null, 'vaults');
// Market
c('shadow', 'Own a Magistrate', { scholar: 2, gold: 2 }, [['mark', 2]], null, 'market');
c('trade', 'Untaxed Spirits', { dockhand: 2, gold: 2 }, [g({ gold: 8 }), ['mark', 1]], null, 'market');
c('shadow', 'Turn Informant', { scholar: 2, gold: 2 }, [['box', 3]], null, 'market');
c('works', 'Foundations of Dubious Sand', { dockhand: 3 }, [['mark', 1]], null, 'market');
c('lore', 'Publish the Black Ledger', { scholar: 2, navigator: 1 }, [['clear', 2]], null, 'market');
c('salvage', 'Strip a Ship That Is Not Yet Wrecked', { smuggler: 2 }, [['any', 3], ['mark', 2]], null, 'market');
c('trade', 'Buy Back Your Good Name', { gold: 9 }, [['box', 3]], null, 'market');
c('works', 'Almshouse of Plain Dealing', { dockhand: 3, navigator: 1 }, [['clear', 2]], null, 'market');
c('shadow', 'The Brackwater Compact', { scholar: 3, gold: 6 }, [['giveMark'], ['giveMark']], null, 'market');
c('salvage', 'Dump the Evidence at Sea', { smuggler: 2, dockhand: 2 }, [['clear', 2]], null, 'market');
c('lore', 'Expert Testimony, Reasonable Rates', { navigator: 2, scholar: 1 }, [g({ gold: 5 }), ['mark', 1]], null, 'market');
c('trade', 'Pawnshop Chain', { gold: 6, smuggler: 2 }, [], { on: 'mark', give: { gold: 3 } }, 'market');
c('trade', 'Launder the Harbour Fund', { gold: 8, smuggler: 1 }, [['clear', 1]], null, 'market');
c('salvage', 'Run Guns to Both Sides', { smuggler: 3, dockhand: 2 }, [g({ gold: 4 }), ['mark', 1]], null, 'market');
c('shadow', 'Bribe the Lamplighters', { smuggler: 2, gold: 3 }, [['mark', 1], ['draw', 1]], null, 'market');
c('shadow', 'Fix the Regatta', { smuggler: 2, navigator: 1, gold: 2 }, [['mark', 2]], null, 'market');
c('shadow', 'Silence the Harbourmaster', { smuggler: 3, scholar: 1 }, [['giveMark']], null, 'market');
c('works', 'Night Shift at Gallows Dock', { dockhand: 4, smuggler: 1 }, [['mark', 1]], null, 'market');
c('works', 'Wall Up the Old Tunnel', { dockhand: 3, navigator: 1, gold: 2 }, [['clear', 1]], null, 'market');
c('works', 'Build a Hidden Jetty', { dockhand: 3, smuggler: 2 }, [['any', 1], ['mark', 1]], null, 'market');
c('lore', "Forge the Ship's Papers", { scholar: 2, smuggler: 1, gold: 2 }, [g({ gold: 4 }), ['mark', 1]], null, 'market');
c('lore', 'Rewrite the Parish Register', { scholar: 3 }, [['clear', 1]], null, 'market');
c('lore', "Read the Smugglers' Cipher", { scholar: 2, navigator: 2 }, [['draw', 2], ['mark', 1]], null, 'market');
c('lore', 'Confess to the Wrong Priest', { navigator: 3, gold: 2 }, [['box', 2]], null, 'market');
c('trade', 'Sell the Same Cargo Twice', { gold: 6, dockhand: 2 }, [g({ gold: 6 }), ['mark', 1]], null, 'market');
c('trade', 'Corner the Black Market', { gold: 10, smuggler: 2 }, [['mark', 2]], null, 'market');
c('trade', 'Pay Off the Watch', { gold: 7, navigator: 1 }, [['clear', 2]], null, 'market');
c('salvage', 'Scuttle the Evidence Barge', { smuggler: 2, dockhand: 3 }, [['box', 1]], null, 'market');
c('salvage', 'Strip the Customs Cutter', { smuggler: 4, dockhand: 1 }, [['any', 2], ['mark', 1]], null, 'market');
c('salvage', 'Raid the Bonded Store', { smuggler: 3, gold: 4 }, [['mark', 1], ['com', 1]], null, 'market');
// Summons: obligatory commissions handed out by schemes. They block every other commission until done.
const summons = (no, cost, renown) => { COMMISSIONS['s' + no] = { no, name: `Summons ${no}`, trade: null, cost, reward: [], perk: null, renown, mod: null, summons: true }; };
summons(45, { dockhand: 2, scholar: 1 }, 2);
summons(46, { dockhand: 1, smuggler: 1, scholar: 1 }, 2);
summons(47, { navigator: 1, dockhand: 1, scholar: 1 }, 4);
summons(48, { navigator: 2, dockhand: 1 }, 4);
summons(49, { navigator: 1, smuggler: 2 }, 2);
summons(50, { navigator: 1, dockhand: 1, smuggler: 1 }, 2);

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
k('Hold Your Breath', [['any', 2], ['stash', { gold: 2 }]], 'vaults');
k("Diver's Share", [g({ smuggler: 2, renown: 2 })], 'vaults');
k('Claim Jumper', [['claim']], 'vaults');
k('Waterlogged Map', [['com', 1], g({ dockhand: 2 })], 'vaults');
k('Rescue at Sea', [g({ renown: 5 }), ['others', { dockhand: 1 }]], 'vaults');
k('Buddy System', [['any', 1], ['stash', { navigator: 1 }]], 'vaults');
k('Sounding Line', [g({ navigator: 1 }), ['stash', { navigator: 1 }]], 'vaults');
k('Lucky Find', [['any', 2]], 'vaults');
k('Surface for Air', [['retrieve'], g({ gold: 2 })], 'vaults');
k('Treasure Map', [['com', 1], g({ gold: 3 })], 'vaults');
k('Barnacle Scrape', [g({ smuggler: 2 }), ['stash', { smuggler: 1 }]], 'vaults');
k('Hidden Cache', [['stash', { gold: 3 }], g({ gold: 3 })], 'vaults');
k('Ballast Shift', [['swap', 3], ['any', 1]], 'vaults');
k('Diving Partners', [g({ dockhand: 2 }), ['others', { dockhand: 1 }]], 'vaults');
k('Old Charts', [g({ scholar: 1 }), ['draw', 1]], 'vaults');
k('Deep Contract', [['com', 2]], 'vaults');
k('Recovered Ledger', [['finish'], g({ gold: 3 })], 'vaults');
k('Salvage Crane', [['build', 2], ['any', 1]], 'vaults');
k('Pressure Drop', [['block'], ['draw', 1]], 'vaults');
k('Echo in the Hull', [['copy']], 'vaults');
k('Silt Storm', [['levy', 2], g({ renown: 1 })], 'vaults');
k('Pearl Diver', [g({ gold: 6 })], 'vaults');
k('Grappling Hook', [['steal', 'gold', 4]], 'vaults');
k('Second Dive', [['claim'], g({ gold: 1 })], 'vaults');
k('Marker Buoys', [['stash', { dockhand: 1, smuggler: 1 }, 2], g({ renown: 2 })], 'vaults');
k('Pass the Parcel', [['giveMark'], g({ gold: 1 })], 'market');
k('Clean Hands', [['clear', 2]], 'market');
k('Easy Money', [g({ gold: 8 }), ['mark', 1]], 'market');
k('No Questions Asked', [['any', 4], ['mark', 1]], 'market');
k('Convenient Fire', [['box', 1], ['any', 1]], 'market');
k('Family Discount', [['clear', 1], g({ gold: 4 })], 'market');
k('Hush Money', [['clear', 1], g({ gold: 2 })], 'market');
k('Plant the Evidence', [['plant'], g({ gold: 2 })], 'market');
k('Back-Door Recruits', [g({ smuggler: 2, dockhand: 1 }), ['mark', 1]], 'market');
k('Cooked Books', [g({ gold: 4 }), ['draw', 1], ['mark', 1]], 'market');
k('Blackmail', [['steal', 'gold', 4], ['mark', 1]], 'market');
k('Spread the Blame', [['giveMark'], ['draw', 1]], 'market');
k('Clean Slate', [['box', 1], g({ gold: 2 })], 'market');
k('Midnight Confession', [['clear', 1], ['draw', 1]], 'market');
k('Hired Muscle', [g({ dockhand: 3 }), ['mark', 1]], 'market');
k('Stolen Charts', [g({ navigator: 2 }), ['mark', 1]], 'market');
k('Smuggled Tutor', [g({ scholar: 2 }), ['mark', 1]], 'market');
k('Quick Favour', [['com', 1], g({ gold: 2 }), ['mark', 1]], 'market');
k('Under the Counter', [['claim'], g({ gold: 1 })], 'market');
k('Back-Room Deal', [['build', 3], ['mark', 1]], 'market');
k('Paid Witness', [['clear', 1], ['any', 1]], 'market');
k('Debt Collector', [['levy', 2], ['mark', 1]], 'market');
k('Sell Your Silence', [['giveMark'], g({ gold: 3 })], 'market');
k('Night Market Bargain', [['payAny', 1], ['any', 3], ['mark', 1]], 'market');
k('Borrowed Crew', [['crew'], ['mark', 1]], 'market');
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
  // The Brackwater Market adds six.
  m1: mp('Magistrate Ondine Graff', 'Hangs nobody on a Sunday', ['cleared', 3]),
  m2: mp('Bastien Rook', 'Never asks twice', ['held', 3]),
  m3: mp('Mother Sabine Larke', 'Runs the night market', ['mcom', 6]),
  m4: mp('Hollis Vane', 'Buys low, sells to you', ['msite', 7]),
  m5: mp('Aunt Perpetua', 'Collects gossip', ['schemes', 2]),
  m6: mp('Ferryman Lorne', 'Owes everyone, owed by more', ['mvisit', 3]),
  // The Drowned Vaults adds three.
  v1: vp('Warden Oriel Fenn', 'Holds the only key', ['vcom', 6]),
  v2: vp('Kesh the Diver', 'Has not surfaced since spring', ['vsite', 7]),
  v3: vp('The Salvage Factor', 'Pays for what you leave behind', ['stashed', 2]),
};
export const RULE_TEXT = { works: 'Works {com}', salvage: 'Salvage {com}', trade: 'Trade {com}', lore: 'Lore {com}', shadow: 'Shadow {com}', sites: 'site you own',
  cleared: '{marker} you discarded or sent out of the game', held: '{marker} you hold at the end', mcom: 'Brackwater Market {com} you completed', msite: 'Brackwater Market site you own',
  schemes: '{scheme} you played', mvisit: 'crew you sent to a Brackwater Market location',
  vcom: 'Drowned Vaults {com} you completed', vsite: 'Drowned Vaults site you own', stashed: 'adventurer, {gold} pile or {marker} you left on a location' };
// Adventurers of each kind. The caravan tokens of the modules (4 per kind, worth 5 each) add 20 more of each.
export const SUPPLY = 25, CARAVANS = 20;

// The track: 1 marker on space 1, then 3 on each space from 2 to 9. Each marker costs the number of the
// emptied space farthest along, so 1 + floor((T - 1) / 3) where T is every marker off the track, at most 9.
export const markRate = total => total ? Math.min(9, 1 + Math.floor((total - 1) / 3)) : 0;

// ---------- Card text. {3 dockhand} is turned into an icon by the client ----------
export const list = o => Object.entries(o).map(([key, n]) => key === 'draw' ? `{${n} scheme}` : `{${n} ${key}}`).join(' ');
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function describe(ops) {
  return ops.map(([op, a, b]) => ({
    gain: () => `Gain ${list(a)}`, pay: () => `Pay ${list(a)}`, any: () => !b ? `Gain {${a} any}` : a === 1 ? `Gain ${b.map(x => `{1 ${x}}`).join(' or ')}` : `Gain ${a} in any mix of ${b.map(x => `{${x}}`).join(' and ')}`, payAny: () => `Pay {${a} any}`,
    draw: () => `Draw {${a} scheme}`, com: () => `Take {${a} com}${b ? `. You may complete it at once for {${b} renown} more` : ''}`, play: () => 'Play {1 scheme}',
    build: () => a === 'free' ? 'Build a site for free' : a ? `Build a site for up to {${a} gold} less` : 'Build a site', first: () => 'Go first next round',
    others: () => `Each rival gains ${list(a)}`, steal: () => a === 'goods' ? `Take up to ${b} adventurers from a rival` : `Take up to {${b} ${a}} from a rival`,
    block: () => 'Close an empty location this round', copy: () => a ? `Pay ${list(a)} to use a location that holds a rival's crew, as if you had placed a crew there` : 'Use an occupied location',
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
    under: () => `Gain {${b} any}, or {${a} any} if nobody has less renown than you`, retrieve: () => 'Take back a crew you placed this round (not one in the harbour)',
    levy: () => `Each rival loses up to {${a} gold}`, stealScheme: () => 'Take a random {scheme} from a rival',
    summon: () => `Give a rival the summons "${COMMISSIONS[a].name}" (${list(COMMISSIONS[a].cost)}). They must complete it before any other {com}`,
    gull: () => 'A gull steals 1 adventurer from a random player, possibly you', passHands: () => 'Everyone passes their {scheme} to the next player', random: () => `Gain ${a} random adventurers`, prank: () => `Choose a rival: ${['spin', 'goose', 'tiny'].includes(a) ? 'their ' : ''}${prankText(a, b)}`, prankAll: () => `Every rival ${prankText(a, b)}`,
    harbourBack: () => `Return 1 of your crews at Whisper Harbour to your pool, then place ${a} crews at once`, place: () => 'Place a crew at once',
    tax: () => `Each rival returns {1 ${a}} to the supply. For each who cannot, gain ${list(b)}`,
    draft: () => 'Draw as many {com} from the deck as there are players. Keep 1 and pass the rest to your left; each player in turn keeps 1 and passes the rest on',
    othersAny: () => `Each rival gains {${a} any}`, stealOne: () => 'Take {1 any} from a rival',
    dropFor: () => `Discard {1 com} you hold (a summons too) to gain {${a} renown}. Each rival may discard one to gain {${b} renown}`,
    raze: () => 'Discard a site you own that has no crew on it, then build a site from the row for free',
    offer: () => `Each rival may, once, give you ${list(a)} to gain ${list(b)}`,
    rowSite: () => 'Place 1 of your unplaced crews on a site in the row and use it as if you owned it',
    seekAny: () => 'Choose a trade. Reveal {com} from the deck until one of that trade; keep it and discard the rest',
    seek: () => `Reveal {com} until a ${TRADES[a]} one; keep it and discard the rest`,
    comTop: () => 'Take the top {1 com} of the deck', buildTop: () => 'Build the top site of the stack for free', gift: () => `A rival of your choice gains ${list(a)}`,
    duel: () => `Roll a die against a rival. The winner takes up to {${a} gold} from the loser. Ties do nothing`,
  })[op]()).join('. ') + (ops.length ? '.' : '');
}
export function describePerk(p) {
  if (!p) return '';
  if (p.round) return p.round.any ? `Standing: at the start of each round, gain {${p.round.any} any}.` : `Standing: each round, gain ${list(p.round)}.`;
  if (p.join) return 'Standing: once per round, you may place a crew on a location that holds a rival\'s crew.';
  if (p.convert) return `Standing: once per round, when you gain {1 ${p.on}} or more, you may exchange one of your ${p.convert[0].map(x => `{${x}}`).join(', ').replace(/, ([^,]*)$/, ' or $1')} for {1 ${p.convert[1]}}.`;
  const when = p.done ? `you complete another ${TRADES[p.done]} {com}` : { build: 'you build a site', scheme: 'you play {1 scheme}', stash: 'you put something on a location', mark: 'you take {1 marker}' }[p.on] || `you gain {1 ${p.on}} or more`;
  return `Standing: when ${when}, gain ${list(p.give)}.`;
}
export const describeToll = t => Array.isArray(t) ? describe(t).replace(/\.$/, '') : list(t);
export const describePatron = p => p.rules.map(([r, v]) => `{${v} renown} per ${RULE_TEXT[r]}`).join('. ') + '.';
