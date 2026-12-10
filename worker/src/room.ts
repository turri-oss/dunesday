import { DurableObject } from 'cloudflare:workers';
import {
  CLOSE_OUTDATED,
  CLOSE_POLICY,
  CLOSE_TOO_BIG,
  MAX_MESSAGE_BYTES,
  MAX_MESSAGES_PER_SECOND,
  PROTOCOL_VERSION,
  sanitizeProfile,
  sanitizeState,
  type PeerInfo,
  type ServerMessage,
} from '../../src/mp_engine/protocol';
import type { HatColor } from '../../src/sp_engine/profile';

/** Kept on each socket, so host ownership and profiles survive room hibernation. */
interface Attachment {
  id: string;
  /** Null until the player says hello. */
  name: string | null;
  hat: HatColor | null;
  host: boolean;
  joinedAt: number;
}

/**
 * One room: tracks who created/hosts the room, launches synchronized runs when
 * the host starts, and relays each player's state to the others. Uses the
 * hibernation API so an idle lobby costs nothing.
 */
export class Room extends DurableObject<Env> {
  /** Message counts for rate limiting; lost on hibernation, which is fine. */
  private rates = new WeakMap<WebSocket, { second: number; count: number }>();
  private joinSeq = 0;

  async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    const attachment: Attachment = {
      id: crypto.randomUUID().slice(0, 8),
      name: null,
      hat: null,
      host: false,
      joinedAt: 0,
    };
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
      const existing = this.activeSockets();
      const profile = sanitizeProfile(msg.name, msg.hat);
      const currentHost = existing.find((e) => e.attachment.host);
      me.name = profile.name;
      me.hat = profile.hat;
      me.host = !currentHost;
      me.joinedAt = Date.now() * 1000 + (++this.joinSeq % 1000);
      ws.serializeAttachment(me);

      const hostId = currentHost ? currentHost.attachment.id : me.id;
      const peers: PeerInfo[] = existing.map(({ attachment: a }) => ({
        id: a.id,
        name: a.name!,
        hat: a.hat!,
      }));
      this.send(ws, { t: 'welcome', id: me.id, hostId, peers });
      this.broadcast(ws, { t: 'join', id: me.id, ...profile });
      return;
    }

    if (msg.t === 'profile' && me.name !== null) {
      const profile = sanitizeProfile(msg.name, msg.hat);
      me.name = profile.name;
      me.hat = profile.hat;
      ws.serializeAttachment(me);
      this.broadcast(ws, { t: 'profile', id: me.id, ...profile });
      return;
    }

    if (msg.t === 'start' && me.name !== null && me.host) {
      const seed = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 999_999_999);
      const order = this.activeSockets().map((e) => e.attachment.id);
      this.broadcastAll({ t: 'start', seed, order });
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
    try {
      ws.close();
    } catch {
      // Already closed.
    }
    if (!me?.name) return;

    this.broadcast(ws, { t: 'leave', id: me.id });
    if (me.host) {
      const remaining = this.activeSockets().filter((e) => e.ws !== ws);
      if (remaining.length > 0) {
        const next = remaining[0];
        next.attachment.host = true;
        next.ws.serializeAttachment(next.attachment);
        this.broadcast(ws, { t: 'host', hostId: next.attachment.id });
      }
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

  /** Connected players who have completed `hello`, ordered from earliest joined to latest. */
  private activeSockets(): { ws: WebSocket; attachment: Attachment }[] {
    const list: { ws: WebSocket; attachment: Attachment }[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (a?.name && a.hat) list.push({ ws, attachment: a });
    }
    list.sort((a, b) => a.attachment.joinedAt - b.attachment.joinedAt);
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
    for (const { ws } of this.activeSockets()) {
      if (ws === from) continue;
      try {
        ws.send(data);
      } catch {
        // As above.
      }
    }
  }

  private broadcastAll(msg: ServerMessage) {
    const data = JSON.stringify(msg);
    for (const { ws } of this.activeSockets()) {
      try {
        ws.send(data);
      } catch {
        // As above.
      }
    }
  }
}
