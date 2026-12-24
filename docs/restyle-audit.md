# Restyle audit: game screen before the board restyle

Baseline for rule 4 of "Board restyle" in `CLAUDE.md`: nothing listed here may disappear. Use it after each restyle prompt to check that every element and action still exists.

The client is plain JavaScript with HTML template strings, no framework. Every component is a function in `public/app.js`; line numbers below refer to the file at commit `4f114d4`. State is the global `G` (game, from the server), `room` (seats, options) and local UI variables `tab`, `sel`, `site`, `mix`, `give`, `seedGood`, `cam`.

Actions are dispatched from `data-a` attributes through the `actions` table (`public/app.js:286`). `move(m)` sends `{ t: 'move', move: m }`; `send(o)` sends another message type.

## Screen frame

`render()` (`public/app.js:265`) builds the table once (`:269`) as a CSS grid with areas `bar`, `who`, `left`, `map`, `side`, `hand` (`public/style.css`, `.table`). At 1100px wide or less, or 480px high or less, the left column is hidden and its content moves into the side panel (`.narrow` / `.wide` classes).

## Components

| # | Component | Where | State read | Actions triggered |
|---|-----------|-------|------------|-------------------|
| 1 | Top bar | `render()` `public/app.js:271`, `.bar` | `G.round`, `G.rounds`, `G.step`, `EXTRA_CREW_ROUND`; turn clock from `ends` via `tick()` `:41` (`.clock`, turns crimson under 10 s) | `rules` (opens the rules dialog) |
| 2 | Player chips | `render()` `:277`, `.who` | `G.players[i].res.renown`, `G.players[i].crew`, `actor(G)`, `G.me`, `room.seats[i].online`, `room.seats[i].color`; pranks `name`, `spin`, `tiny`, `goose` via `nm()`/`piece()` | `tab` with `k=rivals` (opens the Players tab); active chip scrolled into view |
| 3 | Sites to build | `.lsites` `:279`; `siteRow()` `:216`; `siteCard()` `:172` | `G.siteRow`, `pend()?.type === 'build'`, `site`, `siteRenown(G, id)`, `SITES` | `site` with `i` (select or deselect a site while building). Narrow layout: also in the On offer tab (`:223`) and in the build prompt (`:197`) |
| 4 | Log and chat | `feedBox()` `:217`, `feed()` `:218`; two copies: left column, and side panel when `tab === 'log'` at narrow sizes | `G.log` (chat lines, round headers with `p === null`, actions); pranked names | Submit `.chat` form: `send({ t: 'chat', text })` (`:306`). New chat while no feed is visible raises a toast (`:58`) |
| 5 | Board (map) | `.map` / `.world` `:269`; `chart()` `:121`; `nodes()` `:154`; camera `applyCam()` `:94`, `zoomAt()` `:99`, `fit()` `:100`, `bindMap()` `:106` | `BOARDS`, `G.opts.market`, `G.opts.vaults`, `G.plots`, `cam`; pranks `fog`, `flip`, `wobble`, `grey`, `scrawl` as classes on `.table` (`:274`) | Drag to pan, two-finger pinch, wheel zoom; click after a drag is suppressed (`:117`). World is 2000 x `worldH()` units |
| 6 | Each location | `nodes()` `:162`, `button.node` | `SPOTS[id]` via `spotInfo(G, id)` (name, `ops`, `group`, `module`, `owner`, `toll`); `G.occ[id]` (pieces), `G.blocked` (closed), `G.stash`, `G.heap`, `G.pile` via `stashTag()` `:138`; `targetable(id)` `:137` (uses `pend()`, `whyNot()`, `seedGood`); `sel`; prank `eels` via `spotName()` | `spot` with `id`: during a pending choice sends `move({ spot })` or `move({ spot, good })`; otherwise toggles `sel`. When selected and legal, the floating `Send crew` / `Send the pilot` button (`:165`, `.sendit`) sends `place` = `move({ spot: sel })` |
| 6a | Location detail | `spotDetail()` `:212`, in the side panel prompt when `sel` is set | `spotInfo`, `whyNot`, `G.stash[sel]`, `inHarbour(s)`, `G.pilotDue`, owner and toll | `place` (Send crew / Send the pilot, disabled with reason), `unsel` (Back / Close) |
| 7 | Commission Hall | SVG frame and label in `chart()` `:132`-`:133`; locations `purse`, `stair`, `notice` (`shared/data.js:22`-`:24`); commission offer row `offerRow()` `:140` with `comCard()` `:171` | `G.comRow`, `pend()?.type === 'com'`, `COMMISSIONS` | Offer cards become buttons `index` with `i` -> `move({ index })` while choosing a commission. Locations as row 6 |
| 8 | Brackwater Market | `chart()` `side('market')` `:126`; locations `lender`, `crates`, `quay` (`shared/data.js:38`-`:40`); only when `G.opts.market` | `G.opts.market`, `BOARDS.market`, `MODULES.market.name` | Locations as row 6 |
| 9 | Drowned Vaults | `chart()` `side('vaults')` `:126`; locations `bellDive`, `wreck`, `salvors` (`shared/data.js:35`-`:37`); only when `G.opts.vaults` | `G.opts.vaults`, `BOARDS.vaults`, `MODULES.vaults.name` | Locations as row 6 |
| 10 | Whisper Harbour | Label in `chart()` `:133`; locations `q1`, `q2`, `q3` (North, Middle, South Berth, `shared/data.js:32`-`:34`) | As row 6, plus `harbour: true` | Locations as row 6 |
| 11 | Building spaces | `nodes()` `:159`-`:160`, `button.node.plot`; `shownPlots()` `:92`, `worldH()` `:93` | `PLOTS` (12 board spaces `t1`-`t4`, `w1`, `w2`, `e1`, `e2`, `s1`-`s4`, plus 24 overflow spaces `o1`-`o24` "Beyond the walls", shown one at a time once the board is full), `G.plots`, `pend()`, `site`, `buildCost()`, player gold | `plot` with `id` -> `move({ index: site, plot })`; toasts "Build here from the Surveyors' Office" and "Choose a site first". A built space renders as a location (row 6) with owner piece |
| 12 | Round track | `roundTrack()` `:142` | `G.round`, `G.rounds`, `EXTRA_CREW_ROUND`, `piece(G.me)`; tooltip text on the track | None. Past, current and future rounds styled; ruby on future rounds; "+1 crew" under the extra-crew round |
| 13 | Marker track | `penaltyTrack()` `:148`; only when `G.opts.market` | `markTotal(G)`, `markRate()`, `TRACK` (25), `EMPTY_TRACK` (10); label "Markers left/25"; tooltip | None. Nine spaces (-1 to -9 renown) with 1 + 8 x 3 marker icons, taken ones faded; current rate highlighted; final "-10 each, at once, when empty" space |
| 14 | Right panel | `.side` `:269`: prompt `.now` (`prompt()` `:180`, `spotDetail()` `:212`, `prankNote()` `:261`), tabs `.tabs` `:275`, tab body `.body` `body()` `:220` | `actor(G)`, `G.pending` (`pend()`), `G.pilotDue`, `G.recalling`, `G.winners`, `room.host`, `room.seats[a].online`, `mix`, `give`, `site`, `seedGood`, `supplyLeft()`, `canComplete()`; `.now.me` style on your turn | See below |
| 15 | Zoom buttons | `.zoom` `:269` | `cam` | `zin` (x1.35), `zout` (/1.35), `fit` |
| 16 | Schemes row | `.hand` `:280`, `schemeCard()` `:173` | `G.players[G.me].hand`, `pend()?.type` in `play` / `discard` (`.hand.pick` highlight and heading) | `scheme` with `id`: discard -> `move({ card })`; play on wide screens -> `move({ card })`; otherwise opens a dialog with `card` (Play scheme) and `close` |

