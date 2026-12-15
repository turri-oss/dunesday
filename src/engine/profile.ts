/** Preset Santa hat colours a player can cycle through, and how they look. */
export const HATS = {
  red: '#d42a2a',
  green: '#2fa84f',
  blue: '#2a6fd4',
  gold: '#f0b400',
  purple: '#8e44ad',
  pink: '#ff6fae',
  black: '#2a2a2a',
} as const;

export type PresetHatColor = keyof typeof HATS;

/** A preset hat name or any custom 6-digit `#rrggbb` hex colour. */
export type HatColor = PresetHatColor | `#${string}`;

export const HAT_COLORS = Object.keys(HATS) as PresetHatColor[];
export const DEFAULT_HAT: HatColor = 'red';
export const DEFAULT_NAME = 'SKIER';
export const MAX_NAME_LENGTH = 10;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export interface Profile {
  name: string;
  hat: HatColor;
}

export function isHatColor(v: unknown): v is HatColor {
  return typeof v === 'string' && (Object.hasOwn(HATS, v) || HEX_COLOR.test(v));
}

/** Normalizes a valid preset hat name or `#rrggbb` hex colour, falling back to `'red'`. */
export function sanitizeHat(v: unknown): HatColor {
  if (!isHatColor(v)) return DEFAULT_HAT;
  return Object.hasOwn(HATS, v) ? v : (v.toLowerCase() as `#${string}`);
}

/** Resolves a preset hat name or custom `#rrggbb` colour to its hex string for drawing. */
export function hatHex(hat: HatColor): string {
  return Object.hasOwn(HATS, hat) ? HATS[hat as PresetHatColor] : hat;
}

function hslToHex(h: number, s: number, l: number): `#${string}` {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const hex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/** Generates a random vivid `#rrggbb` colour for a Santa hat. */
export function randomHatColor(rand: () => number = Math.random): `#${string}` {
  const h = ((rand() % 1) + 1) % 1 * 360;
  const s = 0.65 + rand() * 0.3;
  const l = 0.38 + rand() * 0.2;
  return hslToHex(h, s, l);
}

/** Generates a default player name with a random 3-digit number (e.g. `SKIER 482`). */
export function randomSkierName(rand: () => number = Math.random): string {
  const n = 100 + (Math.floor(rand() * 900) % 900);
  return `${DEFAULT_NAME} ${n}`;
}

/** Upper-case letters, digits, spaces and dashes only, at most MAX_NAME_LENGTH long. */
export function sanitizeName(v: unknown, fallback = DEFAULT_NAME): string {
  const name = typeof v === 'string' ? v.toUpperCase().replace(/[^A-Z0-9 -]/g, '').trim() : '';
  return name.slice(0, MAX_NAME_LENGTH) || fallback;
}

/** The preset hat after (or, with step -1, before) the given one. */
export function nextHat(hat: HatColor, step = 1): PresetHatColor {
  const i = HAT_COLORS.indexOf(hat as PresetHatColor);
  if (i === -1) return step >= 0 ? HAT_COLORS[0] : HAT_COLORS[HAT_COLORS.length - 1];
  return HAT_COLORS[(i + step + HAT_COLORS.length) % HAT_COLORS.length];
}
