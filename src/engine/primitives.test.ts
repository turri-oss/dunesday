/**
 * Unit tests for slope constants, deterministic PRNG/hashing, and FixedClock.
 * Functional specs: engine:simulation-primitives
 */

import { describe, expect, it } from 'vitest';
import {
  FixedClock,
  H,
  PLAYER_SCREEN_Y,
  SLOPE_W,
  START_LIVES,
  TICK_MS,
  TICK_RATE,
  hashString,
  mix,
  randomSeed,
  rng,
} from './index';

describe('engine:simulation-primitives', () => {
  it('exposes slope and tick constants', () => {
    expect(SLOPE_W).toBe(400);
    expect(H).toBe(240);
    expect(PLAYER_SCREEN_Y).toBe(70);
    expect(START_LIVES).toBe(3);
    expect(TICK_RATE).toBe(60);
    expect(TICK_MS).toBeCloseTo(1000 / 60);
  });

  it('rng produces identical sequences for identical seeds', () => {
    const a = rng(12345);
    const b = rng(12345);
    const c = rng(54321);
    const seqA = [a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b()];
    const seqC = [c(), c(), c(), c()];
    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('mix and hashString are deterministic unsigned 32-bit hashes', () => {
    expect(mix(1, 2)).toBe(mix(1, 2));
    expect(mix(1, 2)).not.toBe(mix(2, 1));
    expect(hashString('desert-room')).toBe(hashString('desert-room'));
    expect(hashString('desert-room')).not.toBe(hashString('other-room'));
    expect(randomSeed()).toBeGreaterThanOrEqual(0);
  });

  it('FixedClock clamps stalls and preserves fractional remainder', () => {
    const clock = new FixedClock();
    expect(clock.advance(10)).toBe(0);
    expect(clock.advance(10)).toBe(1);
    // 20ms total - 16.666ms = ~3.333ms left; +14ms = ~17.333ms -> 1 tick
    expect(clock.advance(14)).toBe(1);
    // Clamps > 250ms to 250ms (15 ticks at 60 Hz)
    expect(clock.advance(5000)).toBe(15);
    expect(clock.advance(-100)).toBe(0);
  });
});
