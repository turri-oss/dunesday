/**
 * Rolling, bouncing tumbleweed hazard world plug-in.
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

const W = 7;
const H_SPR = 7;
const SEED_SALT = 0x03707344;
const DENSITY_SHARE = 0.13;
const CLEAR_Z = 6;

const TUMBLEWEED_ROWS = [
  '..bBb..',
  '.b.B.b.',
  'bB.b.Bb',
  'B.bBb.B',
  'bB.b.Bb',
  '.b.B.b.',
  '..bBb..',
];

let cachedSprite: HTMLCanvasElement | null = null;
function getSprite(): HTMLCanvasElement {
  if (!cachedSprite) {
    cachedSprite = makeSprite(TUMBLEWEED_ROWS, { b: '#6b3d1c', B: '#3e2410' });
  }
  return cachedSprite;
}

function overlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ui:world-hazards - rolling, bouncing tumbleweed hazard
export function createWorldElement(options?: { fieldWidth?: number; viewHeight?: number }) {
  const fieldWidth = options?.fieldWidth ?? 400;
  const viewHeight = options?.viewHeight ?? 240;
  let items: Array<{ x: number; y: number; vx: number; t: number }> = [];
  let nextDist = 0;
  let lastSeed = -1;
  let rand: () => number = () => 0.5;

  function initRand(seed: number): void {
    lastSeed = seed;
    rand = rng(mix(seed, SEED_SALT));
    nextDist = 8 + rand() * 65;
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
        const dir = rand() < 0.5 ? -1 : 1;
        items.push({
          x: 6 + rand() * (fieldWidth - 20),
          y: nextDist + viewHeight + 10,
          vx: dir * (0.4 + rand() * 0.6),
          t: Math.floor(rand() * 30),
        });
        nextDist += gap;
      }
      for (const o of items) {
        o.x += o.vx;
        o.t++;
        if (o.x < 0 || o.x > fieldWidth - 8) {
          o.vx = -o.vx;
          o.x = Math.max(0, Math.min(fieldWidth - 8, o.x));
        }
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
          const bounce = Math.abs(Math.sin(o.t / 8) * 3);
          ctx.drawImage(spr, Math.round(o.x), Math.round(o.y - cameraY) - bounce);
        },
      }));
    },
  };
}
