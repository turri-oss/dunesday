import { COIN_SIZE, getCoinSprite } from './sprites';

export const COIN_POINTS = 50;
export const COIN_COLOR = '#ffd23f';

const DEFAULT_FIELD_WIDTH = 400;
const DEFAULT_VIEW_HEIGHT = 240;
const TUNED_WIDTH = 160;
const DENSITY_SHARE = 0.16;
const SEED_SALT = 0xa4093822;

export interface Coin {
  id: number;
  x: number;
  y: number;
  t: number;
}

export interface HitBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CollectedCoin {
  x: number;
  y: number;
  points: number;
  color: string;
}

export interface CoinDrawable {
  y: number;
  draw: () => void;
}

export interface CoinsOptions {
  fieldWidth?: number;
  viewHeight?: number;
}

function overlaps(a: HitBox, b: HitBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function coinRng(seed: number, step: number): () => number {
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

export function coinGap(seed: number, index: number, dist: number, fieldWidth = DEFAULT_FIELD_WIDTH): number {
  const mean = (Math.max(11, 25 - dist / 600) * TUNED_WIDTH) / (fieldWidth * DENSITY_SHARE);
  const rand = coinRng(seed, index * 2 + 1);
  return mean * (0.5 + rand());
}

export function slopeCoin(
  seed: number,
  index: number,
  dist: number,
  fieldWidth = DEFAULT_FIELD_WIDTH,
  viewHeight = DEFAULT_VIEW_HEIGHT,
): Coin {
  const rand = coinRng(seed, index * 2);
  return {
    id: index,
    x: 6 + rand() * (fieldWidth - 20),
    y: dist + viewHeight + 10,
    t: 0,
  };
}

/** Standalone bobbing gold coin pickups with zero external dependencies. */
export class Coins {
  items: Coin[] = [];
  nextIndex = 0;
  nextDist: number | null = null;
  private readonly fieldWidth: number;
  private readonly viewHeight: number;
  private lastSeed: number | null = null;
  private lastCameraY = 0;

  constructor(options: CoinsOptions = {}) {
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
      this.nextDist = 6 + coinRng(seed, -1)() * 50;
    }
    while (this.nextDist < cameraY) {
      this.items.push(slopeCoin(seed, this.nextIndex, this.nextDist, this.fieldWidth, this.viewHeight));
      this.nextDist += coinGap(seed, this.nextIndex, this.nextDist, this.fieldWidth);
      this.nextIndex++;
    }

    for (const c of this.items) c.t++;

    const top = cameraY - 20;
    this.items = this.items.filter((c) => c.y > top);
  }

  collect(box: HitBox): CollectedCoin[] {
    const picked: CollectedCoin[] = [];
    this.items = this.items.filter((c) => {
      const hit: HitBox = { x: c.x + 1, y: c.y + COIN_SIZE.h - 4, w: COIN_SIZE.w - 2, h: 4 };
      if (!overlaps(box, hit)) return true;
      picked.push({ x: c.x + 2, y: c.y + 2, points: COIN_POINTS, color: COIN_COLOR });
      return false;
    });
    return picked;
  }

  drawables(ctx: CanvasRenderingContext2D, cameraY: number): CoinDrawable[] {
    const sprite = getCoinSprite();
    return this.items.map((c) => ({
      y: c.y + COIN_SIZE.h,
      draw: () => {
        const y = Math.round(c.y - cameraY) + Math.round(Math.sin(c.t / 6));
        ctx.drawImage(sprite, Math.round(c.x), y);
      },
    }));
  }
}

export function createWorldElement(options?: CoinsOptions) {
  const coins = new Coins(options);
  return {
    reset: () => coins.reset(),
    step: (seed: number, cameraY: number) => {
      coins.step(seed, cameraY);
    },
    interact: ({ playerBox, crashed }: { playerBox: HitBox; crashed: boolean }) => {
      if (crashed) return [];
      return coins.collect(playerBox).flatMap((c) => [
        { type: 'score' as const, points: c.points },
        { type: 'burst' as const, x: c.x, y: c.y, color: c.color, count: 8 },
      ]);
    },
    drawables: (ctx: CanvasRenderingContext2D, cameraY: number) => coins.drawables(ctx, cameraY),
  };
}
