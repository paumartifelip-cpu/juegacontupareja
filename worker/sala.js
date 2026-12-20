// Lógica de una sala de juego (un Durable Object por sala).
// Este archivo no importa nada de Cloudflare para poder probarlo en Node.
//
// Protocolo (JSON por WebSocket):
//   servidor -> cliente
//     { t:'ok', role, code, peer:boolean, peerSid }   conexión aceptada
//     { t:'err', code }                                rechazo (después se cierra)
//     { t:'peer', on:boolean, sid? }                   la pareja entra o sale
//     { t:'m', s, n, d }                               mensaje de la pareja
//     { t:'ack', s, n }                                la pareja confirma recibido
//     { t:'pong' } / { t:'warn', code }
//   cliente -> servidor
//     { t:'ping' } | { t:'m', s, n, d } | { t:'ack', s, n }
//
// La sala solo guarda quién es el anfitrión y el invitado (sus clientId) y
// cuándo salieron. Nunca guarda el chat ni las jugadas: solo las reenvía.

export const LIMITS = {
  maxBytes: 64 * 1024, // tamaño máximo de un mensaje
  burst: 40, // mensajes seguidos permitidos
  refillPerSec: 10, // ritmo sostenido permitido
  maxStrikes: 200, // mensajes rechazados por exceso antes de cerrar
  staleMs: 75 * 1000, // sin pings durante este tiempo, la conexión se da por muerta
  hostAwayMs: 24 * 60 * 60 * 1000, // el enlace de WhatsApp se puede abrir horas después
  emptyRoomMs: 24 * 60 * 60 * 1000, // sala vacía: se borra al día siguiente
};

export const CLOSE_CODES = {
  replaced: 4001,
  forbidden: 4003,
  notfound: 4004,
  rate: 4008,
  full: 4009,
  taken: 4010,
  self: 4011,
  ceded: 4012,
  invalid: 4400,
  gone: 4410,
  hostgone: 4411,
};

const CODE_RE = /^[A-Z0-9]{4,6}$/;
const ID_RE = /^[A-Za-z0-9_-]{4,64}$/;
const TYPE_RE = /^[A-Za-z0-9_]{1,32}$/;
const OPEN = 1;

export function parseConnect(rawUrl) {
  let u;
  try { u = new URL(rawUrl); } catch { return { error: 'invalid' }; }
  const code = String(u.searchParams.get('sala') || '').toUpperCase();
  const role = u.searchParams.get('rol');
  const cid = u.searchParams.get('cid') || '';
  const sid = u.searchParams.get('sid') || '';
  const did = u.searchParams.get('did') || ''; // navegador: igual en todas sus pestañas
  if (!CODE_RE.test(code) || (role !== 'host' && role !== 'guest') || !ID_RE.test(cid) || !ID_RE.test(sid)) {
    return { error: 'invalid' };
  }
  return {
    code, role, cid, sid,
    did: ID_RE.test(did) ? did : '',
    isNew: u.searchParams.get('nuevo') === '1',
    force: u.searchParams.get('forzar') === '1',
  };
}

// Solo se aceptan conexiones abiertas desde la propia web (mismo dominio).
export function isAllowedOrigin(request) {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  try { return origin === new URL(request.url).origin; } catch { return false; }
}

function validFrame(msg) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return null;
  if (msg.t === 'm') {
    const d = msg.d;
    if (typeof msg.s !== 'string' || !ID_RE.test(msg.s)) return null;
    if (!Number.isSafeInteger(msg.n) || msg.n < 1) return null;
    if (!d || typeof d !== 'object' || Array.isArray(d) || typeof d.type !== 'string' || !TYPE_RE.test(d.type)) return null;
    return { t: 'm', s: msg.s, n: msg.n, d };
  }
  if (msg.t === 'ack') {
    if (typeof msg.s !== 'string' || !ID_RE.test(msg.s)) return null;
    if (!Number.isSafeInteger(msg.n) || msg.n < 0) return null;
    return { t: 'ack', s: msg.s, n: msg.n };
  }
  if (msg.t === 'ping') return { t: 'ping' };
  return null;
}

