export const TUMBLE_SIZE = { w: 7, h: 7 } as const;

const PALETTE: Record<string, string> = {
  b: '#6b3d1c',
  B: '#3e2410',
};

const tumbleRows = [
  '..bBb..',
  '.b.B.b.',
  'bB.b.Bb',
  'B.bBb.B',
  'bB.b.Bb',
  '.b.B.b.',
  '..bBb..',
];

let cache: HTMLCanvasElement | null = null;

export function getTumbleweedSprite(): HTMLCanvasElement {
  if (!cache) {
    const off = document.createElement('canvas');
    off.width = tumbleRows[0].length;
    off.height = tumbleRows.length;
    const ctx = off.getContext('2d');
    if (ctx) {
      tumbleRows.forEach((row, y) =>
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
