/**
 * Skier profile and Santa hat colour utilities: 7 ordered preset hat colours,
 * custom 6-digit hex hat colours, random vivid colour generation, and name
 * sanitization.
 * Functional specs: engine:skier-profiles
 */

/** engine:skier-profiles - ordered preset Santa hat colours. */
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
export type HatColor = PresetHatColor | `#${string}`;

/** engine:skier-profiles - ordered list of preset hat names. */
export const HAT_COLORS = Object.keys(HATS) as PresetHatColor[];

/** engine:skier-profiles - default Santa hat colour. */
export const DEFAULT_HAT: HatColor = 'red';

/** engine:skier-profiles - default skier display name. */
export const DEFAULT_NAME = 'SKIER';

/** engine:skier-profiles - maximum allowed display name length. */
export const MAX_NAME_LENGTH = 10;

export interface Profile {
  name: string;
  hat: HatColor;
}

const CUSTOM_HAT_RE = /^#[0-9a-f]{6}$/i;

/** engine:skier-profiles - type guard for preset or 6-digit hex hat colours. */
export function isHatColor(v: unknown): v is HatColor {
  if (typeof v !== 'string') return false;
  return v in HATS || CUSTOM_HAT_RE.test(v);
}

/** engine:skier-profiles - normalizes custom hex to lowercase or falls back to 'red'. */
export function sanitizeHat(v: unknown): HatColor {
  if (typeof v !== 'string') return DEFAULT_HAT;
  if (v in HATS) return v as PresetHatColor;
  if (CUSTOM_HAT_RE.test(v)) return v.toLowerCase() as `#${string}`;
  return DEFAULT_HAT;
}

/** engine:skier-profiles - resolves a HatColor to its #rrggbb hex string. */
export function hatHex(hat: HatColor): string {
  return hat in HATS ? HATS[hat as PresetHatColor] : hat;
}

function hslToHex(h: number, s: number, l: number): `#${string}` {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) {
    r1 = c;
    g1 = x;
  } else if (h < 120) {
    r1 = x;
    g1 = c;
  } else if (h < 180) {
    g1 = c;
    b1 = x;
  } else if (h < 240) {
    g1 = x;
    b1 = c;
  } else if (h < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }
  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

/** engine:skier-profiles - generates a vivid random custom #rrggbb Santa hat colour. */
export function randomHatColor(rand: () => number = Math.random): `#${string}` {
  const h = (((rand() % 1) + 1) % 1) * 360;
  const s = 0.65 + rand() * 0.3;
  const l = 0.38 + rand() * 0.2;
  return hslToHex(h, s, l);
}

/** engine:skier-profiles - generates a default skier name with a 3-digit suffix. */
export function randomSkierName(rand: () => number = Math.random): string {
  const n = 100 + (Math.floor(rand() * 900) % 900);
  return `SKIER ${n}`;
}

/** engine:skier-profiles - uppercases, strips invalid chars, trims, and caps at 10 chars. */
export function sanitizeName(v: unknown, fallback = DEFAULT_NAME): string {
  if (typeof v !== 'string') return fallback;
  const cleaned = v
    .toUpperCase()
    .replace(/[^A-Z0-9 -]/g, '')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
  return cleaned || fallback;
}

/** engine:skier-profiles - cycles forward or backward through the 7 preset hat colours. */
export function nextHat(hat: HatColor, step = 1): PresetHatColor {
  const idx = HAT_COLORS.indexOf(hat as PresetHatColor);
  if (idx === -1) {
    return step >= 0 ? HAT_COLORS[0] : HAT_COLORS[HAT_COLORS.length - 1];
  }
  const n = HAT_COLORS.length;
  return HAT_COLORS[(((idx + step) % n) + n) % n];
}
