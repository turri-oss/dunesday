export const ROCK_SIZE = { w: 8, h: 5 } as const;

const PALETTE: Record<string, string> = {
  s: '#bfa06a',
  S: '#7d6a48',
};

const rockRows = ['..ssss..', '.ssssSs.', 'sssSSsSs', 'sSSsSSSS', '.SSSSSS.'];

let cache: HTMLCanvasElement | null = null;

export function getRockSprite(): HTMLCanvasElement {
  if (!cache) {
    const off = document.createElement('canvas');
    off.width = rockRows[0].length;
    off.height = rockRows.length;
    const ctx = off.getContext('2d');
    if (ctx) {
      rockRows.forEach((row, y) =>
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
