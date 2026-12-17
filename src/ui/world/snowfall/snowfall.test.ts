import { describe, expect, it } from 'vitest';
import { Snowfall } from './snowfall';

describe('Snowfall standalone overlay', () => {
  it('initializes snowflakes immediately and wraps falling flakes back to the top', () => {
    const snow = new Snowfall({ viewHeight: 240 });
    expect(snow.flakes.length).toBeGreaterThan(0);

    const flake = snow.flakes[0];
    flake.y = 242.9;
    flake.vy = 1;
    snow.tick();
    expect(flake.y).toBe(-3);
  });
});
