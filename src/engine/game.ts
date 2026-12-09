import { FixedClock } from './clock';
import { PROTOCOL_VERSION, isValidRoomCode, sanitizeProfile, sanitizeState, type ServerMessage, type SkierState } from './net/protocol';
import { RemoteSkiers } from './net/remote';
import { WebSocketTransport, roomUrl, type ConnectionStatus, type Transport } from './net/transport';
import { hashString, randomSeed } from './rng';
import { createRun, distance, step } from './run';
import type { Controls, GameEvent, Pose, Run } from './types';
import type { HatColor, Profile } from './profile';

/** Ticks between sending our skier's state to the room (60 / 4 = 15 per second). */
const SEND_EVERY_TICKS = 4;

const DIRS = { down: 0, left: 1, right: 2 } as const;

export interface GameOptions {
  profile?: Partial<Profile>;
  /** A room code. Everyone in the same room skis the same slope and sees each other. */
  room?: string | null;
  /** WebSocket address of the relay that hosts rooms. Without it the game is single player. */
  relayUrl?: string | null;
  /** Use this instead of connecting to `relayUrl`, e.g. in tests. */
  transport?: Transport;
}

/** A skier to draw: the player's own, or another player's in the same room. */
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

/**
 * The whole game as the interface sees it: the player's run, their profile, and
 * every other skier on the slope. With a room and a relay it shares the slope
 * with everyone in the room; without them it is single player. The interface
 * works the same either way.
 */
export class Game {
  run: Run | null = null;
  readonly room: string | null;
  private profileValue: Profile;
  private readonly transport: Transport | null = null;
  private readonly remote = new RemoteSkiers();
  private readonly clock = new FixedClock();
  private ticks = 0;
  private runs = 0;

  constructor(options: GameOptions = {}) {
    this.profileValue = sanitizeProfile(options.profile?.name, options.profile?.hat);
    const room = options.room?.toLowerCase() ?? '';
    this.room = isValidRoomCode(room) ? room : null;
    if (this.room && (options.transport || options.relayUrl)) {
      this.transport = options.transport ?? new WebSocketTransport(roomUrl(options.relayUrl!, this.room));
      this.transport.listen({
        onOpen: () => this.transport!.send({ t: 'hello', v: PROTOCOL_VERSION, ...this.profileValue }),
        onMessage: (msg) => this.receive(msg),
        onDrop: () => this.remote.clear(),
      });
    }
  }

  get profile(): Profile {
    return this.profileValue;
  }

  /** 'solo' when not in a room. */
  get connection(): ConnectionStatus | 'solo' {
    return this.transport?.status ?? 'solo';
  }

  setProfile(changes: Partial<Profile>) {
    const p = { ...this.profileValue, ...changes };
    this.profileValue = sanitizeProfile(p.name, p.hat);
    if (this.transport?.status === 'online') this.transport.send({ t: 'profile', ...this.profileValue });
  }

  /** Starts a new run from the top. In a room it is the room's slope; alone, a new one. */
  start() {
    this.run = createRun(this.room ? hashString(this.room) : randomSeed());
    this.runs++;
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

  /** Advances one tick: the player's run and everyone else's skiers. */
  tick(input: Controls): TickResult {
    this.ticks++;
    this.remote.update(this.ticks);
    const run = this.run;
    if (!run) return { events: [], cameraDy: 0 };

    const before = distance(run);
    const events = step(run, input);
    if (this.transport?.status === 'online' && this.ticks % SEND_EVERY_TICKS === 0) {
      this.transport.send({ t: 'state', s: this.snapshot(run) });
    }
    return { events, cameraDy: distance(run) - before };
  }

  /** Top of the view, in slope coordinates. */
  camera(): number {
    return this.run ? distance(this.run) : 0;
  }

  /** Every skier on the slope, the player's own first. */
  skiers(): SkierView[] {
    const list: SkierView[] = [];
    const run = this.run;
    if (run) {
      const p = run.player;
      list.push({
        id: 'self',
        self: true,
        ...this.profileValue,
        x: p.x,
        y: p.y,
        z: p.z,
        dir: p.dir,
        crashed: run.crashT > 0,
        over: run.over,
        inv: p.inv,
      });
    }
    for (const r of this.remote.all.values()) {
      if (!r.state) continue;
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
    this.transport?.close();
    this.remote.clear();
  }

  private receive(msg: ServerMessage) {
    switch (msg.t) {
      case 'welcome':
        this.remote.clear();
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
      run: this.runs,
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
