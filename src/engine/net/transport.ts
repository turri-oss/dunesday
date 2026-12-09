import type { ClientMessage, ServerMessage } from './protocol';
import { CLOSE_OUTDATED, CLOSE_ROOM_FULL } from './protocol';

export type ConnectionStatus = 'connecting' | 'online' | 'full' | 'outdated';

/** How the engine talks to a room. The WebSocket relay is one; tests can use another. */
export interface Transport {
  readonly status: ConnectionStatus;
  send(msg: ClientMessage): void;
  /** `onOpen` runs on every (re)connection, so the engine can say hello again. */
  listen(handlers: { onOpen: () => void; onMessage: (msg: ServerMessage) => void; onDrop: () => void }): void;
  close(): void;
}

/** Connects to a room on the relay, reconnecting with back-off when the connection drops. */
export class WebSocketTransport implements Transport {
  status: ConnectionStatus = 'connecting';
  private ws: WebSocket | null = null;
  private handlers: Parameters<Transport['listen']>[0] | null = null;
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private closed = false;

  constructor(private readonly url: string) {}

  listen(handlers: Parameters<Transport['listen']>[0]) {
    this.handlers = handlers;
    this.connect();
  }

  send(msg: ClientMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  close() {
    this.closed = true;
    clearTimeout(this.retryTimer);
    this.ws?.close();
  }

  private connect() {
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.onopen = () => this.handlers?.onOpen();
    ws.onmessage = (e) => {
      if (typeof e.data !== 'string') return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      if (msg.t === 'welcome') {
        this.status = 'online';
        this.retries = 0;
      }
      this.handlers?.onMessage(msg);
    };
    ws.onclose = (e) => {
      this.handlers?.onDrop();
      if (e.code === CLOSE_ROOM_FULL) this.status = 'full';
      else if (e.code === CLOSE_OUTDATED) this.status = 'outdated';
      if (this.closed || this.status === 'full' || this.status === 'outdated') return;
      this.status = 'connecting';
      const delay = Math.min(10_000, 500 * 2 ** this.retries++);
      this.retryTimer = setTimeout(() => this.connect(), delay);
    };
  }
}

/** The address of a room on a relay. */
export function roomUrl(relayUrl: string, room: string): string {
  return `${relayUrl.replace(/\/$/, '')}/rooms/${encodeURIComponent(room)}`;
}
