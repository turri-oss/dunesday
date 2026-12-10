export const RAMP_SIZE = { w: 13, h: 5 } as const;

const PALETTE: Record<string, string> = {
  o: '#e07b28',
  b: '#6b3d1c',
};

const rampRows = [
  '..........ooo',
  '.......ooooob',
  '....oooooobbb',
  '.oooooobbbbbb',
  'oobbbbbbbbbbb',
];

let cache: HTMLCanvasElement | null = null;

export function getRampSprite(): HTMLCanvasElement {
  if (!cache) {
    const off = document.createElement('canvas');
    off.width = rampRows[0].length;
    off.height = rampRows.length;
    const ctx = off.getContext('2d');
    if (ctx) {
      rampRows.forEach((row, y) =>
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
