// Hardened Peer-to-Peer WebRTC multiplayer layer (PeerJS)
// - Multi-STUN ICE servers (Google + Cloudflare) for global connectivity
// - Client session token so a reconnecting partner seamlessly replaces a stale socket on Host
// - Per-connection sequence tracking & deduplication (safe across reconnects)
// - Outgoing message queue during brief reconnect blips
// - Heartbeat ping/pong every 4s with stale timeout detection
// - Graceful cleanup on tab close

const ROOM_PREFIX = 'juegacontupareja-v2-';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

function getSessionClientId() {
  try {
    let id = sessionStorage.getItem('jcp_client_id');
    if (!id) {
      id = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem('jcp_client_id', id);
    }
    return id;
  } catch {
    return `c-${Math.random().toString(36).slice(2, 10)}`;
  }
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

export class NetManager {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.peer = null;
    this.conn = null;
    this.mode = 'local'; // 'local' | 'host' | 'guest'
    this.roomCode = null;
    this.connected = false;
    this.myName = 'Jugador';
    this.clientId = getSessionClientId();
    this._guestClientId = null;
    this._hbTimer = null;
    this._lastPongAt = 0;
    this._retryTimer = null;
    this._retryCount = 0;
    this._manualClose = false;
    this._outbox = [];

    this._onUnload = () => {
      this._rawSend({ type: '__bye' });
      this.destroy();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', this._onUnload);
      // Al volver de otra app (p. ej. de enviar el enlace), el móvil puede haber cortado el servidor de señal
      globalThis.document?.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || !this.peer?.disconnected || this.peer.destroyed) return;
        try { this.peer.reconnect(); } catch {}
      });
    }
  }

  get myPlayerIndex() {
    return this.mode === 'guest' ? 1 : 0;
  }

  isOnline() {
    return this.mode !== 'local' && this.connected;
  }

  _clearTimers() {
    if (this._hbTimer) { clearInterval(this._hbTimer); this._hbTimer = null; }
    if (this._retryTimer) { clearTimeout(this._retryTimer); this._retryTimer = null; }
  }

  destroy() {
    this._manualClose = true;
    this._clearTimers();
    try { this.conn?.close(); } catch {}
    try { this.peer?.destroy(); } catch {}
    this.conn = null;
    this.peer = null;
    this.mode = 'local';
    this.roomCode = null;
    this.connected = false;
    this._guestClientId = null;
    this._retryCount = 0;
    this._outbox = [];
  }

  ensurePeerLib() {
    if (typeof window === 'undefined' || typeof window.Peer === 'undefined') {
      throw new Error('No se pudo cargar el servicio online. Revisa tu conexión o juega en local/vs máquina.');
    }
  }

  createRoom(myName) {
    this.destroy();
    this._manualClose = false;
    this.ensurePeerLib();
    this.myName = myName || 'Jugador 1';
    const code = randomRoomCode();
    this.mode = 'host';
    this.roomCode = code;

    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (fn, arg) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(arg);
      };

      const peer = new window.Peer(ROOM_PREFIX + code, { config: ICE_CONFIG, debug: 0 });
      this.peer = peer;

      const timer = setTimeout(() => {
        if (this.peer !== peer) return;
        done(reject, new Error('Tiempo de espera agotado creando la sala.'));
      }, 14000);

      peer.on('open', () => {
        // PeerJS repite «open» al recuperar el servidor de señal: la pareja puede seguir conectada
        this.handlers.onStatus?.(this.connected ? 'online' : 'waiting', code);
        done(resolve, code);
      });

      peer.on('connection', (incoming) => {
        const incomingClient = incoming.metadata?.clientId || null;
        const isSameGuestReconnecting = incomingClient && this._guestClientId && incomingClient === this._guestClientId;
        const isCurrentStale = this.conn && (!this.conn.open || (Date.now() - this._lastPongAt > 11000));

        if (this.conn && this.conn.open && !isSameGuestReconnecting && !isCurrentStale) {
          incoming.on('open', () => {
            try { incoming.send({ type: '__busy' }); } catch {}
            setTimeout(() => { try { incoming.close(); } catch {} }, 150);
          });
          return;
        }

        // Replace stale or reconnecting socket cleanly
        if (this.conn && this.conn !== incoming) {
          try { this.conn.removeAllListeners?.(); this.conn.close(); } catch {}
        }
        this._guestClientId = incomingClient || this._guestClientId;
        this.conn = incoming;
        this._wireConn(incoming, this.myName);
      });

      peer.on('disconnected', () => {
        if (this._manualClose) return;
        try { peer.reconnect(); } catch {}
      });

      peer.on('error', (err) => {
        const msg = err?.type === 'unavailable-id'
          ? 'Ese código está ocupado. Inténtalo de nuevo.'
          : `Error de conexión: ${err?.message || err?.type || 'desconocido'}`;
        if (!settled) done(reject, new Error(msg));
        else this.handlers.onError?.(msg);
      });
    });
  }

  joinRoom(rawCode, myName) {
    const code = sanitizeRoomCode(rawCode);
    if (!code || code.length < 4) {
      return Promise.reject(new Error('Introduce un código de sala válido.'));
    }

    this.destroy();
    this._manualClose = false;
    this.ensurePeerLib();
    this.myName = myName || 'Jugador 2';
    this.mode = 'guest';
    this.roomCode = code;

    return this._connectGuest(code, true);
  }

  _connectGuest(code, rejectOnFail) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (fn, arg) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(arg);
      };

      const peer = new window.Peer({ config: ICE_CONFIG, debug: 0 });
      this.peer = peer;

      // Un intento fallido se cierra una sola vez; los avisos de un intento antiguo se ignoran.
      const fail = (message) => {
        if (settled || this.peer !== peer) return;
        if (rejectOnFail) {
          done(reject, new Error(message));
        } else {
          done(resolve, null);
          this._scheduleReconnect(code);
        }
      };

      const timer = setTimeout(() => fail(`No se encontró la sala ${code}. Comprueba que esté abierta.`), 15000);

      peer.on('open', () => {
        if (this.peer !== peer || this.conn?.open) return;
        const conn = peer.connect(ROOM_PREFIX + code, {
          reliable: true,
          serialization: 'json',
          metadata: { clientId: this.clientId },
        });
        this.conn = conn;

        conn.on('open', () => {
          if (this.peer !== peer) return;
          this._retryCount = 0;
          this._wireConn(conn, this.myName, true);
          done(resolve, code);
        });

        conn.on('error', () => fail(`No se pudo conectar a la sala ${code}.`));
      });

      peer.on('disconnected', () => {
        if (this._manualClose) return;
        try { peer.reconnect(); } catch {}
      });

      peer.on('error', () => fail(`No se pudo conectar a la sala ${code}.`));
    });
  }

  _scheduleReconnect(code) {
    if (this._manualClose || this.mode !== 'guest' || this.conn?.open) return;
    clearTimeout(this._retryTimer);
    if (this._retryCount >= 4) {
      this.handlers.onError?.('Se perdió la conexión con la sala tras varios intentos.');
      this.handlers.onStatus?.('offline', code);
      return;
    }
    this._retryCount += 1;
    const delay = 1200 * this._retryCount;
    this.handlers.onStatus?.('waiting', code);
    this._retryTimer = setTimeout(() => {
      if (this._manualClose) return;
      const oldPeer = this.peer;
      this.conn = null;
      this.peer = null;
      try { oldPeer?.destroy(); } catch {}
      this._connectGuest(code, false).catch(() => {});
    }, delay);
  }

  _startHeartbeat() {
    if (this._hbTimer) clearInterval(this._hbTimer);
    this._lastPongAt = Date.now();
    this._hbTimer = setInterval(() => {
      if (!this.conn || !this.conn.open) return;
      if (Date.now() - this._lastPongAt > 18000) {
        try { this.conn.close(); } catch {}
        return;
      }
      this._rawSend({ type: '__ping', ts: Date.now() });
    }, 4000);
  }

  _rawSend(obj) {
    try {
      if (this.conn && this.conn.open) {
        this.conn.send(obj);
        return true;
      }
    } catch {}
    return false;
  }

  _flushOutbox() {
    if (!this.conn || !this.conn.open || !this._outbox.length) return;
    const pending = [...this._outbox];
    this._outbox = [];
    for (const msg of pending) this.send(msg);
  }

  _wireConn(conn, myName, alreadyOpen = false) {
    conn._txSeq = 0;
    conn._rxSeq = 0;

    const onOpen = () => {
      if (this.conn !== conn) return;
      this.connected = true;
      this._startHeartbeat();
      this.handlers.onStatus?.('online', this.roomCode);
      this.send({ type: 'hello', name: myName, clientId: this.clientId });
      this._flushOutbox();
      this.handlers.onPeerJoin?.();
    };

    if (alreadyOpen) onOpen();
    else conn.on('open', onOpen);

    conn.on('data', (raw) => {
      if (this.conn !== conn) return;
      if (!raw || typeof raw !== 'object') return;
      if (raw.type === '__busy') {
        this._manualClose = true;
        this.handlers.onError?.('Esa sala ya tiene 2 jugadores conectados.');
        this.destroy();
        this.handlers.onStatus?.('local', null);
        return;
      }
      if (raw.type === '__bye') {
        try { conn.close(); } catch {}
        return;
      }
      if (raw.type === '__ping') {
        this._rawSend({ type: '__pong', ts: raw.ts });
        return;
      }
      if (raw.type === '__pong') {
        this._lastPongAt = Date.now();
        return;
      }
      this._lastPongAt = Date.now();
      if (typeof raw._seq === 'number') {
        if (raw._seq <= conn._rxSeq) return; // deduplicate per-connection
        conn._rxSeq = raw._seq;
      }
      if (raw.type === 'hello' && raw.clientId && this.mode === 'host') {
        this._guestClientId = raw.clientId;
      }
      this.handlers.onMessage?.(raw);
    });

    conn.on('close', () => {
      if (this.conn !== conn) return; // ignored if already replaced by fresh reconnect
      this.connected = false;
      this._clearTimers();
      this.handlers.onPeerLeave?.();
      if (!this._manualClose && this.mode === 'guest') {
        this._scheduleReconnect(this.roomCode);
      } else {
        this.handlers.onStatus?.(this.mode === 'host' ? 'waiting' : 'offline', this.roomCode);
      }
    });
  }

  send(payload) {
    if (!payload || typeof payload !== 'object') return false;
    if (!this.conn || !this.conn.open) {
      if (this.mode !== 'local' && !this._manualClose && this._outbox.length < 16) {
        this._outbox.push(payload);
      }
      return false;
    }
    this.conn._txSeq = (this.conn._txSeq || 0) + 1;
    return this._rawSend({ ...payload, _seq: this.conn._txSeq });
  }
}
