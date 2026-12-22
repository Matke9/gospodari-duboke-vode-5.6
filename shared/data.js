// All game content. Card text is generated from the effect lists by describe(),
// so what a card says and what the engine does cannot drift apart.
export const GOODS = ['timber', 'brass', 'glass', 'ink'];
export const TRADES = { works: 'Works', salvage: 'Salvage', trade: 'Trade', lore: 'Lore', shadow: 'Shadow' };
export const HOUSES = ['Heron', 'Otter', 'Pike', 'Cormorant', 'Eel', 'Crab'];
export const LEVELS = { 1: 'Low', 2: 'Middle', 3: 'High', 4: 'Afloat' };
export const FERRY = 2;
export const MODULES = {
  vaults: { name: 'The Drowned Vaults', text: 'Push-your-luck dives, a wreck that fills up each round, and very large commissions.' },
  market: { name: 'The Brackwater Market', text: 'Rich deals that leave you with markers. The more you hold at the end, the more each one costs.' },
};

// ---------- Locations: berths[n] is what the (n+1)th visitor of the round gets ----------
const same = (n, ops) => Array(n).fill(ops);
export const SPOTS = {
  boom:     { name: 'Log Boom', level: 1, x: 350, y: 752, berths: [[['gain', { timber: 3 }]]], crowd: true },
  foundry:  { name: 'Foundry Steps', level: 1, x: 806, y: 742, berths: [[['gain', { brass: 3 }]]], crowd: true },
  eel:      { name: 'Eel Stairs', level: 1, x: 1262, y: 750, berths: [[['any', 2]]], crowd: true },
  glass:    { name: 'Glassworks', level: 2, x: 410, y: 420, berths: [[['gain', { glass: 2 }]]], crowd: true },
  ink:      { name: 'Ink Cellars', level: 2, x: 1330, y: 424, berths: [[['gain', { ink: 2 }]]], crowd: true },
  market:   { name: 'Old Market', level: 2, x: 870, y: 412, berths: [[['pay', { coin: 2 }], ['any', 3]]], crowd: true },
  bridge:   { name: 'Whisper Bridge', level: 2, x: 870, y: 548, berths: same(3, [['play'], ['draw', 1]]) },
  hall:     { name: 'Commission Hall', level: 3, x: 870, y: 76, berths: [[['com', 1], ['any', 1]], [['com', 1], ['gain', { coin: 2 }]], [['com', 2]]] },
  counting: { name: 'Counting House', level: 3, x: 640, y: 92, berths: [[['gain', { coin: 5 }]]], crowd: true },
  survey:   { name: "Surveyors' Office", level: 3, x: 1100, y: 92, berths: [[['build', 0]]], crowd: true },
  bell:     { name: 'Bell Tower', level: 3, x: 870, y: 214, berths: [[['first'], ['draw', 1], ['gain', { coin: 1 }]]] },
  causeway: { name: 'The Causeway', level: 3, x: 1330, y: 86, berths: [[['gain', { coin: 2 }]]], open: true },
  bellDive: { name: 'Diving Bell', level: 4, x: 1748, y: 330, berths: same(2, [['dive']]), module: 'vaults' },
  wreck:    { name: 'Wreck of the Meridian', level: 4, x: 1748, y: 490, berths: [[['wreck']]], module: 'vaults' },
  salvors:  { name: "Salvors' Raft", level: 4, x: 1748, y: 650, berths: [[['com', 1], ['gain', { brass: 1, timber: 1 }]]], module: 'vaults' },
  lender:   { name: "Lender's Barge", level: 4, x: 52, y: 330, berths: same(2, [['gain', { coin: 6 }], ['any', 1], ['mark', 1]]), module: 'market' },
  crates:   { name: 'Unmarked Crates', level: 4, x: 52, y: 490, berths: [[['any', 5], ['mark', 2]]], module: 'market' },
  quay:     { name: "Confessor's Quay", level: 4, x: 52, y: 650, berths: [[['clear', 2], ['draw', 1]]], module: 'market' },
};
// Building plots. Low ground earns renown but floods; high ground costs extra.
export const PLOTS = {
  h1: { level: 3, x: 410, y: 128 }, h2: { level: 3, x: 640, y: 226 }, h3: { level: 3, x: 1100, y: 226 }, h4: { level: 3, x: 1330, y: 218 },
  m1: { level: 2, x: 640, y: 432 }, m2: { level: 2, x: 1100, y: 432 }, m3: { level: 2, x: 520, y: 560 }, m4: { level: 2, x: 1220, y: 564 },
  l1: { level: 1, x: 578, y: 772 }, l2: { level: 1, x: 1034, y: 770 }, l3: { level: 1, x: 692, y: 896 }, l4: { level: 1, x: 1148, y: 890 },
};
export const FLAT_TERMS = { coin: 0, renown: 3 }; // every plot, when the tide is off
export const PLOT_TERMS = { 1: { coin: 0, renown: 5 }, 2: { coin: 0, renown: 3 }, 3: { coin: 2, renown: 2 } };

