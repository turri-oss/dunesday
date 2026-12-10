import { OBJECT_SIZE } from '../sp_engine';

// Pixel-art sprites, defined as strings: each character is one pixel,
// looked up in PALETTE ('.' or any unknown character is transparent).

const PALETTE: Record<string, string> = {
  g: '#2f6b2a', // cloak green
  G: '#1d4a1a', // dark green
  m: '#9aa3ad', // metal
  M: '#5c636b', // dark metal
  w: '#f4f4f4',
  k: '#111111',
  r: '#c0392b',
  b: '#6b3d1c', // brown
  B: '#3e2410',
  c: '#3f8f3a', // cactus
  C: '#26612a',
  s: '#bfa06a', // stone light
  S: '#7d6a48',
  y: '#ffd23f',
  Y: '#c99a00',
  o: '#e07b28',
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

type SpriteKey = 'down' | 'left' | 'right' | 'crash' | keyof typeof OBJECT_SIZE;

let spritesCache: Record<SpriteKey, HTMLCanvasElement> | null = null;

export function getSprites(): Record<SpriteKey, HTMLCanvasElement> {
  if (!spritesCache) {
    spritesCache = {
      down: sprite([...skierBase, ...skisDown]),
      left: sprite([...skierBase, ...skisLeft]),
      right: sprite([...skierBase, ...skisRight]),
      crash: sprite(crashRows),
      cactus: sprite([
        '...cc...',
        '..cCcc..',
        'c.cccc..',
        'cccccc.c',
        '.cCccccc',
        '..cccc..',
        '..cCcc..',
        '..cccc..',
        '..cccc..',
        '..CCCC..',
      ]),
      rock: sprite(['..ssss..', '.ssssSs.', 'sssSSsSs', 'sSSsSSSS', '.SSSSSS.']),
      skull: sprite(['.wwww.', 'wwwwww', 'wkwwkw', 'wwwwww', '.wkkw.', '.w.w..']),
      tumble: sprite([
        '..bBb..',
        '.b.B.b.',
        'bB.b.Bb',
        'B.bBb.B',
        'bB.b.Bb',
        '.b.B.b.',
        '..bBb..',
      ]),
      coin: sprite(['.yyy.', 'yYyYy', 'yYYYy', 'yYyYy', '.yyy.']),
      ramp: sprite([
        '..........ooo',
        '.......ooooob',
        '....oooooobbb',
        '.oooooobbbbbb',
        'oobbbbbbbbbbb',
      ]),
      flag: sprite(['kgggg', 'kgggG', 'kgg..', 'k....', 'k....', 'k....']),
    };
    if (import.meta.env.DEV) {
      for (const [type, size] of Object.entries(OBJECT_SIZE)) {
        const s = spritesCache[type as keyof typeof OBJECT_SIZE];
        if (s.width !== size.w || s.height !== size.h) console.error(`OBJECT_SIZE.${type} does not match its sprite`);
      }
    }
  }
  return spritesCache;
}
