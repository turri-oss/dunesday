import { describe, expect, it } from 'vitest';
import { FixedClock } from './clock';
import { TICK_MS } from './constants';

describe('FixedClock', () => {
  it('returns no ticks before a full tick has elapsed', () => {
    const clock = new FixedClock();
    expect(clock.advance(TICK_MS / 2)).toBe(0);
  });

  it('carries leftover time over to the next call', () => {
    const clock = new FixedClock();
    expect(clock.advance(TICK_MS * 0.6)).toBe(0);
    expect(clock.advance(TICK_MS * 0.6)).toBe(1);
  });

  it('returns several ticks for a longer frame', () => {
    const clock = new FixedClock();
    expect(clock.advance(TICK_MS * 3 + 1)).toBe(3);
  });

  it('caps catch-up after a long stall', () => {
    const clock = new FixedClock();
    expect(clock.advance(10_000)).toBe(Math.floor(250 / TICK_MS));
  });

  it('ignores negative elapsed time', () => {
    const clock = new FixedClock();
    expect(clock.advance(-100)).toBe(0);
    expect(clock.advance(TICK_MS)).toBe(1);
  });
});
