import { NetManager } from './net.js?v=16';
import { sfx, toggleSound } from './sound.js?v=16';
import { pickBotAction } from './bot.js?v=16';
import * as citaSorpresa from './games/citaSorpresa.js?v=16';
import * as ito from './games/ito.js?v=16';
import * as nuestroPiso from './games/nuestroPiso.js?v=16';
import * as ladronesManta from './games/ladronesManta.js?v=16';
import * as pulpos from './games/pulpos.js?v=16';
import * as guerraRebajas from './games/guerraRebajas.js?v=16';

const GAMES = {
  citaSorpresa: {
    id: 'citaSorpresa',
    mod: citaSorpresa,
    icon: 'assets/icon-cita-sorpresa.jpg',
    name: 'Cita Sorpresa',
    short: 'Cita Sorpresa',
    meta: 'Cooperativo · 7 rondas en silencio',
    color: '#cb5f2f',
    darkText: false,
  },
  ito: {
    id: 'ito',
    mod: ito,
    icon: 'assets/icon-mentes.jpg',
    name: 'Mentes en Sintonía',
    short: 'Mentes',
    meta: 'Cooperativo · Intuición',
    color: '#2748a8',
    darkText: false,
  },
  nuestroPiso: {
    id: 'nuestroPiso',
    mod: nuestroPiso,
    icon: 'assets/icon-piso.jpg',
    name: 'Nuestro Piso',
    short: 'Nuestro Piso',
    meta: 'Duelo · Amueblar la casa',
    color: '#60b5e5',
    darkText: false,
  },
  ladronesManta: {
    id: 'ladronesManta',
    mod: ladronesManta,
    icon: 'assets/icon-manta.jpg',
    name: 'Ladrones de Manta',
    short: 'Ladrones de Manta',
    meta: 'Duelo · Estrategia rápida',
    color: '#f4d150',
    darkText: true,
  },
  pulpos: {
    id: 'pulpos',
    mod: pulpos,
    icon: 'assets/icon-pulpos.jpg',
    name: 'Pulpos',
    short: 'Pulpos',
    meta: 'Estrategia · Piezas ocultas',
    color: '#3ea68e',
    darkText: false,
  },
  guerraRebajas: {
    id: 'guerraRebajas',
    mod: guerraRebajas,
    icon: 'assets/icon-manta.jpg',
    name: 'Guerra de Rebajas',
    short: 'Guerra de Rebajas',
    meta: 'Duelo · Conectar y rodear',
    color: '#d94f6d',
    darkText: false,
  },
};

const appEl = document.getElementById('app');
const btnHome = document.getElementById('btn-home');
const btnLeaveTop = document.getElementById('btn-leave-top');
const btnOpenRoom = document.getElementById('btn-open-room');
const btnSoundSide = document.getElementById('btn-sound-side');
const soundLabel = document.getElementById('sound-label');
const quickCodeInput = document.getElementById('quick-code-input');
const pillModeText = document.getElementById('pill-mode-text');
const pillRoom = document.getElementById('pill-room');
const pillRoomText = document.getElementById('pill-room-text');
const chatDock = document.getElementById('chat-dock');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatMessages = document.getElementById('chat-messages');
const toastContainer = document.getElementById('toast-container');
const reactionLayer = document.getElementById('reaction-layer');

