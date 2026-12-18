/**
 * Room transport interface and auto-reconnecting WebSocketTransport with
 * exponential backoff and protocol-mismatch handling.
 * Functional specs: engine:wire-protocol-and-transport
 */

import { CLOSE_OUTDATED, type ClientMessage, type ServerMessage } from './protocol';

export type ConnectionStatus = 'connecting' | 'online' | 'outdated';

export interface Transport {
  readonly status: ConnectionStatus;
  send(msg: ClientMessage): void;
  listen(handlers: { onOpen: () => void; onMessage: (msg: ServerMessage) => void; onDrop: () => void }): void;
  close(): void;
}

/** engine:wire-protocol-and-transport - builds the WebSocket URL for a room. */
export function roomUrl(relayUrl: string, room: string): string {
  return `${relayUrl.replace(/\/$/, '')}/rooms/${encodeURIComponent(room)}`;
}

/** engine:wire-protocol-and-transport - auto-reconnecting WebSocket transport. */
export class WebSocketTransport implements Transport {
  status: ConnectionStatus = 'connecting';
  private ws: WebSocket | null = null;
  private retries = 0;
  private closed = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private handlers: { onOpen: () => void; onMessage: (msg: ServerMessage) => void; onDrop: () => void } | null = null;

  constructor(private readonly url: string) {}

  /** engine:wire-protocol-and-transport - attaches lifecycle handlers and opens connection. */
  listen(handlers: { onOpen: () => void; onMessage: (msg: ServerMessage) => void; onDrop: () => void }): void {
    this.handlers = handlers;
    this.connect();
  }

  private connect(): void {
    if (this.closed || this.status === 'outdated') return;
    this.status = 'connecting';
    const ws = new WebSocket(this.url);
    this.ws = ws;

    ws.addEventListener('open', () => {
      if (this.ws !== ws) return;
      this.handlers?.onOpen();
    });

    ws.addEventListener('message', (ev) => {
      if (this.ws !== ws || typeof ev.data !== 'string') return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(ev.data) as ServerMessage;
      } catch {
        return;
      }
      if (msg.t === 'welcome') {
        this.status = 'online';
        this.retries = 0;
      }
      this.handlers?.onMessage(msg);
    });

    ws.addEventListener('close', (ev) => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.handlers?.onDrop();
      if (ev.code === CLOSE_OUTDATED) {
        this.status = 'outdated';
        return;
      }
      if (!this.closed) {
        const delay = Math.min(10_000, 500 * 2 ** this.retries++);
        this.timer = setTimeout(() => {
          this.timer = null;
          this.connect();
        }, delay);
      }
    });
  }

  /** engine:wire-protocol-and-transport - sends a JSON message if socket is open. */
  send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  /** engine:wire-protocol-and-transport - permanently closes transport and cancels reconnects. */
  close(): void {
    this.closed = true;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      ws.close();
    }
  }
}
