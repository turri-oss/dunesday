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
  main.tsx, App.tsx, index.css, vite-env.d.ts  # React root (mounts optional `./mp_ui` if present, else `GameCanvas`)
  sp_engine/                 # Pure TS singleplayer engine (no DOM, React, or networking)
    index.ts                 # Public singleplayer engine barrel export
    game.ts                  # Base `Game`: runs, profiles, fixed clock, `start()`, `advance()`, `tick()`, `skiers()`
    run.ts                   # Single-player tick simulation (steering, speed, jumps, crashes, score, lives)
    rng.ts                   # `mulberry32` PRNG, `mix`, `hashString`, `randomSeed`
    clock.ts                 # `FixedClock` converting elapsed ms into 60 Hz ticks
    profile.ts               # `HATS`, `DEFAULT_HAT` (`red`), `randomHatColor`, `randomSkierName`, `sanitizeName`, `nextHat`
    constants.ts, types.ts   # Engine dimensions (`SLOPE_W = 400`, `H = 240`), skier/run types
  sp_ui/                     # Standalone singleplayer 2D Canvas UI (depends on `src/sp_engine/`)
    index.ts                 # Public singleplayer UI barrel export
    sprites.ts               # Skier, Santa hat (`hatSprite`), and HUD life pixel-art sprites
    screen.ts                # `Screen` phase (`'title' | 'play'`), `dunesdayBest`, `Effects`, and `./world/*/index.ts` loader
    render.ts                # DPR-scaled pixel-art renderer, camera centering, HUD, title & game-over views
    effects.ts, constants.ts # Particle bursts, announcement banners, dune shading, desert colour palette
    hooks/
      useControls.ts         # Window keyboard (`Arrows`/`A-D`, `Space`, `Enter`, `R`), half-screen touch steering & double-tap jump
      useAnimationFrame.ts   # `requestAnimationFrame` loop hook
    components/
      GameCanvas.tsx, .css   # Full-viewport `<canvas>` (`touch-action: none`), animation & input wiring
    world/                   # Self-contained, zero-dependency world modules (auto-discovered by `screen.ts`; any/all safe to delete)
      cactus/                # Stationary saguaro cactus hazard (`Cacti`)
      coin/                  # Bobbing gold coin pickup (`Coins`, +50 pts)
      flag/                  # Latverian banner flag pickup (`Flags`, +200 pts)
      ramp/                  # Wooden launch ramp (`Ramps`, high-altitude jump)
      rock/                  # Stationary desert boulder hazard (`Rocks`)
      sandworm/              # Rumbling wormsign & lethal erupting sandworm (`Sandworms`)
      skull/                 # Shattering bleached desert skull hazard (`Skulls`)
      snowfall/              # Drifting desert snowfall overlay (`Snowfall`)
      tracks/                # Dual carved sand ski tracks behind grounded skiers (`SkiTracks`)
      tumbleweed/            # Sideways-rolling, bouncing tumbleweed hazard (`Tumbleweeds`)
  mp_engine/                 # Pure TS multiplayer engine (no DOM/React; extends `src/sp_engine/Game`)
    index.ts                 # Public multiplayer engine barrel export
    roomGame.ts              # `RoomGame extends Game`: room transport, host/guest sync start, remote `skiers()`
    protocol.ts              # Shared client/relay protocol v4, room-code regex, limits, state sanitizers
    transport.ts             # `Transport` interface & auto-reconnecting `WebSocketTransport`
    remote.ts                # `RemoteSkiers` dead-reckoning prediction & smoothing between 15 Hz snapshots
worker/
  wrangler.jsonc             # Cloudflare Worker & `Room` Durable Object config (`ALLOWED_ORIGINS`)
  tsconfig.json              # Worker TypeScript config (shares `src/mp_engine/protocol.ts` and `src/sp_engine/profile.ts`)
  src/
    index.ts                 # Validates `/rooms/:code`, `Upgrade: websocket`, `Origin`, routes to Durable Object
    room.ts                  # `Room` Durable Object (WebSocket Hibernation API, host tracking, sync start, rate limits)
