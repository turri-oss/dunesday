import { describe, expect, it } from 'vitest';
import { Game, PLAYER_SCREEN_Y, type HatColor } from '../sp_engine';
import {
  PROTOCOL_VERSION,
  sanitizeProfile,
  sanitizeState,
  type ClientMessage,
  type PeerInfo,
  type ServerMessage,
} from './protocol';
import { RoomGame } from './roomGame';
import type { ConnectionStatus, Transport } from './transport';

/** In-memory simulation of `worker/src/room.ts` for testing multi-client rooms. */
class FakeRelayRoom {
  private nextId = 1;
  private seedCounter = 10_000;
  private clients = new Map<
    FakeTransport,
    { id: string; name: string | null; hat: HatColor | null; host: boolean; joinedAt: number }
  >();

  connect = (): Transport => {
    const t = new FakeTransport(this);
    this.clients.set(t, {
      id: `p${this.nextId++}`,
      name: null,
      hat: null,
      host: false,
      joinedAt: 0,
    });
    return t;
  };

  handleMessage(from: FakeTransport, msg: ClientMessage) {
    const me = this.clients.get(from);
    if (!me) return;

    if (msg.t === 'hello' && me.name === null && msg.v === PROTOCOL_VERSION) {
      const existing = this.active();
      const profile = sanitizeProfile(msg.name, msg.hat);
      const currentHost = existing.find((e) => e.meta.host);
      me.name = profile.name;
      me.hat = profile.hat;
      me.host = !currentHost;
      me.joinedAt = this.nextId++;

      const hostId = currentHost ? currentHost.meta.id : me.id;
      const peers: PeerInfo[] = existing.map((e) => ({
        id: e.meta.id,
        name: e.meta.name!,
        hat: e.meta.hat!,
      }));
      from.deliver({ t: 'welcome', id: me.id, hostId, peers });
      this.broadcast(from, { t: 'join', id: me.id, ...profile });
      return;
    }

    if (msg.t === 'profile' && me.name !== null) {
      const profile = sanitizeProfile(msg.name, msg.hat);
      me.name = profile.name;
      me.hat = profile.hat;
      this.broadcast(from, { t: 'profile', id: me.id, ...profile });
      return;
    }

    if (msg.t === 'start' && me.name !== null && me.host) {
      const seed = ++this.seedCounter;
      const order = this.active().map((e) => e.meta.id);
      for (const { transport } of this.active()) {
        transport.deliver({ t: 'start', seed, order });
      }
      return;
    }

    if (msg.t === 'state' && me.name !== null) {
      const s = sanitizeState(msg.s);
      if (s) this.broadcast(from, { t: 'state', id: me.id, s });
    }
  }

  disconnect(from: FakeTransport) {
    const me = this.clients.get(from);
    this.clients.delete(from);
    if (!me?.name) return;
    this.broadcast(from, { t: 'leave', id: me.id });
    if (me.host) {
      const remaining = this.active();
      if (remaining.length > 0) {
        remaining[0].meta.host = true;
        this.broadcast(from, { t: 'host', hostId: remaining[0].meta.id });
      }
    }
  }

  private active() {
    return [...this.clients.entries()]
      .filter(([, meta]) => meta.name !== null && meta.hat !== null)
      .map(([transport, meta]) => ({ transport, meta }))
      .sort((a, b) => a.meta.joinedAt - b.meta.joinedAt);
  }

  private broadcast(from: FakeTransport, msg: ServerMessage) {
    for (const { transport } of this.active()) {
      if (transport !== from) transport.deliver(msg);
    }
  }
}

class FakeTransport implements Transport {
  status: ConnectionStatus = 'connecting';
  private handlers: Parameters<Transport['listen']>[0] | null = null;

  constructor(private readonly relay: FakeRelayRoom) {}

  listen(handlers: Parameters<Transport['listen']>[0]) {
    this.handlers = handlers;
    handlers.onOpen();
  }

  send(msg: ClientMessage) {
    this.relay.handleMessage(this, msg);
  }

  deliver(msg: ServerMessage) {
    if (msg.t === 'welcome') this.status = 'online';
    this.handlers?.onMessage(msg);
  }