// ---------- Commissions ----------
const WORTH = { timber: 1, brass: 1, glass: 1.5, ink: 1.5, coin: 0.5, renown: 0.6 };
const worth = o => Object.entries(o).reduce((n, [k, v]) => n + WORTH[k] * v, 0);
const opsWorth = ops => ops.reduce((n, [k, a]) => n + (k === 'gain' ? worth(a) : k === 'any' ? a * 1.5 : k === 'mark' ? -2.2 * a : k === 'clear' ? 1.5 * a : k === 'build' ? 3 : k === 'crew' ? 3 : a || 1), 0);
export const COMMISSIONS = {};
const c = (trade, name, cost, reward = [], perk = null, mod = null) => {
  const v = worth(cost);
  const renown = Math.max(1, Math.round(v * 1.75 + (v > 8 ? 3 : 0) - opsWorth(reward) * 1.3 - (perk ? 4 : 0)));
  COMMISSIONS[(mod ? mod[0] : 'b') + Object.keys(COMMISSIONS).length] = { name, trade, cost, reward, perk, renown, mod };
};
const g = o => ['gain', o];
c('works', 'Shore Up the Tannery Wall', { timber: 3, brass: 1 });
c('works', 'A Roof for the Fishwives', { timber: 4 }, [g({ coin: 3 })]);
c('works', 'Dredge Candle Canal', { timber: 2, brass: 3 }, [['any', 1]]);
c('works', 'Raise the Orphanage on Stilts', { timber: 5, brass: 2, coin: 2 });
c('works', 'New Pumps for Nettle Street', { brass: 4, glass: 1 }, [['draw', 1]]);
c('works', 'The Long Breakwater', { timber: 6, brass: 4, coin: 4 });
c('works', 'Drawbridge Without a Keeper', { timber: 2, brass: 3, ink: 1 }, [g({ coin: 4 })]);
c('works', 'Found a Shipwright School', { timber: 4, ink: 1, coin: 2 }, [], { on: 'timber', give: { coin: 1 } });
c('works', "Masons' Standing Contract", { timber: 3, brass: 3 }, [], { on: 'build', give: { renown: 4 } });
c('works', 'Lamps Along the Embankment', { brass: 2, glass: 3 }, [g({ coin: 2 })]);
c('salvage', 'Lift the Sunken Carillon', { brass: 4, timber: 2 });
c('salvage', 'Anchor Chain by the Yard', { brass: 3 }, [g({ timber: 2 })]);
c('salvage', "The Harbourmaster's Lost Safe", { brass: 2, ink: 1 }, [g({ coin: 5 })]);
c('salvage', 'Clear the Barge Graveyard', { timber: 3, brass: 3, coin: 2 }, [['any', 2]]);
c('salvage', 'Recover the Chapel Windows', { glass: 3, timber: 2 });
c('salvage', 'Rights to the Mudflats', { brass: 3, coin: 4 }, [], { round: { brass: 1 } });
c('salvage', 'A Fleet of Flat-Bottomed Boats', { timber: 4, brass: 2 }, [], { ferry: true });
c('salvage', 'Raise the Ferry Queen', { timber: 5, brass: 5, glass: 1 });
c('salvage', 'Bottles from the Smuggler Sloop', { timber: 2, brass: 2 }, [g({ glass: 1 })]);
c('salvage', 'Statues Under Silt Square', { brass: 4, glass: 2, coin: 3 }, [['com', 1]]);
c('trade', 'Corner the Rope Trade', { coin: 6, timber: 2 });
c('trade', 'Insure the Autumn Convoy', { coin: 8 }, [['draw', 2]]);
c('trade', 'A Stall in Every Parish', { coin: 5, timber: 1, brass: 1, glass: 1 });
c('trade', 'Exclusive Eel Licence', { coin: 6, ink: 1 }, [], { round: { coin: 2 } });
c('trade', 'Glass for the Southern Buyers', { glass: 3, coin: 2 }, [g({ coin: 6 })]);
c('trade', 'Float a Public Company', { coin: 12, ink: 2 });
c('trade', 'Settle the Dockhands Strike', { coin: 7, brass: 2 }, [['crew']]);
c('trade', 'Weights and Measures', { brass: 3, coin: 3 }, [], { on: 'coin', give: { coin: 1 } });
c('trade', 'Warehouse on Credit', { coin: 4, timber: 2 }, [['build', 3]]);
c('trade', 'Winter Grain Agreement', { coin: 5, timber: 3 }, [['any', 1]]);
c('lore', 'Chart the New Shoals', { glass: 2, ink: 1 });
c('lore', 'A Lens for the Lighthouse', { glass: 4, brass: 1 });
c('lore', 'Copy the Tide Almanacs', { ink: 3 }, [['draw', 1]]);
c('lore', 'Endow the Drowned Library', { ink: 2, glass: 2, coin: 4 });
c('lore', 'Catalogue of Things Washed In', { ink: 1, glass: 1, timber: 1, brass: 1 }, [['any', 1]]);
c('lore', 'Grand Theory of the Moon', { glass: 4, ink: 4 });
c('lore', 'Night Classes for Lamplighters', { glass: 2, coin: 3 }, [], { on: 'glass', give: { renown: 1 } });
c('lore', 'Printing House on Pier Nine', { ink: 2, brass: 2 }, [], { on: 'ink', give: { coin: 2 } });
c('lore', 'Fellowship of Surveyors', { glass: 1, ink: 2, coin: 2 }, [], { done: 'lore', give: { renown: 3 } });
c('lore', 'Rebuild the Tide Clock', { brass: 3, glass: 3 }, [['tide']]);
c('shadow', 'Misplace a Ledger', { ink: 2, coin: 1 });
c('shadow', 'Buy the Night Watch', { ink: 1, coin: 6 }, [['draw', 1]]);
c('shadow', 'Tunnels Beneath the Exchange', { timber: 3, ink: 2 }, [g({ coin: 4 })]);
c('shadow', 'A Seat Nobody Voted For', { ink: 3, coin: 5 });
c('shadow', 'Letters Opened by Steam', { ink: 2, glass: 1 }, [['draw', 2]]);
c('shadow', 'Whisperers on Retainer', { ink: 2, coin: 3 }, [], { on: 'scheme', give: { renown: 3 } });
c('shadow', 'The Masked Regatta', { timber: 2, glass: 2, ink: 2 });
c('shadow', 'Forge the City Charter', { ink: 5, brass: 1, coin: 4 });
c('shadow', 'Keys to Every Sluice', { brass: 3, ink: 2 }, [['tide'], ['any', 1]]);
c('shadow', 'Friendly Customs Inspector', { ink: 2, coin: 2 }, [], { round: { draw: 1 } });
// Vaults
c('salvage', 'Drain the First Vault', { timber: 6, brass: 6, coin: 4 }, [], null, 'vaults');
c('works', 'Iron Stair to the Seabed', { brass: 8, timber: 4 }, [g({ coin: 4 })], null, 'vaults');
c('lore', 'Read the Flooded Archive', { ink: 5, glass: 4 }, [['draw', 2]], null, 'vaults');
c('trade', "Auction the Founders' Treasure", { coin: 14, glass: 3 }, [], null, 'vaults');
c('shadow', 'What the Founders Buried', { ink: 6, brass: 3, coin: 4 }, [], null, 'vaults');
c('works', 'Seal the Undercroft', { timber: 8, glass: 2, coin: 4 }, [], null, 'vaults');
c('salvage', 'Bring Up the Bronze Whale', { brass: 9, timber: 3, glass: 2 }, [], null, 'vaults');
c('lore', 'A City Beneath the City', { timber: 3, brass: 3, glass: 3, ink: 3 }, [], null, 'vaults');
c('salvage', "Divers' Guild Charter", { brass: 3, glass: 1, coin: 2 }, [], { on: 'dive', give: { coin: 2, renown: 1 } }, 'vaults');
c('trade', 'Sell Tickets to the Abyss', { coin: 6, glass: 2 }, [['dive']], null, 'vaults');
c('shadow', 'Unregistered Dive', { ink: 2, timber: 2 }, [['dive']], null, 'vaults');
c('works', 'Bigger Bell, Better Air', { brass: 4, timber: 2 }, [['dive'], ['any', 1]], null, 'vaults');
// Market
c('shadow', 'Own a Magistrate', { ink: 2, coin: 2 }, [['mark', 2]], null, 'market');
c('trade', 'Untaxed Spirits', { timber: 2, coin: 2 }, [g({ coin: 8 }), ['mark', 1]], null, 'market');
c('shadow', 'Turn Informant', { ink: 3, coin: 2 }, [['clear', 3]], null, 'market');
c('works', 'Foundations of Dubious Sand', { timber: 3 }, [['mark', 1]], null, 'market');
c('lore', 'Publish the Black Ledger', { ink: 3, glass: 2 }, [['clear', 2]], null, 'market');
c('salvage', 'Strip a Ship That Is Not Yet Wrecked', { brass: 3 }, [['any', 4], ['mark', 2]], null, 'market');
c('trade', 'Buy Back Your Good Name', { coin: 9 }, [['clear', 3]], null, 'market');
c('works', 'Almshouse of Plain Dealing', { timber: 4, glass: 2 }, [['clear', 2]], null, 'market');
c('shadow', 'The Brackwater Compact', { ink: 4, coin: 6 }, [['giveMark'], ['giveMark']], null, 'market');
c('salvage', 'Dump the Evidence at Sea', { brass: 3, timber: 2 }, [['clear', 2]], null, 'market');
c('lore', 'Expert Testimony, Reasonable Rates', { glass: 2, ink: 1 }, [g({ coin: 5 }), ['mark', 1]], null, 'market');
c('trade', 'Pawnshop Chain', { coin: 6, brass: 2 }, [], { on: 'mark', give: { coin: 3 } }, 'market');

