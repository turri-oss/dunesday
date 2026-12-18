/**
 * Unified solo and multiplayer Game session: manages skier profile, fixed
 * 60 Hz clock, active downhill run, room transport, and render-ready skier views.
 * Functional specs: engine:game-session-and-rooms
 */

import { FixedClock } from './clock';
import { PLAYER_SCREEN_Y, SLOPE_W } from './constants';
import {
  PROTOCOL_VERSION,
  isValidRoomCode,
  type SkierState,
} from './net/protocol';
import { RemoteSkiers } from './net/remote';
import { WebSocketTransport, roomUrl, type ConnectionStatus, type Transport } from './net/transport';
import { DEFAULT_HAT, DEFAULT_NAME, sanitizeHat, sanitizeName, type HatColor, type Profile } from './profile';
import { randomSeed } from './rng';
import { createRun, step } from './run';
import type { Controls, GameEvent, Pose, Run } from './types';

const SEND_EVERY_TICKS = 4;
const ACTIVE_PEER_TIMEOUT_TICKS = 180;

export interface GameOptions {
  profile?: Partial<Profile>;
  room?: string | null;
  relayUrl?: string | null;
  transport?: Transport | ((room: string) => Transport);
}

export interface SkierView {
  id: string;
  self: boolean;
  name: string;
  hat: HatColor;
  x: number;
  y: number;
  z: number;
  dir: Pose;
  crashed: boolean;
  over: boolean;
  inv: number;
}

export interface TickResult {
  events: GameEvent[];
  cameraDy: number;
}

/** engine:game-session-and-rooms - computes side-by-side starting X for room slot. */
export function startingX(slot: number, count: number): number {
  if (count <= 1) return SLOPE_W / 2 - 5;
  const gap = Math.min(18, 240 / count);
  const offset = Math.round((slot - (count - 1) / 2) * gap);
  return Math.max(24, Math.min(SLOPE_W - 35, SLOPE_W / 2 - 5 + offset));
}

/** engine:game-session-and-rooms - unified solo and multiplayer game session. */
export class Game {
  run: Run | null = null;
  onRunStart: (() => void) | null = null;

  private _profile: Profile;
  private _room: string | null = null;
  private readonly relayUrl: string | null;
  private readonly transportFactory?: Transport | ((room: string) => Transport);
  private transport: Transport | null = null;
  private selfId: string | null = null;
  private hostId: string | null = null;
  private readonly remotes = new RemoteSkiers();
  private readonly clock = new FixedClock();
  private clockTicks = 0;
  private runCount = 0;

  constructor(options: GameOptions = {}) {
    this._profile = {
      name: sanitizeName(options.profile?.name, DEFAULT_NAME),
      hat: sanitizeHat(options.profile?.hat ?? DEFAULT_HAT),
    };
    this.relayUrl = options.relayUrl ?? null;
    this.transportFactory = options.transport;
    if (options.room) {
      this.joinRoom(options.room);
    }
  }

  get profile(): Profile {
    return { ...this._profile };
  }

  /** engine:game-session-and-rooms - updates profile and broadcasts when online. */
  setProfile(changes: Partial<Profile>): void {
    if (changes.name !== undefined) {
      this._profile.name = sanitizeName(changes.name, this._profile.name);
    }
    if (changes.hat !== undefined) {
      this._profile.hat = sanitizeHat(changes.hat);
    }
    if (this.transport?.status === 'online') {
      this.transport.send({
        t: 'profile',
        name: this._profile.name,
        hat: this._profile.hat,
      });
    }
  }

  get room(): string | null {
    return this._room;
  }

  get connection(): ConnectionStatus | 'solo' | 'offline' {
    if (!this._room) return 'solo';
    if (!this.transport) return 'offline';
    return this.transport.status;
  }

  get isHost(): boolean {
    return this.selfId !== null && this.selfId === this.hostId;
  }

  get playerCount(): number {
    return this._room ? 1 + this.remotes.all.size : 1;
  }

  /** engine:game-session-and-rooms - joins a valid room and connects transport. */
  joinRoom(code: string): boolean {
    const normalized = code.trim().toLowerCase();
    if (!isValidRoomCode(normalized)) return false;

    this.leaveRoom();
    this._room = normalized;

    const transport =
      typeof this.transportFactory === 'function'
        ? this.transportFactory(normalized)
        : this.transportFactory
          ? this.transportFactory
          : this.relayUrl
            ? new WebSocketTransport(roomUrl(this.relayUrl, normalized))
            : null;

    if (!transport) return true;
    this.transport = transport;

    transport.listen({
      onOpen: () => {
        transport.send({
          t: 'hello',
          v: PROTOCOL_VERSION,
          name: this._profile.name,
          hat: this._profile.hat,
        });
      },
      onMessage: (msg) => {
        switch (msg.t) {
          case 'welcome':
            this.selfId = msg.id;
            this.hostId = msg.hostId;
            this.remotes.clear();
            for (const p of msg.peers) {
              this.remotes.add(p.id, p.name, p.hat);
            }
            break;
          case 'join':
            this.remotes.add(msg.id, msg.name, msg.hat);
            break;
          case 'profile':
            this.remotes.setProfile(msg.id, msg.name, msg.hat);
            break;
          case 'host':
            this.hostId = msg.hostId;
            break;
          case 'leave':
            this.remotes.remove(msg.id);
            break;
          case 'state':
            this.remotes.setState(msg.id, msg.s, this.clockTicks);
            break;
          case 'start': {
            const seed = Math.max(1, Math.min(1_000_000_000, Math.floor(msg.seed)));
            const slot = this.selfId ? msg.order.indexOf(this.selfId) : -1;
            const startX = slot >= 0 ? startingX(slot, msg.order.length) : undefined;
            this.start(seed, startX);
            if (this.transport?.status === 'online' && this.run) {
              this.transport.send({ t: 'state', s: this.snapshot() });
            }
            break;
          }
        }
      },
      onDrop: () => {
        this.selfId = null;
        this.hostId = null;
        this.remotes.clear();
      },
    });

    return true;
  }

