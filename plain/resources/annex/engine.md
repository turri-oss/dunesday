## :Implementation:
- Source layout: `src/engine/` (pure TypeScript, no DOM or React) with barrel `src/engine/index.ts`; Cloudflare Worker relay in `worker/src/index.ts` and `worker/src/room.ts` sharing `src/engine/net/protocol.ts` and `src/engine/profile.ts`.
- Tooling: TypeScript 7 (`strict: true`, `moduleResolution: "bundler"`, `noUnusedLocals`, `noUnusedParameters`), Vitest + `jsdom` (`npm test` / `npx vitest run`), static check `npx tsc -b`, relay check `npm run typecheck:relay`.

## simulation-primitives
- Slope constants: `SLOPE_W = 400`, `H = 240`, `PLAYER_SCREEN_Y = 70`, `START_LIVES = 3`, `TICK_RATE = 60`, `TICK_MS = 1000 / 60`.
- `rng(seed)`: mulberry32 (`a = (a + 0x6d2b79f5) >>> 0`; `t = Math.imul(t ^ (t >>> 15), t | 1)`; `t ^= t + Math.imul(t ^ (t >>> 7), t | 61)`; return `((t ^ (t >>> 14)) >>> 0) / 4294967296`).
- `mix(a, b)`: `h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35)`; `h = Math.imul(h ^ (h >>> 16), 0x7feb352d)`; `h = Math.imul(h ^ (h >>> 15), 0x846ca68b)`; return `(h ^ (h >>> 16)) >>> 0`.
- `hashString(s)`: FNV-1a 32-bit (`0x811c9dc5`, prime `0x01000193`, unsigned `>>> 0`).
- `randomSeed()`: `(Math.random() * 4294967296) >>> 0`.
- `FixedClock.advance(ms)`: clamps `ms` to `[0, 250]`, adds to accumulator, returns `Math.floor(acc / TICK_MS)` and subtracts `ticks * TICK_MS`.

## skier-profiles
- `HATS`: `red: '#d42a2a'`, `green: '#2fa84f'`, `blue: '#2a6fd4'`, `gold: '#f0b400'`, `purple: '#8e44ad'`, `pink: '#ff6fae'`, `black: '#2a2a2a'`.
- `DEFAULT_HAT = 'red'`, `DEFAULT_NAME = 'SKIER'`, `MAX_NAME_LENGTH = 10`.
- Custom hat regex: `/^#[0-9a-f]{6}$/i`; `sanitizeHat` lowercases custom hex, falls back to `'red'`.
- `randomHatColor(rand)`: HSL with `h = (((rand() % 1) + 1) % 1) * 360`, `s = 0.65 + rand() * 0.3`, `l = 0.38 + rand() * 0.2`, converted to `#rrggbb`.
- `randomSkierName(rand)`: `SKIER ${100 + (Math.floor(rand() * 900) % 900)}`.
- `sanitizeName(v, fallback)`: uppercase, strip `/[^A-Z0-9 -]/g`, trim, slice to 10 chars, fallback if empty.
- `nextHat(hat, step = 1)`: cycles `HAT_COLORS`; if `hat` is custom (not in `HAT_COLORS`), returns `HAT_COLORS[0]` for `step >= 0` else last preset.

## downhill-run-physics
- `BASE_SPEED = 2.6`.
- `createRun(seed, startX = SLOPE_W / 2 - 5)`: `player = { x: startX, y: PLAYER_SCREEN_Y, vx: 0, z: 0, vz: 0, dir: 'down', inv: 0 }`, `speed = 2.6`, `crashT = 0`, `lives = 3`, `score = 0`, `over = false`, `jumpHeld = true`.
- `distance(run)`: `run.player.y - PLAYER_SCREEN_Y`.
- Steering: `left` -> `vx -= 0.18`; `right` -> `vx += 0.18`; `vx *= 0.88`; `x` clamped to `[4, SLOPE_W - 15]`; `dir` is `'left'` if `vx < -0.5`, `'right'` if `vx > 0.5`, else `'down'`.
- Speed easing: `target = BASE_SPEED + distance(run) / 4000`; `speed += (target - speed) * 0.03`; decrement `inv` if `> 0`.
- Jump: if `input.jump && !run.jumpHeld && p.z === 0 && p.vz === 0`, set `p.vz = 1.9` and emit `{ type: 'jump', x: p.x + 5, y: p.y + 17, ramp: false }`.
- Jump physics (when `z > 0 || vz > 0`): `z += vz`, `vz -= 0.12`; when `z <= 0`, clamp `z = 0, vz = 0` and emit `{ type: 'land', x: p.x + 5, y: p.y + 17 }`.
- Crash recovery (when `crashT > 0`): `crashT--`, `speed = Math.max(0, speed - 0.05)`. When `crashT` reaches `0`: if `lives <= 0`, set `over = true`, emit `{ type: 'over', score: run.score }`, stop tick; else set `player.inv = 90`, `speed = BASE_SPEED`.
- Advance & score: `player.y += speed`; `score += speed * 0.1 * (player.z > 0 ? 2 : 1)`.