// Summons: obligatory commissions handed out by schemes. They block every other commission until done.
const summons = (id, name, cost) => { COMMISSIONS[id] = { name, trade: null, cost, reward: [], perk: null, renown: 2, mod: null, summons: true }; };
summons('s1', 'Jury Duty', { coin: 4 });
summons('s2', 'Sandbag Rota', { timber: 3 });
summons('s3', 'Overdue Library Books', { ink: 1, glass: 1 });
summons('s4', 'Mandatory Bell Polishing', { brass: 3 });
summons('s5', "Host the Mayor's Nephew", { coin: 2, glass: 1 });
summons('s6', 'Apologise to the Seagulls', { timber: 1, brass: 1, coin: 1 });

// ---------- Sites players can build ----------
export const SITES = {};
const s = (name, cost, ops, toll, mod = null) => { SITES[(mod ? mod[0] : 'b') + Object.keys(SITES).length] = { name, cost, ops, toll, mod }; };
s('Sawpit', 3, [g({ timber: 4 })], { timber: 1 });
s('Bellfounder', 3, [g({ brass: 4 })], { brass: 1 });
s('Rope Walk', 4, [g({ timber: 2, brass: 2 })], { coin: 2 });
s('Lens Grinder', 5, [g({ glass: 2, coin: 2 })], { glass: 1 });
s('Scriveners Row', 5, [g({ ink: 2, coin: 2 })], { ink: 1 });
s('Pawnbroker', 4, [['payAny', 1], g({ coin: 7 })], { coin: 2 });
s('Bonded Warehouse', 6, [['any', 3]], { coin: 2 });
s('Oyster House', 4, [g({ coin: 4 }), ['draw', 1]], { coin: 2 });
s('Puppet Theatre', 4, [['draw', 2], g({ coin: 2 })], { renown: 2 });
s('Assembly Rooms', 6, [['com', 1], ['any', 2]], { renown: 2 });
s('Pilots Lodge', 5, [['any', 1], ['tide'], g({ coin: 3 })], { coin: 2 });
s('Hall of Mirrors', 7, [['copy']], { coin: 2 });
s('Printworks', 5, [g({ ink: 1, brass: 2 })], { coin: 2 });
s('Bathhouse', 4, [g({ coin: 3, renown: 2 })], { renown: 1 });
s('Kiln Yard', 5, [g({ glass: 1, timber: 2 })], { coin: 2 });
s('Observatory', 6, [g({ glass: 1, ink: 1 }), ['draw', 1]], { renown: 2 });
s('Clearing House', 5, [['pay', { coin: 3 }], ['any', 4]], { coin: 2 });
s('Public Gardens', 6, [g({ renown: 4 })], { renown: 2 });
s('Regatta Club', 6, [['payAny', 2], g({ renown: 7 })], { renown: 2 });
s('Dry Dock', 6, [g({ timber: 3 }), ['com', 1]], { timber: 1 });
s('Tide Mill', 5, [g({ brass: 2, coin: 3 })], { brass: 1 });
s('Quiet Chapel', 6, [['play'], ['any', 1]], { renown: 2 });
s('Barter Steps', 4, [['swap', 4], g({ coin: 2 })], { coin: 2 });
s("Builders' Guildhall", 6, [['build', 3]], { coin: 3 });
s('Dive School', 5, [['dive']], { coin: 2 }, 'vaults');
s('Pressure Works', 5, [g({ brass: 3 }), ['draw', 1]], { brass: 1 }, 'vaults');
s('Museum of the Deep', 7, [g({ renown: 3 }), ['any', 1]], { renown: 2 }, 'vaults');
s('Salt Vault', 6, [g({ timber: 1, brass: 1, glass: 1, ink: 1 })], { coin: 2 }, 'vaults');
s('Sounding Room', 4, [g({ glass: 1 }), ['com', 1]], { coin: 2 }, 'vaults');
s('Back Room', 4, [['any', 4], ['mark', 1]], { coin: 3 }, 'market');
s('House of Second Chances', 5, [['clear', 2], g({ coin: 2 })], { renown: 2 }, 'market');
s('Counterfeiter', 4, [g({ coin: 9 }), ['mark', 1]], { coin: 2 }, 'market');
s("Fence's Cellar", 5, [g({ glass: 2, ink: 1 }), ['mark', 1]], { ink: 1 }, 'market');
s('Notary of Last Resort', 6, [['giveMark'], ['any', 1]], { coin: 2 }, 'market');