export class SalaLogic {
  constructor(ctx) {
    this.ctx = ctx;
    this.buckets = new Map(); // límite de ritmo (en memoria; se reinicia al hibernar)
  }

  _open(tag) {
    return this.ctx.getWebSockets(tag).filter((w) => w.readyState === OPEN);
  }

  // Conectado de verdad: un móvil que pierde la red puede dejar el socket abierto sin nadie detrás.
  _alive(role) {
    return this._open(role).some((w) => {
      const pong = this.ctx.getWebSocketAutoResponseTimestamp?.(w)?.getTime() || 0;
      return Date.now() - Math.max(pong, this._att(w).at || 0) < LIMITS.staleMs;
    });
  }

  _att(ws) {
    try { return ws.deserializeAttachment() || {}; } catch { return {}; }
  }

  _send(ws, obj) {
    try { ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); } catch {}
  }

  _reject(ws, code) {
    this.ctx.acceptWebSocket(ws, ['x']);
    ws.serializeAttachment({ role: 'x' });
    this._send(ws, { t: 'err', code });
    try { ws.close(CLOSE_CODES[code] || 4000, code); } catch {}
  }

  async connect(ws, p) {
    if (!p || p.error) return this._reject(ws, 'invalid');
    const now = Date.now();
    let meta = await this.ctx.storage.get('meta');
    let bye = 'replaced';

    if (p.role === 'host') {
      if (!meta) {
        if (!p.isNew) return this._reject(ws, 'gone');
        meta = { hostId: p.cid, guestId: null, createdAt: now, hostLeftAt: 0, guestLeftAt: 0 };
      } else if (meta.hostId !== p.cid && (p.isNew || !p.did || p.did !== meta.hostDid)) {
        return this._reject(ws, p.isNew ? 'taken' : 'forbidden');
      }
      if (meta.guestId === p.cid) meta.guestId = null;
      meta.hostId = p.cid;
      meta.hostDid = p.did;
      meta.hostLeftAt = 0;
    } else {
      if (!meta) return this._reject(ws, 'notfound');
      const ownRoom = !!p.did && p.did === meta.hostDid;
      // El dueño abre su propio enlace y su pestaña ya no está: recupera su sitio de anfitrión.
      if (meta.hostId === p.cid || (ownRoom && !this._alive('host'))) return this._reject(ws, 'self');
      if (meta.guestId && meta.guestId !== p.cid && !p.force && this._alive('guest')) {
        const samePerson = !!p.did && p.did === meta.guestDid;
        // Si el sitio lo ocupa el propio anfitrión con su enlace, se lo cede a la pareja.
        const heldByHost = !!meta.guestDid && meta.guestDid === meta.hostDid && !ownRoom;
        if (!samePerson && !heldByHost) return this._reject(ws, 'full');
        if (heldByHost) bye = 'ceded';
      }
      meta.guestId = p.cid;
      meta.guestDid = p.did;
      meta.guestLeftAt = 0;
    }

    // Misma persona que vuelve (otra pestaña o conexión antigua): se cierra la vieja.
    for (const old of this._open(p.role)) {
      this._send(old, { t: 'err', code: bye });
      try { old.close(CLOSE_CODES[bye], bye); } catch {}
      this.buckets.delete(old);
    }

    await this.ctx.storage.put('meta', meta);
    this.ctx.acceptWebSocket(ws, [p.role]);
    ws.serializeAttachment({ role: p.role, cid: p.cid, sid: p.sid, at: now });

    const other = this._open(p.role === 'host' ? 'guest' : 'host')[0];
    const peerSid = other ? this._att(other).sid || null : null;
    this._send(ws, { t: 'ok', role: p.role, code: p.code, peer: !!other, peerSid, own: p.role === 'guest' && !!p.did && p.did === meta.hostDid });
    if (other) this._send(other, { t: 'peer', on: true, sid: p.sid });
  }

  _allow(ws) {
    const now = Date.now();
    let b = this.buckets.get(ws);
    if (!b) { b = { tokens: LIMITS.burst, at: now, strikes: 0 }; this.buckets.set(ws, b); }
    b.tokens = Math.min(LIMITS.burst, b.tokens + ((now - b.at) / 1000) * LIMITS.refillPerSec);
    b.at = now;
    if (b.tokens < 1) {
      b.strikes += 1;
      return b.strikes > LIMITS.maxStrikes ? 'close' : false;
    }
    b.tokens -= 1;
    return true;
  }

  async message(ws, raw) {
    const a = this._att(ws);
    if (a.role !== 'host' && a.role !== 'guest') return;
    if (typeof raw !== 'string') return this._send(ws, { t: 'warn', code: 'binary' });
    if (raw.length > LIMITS.maxBytes) return this._send(ws, { t: 'warn', code: 'size' });

    const ok = this._allow(ws);
    if (ok === 'close') {
      this._send(ws, { t: 'err', code: 'rate' });
      try { ws.close(CLOSE_CODES.rate, 'rate'); } catch {}
      return;
    }
    if (!ok) return this._send(ws, { t: 'warn', code: 'rate' });

    let parsed;
    try { parsed = JSON.parse(raw); } catch { return this._send(ws, { t: 'warn', code: 'json' }); }
    const frame = validFrame(parsed);
    if (!frame) return this._send(ws, { t: 'warn', code: 'format' });
    if (frame.t === 'ping') return this._send(ws, { t: 'pong' });
    if (frame.t === 'm' && frame.s !== a.sid) return this._send(ws, { t: 'warn', code: 'format' });

    // Se reenvía a la pareja si está conectada. Si no, se descarta (no se guarda).
    const other = this._open(a.role === 'host' ? 'guest' : 'host')[0];
    if (other) this._send(other, frame);
  }

  async close(ws) {
    const a = this._att(ws);
    this.buckets.delete(ws);
    try { ws.close(1000, 'bye'); } catch {}
    if (a.role !== 'host' && a.role !== 'guest') return;
    // Si ya hay otra conexión suya (ha vuelto), no se avisa de nada.
    if (this._open(a.role).some((w) => w !== ws)) return;

    const meta = await this.ctx.storage.get('meta');
    if (!meta) return;
    const now = Date.now();
    if (a.role === 'host') meta.hostLeftAt = now;
    else meta.guestLeftAt = now;
    await this.ctx.storage.put('meta', meta);

    for (const other of this._open(a.role === 'host' ? 'guest' : 'host')) {
      this._send(other, { t: 'peer', on: false });
    }
    await this._schedule(meta);
  }

  _due(meta) {
    const hostOn = this._open('host').length > 0;
    const guestOn = this._open('guest').length > 0;
    if (hostOn) return null; // con el anfitrión dentro la sala sigue viva
    if (!guestOn) return Math.max(meta.hostLeftAt || 0, meta.guestLeftAt || 0) + LIMITS.emptyRoomMs;
    return (meta.hostLeftAt || 0) + LIMITS.hostAwayMs;
  }

  async _schedule(meta) {
    const due = this._due(meta);
    if (due != null) await this.ctx.storage.setAlarm(due);
  }

  async _wipe() {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  // Limpieza de salas abandonadas.
  async alarm() {
    const meta = await this.ctx.storage.get('meta');
    if (!meta) return this._wipe();
    const due = this._due(meta);
    if (due == null) return;
    if (Date.now() < due) return this.ctx.storage.setAlarm(due);
    for (const ws of this._open('guest')) {
      this._send(ws, { t: 'err', code: 'hostgone' });
      try { ws.close(CLOSE_CODES.hostgone, 'hostgone'); } catch {}
    }
    await this._wipe();
  }
}