const HOW_TO = {
  citaSorpresa: {
    image: 'assets/guide-cita.jpg',
    goal: 'Os coordináis en silencio para llegar a tiempo a la cena sin estresaros.',
    steps: [
      { n: '1', title: 'Acordad el plan antes de tirar', body: 'Antes de lanzar los dados podéis hablar libremente. En cuanto tiréis, silencio.' },
      { n: '2', title: 'Un dado cada uno por turno', body: 'Cada jugador tiene 4 dados secretos. Solo tú ves los tuyos y eliges dónde poner cada uno.' },
      { n: '3', title: 'Mantened el equilibrio y despejad problemas', body: 'Poned dados en Balance y Ritmo en cada ronda. Usad Café si necesitáis subir o bajar 1 punto a un dado.' },
      { n: '4', title: 'Llegad tranquilos a la ronda 7', body: 'Ganaréis si llegáis a la mesa sin imprevistos, en equilibrio y con calma.' },
    ],
  },
  ito: {
    image: 'assets/guide-mentes.jpg',
    goal: 'Entre los dos ordenáis cartas secretas del 1 al 100 usando solo pistas.',
    steps: [
      { n: '1', title: 'Mira tus números secretos', body: 'A cada uno le tocan cartas del 1 al 100. Tu pareja nunca ve tus números.' },
      { n: '2', title: 'Escribe una cosa para cada carta', body: 'Según el tema de la ronda, inventa una frase que encaje con tu número y guárdala.' },
      { n: '3', title: 'Ordenad las pistas de menor a mayor', body: 'Cuando estén todas listas, muévelas con las flechas de izquierda (más baja) a derecha (más alta).' },
      { n: '4', title: 'Descubrid los números', body: 'Id girando las cartas una a una. Si van subiendo, ganáis la ronda.' },
    ],
  },
  nuestroPiso: {
    image: 'assets/guide-piso.jpg',
    goal: 'Llenad vuestro piso con muebles sin dejar muchos huecos vacíos.',
    steps: [
      { n: '1', title: 'Juega quien vaya más atrás', body: 'El calendario va del día 0 al 28. Quien esté más atrás en el calendario es quien juega.' },
      { n: '2', title: 'Compra un mueble o descansa', body: 'Elige una pieza de la tienda para colocarla en tu plano, o descansa para avanzar y cobrar dinero.' },
      { n: '3', title: 'Cobra en los días amarillos', body: 'Cuando cruces un día de paga, ganas la suma de ingresos de todos tus muebles.' },
      { n: '4', title: 'Aprovecha cada casilla', body: 'Al final gana quien tenga más puntos después de restar 2 puntos por cada hueco vacío.' },
    ],
  },
  ladronesManta: {
    image: 'assets/guide-manta.jpg',
    goal: 'Recoge fichas de la cama para conseguir jugadas y ganar la partida.',
    steps: [
      { n: '1', title: 'Coge fichas en línea', body: 'En tu turno puedes coger 1, 2 o 3 fichas seguidas (en horizontal, vertical o diagonal).' },
      { n: '2', title: 'Compra jugadas nocturnas', body: 'También puedes gastar tus fichas en cartas. Cada carta te abarata las siguientes del mismo color.' },
      { n: '3', title: 'Usa el Edredón como comodín', body: 'La ficha amarilla vale por cualquier color, pero solo puedes coger una por turno.' },
      { n: '4', title: 'Tres formas de ganar', body: 'Gana el primero en llegar a 16 puntos, 8 coronas o 9 puntos de un mismo color.' },
    ],
  },
  pulpos: {
    image: 'assets/icon-pulpos.jpg',
    goal: 'Encuentra y captura la Perla secreta de tu pareja antes de que capture la tuya.',
    steps: [
      { n: '1', title: 'Piezas ocultas', body: 'Cada uno tiene 12 piezas iguales (tu color frente al suyo). No ves el rango de las piezas del rival.' },
      { n: '2', title: 'Mueve un pulpo por turno', body: 'Avanza 1 casilla en cruz (o varias con el Explorador 2). Al chocar, gana el número más alto.' },
      { n: '3', title: 'Bombas y Espía', body: 'Las Bombas frenan a todos menos al Desactivador (3). El Espía (1) vence al Jefe (10) si ataca primero.' },
      { n: '4', title: 'Captura la Perla', body: 'Ganas al capturar la Perla secreta del rival o si lo dejas sin pulpos que puedan moverse.' },
    ],
  },
  guerraRebajas: {
    image: 'assets/guide-manta.jpg',
    goal: 'Abre camino desde tu entrada para rodear tiendas y llegar a la entrada rival.',
    steps: [
      { n: '1', title: 'Roba o coloca', body: 'En tu turno eliges entre robar 2 fichas de tu reserva o colocar 1 ficha en el mapa.' },
      { n: '2', title: 'Siempre conectado', body: 'Solo puedes poner ficha en una casilla conectada a tu entrada por un camino continuo de tus fichas.' },
      { n: '3', title: 'Supera al rival', body: 'Puedes poner una ficha encima de una del otro solo si tu número es más alto.' },
      { n: '4', title: 'Dos formas de ganar', body: 'Ganas al llegar a la entrada rival o al conseguir 4 medallas rodeando tiendas.' },
    ],
  },
};

function safeGet(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}
function safeSet(key, val) {
  try { localStorage.setItem(key, val); } catch {}
}

