/**
 * Pixel-art sprite atlas for the skier, Santa hat, crash pose, and HUD life icon.
 * Functional specs: ui:visual-effects-and-sprites, ui:canvas-renderer
 */

import { hatHex, type HatColor } from '../engine';

export const HAT_OFFSET_Y = -3;

const PALETTE: Record<string, string> = {
  g: '#2f6b2a',
  G: '#1d4a1a',
  m: '#9aa3ad',
  M: '#5c636b',
  w: '#f4f4f4',
  k: '#111111',
  r: '#c0392b',
  e: '#7cfc00',
};

function makeSprite(rows: string[], palette: Record<string, string> = PALETTE): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const col = palette[row[x]];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

const SKIER_BASE = [
  '...GgggG...',
  '..GgmmmgG..',
  '..GmMmMmG..',
  '..GmekemG..',
  '..GmmmmmG..',
  '..GmMkMmG..',
  '.GgMmmmMgG.',
  'GggmmmmmggG',
  'GgmmMgMmmgG',
  'GgmgggggmgG',
  'GgmgGgGgmgG',
  '.gmgGgGgmg.',
  '..gMMgMMg..',
  '..gMM.MMg..',
  '..MM...MM..',
];

const SKIS_DOWN = ['..rr...rr..', '..rr...rr..', '..rr...rr..'];
const SKIS_LEFT = ['rrr....rrr.', '.rrr....rrr', '...........'];
const SKIS_RIGHT = ['.rrr....rrr', 'rrr....rrr.', '...........'];

const CRASH_ROWS = [
  '...........',
  '...........',
  '..r.....r..',
  '...r...r...',
  'GgggmmmmggG',
  'GgmmmekemgG',
  'GgmMmmmMmgG',
  'GgggMkMgggG',
  '.GgggggggG.',
  '..MM.r.MM..',
  '.....r.....',
];

const HAT_ROWS = ['.......ww..', '.....hhhw..', '...hhhhh...', '..wwwwwww..'];

const LIFE_ROWS = ['.wwww.', 'wwwwww', 'wkwwkw', 'wwwwww', '.wkkw.', '.w.w..'];

// ui:visual-effects-and-sprites - cached sprite atlas
export const sprites = {
  down: makeSprite([...SKIER_BASE, ...SKIS_DOWN]),
  left: makeSprite([...SKIER_BASE, ...SKIS_LEFT]),
  right: makeSprite([...SKIER_BASE, ...SKIS_RIGHT]),
  crash: makeSprite(CRASH_ROWS),
  life: makeSprite(LIFE_ROWS),
};

const hatCache = new Map<string, HTMLCanvasElement>();
const MAX_HAT_CACHE = 128;

// ui:visual-effects-and-sprites - cached Santa hat sprite for a HatColor
export function hatSprite(hat: HatColor): HTMLCanvasElement {
  const hex = hatHex(hat);
  const cached = hatCache.get(hex);
  if (cached) return cached;
  if (hatCache.size >= MAX_HAT_CACHE) {
    const first = hatCache.keys().next().value;
    if (first !== undefined) hatCache.delete(first);
  }
  const c = makeSprite(HAT_ROWS, { h: hex, w: '#f4f4f4' });
  hatCache.set(hex, c);
  return c;
}
