# Floodmark

An original online worker-placement game for 2 to 5 players, or 6 with a module (the expansion). One Node.js process serves the page, runs the rules and saves games to SQLite. There are no accounts: players join with a four-letter room code. Free seats can go to bots, and a tutorial teaches new players.

## Run locally

Needs Node.js 22.13 or newer.

```bash
npm install
```

```bash
npm start
```

Open http://localhost:3000. Run the tests with `npm test`.

## Deploy on Railway

1. Create a project from this GitHub repository. `railway.json` supplies the start command and health check.
2. Add a volume to the service, for example mounted at `/data`. Games are saved there; without a volume they are lost on every redeploy.
3. In the service's networking settings, generate a public domain.

Keep the service at one replica, because live rooms are held in memory.

## Playing alone

- **Tutorial**: "Play the tutorial" on the start screen, or `/?tutorial`. It plays one guided round in the browser, without a room, and can be played on against an easy bot.
- **Bots**: in the lobby the host adds bots and sets each one to Easy, Medium or Hard. They see only what a player in their seat would see. They pause while nobody is connected.

## Things to know

- A player's seat is stored in their browser. Reopening the invite link in the same browser resumes it; another device cannot.
- If somebody disconnects on their turn, the host can play one simple step for them.
- Rooms untouched for 14 days are deleted.
- A game saved under an older rules version is dropped when its room is next opened; the players return to the lobby and keep their seats.

- Room options (modules, sixth seat, long game, serious mode, pranks, turn timer) and each player's piece are chosen in the lobby. The host sets the options.
- With a turn timer, the server finishes a turn that runs out. The clock stops while nobody is connected.

## Code

- `shared/data.js`: every location, card and patron. Card text is generated from the effect lists.
- `shared/engine.js`: the rules, with no input or output of their own.
- `shared/bot.js`: how bots choose their moves. The three difficulties are the settings in `LEVELS`.
- `shared/tutorial.js`: the tutorial's cards and steps; `public/coach.js` shows them.
- `server/index.js`: static files, rooms, WebSockets, bots' turns and saving. `BOT_MS` sets the pause before a bot moves (1100).
- `public/`: the browser client. Fonts are under the SIL Open Font License.
