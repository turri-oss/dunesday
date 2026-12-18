/**
 * Unit tests for wire protocol validation/sanitization and WebSocketTransport.
 * Functional specs: engine:wire-protocol-and-transport
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CLOSE_OUTDATED,
  isValidRoomCode,
  sanitizeProfile,
  sanitizeState,
} from './protocol';
import { WebSocketTransport, roomUrl } from './transport';

describe('engine:wire-protocol-and-transport', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('validates room codes and builds room URLs', () => {
    expect(isValidRoomCode('abc')).toBe(true);
    expect(isValidRoomCode('desert-room-42')).toBe(true);
    expect(isValidRoomCode('ab')).toBe(false);
    expect(isValidRoomCode('ABC')).toBe(false);
    expect(isValidRoomCode('room_1')).toBe(false);
    expect(roomUrl('wss://relay.example.com/', 'room-1')).toBe(
      'wss://relay.example.com/rooms/room-1',
    );
  });

  it('sanitizes untrusted SkierState and Profile payloads', () => {
    expect(sanitizeState(null)).toBeNull();
    expect(sanitizeState({ run: 1, dir: 3 })).toBeNull();
    const s = sanitizeState({
      run: 2.9,
      x: 9999,
      y: 120,
      z: -5,
      vx: 30,
      speed: 4,
      dir: 1,
      crashed: false,
      over: false,
      score: 100,
      lives: 3.7,
    });
    expect(s).toEqual({
      run: 2,
      x: 1000,
      y: 120,
      z: 0,
      vx: 20,
      speed: 4,
      dir: 1,
      crashed: false,
      over: false,
      score: 100,
      lives: 3,
    });
    expect(sanitizeProfile('  bob! ', '#ABCDEF')).toEqual({
      name: 'BOB',
      hat: '#abcdef',
    });
  });

  it('WebSocketTransport handles welcome, outdated close, and reconnects', () => {
    vi.useFakeTimers();
    const sockets: Array<{
      listeners: Record<string, Array<(ev: unknown) => void>>;
      send: ReturnType<typeof vi.fn>;
      close: ReturnType<typeof vi.fn>;
      readyState: number;
    }> = [];

    class MockWebSocket {
      static OPEN = 1;
      readyState = 1;
      listeners: Record<string, Array<(ev: unknown) => void>> = {};
      send = vi.fn();
      close = vi.fn();
      constructor() {
        sockets.push(this);
      }
      addEventListener(type: string, fn: (ev: unknown) => void) {
        (this.listeners[type] ??= []).push(fn);
      }
      emit(type: string, ev: unknown = {}) {
        for (const fn of this.listeners[type] ?? []) fn(ev);
      }
    }
    vi.stubGlobal('WebSocket', MockWebSocket);

    const transport = new WebSocketTransport('wss://example.com/rooms/test');
    const onOpen = vi.fn();
    const onMessage = vi.fn();
    const onDrop = vi.fn();
    transport.listen({ onOpen, onMessage, onDrop });

    expect(transport.status).toBe('connecting');
    const ws1 = sockets[0] as unknown as MockWebSocket;
    ws1.emit('open');
    expect(onOpen).toHaveBeenCalledTimes(1);

    ws1.emit('message', {
      data: JSON.stringify({ t: 'welcome', id: 'p1', hostId: 'p1', peers: [] }),
    });
    expect(transport.status).toBe('online');
    expect(onMessage).toHaveBeenCalledTimes(1);

    // Unexpected drop triggers reconnect after 500ms
    ws1.emit('close', { code: 1006 });
    expect(onDrop).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(500);
    expect(sockets).toHaveLength(2);

    // Protocol mismatch stops reconnecting with 'outdated'
    const ws2 = sockets[1] as unknown as MockWebSocket;
    ws2.emit('close', { code: CLOSE_OUTDATED });
    expect(transport.status).toBe('outdated');
    vi.advanceTimersByTime(20000);
    expect(sockets).toHaveLength(2);

    transport.close();
  });
});
