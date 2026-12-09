import { describe, expect, it } from 'vitest';
import { DEFAULT_NAME, HAT_COLORS, MAX_NAME_LENGTH, isHatColor, nextHat, sanitizeName } from './profile';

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
});

describe('isHatColor', () => {
  it('accepts known hats and rejects anything else', () => {
    expect(isHatColor('red')).toBe(true);
    expect(isHatColor('black')).toBe(true);
    expect(isHatColor('orange')).toBe(false);
    expect(isHatColor('toString')).toBe(false);
    expect(isHatColor(1)).toBe(false);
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
});
