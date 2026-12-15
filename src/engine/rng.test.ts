import { describe, expect, it } from 'vitest';
import { hashString, mix, rng } from './rng';

describe('rng', () => {
  it('produces the same sequence for the same seed', () => {
    const a = rng(42);
    const b = rng(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it('produces numbers in [0, 1)', () => {
    const r = rng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('produces different sequences for different seeds', () => {
    expect(rng(1)()).not.toBe(rng(2)());
  });
});

describe('mix', () => {
  it('is deterministic and returns an unsigned 32-bit integer', () => {
    const h = mix(123, 456);
    expect(mix(123, 456)).toBe(h);
    expect(Number.isInteger(h)).toBe(true);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThan(2 ** 32);
  });

  it('depends on argument order', () => {
    expect(mix(1, 2)).not.toBe(mix(2, 1));
  });
});

describe('hashString', () => {
  it('matches the FNV-1a offset basis for the empty string', () => {
    expect(hashString('')).toBe(0x811c9dc5);
  });

  it('gives the same seed for the same room code and different seeds for different codes', () => {
    expect(hashString('dune-room')).toBe(hashString('dune-room'));
    expect(hashString('dune-room')).not.toBe(hashString('dune-roon'));
  });
});
