/**
 * Rumbling wormsign and lethal erupting sandworm world plug-in.
 * Functional specs: ui:world-sandworms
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

const WORM_WARN_TICKS = 24;
const WORM_SINK_TICKS = 114;
const WORM_END_TICKS = 134;
const WORM_CLEAR_Z = 22;
const WORM_SEED_SALT = 0x5f3759df;
const WORM_LINES = ['SHAI-HULUD CLAIMS DOOM!', 'DEVOURER OF THE DUNES!', 'SWALLOWED WHOLE!'];

const WORM_PALETTE: Record<string, string> = {
  b: '#6b3d1c',
  B: '#3e2410',
  o: '#e07b28',
  w: '#f4f4f4',
  k: '#111111',
  r: '#c0392b',
  s: '#bfa06a',
  S: '#7d6a48',
};

const WORM1_ROWS = [
  '......BBBBBBBBBB......',
  '....BBooooooooooBB....',
  '...BoobbbbbbbbbbooB...',
  '..BobbbwkkkkkkwbbboB..',
  '..BobbwkrrrrrrkwbboB..',
  '.BobbwkrkkkkkkrkwbboB.',
  '.BobbkrkkwkkwkkrkbboB.',
  '.BobbkrkkkkkkkkkrkbboB',
  '.BobbkrkkwkkwkkrkbboB.',
  '.BobbwkrkkkkkkrkwbboB.',
  '..BobbwkrrrrrrkwbboB..',
  '..BobbbwkkkkkkwbbboB..',
  '...BoobbbbbbbbbbooB...',
  '....BBooooooooooBB....',
  '...BbbbbBBBBBBbbbbB...',
  '..BoobbbbbbbbbbbbooB..',
  '..BbbbbBBBBBBBBbbbbB..',
  '.BoobbbbbbbbbbbbbbooB.',
  '.BbbbbBBBBBBBBBBbbbbB.',
  '.BoobbbbbbbbbbbbbbooB.',
  'sSBBBBbbbbbbbbbbBBBBSs',
  'ssSSSSBBBBBBBBBBSSSSss',
  '.ssssSSSSSSSSSSSSssss.',
  '...ssssssSSSSssssss...',
];

const WORM2_ROWS = [
  '......BBBBBBBBBB......',
  '....BBooooooooooBB....',
  '...BoobbbbbbbbbbooB...',
  '..BobbbkwkkkkwkbbboB..',
  '..BobbkrwrrrrwrkbbboB.',
  '.BobbkrkwkkkkwkrkbboB.',
  '.BobbkrkkkkkkkkkrkbboB',
  '.BobbkrkkwkkwkkrkbboB.',
  '.BobbkrkwkkkkwkrkbboB.',
  '..BobbkrwrrrrwrkbboB..',
  '..BobbbkwkkkkwkbbboB..',
  '...BoobbbwkkwbbbbooB..',
  '....BbbbbbbbbbbbboB...',
  '....BBooooooooooBB....',
  '..BbbbbBBBBBBBbbbbB...',
  '.BoobbbbbbbbbbbbooB...',
  '..BbbbbBBBBBBBBbbbbB..',
  '..BoobbbbbbbbbbbbbbooB',
  '.BbbbbBBBBBBBBBBbbbbB.',
  '.BoobbbbbbbbbbbbbbooB.',
  'SsBBBBbbbbbbbbbbBBBBsS',
  'ssSSSSBBBBBBBBBBSSSSss',
  '..sssSSSSSSSSSSSSsss..',
  '....sssssSSSSsssss....',
];

let cachedWorm1: HTMLCanvasElement | null = null;
let cachedWorm2: HTMLCanvasElement | null = null;
function getWormSprites(): [HTMLCanvasElement, HTMLCanvasElement] {
  if (!cachedWorm1) cachedWorm1 = makeSprite(WORM1_ROWS, WORM_PALETTE);
  if (!cachedWorm2) cachedWorm2 = makeSprite(WORM2_ROWS, WORM_PALETTE);
  return [cachedWorm1, cachedWorm2];
}

function overlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ui:world-sandworms - rumbling wormsign and erupting sandworms
export function createWorldElement(options?: { fieldWidth?: number; viewHeight?: number }) {
  const fieldWidth = options?.fieldWidth ?? 400;
  const viewHeight = options?.viewHeight ?? 240;
  let worms: Array<{ x: number; y: number; t: number }> = [];
  let nextDist = 140;
  let lastSeed = -1;
  let rand: () => number = () => 0.5;

  function initRand(seed: number): void {
    lastSeed = seed;
    rand = rng(mix(seed, WORM_SEED_SALT));
    nextDist = 140;
  }

  return {
    reset() {
      worms = [];
      nextDist = 140;
      lastSeed = -1;
    },
    step(seed: number, cameraY: number) {
      if (seed !== lastSeed) initRand(seed);
      const bursts: Array<{ x: number; y: number; color: string; count: number }> = [];

      if (cameraY >= nextDist) {
        worms.push({
          x: 10 + rand() * (fieldWidth - 42),
          y: cameraY + 155 + rand() * 75,
          t: 0,
        });
        nextDist = cameraY + 130 + rand() * 130;
      }

      for (const w of worms) {
        w.t++;
        if (w.t === WORM_WARN_TICKS) {
          bursts.push(
            { x: w.x + 11, y: w.y + 21, color: '#b8873d', count: 10 },
            { x: w.x + 11, y: w.y + 21, color: '#f2d28b', count: 6 },
          );
        }
      }

      worms = worms.filter((w) => w.t < WORM_END_TICKS && w.y > cameraY - 30);
      return bursts;
    },
    interact(ctx: {
      playerBox: { x: number; y: number; w: number; h: number };
      z: number;
      crashed: boolean;
      peers: Array<{ id: string; box: { x: number; y: number; w: number; h: number }; z: number; down: boolean }>;
    }) {
      const outcomes: Array<
        | { type: 'devour'; targetId: string }
        | { type: 'burst'; x: number; y: number; color: string; count: number }
        | { type: 'say'; text: string; ticks: number }
      > = [];

      for (const w of worms) {
        if (w.t < WORM_WARN_TICKS || w.t >= WORM_SINK_TICKS) continue;
        const box = { x: w.x + 2, y: w.y + 8, w: 18, h: 14 };

        if (!ctx.crashed && ctx.z <= WORM_CLEAR_Z && overlap(ctx.playerBox, box)) {
          const line = WORM_LINES[Math.floor(Math.random() * WORM_LINES.length)];
          outcomes.push(
            { type: 'devour', targetId: 'self' },
            { type: 'burst', x: w.x + 11, y: w.y + 14, color: '#c0392b', count: 16 },
            { type: 'burst', x: w.x + 11, y: w.y + 14, color: '#2f6b2a', count: 12 },
            { type: 'say', text: line, ticks: 80 },
          );
        }

        for (const p of ctx.peers) {
          if (p.down && p.z <= WORM_CLEAR_Z && overlap(p.box, box)) {
            outcomes.push({ type: 'devour', targetId: p.id });
          }
        }
      }

      return outcomes;
    },
    drawables(ctx: CanvasRenderingContext2D, cameraY: number) {
      const [w1, w2] = getWormSprites();
      const items: Array<{ y: number; draw: () => void }> = [];

      for (const w of worms) {
        const baseY = Math.round(w.y - cameraY + 24);
        if (baseY < -10 || baseY - 24 > viewHeight + 10) continue;

        items.push({
          y: w.y + 24,
          draw: () => {
            const x = Math.round(w.x);
            if (w.t < WORM_WARN_TICKS) {
              const jitter = (w.t % 2 === 0 ? 1 : -1) * 1;
              ctx.fillStyle = '#b8873d';
              ctx.fillRect(x + 2 + jitter, baseY - 4, 18, 3);
              ctx.fillStyle = '#f2d28b';
              ctx.fillRect(x + 4 + jitter, baseY - 3, 14, 1);
              if (w.t / WORM_WARN_TICKS > 0.55) {
                ctx.fillStyle = '#3e2410';
                ctx.fillRect(x + 6, baseY - 2, 10, 1);
              }
              return;
            }

            let h = 24;
            if (w.t < WORM_WARN_TICKS + 10) {
              h = Math.max(6, Math.round(((w.t - WORM_WARN_TICKS + 1) / 10) * 24));
            } else if (w.t >= WORM_SINK_TICKS) {
              const rem = WORM_END_TICKS - w.t;
              h = Math.max(5, Math.round((rem / (WORM_END_TICKS - WORM_SINK_TICKS)) * 24));
            }

            const spr = (w.t >> 3) % 2 === 0 ? w1 : w2;
            ctx.drawImage(spr, 0, 0, 22, h, x, baseY - h, 22, h);

            ctx.fillStyle = '#b8873d';
            ctx.fillRect(x, baseY - 4, 22, 4);
            ctx.fillStyle = '#f2d28b';
            ctx.fillRect(x + 2, baseY - 3, 18, 1);
          },
        });
      }

      return items;
    },
  };
}
