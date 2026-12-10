import { describe, expect, it } from 'vitest';
import { H } from './constants';
import { Effects } from './effects';

describe('Effects bursts, announcements and dunes', () => {
  it('spawns particle bursts, counts down messages, and wraps dune streaks', () => {
    const fx = new Effects();
    fx.reset();
    expect(fx.msg).toBe('DOOM DESCENDS!');
    expect(fx.msgT).toBe(90);

    fx.burst(100, 120, '#ffd23f', 6);
    expect(fx.particles).toHaveLength(6);

    fx.dunes[0].y = -4;
    fx.tick(2.6);
    expect(fx.msgT).toBe(89);
    expect(fx.dunes[0].y).toBe(H + 5);
  });
});
