import { FixedClock } from './clock';
import { SLOPE_W } from './constants';
import {
  PROTOCOL_VERSION,
  isValidRoomCode,
  sanitizeProfile,
  sanitizeState,
  type ServerMessage,
  type SkierState,
} from './net/protocol';
import { RemoteSkiers } from './net/remote';
import { WebSocketTransport, roomUrl, type ConnectionStatus, type Transport } from './net/transport';
import { randomSkierName, sanitizeHat, sanitizeName, type HatColor, type Profile } from './profile';
import { randomSeed } from './rng';
import { createRun, distance, step } from './run';
import type { Controls, GameEvent, Pose, Run } from './types';

/** Ticks between sending our skier's state to the room (60 / 4 = 15 per second). */
const SEND_EVERY_TICKS = 4;

/** Ticks without a state update before a remote skier is treated as inactive (3s at 60 Hz). */
const ACTIVE_PEER_TIMEOUT_TICKS = 180;

const DIRS = { down: 0, left: 1, right: 2 } as const;

export interface GameOptions {
  profile?: Partial<Profile>;
  /** Optional initial room code to join right away. */
  room?: string | null;
  /** WebSocket address of the relay that hosts rooms. */
  relayUrl?: string | null;
  /** Custom transport or factory, e.g. in tests. */
  transport?: Transport | ((room: string) => Transport);
}

/** A skier to draw on the slope. */
export interface SkierView {
  id: string;
  /** True for the player's own skier. */
  self: boolean;
  name: string;
  hat: HatColor;
  x: number;
  y: number;
  z: number;
  dir: Pose;
  crashed: boolean;
  over: boolean;
  /** Invulnerability ticks left after a crash; the interface makes the skier flicker. */
  inv: number;
}

export interface TickResult {
  events: GameEvent[];
  /** How far the camera moved down the slope this tick. */
  cameraDy: number;
}

/** Horizontal starting lane for `slot` out of `count` skiers so everyone launches side-by-side. */
export function startingX(slot: number, count: number): number {
  if (count <= 1) return SLOPE_W / 2 - 5;
  const gap = Math.min(18, 240 / count);
  const offset = Math.round((slot - (count - 1) / 2) * gap);
  return Math.max(24, Math.min(SLOPE_W - 35, SLOPE_W / 2 - 5 + offset));
}

/**
 * Game engine session: manages the player's profile, fixed-rate simulation
 * clock, downhill run, and optional multiplayer room connection with
 * host-controlled synchronized starts and dead-reckoned remote skiers.
 */
export class Game {
  run: Run | null = null;
  /** Called whenever a new run begins. */
  onRunStart: (() => void) | null = null;

  private ticks = 0;
  private runs = 0;
  private readonly defaultName: string;
  private profileValue: Profile;
  private readonly clock = new FixedClock();

  private roomValue: string | null = null;
  private readonly relayUrl: string | null;
  private readonly customTransport: GameOptions['transport'];
  private transport: Transport | null = null;
  private readonly remote = new RemoteSkiers();
  private selfId: string | null = null;
  private hostId: string | null = null;

  constructor(options: GameOptions = {}) {
    this.defaultName = randomSkierName();
    this.profileValue = {
      name: sanitizeName(options.profile?.name, this.defaultName),
      hat: sanitizeHat(options.profile?.hat),
    };
    this.relayUrl = options.relayUrl ?? null;
    this.customTransport = options.transport;
    if (options.room) this.joinRoom(options.room);
  }

  get profile(): Profile {
    return this.profileValue;
  }

  setProfile(changes: Partial<Profile>) {
    const p = { ...this.profileValue, ...changes };
    this.profileValue = {
      name: sanitizeName(p.name, this.defaultName),
      hat: sanitizeHat(p.hat),
    };
    if (this.transport?.status === 'online') this.transport.send({ t: 'profile', ...this.profileValue });
  }

  get room(): string | null {
    return this.roomValue;
  }

  /** 'solo' when not in a room, 'offline' when no relay is configured. */
  get connection(): ConnectionStatus | 'solo' | 'offline' {
    if (!this.roomValue) return 'solo';
    return this.transport?.status ?? 'offline';
  }

  /** True when in a room and this player is the room's host. */
  get isHost(): boolean {
    return this.roomValue !== null && this.selfId !== null && this.selfId === this.hostId;
  }

  /** Number of players currently in the room (0 when in solo mode). */
  get playerCount(): number {
    return this.roomValue ? 1 + this.remote.all.size : 0;
  }

  /** Joins (or switches to) a multiplayer room and enters its lobby. */
  joinRoom(code: string): boolean {
    const clean = code.trim().toLowerCase();
    if (!isValidRoomCode(clean)) return false;
    this.disconnectTransport();
    this.roomValue = clean;
    this.run = null;

    if (this.customTransport) {
      this.transport = typeof this.customTransport === 'function' ? this.customTransport(clean) : this.customTransport;
    } else if (this.relayUrl) {
      this.transport = new WebSocketTransport(roomUrl(this.relayUrl, clean));
    }

    if (this.transport) {
      const t = this.transport;
      t.listen({
        onOpen: () => t.send({ t: 'hello', v: PROTOCOL_VERSION, ...this.profile }),
        onMessage: (msg) => this.receive(msg),
        onDrop: () => this.clearRoomState(),
      });
    }
    return true;
  }

  /** Leaves the current multiplayer room and returns to solo mode. */
  leaveRoom() {
    this.disconnectTransport();
    this.roomValue = null;
    this.run = null;
  }

