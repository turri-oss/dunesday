export const FLAG_SIZE = { w: 5, h: 6 } as const;

const PALETTE: Record<string, string> = {
  k: '#111111',
  g: '#2f6b2a',
  G: '#1d4a1a',
};

const flagRows = ['kgggg', 'kgggG', 'kgg..', 'k....', 'k....', 'k....'];

let cache: HTMLCanvasElement | null = null;

export function getFlagSprite(): HTMLCanvasElement {
  if (!cache) {
    const off = document.createElement('canvas');
    off.width = flagRows[0].length;
    off.height = flagRows.length;
    const ctx = off.getContext('2d');
    if (ctx) {
      flagRows.forEach((row, y) =>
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
