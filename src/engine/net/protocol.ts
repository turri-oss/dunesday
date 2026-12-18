/**
 * Shared client/relay wire protocol v4: message types, room-code validation,
 * byte/rate limits, close codes, and untrusted state/profile sanitizers.
 * Functional specs: engine:wire-protocol-and-transport
 */

import { sanitizeHat, sanitizeName, type HatColor, type Profile } from '../profile';

/** engine:wire-protocol-and-transport - wire protocol version. */
export const PROTOCOL_VERSION = 4;

/** engine:wire-protocol-and-transport - maximum WebSocket message size in bytes. */
export const MAX_MESSAGE_BYTES = 512;

/** engine:wire-protocol-and-transport - maximum inbound messages per second per socket. */
export const MAX_MESSAGES_PER_SECOND = 40;

/** engine:wire-protocol-and-transport - WebSocket close code for protocol mismatch. */
export const CLOSE_OUTDATED = 4004;

/** engine:wire-protocol-and-transport - WebSocket close code for policy/rate/JSON violations. */
export const CLOSE_POLICY = 1008;

/** engine:wire-protocol-and-transport - WebSocket close code for oversized messages. */
export const CLOSE_TOO_BIG = 1009;

const ROOM_CODE_RE = /^[a-z0-9-]{3,32}$/;

/** engine:wire-protocol-and-transport - validates 3-32 char lowercase alphanumeric/hyphen room codes. */
export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_RE.test(code);
}

export interface SkierState {
  run: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  speed: number;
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
  | { t: 'start' }
  | { t: 'state'; s: SkierState };

export type ServerMessage =
  | { t: 'welcome'; id: string; hostId: string; peers: PeerInfo[] }
  | { t: 'join'; id: string; name: string; hat: HatColor }
  | { t: 'profile'; id: string; name: string; hat: HatColor }
  | { t: 'host'; hostId: string }
  | { t: 'start'; seed: number; order: string[] }
  | { t: 'state'; id: string; s: SkierState }
  | { t: 'leave'; id: string };

function finiteClamp(v: unknown, min: number, max: number): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return Math.max(min, Math.min(max, v));
}

/** engine:wire-protocol-and-transport - validates and clamps an untrusted SkierState. */
export function sanitizeState(v: unknown): SkierState | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const run = finiteClamp(o.run, 0, 1e9);
  const x = finiteClamp(o.x, -50, 1000);
  const y = finiteClamp(o.y, -1000, 1e9);
  const z = finiteClamp(o.z, 0, 500);
  const vx = finiteClamp(o.vx, -20, 20);
  const speed = finiteClamp(o.speed, 0, 50);
  const score = finiteClamp(o.score, 0, 1e12);
  const lives = finiteClamp(o.lives, 0, 9);
  if (
    run === null ||
    x === null ||
    y === null ||
    z === null ||
    vx === null ||
    speed === null ||
    score === null ||
    lives === null
  ) {
    return null;
  }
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

/** engine:wire-protocol-and-transport - sanitizes untrusted peer name and hat colour. */
export function sanitizeProfile(name: unknown, hat: unknown): Profile {
  return {
    name: sanitizeName(name),
    hat: sanitizeHat(hat),
  };
}
