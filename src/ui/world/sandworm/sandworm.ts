import { WORM_SIZE, getWormSprites } from './sprites';

/** Lifecycle timings (in 60 Hz ticks) of an emerging sandworm. */
export const WORM_WARN_TICKS = 24;
export const WORM_SINK_TICKS = 114;
export const WORM_END_TICKS = 134;

/** Minimum airborne height needed to soar safely over an erupted sandworm. */
export const WORM_CLEAR_Z = 22;

export const WORM_LINES = ['SHAI-HULUD CLAIMS DOOM!', 'DEVOURER OF THE DUNES!', 'SWALLOWED WHOLE!'] as const;

const DEFAULT_FIELD_WIDTH = 400;
const DEFAULT_VIEW_HEIGHT = 240;
const WORM_SEED_SALT = 0x5f3759df;
const WORM_SCREEN_TOP = 155;
const WORM_SCREEN_SPAN = 75;

const TREMOR_SHADOW = '#b8873d';
const TREMOR_HIGHLIGHT = '#f2d28b';
const TREMOR_CRACK = '#3e2410';

/** A giant desert sandworm that rumbles under the sand, erupts, and submerges. */
export interface Sandworm {
  id: number;
  x: number;
  y: number;
  /** Ticks since wormsign began at `(x, y)`. */
  t: number;
}

export interface HitBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SandwormDrawable {
  y: number;
  draw: () => void;
}

export interface SandwormsOptions {
  fieldWidth?: number;
  viewHeight?: number;
}

