/** Santa hat colours a player can pick, and how they look. */
export const HATS = {
  red: '#d42a2a',
  green: '#2fa84f',
  blue: '#2a6fd4',
  gold: '#f0b400',
  purple: '#8e44ad',
  pink: '#ff6fae',
  black: '#2a2a2a',
} as const;

export type HatColor = keyof typeof HATS;

export const HAT_COLORS = Object.keys(HATS) as HatColor[];
export const DEFAULT_HAT: HatColor = 'red';
export const DEFAULT_NAME = 'SKIER';
export const MAX_NAME_LENGTH = 10;

export interface Profile {
  name: string;
  hat: HatColor;
}

export function isHatColor(v: unknown): v is HatColor {
  return typeof v === 'string' && Object.hasOwn(HATS, v);
}

/** Upper-case letters, digits, spaces and dashes only, at most MAX_NAME_LENGTH long. */
export function sanitizeName(v: unknown): string {
  const name = typeof v === 'string' ? v.toUpperCase().replace(/[^A-Z0-9 -]/g, '').trim() : '';
  return name.slice(0, MAX_NAME_LENGTH) || DEFAULT_NAME;
}

/** The hat after (or, with step -1, before) the given one. */
export function nextHat(hat: HatColor, step = 1): HatColor {
  const i = HAT_COLORS.indexOf(hat);
  return HAT_COLORS[(i + step + HAT_COLORS.length) % HAT_COLORS.length];
}
