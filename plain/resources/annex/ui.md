## :Implementation:
- Source layout: `src/ui/` (barrel `src/ui/index.ts`), `src/ui/world/*/index.ts` (10 zero-dependency modules auto-discovered by `import.meta.glob('./world/*/index.ts', { eager: true })` in `src/ui/screen.ts`), and React 19 shell `src/main.tsx` + `src/App.tsx` + `src/index.css` + `src/ui/components/GameCanvas.css`.
- Static assets / CSS already in `plain/base/` (`src/index.css`, `src/ui/components/GameCanvas.css`, `index.html`).

## visual-effects-and-sprites
- `COLORS`: `sand: '#e8c27a'`, `duneShade: '#d9ad5c'`, `trail: '#b8873d'`, `trailEdge: '#f2d28b'`, `snow: '#fffafa'`, `cloak: '#2f6b2a'`, `gold: '#ffd23f'`, `glow: '#7cfc00'`, `red: '#c0392b'`, `metal: '#5c636b'`, `sun: '#ffef9a'`.
- `CRASH_LINES`: `['DOOM IS... INCONVENIENCED', 'CURSE YOU, SAND!', 'IMPOSSIBLE!']`.
- `Effects`: `DUNE_MARGIN = 300`, `SPAN_W = 1000`, `DUNE_COUNT = 250`, dune `x` in `[-300, 700]`, `y` in `[0, 240]`, `w` in `[10, 30]`.
- `reset()` clears particles, recreates dunes, announces `'DOOM DESCENDS!'` for `90` ticks.
- `burst(x, y, col, n = 12)`: `vx = (rand - 0.5) * 2.5`, `vy = (rand - 0.8) * 2`, `life = 30 + rand * 20`.
- `handle(events)`: `jump` with `ramp: true` -> `say('AIR DOOM!', 40)`, else `burst(x, y, COLORS.duneShade, 4)`; `land` -> `burst(x, y, COLORS.duneShade, 6)`; `crash` -> `burst(x, y, COLORS.cloak, 14)` + random `CRASH_LINES` for `60` ticks.
- `tick(cameraDy)`: decrements `msgT`; dunes move `y -= cameraDy` (wrapping `< -5` to `H + 5` with new random `x`); particles move `x += vx`, `y += vy + cameraDy`, `vy += 0.08`, `life--`, filtered `life > 0`.

## screen-controller
- `BEST_SCORE_KEY = 'dunesdayBest'`; loaded from `localStorage` as `Number(...) || 0`, updated on `'over'` event when `score > best`.
- `tap(dx, y)`: on `'title'` phase, if `Math.abs(dx) <= 38 && y >= 90 && y <= 156`, calls `randomizeHat()` and returns `false`; otherwise delegates to `this.action()`.
- `key(key)`: on `'title'` phase, `'r'`/`'R'` calls `randomizeHat()`; `'ArrowLeft'`/`'a'` cycles hat `-1`, `'ArrowRight'`/`'d'` cycles hat `+1`.
- Player hitbox: `{ x: p.x + 2, y: p.y + 10, w: 7, h: 8 }`; peer hitboxes use the same offsets with `down = s.crashed || s.over`.
- Outcome handling: `score` adds points; `launch` sets `p.vz`; `crash` decrements `lives`, sets `crashT = 60`, `p.vx = 0`, bursts `14` `COLORS.cloak` particles at `(p.x + 5, p.y + 10)` and announces random `CRASH_LINES` for `60` ticks; `devour` adds `targetId` to `hiddenSkiers` and for `'self'` sets `lives = 0`, `speed = 0`, `crashT = 45`, `p.vx = 0`.
- Grounded flag passed to `recordSkier`: `!s.crashed && !s.over && !isSkierHidden(s) && s.z === 0`.

