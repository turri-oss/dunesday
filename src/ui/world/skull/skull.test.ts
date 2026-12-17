import { describe, expect, it, vi } from 'vitest';
import { SKULL_CLEAR_Z, Skulls, slopeSkull } from './skull';
import { SKULL_SIZE, getSkullSprite } from './sprites';

describe('Skulls standalone obstacle', () => {
  it('builds a skull sprite matching SKULL_SIZE and spawns deterministically', () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const sprite = getSkullSprite();
    spy.mockRestore();
    expect({ w: sprite.width, h: sprite.height }).toEqual(SKULL_SIZE);
    expect(slopeSkull(17, 1, 80)).toEqual(slopeSkull(17, 1, 80));
  });

  it('clears above SKULL_CLEAR_Z and shatters on ground-level impact', () => {
    const skulls = new Skulls();
    skulls.items = [{ id: 0, x: 50, y: 120 }];
    const box = { x: 50, y: 122, w: 7, h: 8 };

    expect(skulls.hits(box, SKULL_CLEAR_Z + 1)).toBe(false);
    expect(skulls.items).toHaveLength(1);

    expect(skulls.hits(box, 0)).toBe(true);
    expect(skulls.items).toHaveLength(0);
  });
});