## wire-protocol-and-transport
- `PROTOCOL_VERSION = 4`, `MAX_MESSAGE_BYTES = 512`, `MAX_MESSAGES_PER_SECOND = 40`, `CLOSE_OUTDATED = 4004`, `CLOSE_POLICY = 1008`, `CLOSE_TOO_BIG = 1009`.
- Room code regex: `/^[a-z0-9-]{3,32}$/`.
- `sanitizeState` bounds: `run` `[0, 1e9]` (floored), `x` `[-50, 1000]`, `y` `[-1000, 1e9]`, `z` `[0, 500]`, `vx` `[-20, 20]`, `speed` `[0, 50]`, `score` `[0, 1e12]`, `lives` `[0, 9]` (floored), `dir` in `{0, 1, 2}`, booleans `crashed` and `over`.
- `WebSocketTransport`: `status` starts `'connecting'`, becomes `'online'` on `'welcome'` (resetting `retries = 0`), `'outdated'` on close code `4004`. Reconnect backoff: `Math.min(10_000, 500 * 2 ** retries++)` unless closed or `'outdated'`.
- `roomUrl(relayUrl, room)`: `${relayUrl.replace(/\/$/, '')}/rooms/${encodeURIComponent(room)}`.

## remote-skier-prediction
- `MAX_PREDICT_TICKS = 15`.
- When moving (`!s.crashed && !s.over`): `age = Math.min(15, tick - receivedTick)`, `tx = clamp(4, SLOPE_W - 15, s.x + (s.vx * (1 - 0.88 ** age)) / 0.12)`, `ty = s.y + s.speed * age`; else `tx = s.x, ty = s.y`.
- Snap when `shownRun !== s.run || Math.abs(r.y - ty) > 80`; then ease `r.x += (tx - r.x) * 0.3`, `r.y += (ty - r.y) * 0.3`, `r.z = s.z`, `r.dir = ['down', 'left', 'right'][s.dir]`.

## game-session-and-rooms
- `SEND_EVERY_TICKS = 4` (15 Hz at 60 Hz), `ACTIVE_PEER_TIMEOUT_TICKS = 180` (3 s).
- `startingX(slot, count)`: if `count <= 1`, `SLOPE_W / 2 - 5`; else `gap = Math.min(18, 240 / count)`, `offset = Math.round((slot - (count - 1) / 2) * gap)`, clamped to `[24, SLOPE_W - 35]`.
- On `start` message: `seed = clamp(1, 1_000_000_000, Math.floor(msg.seed))`, compute `startX` from `selfId` index in `msg.order`, call `start(seed, startX)`, immediately send initial `state` snapshot if online.

## multiplayer-room-relay
- HTTP router (`worker/src/index.ts`): `GET /` -> `200 "Dunesday relay\n"`; `/rooms/:code` (lowercased, validated) -> `404` if invalid, `426` if `Upgrade !== 'websocket'`, `403` if `Origin` not in comma-separated `env.ALLOWED_ORIGINS`, else route to `env.ROOMS.get(env.ROOMS.idFromName(code))`.
- `Room` Durable Object (`worker/src/room.ts`): WebSocket Hibernation API (`acceptWebSocket`, `serializeAttachment` with 8-char UUID `id`, `name`, `hat`, `host`, `joinedAt`).
- Rate limit: per-second window `Math.floor(Date.now() / 1000)`, max `40` messages/sec -> close `1008`; non-string or `> 512` bytes -> close `1009`; invalid JSON -> close `1008`; wrong `hello.v` -> close `4004`.
- Host promotion: first player to complete `hello` is host; on host disconnect, earliest remaining active socket (by `joinedAt`) becomes host and receives broadcast `{ t: 'host', hostId }`.
- Start seed: `1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 999_999_999)` with `order` = active socket ids sorted by `joinedAt`.
