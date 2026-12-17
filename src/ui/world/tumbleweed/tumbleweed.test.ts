import { describe, expect, it, vi } from 'vitest';
import { TUMBLE_SIZE, getTumbleweedSprite } from './sprites';
import { TUMBLE_CLEAR_Z, Tumbleweeds, slopeTumbleweed } from './tumbleweed';

describe('Tumbleweeds standalone rolling hazard', () => {
  it('builds a sprite matching TUMBLE_SIZE and gives every tumbleweed sideways velocity', () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const sprite = getTumbleweedSprite();
    spy.mockRestore();
    expect({ w: sprite.width, h: sprite.height }).toEqual(TUMBLE_SIZE);
    const t = slopeTumbleweed(77, 0, 100);
    expect(t).toEqual(slopeTumbleweed(77, 0, 100));
    expect(t.vx).not.toBe(0);
  });

  it('rolls sideways, bounces off field edges, and shatters on ground-level impact', () => {
    const weeds = new Tumbleweeds({ fieldWidth: 400 });
    weeds.items = [{ id: 0, x: 0.2, y: 150, vx: -0.5, t: 0 }];
    weeds.step(10, 0);
    expect(weeds.items[0].vx).toBe(0.5);

    const box = { x: 0, y: 153, w: 7, h: 8 };
    expect(weeds.hits(box, TUMBLE_CLEAR_Z + 1)).toBe(false);
    expect(weeds.hits(box, 0)).toBe(true);
    expect(weeds.items).toHaveLength(0);
  });
});
