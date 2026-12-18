/**
 * Unit tests for Game session, solo/multiplayer room lifecycle, and host start.
 * Functional specs: engine:game-session-and-rooms
 */

import { describe, expect, it } from 'vitest';
import { Game, startingX } from './game';
import type { ClientMessage, ServerMessage } from './net/protocol';
import type { ConnectionStatus, Transport } from './net/transport';

class MockTransport implements Transport {
  status: ConnectionStatus = 'connecting';
  sent: ClientMessage[] = [];
  closed = false;
  private handlers: {
    onOpen: () => void;
    onMessage: (msg: ServerMessage) => void;
    onDrop: () => void;
  } | null = null;

  listen(handlers: {
    onOpen: () => void;
    onMessage: (msg: ServerMessage) => void;
    onDrop: () => void;
  }) {
    this.handlers = handlers;
  }
  send(msg: ClientMessage) {
    this.sent.push(msg);
  }
  close() {
    this.closed = true;
  }
  open() {
    this.handlers?.onOpen();
  }
  receive(msg: ServerMessage) {
    if (msg.t === 'welcome') this.status = 'online';
    this.handlers?.onMessage(msg);
  }
}

describe('engine:game-session-and-rooms', () => {
  it('runs solo mode and steps fixed ticks', () => {
    const game = new Game({ profile: { name: 'alex', hat: 'gold' } });
    expect(game.connection).toBe('solo');
    expect(game.skiers()).toEqual([]);

    game.start(100);
    expect(game.skiers()).toHaveLength(1);
    game.advance(35, () => ({ left: false, right: false, jump: false }));
    expect(game.run?.tick).toBe(2);
    expect(game.camera()).toBeGreaterThan(0);
  });

  it('computes side-by-side startingX for room slots', () => {
    expect(startingX(0, 1)).toBe(195);
    expect(startingX(0, 2)).toBeLessThan(startingX(1, 2));
  });

  it('coordinates host-started multiplayer rooms over Transport', () => {
    const transport = new MockTransport();
    const game = new Game({
      profile: { name: 'HOST', hat: 'red' },
      transport: () => transport,
    });

    expect(game.joinRoom('BAD_ROOM')).toBe(false);
    expect(game.joinRoom('dune-1')).toBe(true);
    expect(game.room).toBe('dune-1');

    transport.open();
    expect(transport.sent[0]).toMatchObject({ t: 'hello', v: 4, name: 'HOST', hat: 'red' });

    transport.receive({
      t: 'welcome',
      id: 'p1',
      hostId: 'p1',
      peers: [{ id: 'p2', name: 'PEER', hat: 'blue' }],
    });
    expect(game.isHost).toBe(true);
    expect(game.playerCount).toBe(2);
    expect(game.canStartRoom()).toBe(true);

    game.setProfile({ hat: 'green' });
    expect(transport.sent.at(-1)).toEqual({ t: 'profile', name: 'HOST', hat: 'green' });

    expect(game.requestStart()).toBe(true);
    expect(transport.sent.at(-1)).toEqual({ t: 'start' });

    transport.receive({ t: 'start', seed: 999, order: ['p1', 'p2'] });
    expect(game.run?.seed).toBe(999);
    expect(game.skiers()).toHaveLength(2);

    game.leaveRoom();
    expect(transport.closed).toBe(true);
    expect(game.connection).toBe('solo');
  });
});
