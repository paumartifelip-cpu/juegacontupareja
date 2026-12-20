// Simulación en memoria del servidor online (Worker + Durable Object) para las pruebas en Node.
// Usa la lógica real de worker/sala.js; solo se simulan los sockets y el almacenamiento.
import { SalaLogic, parseConnect } from '../worker/sala.js';

const OPEN = 1;
const CLOSED = 3;

export function installFakeCloud() {
  const rooms = new Map();
  const clients = new Set();

  function room(code) {
    if (!rooms.has(code)) {
      const sockets = new Set();
      const data = new Map();
      const r = { sockets, data, alarmAt: null };
      r.ctx = {
        acceptWebSocket(ws, tags) { ws.tags = tags; sockets.add(ws); },
        getWebSockets(tag) { return [...sockets].filter((w) => !tag || w.tags.includes(tag)); },
        storage: {
          async get(k) { return data.has(k) ? structuredClone(data.get(k)) : undefined; },
          async put(k, v) { data.set(k, structuredClone(v)); },
          async deleteAll() { data.clear(); },
          async setAlarm(t) { r.alarmAt = t; },
          async deleteAlarm() { r.alarmAt = null; },
        },
      };
      r.logic = new SalaLogic(r.ctx);
      rooms.set(code, r);
    }
    return rooms.get(code);
  }

  class ServerSocket {
    constructor(client, r) { this.client = client; this.room = r; this.readyState = OPEN; this.tags = []; this._att = null; }
    send(s) {
      if (this.readyState !== OPEN) throw new Error('closed');
      queueMicrotask(() => this.client._deliver(s));
    }
    close(code = 1000, reason = '') {
      if (this.readyState === CLOSED) return;
      this.readyState = CLOSED;
      this.room.sockets.delete(this);
      queueMicrotask(() => this.client._serverClosed(code, reason));
    }
    serializeAttachment(a) { this._att = structuredClone(a); }
    deserializeAttachment() { return this._att; }
  }

  class FakeWebSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.sent = [];
      clients.add(this);
      const p = parseConnect(url);
      queueMicrotask(async () => {
        if (FakeWebSocket.offline) { this._serverClosed(1006, ''); return; }
        if (p.error) { this._serverClosed(1006, ''); return; }
        this.readyState = OPEN;
        this.onopen?.({});
        const r = room(p.code);
        this.server = new ServerSocket(this, r);
        await r.logic.connect(this.server, p);
      });
    }
    send(s) {
      if (this.readyState !== OPEN) throw new Error('not open');
      this.sent.push(s);
      if (FakeWebSocket.blackhole) return; // conexión zombi: no llega nada
      const srv = this.server;
      if (!srv || srv.readyState !== OPEN) return;
      if (s === '{"t":"ping"}') { queueMicrotask(() => this._deliver('{"t":"pong"}')); return; }
      queueMicrotask(() => srv.room.logic.message(srv, s));
    }
    close(code = 1000) {
      if (this.readyState >= 2) return;
      this.readyState = CLOSED;
      clients.delete(this);
      const srv = this.server;
      if (srv && srv.readyState === OPEN) {
        srv.readyState = CLOSED;
        srv.room.sockets.delete(srv);
        queueMicrotask(() => srv.room.logic.close(srv, code));
      }
      queueMicrotask(() => this.onclose?.({ code }));
    }
    // Corte de red: el cliente y el servidor ven el socket cerrado.
    drop() {
      const srv = this.server;
      this.readyState = CLOSED;
      clients.delete(this);
      if (srv && srv.readyState === OPEN) {
        srv.readyState = CLOSED;
        srv.room.sockets.delete(srv);
        queueMicrotask(() => srv.room.logic.close(srv, 1006));
      }
      queueMicrotask(() => this.onclose?.({ code: 1006 }));
    }
    _deliver(s) {
      if (this.readyState !== OPEN || FakeWebSocket.blackhole) return;
      this.onmessage?.({ data: s });
    }
    _serverClosed(code) {
      if (this.readyState === CLOSED) return;
      this.readyState = CLOSED;
      clients.delete(this);
      this.onclose?.({ code });
    }
  }
  FakeWebSocket.offline = false;
  FakeWebSocket.blackhole = false;

  const prev = { WebSocket: globalThis.WebSocket, location: globalThis.location };
  globalThis.WebSocket = FakeWebSocket;
  Object.defineProperty(globalThis, 'location', { value: { protocol: 'https:', host: 'juegacontupareja.test' }, configurable: true, writable: true });

  return {
    FakeWebSocket,
    rooms,
    clients,
    async runAlarms(now = Date.now()) {
      for (const r of rooms.values()) {
        if (r.alarmAt != null && r.alarmAt <= now) {
          r.alarmAt = null;
          await r.logic.alarm();
        }
      }
    },
    uninstall() {
      globalThis.WebSocket = prev.WebSocket;
      Object.defineProperty(globalThis, 'location', { value: prev.location, configurable: true, writable: true });
    },
  };
}

export const flush = (ms = 5) => new Promise((r) => setTimeout(r, ms));