function overlaps(a: HitBox, b: HitBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function wormRng(seed: number, step: number): () => number {
  let h = Math.imul((seed ^ WORM_SEED_SALT) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(step + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  let a = (h ^ (h >>> 16)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Travel distance between consecutive sandworm eruptions. */
export function wormGap(seed: number, index: number): number {
  const rand = wormRng(seed, index * 2 + 1);
  return 130 + rand() * 130;
}

/** Spawns a deterministic sandworm on the visible field ahead of `cameraY`. */
export function slopeWorm(seed: number, index: number, cameraY: number, fieldWidth = DEFAULT_FIELD_WIDTH): Sandworm {
  const rand = wormRng(seed, index * 2);
  const x = 10 + rand() * (fieldWidth - WORM_SIZE.w - 20);
  const y = cameraY + WORM_SCREEN_TOP + rand() * WORM_SCREEN_SPAN;
  return { id: index, x, y, t: 0 };
}

export function drawWorm(
  ctx: CanvasRenderingContext2D,
  w: Sandworm,
  cameraY: number,
  viewHeight = DEFAULT_VIEW_HEIGHT,
) {
  const rx = Math.round(w.x);
  const baseY = Math.round(w.y - cameraY + WORM_SIZE.h);
  if (baseY < -10 || baseY - WORM_SIZE.h > viewHeight + 10) return;

  // Rumbling sand tremor ("wormsign") before the jaws burst through.
  if (w.t < WORM_WARN_TICKS) {
    const p = w.t / WORM_WARN_TICKS;
    const width = Math.round(8 + p * 12);
    const cx = rx + Math.round(WORM_SIZE.w / 2) + Math.round(Math.sin(w.t * 1.1));
    ctx.fillStyle = TREMOR_SHADOW;
    ctx.fillRect(Math.round(cx - width / 2), baseY - 4, width, 3);
    ctx.fillStyle = TREMOR_HIGHLIGHT;
    ctx.fillRect(Math.round(cx - width / 2) + 2, baseY - 5 + (w.t % 2), Math.max(2, width - 4), 2);
    if (p > 0.55) {
      ctx.fillStyle = TREMOR_CRACK;
      ctx.fillRect(cx - 3, baseY - 3, 6, 2);
    }
    return;
  }

  const sprites = getWormSprites();
  const frame = (w.t >> 3) % 2 === 0 ? sprites.worm1 : sprites.worm2;
  let visibleH: number = WORM_SIZE.h;
  if (w.t < WORM_WARN_TICKS + 10) {
    visibleH = Math.max(6, Math.round(((w.t - WORM_WARN_TICKS + 1) / 10) * WORM_SIZE.h));
  } else if (w.t >= WORM_SINK_TICKS) {
    const rem = Math.max(0, WORM_END_TICKS - w.t);
    visibleH = Math.max(5, Math.round((rem / (WORM_END_TICKS - WORM_SINK_TICKS)) * WORM_SIZE.h));
  }

  const bodyH = Math.max(1, visibleH - 4);
  ctx.drawImage(frame, 0, 0, WORM_SIZE.w, bodyH, rx, baseY - 4 - bodyH, WORM_SIZE.w, bodyH);
  // Keep the churned sand collar anchored on the dune surface as the worm rises and sinks.
  ctx.drawImage(frame, 0, WORM_SIZE.h - 4, WORM_SIZE.w, 4, rx, baseY - 4, WORM_SIZE.w, 4);
}

/**
 * Standalone sandworm simulation and renderer: manages seeded wormsign spawns,
 * eruption/submerge timings, jaw hitbox checks, and 2D canvas drawables with
 * zero dependencies on the rest of the game.
 */
export class Sandworms {
  worms: Sandworm[] = [];
  nextIndex = 0;
  nextDist = 140;
  private readonly fieldWidth: number;
  private readonly viewHeight: number;
  private lastSeed: number | null = null;
  private lastCameraY = 0;

  constructor(options: SandwormsOptions = {}) {
    this.fieldWidth = options.fieldWidth ?? DEFAULT_FIELD_WIDTH;
    this.viewHeight = options.viewHeight ?? DEFAULT_VIEW_HEIGHT;
  }

  reset() {
    this.worms = [];
    this.nextIndex = 0;
    this.nextDist = 140;
    this.lastSeed = null;
    this.lastCameraY = 0;
  }

  /**
   * Advances all sandworms by one tick for `(seed, cameraY)` and returns the
   * surface points `{ x, y }` of any worms that erupted on this tick.
   */
  step(seed: number, cameraY: number): Array<{ x: number; y: number }> {
    if (this.lastSeed !== null && (seed !== this.lastSeed || cameraY < this.lastCameraY)) {
      this.reset();
    }
    this.lastSeed = seed;
    this.lastCameraY = cameraY;

    while (this.nextDist < cameraY) {
      this.worms.push(slopeWorm(seed, this.nextIndex, this.nextDist, this.fieldWidth));
      this.nextDist += wormGap(seed, this.nextIndex);
      this.nextIndex++;
    }

    const eruptions: Array<{ x: number; y: number }> = [];
    for (const w of this.worms) {
      w.t++;
      if (w.t === WORM_WARN_TICKS) {
        eruptions.push({ x: w.x + WORM_SIZE.w / 2, y: w.y + WORM_SIZE.h - 3 });
      }
    }

    const top = cameraY - 30;
    this.worms = this.worms.filter((w) => w.t < WORM_END_TICKS && w.y + WORM_SIZE.h > top);
    return eruptions;
  }

  /** Returns the surfaced sandworm whose jaws overlap `box` at height `z`, or `null`. */
  hits(box: HitBox, z = 0): Sandworm | null {
    if (z > WORM_CLEAR_Z) return null;
    for (const w of this.worms) {
      if (w.t < WORM_WARN_TICKS || w.t >= WORM_SINK_TICKS) continue;
      const wormBox: HitBox = { x: w.x + 2, y: w.y + 8, w: WORM_SIZE.w - 4, h: WORM_SIZE.h - 10 };
      if (overlaps(box, wormBox)) return w;
    }
    return null;
  }

  /** Depth-sortable draw callbacks (`y` is the worm's ground line in field coordinates). */
  drawables(ctx: CanvasRenderingContext2D, cameraY: number): SandwormDrawable[] {
    return this.worms.map((w) => ({
      y: w.t < WORM_WARN_TICKS ? w.y + 4 : w.y + WORM_SIZE.h,
      draw: () => drawWorm(ctx, w, cameraY, this.viewHeight),
    }));
  }
}

export function createWorldElement(options?: SandwormsOptions) {
  const worms = new Sandworms(options);
  return {
    reset: () => worms.reset(),
    step: (seed: number, cameraY: number) =>
      worms.step(seed, cameraY).flatMap((pt) => [
        { x: pt.x, y: pt.y, color: TREMOR_SHADOW, count: 10 },
        { x: pt.x, y: pt.y, color: TREMOR_HIGHLIGHT, count: 6 },
      ]),
    interact: ({
      playerBox,
      z,
      crashed,
      peers,
    }: {
      playerBox: HitBox;
      z: number;
      crashed: boolean;
      peers: Array<{ id: string; box: HitBox; z: number; down: boolean }>;
    }) => {
      const events: Array<
        | { type: 'devour'; targetId: string }
        | { type: 'burst'; x: number; y: number; color: string; count: number }
        | { type: 'say'; text: string; ticks: number }
      > = [];
      for (const peer of peers) {
        if (peer.down && worms.hits(peer.box, peer.z)) {
          events.push({ type: 'devour', targetId: peer.id });
        }
      }
      if (!crashed && worms.hits(playerBox, z)) {
        const bx = playerBox.x + 3;
        const by = playerBox.y;
        events.push(
          { type: 'devour', targetId: 'self' },
          { type: 'burst', x: bx, y: by, color: '#c0392b', count: 16 },
          { type: 'burst', x: bx, y: by, color: '#2f6b2a', count: 12 },
          { type: 'say', text: WORM_LINES[Math.floor(Math.random() * WORM_LINES.length)], ticks: 80 },
        );
      }
      return events;
    },
    drawables: (ctx: CanvasRenderingContext2D, cameraY: number) => worms.drawables(ctx, cameraY),
  };
}
