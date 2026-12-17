import { describe, expect, it, vi } from 'vitest';
import { RAMP_LINE, Ramps, slopeRamp } from './ramp';
import { RAMP_SIZE, getRampSprite } from './sprites';

describe('Ramps standalone launcher', () => {
  it('builds a ramp sprite matching RAMP_SIZE and spawns deterministically', () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const sprite = getRampSprite();
    spy.mockRestore();
    expect({ w: sprite.width, h: sprite.height }).toEqual(RAMP_SIZE);
    expect(slopeRamp(31, 1, 250)).toEqual(slopeRamp(31, 1, 250));
  });

  it('launches grounded skiers with speed-scaled upward velocity and ignores airborne ones', () => {
    const ramps = new Ramps();
    ramps.items = [{ id: 0, x: 110, y: 200 }];
    const box = { x: 112, y: 201, w: 7, h: 8 };

    expect(ramps.launch(box, 5, 3)).toBeNull();
    const hit = ramps.launch(box, 0, 3);
    expect(hit).toEqual({ vz: 2.6 + 3 * 0.3, message: RAMP_LINE });
    // Ramps stay intact so trailing skiers can also launch off them.
    expect(ramps.items).toHaveLength(1);
  });
});
