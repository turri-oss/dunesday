import { DurableObject } from 'cloudflare:workers';
import {
  CLOSE_OUTDATED,
  CLOSE_POLICY,
  CLOSE_ROOM_FULL,
  CLOSE_TOO_BIG,
  MAX_MESSAGE_BYTES,
  MAX_MESSAGES_PER_SECOND,
  MAX_PLAYERS_PER_ROOM,
  PROTOCOL_VERSION,
  sanitizeProfile,
  sanitizeState,
  type PeerInfo,
  type ServerMessage,
} from '../../src/engine/net/protocol';
import type { HatColor } from '../../src/engine/profile';

/** Kept on each socket, so it survives the room hibernating. */
interface Attachment {
  id: string;
  /** Null until the player says hello. */
  name: string | null;
  hat: HatColor | null;
}

/**
 * One room: passes each player's state to the others. It stores nothing, and
 * uses the hibernation API so an idle room costs nothing.
 */
export class Room extends DurableObject<Env> {
  /** Message counts for rate limiting; lost on hibernation, which is fine. */
  private rates = new WeakMap<WebSocket, { second: number; count: number }>();

  async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    const attachment: Attachment = { id: crypto.randomUUID().slice(0, 8), name: null, hat: null };
    server.serializeAttachment(attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE_BYTES) {
      ws.close(CLOSE_TOO_BIG, 'Message too big');
      return;
    }
    if (!this.withinRate(ws)) {
      ws.close(CLOSE_POLICY, 'Too many messages');
      return;
    }

    let msg: { t?: unknown; v?: unknown; name?: unknown; hat?: unknown; s?: unknown };
    try {
      msg = JSON.parse(raw);
    } catch {
      ws.close(CLOSE_POLICY, 'Not JSON');
      return;
    }
    const me = ws.deserializeAttachment() as Attachment;

    if (msg.t === 'hello' && me.name === null) {
      if (msg.v !== PROTOCOL_VERSION) {
        ws.close(CLOSE_OUTDATED, 'Outdated client');
        return;
      }
      if (this.players().length >= MAX_PLAYERS_PER_ROOM) {
        ws.close(CLOSE_ROOM_FULL, 'Room is full');
        return;
      }
      const profile = sanitizeProfile(msg.name, msg.hat);
      Object.assign(me, profile);
      ws.serializeAttachment(me);
      const peers = this.players().filter((p) => p.id !== me.id);
      this.send(ws, { t: 'welcome', id: me.id, peers });
      this.broadcast(ws, { t: 'join', id: me.id, ...profile });
      return;
    }

    if (msg.t === 'profile' && me.name !== null) {
      const profile = sanitizeProfile(msg.name, msg.hat);
      Object.assign(me, profile);
      ws.serializeAttachment(me);
      this.broadcast(ws, { t: 'profile', id: me.id, ...profile });
      return;
    }

    if (msg.t === 'state' && me.name !== null) {
      const s = sanitizeState(msg.s);
      if (s) this.broadcast(ws, { t: 'state', id: me.id, s });
    }
  }

  async webSocketClose(ws: WebSocket) {
    this.leave(ws);
  }

  async webSocketError(ws: WebSocket) {
    this.leave(ws);
  }

  private leave(ws: WebSocket) {
    const me = ws.deserializeAttachment() as Attachment | null;
    if (me?.name) this.broadcast(ws, { t: 'leave', id: me.id });
    try {
      ws.close();
    } catch {
      // Already closed.
    }
  }

  private withinRate(ws: WebSocket): boolean {
    const second = Math.floor(Date.now() / 1000);
    const rate = this.rates.get(ws);
    if (!rate || rate.second !== second) {
      this.rates.set(ws, { second, count: 1 });
      return true;
    }
    return ++rate.count <= MAX_MESSAGES_PER_SECOND;
  }

  private players(): PeerInfo[] {
    const list: PeerInfo[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (a?.name && a.hat) list.push({ id: a.id, name: a.name, hat: a.hat });
    }
    return list;
  }

  private send(ws: WebSocket, msg: ServerMessage) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // The socket closed meanwhile; its close handler cleans up.
    }
  }

  private broadcast(from: WebSocket, msg: ServerMessage) {
    const data = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === from) continue;
      try {
        ws.send(data);
      } catch {
        // As above.
      }
    }
  }
}