// ---------- Schemes (one copy of each) ----------
export const SCHEMES = {};
const k = (name, ops, mod = null) => { SCHEMES[(mod ? mod[0] : 'b') + Object.keys(SCHEMES).length] = { name, ops, mod }; };
k('Skeleton Crew', [['crew']]);
k('Friends at the Sawmill', [g({ timber: 3 })]);
k('Fell Off a Barge', [g({ brass: 3 })]);
k('Careless Glazier', [g({ glass: 2 })]);
k('Midnight Stationers', [g({ ink: 2 })]);
k('Generous Accounting', [g({ coin: 5 })]);
k('Round of Drinks', [['any', 3], ['others', { coin: 1 }]]);
k('Festival of Lanterns', [g({ renown: 4 }), ['others', { renown: 1 }]]);
k('Light Fingers', [['steal', 'coin', 3]]);
k('Borrowed Without Asking', [['steal', 'goods', 2]]);
k('Barricade', [['block'], g({ coin: 2 })]);
k('Bribe the Lockkeeper', [['tide'], ['any', 2]]);
k('One More Signature', [['finish'], g({ coin: 2 })]);
k('Friend in the Hall', [['com', 1], ['any', 1]]);
k('Forged Permit', [['build', 3]]);
k('Impersonate a Clerk', [['copy']]);
k('Barter Fever', [['swap', 4], g({ renown: 2 })]);
k('Pamphlet War', [['steal', 'renown', 2], ['draw', 1]]);
k('Open House', [g({ coin: 4, renown: 2 }), ['others', { coin: 2 }]]);
k('Patience Rewarded', [['draw', 2], g({ coin: 2 })]);
k('Hold Your Breath', [['dive']], 'vaults');
k("Diver's Share", [g({ brass: 2, renown: 2 })], 'vaults');
k('Claim Jumper', [['wreck']], 'vaults');
k('Waterlogged Map', [['com', 1], g({ timber: 2 })], 'vaults');
k('Rescue at Sea', [g({ renown: 5 }), ['others', { timber: 1 }]], 'vaults');
k('Pass the Parcel', [['giveMark'], g({ coin: 1 })], 'market');
k('Clean Hands', [['clear', 2]], 'market');
k('Easy Money', [g({ coin: 8 }), ['mark', 1]], 'market');
k('No Questions Asked', [['any', 5], ['mark', 1]], 'market');
k('Convenient Fire', [['clear', 1], ['any', 1]], 'market');

