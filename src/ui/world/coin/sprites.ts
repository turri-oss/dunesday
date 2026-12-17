export const COIN_SIZE = { w: 5, h: 5 } as const;

const PALETTE: Record<string, string> = {
  y: '#ffd23f',
  Y: '#c99a00',
};

const coinRows = ['.yyy.', 'yYyYy', 'yYYYy', 'yYyYy', '.yyy.'];

let cache: HTMLCanvasElement | null = null;

export function getCoinSprite(): HTMLCanvasElement {
  if (!cache) {
    const off = document.createElement('canvas');
    off.width = coinRows[0].length;
    off.height = coinRows.length;
    const ctx = off.getContext('2d');
    if (ctx) {
      coinRows.forEach((row, y) =>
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
