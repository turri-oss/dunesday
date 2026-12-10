// Pixel-art skier, Santa hat, and HUD sprites, defined as strings: each character
// is one pixel, looked up in PALETTE ('.' or any unknown character is transparent).

const PALETTE: Record<string, string> = {
  g: '#2f6b2a', // cloak green
  G: '#1d4a1a', // dark green
  m: '#9aa3ad', // metal
  M: '#5c636b', // dark metal
  w: '#f4f4f4',
  k: '#111111',
  r: '#c0392b',
  e: '#7cfc00', // eye glow
};

function sprite(rows: string[], palette: Record<string, string> = PALETTE): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = rows[0].length;
  off.height = rows.length;
  const o = off.getContext('2d');
  if (!o) return off;
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = palette[ch];
      if (col) {
        o.fillStyle = col;
        o.fillRect(x, y, 1, 1);
      }
    }),
  );
  return off;
}

// Masked skier in a green hood; the skis change with the pose.
const skierBase = [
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
const skisDown = ['..rr...rr..', '..rr...rr..', '..rr...rr..'];
const skisLeft = ['rrr....rrr.', '.rrr....rrr', '...........'];
const skisRight = ['.rrr....rrr', 'rrr....rrr.', '...........'];

const crashRows = [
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

// Santa hat, sized to sit on the skier's hood: its bottom row overlaps the hood's top row.
const hatRows = ['.......ww..', '.....hhhw..', '...hhhhh...', '..wwwwwww..'];
export const HAT_OFFSET_Y = -3;

const hatCache = new Map<string, HTMLCanvasElement>();
const MAX_HAT_CACHE = 128;

/** A Santa hat in the given colour. */
export function hatSprite(color: string): HTMLCanvasElement {
  let s = hatCache.get(color);
  if (!s) {
    if (hatCache.size >= MAX_HAT_CACHE) hatCache.clear();
    s = sprite(hatRows, { h: color, w: '#f4f4f4' });
    hatCache.set(color, s);
  }
  return s;
}

type SpriteKey = 'down' | 'left' | 'right' | 'crash' | 'life';

let spritesCache: Record<SpriteKey, HTMLCanvasElement> | null = null;

export function getSprites(): Record<SpriteKey, HTMLCanvasElement> {
  if (!spritesCache) {
    spritesCache = {
      down: sprite([...skierBase, ...skisDown]),
      left: sprite([...skierBase, ...skisLeft]),
      right: sprite([...skierBase, ...skisRight]),
      crash: sprite(crashRows),
      life: sprite(['.wwww.', 'wwwwww', 'wkwwkw', 'wwwwww', '.wkkw.', '.w.w..']),
    };
  }
  return spritesCache;
}
