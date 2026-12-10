import { describe, expect, it } from 'vitest';
import { SLOPE_W } from './constants';
import { slopeObject, spawnGap } from './slope';

describe('slopeObject', () => {
  it('generates the same object for the same seed, index and distance', () => {
    expect(slopeObject(1234, 7, 500)).toEqual(slopeObject(1234, 7, 500));
  });

  it('generates different slopes for different seeds', () => {
    const a = Array.from({ length: 20 }, (_, i) => slopeObject(1, i, 0));
    const b = Array.from({ length: 20 }, (_, i) => slopeObject(2, i, 0));
    expect(a).not.toEqual(b);
  });

  it('places objects within the slope and gives only tumbleweeds sideways speed', () => {
    for (let i = 0; i < 500; i++) {
      const o = slopeObject(99, i, 0);
      expect(o.id).toBe(i);
      expect(o.x).toBeGreaterThanOrEqual(0);
      expect(o.x).toBeLessThan(SLOPE_W);
      if (o.type !== 'tumble') expect(o.vx).toBe(0);
    }
  });
});

describe('spawnGap', () => {
  it('shrinks further down the slope and never drops below its floor', () => {
    expect(spawnGap(0)).toBeLessThanOrEqual(10);
    expect(spawnGap(6000)).toBeLessThan(spawnGap(0));
    expect(spawnGap(1e9)).toBe(spawnGap(1e8));
    expect(spawnGap(1e9)).toBeGreaterThan(0);
  });
});