// Serious
k('Underwriter', [['per', 'sites', { coin: 3 }], g({ coin: 2 })]);
k('Reputation Precedes You', [['per', 'done', { renown: 1 }], g({ coin: 2 })]);
k('Underdog Fund', [['under', 4, 2]]);
k('Trade Secrets', [['draw', 3]]);
k('Change of Plan', [['retrieve']]);
k('New Broom', [['refresh'], ['com', 1], g({ coin: 2 })]);
k('Flood Levy', [['levy', 2], ['any', 1]]);
k('Pickpocketed Notebook', [['stealScheme'], g({ coin: 2 })]);
k('Early Tide, Early Worm', [['first'], g({ coin: 4 })]);
k('Matching Funds', [['per', 'kinds', { coin: 2 }], ['any', 1]]);
// Obligatory commissions
k('You Have Been Selected', [['summon', 's1'], g({ coin: 2 })]);
k('Neighbourhood Volunteer', [['summon', 's2'], g({ coin: 2 })]);
k('Final Notice', [['summon', 's3'], g({ coin: 2 })]);
k('Community Spirit', [['summon', 's4'], g({ coin: 2 })]);
k('He Will Only Stay a Week', [['summon', 's5'], g({ coin: 2 })]);
k('They Remember Faces', [['summon', 's6'], g({ coin: 2 })]);
// Nonsense
k('Dizzy Spell', [['prank', 'spin'], ['any', 1]]);
k('Honk', [['prank', 'goose'], ['any', 1]]);
k('Budget Cuts', [['prank', 'tiny'], g({ coin: 3 })]);
k('Unflattering Nickname', [['prank', 'name'], g({ coin: 3 })]);
k('The Colour Tax', [['prankAll', 'grey', 3], g({ coin: 2 })]);
k('Chart Printed Upside Down', [['prank', 'flip', 2], ['any', 2]]);
k('Everything Is Eels', [['prank', 'eels', 3], ['any', 2]]);
k('Sea Fog, Indoors', [['prank', 'fog', 3], ['any', 2]]);
k('Seasick on Dry Land', [['prankAll', 'wobble', 2], g({ coin: 2 })]);
k('Doctor Filled In the Forms', [['prank', 'scrawl', 3], ['any', 2]]);
k('Seagull Incident', [['gull'], g({ renown: 2 })]);
k('Pass to the Left', [['passHands'], ['draw', 1]]);
k('Mystery Crate', [['random', 4]]);
k('Duel at an Inconvenient Hour', [['duel', 4], g({ coin: 1 })]);
k('Buddy System', [['dive'], ['any', 1]], 'vaults');
k('Family Discount', [['clear', 1], g({ coin: 4 })], 'market');