scripts/
  deploy-pages.sh            # Builds `dist/` and pushes to `gh-pages`
```

## Key Domain & Protocol Facts

- **Optional plug-in folders (`import.meta.glob`)**:
  - `src/sp_ui/world/*/` holds 10 standalone, zero-dependency world modules (`cactus`, `coin`, `flag`, `ramp`, `rock`, `sandworm`, `skull`, `snowfall`, `tracks`, `tumbleweed`); `src/sp_ui/screen.ts` auto-loads `./world/*/index.ts` via a single `import.meta.glob` without naming individual modules, so deleting any subset (or all of `src/sp_ui/world/`) leaves the game fully functional.
  - `src/App.tsx` loads `./mp_ui/index.ts` (`MultiplayerGame`) via `import.meta.glob` when a multiplayer UI folder is present, falling back to singleplayer `GameCanvas`.
- **Shared seeded slope & host-started rooms**: In `RoomGame` / `worker`, the player who creates/first joins a room is the host (automatically promoted to the next earliest player if the host leaves). Only the host can start a round (`{ t: 'start' }`), causing the relay to broadcast `{ t: 'start', seed, order }` so every player in the room launches simultaneously side-by-side on the same seeded slope without mid-run pop-in. Skiers pass through one another without player-to-player collision.
- **Room codes & URLs**: Valid room codes match `/^[a-z0-9-]{3,32}$/` (normalized to lowercase). Shareable room links have the canonical form `<origin><pathname>?room=<roomCode>` (excluding local query params like `?name=`).
- **Santa hats & profiles**: `HATS` defines 7 ordered preset colours (`red`, `green`, `blue`, `gold`, `purple`, `pink`, `black`), defaulting to `red` (`DEFAULT_HAT`), and `randomHatColor()` generates vivid custom `#rrggbb` Santa hat colours (triggered via `R` or tapping/clicking `RANDOM HAT` on the title screen). `Game.setProfile({ hat, name })` updates the local profile and immediately sends `{ t: 'profile', name, hat }` when connected.
- **Wire protocol (`src/mp_engine/protocol.ts`)**:
  - `PROTOCOL_VERSION = 4`, WebSocket URL `<relayUrl>/rooms/<roomCode>`.
  - Limits: outdated protocol closes with `4004`, `MAX_MESSAGE_BYTES = 512` (`1009`), `MAX_MESSAGES_PER_SECOND = 40` (`1008`). Rooms allow any number of players.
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

## Capture Guidance (Fast Best-Effort Demo Mode)

Whenever running `/capture` on Dunesday (whole codebase or a piece), treat it as a **live demo** and optimise for speed and clarity:

- **Provide info upfront**: Right as you start (alongside your first `capture_progress` call), post a brief upfront overview in the chat summarizing what you are capturing, the module(s) and functional specs you plan to write, and key assumptions.
- **Make a quick best-first-guess pass (never pause to ask)**: Do not call `ask_user` during capture. Infer a clean user-level draft directly from the codebase map, the repository map & domain facts in this `AGENTS.md`, and only the key entry-point files you actually need to inspect.
- **Work directly without sub-agents**: Do not spawn `subagent` writers, helpers, or shell runners - this codebase is small enough to draft directly in a fraction of the time.
- **Start background testing scripts immediately**: Write and `parse` the first `.plain` module right away so `implement-unit-testing-script` and `implement-conformance-testing-script` run in the background in parallel while you finish any remaining files and `report.md`.
- **Skip slow verification sweeps**: Skip running scenarios against an isolated copy of the original codebase and skip exhaustive `capture_coverage` sweeps. Record in `report.md` that this was a quick best-effort demo pass and note any inferred details or deferred areas.
