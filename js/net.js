// Capa online por WebSocket contra nuestro propio servidor (Cloudflare Worker + Durable Object).
// - Funciona desde cualquier red: no hay conexión directa entre móviles, todo pasa por el servidor.
// - Cada pestaña tiene un clientId (sessionStorage) con el que recupera su sitio al reconectar o recargar.
// - Mensajes numerados por sesión (s, n): se reenvían los no confirmados y se descartan duplicados.
// - Mensajes en cola mientras la pareja no está, ping cada 15 s y reconexión automática.
// La interfaz pública es la misma que tenía la versión con PeerJS.

const SESSION_KEY = 'jcp_room';
const PING_MS = 15000;
const DEAD_MS = 25000; // ping sin respuesta
const CONNECT_TIMEOUT_MS = 12000;
const MAX_OUTBOX = 32;
const MAX_UNACKED = 200;
const MAX_FRAME_CHARS = 60000;

const FATAL_MESSAGES = {
  notfound: (c) => `No existe ninguna sala con el código ${c}. Comprueba el código o pide a tu pareja un enlace nuevo.`,
  full: () => 'Esa sala ya tiene 2 jugadores conectados.',
  taken: () => 'Ese código está ocupado. Inténtalo de nuevo.',
  forbidden: (c) => `La sala ${c} pertenece a otra persona.`,
  self: () => 'Ese es el código de tu propia sala: envíaselo a tu pareja.',
  gone: (c) => `La sala ${c} ya no existe (se cerró por inactividad). Crea una nueva.`,
  hostgone: (c) => `La sala ${c} se ha cerrado porque el anfitrión no ha vuelto.`,
  replaced: () => 'Has abierto esta sala en otra pestaña o dispositivo. Aquí se ha cerrado.',
  ceded: () => 'Tu pareja ha entrado en este sitio. Tú sigues en tu otra pestaña.',
  invalid: () => 'Código de sala no válido.',
  rate: () => 'Demasiados mensajes seguidos. Vuelve a entrar en la sala.',
};
const CLOSE_TO_CODE = {
  4001: 'replaced', 4003: 'forbidden', 4004: 'notfound', 4008: 'rate', 4009: 'full',
  4010: 'taken', 4011: 'self', 4012: 'ceded', 4400: 'invalid', 4410: 'gone', 4411: 'hostgone',
};

function randomId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function getSessionClientId() {
  try {
    let id = sessionStorage.getItem('jcp_client_id');
    if (!id || !/^[A-Za-z0-9_-]{4,64}$/.test(id)) {
      id = randomId('c');
      sessionStorage.setItem('jcp_client_id', id);
    }
    return id;
  } catch {
    return randomId('c');
  }
}

// Identifica este navegador (todas sus pestañas), para no contar dos veces a la misma persona.
function getDeviceId() {
  try {
    let id = localStorage.getItem('jcp_device_id');
    if (!id || !/^[A-Za-z0-9_-]{4,64}$/.test(id)) {
      id = randomId('d');
      localStorage.setItem('jcp_device_id', id);
    }
    return id;
  } catch {
    return '';
  }
}

function readSaved() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    if (s && typeof s.code === 'string' && (s.mode === 'host' || s.mode === 'guest')) return s;
  } catch {}
  return null;
}