const state = {
  tab: 'home', // 'home' | 'room'
  gameTab: 'play', // 'play' | 'howto'
  playMode: 'bot', // 'bot' | 'local' | 'online'
  myName: safeGet('mpd_name', 'Pau'),
  names: ['Pau', 'Bot'],
  roomStatus: 'local', // local | waiting | online | offline
  roomCode: null,
  currentGameId: null,
  gameState: null,
  prefillCode: new URLSearchParams(window.location.search).get('sala') || '',
};
let botTimer = null;

if (state.prefillCode) {
  state.tab = 'room';
}

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function spawnEmoji(emoji) {
  const el = document.createElement('div');
  el.className = 'floating-emoji';
  el.textContent = emoji;
  el.style.left = `${25 + Math.random() * 55}vw`;
  reactionLayer.appendChild(el);
  setTimeout(() => el.remove(), 2050);
}

function showChatBubble(sender, text) {
  const el = document.createElement('div');
  el.className = 'chat-bubble';
  el.innerHTML = `<strong style="color:#f4d150;">${escapeHtml(sender)}:</strong> ${escapeHtml(text)}`;
  chatMessages.appendChild(el);
  setTimeout(() => el.remove(), 5200);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

const net = new NetManager({
  onStatus(status, code) {
    state.roomStatus = status;
    state.roomCode = code;
    renderCurrent();
  },
  onPeerJoin() {
    clearTimeout(botTimer);
    sfx.gem();
    showToast('Tu pareja se ha unido a la sala.');
    state.tab = 'home';
    state.playMode = 'online';
    if (net.mode === 'host' && state.currentGameId && state.gameState) {
      net.send({ type: 'sync', gameId: state.currentGameId, gameState: state.gameState, names: state.names });
    }
    renderCurrent();
  },
  onPeerLeave() {
    showToast('Tu pareja se ha desconectado.');
    renderCurrent();
  },
  onError(msg) {
    showToast(msg);
  },
  onMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'hello') {
      const otherIdx = net.mode === 'host' ? 1 : 0;
      state.names[otherIdx] = msg.name || (otherIdx === 0 ? 'Pareja 1' : 'Pareja 2');
      state.names[net.myPlayerIndex] = state.myName;
      if (net.mode === 'host') net.send({ type: 'names', names: state.names });
      renderCurrent();
    } else if (msg.type === 'names') {
      state.names = msg.names;
      renderCurrent();
    } else if (msg.type === 'startGame') {
      state.currentGameId = msg.gameId;
      state.gameState = msg.gameState;
      sfx.dice();
      renderCurrent();
    } else if (msg.type === 'leaveGame') {
      state.currentGameId = null;
      state.gameState = null;
      renderCurrent();
    } else if (msg.type === 'action' && net.mode === 'host') {
      handleAction(msg.action, 1);
    } else if (msg.type === 'sync') {
      state.currentGameId = msg.gameId;
      state.gameState = msg.gameState;
      if (msg.names) state.names = msg.names;
      if (msg.sound && sfx[msg.sound]) sfx[msg.sound]();
      if (msg.toast) showToast(msg.toast);
      renderCurrent();
    } else if (msg.type === 'emoji') {
      spawnEmoji(msg.emoji);
    } else if (msg.type === 'chat') {
      sfx.msg();
      showChatBubble(msg.sender, msg.text);
    }
  },
});

function copyInviteLink() {
  if (!state.roomCode) return;
  const url = `${window.location.origin}${window.location.pathname}?sala=${state.roomCode}`;
  navigator.clipboard?.writeText(url).then(() => {
    sfx.click();
    showToast('Enlace de sala copiado');
  }).catch(() => {
    prompt('Copia este enlace:', url);
  });
}

function scheduleBotIfNeeded() {
  clearTimeout(botTimer);
  if (net.isOnline() || state.playMode !== 'bot') return;
  if (!state.currentGameId || !state.gameState) return;
  const action = pickBotAction(state.currentGameId, state.gameState);
  if (!action) return;
  // Don't auto-roll discuss phase in Cita Sorpresa so user reads the discussion banner
  if (state.currentGameId === 'citaSorpresa' && action.type === 'rollDice') return;
  const botDelay = state.currentGameId === 'ito' ? 350 : state.currentGameId === 'pulpos' ? 1900 : 620;
  botTimer = setTimeout(() => {
    if (!state.currentGameId || !state.gameState || state.playMode !== 'bot') return;
    handleAction(action, 1);
  }, botDelay);
}