### Right panel, prompt actions (`prompt()`)

1. Game over: heading with winners; `results` (See the scores); host only: `start` (Play again), `lobby` (Back to lobby).
2. Another player's turn: "Name is ..." from `WAIT`; offline notice; host only: `cover` (Play one step for them) -> `send({ t: 'cover' })`.
3. Your turn, no choice pending: Place a crew / Reassign a crew / Place the Harbour Pilot text, or `spotDetail()`.
4. Pending choices: `any` and `payAny` (stepper `mix` +/-, `ok`); `swap` (Give and Receive steppers, `ok`); `com` (commission cards, `index`); `play` and `discard` (point to the schemes row); `finish` (cards, `card`, optional `skip`); `build` (site list in narrow layout, `site`, `skip`); `steal`, `giveMark`, `stealScheme`, `summon`, `prank`, `duel` (player buttons, `target`); `block`, `retrieve`, `reassign`, `copy`, `plant`, `stash`, `claim` (pick a location on the map, optional `skip`); `choose` (`option`); `dropCom` (`card`); `seed` (good buttons `seed`, then a location).
5. `prankNote()`: "Pranked by ..." line explaining any visual prank on you.

### Right panel, tabs (`:275`)

The panel has three tabs at full width, and a fourth at narrow sizes:

