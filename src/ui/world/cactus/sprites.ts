export const CACTUS_SIZE = { w: 8, h: 10 } as const;

const PALETTE: Record<string, string> = {
  c: '#3f8f3a',
  C: '#26612a',
};

const cactusRows = [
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
];

let cache: HTMLCanvasElement | null = null;

export function getCactusSprite(): HTMLCanvasElement {
  if (!cache) {
    const off = document.createElement('canvas');
    off.width = cactusRows[0].length;
    off.height = cactusRows.length;
    const ctx = off.getContext('2d');
    if (ctx) {
      cactusRows.forEach((row, y) =>
        [...row].forEach((ch, x) => {
          const col = PALETTE[ch];
          if (col) {
            ctx.fillStyle = col;
            ctx.fillRect(x, y, 1, 1);
          }
        }),
      );
    }
    cache = off;
  }
  return cache;
}
