/** Dimensions of an emerging sandworm sprite. */
export const WORM_SIZE = { w: 22, h: 24 } as const;

const WORM_PALETTE: Record<string, string> = {
  b: '#6b3d1c',
  B: '#3e2410',
  o: '#e07b28',
  w: '#f4f4f4',
  k: '#111111',
  r: '#c0392b',
  s: '#bfa06a',
  S: '#7d6a48',
};

function createSprite(rows: string[]): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = rows[0].length;
  off.height = rows.length;
  const ctx = off.getContext('2d');
  if (!ctx) return off;
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = WORM_PALETTE[ch];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }),
  );
  return off;
}

const worm1Rows = [
  '......BBBBBBBBBB......',
  '....BBooooooooooBB....',
  '...BoobbbbbbbbbbooB...',
  '..BobbbwkkkkkkwbbboB..',
  '..BobbwkrrrrrrkwbboB..',
  '.BobbwkrkkkkkkrkwbboB.',
  '.BobbkrkkwkkwkkrkbboB.',
  '.BobbkrkkkkkkkkkrkbboB',
  '.BobbkrkkwkkwkkrkbboB.',
  '.BobbwkrkkkkkkrkwbboB.',
  '..BobbwkrrrrrrkwbboB..',
  '..BobbbwkkkkkkwbbboB..',
  '...BoobbbbbbbbbbooB...',
  '....BBooooooooooBB....',
  '...BbbbbBBBBBBbbbbB...',
  '..BoobbbbbbbbbbbbooB..',
  '..BbbbbBBBBBBBBbbbbB..',
  '.BoobbbbbbbbbbbbbbooB.',
  '.BbbbbBBBBBBBBBBbbbbB.',
  '.BoobbbbbbbbbbbbbbooB.',
  'sSBBBBbbbbbbbbbbBBBBSs',
  'ssSSSSBBBBBBBBBBSSSSss',
  '.ssssSSSSSSSSSSSSssss.',
  '...ssssssSSSSssssss...',
];

const worm2Rows = [
  '......BBBBBBBBBB......',
  '....BBooooooooooBB....',
  '...BoobbbbbbbbbbooB...',
  '..BobbbkwkkkkwkbbboB..',
  '..BobbkrwrrrrwrkbbboB.',
  '.BobbkrkwkkkkwkrkbboB.',
  '.BobbkrkkkkkkkkkrkbboB',
  '.BobbkrkkwkkwkkrkbboB.',
  '.BobbkrkwkkkkwkrkbboB.',
  '..BobbkrwrrrrwrkbboB..',
  '..BobbbkwkkkkwkbbboB..',
  '...BoobbbwkkwbbbbooB..',
  '....BbbbbbbbbbbbboB...',
  '....BBooooooooooBB....',
  '..BbbbbBBBBBBBbbbbB...',
  '.BoobbbbbbbbbbbbooB...',
  '..BbbbbBBBBBBBBbbbbB..',
  '..BoobbbbbbbbbbbbbbooB',
  '.BbbbbBBBBBBBBBBbbbbB.',
  '.BoobbbbbbbbbbbbbbooB.',
  'SsBBBBbbbbbbbbbbBBBBsS',
  'ssSSSSBBBBBBBBBBSSSSss',
  '..sssSSSSSSSSSSSSsss..',
  '....sssssSSSSsssss....',
];

export interface WormSprites {
  worm1: HTMLCanvasElement;
  worm2: HTMLCanvasElement;
}

let wormSpritesCache: WormSprites | null = null;

export function getWormSprites(): WormSprites {
  if (!wormSpritesCache) {
    wormSpritesCache = {
      worm1: createSprite(worm1Rows),
      worm2: createSprite(worm2Rows),
    };
  }
  return wormSpritesCache;
}