## canvas-renderer
- Canvas scaling: `scale = ctx.canvas.height / H`, `ctx.setTransform(scale, 0, 0, scale, 0, 0)`, `ctx.imageSmoothingEnabled = false`, `view.w = ctx.canvas.width / scale`.
- `viewX`: if `w >= SLOPE_W` -> `Math.round((SLOPE_W - w) / 2)`, else `Math.round(clamp(0, SLOPE_W - w, (run ? run.player.x + 5 : SLOPE_W / 2) - w / 2))`.
- Text helper: `ctx.font = "bold ${size}px ui-monospace, 'SF Mono', Menlo, Consolas, monospace"`, default `'alphabetic'` `textBaseline` (never `'middle'`), `textAlign`, `#000` drop shadow at `(x + 0.7, y + 0.7)` then `col` at `(x, y)`.
- `isTouchDevice()`: `window.matchMedia?.('(pointer: coarse)').matches`.
- `blink(a, b)`: `((Date.now() / 400) | 0) % 2 ? a : b`.
- `drawBackground`: fills `COLORS.sand` over `(0, 0, view.w, H)`; translates `-view.x`; draws two-row `COLORS.duneShade` streaks `(floor(d.x), floor(d.y), floor(d.w), 1)` + `(floor(d.x + 3), floor(d.y) + 1, floor(d.w - 6), 1)`; in `'play'` phase shades outside `[0, SLOPE_W]` with `'rgba(120,70,20,0.18)'`.
- `drawTitle`:
  - Sun: `COLORS.sun` circle at `(W/2 + 50, 32)`, radius `14`.
  - `'DUNESDAY'` at `(W/2, 66)`, `COLORS.cloak`, `18px`.
  - Subtitle default: `'Doom Skis the Desert'` at `(W/2, 83)`, `COLORS.metal`, `8px`.
  - 2x skier preview: `down` at `(W/2 - 11, 98, 22, 36)` + `hatSprite(hatColor)` at `(W/2 - 11, 98 + HAT_OFFSET_Y * 2, 22, 8)`.
  - `'RANDOM HAT'` pill: `bx = Math.round(W/2 - 33)`, `'rgba(0,0,0,0.45)'` rect `(bx, 140, 66, 13)`, `#fff` rect `(bx + 4, 143, 7, 7)`, `hatColor` rect `(bx + 5, 144, 5, 5)`, `'RANDOM HAT'` at `(W/2 + 5, 149)`, `#fff`, `6.5px`.
  - Hints (`#fff`, `7px`): touch -> `'TAP L / R to steer'` at `169`, `'DOUBLE-TAP to jump'` at `182`; desktop -> `'ARROWS / A-D steer'` at `169`, `'SPACE jump  R random hat'` at `182`.
  - Start prompt default at `(W/2, 205)`, `8px`: touch `'TAP to start'`, desktop `'SPACE / TAP to start'`, `COLORS.gold` blinking to `#fff`.
  - Footer default at `(W/2, 228)`, `7px`: `'BEST ' + (screen.best | 0)`, `#fff`.
- `drawSkier`: shadow `'rgba(80,50,20,0.35)'` at `(x + 1, y + 16, 9, 2)`; skips draw when `inv > 0 && (inv >> 2) % 2`; `top = Math.round(y - s.z)`; crashed/over draws `crash` at `(x, top + 7)` and knocked-off hat at `(x + 8, top + 15)`; upright draws `sprites[s.dir]` at `(x, top)` and hat at `(x, top + HAT_OFFSET_Y)`; remote skier name at `(x + 5, top - 5)`, `#fff`, `6px`.
- `drawScene`: draws ground, then painter's-order sorted world drawables + visible skiers (`y = s.y + 18 + (s.self ? 0.5 : 0)`, culled if `sy < -30 || sy > H + 10`), then `1x1` particles at `(q.x | 0, (q.y - cam) | 0)`.
- `drawHud`: `'rgba(255,200,120,0.15)'` heat-haze bar `(0, 0, W, 14)`; `'SCORE ' + (run.score | 0)` at `(3, 10)` left `#fff` `8px`; `(camera / 10 | 0) + 'm'` at `(W - 3, 10)` right `#fff` `8px`; `life` sprites at `(3 + i * 8, 15)`; announcement `fx.msg` at `(W/2, 120)`, `COLORS.glow`, `8px`.
- `drawGameOver`: `'rgba(0,0,0,0.6)'` band `(0, 80, W, 80)`; `'DOOM HAS FALLEN'` at `(W/2, 105)`, `COLORS.red`, `11px`; `'SCORE ' + (run.score | 0) + '   BEST ' + (screen.best | 0)` at `(W/2, 125)`, `#fff`, `8px`; retry prompt default `'SPACE / TAP to retry'` at `(W/2, 145)`, `COLORS.gold`, `8px`.

## controls-and-game-canvas
- `useControls`: blocks default on `ArrowLeft`, `ArrowRight`, `' '`; ignores key events when target is `HTMLInputElement` or `HTMLTextAreaElement`; `Space`/`Enter` triggers `onAction()`; non-repeat other keys call `onKey(e.key)`.
- Touch: `TAP_MAX_MS = 250`, `TAP_SLOP_PX = 24`, `DOUBLE_TAP_MS = 300`, `DOUBLE_TAP_PX = 64`; non-passive `touchstart`/`touchmove` with `preventDefault()`; left/right half steers; double-tap sets one-tick `touchJump`; `mousedown` (button 0) calls `onAction(gamePoint)`.
- `GameCanvas`: renders `<div className="game-stage"><canvas ref={canvasRef} className="game-canvas" />...{children}</div>`, resizes canvas backing store to `Math.round(rect * dpr)` via `ResizeObserver`.
- Game-over webinar card (shown when `phase === 'play' && game.run?.over`):
  - `<div className="game-over-invite-slot"><a className="game-over-invite" href={WEBINAR_URL} target="_blank" rel="noopener noreferrer">` (stopping `pointerDown`, `mouseDown`, `touchStart`, `click` propagation and blurring on click)
  - `<span className="game-over-invite-kicker">ONLINE WEBINAR</span>`
  - `<span className="game-over-invite-text">Watch this game get deleted and regenerated into a multiplayer game.</span>`
  - `<span className="game-over-invite-cta">JOIN THE WEBINAR →</span>`

