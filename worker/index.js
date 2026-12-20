// Worker "juegacontupareja": sirve la web (Static Assets) y el online (/ws).
import { DurableObject } from 'cloudflare:workers';
import { SalaLogic, parseConnect, isAllowedOrigin } from './sala.js';

export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.logic = new SalaLogic(ctx);
    // Los pings se contestan sin despertar a la sala (hibernación).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
  }

  async fetch(request) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    await this.logic.connect(server, parseConnect(request.url));
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, message) { return this.logic.message(ws, message); }
  webSocketClose(ws) { return this.logic.close(ws); }
  webSocketError(ws) { return this.logic.close(ws); }
  alarm() { return this.logic.alarm(); }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/ws') {
      if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
        return new Response('Se esperaba una conexión WebSocket', { status: 426 });
      }
      if (!isAllowedOrigin(request)) return new Response('Origen no permitido', { status: 403 });
      const p = parseConnect(request.url);
      if (p.error) return new Response('Petición no válida', { status: 400 });
      const stub = env.ROOMS.get(env.ROOMS.idFromName(p.code));
      return stub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};
