import { describe, expect, it, vi } from 'vitest';
import { CACTUS_CLEAR_Z, Cacti, slopeCactus } from './cactus';
import { CACTUS_SIZE, getCactusSprite } from './sprites';

describe('Cacti standalone obstacle', () => {
  it('builds a cactus sprite matching CACTUS_SIZE and spawns deterministically', () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const sprite = getCactusSprite();
    spy.mockRestore();
    expect({ w: sprite.width, h: sprite.height }).toEqual(CACTUS_SIZE);
    expect(slopeCactus(99, 4, 100)).toEqual(slopeCactus(99, 4, 100));
  });

  it('collides at ground level, clears when jumping above CACTUS_CLEAR_Z, and stays standing after impact', () => {
    const cacti = new Cacti();
    cacti.items = [{ id: 0, x: 100, y: 200 }];
    const box = { x: 101, y: 206, w: 7, h: 8 };

    expect(cacti.hits(box, CACTUS_CLEAR_Z + 1)).toBe(false);
    expect(cacti.hits(box, 0)).toBe(true);
    // Cacti remain standing after a collision.
    expect(cacti.items).toHaveLength(1);
  });
});