function startGame(gameId) {
  const g = GAMES[gameId];
  if (!g) return;
  if (net.mode === 'guest' && net.isOnline()) {
    showToast('El anfitrión elige el juego');
    return;
  }
  clearTimeout(botTimer);
  const initial = g.mod.createInitialState();
  state.currentGameId = gameId;
  state.gameState = initial;
  state.gameTab = 'play';
  if (!net.isOnline()) {
    state.names = [state.myName || 'Pau', state.playMode === 'bot' ? 'Máquina' : 'Pareja'];
  }
  sfx.dice();
  if (net.isOnline()) net.send({ type: 'startGame', gameId, gameState: initial });
  renderCurrent();
  scheduleBotIfNeeded();
}

function handleAction(action, explicitActor = null) {
  const g = GAMES[state.currentGameId];
  if (!g || !state.gameState) return;
  if (net.mode === 'guest' && net.isOnline()) {
    net.send({ type: 'action', action });
    return;
  }
  let actor = explicitActor;
  if (actor === null) {
    if (net.isOnline()) actor = net.myPlayerIndex;
    else if (state.currentGameId === 'citaSorpresa') actor = state.gameState.turn;
    else if (state.currentGameId === 'ladronesManta') actor = state.gameState.turn;
    else if (state.currentGameId === 'pulpos') actor = state.gameState.turn;
    else if (state.currentGameId === 'guerraRebajas') actor = state.gameState.turn;
    else if (state.currentGameId === 'nuestroPiso') actor = state.gameState.pos[0] <= state.gameState.pos[1] ? 0 : 1;
    else if (state.currentGameId === 'ito') actor = state.gameState.localActivePlayer;
    else actor = 0;
  }
  try {
    const res = g.mod.applyAction(state.gameState, action, actor);
    if (!res || !res.state) return;
    state.gameState = res.state;
    if (res.sound && sfx[res.sound]) sfx[res.sound]();
    if (res.toast) showToast(res.toast);
    if (net.isOnline() && net.mode === 'host') {
      net.send({ type: 'sync', gameId: state.currentGameId, gameState: state.gameState, names: state.names, sound: res.sound, toast: res.toast });
    }
    renderCurrent();
    scheduleBotIfNeeded();
  } catch (err) {
    console.error('Error aplicando jugada:', err);
    showToast('No se pudo realizar esa jugada.');
  }
}

function updateChrome() {
  pillModeText.textContent = state.roomStatus === 'online'
    ? 'Online'
    : state.roomStatus === 'waiting'
      ? 'Esperando'
      : state.playMode === 'bot'
        ? 'vs Máquina'
        : 'Local';
  pillRoom.classList.toggle('hidden', !state.roomCode);
  if (state.roomCode) pillRoomText.textContent = state.roomCode;

  document.querySelectorAll('.side-link[data-nav]').forEach(btn => {
    btn.classList.toggle('active', !state.currentGameId && btn.dataset.nav === state.tab);
  });
  document.querySelectorAll('.side-link[data-start-nav]').forEach(btn => {
    btn.classList.toggle('active', state.currentGameId === btn.dataset.startNav);
  });
  chatDock.classList.toggle('hidden', state.roomStatus !== 'online');
}

