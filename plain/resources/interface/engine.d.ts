// Public TypeScript interface for src/engine/ (barrel: src/engine/index.ts)
// and worker/src/ (Cloudflare Worker & Room Durable Object relay).

// :SlopeConfig: - slope dimensions, camera offset, starting lives, and fixed 60 Hz tick rate.
// func-id: simulation-primitives
export declare const SLOPE_W: 400;
export declare const H: 240;
export declare const PLAYER_SCREEN_Y: 70;
export declare const START_LIVES: 3;
export declare const TICK_RATE: 60;
export declare const TICK_MS: number;

// :SeededRng: - deterministic PRNG, seed mixer, string hash, and random seed generator.
// func-id: simulation-primitives
export declare function rng(seed: number): () => number;
export declare function mix(a: number, b: number): number;
export declare function hashString(s: string): number;
export declare function randomSeed(): number;

// :FixedClock: - accumulates real elapsed ms (clamped) into whole fixed ticks.
// func-id: simulation-primitives
export declare class FixedClock {
  advance(ms: number): number;
}

// :HatColor: & :SkierProfile: - preset and custom Santa hat colours and player profiles.
// func-id: skier-profiles
export declare const HATS: {
  readonly red: '#d42a2a';
  readonly green: '#2fa84f';
  readonly blue: '#2a6fd4';
  readonly gold: '#f0b400';
  readonly purple: '#8e44ad';
  readonly pink: '#ff6fae';
  readonly black: '#2a2a2a';
};
export type PresetHatColor = keyof typeof HATS;
export type HatColor = PresetHatColor | `#${string}`;
export declare const HAT_COLORS: PresetHatColor[];
export declare const DEFAULT_HAT: HatColor;
export declare const DEFAULT_NAME: 'SKIER';
export declare const MAX_NAME_LENGTH: 10;
export interface Profile {
  name: string;
  hat: HatColor;
}
export declare function isHatColor(v: unknown): v is HatColor;
export declare function sanitizeHat(v: unknown): HatColor;
export declare function hatHex(hat: HatColor): string;
export declare function randomHatColor(rand?: () => number): `#${string}`;
export declare function randomSkierName(rand?: () => number): string;
export declare function sanitizeName(v: unknown, fallback?: string): string;
export declare function nextHat(hat: HatColor, step?: number): PresetHatColor;

// :DownhillRun:, :Skier:, :Controls:, :GameEvent: - downhill physics & run state.
// func-id: downhill-run-physics
export type Pose = 'down' | 'left' | 'right';
export interface Controls {
  left: boolean;
  right: boolean;
  jump: boolean;
}
export interface Skier {
  x: number;
  y: number;
  vx: number;
  z: number;
  vz: number;
  dir: Pose;
  inv: number;
}
export interface Run {
  seed: number;
  tick: number;
  player: Skier;
  speed: number;
  crashT: number;
  lives: number;
  score: number;
  over: boolean;
  jumpHeld: boolean;
}
export type GameEvent =
  | { type: 'jump'; x: number; y: number; ramp: boolean }
  | { type: 'land'; x: number; y: number }
  | { type: 'crash'; x: number; y: number }
  | { type: 'over'; score: number };
export declare const BASE_SPEED: 2.6;
export declare function createRun(seed: number, startX?: number): Run;
export declare function distance(run: Run): number;
export declare function step(run: Run, input: Controls): GameEvent[];

// :WireProtocol: - client/relay messages, limits, room code validation, and sanitizers.
// func-id: wire-protocol-and-transport
export declare const PROTOCOL_VERSION: 4;
export declare const MAX_MESSAGE_BYTES: 512;
export declare const MAX_MESSAGES_PER_SECOND: 40;
export declare const CLOSE_OUTDATED: 4004;
export declare const CLOSE_POLICY: 1008;
export declare const CLOSE_TOO_BIG: 1009;
export declare function isValidRoomCode(code: string): boolean;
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
export declare function sanitizeState(v: unknown): SkierState | null;
export declare function sanitizeProfile(name: unknown, hat: unknown): Profile;

// :RoomTransport: - connection status, Transport contract, and auto-reconnecting WebSocketTransport.
// func-id: wire-protocol-and-transport
export type ConnectionStatus = 'connecting' | 'online' | 'outdated';
export interface Transport {
  readonly status: ConnectionStatus;
  send(msg: ClientMessage): void;
  listen(handlers: { onOpen: () => void; onMessage: (msg: ServerMessage) => void; onDrop: () => void }): void;
  close(): void;
}
export declare class WebSocketTransport implements Transport {
  status: ConnectionStatus;
  constructor(url: string);
  listen(handlers: { onOpen: () => void; onMessage: (msg: ServerMessage) => void; onDrop: () => void }): void;
  send(msg: ClientMessage): void;
  close(): void;
}
export declare function roomUrl(relayUrl: string, room: string): string;

// :RemoteSkierTracker: - dead-reckoning prediction & smoothing for peers in a room.
// func-id: remote-skier-prediction
export interface RemoteSkier {
  id: string;
  name: string;
  hat: HatColor;
  state: SkierState | null;
  receivedTick: number;
  x: number;
  y: number;
  z: number;
  dir: Pose;
  shownRun: number;
}
export declare class RemoteSkiers {
  readonly all: Map<string, RemoteSkier>;
  add(id: string, name: string, hat: HatColor): void;
  setProfile(id: string, name: string, hat: HatColor): void;
  setState(id: string, state: SkierState, tick: number): void;
  remove(id: string): void;
  clear(): void;
  update(tick: number): void;
}

// :GameSession:, :SkierView:, :TickResult: - unified solo & multiplayer game session.
// func-id: game-session-and-rooms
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
export declare function startingX(slot: number, count: number): number;
export declare class Game {
  run: Run | null;
  onRunStart: (() => void) | null;
  constructor(options?: GameOptions);
  get profile(): Profile;
  setProfile(changes: Partial<Profile>): void;
  get room(): string | null;
  get connection(): ConnectionStatus | 'solo' | 'offline';
  get isHost(): boolean;
  get playerCount(): number;
  joinRoom(code: string): boolean;
  leaveRoom(): void;
  othersStillSkiing(): boolean;
  canStartRoom(): boolean;
  requestStart(): boolean;
  start(seed?: number, startX?: number): void;
  advance(elapsedMs: number, controls: () => Controls, onTick?: (result: TickResult) => void): void;
  tick(input: Controls): TickResult;
  camera(): number;
  skiers(): SkierView[];
  close(): void;
}

// :RelayWorker: & :RoomRelay: - Cloudflare Worker router and Room Durable Object (worker/src/).
// func-id: multiplayer-room-relay
export declare class Room {
  fetch(): Promise<Response>;
  webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void>;
  webSocketClose(ws: WebSocket): Promise<void>;
  webSocketError(ws: WebSocket): Promise<void>;
}
