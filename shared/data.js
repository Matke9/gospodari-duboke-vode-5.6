// All game content. Card text is generated from the effect lists by describe(),
// so what a card says and what the engine does cannot drift apart.
export const GOODS = ['dockhand', 'smuggler', 'navigator', 'scholar']; // the four adventurer types
export const COMMON = ['dockhand', 'smuggler'], SCARCE = ['navigator', 'scholar'];
export const TRADES = { works: 'Piety', salvage: 'Warfare', trade: 'Commerce', lore: 'Arcana', shadow: 'Skullduggery' }; // keys stay as saved; values are the quest types shown
export const HOUSES = ['Heron', 'Otter', 'Pike', 'Cormorant', 'Eel', 'Crab', 'Swan', 'Newt']; // one per piece a player can pick
export const TIMERS = [0, 30, 60, 90, 120, 180]; // seconds per turn, 0 is off
export const ROWS = { com: 4, site: 3 }; // quests and sites on display
export const HARBOUR = ['q1', 'q2', 'q3']; // berths fill in this order
// Markers: a limited supply on a track. Once it is empty, each marker you should take costs EMPTY_TRACK renown at once.
export const TRACK = 25, EMPTY_TRACK = 10;
export const MODULES = {
  vaults: { name: 'The Drowned Vaults', text: 'A separate board, larger quests and three patrons. Its sites leave adventurers or gold on locations for whoever goes there next, and play more intrigue cards.' },
  market: { name: 'The Brackwater Market', text: 'A separate board of rich deals that hand you markers. The supply of markers is limited, and every marker taken from it makes each marker cost more at the end.' },
};
// The sixth seat and the long game come with the expansion, so they need at least one module.
export const expansion = o => !!(o.vaults || o.market);

