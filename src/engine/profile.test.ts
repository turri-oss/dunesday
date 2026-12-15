import { describe, expect, it } from 'vitest';
import { Game } from './game';
import {
  DEFAULT_HAT,
  DEFAULT_NAME,
  HATS,
  HAT_COLORS,
  MAX_NAME_LENGTH,
  hatHex,
  isHatColor,
  nextHat,
  randomHatColor,
  randomSkierName,
  sanitizeHat,
  sanitizeName,
} from './profile';

describe('sanitizeName', () => {
  it('upper-cases and strips disallowed characters', () => {
    expect(sanitizeName('  bob_the.skier! ')).toBe('BOBTHESKIE');
    expect(sanitizeName('ann-1')).toBe('ANN-1');
  });

  it(`truncates to ${MAX_NAME_LENGTH} characters`, () => {
    expect(sanitizeName('abcdefghijklmnop')).toHaveLength(MAX_NAME_LENGTH);
  });

  it('falls back to the default name for empty or non-string input', () => {
    expect(sanitizeName('')).toBe(DEFAULT_NAME);
    expect(sanitizeName('!!!')).toBe(DEFAULT_NAME);
    expect(sanitizeName(42)).toBe(DEFAULT_NAME);
    expect(sanitizeName(undefined)).toBe(DEFAULT_NAME);
  });

  it('generates default names with a random 3-digit number', () => {
    for (let i = 0; i < 10; i++) {
      const name = randomSkierName();
      expect(name).toMatch(/^SKIER \d{3}$/);
      expect(name.length).toBeLessThanOrEqual(MAX_NAME_LENGTH);
    }
    expect(randomSkierName(() => 0)).toBe('SKIER 100');
    expect(randomSkierName(() => 0.9999)).toBe('SKIER 999');
  });
});

describe('isHatColor & sanitizeHat', () => {
  it('accepts preset hats and 6-digit hex colours, rejecting anything else', () => {
    expect(isHatColor('red')).toBe(true);
    expect(isHatColor('black')).toBe(true);
    expect(isHatColor('#ff5c8d')).toBe(true);
    expect(isHatColor('#5CE1E6')).toBe(true);
    expect(isHatColor('#12345')).toBe(false);
    expect(isHatColor('#zzzzzz')).toBe(false);
    expect(isHatColor('orange')).toBe(false);
    expect(isHatColor('toString')).toBe(false);
    expect(isHatColor(1)).toBe(false);
  });

  it('normalizes hex colours to lower-case and resolves hex for presets and custom hats', () => {
    expect(sanitizeHat('#5CE1E6')).toBe('#5ce1e6');
    expect(sanitizeHat('gold')).toBe('gold');
    expect(sanitizeHat('invalid')).toBe('red');
    expect(hatHex('red')).toBe(HATS.red);
    expect(hatHex('#5ce1e6')).toBe('#5ce1e6');
  });
});

describe('randomHatColor', () => {
  it('generates valid vivid #rrggbb colours across the hue wheel', () => {
    for (let i = 0; i < 20; i++) {
      const col = randomHatColor();
      expect(col).toMatch(/^#[0-9a-f]{6}$/);
      expect(isHatColor(col)).toBe(true);
    }

    const seq = [0.0, 0.8, 0.5, 0.55, 0.9, 0.4];
    let idx = 0;
    const c1 = randomHatColor(() => seq[idx++]);
    const c2 = randomHatColor(() => seq[idx++]);
    expect(c1).toMatch(/^#[0-9a-f]{6}$/);
    expect(c2).toMatch(/^#[0-9a-f]{6}$/);
    expect(c1).not.toBe(c2);
  });
});

describe('nextHat', () => {
  it('cycles forward and wraps around', () => {
    expect(nextHat('red')).toBe('green');
    expect(nextHat(HAT_COLORS[HAT_COLORS.length - 1])).toBe(HAT_COLORS[0]);
  });

  it('cycles backward and wraps around', () => {
    expect(nextHat('green', -1)).toBe('red');
    expect(nextHat('red', -1)).toBe(HAT_COLORS[HAT_COLORS.length - 1]);
  });

  it('returns cleanly to preset hats after using a custom random hex colour', () => {
    expect(nextHat('#12abef', 1)).toBe('red');
    expect(nextHat('#12abef', -1)).toBe('black');
  });

  it('defaults to red on startup', () => {
    expect(DEFAULT_HAT).toBe('red');
    expect(new Game().profile.hat).toBe('red');
  });
});