export const PRANKS = {
  spin: "pieces spin", goose: 'pieces are geese', tiny: 'pieces are tiny', name: 'gets an unflattering nickname',
  grey: 'sees no colour', flip: 'sees every location upside down', eels: 'sees every location named after eels', fog: 'has fog on the map', wobble: 'has a map that will not hold still', scrawl: 'reads everything in bad handwriting',
};
export const NICKNAMES = ['Soggy', 'Damp', 'Allegedly', 'Lesser', 'Barnacle', 'Moist'];
const prankText = (t, n) => PRANKS[t] + (n ? ` for their next ${n} turns` : ' until the end of the game');

// ---------- Patrons: secret end-of-game scoring ----------
const pt = (name, line, rules, mod = null) => ({ name, line, rules, mod });
export const PATRONS = {
  p1: pt('Odile Marsh', 'Engineer of the Upper Locks', [['works', 5], ['sites', 2]]),
  p2: pt('Captain Brannoch', 'Retired, allegedly', [['salvage', 5], ['flooded', 2]]),
  p3: pt('Tamsin Vell', 'Banker to both sides', [['trade', 5], ['coins', 1]]),
  p4: pt('Doctor Ansgar Lume', 'Keeper of the tide tables', [['lore', 5], ['perks', 3]]),
  p5: pt('The Widow Carrow', 'Knows where you live', [['shadow', 5], ['schemes', 1]]),
  p6: pt('Ferro Quill', 'Architect with opinions', [['sites', 6]]),
  p7: pt('Sister Philomel', 'Friend to every parish', [['kinds', 5]]),
  p8: pt('Lord Ashgrove', 'Thinks small is vulgar', [['big', 5]]),
  p9: pt('Minnow', 'Nobody saw them come in', [['schemes', 2], ['flooded', 2]]),
  p10: pt('Ismay Thorne', 'Collects favours that last', [['perks', 6], ['sites', 2]]),
  p11: pt('Old Peregrin', 'Quantity has a quality', [['done', 3]]),
  p12: pt('Hesper Doyle', 'Lives below the waterline', [['flooded', 3], ['lowsites', 4]]),
  p13: { ...pt('Bosun Halloran', 'Never throws anything away', [['salvage', 5], ['done', 1]]), dry: true },
  v1: pt('Nerys of the Bell', 'Eleven minutes, one breath', [['dives', 3], ['salvage', 3]], 'vaults'),
  v2: pt('Professor Undine Roe', 'Would rather be underwater', [['big', 4], ['dives', 2]], 'vaults'),
  m1: pt('Mister Plain', 'Never in debt to anyone', [['fewmarks', 12], ['trade', 3]], 'market'),
  m2: pt('Auntie Brack', 'Everyone is her nephew', [['marks', 3], ['shadow', 3]], 'market'),
};
export const RULE_TEXT = {
  works: 'Works commission', salvage: 'Salvage commission', trade: 'Trade commission', lore: 'Lore commission', shadow: 'Shadow commission',
  sites: 'site you own', lowsites: 'site you own on Low ground', flooded: 'crew sent to a flooded location', coins: '3 coins left over', perks: 'commission with a standing benefit',
  schemes: 'scheme played', kinds: 'different trade completed', big: 'commission worth 12 or more', done: 'commission completed', dives: 'dive made', marks: 'marker held', fewmarks: 'finishing with 1 marker or fewer (once)',
};

