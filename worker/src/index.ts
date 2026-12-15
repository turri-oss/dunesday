import { isValidRoomCode } from '../../src/engine/net/protocol';

export { Room } from './room';

/** Routes /rooms/:code to that room's Durable Object. */
export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/') return new Response('Dunesday relay\n');

    const match = url.pathname.match(/^\/rooms\/([^/]+)$/);
    const code = match ? decodeURIComponent(match[1]).toLowerCase() : '';
    if (!isValidRoomCode(code)) return new Response('Not found\n', { status: 404 });

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket\n', { status: 426 });
    }

    // Browsers always send Origin, so this stops other sites using the relay.
    const allowed = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim());
    if (!allowed.includes(request.headers.get('Origin') ?? '')) {
      return new Response('Origin not allowed\n', { status: 403 });
    }

    const room = env.ROOMS.get(env.ROOMS.idFromName(code));
    return room.fetch(request);
  },
} satisfies ExportedHandler<Env>;