function renderHome() {
  const canPick = !(net.mode === 'guest' && net.isOnline());
  appEl.innerHTML = `
    <div class="greeting">
      <span>Hola,</span>
      <h1>${escapeHtml(state.myName)}</h1>
      <div class="home-mode-switch">
        <button type="button" class="hms-btn ${state.roomStatus !== 'online' && state.playMode === 'bot' ? 'active' : ''}" id="hms-bot">Contra la máquina</button>
        <button type="button" class="hms-btn ${state.roomStatus !== 'online' && state.playMode === 'local' ? 'active' : ''}" id="hms-local">En pareja (local)</button>
        <button type="button" class="hms-btn ${state.roomStatus === 'online' ? 'active' : ''}" id="hms-online">En pareja (online)</button>
      </div>
    </div>

    <div class="hero-cards">
      ${Object.values(GAMES).map(g => `
        <button type="button" class="hero-card ${g.darkText ? 'dark-text' : ''}" style="--c:${g.color};" data-start-game="${g.id}" ${canPick ? '' : 'disabled'}>
          <img class="hc-img" src="${g.icon}" alt="${g.name}" />
          <strong>${g.short}</strong>
        </button>
      `).join('')}
    </div>

    <div class="lower-grid">
      <section>
        <h2 class="col-title">Empieza por aquí</h2>
        <div class="featured-card">
          <div class="featured-thumb">
            <img src="assets/icon-cita-sorpresa.jpg" alt="Cita Sorpresa" />
          </div>
          <div class="featured-body">
            <h3>Cita Sorpresa</h3>
            <p>Cooperativo en silencio · 7 rondas para la noche perfecta.</p>
            <button type="button" class="terra-btn" data-start-game="citaSorpresa" ${canPick ? '' : 'disabled'}>Jugar</button>
          </div>
        </div>
      </section>

      <section>
        <h2 class="col-title">Para ti, hoy</h2>
        <div class="row-list">
          <button type="button" class="row-item" id="row-create">
            <div class="row-item-left">
              <div class="row-ico"><svg class="ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93"/><path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 19.07"/></svg></div>
              <div>
                <strong>${state.roomCode ? `Sala ${state.roomCode}` : 'Crear sala online'}</strong>
                <small>${state.roomStatus === 'online' ? 'Ya estáis conectados' : 'Comparte un enlace con tu pareja'}</small>
              </div>
            </div>
            <span class="row-chevron">›</span>
          </button>

          <button type="button" class="row-item" id="row-join">
            <div class="row-item-left">
              <div class="row-ico"><svg class="ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/></svg></div>
              <div>
                <strong>Unirme con código</strong>
                <small>Introduce el código de tu pareja</small>
              </div>
            </div>
            <span class="row-chevron">›</span>
          </button>

          <button type="button" class="row-item" id="row-bot">
            <div class="row-item-left">
              <div class="row-ico"><svg class="ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="16" height="12" rx="3"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="M12 6V3"/></svg></div>
              <div>
                <strong>Contra la máquina</strong>
                <small>${state.playMode === 'bot' ? 'Activo ahora' : 'Juega solo cuando quieras'}</small>
              </div>
            </div>
            <span class="row-chevron">›</span>
          </button>

          <button type="button" class="row-item" id="row-local">
            <div class="row-item-left">
              <div class="row-ico"><svg class="ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><circle cx="16" cy="9" r="2.5"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/></svg></div>
              <div>
                <strong>Modo local</strong>
                <small>${state.playMode === 'local' ? 'Activo ahora' : 'Jugad en el mismo dispositivo'}</small>
              </div>
            </div>
            <span class="row-chevron">›</span>
          </button>
        </div>
      </section>
    </div>
  `;

  appEl.querySelector('#hms-bot')?.addEventListener('click', () => {
    net.destroy();
    state.roomStatus = 'local';
    state.roomCode = null;
    state.playMode = 'bot';
    showToast('Modo contra la máquina activado');
    renderCurrent();
  });
  appEl.querySelector('#hms-local')?.addEventListener('click', () => {
    net.destroy();
    state.roomStatus = 'local';
    state.roomCode = null;
    state.playMode = 'local';
    showToast('Modo en pareja (local) activado');
    renderCurrent();
  });
  appEl.querySelector('#hms-online')?.addEventListener('click', () => {
    state.tab = 'room';
    renderCurrent();
  });
  appEl.querySelectorAll('[data-start-game]').forEach(btn => {
    btn.addEventListener('click', () => startGame(btn.dataset.startGame));
  });
  appEl.querySelector('#row-create')?.addEventListener('click', async () => {
    if (state.roomCode) {
      copyInviteLink();
      return;
    }
    try {
      state.names = [state.myName, 'Pareja'];
      await net.createRoom(state.myName);
      sfx.gem();
      showToast('Sala creada · pulsa de nuevo para copiar enlace');
      renderCurrent();
    } catch (err) {
      showToast(err.message || 'No se pudo crear la sala');
    }
  });
  appEl.querySelector('#row-join')?.addEventListener('click', () => {
    state.tab = 'room';
    renderCurrent();
  });
  appEl.querySelector('#row-bot')?.addEventListener('click', () => {
    net.destroy();
    state.roomStatus = 'local';
    state.roomCode = null;
    state.playMode = 'bot';
    showToast('Modo contra la máquina activado');
    renderCurrent();
  });
  appEl.querySelector('#row-local')?.addEventListener('click', () => {
    net.destroy();
    state.roomStatus = 'local';
    state.roomCode = null;
    state.playMode = 'local';
    showToast('Modo local activado');
    renderCurrent();
  });
}

