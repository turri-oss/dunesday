import {
  Game,
  SLOPE_W,
  type Controls,
  type GameOptions,
  type Profile,
  type Run,
  type SkierView,
  type TickResult,
} from '../sp_engine';
import {
  PROTOCOL_VERSION,
  isValidRoomCode,
  sanitizeProfile,
  sanitizeState,
  type ServerMessage,
  type SkierState,
} from './protocol';
import { RemoteSkiers } from './remote';
import { WebSocketTransport, roomUrl, type ConnectionStatus, type Transport } from './transport';

/** Ticks between sending our skier's state to the room (60 / 4 = 15 per second). */
const SEND_EVERY_TICKS = 4;

/** Ticks without a state update before a remote skier is treated as inactive (3s at 60 Hz). */
const ACTIVE_PEER_TIMEOUT_TICKS = 180;

const DIRS = { down: 0, left: 1, right: 2 } as const;

export interface RoomGameOptions extends GameOptions {
  /** Optional initial room code to join right away. */
  room?: string | null;
  /** WebSocket address of the relay that hosts rooms. */
  relayUrl?: string | null;
  /** Custom transport or factory, e.g. in tests. */
  transport?: Transport | ((room: string) => Transport);
}

/** Horizontal starting lane for `slot` out of `count` skiers so everyone launches side-by-side. */
export function startingX(slot: number, count: number): number {
  if (count <= 1) return SLOPE_W / 2 - 5;
  const gap = Math.min(18, 240 / count);
  const offset = Math.round((slot - (count - 1) / 2) * gap);
  return Math.max(24, Math.min(SLOPE_W - 35, SLOPE_W / 2 - 5 + offset));
}

/**
 * Multiplayer engine: extends the singleplayer `Game` with room connections,
 * host-controlled synchronized starts, and dead-reckoned remote skiers.
 */
export class RoomGame extends Game {
  private roomValue: string | null = null;
  private readonly relayUrl: string | null;
  private readonly customTransport: RoomGameOptions['transport'];
  private transport: Transport | null = null;
  private readonly remote = new RemoteSkiers();
  private selfId: string | null = null;
  private hostId: string | null = null;

  constructor(options: RoomGameOptions = {}) {
    super(options);
    this.relayUrl = options.relayUrl ?? null;
    this.customTransport = options.transport;
    if (options.room) this.joinRoom(options.room);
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

  override setProfile(changes: Partial<Profile>) {
    super.setProfile(changes);
    if (this.transport?.status === 'online') this.transport.send({ t: 'profile', ...this.profile });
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

  override tick(input: Controls): TickResult {
    const result = super.tick(input);
    this.remote.update(this.ticks);
    if (this.run && this.transport?.status === 'online' && this.ticks % SEND_EVERY_TICKS === 0) {
      this.transport.send({ t: 'state', s: this.snapshot(this.run) });
    }
    return result;
  }

  override skiers(): SkierView[] {
    const list = super.skiers();
    const run = this.run;
    if (!run) return list;
    if (this.selfId && list[0]) list[0].id = this.selfId;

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

  override close() {
    this.disconnectTransport();
    super.close();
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
        super.start(seed, startX);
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