## world-hazards
- Shared seeded-spawn formula (`TUNED_WIDTH = 160`, `fieldWidth = 400`, `viewHeight = 240`): `mean = (Math.max(11, 25 - dist / 600) * 160) / (fieldWidth * DENSITY_SHARE)`, `gap = mean * (0.5 + rand())`, `x = 6 + rand() * (fieldWidth - 20)`, `y = dist + viewHeight + 10`, cull `y <= cameraY - 20`, hitbox `{ x: item.x + 1, y: item.y + h - 4, w: w - 2, h: 4 }`, `CLEAR_Z = 6`.
- `cactus`: `SEED_SALT = 0x243f6a88`, `DENSITY_SHARE = 0.3`, initial `nextDist = 4 + rand * 28`, stationary.
- `rock`: `SEED_SALT = 0x85a308d3`, `DENSITY_SHARE = 0.2`, initial `nextDist = 6 + rand * 40`, stationary.
- `skull`: `SEED_SALT = 0x13198a2e`, `DENSITY_SHARE = 0.11`, initial `nextDist = 10 + rand * 75`, shatters (removed) on hit.
- `tumbleweed`: `SEED_SALT = 0x03707344`, `DENSITY_SHARE = 0.13`, initial `nextDist = 8 + rand * 65`, `vx = ±(0.4 + rand * 0.6)`, bounces at `x < 0 || x > fieldWidth - 8`, draws at `Math.round(o.y - cameraY) - Math.abs(Math.sin(o.t / 8) * 3)`, shatters on hit.

## world-pickups-and-ramps
- `coin`: `SEED_SALT = 0xa4093822`, `DENSITY_SHARE = 0.16`, initial `nextDist = 6 + rand * 50`, `COIN_POINTS = 50`, `COIN_COLOR = '#ffd23f'`, bob offset `Math.round(Math.sin(c.t / 6))`, emits `score(50)` + `burst(x + 2, y + 2, '#ffd23f', 8)`.
- `flag`: `SEED_SALT = 0x082efa98`, `DENSITY_SHARE = 0.04`, initial `nextDist = 25 + rand * 200`, `FLAG_POINTS = 200`, `FLAG_LINE = 'GLORY TO LATVERIA!'`, emits `score(200)` + `say('GLORY TO LATVERIA!', 60)`.
- `ramp`: `SEED_SALT = 0x299f31d0`, `DENSITY_SHARE = 0.06`, initial `nextDist = 18 + rand * 140`, `RAMP_LINE = 'AIR DOOM!'`, grounded (`z === 0`) hit emits `launch(2.6 + speed * 0.3)` + `say('AIR DOOM!', 40)`.

## world-sandworms
- `WORM_WARN_TICKS = 24`, `WORM_SINK_TICKS = 114`, `WORM_END_TICKS = 134`, `WORM_CLEAR_Z = 22`, `WORM_SEED_SALT = 0x5f3759df`, initial `nextDist = 140`, `wormGap = 130 + rand * 130`.
- Spawn: `x = 10 + rand * (fieldWidth - 42)`, `y = cameraY + 155 + rand * 75`.
- Eruption at `t === 24`: bursts `10` `#b8873d` + `6` `#f2d28b` particles at `(x + 11, y + 21)`.
- Hitbox (active `24 <= t < 114`, `z <= 22`): `{ x: w.x + 2, y: w.y + 8, w: 18, h: 14 }`.
- Devours local skier (`!crashed`) with `devour('self')`, `16` `#c0392b` + `12` `#2f6b2a` particles, and random `WORM_LINES` (`'SHAI-HULUD CLAIMS DOOM!'`, `'DEVOURER OF THE DUNES!'`, `'SWALLOWED WHOLE!'`) for `80` ticks; also hides downed peers overlapping jaws.
- Drawing: culls `baseY < -10 || baseY - 24 > viewHeight + 10`; warning tremor (`t < 24`) draws `#b8873d`/`#f2d28b` band with `#3e2410` crack when `t / 24 > 0.55`; erupted alternates `worm1`/`worm2` every 8 ticks (`(t >> 3) % 2`), rising over 10 ticks (`min 6 px`) and sinking from `t = 114..134` (`min 5 px`) above anchored 4 px sand collar.

## world-atmosphere
- `snowfall`: `SNOW_COUNT = 160`, `SNOW_MARGIN = 300`, `22%` size `2` (`vy` `0.9..1.35`) else size `1` (`vy` `0.45..0.9`), `vx` `0.15..0.4` + `sin(t * 0.03 + phase) * 0.18`, wraps vertically and horizontally, draws `'rgba(90,65,35,0.22)'` 1px drop shadow below each `'#fffafa'` flake.
- `tracks`: `TRACK_LIFE = 120`, records grounded skier at `(x, y + 16)` connecting segments `< 24 px` apart, lifts when airborne/crashed/hidden, fades `globalAlpha = Math.min(1, life / 30)`, plots dual 1px tracks: `'#f2d28b'` edges at `(+3, +9)` underneath `'#b8873d'` grooves at `(+2, +8)`.