  /** True when another player in the room is still alive and actively skiing the current round. */
  othersStillSkiing(): boolean {
    if (!this.roomValue) return false;
    const roundId = this.run?.seed;
    for (const r of this.remote.all.values()) {
      const s = r.state;
      if (!s || s.over) continue;
      if (this.ticks - r.receivedTick > ACTIVE_PEER_TIMEOUT_TICKS) continue;
      if (roundId === undefined || s.run === roundId) return true;
    }
    return false;
  }

  /** True when this player is the connected room host and may launch the next synchronized run. */
  canStartRoom(): boolean {
    if (!this.roomValue || this.transport?.status !== 'online' || !this.isHost) return false;
    if (this.run && !this.run.over) return false;
    if (this.run?.over && this.othersStillSkiing()) return false;
    return true;
  }

  /** Asks the relay to start a synchronized run for everyone in the room. */
  requestStart(): boolean {
    if (!this.canStartRoom()) return false;
    this.transport!.send({ t: 'start' });
    return true;
  }

  /** Starts a new run from the top of the slope. */
  start(seed = randomSeed(), startX?: number) {
    this.run = createRun(seed, startX);
    this.runs++;
    this.onRunStart?.();
  }

  /**
   * Runs as many fixed ticks as `elapsedMs` of real time calls for, reading the
   * controls before each one. Calls `onTick` after each tick.
   */
  advance(elapsedMs: number, controls: () => Controls, onTick?: (result: TickResult) => void) {
    for (let n = this.clock.advance(elapsedMs); n > 0; n--) {
      const result = this.tick(controls());
      onTick?.(result);
    }
  }

  /** Advances the run by one fixed tick. */
  tick(input: Controls): TickResult {
    this.ticks++;
    const run = this.run;
    let result: TickResult = { events: [], cameraDy: 0 };
    if (run) {
      const before = distance(run);
      const events = step(run, input);
      result = { events, cameraDy: distance(run) - before };
    }
    this.remote.update(this.ticks);
    if (run && this.transport?.status === 'online' && this.ticks % SEND_EVERY_TICKS === 0) {
      this.transport.send({ t: 'state', s: this.snapshot(run) });
    }
    return result;
  }

  /** Top of the view, in slope coordinates. */
  camera(): number {
    return this.run ? distance(this.run) : 0;
  }

  /** Skiers to draw on the slope (just the local player in solo mode, plus peers in a room). */
  skiers(): SkierView[] {
    const run = this.run;
    if (!run) return [];
    const p = run.player;
    const list: SkierView[] = [
      {
        id: this.selfId ?? 'self',
        self: true,
        ...this.profileValue,
        x: p.x,
        y: p.y,
        z: p.z,
        dir: p.dir,
        crashed: run.crashT > 0,
        over: run.over,
        inv: p.inv,
      },
    ];

    for (const r of this.remote.all.values()) {
      if (!r.state) continue;
      if (this.roomValue && r.state.run !== run.seed) continue;
      list.push({
        id: r.id,
        self: false,
        name: r.name,
        hat: r.hat,
        x: r.x,
        y: r.y,
        z: r.z,
        dir: r.dir,
        crashed: r.state.crashed,
        over: r.state.over,
        inv: 0,
      });
    }
    return list;
  }

  close() {
    this.disconnectTransport();
  }

  private disconnectTransport() {
    this.transport?.close();
    this.transport = null;
    this.clearRoomState();
  }

  private clearRoomState() {
    this.remote.clear();
    this.selfId = null;
    this.hostId = null;
  }

  private receive(msg: ServerMessage) {
    switch (msg.t) {
      case 'welcome':
        this.remote.clear();
        this.selfId = msg.id;
        this.hostId = msg.hostId;
        for (const p of msg.peers) {
          const profile = sanitizeProfile(p.name, p.hat);
          this.remote.add(p.id, profile.name, profile.hat);
        }
        break;
      case 'join':
      case 'profile': {
        const profile = sanitizeProfile(msg.name, msg.hat);
        if (msg.t === 'join') this.remote.add(msg.id, profile.name, profile.hat);
        else this.remote.setProfile(msg.id, profile.name, profile.hat);
        break;
      }
      case 'host':
        this.hostId = msg.hostId;
        break;
      case 'start': {
        if (typeof msg.seed !== 'number' || !Number.isFinite(msg.seed)) break;
        const seed = Math.max(1, Math.min(1_000_000_000, Math.floor(msg.seed)));
        const order = Array.isArray(msg.order) ? msg.order : [];
        const slot = this.selfId ? order.indexOf(this.selfId) : -1;
        const startX = slot >= 0 ? startingX(slot, order.length) : SLOPE_W / 2 - 5;
        this.start(seed, startX);
        if (this.transport?.status === 'online' && this.run) {
          this.transport.send({ t: 'state', s: this.snapshot(this.run) });
        }
        break;
      }
      case 'leave':
        this.remote.remove(msg.id);
        break;
      case 'state': {
        const s = sanitizeState(msg.s);
        if (s) this.remote.setState(msg.id, s, this.ticks);
        break;
      }
    }
  }

  private snapshot(run: Run): SkierState {
    const p = run.player;
    return {
      run: this.roomValue ? run.seed : this.runs,
      x: p.x,
      y: p.y,
      z: p.z,
      vx: p.vx,
      speed: run.speed,
      dir: DIRS[p.dir],
      crashed: run.crashT > 0,
      over: run.over,
      score: Math.floor(run.score),
      lives: run.lives,
    };
  }
}
