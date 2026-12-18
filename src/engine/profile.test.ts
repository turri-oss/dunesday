/**
 * Unit tests for skier display names and Santa hat colour utilities.
 * Functional specs: engine:skier-profiles
 */

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_HAT,
  DEFAULT_NAME,
  HAT_COLORS,
  HATS,
  hatHex,
  isHatColor,
  nextHat,
  randomHatColor,
  randomSkierName,
  sanitizeHat,
  sanitizeName,
} from './profile';

describe('engine:skier-profiles', () => {
  it('defines 7 ordered preset hats defaulting to red', () => {
    expect(DEFAULT_HAT).toBe('red');
    expect(HAT_COLORS).toEqual(['red', 'green', 'blue', 'gold', 'purple', 'pink', 'black']);
    expect(hatHex('red')).toBe(HATS.red);
    expect(hatHex('#123456')).toBe('#123456');
  });

  it('validates and sanitizes hat colours', () => {
    expect(isHatColor('gold')).toBe(true);
    expect(isHatColor('#AaBbCc')).toBe(true);
    expect(isHatColor('#12345')).toBe(false);
    expect(isHatColor('orange')).toBe(false);

    expect(sanitizeHat('#AaBbCc')).toBe('#aabbcc');
    expect(sanitizeHat('blue')).toBe('blue');
    expect(sanitizeHat('invalid')).toBe('red');
    expect(sanitizeHat(123)).toBe('red');
  });

  it('cycles preset hats forward and backward and handles custom hats', () => {
    expect(nextHat('red', 1)).toBe('green');
    expect(nextHat('red', -1)).toBe('black');
    expect(nextHat('black', 1)).toBe('red');
    expect(nextHat('#112233', 1)).toBe('red');
    expect(nextHat('#112233', -1)).toBe('black');
  });

  it('generates vivid random hat colours and skier names', () => {
    const color = randomHatColor(() => 0.5);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(randomSkierName(() => 0.5)).toBe('SKIER 550');
  });

  it('sanitizes display names', () => {
    expect(sanitizeName('  doom!@# 99-x  ')).toBe('DOOM 99-X');
    expect(sanitizeName('abcdefghijklmnop')).toBe('ABCDEFGHIJ');
    expect(sanitizeName('   !!!   ')).toBe(DEFAULT_NAME);
    expect(sanitizeName(null, 'GUEST')).toBe('GUEST');
  });
});
