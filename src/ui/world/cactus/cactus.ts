import { CACTUS_SIZE, getCactusSprite } from './sprites';

export const CACTUS_CLEAR_Z = 6;

const DEFAULT_FIELD_WIDTH = 400;
const DEFAULT_VIEW_HEIGHT = 240;
const TUNED_WIDTH = 160;
const DENSITY_SHARE = 0.3;
const SEED_SALT = 0x243f6a88;

export interface Cactus {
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

export interface CactusDrawable {
  y: number;
  draw: () => void;
}

export interface CactiOptions {
  fieldWidth?: number;
  viewHeight?: number;
}

function overlaps(a: HitBox, b: HitBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function cactusRng(seed: number, step: number): () => number {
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

export function cactusGap(seed: number, index: number, dist: number, fieldWidth = DEFAULT_FIELD_WIDTH): number {
  const mean = (Math.max(11, 25 - dist / 600) * TUNED_WIDTH) / (fieldWidth * DENSITY_SHARE);
  const rand = cactusRng(seed, index * 2 + 1);
  return mean * (0.5 + rand());
}

export function slopeCactus(
  seed: number,
  index: number,
  dist: number,
  fieldWidth = DEFAULT_FIELD_WIDTH,
  viewHeight = DEFAULT_VIEW_HEIGHT,
): Cactus {
  const rand = cactusRng(seed, index * 2);
  return {
    id: index,
    x: 6 + rand() * (fieldWidth - 20),
    y: dist + viewHeight + 10,
  };
}

/** Standalone desert cactus obstacle field with zero external dependencies. */
export class Cacti {
  items: Cactus[] = [];
  nextIndex = 0;
  nextDist: number | null = null;
  private readonly fieldWidth: number;
  private readonly viewHeight: number;
  private lastSeed: number | null = null;
  private lastCameraY = 0;

  constructor(options: CactiOptions = {}) {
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
      this.nextDist = 4 + cactusRng(seed, -1)() * 28;
    }
    while (this.nextDist < cameraY) {
      this.items.push(slopeCactus(seed, this.nextIndex, this.nextDist, this.fieldWidth, this.viewHeight));
      this.nextDist += cactusGap(seed, this.nextIndex, this.nextDist, this.fieldWidth);
      this.nextIndex++;
    }

    const top = cameraY - 20;
    this.items = this.items.filter((c) => c.y > top);
  }

  hits(box: HitBox, z = 0): boolean {
    if (z > CACTUS_CLEAR_Z) return false;
    for (const c of this.items) {
      const base: HitBox = { x: c.x + 1, y: c.y + CACTUS_SIZE.h - 4, w: CACTUS_SIZE.w - 2, h: 4 };
      if (overlaps(box, base)) return true;
    }
    return false;
  }

  drawables(ctx: CanvasRenderingContext2D, cameraY: number): CactusDrawable[] {
    const sprite = getCactusSprite();
    return this.items.map((c) => ({
      y: c.y + CACTUS_SIZE.h,
      draw: () => ctx.drawImage(sprite, Math.round(c.x), Math.round(c.y - cameraY)),
    }));
  }
}

export function createWorldElement(options?: CactiOptions) {
  const cacti = new Cacti(options);
  return {
    reset: () => cacti.reset(),
    step: (seed: number, cameraY: number) => {
      cacti.step(seed, cameraY);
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
      if (crashed || invulnerable || !cacti.hits(playerBox, z)) return [];
      return [{ type: 'crash' as const }];
    },
    drawables: (ctx: CanvasRenderingContext2D, cameraY: number) => cacti.drawables(ctx, cameraY),
  };
}
