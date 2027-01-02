// The tutorial: a real two-player game on the real rules, dealt from fixed cards, with one thing to do or read at a time.
// No input or output here; public/coach.js shows it. Text uses the same {3 dockhand} notation as the cards.
import { COMMISSIONS, SCHEMES, SPOTS, PATRON_PER_COM, MODULES, list } from './data.js';
import { newGame, act, actor, moves, whyNot, buildCost, EXTRA_CREW_ROUND, ROUNDS } from './engine.js';
import { choose, BOT_NAMES } from './bot.js';

const FIRST = 'b43', SECOND = 'b28', WANTED = 'b19', CARD = 'b22', PATRON = 'p3'; // the learner's quests, the quest to take, the intrigue card to play
const RIVAL_GOES = ['lamp', 'pilot', 'counting', 'stair'];
export const RIVAL = BOT_NAMES[0];

// A fresh game with the learner first, and the cards the steps talk about moved to where they are needed.
export function deal(name) {
  let seed = 1, S; do S = newGame([name, RIVAL], {}, seed++); while (S.first !== 0);
  const [me, rival] = S.players;
  const swap = (from, to, i, id, others) => { const old = to[i]; if (old === id) return; for (const pile of [from, ...others]) { const j = pile.indexOf(id); if (j >= 0) { pile[j] = old; to[i] = id; return; } } };
  const com = (to, i, id) => swap(S.comDeck, to, i, id, [S.comRow, me.coms, rival.coms]);
  com(me.coms, 0, FIRST); com(me.coms, 1, SECOND); com(rival.coms, 0, 'b10'); com(rival.coms, 1, 'b30');
  ['b3', WANTED, 'b11', 'b34'].forEach((id, i) => com(S.comRow, i, id));
  const scheme = (to, i, id) => swap(S.schemeDeck, to, i, id, [me.hand, rival.hand]); scheme(me.hand, 0, CARD); scheme(me.hand, 1, 'b38');
  const site = (i, id) => swap(S.siteDeck, S.siteRow, i, id, [S.siteRow]); site(0, 'b21'); site(1, 'b7'); site(2, 'b0'); S.siteBonus = Object.fromEntries(S.siteRow.map(id => [id, 1]));
  if (rival.patron === PATRON) rival.patron = me.patron; me.patron = PATRON;
  return S;
}