function renderRoom() {
  appEl.innerHTML = `
    <div class="greeting">
      <span>Jugar a distancia</span>
      <h1>Sala online</h1>
    </div>

    <div class="room-card">
      <div class="room-code-big">
        <small>${state.roomStatus === 'online' ? 'Conectados' : state.roomStatus === 'waiting' ? 'Comparte este código' : 'Sin sala activa'}</small>
        <strong>${state.roomCode || '· · · · ·'}</strong>
      </div>

      ${state.roomCode ? `
        <button type="button" class="primary-btn" id="btn-copy">Copiar enlace de invitación</button>
      ` : ''}

      <input id="input-name" class="input" type="text" maxlength="20" value="${escapeHtml(state.myName)}" placeholder="Tu nombre" />
      <button type="button" class="primary-btn" id="btn-create-room">${state.roomCode ? 'Crear nueva sala' : 'Crear sala online'}</button>

      <input id="input-code" class="input" type="text" maxlength="6" placeholder="Código (ej: ABCDE)" value="${escapeHtml(state.prefillCode)}" style="text-transform:uppercase;letter-spacing:0.1em;" />
      <button type="button" class="teal-btn" id="btn-join-room">Unirme a la sala</button>

      ${state.roomStatus !== 'local' ? `
        <button type="button" class="secondary-btn" id="btn-back-local">Volver a modo local</button>
      ` : ''}
    </div>
  `;

  appEl.querySelector('#input-name')?.addEventListener('input', (e) => {
    state.myName = e.target.value.trim() || 'Tú';
    safeSet('mpd_name', state.myName);
  });
  appEl.querySelector('#btn-copy')?.addEventListener('click', copyInviteLink);
  appEl.querySelector('#btn-create-room')?.addEventListener('click', async () => {
    try {
      state.names = [state.myName, 'Pareja'];
      await net.createRoom(state.myName);
      sfx.gem();
      showToast('Sala creada');
      renderCurrent();
    } catch (err) {
      showToast(err.message || 'No se pudo crear la sala');
    }
  });
  appEl.querySelector('#btn-join-room')?.addEventListener('click', async () => {
    const code = appEl.querySelector('#input-code')?.value;
    try {
      await net.joinRoom(code, state.myName);
      sfx.gem();
      showToast('¡Conectados!');
      state.tab = 'home';
      renderCurrent();
    } catch (err) {
      showToast(err.message || 'No se pudo entrar');
    }
  });
  appEl.querySelector('#btn-back-local')?.addEventListener('click', () => {
    net.destroy();
    state.roomStatus = 'local';
    state.roomCode = null;
    state.tab = 'home';
    renderCurrent();
  });
}