  /** engine:game-session-and-rooms - disconnects from the current room and returns to solo. */
  leaveRoom(): void {
    if (this.transport) {
      this.transport.close();
      this.transport = null;
    }
    this._room = null;
    this.selfId = null;
    this.hostId = null;
    this.remotes.clear();
  }

  /** engine:game-session-and-rooms - true if any peer is still actively skiing. */
  othersStillSkiing(): boolean {
    for (const r of this.remotes.all.values()) {
      if (r.state && !r.state.over && this.clockTicks - r.receivedTick < ACTIVE_PEER_TIMEOUT_TICKS) {
        return true;
      }
    }
    return false;
  }

  /** engine:game-session-and-rooms - true when host can start a synchronized round. */
  canStartRoom(): boolean {
    return (
      this._room !== null &&
      this.connection === 'online' &&
      this.isHost &&
      (!this.run || this.run.over) &&
      !this.othersStillSkiing()
    );
  }

  /** engine:game-session-and-rooms - requests a synchronized room start if allowed. */
  requestStart(): boolean {
    if (!this.canStartRoom() || !this.transport) return false;
    this.transport.send({ t: 'start' });
    return true;
  }

  /** engine:game-session-and-rooms - starts a new downhill run. */
  start(seed = randomSeed(), startX?: number): void {
    this.runCount++;
    this.run = createRun(seed, startX);
    this.onRunStart?.();
  }

  /** engine:game-session-and-rooms - advances fixed clock and runs ticks. */
  advance(elapsedMs: number, controls: () => Controls, onTick?: (result: TickResult) => void): void {
    const ticks = this.clock.advance(elapsedMs);
    for (let i = 0; i < ticks; i++) {
      const result = this.tick(controls());
      onTick?.(result);
    }
  }

  /** engine:game-session-and-rooms - steps local run, updates remotes, broadcasts state. */
  tick(input: Controls): TickResult {
    this.clockTicks++;
    const prevY = this.run ? this.run.player.y : PLAYER_SCREEN_Y;
    const events = this.run ? step(this.run, input) : [];
    const cameraDy = this.run ? this.run.player.y - prevY : 0;

    this.remotes.update(this.clockTicks);

    if (this.run && this.transport?.status === 'online' && this.clockTicks % SEND_EVERY_TICKS === 0) {
      this.transport.send({ t: 'state', s: this.snapshot() });
    }

    return { events, cameraDy };
  }

  /** engine:game-session-and-rooms - returns current vertical camera offset. */
  camera(): number {
    return this.run ? this.run.player.y - PLAYER_SCREEN_Y : 0;
  }

  /** engine:game-session-and-rooms - returns render-ready views of local and peer skiers. */
  skiers(): SkierView[] {
    if (!this.run) return [];
    const list: SkierView[] = [
      {
        id: this.selfId ?? 'self',
        self: true,
        name: this._profile.name,
        hat: this._profile.hat,
        x: this.run.player.x,
        y: this.run.player.y,
        z: this.run.player.z,
        dir: this.run.player.dir,
        crashed: this.run.crashT > 0,
        over: this.run.over,
        inv: this.run.player.inv,
      },
    ];
    for (const r of this.remotes.all.values()) {
      list.push({
        id: r.id,
        self: false,
        name: r.name,
        hat: r.hat,
        x: r.x,
        y: r.y,
        z: r.z,
        dir: r.dir,
        crashed: r.state?.crashed ?? false,
        over: r.state?.over ?? false,
        inv: 0,
      });
    }
    return list;
  }

  /** engine:game-session-and-rooms - closes any active room connection. */
  close(): void {
    this.leaveRoom();
  }

  private snapshot(): SkierState {
    const r = this.run!;
    const dir = r.player.dir === 'down' ? 0 : r.player.dir === 'left' ? 1 : 2;
    return {
      run: this.runCount,
      x: r.player.x,
      y: r.player.y,
      z: r.player.z,
      vx: r.player.vx,
      speed: r.speed,
      dir,
      crashed: r.crashT > 0,
      over: r.over,
      score: r.score,
      lives: r.lives,
    };
  }
}