export const DIVE = [
  { gain: { coin: 3 } }, { gain: { coin: 3 } }, { gain: { coin: 2 } }, { gain: { timber: 2 } }, { gain: { timber: 2 } }, { gain: { brass: 2 } }, { gain: { brass: 2 } }, { gain: { brass: 1 } },
  { gain: { glass: 1 } }, { gain: { glass: 1 } }, { gain: { glass: 2 } }, { gain: { ink: 1 } }, { gain: { ink: 1 } }, { gain: { ink: 2 } }, { gain: { renown: 2 } }, { gain: { renown: 3 } }, { gain: { renown: 2 } },
  { hazard: 'Snagged line' }, { hazard: 'Bad air' }, { hazard: 'Silt cloud' }, { hazard: 'Cracked glass' }, { hazard: 'Something moved' },
];

// Cards that mean nothing without the tide are left out when it is off.
export const needsTide = x => [...(x.ops || []), ...(Array.isArray(x.reward) ? x.reward : [])].some(o => o[0] === 'tide') || !!x.perk?.ferry || !!x.rules?.some(r => r[0] === 'flooded');

// ---------- Card text. {3 timber} is turned into an icon by the client ----------
export const list = o => Object.entries(o).map(([key, n]) => key === 'draw' ? `${n} scheme` : `{${n} ${key}}`).join(' ');
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function describe(ops) {
  return ops.map(([op, a, b]) => ({
    gain: () => `Gain ${list(a)}`, pay: () => `Pay ${list(a)}`, any: () => `Gain {${a} any}`, payAny: () => `Pay {${a} any}`,
    draw: () => `Draw ${many(a, 'scheme')}`, com: () => `Take ${many(a, 'commission')}`, play: () => 'Play a scheme',
    build: () => a ? `Build a site for up to ${a} coins less` : 'Build a site', first: () => 'Go first next round',
    others: () => `Each rival gains ${list(a)}`, steal: () => b && a === 'goods' ? `Take up to ${b} goods from a rival` : `Take up to {${b} ${a}} from a rival`,
    block: () => 'Close an empty location this round', copy: () => 'Use an occupied location', tide: () => 'You may shift the next tide by 1',
    crew: () => 'Gain an extra crew this round', finish: () => 'You may complete a commission', swap: () => `Swap up to ${a} goods for others`,
    dive: () => 'Make a dive', wreck: () => 'Take everything on the wreck', mark: () => `Take {${a} marker}`, clear: () => `Discard up to {${a} marker}`, giveMark: () => 'Pass {1 marker} to a rival',
    per: () => `Gain ${list(b)} for each ${{ sites: 'site you own', done: 'commission you have completed', kinds: 'different trade you have completed' }[a]}`,
    under: () => `Gain {${b} any}, or {${a} any} if nobody has less renown than you`, retrieve: () => 'Take back a crew you placed this round (not one that played a scheme)', refresh: () => 'Replace all commissions on offer',
    levy: () => `Each rival loses up to {${a} coin}`, stealScheme: () => 'Take a random scheme from a rival',
    summon: () => `Give a rival the summons "${COMMISSIONS[a].name}" (${list(COMMISSIONS[a].cost)}). They must complete it before any other commission`,
    prank: () => `Choose a rival: ${['spin', 'goose', 'tiny'].includes(a) ? 'their ' : ''}${prankText(a, b)}`, prankAll: () => `Every rival ${prankText(a, b)}`,
    gull: () => 'A gull steals 1 good from a random player, possibly you', passHands: () => 'Everyone passes their schemes to the next player', random: () => `Gain ${a} random goods`, duel: () => `Roll a die against a rival. The winner takes up to {${a} coin} from the loser. Ties do nothing`,
  })[op]()).join('. ') + (ops.length ? '.' : '');
}
export function describePerk(p) {
  if (!p) return '';
  if (p.ferry) return 'Standing: ferries are free for you.';
  if (p.round) return `Standing: each round, gain ${list(p.round)}.`;
  const when = p.done ? `you complete another ${TRADES[p.done]} commission` : { build: 'you build a site', scheme: 'you play a scheme', dive: 'you make a dive', mark: 'you take a marker' }[p.on] || `you gain {1 ${p.on}} or more`;
  return `Standing: when ${when}, gain ${list(p.give)}.`;
}
export const describePatron = p => p.rules.map(([r, v]) => `{${v} renown} per ${RULE_TEXT[r]}`).join('. ').replace('per finishing', 'for finishing') + '.';
