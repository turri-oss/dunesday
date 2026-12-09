# Dunesday

A pixel-art downhill game: ski down an endless desert dune, dodge cacti, rocks,
skulls and tumbleweeds, grab coins and flags, and launch off ramps. Pick the
colour of your Santa hat on the title screen.

Everyone who opens the game with the same `?room=` in the address skis the same
slope and sees each other, e.g. `https://turri-oss.github.io/dunesday/?room=office-party&name=ANA`.

## Controls

| Key | Action |
| --- | --- |
| Arrows / A-D | Steer; on the title screen, pick the hat colour |
| Down / S | Go faster |
| Up / W | Brake |
| Space | Jump; start, retry |
| Enter / tap | Start, retry |

On a phone, tap the left or right half of the screen to steer.

## Running it

```sh
npm install
npm run dev
```

This starts the game at http://localhost:5173 and the multiplayer relay at
http://localhost:8787 on your own machine; no Cloudflare account is needed.
Open http://localhost:5173/?room=test in two browser windows to try
multiplayer. `npm run dev:web` starts the game alone.

| Address parameter | Meaning |
| --- | --- |
| `?room=CODE` | Join a room: 3–32 of `a-z`, `0-9` and `-` |
| `?name=NAME` | The name other players see |

## How it fits together

```
src/engine/        The game engine. No DOM or React: runs in the browser, Node and Cloudflare.
  game.ts          Game: the entry point. Runs, profiles, rooms and every skier to draw.
  run.ts           The rules for one player's run, advanced one tick at a time.
  slope.ts         Generates the slope from a seed.
  profile.ts       Player names and Santa hat colours.
  clock.ts         Turns real time into fixed 60-per-second ticks.
  net/             Rooms: the protocol, the WebSocket connection, other players' skiers.
src/config.ts      Hands the engine its settings: room, name, hat, relay address.
src/game/          The interface: drawing, sprites, effects, title and game-over screens.
src/components/    The React canvas that connects the interface to the engine.
worker/            The relay: a Cloudflare Worker with one Durable Object per room.
```

The interface knows nothing about multiplayer. It creates a `Game`, passes it
the controls and elapsed time, and draws `game.skiers()`; in single player that
list holds one skier, in a room it holds everyone.

- **The slope** is generated from a seed: object number *n* depends only on the
  seed and *n*. A room's seed comes from its code, so everyone in a room skis
  the same slope. Alone, each run gets a new seed.
- **Multiplayer**: each player's engine runs its own skier and sends its state
  about 15 times a second. The relay passes those states to the others in the
  room and stores nothing. The engine predicts and smooths the other skiers'
  movement between updates. Skiers pass through each other.

## Deploying

The game is published to GitHub Pages and the relay to Cloudflare, both by
GitHub Actions on pushes to `main`:

| Workflow | Needs |
| --- | --- |
| `pages.yml` | Pages enabled with "GitHub Actions" as the source. Repository variable `RELAY_URL`, e.g. `wss://dunesday-relay.example.workers.dev` (leave it out for single player only). |
| `relay.yml` | In the `production` environment, secrets `CLOUDFLARE_API_TOKEN` (permission "Workers Scripts: Edit") and `CLOUDFLARE_ACCOUNT_ID`. |

The relay accepts connections only from the pages listed in `ALLOWED_ORIGINS`
in `worker/wrangler.jsonc`. If you fork the project, change that to your own
Pages address and set your own `RELAY_URL`.

The relay limits rooms to 16 players and drops players who send oversized
messages or more than 40 messages a second.
