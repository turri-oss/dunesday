# AGENTS.md — Dunesday

Dunesday is a pixel-art endless downhill desert skiing web game with real-time multiplayer rooms and customizable Santa hats.

## Tech Stack & Tooling

- **Web client**: TypeScript 7 (`strict: true`, `moduleResolution: "bundler"`, `noUnusedLocals`, `noUnusedParameters`), React 19, Vite 8 (`base: './'` for sub-path hosting such as GitHub Pages).
- **Multiplayer relay**: Cloudflare Workers with SQLite-backed hibernating Durable Objects (`wrangler` 4, `worker/wrangler.jsonc`).
- **Static checks**: `npx tsc -b` checks `tsconfig.json` (`src/` and `vite.config.ts`). There is **no** ESLint or Prettier configured in this repository.
  - `worker/tsconfig.json` depends on `worker/worker-configuration.d.ts`, which is gitignored and generated via `npm run types:relay` (`wrangler types`); use `npm run typecheck:relay` when checking Worker types specifically.
- **Unit tests**: Vitest + `jsdom` (`npm test` / `npx vitest run`), with tests colocated as `src/**/*.test.ts` and `src/**/*.test.tsx`. Import Vitest helpers (`describe`, `it`, `expect`, `vi`) explicitly so `npx tsc -b` passes without global test ambient types.

## Repository Map

```text
.env.development             # Sets VITE_RELAY_URL=ws://localhost:8787 for `npm run dev`
package.json                 # Scripts & dependencies for web app, Vitest, and Wrangler relay
tsconfig.json                # TypeScript config for `src/` and `vite.config.ts`
vite.config.ts               # Vite config (`base: './'`, `@vitejs/plugin-react`)
src/
  main.tsx, App.tsx, index.css   # React root mounting `GameCanvas`
  config.ts                  # URL params (`?room=`, `?name=`), `localStorage` (`dunesdayHat`), relay URL
  engine/                    # Pure TS game engine (no DOM or React; runs in browser, Node, Worker)
    index.ts                 # Public engine barrel export
    game.ts                  # `Game`: runs, profiles, fixed clock, room transport, `skiers()`
    run.ts                   # Single-player tick simulation (steering, speed, jumps, crashes, score, lives)
    slope.ts                 # Deterministic chunked obstacle/coin/ramp/flag generation from a 32-bit seed
    rng.ts                   # `mulberry32` PRNG, `mix`, `hashString` (FNV-1a room-code -> slope seed)
    clock.ts                 # `FixedClock` converting elapsed ms into 60 Hz ticks
    profile.ts               # `HATS` (7 colours), `HAT_COLORS`, `DEFAULT_HAT`, `sanitizeName`, `nextHat`
    constants.ts, types.ts   # Engine dimensions (`SLOPE_W = 180`, `H = 240`), object hitboxes, types
    net/
      protocol.ts            # Shared client/relay protocol v3, room-code regex, limits, state sanitizers
      transport.ts           # `Transport` interface & auto-reconnecting `WebSocketTransport`
      remote.ts              # `RemoteSkiers` dead-reckoning prediction & smoothing between 15 Hz snapshots
  game/                      # 2D Canvas presentation layer
    sprites.ts               # ASCII pixel-art sprite definitions & cached `hatSprite(hex)` generator
    screen.ts                # `Screen` phase (`'title' | 'play'`), `dunesdayBest` storage, `Effects`
    render.ts                # DPR-scaled pixel-art renderer, camera centering, HUD, title & game-over views
    effects.ts, constants.ts # Ski trails, particle bursts, dune shading, desert colour palette
  components/
    GameCanvas.tsx, .css     # Full-viewport `<canvas>` (`touch-action: none`), animation & input wiring
  hooks/
    useControls.ts           # Window keyboard (`Arrows`/`WASD`, `Space`, `Enter`) & half-screen touch steering
    useAnimationFrame.ts     # `requestAnimationFrame` loop hook
worker/
  wrangler.jsonc             # Cloudflare Worker & `Room` Durable Object config (`ALLOWED_ORIGINS`)
  tsconfig.json              # Worker TypeScript config (shares `protocol.ts` and `profile.ts` from `src/engine/`)
  src/
    index.ts                 # Validates `/rooms/:code`, `Upgrade: websocket`, `Origin`, routes to Durable Object
    room.ts                  # `Room` Durable Object (WebSocket Hibernation API, stateless broadcast, rate limits)
scripts/
  deploy-pages.sh            # Builds `dist/` and pushes to `gh-pages`
```

## Key Domain & Protocol Facts

- **Shared seeded slope**: In a room, `Game.start()` seeds the slope with `hashString(room)` so every player in the room encounters identical obstacles; in solo mode each run uses `randomSeed()`. Skiers pass through one another without player-to-player collision.
- **Room codes & URLs**: Valid room codes match `/^[a-z0-9-]{3,32}$/` (normalized to lowercase). Shareable room links have the canonical form `<origin><pathname>?room=<roomCode>` (excluding local query params like `?name=`).
- **Santa hats & profiles**: `HATS` defines 7 ordered colours (`red`, `green`, `blue`, `gold`, `purple`, `pink`, `black`), persisted in `localStorage` under `dunesdayHat`. `Game.setProfile({ hat, name })` updates the local profile and immediately sends `{ t: 'profile', name, hat }` when connected.
- **Wire protocol (`src/engine/net/protocol.ts`)**:
  - `PROTOCOL_VERSION = 3`, WebSocket URL `<relayUrl>/rooms/<roomCode>`.
  - Limits: `MAX_PLAYERS_PER_ROOM = 16` (closes with `4003`), outdated protocol closes with `4004`, `MAX_MESSAGE_BYTES = 512` (`1009`), `MAX_MESSAGES_PER_SECOND = 40` (`1008`).
  - Local skier state is broadcast every 4 ticks (`15 Hz` at `60 Hz` tick rate).
- **Canvas vs. HTML overlay input**: `useControls` listens to `keydown` on `window` (`Space` jumps/starts, `Enter` starts/retries, `ArrowLeft`/`ArrowRight`/`a`/`d` steer or cycle hats on the title screen) and `touchstart` on the canvas element. Any HTML overlay control added over the canvas must stop pointer/touch event propagation from reaching `<canvas>` and blur interactive buttons after click so `Space` and `Enter` do not re-activate focused buttons during gameplay.

## Running & Launching

To run the full game with multiplayer locally (no Cloudflare account required):

```sh
npm run dev
```

- **Web client**: `http://localhost:5173` (`npm run dev:web` alone)
- **WebSocket relay**: `http://localhost:8787` / `ws://localhost:8787` (`npm run dev:relay` alone; `.env.development` sets `VITE_RELAY_URL=ws://localhost:8787`)
- **Origin allowlist**: `worker/src/index.ts` checks the `Origin` header against `ALLOWED_ORIGINS` (permitting `http://localhost:<port>` and `http://127.0.0.1:<port>` when localhost is allowed in dev).

Other common commands:

```sh
npm test                  # Run Vitest unit tests once (`vitest run`)
npx tsc -b                # Type-check web client & tests
npm run build             # Type-check and build production bundle into `dist/`
npm run typecheck:relay   # Generate Wrangler types and type-check `worker/`
```