// ---------- Locations: each holds one crew. Boards: city, vaults, market ----------
const g = o => ['gain', o];
export const SPOTS = {
  purse:    { name: "Purser's Desk", group: 'Quest Hall', x: 560, y: 240, ops: [['com', 1], g({ gold: 2 })] },
  stair:    { name: 'Back Stair', group: 'Quest Hall', x: 780, y: 240, ops: [['com', 1], ['draw', 1]] },
  notice:   { name: 'Notice Board', group: 'Quest Hall', x: 1000, y: 240, ops: [['refresh'], ['com', 1]] },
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

// ---------- Quests ----------
const WORTH = { dockhand: 1, smuggler: 1, navigator: 2, scholar: 2, gold: 0.5, renown: 0.5 };
const worth = o => Object.entries(o).reduce((n, [k, v]) => n + WORTH[k] * v, 0);
const opsWorth = ops => ops.reduce((n, [k, a, b]) => n + (k === 'gain' ? worth(a) : k === 'any' ? a * 1.5 : k === 'mark' ? -2.5 * a : k === 'clear' || k === 'box' ? 1.5 * a : k === 'stash' || k === 'pile' || k === 'plant' || k === 'handOver' ? 0 : k === 'build' ? 3 : k === 'crew' ? 3 : k === 'mate' ? 6 : k === 'steal' ? (a === 'goods' ? b : worth({ [a]: b })) : a || 1), 0);
export const COMMISSIONS = {};
const c = (trade, name, cost, reward = [], perk = null, mod = null) => {
  const v = worth(cost);
  const renown = Math.max(2, Math.round(v * 2 + (v > 8 ? 4 : 0) - opsWorth(reward) * 1.5 - (perk ? 5 : 0)));
  COMMISSIONS[(mod ? mod[0] : 'b') + Object.keys(COMMISSIONS).length] = { name, trade, cost, reward, perk, renown, mod };
};
c('works', 'Shore Up the Tannery Wall', { dockhand: 3, smuggler: 1 });
c('works', 'A Roof for the Fishwives', { dockhand: 3 }, [g({ gold: 2 })]);
c('works', 'Dredge Candle Canal', { dockhand: 2, smuggler: 2 }, [['any', 1]]);
c('works', 'Raise the Orphanage on Stilts', { dockhand: 4, smuggler: 1, gold: 2 });
c('works', 'New Pumps for Nettle Street', { smuggler: 2, navigator: 1 }, [['draw', 1]]);
c('works', 'The Long Breakwater', { dockhand: 5, smuggler: 2, gold: 4 });
c('works', 'Drawbridge Without a Keeper', { dockhand: 2, smuggler: 2, scholar: 1 }, [g({ gold: 4 })]);
c('works', 'Found a Shipwright School', { dockhand: 3, scholar: 1, gold: 2 }, [], { on: 'dockhand', give: { gold: 1 } });
c('works', "Masons' Standing Contract", { dockhand: 2, smuggler: 2 }, [], { on: 'build', give: { renown: 4 } });
c('works', 'Lamps Along the Embankment', { smuggler: 1, navigator: 2 }, [g({ gold: 2 })]);
c('salvage', 'Lift the Sunken Carillon', { smuggler: 3, dockhand: 2 });
c('salvage', 'Anchor Chain by the Yard', { smuggler: 2 }, [g({ dockhand: 1 })]);
c('salvage', "The Harbourmaster's Lost Safe", { smuggler: 2, scholar: 1 }, [g({ gold: 4 })]);
c('salvage', 'Clear the Barge Graveyard', { dockhand: 2, smuggler: 2, gold: 2 }, [['any', 2]]);
c('salvage', 'Recover the Chapel Windows', { navigator: 2, dockhand: 1 });
c('salvage', 'Rights to the Mudflats', { smuggler: 2, gold: 4 }, [], { round: { smuggler: 1 } });
c('salvage', 'A Fleet of Flat-Bottomed Boats', { dockhand: 3, smuggler: 1 }, [], { round: { dockhand: 1 } });
c('salvage', 'Raise the Ferry Queen', { dockhand: 4, smuggler: 4, navigator: 1 });
c('salvage', 'Bottles from the Smuggler Sloop', { dockhand: 2, smuggler: 1 }, [g({ navigator: 1 })]);
c('salvage', 'Statues Under Silt Square', { smuggler: 3, navigator: 1, gold: 3 }, [['com', 1]]);
c('trade', 'Corner the Rope Trade', { gold: 6, dockhand: 2 });
c('trade', 'Insure the Autumn Convoy', { gold: 8 }, [['draw', 2]]);
c('trade', 'A Stall in Every Parish', { gold: 4, dockhand: 1, smuggler: 1, navigator: 1 });
c('trade', 'Exclusive Eel Licence', { gold: 6, scholar: 1 }, [], { round: { gold: 2 } });
c('trade', 'Glass for the Southern Buyers', { navigator: 2, gold: 2 }, [g({ gold: 6 })]);
c('trade', 'Float a Public Company', { gold: 12, scholar: 2 });
c('trade', 'Settle the Dockhands Strike', { gold: 6, dockhand: 2 }, [['crew']]);
c('trade', 'Weights and Measures', { smuggler: 2, gold: 3 }, [], { on: 'gold', give: { gold: 1 } });
c('trade', 'Warehouse on Credit', { gold: 4, dockhand: 2 }, [['build', 'free']]);
c('trade', 'Winter Grain Agreement', { gold: 5, dockhand: 2 }, [['any', 1]]);
c('lore', 'Chart the New Shoals', { navigator: 2, scholar: 1 });
c('lore', 'A Lens for the Lighthouse', { navigator: 3, smuggler: 1 });
c('lore', 'Copy the Tide Almanacs', { scholar: 2 }, [['draw', 1]]);
c('lore', 'Endow the Drowned Library', { scholar: 2, navigator: 1, gold: 4 });
c('lore', 'Catalogue of Things Washed In', { scholar: 1, navigator: 1, dockhand: 1, smuggler: 1 }, [['any', 1]]);
c('lore', 'Grand Theory of the Moon', { navigator: 3, scholar: 3 });
c('lore', 'Night Classes for Lamplighters', { navigator: 1, gold: 3 }, [], { on: 'navigator', give: { renown: 1 } });
c('lore', 'Printing House on Pier Nine', { scholar: 2, smuggler: 1 }, [], { on: 'scholar', give: { gold: 2 } });
c('lore', 'Fellowship of Surveyors', { navigator: 1, scholar: 1, gold: 2 }, [], { done: 'lore', give: { renown: 3 } });
c('lore', 'Rebuild the Tide Clock', { smuggler: 2, navigator: 2 }, [['draw', 1]]);
c('shadow', 'Misplace a Ledger', { scholar: 1, smuggler: 1, gold: 1 });
c('shadow', 'Buy the Night Watch', { smuggler: 1, gold: 6 }, [['draw', 1]]);
c('shadow', 'Tunnels Beneath the Exchange', { smuggler: 3, dockhand: 1 }, [g({ gold: 4 })]);
c('shadow', 'A Seat Nobody Voted For', { scholar: 2, smuggler: 2, gold: 4 });
c('shadow', 'Letters Opened by Steam', { smuggler: 2, navigator: 1 }, [['draw', 2]]);
c('shadow', 'Whisperers on Retainer', { smuggler: 2, gold: 3 }, [], { on: 'scheme', give: { renown: 3 } });
c('shadow', 'The Masked Regatta', { dockhand: 1, smuggler: 2, navigator: 1, scholar: 1 });
c('shadow', 'Forge the City Charter', { scholar: 3, smuggler: 2, gold: 4 });
c('shadow', 'Keys to Every Sluice', { smuggler: 3, scholar: 1 }, [['any', 2]]);
c('shadow', 'Friendly Customs Inspector', { smuggler: 2, gold: 2 }, [], { round: { draw: 1 } });
// Vaults: the larger quests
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
// Base quests added in phase 3: two per trade.
c('works', 'Promote the Bosun', { dockhand: 2, smuggler: 1, navigator: 1, scholar: 1 }, [['mate']]);
c('works', 'Pile-Drive the Fish Market', { dockhand: 4, navigator: 1 }, [g({ gold: 2 })]);
c('salvage', 'Cut Loose the Rotten Pier', { dockhand: 2, smuggler: 3 }, [['draw', 1]]);
c('salvage', 'Sift the Tide Pools', { smuggler: 2, scholar: 1, gold: 2 }, [['any', 1]]);
c('trade', 'Buy Up the Salt Pans', { gold: 7, smuggler: 1 });
c('trade', 'Open a Ferry Line', { gold: 5, navigator: 1, dockhand: 1 }, [g({ gold: 3 })]);
c('lore', "Measure the Moon's Pull", { scholar: 2, navigator: 2 });
c('lore', 'Teach the Gulls Semaphore', { navigator: 1, scholar: 1, smuggler: 1 }, [['draw', 1]]);
c('shadow', 'Rig the Lottery', { smuggler: 2, scholar: 1, gold: 3 }, [g({ gold: 3 })]);
c('shadow', 'Ghost on the Payroll', { smuggler: 3, gold: 2 }, [['steal', 'gold', 2]]);

// Summons: obligatory quests handed out by intrigue cards. They block every other quest until done.
const summons = (id, name, cost) => { COMMISSIONS[id] = { name, trade: null, cost, reward: [], perk: null, renown: 2, mod: null, summons: true }; };
summons('s1', 'Jury Duty', { gold: 4 });
summons('s2', 'Sandbag Rota', { dockhand: 2 });
summons('s3', 'Overdue Library Books', { scholar: 1 });
summons('s4', 'Mandatory Bell Polishing', { smuggler: 2 });
summons('s5', "Host the Mayor's Nephew", { gold: 2, navigator: 1 });
summons('s6', 'Apologise to the Seagulls', { dockhand: 1, smuggler: 1, gold: 1 });

// ---------- Sites players can build. Flexible adventurers come mostly from here and from intrigue cards ----------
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
s('Sunken Treasury', 5, [g({ gold: 5 }), ['play']], { gold: 2 }, 'vaults');
s('Breakwater Barracks', 7, [g({ dockhand: 4 }), ['stash', { dockhand: 1 }, 2]], { dockhand: 2 }, 'vaults');
s('Whispering Colonnade', 5, [['play'], ['play'], ['play']], [['draw', 1]], 'vaults');
s('Drowned Chapel', 4, [g({ dockhand: 1, smuggler: 1 }), ['play']], [['choose', [[g({ dockhand: 1 })], [g({ smuggler: 1 })]]]], 'vaults');
s("Founders' Gallery", 6, [['seed', 3, 10]], { renown: 2 }, 'vaults');
s('Bullion Vault', 7, [g({ gold: 8 }), ['stash', { gold: 2 }, 2]], { gold: 4 }, 'vaults');
s('Flooded Archive Room', 7, [g({ scholar: 2 }), ['stash', { scholar: 1 }]], { scholar: 1 }, 'vaults');
s('Chartroom of the Deep', 7, [g({ navigator: 2 }), ['stash', { navigator: 1 }]], { navigator: 1 }, 'vaults');
s("Smugglers' Grotto", 7, [g({ smuggler: 4 }), ['stash', { smuggler: 1 }, 2]], { smuggler: 2 }, 'vaults');
s("Wreckers' Yard", 3, [g({ gold: 4 }), ['draw', 2], ['discard', 2]], [['draw', 1]], 'vaults');
s('Lookout Bell', 3, [['any', 1], ['play']], { renown: 2 }, 'vaults');
s('Lost Caisson', 6, [['dropCom'], g({ dockhand: 1, smuggler: 1 }), ['any', 1]], [['any', 1]], 'vaults');
s("Lockkeeper's Cellar", 7, [g({ smuggler: 3, gold: 5 }), ['mark', 1]], { gold: 3 }, 'market');
s('Furnace Row', 6, [g({ gold: 5 }), ['any', 1], ['mark', 1], ['com', 1]], { renown: 3 }, 'market');
s("Trapmaker's Shop", 6, [['plant']], { renown: 2 }, 'market');
s("Mesmerist's Parlour", 4, [['handOver'], g({ scholar: 3 }), ['mark', 1]], [], 'market');
s('Dogfight Pit', 8, [g({ dockhand: 1, smuggler: 1, navigator: 1, scholar: 1 }), ['mark', 1]], [['any', 1]], 'market');
s('Notary of Last Resort', 5, [['clear', 1], ['play']], [['draw', 1]], 'market');
s('House of Second Chances', 9, [['box', 2]], { renown: 3 }, 'market');
s('Back-Alley Shrine', 8, [['clear', 1], g({ navigator: 1 })], { navigator: 1 }, 'market');
s('Bone Market', 6, [g({ dockhand: 3, navigator: 1 }), ['mark', 1]], { gold: 3 }, 'market');
s("Fence's Cellar", 4, [['clear', 1], g({ gold: 1 })], { gold: 2 }, 'market');
s('Prize Ring', 8, [g({ dockhand: 3, smuggler: 3 }), ['mark', 1]], { dockhand: 1, smuggler: 1 }, 'market');
// Gains a marker from the track when built and at the start of every round.
s('Tally House', 3, [['collect']], { renown: 2 }, 'market');

// ---------- Intrigue cards (one copy of each). Every one changes the game state ----------
export const SCHEMES = {};
// Luck and chaos: serious mode leaves these out.
export const SILLY = ['Seagull Incident', 'Pass to the Left', 'Mystery Crate', 'Duel at an Inconvenient Hour'];
const k = (name, ops, mod = null) => { SCHEMES[(mod ? mod[0] : 'b') + Object.keys(SCHEMES).length] = { name, ops, mod }; };
k('Skeleton Crew', [['crew']]);
k('Friends at the Sawmill', [g({ dockhand: 3 })]);
k('Fell Off a Barge', [g({ smuggler: 3 })]);
k('Careless Glazier', [g({ navigator: 1, gold: 2 })]);
k('Midnight Stationers', [g({ scholar: 1, gold: 2 })]);
k('Generous Accounting', [g({ gold: 5 })]);
k('Round of Drinks', [['any', 2], ['others', { gold: 1 }]]);
k('Festival of Lanterns', [g({ renown: 4 }), ['others', { renown: 1 }]]);
k('Light Fingers', [['steal', 'gold', 3]]);
k('Borrowed Without Asking', [['steal', 'goods', 2]]);
k('Barricade', [['block'], g({ gold: 2 })]);
k('Bribe the Lockkeeper', [['block'], ['any', 1]]);
k('One More Signature', [['finish'], g({ gold: 2 })]);
k('Friend in the Hall', [['com', 1], ['any', 1]]);
k('Forged Permit', [['build', 'free']]);
k('Impersonate a Clerk', [['copy']]);
k('Barter Fever', [['swap', 3], g({ renown: 2 })]);
k('Pamphlet War', [['steal', 'renown', 2], ['draw', 1]]);
k('Open House', [g({ gold: 4, renown: 2 }), ['others', { gold: 2 }]]);
k('Patience Rewarded', [['draw', 2], g({ gold: 2 })]);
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
k('Underwriter', [['per', 'sites', { gold: 3 }], g({ gold: 2 })]);
k('Reputation Precedes You', [['per', 'done', { renown: 1 }], g({ gold: 2 })]);
k('Underdog Fund', [['under', 3, 2]]);
k('Trade Secrets', [['draw', 3]]);
k('Change of Plan', [['retrieve']]);
k('New Broom', [['refresh'], ['com', 1], g({ gold: 2 })]);
k('Flood Levy', [['levy', 2], ['any', 1]]);
k('Pickpocketed Notebook', [['stealScheme'], g({ gold: 2 })]);
k('Early Tide, Early Worm', [['first'], g({ gold: 4 })]);
k('Matching Funds', [['per', 'kinds', { gold: 2 }], ['any', 1]]);
k('You Have Been Selected', [['summon', 's1'], g({ gold: 2 })]);
k('Neighbourhood Volunteer', [['summon', 's2'], g({ gold: 2 })]);
k('Final Notice', [['summon', 's3'], g({ gold: 2 })]);
k('Community Spirit', [['summon', 's4'], g({ gold: 2 })]);
k('He Will Only Stay a Week', [['summon', 's5'], g({ gold: 2 })]);
k('They Remember Faces', [['summon', 's6'], g({ gold: 2 })]);
// Base intrigue cards added in phase 3.
k('Press Gang', [['crew'], g({ dockhand: 1 })]);
k('Rainy-Day Fund', [g({ gold: 3 }), ['any', 1]]);
k('Calling In a Favour', [['com', 1], ['draw', 1]]);
k('Customs Seizure', [['steal', 'goods', 1], g({ gold: 2 })]);
k('Rush Job', [['finish'], ['any', 1]]);
k('Bargain Bricks', [['build', 2], g({ gold: 1 })]);
k('Second Opinion', [['swap', 2], ['any', 1]]);
k('Cousin in the Navy', [g({ navigator: 2 })]);
k('Night School', [g({ navigator: 1, scholar: 1 })]);
k('Harbour Dues', [['levy', 1], g({ gold: 3 })]);
k('Seagull Incident', [['gull'], g({ renown: 2 })]);
k('Pass to the Left', [['passHands'], ['draw', 1]]);
k('Mystery Crate', [['random', 3]]);
k('Duel at an Inconvenient Hour', [['duel', 4], g({ gold: 1 })]);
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
  p1: pt('Odile Marsh', 'Engineer of the Upper Locks', 'works', 'salvage'),
  p2: pt('Captain Brannoch', 'Retired, allegedly', 'salvage', 'shadow'),
  p3: pt('Tamsin Vell', 'Banker to both sides', 'trade', 'shadow'),
  p4: pt('Doctor Ansgar Lume', 'Keeper of the tide tables', 'lore', 'works'),
  p5: pt('The Widow Carrow', 'Knows where you live', 'shadow', 'lore'),
  p6: pt('Ferro Quill', 'Architect with opinions', 'sites'),
  p7: pt('Sister Philomel', 'Friend to every parish', 'works', 'trade'),
  p8: pt('Lord Ashgrove', 'Thinks small is vulgar', 'trade', 'lore'),
  p9: pt('Minnow', 'Nobody saw them come in', 'shadow', 'works'),
  p10: pt('Ismay Thorne', 'Collects favours that last', 'salvage', 'lore'),
  p11: pt('Old Peregrin', 'Quantity has a quality', 'salvage', 'trade'),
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
export const RULE_TEXT = { works: 'Piety {com}', salvage: 'Warfare {com}', trade: 'Commerce {com}', lore: 'Arcana {com}', shadow: 'Skullduggery {com}', sites: 'site you own',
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
    block: () => 'Close an empty location this round', copy: () => 'Use an occupied location',
    crew: () => 'Gain an extra crew this round', finish: () => 'You may complete {1 com}', swap: () => `Swap up to ${a} adventurers for others`,
    stash: () => `Put ${list(a)} on ${b > 1 ? `each of ${b} different locations` : 'a location'} for whoever goes there next`, claim: () => 'Take everything put on one location',
    choose: () => a.map(o => describe(o).replace(/\.$/, '')).join(', or '), discard: () => `Discard {${a} scheme}`, dropCom: () => 'Discard {1 com} you hold (not a summons)',
    seed: () => `Pay {${a} any}, putting each on a different location for whoever goes there next. Gain {${b} renown}`,
    refresh: () => 'Replace all {com} on offer', mark: () => `Take {${a} marker}`, clear: () => `Return up to {${a} marker} to the track`, giveMark: () => 'Pass {1 marker} to a rival',
    box: () => `Send up to {${a} marker} of yours out of the game (they still count against everyone)`,
    pilot: () => 'Engage the Harbour Pilot: next round you place it before anyone else', mate: () => 'Gain the First Mate: one more crew, starting now, for the rest of the game',
    pile: () => 'Take everything piled on this site', plant: () => 'Put {1 marker} of yours on a location for whoever goes there next',
    handOver: () => 'Return {1 any}; the owner gains it', 
    collect: () => 'Take every {marker} on this site. For each one, you may take back one of your crews placed this round to use again',
    per: () => `Gain ${list(b)} for each ${{ sites: 'site you own', built: 'site in play', done: '{com} you have completed', kinds: 'different quest type you have completed' }[a]}`,
    under: () => `Gain {${b} any}, or {${a} any} if nobody has less renown than you`, retrieve: () => 'Take back a crew you placed this round (not one in the harbour)',
    levy: () => `Each rival loses up to {${a} gold}`, stealScheme: () => 'Take a random {scheme} from a rival',
    summon: () => `Give a rival the summons "${COMMISSIONS[a].name}" (${list(COMMISSIONS[a].cost)}). They must complete it before any other {com}`,
    gull: () => 'A gull steals 1 adventurer from a random player, possibly you', passHands: () => 'Everyone passes their {scheme} to the next player', random: () => `Gain ${a} random adventurers`, prank: () => `Choose a rival: ${['spin', 'goose', 'tiny'].includes(a) ? 'their ' : ''}${prankText(a, b)}`, prankAll: () => `Every rival ${prankText(a, b)}`,
    duel: () => `Roll a die against a rival. The winner takes up to {${a} gold} from the loser. Ties do nothing`,
  })[op]()).join('. ') + (ops.length ? '.' : '');
}
export function describePerk(p) {
  if (!p) return '';
  if (p.round) return `Standing: each round, gain ${list(p.round)}.`;
  const when = p.done ? `you complete another ${TRADES[p.done]} {com}` : { build: 'you build a site', scheme: 'you play {1 scheme}', stash: 'you put something on a location', mark: 'you take {1 marker}' }[p.on] || `you gain {1 ${p.on}} or more`;
  return `Standing: when ${when}, gain ${list(p.give)}.`;
}
export const describeToll = t => Array.isArray(t) ? describe(t).replace(/\.$/, '') : list(t);
export const describePatron = p => p.rules.map(([r, v]) => `{${v} renown} per ${RULE_TEXT[r]}`).join('. ') + '.';
