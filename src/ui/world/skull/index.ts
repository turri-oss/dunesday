/**
 * Shattering bleached desert skull hazard world plug-in.
 * Functional specs: ui:world-hazards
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

const W = 6;
const H_SPR = 6;
const SEED_SALT = 0x13198a2e;
const DENSITY_SHARE = 0.11;
const CLEAR_Z = 6;

const SKULL_ROWS = ['.wwww.', 'wwwwww', 'wkwwkw', 'wwwwww', '.wkkw.', '.w.w..'];

let cachedSprite: HTMLCanvasElement | null = null;
function getSprite(): HTMLCanvasElement {
  if (!cachedSprite) {
    cachedSprite = makeSprite(SKULL_ROWS, { w: '#f4f4f4', k: '#111111' });
  }
  return cachedSprite;
}

function overlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ui:world-hazards - shattering skull hazard
export function createWorldElement(options?: { fieldWidth?: number; viewHeight?: number }) {
  const fieldWidth = options?.fieldWidth ?? 400;
  const viewHeight = options?.viewHeight ?? 240;
  let items: Array<{ x: number; y: number }> = [];
  let nextDist = 0;
  let lastSeed = -1;
  let rand: () => number = () => 0.5;

  function initRand(seed: number): void {
    lastSeed = seed;
    rand = rng(mix(seed, SEED_SALT));
    nextDist = 10 + rand() * 75;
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
        });
        nextDist += gap;
      }
      items = items.filter((o) => o.y > cameraY - 20);
    },
    interact(ctx: {
      playerBox: { x: number; y: number; w: number; h: number };
      z: number;
      crashed: boolean;
      invulnerable: boolean;
    }) {
      if (ctx.crashed || ctx.invulnerable || ctx.z > CLEAR_Z) return [];
      for (let i = 0; i < items.length; i++) {
        const o = items[i];
        if (overlap(ctx.playerBox, { x: o.x + 1, y: o.y + H_SPR - 4, w: W - 2, h: 4 })) {
          items.splice(i, 1);
          return [{ type: 'crash' as const }];
        }
      }
      return [];
    },
    drawables(ctx: CanvasRenderingContext2D, cameraY: number) {
      const spr = getSprite();
      return items.map((o) => ({
        y: o.y + H_SPR,
        draw: () => {
          ctx.drawImage(spr, Math.round(o.x), Math.round(o.y - cameraY));
        },
      }));
    },
  };
}
