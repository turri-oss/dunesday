import { RAMP_SIZE, getRampSprite } from './sprites';

export const RAMP_LINE = 'AIR DOOM!';

const DEFAULT_FIELD_WIDTH = 400;
const DEFAULT_VIEW_HEIGHT = 240;
const TUNED_WIDTH = 160;
const DENSITY_SHARE = 0.06;
const SEED_SALT = 0x299f31d0;

export interface Ramp {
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

export interface RampLaunch {
  vz: number;
  message: string;
}

export interface RampDrawable {
  y: number;
  draw: () => void;
}

export interface RampsOptions {
  fieldWidth?: number;
  viewHeight?: number;
}

function overlaps(a: HitBox, b: HitBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function rampRng(seed: number, step: number): () => number {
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

export function rampGap(seed: number, index: number, dist: number, fieldWidth = DEFAULT_FIELD_WIDTH): number {
  const mean = (Math.max(11, 25 - dist / 600) * TUNED_WIDTH) / (fieldWidth * DENSITY_SHARE);
  const rand = rampRng(seed, index * 2 + 1);
  return mean * (0.5 + rand());
}

export function slopeRamp(
  seed: number,
  index: number,
  dist: number,
  fieldWidth = DEFAULT_FIELD_WIDTH,
  viewHeight = DEFAULT_VIEW_HEIGHT,
): Ramp {
  const rand = rampRng(seed, index * 2);
  return {
    id: index,
    x: 6 + rand() * (fieldWidth - 20),
    y: dist + viewHeight + 10,
  };
}

/** Standalone wooden launch ramps: catapult grounded skiers high enough to soar over sandworms. */
export class Ramps {
  items: Ramp[] = [];
  nextIndex = 0;
  nextDist: number | null = null;
  private readonly fieldWidth: number;
  private readonly viewHeight: number;
  private lastSeed: number | null = null;
  private lastCameraY = 0;

  constructor(options: RampsOptions = {}) {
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
      this.nextDist = 18 + rampRng(seed, -1)() * 140;
    }
    while (this.nextDist < cameraY) {
      this.items.push(slopeRamp(seed, this.nextIndex, this.nextDist, this.fieldWidth, this.viewHeight));
      this.nextDist += rampGap(seed, this.nextIndex, this.nextDist, this.fieldWidth);
      this.nextIndex++;
    }

    const top = cameraY - 20;
    this.items = this.items.filter((r) => r.y > top);
  }

  launch(box: HitBox, z: number, speed: number): RampLaunch | null {
    if (z !== 0) return null;
    for (const r of this.items) {
      const base: HitBox = { x: r.x + 1, y: r.y + RAMP_SIZE.h - 4, w: RAMP_SIZE.w - 2, h: 4 };
      if (overlaps(box, base)) {
        return { vz: 2.6 + speed * 0.3, message: RAMP_LINE };
      }
    }
    return null;
  }

  drawables(ctx: CanvasRenderingContext2D, cameraY: number): RampDrawable[] {
    const sprite = getRampSprite();
    return this.items.map((r) => ({
      y: r.y + RAMP_SIZE.h,
      draw: () => ctx.drawImage(sprite, Math.round(r.x), Math.round(r.y - cameraY)),
    }));
  }
}

export function createWorldElement(options?: RampsOptions) {
  const ramps = new Ramps(options);
  return {
    reset: () => ramps.reset(),
    step: (seed: number, cameraY: number) => {
      ramps.step(seed, cameraY);
    },
    interact: ({
      playerBox,
      z,
      speed,
      crashed,
    }: {
      playerBox: HitBox;
      z: number;
      speed: number;
      crashed: boolean;
    }) => {
      if (crashed) return [];
      const hit = ramps.launch(playerBox, z, speed);
      if (!hit) return [];
      return [
        { type: 'launch' as const, vz: hit.vz },
        { type: 'say' as const, text: hit.message, ticks: 40 },
      ];
    },
    drawables: (ctx: CanvasRenderingContext2D, cameraY: number) => ramps.drawables(ctx, cameraY),
  };
}
