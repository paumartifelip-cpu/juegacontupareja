// Hardened Peer-to-Peer WebRTC multiplayer layer (PeerJS)
// Features:
// - Multi-STUN ICE servers (Google + Cloudflare) for global connectivity
// - Heartbeat ping/pong every 5s to detect silent network drops
// - Sequence numbers & deduplication to reject duplicate packets
// - Automatic guest reconnection with exponential backoff
// - Graceful cleanup on tab close

const ROOM_PREFIX = 'juegacontupareja-v2-';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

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
    this._seq = 0;
    this._lastSeenSeq = -1;
    this._hbTimer = null;
    this._lastPongAt = 0;
    this._retryTimer = null;
    this._retryCount = 0;
    this._manualClose = false;

    this._onUnload = () => this.destroy();
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', this._onUnload);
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
    this._lastSeenSeq = -1;
    this._retryCount = 0;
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
        done(reject, new Error('Tiempo de espera agotado creando la sala.'));
      }, 14000);

      peer.on('open', () => {
        this.handlers.onStatus?.('waiting', code);
        done(resolve, code);
      });

      peer.on('connection', (conn) => {
        if (this.conn && this.conn.open) {
          conn.close();
          return;
        }
        this.conn = conn;
        this._wireConn(conn, this.myName);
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

      const timer = setTimeout(() => {
        if (rejectOnFail) done(reject, new Error(`No se encontró la sala ${code}. Comprueba que esté abierta.`));
        else this._scheduleReconnect(code);
      }, 15000);

      peer.on('open', () => {
        const conn = peer.connect(ROOM_PREFIX + code, { reliable: true, serialization: 'json' });
        this.conn = conn;

        conn.on('open', () => {
          this._retryCount = 0;
          this._wireConn(conn, this.myName, true);
          done(resolve, code);
        });

        conn.on('error', () => {
          if (rejectOnFail) done(reject, new Error(`No se pudo conectar a la sala ${code}.`));
          else this._scheduleReconnect(code);
        });
      });

      peer.on('error', () => {
        if (rejectOnFail) done(reject, new Error(`No se pudo conectar a la sala ${code}.`));
        else this._scheduleReconnect(code);
      });
    });
  }

  _scheduleReconnect(code) {
    if (this._manualClose || this.mode !== 'guest') return;
    if (this._retryCount >= 3) {
      this.handlers.onError?.('Se perdió la conexión con la sala tras varios intentos.');
      this.handlers.onStatus?.('offline', code);
      return;
    }
    this._retryCount += 1;
    const delay = 1500 * this._retryCount;
    this.handlers.onStatus?.('waiting', code);
    this._retryTimer = setTimeout(() => {
      if (this._manualClose) return;
      try { this.peer?.destroy(); } catch {}
      this._connectGuest(code, false).catch(() => {});
    }, delay);
  }

  _startHeartbeat() {
    this._clearTimers();
    this._lastPongAt = Date.now();
    this._hbTimer = setInterval(() => {
      if (!this.conn || !this.conn.open) return;
      if (Date.now() - this._lastPongAt > 20000) {
        try { this.conn.close(); } catch {}
        return;
      }
      this._rawSend({ type: '__ping', ts: Date.now() });
    }, 5000);
  }

  _rawSend(obj) {
    try {
      if (this.conn && this.conn.open) this.conn.send(obj);
    } catch {}
  }

  _wireConn(conn, myName, alreadyOpen = false) {
    const onOpen = () => {
      this.connected = true;
      this._lastSeenSeq = -1;
      this._startHeartbeat();
      this.handlers.onStatus?.('online', this.roomCode);
      this.send({ type: 'hello', name: myName });
      this.handlers.onPeerJoin?.();
    };

    if (alreadyOpen) onOpen();
    else conn.on('open', onOpen);

    conn.on('data', (raw) => {
      if (!raw || typeof raw !== 'object') return;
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
        if (raw._seq <= this._lastSeenSeq) return; // deduplicate stale/duplicate packets
        this._lastSeenSeq = raw._seq;
      }
      this.handlers.onMessage?.(raw);
    });

    conn.on('close', () => {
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
    if (!this.conn || !this.conn.open) return false;
    this._seq += 1;
    this._rawSend({ ...payload, _seq: this._seq });
    return true;
  }
}