function renderCurrent() {
  updateChrome();
  if (state.currentGameId && state.gameState) {
    const g = GAMES[state.currentGameId];
    const inOnline = net.isOnline();
    appEl.innerHTML = `
      <div class="in-game-hero ${g.darkText ? 'dark-text' : ''}" style="--c:${g.color};">
        <div class="in-game-hero-left">
          <img src="${g.icon}" alt="${g.name}" />
          <div>
            <small>${inOnline ? `Online · ${state.roomCode}` : state.playMode === 'bot' ? 'Contra la máquina' : 'En pareja (local)'}</small>
            <h2>${g.name}</h2>
          </div>
        </div>
        <div class="in-game-hero-actions">
          ${!inOnline ? `
            <button type="button" class="in-game-back-btn" id="btn-toggle-bot">
              ${state.playMode === 'bot' ? 'Cambiar a en pareja' : 'Cambiar a vs máquina'}
            </button>
          ` : ''}
          <button type="button" class="in-game-back-btn" id="btn-in-game-back">‹ Inicio</button>
        </div>
      </div>

      <div class="game-view-tabs">
        <button type="button" class="gvt-btn ${state.gameTab === 'play' ? 'active' : ''}" id="tab-play">Jugar</button>
        <button type="button" class="gvt-btn ${state.gameTab === 'howto' ? 'active' : ''}" id="tab-howto">Cómo jugar</button>
      </div>

      <div id="game-mount"></div>
    `;
    appEl.querySelector('#btn-in-game-back')?.addEventListener('click', goHome);
    appEl.querySelector('#tab-play')?.addEventListener('click', () => { state.gameTab = 'play'; renderCurrent(); });
    appEl.querySelector('#tab-howto')?.addEventListener('click', () => { state.gameTab = 'howto'; renderCurrent(); });
    appEl.querySelector('#btn-toggle-bot')?.addEventListener('click', () => {
      state.playMode = state.playMode === 'bot' ? 'local' : 'bot';
      state.names = [state.myName || 'Pau', state.playMode === 'bot' ? 'Máquina' : 'Pareja'];
      showToast(state.playMode === 'bot' ? 'Ahora juegas contra la máquina' : 'Ahora juegas en pareja (local)');
      renderCurrent();
      scheduleBotIfNeeded();
    });
    const mount = appEl.querySelector('#game-mount');
    if (state.gameTab === 'howto') {
      const h = HOW_TO[state.currentGameId];
      const gtext = g.darkText ? '#1b1f2a' : '#ffffff';
      mount.innerHTML = `
        <div class="howto-wrap" style="--gcolor:${g.color};--gtext:${gtext};">
          <div class="howto-hero">
            <img src="${h.image}" alt="Cómo jugar a ${g.name}" />
            <div>
              <small>Guía rápida</small>
              <h3>${g.name}</h3>
              <p>${h.goal}</p>
            </div>
          </div>

          <div class="howto-steps">
            ${h.steps.map(st => `
              <div class="howto-step-card">
                <span class="howto-num">${st.n}</span>
                <div class="howto-step-body">
                  <h4>${st.title}</h4>
                  <p>${st.body}</p>
                </div>
              </div>
            `).join('')}
          </div>

          <div class="howto-cta">
            <button type="button" class="howto-play-btn" id="btn-go-play">Empezar a jugar</button>
          </div>
        </div>
      `;
      mount.querySelector('#btn-go-play')?.addEventListener('click', () => { state.gameTab = 'play'; renderCurrent(); });
      return;
    }
    g.mod.renderGame(mount, state.gameState, {
      isOnline: net.isOnline() || state.playMode === 'bot',
      myIndex: net.isOnline() ? net.myPlayerIndex : 0,
      names: state.names,
      dispatch: handleAction,
      restart: () => startGame(state.currentGameId),
      toast: showToast,
    });
    return;
  }
  if (state.tab === 'room') renderRoom();
  else renderHome();
}

function goHome() {
  clearTimeout(botTimer);
  if (state.currentGameId && net.isOnline() && net.mode === 'host') {
    net.send({ type: 'leaveGame' });
  }
  state.currentGameId = null;
  state.gameState = null;
  state.tab = 'home';
  renderCurrent();
}

btnHome.addEventListener('click', goHome);
btnLeaveTop.addEventListener('click', goHome);
btnOpenRoom.addEventListener('click', () => {
  state.currentGameId = null;
  state.gameState = null;
  state.tab = 'room';
  renderCurrent();
});

document.querySelectorAll('.side-link[data-nav]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (state.currentGameId && net.isOnline() && net.mode === 'host') {
      net.send({ type: 'leaveGame' });
    }
    state.currentGameId = null;
    state.gameState = null;
    state.tab = btn.dataset.nav;
    renderCurrent();
  });
});

document.querySelectorAll('.side-link[data-start-nav]').forEach(btn => {
  btn.addEventListener('click', () => startGame(btn.dataset.startNav));
});

btnSoundSide?.addEventListener('click', () => {
  const on = toggleSound();
  if (soundLabel) soundLabel.textContent = on ? 'Sonido' : 'Silencio';
  showToast(on ? 'Sonido activado' : 'Silenciado');
});

quickCodeInput.addEventListener('keydown', async (e) => {
  if (e.key !== 'Enter') return;
  const code = quickCodeInput.value.trim().toUpperCase();
  if (!code) return;
  quickCodeInput.value = '';
  try {
    await net.joinRoom(code, state.myName);
    sfx.gem();
    showToast('¡Conectados!');
    state.tab = 'home';
    renderCurrent();
  } catch (err) {
    showToast(err.message || 'No se pudo entrar');
  }
});

chatDock.querySelectorAll('.react-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const emoji = btn.dataset.emoji;
    spawnEmoji(emoji);
    if (net.isOnline()) net.send({ type: 'emoji', emoji });
  });
});

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  chatInput.value = '';
  sfx.msg();
  showChatBubble(state.myName, text);
  if (net.isOnline()) net.send({ type: 'chat', sender: state.myName, text });
});

renderCurrent();
