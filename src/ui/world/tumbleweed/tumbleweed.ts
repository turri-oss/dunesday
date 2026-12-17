import { TUMBLE_SIZE, getTumbleweedSprite } from './sprites';

export const TUMBLE_CLEAR_Z = 6;

const DEFAULT_FIELD_WIDTH = 400;
const DEFAULT_VIEW_HEIGHT = 240;
const TUNED_WIDTH = 160;
const DENSITY_SHARE = 0.13;
const SEED_SALT = 0x03707344;

export interface Tumbleweed {
  id: number;
  x: number;
  y: number;
  vx: number;
  t: number;
}

export interface HitBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TumbleweedDrawable {
  y: number;
  draw: () => void;
}

export interface TumbleweedsOptions {
  fieldWidth?: number;
  viewHeight?: number;
}

function overlaps(a: HitBox, b: HitBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function tumbleRng(seed: number, step: number): () => number {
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

export function tumbleweedGap(seed: number, index: number, dist: number, fieldWidth = DEFAULT_FIELD_WIDTH): number {
  const mean = (Math.max(11, 25 - dist / 600) * TUNED_WIDTH) / (fieldWidth * DENSITY_SHARE);
  const rand = tumbleRng(seed, index * 2 + 1);
  return mean * (0.5 + rand());
}

export function slopeTumbleweed(
  seed: number,
  index: number,
  dist: number,
  fieldWidth = DEFAULT_FIELD_WIDTH,
  viewHeight = DEFAULT_VIEW_HEIGHT,
): Tumbleweed {
  const rand = tumbleRng(seed, index * 2);
  const x = 6 + rand() * (fieldWidth - 20);
  const vx = (rand() < 0.5 ? -1 : 1) * (0.4 + rand() * 0.6);
  return {
    id: index,
    x,
    y: dist + viewHeight + 10,
    vx,
    t: 0,
  };
}

/** Standalone rolling desert tumbleweed hazard: bounces sideways across the dune and shatters on hit. */
export class Tumbleweeds {
  items: Tumbleweed[] = [];
  nextIndex = 0;
  nextDist: number | null = null;
  private readonly fieldWidth: number;
  private readonly viewHeight: number;
  private lastSeed: number | null = null;
  private lastCameraY = 0;

  constructor(options: TumbleweedsOptions = {}) {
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
      this.nextDist = 8 + tumbleRng(seed, -1)() * 65;
    }
    while (this.nextDist < cameraY) {
      this.items.push(slopeTumbleweed(seed, this.nextIndex, this.nextDist, this.fieldWidth, this.viewHeight));
      this.nextDist += tumbleweedGap(seed, this.nextIndex, this.nextDist, this.fieldWidth);
      this.nextIndex++;
    }

    for (const o of this.items) {
      o.t++;
      o.x += o.vx;
      if (o.x < 0 || o.x > this.fieldWidth - 8) o.vx *= -1;
    }

    const top = cameraY - 20;
    this.items = this.items.filter((o) => o.y > top);
  }

  hits(box: HitBox, z = 0): boolean {
    if (z > TUMBLE_CLEAR_Z) return false;
    for (let i = 0; i < this.items.length; i++) {
      const o = this.items[i];
      const base: HitBox = { x: o.x + 1, y: o.y + TUMBLE_SIZE.h - 4, w: TUMBLE_SIZE.w - 2, h: 4 };
      if (overlaps(box, base)) {
        this.items.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  drawables(ctx: CanvasRenderingContext2D, cameraY: number): TumbleweedDrawable[] {
    const sprite = getTumbleweedSprite();
    return this.items.map((o) => ({
      y: o.y + TUMBLE_SIZE.h,
      draw: () => {
        const y = Math.round(o.y - cameraY) - Math.abs(Math.sin(o.t / 8) * 3);
        ctx.drawImage(sprite, Math.round(o.x), Math.round(y));
      },
    }));
  }
}

export function createWorldElement(options?: TumbleweedsOptions) {
  const weeds = new Tumbleweeds(options);
  return {
    reset: () => weeds.reset(),
    step: (seed: number, cameraY: number) => {
      weeds.step(seed, cameraY);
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
      if (crashed || invulnerable || !weeds.hits(playerBox, z)) return [];
      return [{ type: 'crash' as const }];
    },
    drawables: (ctx: CanvasRenderingContext2D, cameraY: number) => weeds.drawables(ctx, cameraY),
  };
}
