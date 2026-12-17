export const SKULL_SIZE = { w: 6, h: 6 } as const;

const PALETTE: Record<string, string> = {
  w: '#f4f4f4',
  k: '#111111',
};

const skullRows = ['.wwww.', 'wwwwww', 'wkwwkw', 'wwwwww', '.wkkw.', '.w.w..'];

let cache: HTMLCanvasElement | null = null;

export function getSkullSprite(): HTMLCanvasElement {
  if (!cache) {
    const off = document.createElement('canvas');
    off.width = skullRows[0].length;
    off.height = skullRows.length;
    const ctx = off.getContext('2d');
    if (ctx) {
      skullRows.forEach((row, y) =>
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
