import { describe, expect, it } from 'vitest';
import { isValidRoomCode, sanitizeProfile, sanitizeState, type SkierState } from './protocol';

const valid: SkierState = {
  run: 1,
  x: 90,
  y: 500,
  z: 0,
  vx: 1.5,
  speed: 3,
  dir: 0,
  crashed: false,
  over: false,
  score: 120,
  lives: 3,
};

describe('isValidRoomCode', () => {
  it('accepts 3-32 lowercase letters, digits and dashes', () => {
    expect(isValidRoomCode('abc')).toBe(true);
    expect(isValidRoomCode('dune-42')).toBe(true);
    expect(isValidRoomCode('a'.repeat(32))).toBe(true);
  });

  it('rejects codes that are too short, too long or have other characters', () => {
    expect(isValidRoomCode('ab')).toBe(false);
    expect(isValidRoomCode('a'.repeat(33))).toBe(false);
    expect(isValidRoomCode('Dune')).toBe(false);
    expect(isValidRoomCode('dune room')).toBe(false);
  });
});

describe('sanitizeState', () => {
  it('returns an equal copy of a valid state', () => {
    const out = sanitizeState(valid);
    expect(out).toEqual(valid);
    expect(out).not.toBe(valid);
  });

  it('clamps out-of-range numbers and floors integers', () => {
    const out = sanitizeState({ ...valid, speed: 999, vx: -100, lives: 3.7, run: 2.9 });
    expect(out).toMatchObject({ speed: 50, vx: -20, lives: 3, run: 2 });
  });

  it('drops unknown fields', () => {
    expect(sanitizeState({ ...valid, evil: true })).not.toHaveProperty('evil');
  });

  it('rejects non-objects, missing fields and bad values', () => {
    expect(sanitizeState(null)).toBeNull();
    expect(sanitizeState('state')).toBeNull();
    expect(sanitizeState({ ...valid, x: undefined })).toBeNull();
    expect(sanitizeState({ ...valid, y: Number.NaN })).toBeNull();
    expect(sanitizeState({ ...valid, speed: Infinity })).toBeNull();
    expect(sanitizeState({ ...valid, dir: 3 })).toBeNull();
    expect(sanitizeState({ ...valid, crashed: 'no' })).toBeNull();
  });
});

describe('sanitizeProfile', () => {
  it('keeps a valid preset or custom hex hat profile', () => {
    expect(sanitizeProfile('ann', 'gold')).toEqual({ name: 'ANN', hat: 'gold' });
    expect(sanitizeProfile('ann', '#FF5C8D')).toEqual({ name: 'ANN', hat: '#ff5c8d' });
  });

  it('falls back to defaults for bad input', () => {
    expect(sanitizeProfile(null, 'orange')).toEqual({ name: 'SKIER', hat: 'red' });
    expect(sanitizeProfile(null, '#12345')).toEqual({ name: 'SKIER', hat: 'red' });
  });
});