1. `mine` "My house": resources row, supply left, marker note (market only), commissions in hand (completable ones highlighted), secret patron with current score, completed commissions.
2. `offers` "On offer": commissions on offer; at narrow sizes also sites to build.
3. `rivals` "Players": per player piece, name, house, online state, resources, crew left, scheme count, completed count, First Mate, Harbour Pilot, commissions in progress and completed.
4. `log` "Chat": only at 1100px wide or less (`.narrow`); shows the log and chat feed in the side panel.

All tabs trigger `tab` with `k`.

## Other elements on the game screen

1. Toast `#toast` (`toast()` `:46`): errors, reconnect notices, chat when the feed is hidden, build hints, invite link.
2. Dialog `#dlg`: results (`results()` `:227`, `close`), rules (`rules()` `:240`, includes the icon legend), scheme detail (`:295`).
3. Document title: "Your turn: " prefix (`:276`).
4. Prank classes on `.table` and on pieces (`spin`, `tiny`, `goose`, `grey`, `flip`, `fog`, `eels`, `wobble`, `scrawl`, `name`). Pranks only change what is drawn.
5. Commission cards and sites rendered in the tab body and the board inherit `.cd` only (rule 7).

## Out of scope of the restyle

Entry screen (`door()` `:70`) and lobby (`lobby()` `:78`) are not part of the game screen.

## Changes so far

### Stage layout

1. The left column is gone. "Sites to build" is in the drawer's On offer tab and in the build prompt. Log and chat are in the drawer's Chat tab, and new chat raises a toast while that tab is closed.
2. The right panel (prompt, tabs, body) is a temporary drawer on the right, below 900px wide a bottom sheet. "Hide panel" / "Show panel" in the top bar toggles it. A new choice for you opens it again.
3. The top bar and player chips share one row. The schemes row and the zoom buttons stay fixed to the window.
4. Group names Commission Hall, Whisper Harbour, Brackwater Market and Drowned Vaults are plaque and inset titles; the old SVG board is gone.
5. Building spaces: the 12 board spaces sit in two columns of six at the right. The 24 overflow spaces ("Beyond the walls") sit in rows along the bottom edge of the world.

### Location plaques
1. Each location is a plaque: crew socket (left), name bar, reward strip. The effect text that used to be on the board is now the reward icons; the full text is in the tooltip (hover, keyboard focus, long press) and in the button's accessible name.
2. Occupants are the pawn in the socket (owner colour plus shape); extra occupants show as small shapes in the socket corner. Things left on a location, the Harbour Pilot and a site's owner are tags above the plaque's top edge.
3. "Outlined in magenta" became "whose socket glows gold" in every prompt.

### Commission Hall and Whisper Harbour
1. Commission Hall is one plaque with pointed ends; its three spaces show the name small above the icons.
2. Whisper Harbour shows three numbered berth sockets (I, II, III) joined by gold links and one shared "Play" tab. Berth names are in each berth's tooltip and accessible name; each berth is still its own button.

### Commission cards and building spaces
1. Commission cards on offer share the plaque frame (parchment, ink edge, shadow).
2. An empty building space is a faint chalk outline over the map. Its words "Building space / Empty" (or "Beyond the walls") moved to its tooltip and accessible name: "Empty building space" (or "... beyond the walls").
3. A built site is a plaque with a grey stone frame, a crew socket and a strip in the owner's colour with the owner's shape. The "Owner" tag moved into that strip (owner's name in its tooltip and the plaque's accessible name).

### Tracks
1. Marker track: ten hex stone tiles (-1 to -10) in two interlocking columns, each holding its markers; a taken marker leaves an empty recess. The words "each, at once, when empty" on the last tile and the word "Markers" moved to tooltips; the count ("25/25") stays below the tiles.
2. Round track: eight stone tiles with engraved numbers, rubies on rounds still to come, the gold round marker on the current round. The "Rounds" label and the "+1 crew" badge sit just below the tiles.
3. Both tracks get a compact copy at the window edge whenever the board is panned or zoomed so that the track is not fully in view.

