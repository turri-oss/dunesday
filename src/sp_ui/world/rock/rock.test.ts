import { describe, expect, it, vi } from 'vitest';
import { ROCK_CLEAR_Z, Rocks, slopeRock } from './rock';
import { ROCK_SIZE, getRockSprite } from './sprites';

describe('Rocks standalone obstacle', () => {
  it('builds a rock sprite matching ROCK_SIZE and spawns deterministically', () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const sprite = getRockSprite();
    spy.mockRestore();
    expect({ w: sprite.width, h: sprite.height }).toEqual(ROCK_SIZE);
    expect(slopeRock(42, 2, 150)).toEqual(slopeRock(42, 2, 150));
  });

  it('collides at ground level, clears above ROCK_CLEAR_Z, and stays intact after impact', () => {
    const rocks = new Rocks();
    rocks.items = [{ id: 0, x: 80, y: 180 }];
    const box = { x: 81, y: 181, w: 7, h: 8 };

    expect(rocks.hits(box, ROCK_CLEAR_Z + 1)).toBe(false);
    expect(rocks.hits(box, 0)).toBe(true);
    expect(rocks.items).toHaveLength(1);
  });
});