  close() {
    this.relay.disconnect(this);
  }
}

describe('RoomGame (multiplayer engine extending Game)', () => {
  it('is an instance of the singleplayer Game and works in solo mode when no room is joined', () => {
    const game = new RoomGame();
    expect(game).toBeInstanceOf(Game);
    expect(game.connection).toBe('solo');
    game.start(99);
    expect(game.run?.seed).toBe(99);
    expect(game.skiers()).toHaveLength(1);
  });

  it('assigns host to the creator, blocks guests from starting, and launches everyone side-by-side when host starts', () => {
    const relay = new FakeRelayRoom();
    const code = 'dune-test';

    const host = new RoomGame({ room: code, profile: { name: 'ZAN', hat: 'red' }, transport: relay.connect });
    const guestA = new RoomGame({ room: code, profile: { name: 'ANA', hat: 'green' }, transport: relay.connect });
    const guestB = new RoomGame({ room: code, profile: { name: 'BOB', hat: '#5ce1e6' }, transport: relay.connect });

    expect(host.isHost).toBe(true);
    expect(guestA.isHost).toBe(false);
    expect(guestB.isHost).toBe(false);

    expect(host.playerCount).toBe(3);
    expect(guestA.playerCount).toBe(3);
    expect(guestB.playerCount).toBe(3);

    expect(guestA.requestStart()).toBe(false);
    expect(host.run).toBeNull();
    expect(guestA.run).toBeNull();

    expect(host.requestStart()).toBe(true);
    expect(host.run).not.toBeNull();
    expect(guestA.run).not.toBeNull();
    expect(guestB.run).not.toBeNull();

    expect(host.run!.seed).toBe(guestA.run!.seed);
    expect(host.run!.seed).toBe(guestB.run!.seed);

    const xs = [host.run!.player.x, guestA.run!.player.x, guestB.run!.player.x];
    expect(xs[0]).toBeLessThan(xs[1]);
    expect(xs[1]).toBeLessThan(xs[2]);
    expect(host.run!.player.y).toBe(PLAYER_SCREEN_Y);

    host.tick({ left: false, right: false, jump: false });
    expect(host.skiers()).toHaveLength(3);
  });

  it('keeps late joiners out of an in-progress run, then includes them in the next round', () => {
    const relay = new FakeRelayRoom();
    const code = 'dune-late';

    const host = new RoomGame({ room: code, profile: { name: 'HOST' }, transport: relay.connect });
    const friend = new RoomGame({ room: code, profile: { name: 'ALLY' }, transport: relay.connect });
    host.requestStart();

    for (let i = 0; i < 8; i++) {
      host.tick({ left: false, right: false, jump: false });
      friend.tick({ left: false, right: false, jump: false });
    }

    const late = new RoomGame({ room: code, profile: { name: 'LATE' }, transport: relay.connect });
    expect(late.run).toBeNull();
    expect(host.skiers().map((s) => s.name)).not.toContain('LATE');

    host.run!.over = true;
    expect(host.othersStillSkiing()).toBe(true);
    expect(host.requestStart()).toBe(false);

    friend.run!.over = true;
    for (let i = 0; i < 4; i++) friend.tick({ left: false, right: false, jump: false });
    expect(host.othersStillSkiing()).toBe(false);

    expect(host.requestStart()).toBe(true);
    expect(late.run).not.toBeNull();
    expect(late.run!.seed).toBe(host.run!.seed);
  });

  it('promotes the next player to host when the creator leaves and supports arbitrary room sizes', () => {
    const relay = new FakeRelayRoom();
    const games = Array.from({ length: 30 }, () => new RoomGame({ room: 'dune-crowd', transport: relay.connect }));

    expect(games[0].isHost).toBe(true);
    expect(games[1].isHost).toBe(false);
    games[0].leaveRoom();
    expect(games[1].isHost).toBe(true);

    for (const g of games.slice(1)) {
      expect(g.playerCount).toBe(29);
    }
    expect(games[1].requestStart()).toBe(true);
    for (const g of games.slice(1)) {
      expect(g.run?.seed).toBe(games[1].run!.seed);
    }
  });
});
