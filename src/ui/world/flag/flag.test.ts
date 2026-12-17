import { describe, expect, it, vi } from 'vitest';
import { FLAG_LINE, FLAG_POINTS, Flags, slopeFlag } from './flag';
import { FLAG_SIZE, getFlagSprite } from './sprites';

describe('Flags standalone pickup', () => {
  it('builds a flag sprite matching FLAG_SIZE and spawns deterministically', () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const sprite = getFlagSprite();
    spy.mockRestore();
    expect({ w: sprite.width, h: sprite.height }).toEqual(FLAG_SIZE);
    expect(slopeFlag(55, 2, 300)).toEqual(slopeFlag(55, 2, 300));
  });

  it('awards FLAG_POINTS with FLAG_LINE and removes the flag on collection', () => {
    const flags = new Flags();
    flags.items = [{ id: 0, x: 90, y: 200 }];

    const picked = flags.collect({ x: 90, y: 201, w: 7, h: 8 });
    expect(picked).toEqual([{ x: 92, y: 200, points: FLAG_POINTS, message: FLAG_LINE }]);
    expect(flags.items).toHaveLength(0);
  });
});