### HUD frame
1. Top bar: dark wood strip with a gold edge. Left: title and a gear button (opens Rules). Centre: one chip per rival (click shows that rival in the right column; the Players tab still lists everyone). Right: turn clock and the panel toggle.
2. Under the bar, a parchment ribbon repeats the current prompt heading, with a "1st" badge when you are first player.
3. Left column: your house (portrait, nameplate, renown, resources and markers on a banner in your colour, commission/scheme/completed stacks, crew medal). Right column: the rival playing now, or the one you chose.
4. "Round 1/8" moved from the top bar into your nameplate (it is also on the round track). "Extra crew from round 5" moved to that nameplate's tooltip (and stays on the round track as the "+1" badge). Your own chip ("Ada (you)") became the left column.
5. Bottom-right corner: zoom stack and the main action. "Send crew" sits there instead of floating under the selected plaque; it is grey until a legal location is selected, then green with a gold glow. A red "Back" appears beside it while a location is selected. The drawer keeps its own "Send crew" and "Back" buttons.

### Panels and drawers
1. One drawer host slides in from the left over the board (the board keeps its size). It has a parchment body, an ink edge, a dark title band and a close button, and closes on Escape or a click outside. Only one drawer is open at a time; tabs inside it switch between the four. The main action in the bottom-right corner is never under it.
2. Commissions and patron: opened from the card stacks in your column. Patron (secret) first, then commissions in hand (completable ones gold-rimmed with a "Ready" badge; your column shows "!" on the stack), then completed ones.
3. Sites to build: opened from the "View sites" tab under the Surveyors' Office plaque (looking never places a crew), and automatically when you must choose a site.
4. Log and chat: opened from the scroll button on the left edge, which shows the unread count. Each new line appears for a few seconds under the ribbon.
5. Supply, players and offers: opened from a rival chip. Holds the supply, the marker note, every player's details and the commissions on offer.
6. Schemes row: card tops peek from the bottom edge; a card rises on hover, focus or tap. When a scheme must be played or discarded, all cards rise with gold rims and the board makes room so the round track stays clear. The white strip is gone.
7. Prompt card: the old side-panel prompt now appears in the right-hand column while it asks something (buttons, cards, a location's details), replacing the rival column; otherwise its heading and text are in the ribbon.

### Audit comparison (components 1 to 16 above)
1. Top bar: round in your nameplate and on the round track; clock and panel toggle at the right; Rules behind the gear. Reachable.
2. Player chips: rival chips in the top bar; your own chip became the left column. The old chip action (Players tab) is now the Supply, players and offers drawer. Reachable.
3. Sites to build: Sites drawer. Reachable.
4. Log and chat: Log drawer, chat form included. Reachable.
5, 6, 6a, 7 to 13: on the board; location details in the prompt card with Send crew and Back, also in the corner. Reachable.
14. Right panel: prompt in the prompt card; tabs became the four drawers. "My house" resources are in your column and in the players list. Reachable.
15. Zoom buttons: bottom-right corner. Reachable.
16. Schemes row: bottom edge. Reachable.
Nothing found unreachable.

### Motion
1. A pawn drops onto its socket and settles (320 ms). Gold, adventurers and renown gained fly from the location to the player's column, and the number counts up (380 ms flight, 300 ms count). A marker flies from its tile on the marker track to the player's marker cell. At a new round the gold round marker slides to the next tile (400 ms). Drawers slide (260 ms); scheme cards rise (180 ms).
2. All of it starts after the new state is drawn and uses no pointer events, so clicks are never delayed and the game's timing is unchanged. Durations are tokens in `public/theme/tokens.css`.
3. Under reduced motion: no flights, drops, slides or transitions.

### Final check
1. The temporary /style-preview page, its files and its server alias are removed. Unused rules removed: the market and vault plate kinds, the old schemes-row, chip and side-panel colours, and the `.inset .ttl` selector. The lobby keeps its original look.
2. Commission card body text and long scheme names may be shortened on the board at small sizes; the full text is in the drawers and on the raised card.

### UX revision (after review)
1. One symbol set everywhere: board, HUD and text all use the game's own symbols (cubes, the square coin, the Q commission card, the I scheme card, the skull marker). The theme's separate pawn, coin and gem icons are no longer used for resources.
2. "Renown" is shown as "Victory points" (display only; state, messages and data keep `renown`).
3. Panel layout restored: sites to build and the log/chat on the left; the right panel holds the current prompt and its buttons, then tabs for your house, one per other player (their commissions in hand and completed), and the offer. Under 1500px wide the left column folds into "Sites" and "Chat" tabs in the right panel.
4. Send crew sits under the chosen location again, as well as in the prompt. Rules is a labelled button in the top bar.
5. Removed with the layout change: the player columns, the drawer title band, the log edge button and its flash line, the status ribbon, the View sites tab and the corner action buttons. Their content is in the panels above.
6. Cards (commissions, schemes, sites) share a wood-and-gold rim with a coloured band for the kind: red commissions, gold schemes, stone sites.
