import { ROCK_SIZE, getRockSprite } from './sprites';

export const ROCK_CLEAR_Z = 6;

const DEFAULT_FIELD_WIDTH = 400;
const DEFAULT_VIEW_HEIGHT = 240;
const TUNED_WIDTH = 160;
const DENSITY_SHARE = 0.2;
const SEED_SALT = 0x85a308d3;

export interface Rock {
  id: number;
  x: number;
  y: number;
}

export interface HitBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RockDrawable {
  y: number;
  draw: () => void;
}

export interface RocksOptions {
  fieldWidth?: number;
  viewHeight?: number;
}

function overlaps(a: HitBox, b: HitBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function rockRng(seed: number, step: number): () => number {
  let h = Math.imul((seed ^ SEED_SALT) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(step + 0x632be5ab, 0xc2b2ae35);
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

export function rockGap(seed: number, index: number, dist: number, fieldWidth = DEFAULT_FIELD_WIDTH): number {
  const mean = (Math.max(11, 25 - dist / 600) * TUNED_WIDTH) / (fieldWidth * DENSITY_SHARE);
  const rand = rockRng(seed, index * 2 + 1);
  return mean * (0.5 + rand());
}

export function slopeRock(
  seed: number,
  index: number,
  dist: number,
  fieldWidth = DEFAULT_FIELD_WIDTH,
  viewHeight = DEFAULT_VIEW_HEIGHT,
): Rock {
  const rand = rockRng(seed, index * 2);
  return {
    id: index,
    x: 6 + rand() * (fieldWidth - 20),
    y: dist + viewHeight + 10,
  };
}

/** Standalone desert boulder obstacle field with zero external dependencies. */
export class Rocks {
  items: Rock[] = [];
  nextIndex = 0;
  nextDist: number | null = null;
  private readonly fieldWidth: number;
  private readonly viewHeight: number;
  private lastSeed: number | null = null;
  private lastCameraY = 0;

  constructor(options: RocksOptions = {}) {
    this.fieldWidth = options.fieldWidth ?? DEFAULT_FIELD_WIDTH;
    this.viewHeight = options.viewHeight ?? DEFAULT_VIEW_HEIGHT;
  }

  reset() {
    this.items = [];
    this.nextIndex = 0;
    this.nextDist = null;
    this.lastSeed = null;
    this.lastCameraY = 0;
  }

  step(seed: number, cameraY: number) {
    if (this.lastSeed !== null && (seed !== this.lastSeed || cameraY < this.lastCameraY)) {
      this.reset();
    }
    this.lastSeed = seed;
    this.lastCameraY = cameraY;

    if (this.nextDist === null) {
      this.nextDist = 6 + rockRng(seed, -1)() * 40;
    }
    while (this.nextDist < cameraY) {
      this.items.push(slopeRock(seed, this.nextIndex, this.nextDist, this.fieldWidth, this.viewHeight));
      this.nextDist += rockGap(seed, this.nextIndex, this.nextDist, this.fieldWidth);
      this.nextIndex++;
    }

    const top = cameraY - 20;
    this.items = this.items.filter((r) => r.y > top);
  }

  hits(box: HitBox, z = 0): boolean {
    if (z > ROCK_CLEAR_Z) return false;
    for (const r of this.items) {
      const base: HitBox = { x: r.x + 1, y: r.y + ROCK_SIZE.h - 4, w: ROCK_SIZE.w - 2, h: 4 };
      if (overlaps(box, base)) return true;
    }
    return false;
  }

  drawables(ctx: CanvasRenderingContext2D, cameraY: number): RockDrawable[] {
    const sprite = getRockSprite();
    return this.items.map((r) => ({
      y: r.y + ROCK_SIZE.h,
      draw: () => ctx.drawImage(sprite, Math.round(r.x), Math.round(r.y - cameraY)),
    }));
  }
}

export function createWorldElement(options?: RocksOptions) {
  const rocks = new Rocks(options);
  return {
    reset: () => rocks.reset(),
    step: (seed: number, cameraY: number) => {
      rocks.step(seed, cameraY);
    },
    interact: ({
      playerBox,
      z,
      crashed,
      invulnerable,
    }: {
      playerBox: HitBox;
      z: number;
      crashed: boolean;
      invulnerable: boolean;
    }) => {
      if (crashed || invulnerable || !rocks.hits(playerBox, z)) return [];
      return [{ type: 'crash' as const }];
    },
    drawables: (ctx: CanvasRenderingContext2D, cameraY: number) => rocks.drawables(ctx, cameraY),
  };
}
