import { FLAG_SIZE, getFlagSprite } from './sprites';

export const FLAG_POINTS = 200;
export const FLAG_LINE = 'GLORY TO LATVERIA!';

const DEFAULT_FIELD_WIDTH = 400;
const DEFAULT_VIEW_HEIGHT = 240;
const TUNED_WIDTH = 160;
const DENSITY_SHARE = 0.04;
const SEED_SALT = 0x082efa98;

export interface Flag {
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

export interface CollectedFlag {
  x: number;
  y: number;
  points: number;
  message: string;
}

export interface FlagDrawable {
  y: number;
  draw: () => void;
}

export interface FlagsOptions {
  fieldWidth?: number;
  viewHeight?: number;
}

function overlaps(a: HitBox, b: HitBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function flagRng(seed: number, step: number): () => number {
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

export function flagGap(seed: number, index: number, dist: number, fieldWidth = DEFAULT_FIELD_WIDTH): number {
  const mean = (Math.max(11, 25 - dist / 600) * TUNED_WIDTH) / (fieldWidth * DENSITY_SHARE);
  const rand = flagRng(seed, index * 2 + 1);
  return mean * (0.5 + rand());
}

export function slopeFlag(
  seed: number,
  index: number,
  dist: number,
  fieldWidth = DEFAULT_FIELD_WIDTH,
  viewHeight = DEFAULT_VIEW_HEIGHT,
): Flag {
  const rand = flagRng(seed, index * 2);
  return {
    id: index,
    x: 6 + rand() * (fieldWidth - 20),
    y: dist + viewHeight + 10,
  };
}

/** Standalone Latverian banner flag pickups with zero external dependencies. */
export class Flags {
  items: Flag[] = [];
  nextIndex = 0;
  nextDist: number | null = null;
  private readonly fieldWidth: number;
  private readonly viewHeight: number;
  private lastSeed: number | null = null;
  private lastCameraY = 0;

  constructor(options: FlagsOptions = {}) {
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
      this.nextDist = 25 + flagRng(seed, -1)() * 200;
    }
    while (this.nextDist < cameraY) {
      this.items.push(slopeFlag(seed, this.nextIndex, this.nextDist, this.fieldWidth, this.viewHeight));
      this.nextDist += flagGap(seed, this.nextIndex, this.nextDist, this.fieldWidth);
      this.nextIndex++;
    }

    const top = cameraY - 20;
    this.items = this.items.filter((f) => f.y > top);
  }

  collect(box: HitBox): CollectedFlag[] {
    const picked: CollectedFlag[] = [];
    this.items = this.items.filter((f) => {
      const hit: HitBox = { x: f.x + 1, y: f.y + FLAG_SIZE.h - 4, w: FLAG_SIZE.w - 2, h: 4 };
      if (!overlaps(box, hit)) return true;
      picked.push({ x: f.x + 2, y: f.y, points: FLAG_POINTS, message: FLAG_LINE });
      return false;
    });
    return picked;
  }

  drawables(ctx: CanvasRenderingContext2D, cameraY: number): FlagDrawable[] {
    const sprite = getFlagSprite();
    return this.items.map((f) => ({
      y: f.y + FLAG_SIZE.h,
      draw: () => ctx.drawImage(sprite, Math.round(f.x), Math.round(f.y - cameraY)),
    }));
  }
}

export function createWorldElement(options?: FlagsOptions) {
  const flags = new Flags(options);
  return {
    reset: () => flags.reset(),
    step: (seed: number, cameraY: number) => {
      flags.step(seed, cameraY);
    },
    interact: ({ playerBox, crashed }: { playerBox: HitBox; crashed: boolean }) => {
      if (crashed) return [];
      return flags.collect(playerBox).flatMap((f) => [
        { type: 'score' as const, points: f.points },
        { type: 'say' as const, text: f.message, ticks: 60 },
      ]);
    },
    drawables: (ctx: CanvasRenderingContext2D, cameraY: number) => flags.drawables(ctx, cameraY),
  };
}