const cost = id => list(COMMISSIONS[id].cost), pays = id => `{${COMMISSIONS[id].renown} renown}`, quest = id => `"${COMMISSIONS[id].name}"`;
const go = (spot, title, text) => ({ title, text, spot, move: () => ({ spot }), hint: `For this step, send the crew to ${SPOTS[spot].name}` });
// A step with `move` waits for that move (or any move `ok` accepts); the others only wait for Next. `at` lists what to point at; the first one on screen is used.
export const STEPS = [
  { title: 'Welcome to Floodmark', text: `You lead a house in a sinking city. Over ${ROUNDS} rounds you send crews to locations, collect adventurers and complete quests. The most victory points {renown} win. In this tutorial you play one round against ${RIVAL}, a bot.` },
  { title: 'What you own', at: ['.side .body .res'], text: 'Four kinds of adventurers: dockhands {dockhand}, smugglers {smuggler}, navigators {navigator} and scholars {scholar}. Then gold {gold} and victory points {renown}. You spend adventurers and gold on quests.' },
  { title: 'Your quests', at: ['.side .body .cdwrap'], text: `Quests are the main source of points. ${quest(FIRST)} costs ${cost(FIRST)} and pays ${pays(FIRST)}. You will complete it this round.` },
  { title: 'Your patron', at: ['.side .body .patron'], text: `Your patron is secret and pays at the end of the game: here {${PATRON_PER_COM} renown} for every Warfare or Piety quest you complete. ${quest(FIRST)} is a Warfare quest, so it counts.` },
  { ...go('dock', 'Send a crew', `You start with four crews and place one each turn. Click ${SPOTS.dock.name}, then "Send crew". It gives {2 dockhand}, half the dockhands ${quest(FIRST)} needs.`) },
  { ...go('purse', 'Take another quest', `${RIVAL} went to ${SPOTS.lamp.name}. A location holds one crew, so it is now closed to you until the next round. Send a crew to ${SPOTS.purse.name} in the Quest Hall: you take a quest and gain {2 gold}.`) },
  { title: 'Choose one that fits', at: [`.offers .cd:nth-child(2)`, '.now .cd:nth-of-type(2)'], text: `Take ${quest(WANTED)}. It is a Piety quest, so your patron pays for it too.`, move: S => ({ index: S.comRow.indexOf(WANTED) }), hint: `For this step, take ${quest(WANTED)}` },
  { ...go('q1', 'Play an intrigue card', `Intrigue cards, along the bottom, are played at Whisper Harbour. Send a crew to ${SPOTS.q1.name}. The berths fill in order, and a crew sent there is placed a second time at the end of the round.`) },
  { title: 'Pick the card', at: [`.hand [data-id="${CARD}"]`], text: `Play "${SCHEMES[CARD].name}". You gain {2 dockhand}, and a rival of your choice gains {1 dockhand}.`, move: () => ({ card: CARD }), hint: `For this step, play "${SCHEMES[CARD].name}"` },
  { title: 'Choose the rival', at: ['.now [data-a="target"]'], text: 'Choices like this one always appear in the panel on the right. There is only one rival here.', move: () => ({ target: 1 }), hint: 'Choose the rival in the panel' },
  { ...go('survey', 'Build a site', `You now hold {4 dockhand}. Next, build: send a crew to ${SPOTS.survey.name}. A site is a new location that everybody can use, and you get a share whenever a rival does.`) },
  { title: 'Choose a site and a space', build: true, text: 'Pick a site you can afford, then one of the dashed spaces on the map. The gold number is its price. A site gains {1 renown} for its builder in every round it stays unbuilt.', move: S => ({ index: S.siteRow.findIndex(id => buildCost(S, id, 0) <= S.players[0].res.gold), plot: 't3' }), ok: m => m.index !== undefined, hint: 'Choose a site, then a space' },
  { ...go('eel', 'The harbour crew returns', `All crews are placed, so your crew from the harbour goes out again. Send it to ${SPOTS.eel.name} for {2 smuggler}, the last thing ${quest(FIRST)} needs.`) },
  { title: 'Complete the quest', at: [`.now [data-id="${FIRST}"]`], text: `After each placement you may complete one quest you can pay for. Click ${quest(FIRST)} to score ${pays(FIRST)}.`, move: () => ({ card: FIRST }), hint: `Complete ${quest(FIRST)}` },
  { title: 'A new round', at: ['.trk.rounds', '.edge-rounds'], text: `All crews come home and every location is free again. The track shows the ${ROUNDS} rounds. From round ${EXTRA_CREW_ROUND} everybody has one more crew. ${SPOTS.bell.name} lets you go first in the next round.` },
  { title: 'Final scoring', at: ['.side .body .patron'], text: 'After the last round you score your victory points, what your patron pays, 1 for each adventurer left and 1 for every 2 gold. This box always shows your score so far.' },
  { title: 'That is the base game', last: true, text: `Two optional modules add more: ${MODULES.vaults.name}, and ${MODULES.market.name}, whose markers {marker} cost points at the end. "Rules" in the top bar explains everything. You can play this game on against an easy bot, or go back and create a room with bots or friends.` },
];

export function tutorial(name = 'Your house') {
  const t = { S: deal(name), i: 0, count: STEPS.length, free: false, turns: 0,
    get step() { return t.free ? null : STEPS[t.i]; },
    get mine() { return actor(t.S) === 0; },
    next() { if (t.step && !t.step.move && !t.step.last) t.i++; },
    playOn() { t.free = true; },
    again() { t.S = newGame([name, RIVAL], {}, Math.floor(Math.random() * 2 ** 31)); t.free = true; },
    // The learner's move. Returns why not, or null once it is played. The engine throws on an illegal move.
    play(m) {
      const s = t.step; if (s) { if (!s.move) return 'Read on and press Next first'; const want = s.move(t.S); if (!(s.ok ? s.ok(m) : JSON.stringify(m) === JSON.stringify(want))) return s.hint; }
      t.S = act(t.S, 0, m); if (s) t.i++; return null;
    },
    // One step for the rival: fixed during the lesson, a bot afterwards.
    rival() {
      const S = t.S, all = t.free ? null : moves(S), goes = RIVAL_GOES[t.turns];
      const m = t.free ? choose(S, 'easy') : S.pending ? all.find(x => x.skip) || all[0] : goes && !whyNot(S, 1, goes) ? { spot: goes } : all[0];
      if (!S.pending) t.turns++; t.S = act(S, 1, m);
    } };
  return t;
}
