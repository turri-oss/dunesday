import { describe, expect, it, vi } from 'vitest';
import {
  Sandworms,
  WORM_CLEAR_Z,
  WORM_WARN_TICKS,
  slopeWorm,
  wormGap,
} from './sandworm';
import { WORM_SIZE, getWormSprites } from './sprites';

describe('getWormSprites', () => {
  it('builds both animation frames matching WORM_SIZE', () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { worm1, worm2 } = getWormSprites();
    spy.mockRestore();
    expect({ w: worm1.width, h: worm1.height }).toEqual(WORM_SIZE);
    expect({ w: worm2.width, h: worm2.height }).toEqual(WORM_SIZE);
  });
});

describe('slopeWorm & wormGap', () => {
  it('spawns deterministic sandworms within the field bounds ahead of cameraY', () => {
    expect(slopeWorm(42, 3, 200)).toEqual(slopeWorm(42, 3, 200));
    expect(wormGap(42, 3)).toBe(wormGap(42, 3));
    for (let i = 0; i < 100; i++) {
      const w = slopeWorm(77, i, 300, 400);
      expect(w.x).toBeGreaterThanOrEqual(0);
      expect(w.x + WORM_SIZE.w).toBeLessThanOrEqual(400);
      expect(w.y).toBeGreaterThan(300 + 70);
      expect(w.y).toBeLessThan(300 + 240);
    }
  });
});

describe('Sandworms standalone simulation', () => {
  it('stays harmless during wormsign, reports eruption, and collides only below WORM_CLEAR_Z', () => {
    const worms = new Sandworms();
    const targetBox = { x: 197, y: 80, w: 7, h: 8 };
    worms.worms = [{ id: 0, x: 190, y: 70, t: 0 }];

    // Underground wormsign does not register a hit.
    expect(worms.step(123, 0)).toEqual([]);
    expect(worms.hits(targetBox, 0)).toBeNull();

    // Eruption tick emits the burst position and activates the jaws hitbox.
    worms.worms[0].t = WORM_WARN_TICKS - 1;
    const eruptions = worms.step(123, 0);
    expect(eruptions).toHaveLength(1);

    // High altitude clears the surfaced worm; ground level collides.
    expect(worms.hits(targetBox, WORM_CLEAR_Z + 1)).toBeNull();
    expect(worms.hits(targetBox, 0)).not.toBeNull();
  });

  it('spawns worms as cameraY advances and resets automatically on a new seed', () => {
    const worms = new Sandworms();
    const fakeCtx = {} as CanvasRenderingContext2D;

    worms.step(777, 300);
    expect(worms.drawables(fakeCtx, 300).length).toBeGreaterThan(0);

    worms.step(888, 0);
    expect(worms.drawables(fakeCtx, 0)).toHaveLength(0);
  });
});