function writeSaved(v) {
  try {
    if (v) sessionStorage.setItem(SESSION_KEY, JSON.stringify(v));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}

export function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function sanitizeRoomCode(raw) {
  return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function fatalError(code, room) {
  const make = FATAL_MESSAGES[code];
  const err = new Error(make ? make(room) : 'No se pudo conectar con la sala.');
  err.code = code;
  err.fatal = !!make;
  return err;
}

export class NetManager {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.ws = null;
    this.mode = 'local'; // 'local' | 'host' | 'guest'
    this.roomCode = null;
    this.connected = false; // true cuando yo y mi pareja estamos dentro
    this.myName = 'Jugador';
    this.clientId = getSessionClientId();
    this.deviceId = getDeviceId();
    this.ownSeat = false; // invitado en mi propia sala (he abierto mi enlace)
    this._force = false;
    this._pingAt = 0;
    this._sid = null; // id de esta sesión de sala (cambia al recargar)
    this._peerSid = null;
    this._txSeq = 0;
    this._unacked = [];
    this._outbox = [];
    this._rx = { sid: null, n: 0 };
    this._timers = {};
    this._attempt = 0;
    this._manualClose = true;
    this._suspended = false;
    this._lastSeen = 0;
    this._warnedOffline = false;

    if (typeof window !== 'undefined') {
      // Al salir de la página se cierra el socket, pero la sala se recuerda para recuperarla.
      window.addEventListener('pagehide', () => this._suspend());
      window.addEventListener('pageshow', () => this._checkAlive());
      window.addEventListener('online', () => this._checkAlive());
      globalThis.document?.addEventListener?.('visibilitychange', () => {
        if (globalThis.document.visibilityState === 'visible') this._checkAlive();
      });
    }
  }

  get myPlayerIndex() {
    return this.mode === 'guest' ? 1 : 0;
  }

  isOnline() {
    return this.mode !== 'local' && this.connected;
  }

  // Sala guardada en esta pestaña (para recuperarla tras recargar). null si no hay.
  savedRoom() {
    return readSaved();
  }

  _clearTimer(name) {
    if (this._timers[name]) {
      clearTimeout(this._timers[name]);
      clearInterval(this._timers[name]);
      this._timers[name] = null;
    }
  }

  _clearTimers() {
    for (const k of Object.keys(this._timers)) this._clearTimer(k);
  }

  _closeSocket(code = 1000) {
    const ws = this.ws;
    this.ws = null;
    if (!ws) return;
    ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
    try { ws.close(code); } catch {}
  }

  _resetSession() {
    this._sid = randomId('s');
    this._peerSid = null;
    this._txSeq = 0;
    this._unacked = [];
    this._outbox = [];
    this._rx = { sid: null, n: 0 };
    this._attempt = 0;
    this._warnedOffline = false;
  }

  destroy() {
    this._manualClose = true;
    this._suspended = false;
    this._clearTimers();
    this._closeSocket(1000);
    this.mode = 'local';
    this.roomCode = null;
    this.connected = false;
    this._outbox = [];
    this._unacked = [];
    this._attempt = 0;
    writeSaved(null);
  }

  // La página se oculta o se cierra: se corta el socket (la pareja lo ve al momento),
  // pero la sala sigue recordada. Si la página vuelve a mostrarse, se reconecta.
  _suspend() {
    if (this.mode === 'local' || this._manualClose) return;
    this._suspended = true;
    this._manualClose = true;
    this._clearTimers();
    this._closeSocket(1000);
    if (this.connected) {
      this.connected = false;
      this.handlers.onPeerLeave?.();
    }
  }

  async createRoom(myName) {
    this.destroy();
    this._manualClose = false;
    this._resetSession();
    this.myName = myName || 'Jugador 1';
    this.mode = 'host';
    let lastErr = null;
    for (let i = 0; i < 6; i++) {
      const code = randomRoomCode();
      this.roomCode = code;
      try {
        await this._connect(true);
        return code;
      } catch (err) {
        lastErr = err;
        if (err.code !== 'taken' || this._manualClose) break;
      }
    }
    this.destroy();
    throw lastErr || new Error('No se pudo crear la sala.');
  }

  // force: ocupar el sitio aunque haya alguien; asHost: volver como anfitrión a mi sala.
  async joinRoom(rawCode, myName, { force = false, asHost = false } = {}) {
    const code = sanitizeRoomCode(rawCode);
    if (!code || code.length < 4) {
      throw new Error('Introduce un código de sala válido.');
    }
    this.destroy();
    this._manualClose = false;
    this._resetSession();
    this.myName = myName || 'Jugador 2';
    this.mode = asHost ? 'host' : 'guest';
    this.roomCode = code;
    this._force = force;
    try {
      try {
        await this._connect(false);
      } catch (err) {
        if (err.code !== 'self' || asHost) throw err;
        this._resetSession();
        this.mode = 'host'; // es mi propia sala: recupero mi sitio
        await this._connect(false);
      }
      this._force = false;
      return code;
    } catch (err) {
      this._force = false;
      this.destroy();
      throw err;
    }
  }

  // Recupera la sala de esta pestaña tras recargar la página.
  async resume(myName) {
    const saved = readSaved();
    if (!saved) throw new Error('No hay ninguna sala que recuperar.');
    this.destroy();
    this._manualClose = false;
    this._resetSession();
    this.myName = myName || saved.name || 'Jugador';
    this.mode = saved.mode;
    this.roomCode = saved.code;
    try {
      await this._connect(false);
      return saved.code;
    } catch (err) {
      this.destroy();
      throw err;
    }
  }

  _url(isNew) {
    const loc = globalThis.location;
    const proto = loc?.protocol === 'https:' ? 'wss:' : 'ws:';
    const params = new URLSearchParams({
      sala: this.roomCode,
      rol: this.mode,
      cid: this.clientId,
      sid: this._sid,
    });
    if (this.deviceId) params.set('did', this.deviceId);
    if (this._force) params.set('forzar', '1');
    if (isNew) params.set('nuevo', '1');
    return `${proto}//${loc?.host || 'localhost'}/ws?${params}`;
  }

  // Abre una conexión. La promesa se resuelve cuando el servidor acepta (t:'ok').
  _connect(isNew) {
    if (typeof globalThis.WebSocket === 'undefined') {
      return Promise.reject(new Error('Tu navegador no permite jugar online.'));
    }
    this._closeSocket(1000);
    return new Promise((resolve, reject) => {
      let settled = false;
      let ws;
      try {
        ws = new globalThis.WebSocket(this._url(isNew));
      } catch {
        reject(new Error('No se pudo conectar con el servidor de juego.'));
        return;
      }
      this.ws = ws;
      const settle = (fn, arg) => {
        if (settled) return;
        settled = true;
        this._clearTimer('connect');
        fn(arg);
      };

      this._clearTimer('connect');
      this._timers.connect = setTimeout(() => {
        if (this.ws !== ws) return;
        this._closeSocket(1000);
        settle(reject, new Error('El servidor de juego no responde. Revisa tu conexión.'));
      }, CONNECT_TIMEOUT_MS);

      ws.onmessage = (ev) => {
        if (this.ws !== ws) return;
        this._lastSeen = Date.now();
        let msg;
        try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ''); } catch { return; }
        if (!msg || typeof msg !== 'object') return;
        if (msg.t === 'ok') {
          this._attempt = 0;
          this._warnedOffline = false;
          this.ownSeat = !!msg.own;
          writeSaved({ code: this.roomCode, mode: this.mode, name: this.myName });
          this._startPing();
          settle(resolve, this.roomCode);
          if (msg.peer) this._peerUp(msg.peerSid);
          else this.handlers.onStatus?.('waiting', this.roomCode);
          return;
        }
        if (msg.t === 'err') {
          const err = fatalError(msg.code, this.roomCode);
          ws._fatal = err;
          if (!settled) {
            this._closeSocket(1000);
            settle(reject, err);
          } else {
            this._fatal(err);
          }
          return;
        }
        this._onFrame(msg);
      };

      ws.onclose = (ev) => {
        if (this.ws !== ws) return;
        this.ws = null;
        this._clearTimer('ping');
        const fatal = ws._fatal || (CLOSE_TO_CODE[ev?.code] ? fatalError(CLOSE_TO_CODE[ev.code], this.roomCode) : null);
        if (!settled) {
          settle(reject, fatal || new Error('No se pudo conectar con el servidor de juego. Revisa tu conexión.'));
          return;
        }
        if (fatal) { this._fatal(fatal); return; }
        this._lostConnection();
      };

      ws.onerror = () => {};
    });
  }

  _fatal(err) {
    if (this.mode === 'local' && this._manualClose) return;
    const { roomCode, mode } = this;
    this.destroy();
    this.handlers.onStatus?.('local', null);
    this.handlers.onError?.(err.message, { code: err.code, roomCode, mode });
  }

  _lostConnection() {
    if (this.connected) {
      this.connected = false;
      this.handlers.onPeerLeave?.();
    }
    if (this._manualClose || this.mode === 'local') return;
    this.handlers.onStatus?.('waiting', this.roomCode);
    this._scheduleReconnect();
  }

  _scheduleReconnect() {
    if (this._manualClose || this.mode === 'local') return;
    this._clearTimer('retry');
    const delay = Math.min(15000, 500 * 2 ** this._attempt);
    this._attempt += 1;
    if (this._attempt === 6 && !this._warnedOffline) {
      this._warnedOffline = true;
      this.handlers.onError?.('Sin conexión con el servidor. Seguimos intentándolo...');
    }
    this._timers.retry = setTimeout(() => this._reconnectNow(), delay);
  }

  _reconnectNow() {
    if (this._manualClose || this.mode === 'local') return;
    this._clearTimer('retry');
    this._connect(false).catch((err) => {
      if (err.fatal) this._fatal(err);
      else this._scheduleReconnect();
    });
  }

  // Al volver a la app o recuperar la red: comprueba que el socket sigue vivo.
  _checkAlive() {
    if (this._suspended && this.mode !== 'local') {
      this._suspended = false;
      this._manualClose = false;
      this._attempt = 0;
      this.handlers.onStatus?.('waiting', this.roomCode);
      this._reconnectNow();
      return;
    }
    if (this._manualClose || this.mode === 'local') return;
    const ws = this.ws;
    if (!ws || ws.readyState > 1) {
      this._attempt = 0;
      this._reconnectNow();
      return;
    }
    if (ws.readyState !== 1) return;
    const before = this._lastSeen;
    this._raw({ t: 'ping' });
    this._clearTimer('probe');
    this._timers.probe = setTimeout(() => {
      if (this.ws === ws && this._lastSeen === before) {
        this._closeSocket(4000);
        this._lostConnection();
      }
    }, 5000);
  }

  _startPing() {
    this._clearTimer('ping');
    this._lastSeen = Date.now();
    this._pingAt = 0;
    const ws = this.ws;
    this._timers.ping = setInterval(() => {
      if (this.ws !== ws) return;
      // Solo cuenta un ping sin respuesta: en segundo plano el navegador retrasa los temporizadores.
      const unanswered = this._pingAt && this._lastSeen < this._pingAt;
      if (unanswered && Date.now() - this._pingAt > DEAD_MS) {
        this._closeSocket(4000);
        this._lostConnection();
        return;
      }
      if (!unanswered) this._pingAt = Date.now();
      this._raw({ t: 'ping' });
    }, PING_MS);
  }

  _raw(obj) {
    const ws = this.ws;
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(JSON.stringify(obj));
      return true;
    } catch {
      return false;
    }
  }

  _peerUp(peerSid) {
    const wasConnected = this.connected;
    if (peerSid && peerSid !== this._peerSid) {
      // Pareja nueva o que ha recargado: lo pendiente ya no le sirve (recibirá un estado nuevo).
      this._peerSid = peerSid;
      this._unacked = [];
      this._rx = { sid: peerSid, n: 0 };
    } else {
      for (const frame of this._unacked) this._raw(frame);
    }
    this.connected = true;
    this.handlers.onStatus?.('online', this.roomCode);
    this.send({ type: 'hello', name: this.myName, clientId: this.clientId });
    const pending = this._outbox;
    this._outbox = [];
    for (const msg of pending) this.send(msg);
    if (!wasConnected) this.handlers.onPeerJoin?.();
  }

  _peerDown() {
    if (this.connected) {
      this.connected = false;
      this.handlers.onPeerLeave?.();
    }
    if (this.mode !== 'local') this.handlers.onStatus?.('waiting', this.roomCode);
  }

  _onFrame(msg) {
    if (msg.t === 'pong' || msg.t === 'warn') return;
    if (msg.t === 'peer') {
      if (msg.on) this._peerUp(typeof msg.sid === 'string' ? msg.sid : null);
      else this._peerDown();
      return;
    }
    if (msg.t === 'ack') {
      if (msg.s === this._sid && Number.isFinite(msg.n)) {
        this._unacked = this._unacked.filter((f) => f.n > msg.n);
      }
      return;
    }
    if (msg.t === 'm') {
      const d = msg.d;
      if (typeof msg.s !== 'string' || !Number.isSafeInteger(msg.n)) return;
      if (!d || typeof d !== 'object' || Array.isArray(d) || typeof d.type !== 'string') return;
      if (msg.s !== this._rx.sid) {
        this._rx = { sid: msg.s, n: 0 };
        this._peerSid = msg.s;
      }
      if (msg.n <= this._rx.n) { this._queueAck(); return; } // duplicado
      this._rx.n = msg.n;
      this._queueAck();
      this.handlers.onMessage?.(d);
    }
  }

  _queueAck() {
    if (this._timers.ack) return;
    this._timers.ack = setTimeout(() => {
      this._timers.ack = null;
      if (this._rx.sid) this._raw({ t: 'ack', s: this._rx.sid, n: this._rx.n });
    }, 150);
  }

  send(payload) {
    if (!payload || typeof payload !== 'object' || this.mode === 'local') return false;
    if (!this.ws || this.ws.readyState !== 1 || !this.connected) {
      if (!this._manualClose && this._outbox.length < MAX_OUTBOX) this._outbox.push(payload);
      return false;
    }
    const frame = { t: 'm', s: this._sid, n: this._txSeq + 1, d: payload };
    if (JSON.stringify(frame).length > MAX_FRAME_CHARS) {
      console.warn('[net] Mensaje demasiado grande, no se envía:', payload.type);
      return false;
    }
    this._txSeq += 1;
    this._unacked.push(frame);
    if (this._unacked.length > MAX_UNACKED) this._unacked.shift();
    return this._raw(frame);
  }
}
