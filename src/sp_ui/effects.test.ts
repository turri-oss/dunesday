import { describe, expect, it } from 'vitest';
import { H } from './constants';
import { Effects } from './effects';

describe('Effects ski tracks', () => {
  it('connects consecutive grounded positions into continuous track segments', () => {
    const fx = new Effects();
    fx.trail('self', 100, 70, true);
    expect(fx.tracks).toHaveLength(0);

    fx.trail('self', 101, 72.6, true);
    fx.trail('self', 103, 75.2, true);
    expect(fx.tracks).toHaveLength(2);
    expect(fx.tracks[0]).toMatchObject({ x0: 100, y0: 86, x1: 101, y1: 88.6 });
    expect(fx.tracks[1]).toMatchObject({ x0: 101, y0: 88.6, x1: 103, y1: 91.2 });
  });

  it('leaves a gap in the ski trace while the skier is airborne and resumes on landing', () => {
    const fx = new Effects();
    fx.trail('self', 100, 70, true);
    fx.trail('self', 100, 72.6, true);
    expect(fx.tracks).toHaveLength(1);

    fx.trail('self', 100, 78, false);
    fx.trail('self', 100, 84, false);
    expect(fx.tracks).toHaveLength(1);

    fx.trail('self', 100, 90, true);
    expect(fx.tracks).toHaveLength(1);
    fx.trail('self', 100, 92.6, true);
    expect(fx.tracks).toHaveLength(2);
    expect(fx.tracks[1]).toMatchObject({ x0: 100, y0: 106, x1: 100, y1: 108.6 });
  });
});

describe('Effects snowfall', () => {
  it('initializes snowflakes immediately and wraps falling flakes back to the top', () => {
    const fx = new Effects();
    expect(fx.snow.length).toBeGreaterThan(0);

    const flake = fx.snow[0];
    flake.y = H + 2.9;
    flake.vy = 1;
    fx.tickSnow();
    expect(flake.y).toBe(-3);
  });
});
