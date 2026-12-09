/**
 * Messages between the engine and the relay. The relay imports this file too.
 *
 * The relay only passes messages between the players in a room: each player's
 * engine runs its own skier and shares its state. The slope is the same for
 * everyone because it is generated from the room code.
 */
import { DEFAULT_HAT, isHatColor, sanitizeName, type HatColor, type Profile } from '../profile';

export const PROTOCOL_VERSION = 3;

export const MAX_PLAYERS_PER_ROOM = 16;
export const MAX_MESSAGE_BYTES = 512;
/** Messages a player may send per second before the relay disconnects them. */
export const MAX_MESSAGES_PER_SECOND = 40;

/** Close codes the relay uses; 4000–4999 are free for applications. */
export const CLOSE_ROOM_FULL = 4003;
export const CLOSE_OUTDATED = 4004;
export const CLOSE_POLICY = 1008;
export const CLOSE_TOO_BIG = 1009;

const ROOM_CODE = /^[a-z0-9-]{3,32}$/;

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE.test(code);
}

/** What one player shares about their skier. Positions are slope coordinates. */
export interface SkierState {
  /** Increases each time the player starts a new run. */
  run: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  speed: number;
  /** 0 = straight down, 1 = left, 2 = right. */
  dir: 0 | 1 | 2;
  crashed: boolean;
  over: boolean;
  score: number;
  lives: number;
}

export interface PeerInfo extends Profile {
  id: string;
}

export type ClientMessage =
  | { t: 'hello'; v: number; name: string; hat: HatColor }
  | { t: 'profile'; name: string; hat: HatColor }
  | { t: 'state'; s: SkierState };

export type ServerMessage =
  | { t: 'welcome'; id: string; peers: PeerInfo[] }
  | { t: 'join'; id: string; name: string; hat: HatColor }
  | { t: 'profile'; id: string; name: string; hat: HatColor }
  | { t: 'state'; id: string; s: SkierState }
  | { t: 'leave'; id: string };

function num(v: unknown, min: number, max: number): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : null;
}

/** Returns a clean copy of a skier state, or null if it is not one. */
export function sanitizeState(v: unknown): SkierState | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const run = num(o.run, 0, 1e9);
  const x = num(o.x, -50, 1000);
  const y = num(o.y, -1000, 1e9);
  const z = num(o.z, 0, 500);
  const vx = num(o.vx, -20, 20);
  const speed = num(o.speed, 0, 50);
  const score = num(o.score, 0, 1e12);
  const lives = num(o.lives, 0, 9);
  if (run === null || x === null || y === null || z === null || vx === null) return null;
  if (speed === null || score === null || lives === null) return null;
  if (o.dir !== 0 && o.dir !== 1 && o.dir !== 2) return null;
  if (typeof o.crashed !== 'boolean' || typeof o.over !== 'boolean') return null;
  return {
    run: Math.floor(run),
    x,
    y,
    z,
    vx,
    speed,
    dir: o.dir,
    crashed: o.crashed,
    over: o.over,
    score,
    lives: Math.floor(lives),
  };
}

/** Returns a clean profile from untrusted input, falling back to the defaults. */
export function sanitizeProfile(name: unknown, hat: unknown): Profile {
  return { name: sanitizeName(name), hat: isHatColor(hat) ? hat : DEFAULT_HAT };
}
