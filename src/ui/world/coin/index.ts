/**
 * Bobbing gold coin pickup world plug-in.
 * Functional specs: ui:world-pickups-and-ramps
 */

function mix(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSprite(rows: string[], palette: Record<string, string>): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = rows[0].length;
  c.height = rows.length;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const col = palette[rows[y][x]];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

const W = 5;
const H_SPR = 5;
const SEED_SALT = 0xa4093822;
const DENSITY_SHARE = 0.16;
const COIN_POINTS = 50;
const COIN_COLOR = '#ffd23f';

const COIN_ROWS = ['.yyy.', 'yYyYy', 'yYYYy', 'yYyYy', '.yyy.'];

let cachedSprite: HTMLCanvasElement | null = null;
function getSprite(): HTMLCanvasElement {
  if (!cachedSprite) {
    cachedSprite = makeSprite(COIN_ROWS, { y: '#ffd23f', Y: '#c99a00' });
  }
  return cachedSprite;
}

function overlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ui:world-pickups-and-ramps - bobbing gold coin pickup
export function createWorldElement(options?: { fieldWidth?: number; viewHeight?: number }) {
  const fieldWidth = options?.fieldWidth ?? 400;
  const viewHeight = options?.viewHeight ?? 240;
  let items: Array<{ x: number; y: number; t: number }> = [];
  let nextDist = 0;
  let lastSeed = -1;
  let rand: () => number = () => 0.5;

  function initRand(seed: number): void {
    lastSeed = seed;
    rand = rng(mix(seed, SEED_SALT));
    nextDist = 6 + rand() * 50;
  }

  return {
    reset() {
      items = [];
      nextDist = 0;
      lastSeed = -1;
    },
    step(seed: number, cameraY: number) {
      if (seed !== lastSeed) initRand(seed);
      while (nextDist < cameraY + viewHeight) {
        const mean = (Math.max(11, 25 - nextDist / 600) * 160) / (fieldWidth * DENSITY_SHARE);
        const gap = mean * (0.5 + rand());
        items.push({
          x: 6 + rand() * (fieldWidth - 20),
          y: nextDist + viewHeight + 10,
          t: Math.floor(rand() * 20),
        });
        nextDist += gap;
      }
      for (const c of items) c.t++;
      items = items.filter((o) => o.y > cameraY - 20);
    },
    interact(ctx: { playerBox: { x: number; y: number; w: number; h: number }; crashed: boolean }) {
      if (ctx.crashed) return [];
      for (let i = 0; i < items.length; i++) {
        const c = items[i];
        if (overlap(ctx.playerBox, { x: c.x, y: c.y, w: W, h: H_SPR })) {
          items.splice(i, 1);
          return [
            { type: 'score' as const, points: COIN_POINTS },
            { type: 'burst' as const, x: c.x + 2, y: c.y + 2, color: COIN_COLOR, count: 8 },
          ];
        }
      }
      return [];
    },
    drawables(ctx: CanvasRenderingContext2D, cameraY: number) {
      const spr = getSprite();
      return items.map((c) => ({
        y: c.y + H_SPR,
        draw: () => {
          const bob = Math.round(Math.sin(c.t / 6));
          ctx.drawImage(spr, Math.round(c.x), Math.round(c.y - cameraY) + bob);
        },
      }));
    },
  };
}
