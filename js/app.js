import { NetManager, sanitizeRoomCode } from './net.js';
import { sfx, toggleSound, isSoundEnabled } from './sound.js';
import { pickBotAction } from './bot.js';
import { escapeHtml, cleanText, redactStateForPlayer, sanitizeRemoteState } from './utils.js';
import { GAMES, HOW_TO } from './catalog.js';

const appEl = document.getElementById('app');
const btnHome = document.getElementById('btn-home');
const btnOpenRoom = document.getElementById('btn-open-room');
const btnToggleDrawer = document.getElementById('btn-toggle-drawer');
const btnCloseDrawer = document.getElementById('btn-close-drawer');
const navDrawer = document.getElementById('nav-drawer');
const drawerBackdrop = document.getElementById('drawer-backdrop');
const btnSoundTop = document.getElementById('btn-sound-top');
const soundSvgOn = document.getElementById('sound-svg-on');
const soundSvgOff = document.getElementById('sound-svg-off');
const pillMode = document.getElementById('pill-mode');
const pillModeText = document.getElementById('pill-mode-text');
const pillRoom = document.getElementById('pill-room');
const pillRoomText = document.getElementById('pill-room-text');
const storeTopTitle = document.getElementById('store-top-title');
const storeTopSub = document.getElementById('store-top-sub');
const searchModal = document.getElementById('search-modal');
const quickCodeInput = document.getElementById('quick-code-input');
const btnTabSearch = document.getElementById('btn-tab-search');
const btnCloseSearch = document.getElementById('btn-close-search');
const btnSubmitSearch = document.getElementById('btn-submit-search');
const chatDock = document.getElementById('chat-dock');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatMessages = document.getElementById('chat-messages');
const toastContainer = document.getElementById('toast-container');
const reactionLayer = document.getElementById('reaction-layer');


function safeGet(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}
function safeSet(key, val) {
  try { localStorage.setItem(key, val); } catch {}
}

const DEFAULT_NAME = 'Jugador';

const state = {
  tab: 'home', // 'home' | 'games' | 'room'
  gameTab: 'play', // 'play' | 'howto'
  playMode: 'bot', // 'bot' | 'local' | 'online'
  myName: cleanText(safeGet('mpd_name', ''), 20, DEFAULT_NAME),
  names: [DEFAULT_NAME, 'Máquina'],
  roomStatus: 'local',
  roomCode: null,
  currentGameId: null,
  gameState: null,
  showRules: false, // panel de reglas: cada pantalla el suyo
  movesMade: 0,
  joining: false, // entrando en una sala
  roomError: null, // { title, text, button, retry }: por qué no estoy en la sala
  paused: null, // partida que el invitado ha dejado abierta al ir a la portada
  handoverTo: null, // jugador que debe coger el dispositivo en modo local
  prefillCode: new URLSearchParams(window.location.search).get('sala') || '',
};
state.names[0] = state.myName;
let botTimer = null;
let restartArmedAt = 0;

// Juegos con mano secreta: en modo local se tapa la pantalla al cambiar de turno.
const HANDOVER_GAMES = new Set(['oroAndes', 'guerraRebajas', 'fiebreOro', 'ballena']);

// La sesión online sigue viva aunque la conexión se corte un momento.
const inSession = () => net.mode !== 'local' && state.playMode === 'online';
const isGuest = () => net.mode === 'guest' && inSession();
const isGameOver = (s) => s.status === 'finished' || ['won', 'lost', 'finished'].includes(s.phase);

function clearGame() {
  clearTimeout(botTimer);
  state.currentGameId = null;
  state.gameState = null;
  state.handoverTo = null;
  state.paused = null;
}

// La partida vive en el navegador del anfitrión: se guarda ahí para que sobreviva a una recarga o a cerrar la pestaña.
const GAME_KEY = 'jcp_game';

function saveHostGame() {
  if (net.mode !== 'host' || !inSession() || state.joining) return; // al entrar aún no se ha recuperado
  try {
    if (state.currentGameId && state.gameState) {
      localStorage.setItem(GAME_KEY, JSON.stringify({ code: net.roomCode, gameId: state.currentGameId, gameState: state.gameState, names: state.names }));
    } else {
      localStorage.removeItem(GAME_KEY);
    }
  } catch {}
}

function restoreHostGame(code) {
  try {
    const saved = JSON.parse(localStorage.getItem(GAME_KEY) || 'null');
    if (saved?.code !== code || !Object.hasOwn(GAMES, saved.gameId) || !saved.gameState) return false;
    state.currentGameId = saved.gameId;
    state.gameState = saved.gameState;
    state.names = saved.names;
    state.movesMade = 1;
    return true;
  } catch {
    return false;
  }
}

function closeRoom(nextMode = 'local') {
  net.destroy();
  state.paused = null;
  state.roomStatus = 'local';
  state.roomCode = null;
  state.playMode = nextMode;
}

function setOfflineMode(mode) {
  state.playMode = mode;
  state.handoverTo = null;
  state.names = [state.myName, mode === 'bot' ? 'Máquina' : 'Pareja'];
  showToast(mode === 'bot' ? 'Ahora juegas contra la máquina' : 'Ahora jugáis en pareja (local)');
}

if (state.prefillCode) {
  state.tab = 'room';
}

function showToast(msg) {
  if (!msg) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function spawnReactionTag(label) {
  const safe = cleanText(label, 14, '');
  if (!safe) return;
  const el = document.createElement('div');
  el.className = 'floating-emoji';
  el.textContent = safe;
  el.style.left = `${25 + Math.random() * 50}vw`;
  reactionLayer.appendChild(el);
  setTimeout(() => el.remove(), 1950);
}

function showChatBubble(sender, text) {
  const cleanSender = cleanText(sender, 20, 'Pareja');
  const cleanMsg = cleanText(text, 120, '');
  if (!cleanMsg) return;
  const el = document.createElement('div');
  el.className = 'chat-bubble';
  el.innerHTML = `<strong style="color:#f4d150;">${escapeHtml(cleanSender)}:</strong> ${escapeHtml(cleanMsg)}`;
  chatMessages.appendChild(el);
  setTimeout(() => el.remove(), 5200);
}

function sendGuestSync(extra = {}) {
  if (!net.isOnline() || net.mode !== 'host' || !state.currentGameId || !state.gameState) return;
  const redactedForGuest = redactStateForPlayer(state.currentGameId, state.gameState, 1);
  net.send({
    type: 'sync',
    gameId: state.currentGameId,
    gameState: redactedForGuest,
    names: state.names,
    ...extra,
  });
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
    showToast('Tu pareja está en la sala.');
    state.playMode = 'online';
    if (net.mode === 'host' && state.currentGameId && state.gameState) {
      sendGuestSync();
    }
    renderCurrent();
  },
  onPeerLeave() {
    showToast('Tu pareja se ha desconectado. Esperando reconexión...');
    renderCurrent();
  },
  onError(msg, lost) {
    if (!lost) {
      showToast(msg);
      return;
    }
    // He perdido mi sitio en la sala: se explica en pantalla, con un botón para volver.
    clearGame();
    closeRoom();
    state.tab = 'room';
    state.roomError = explainRoomError({ code: lost.code, message: msg }, lost.roomCode, lost.mode === 'host');
    renderCurrent();
  },
  onMessage(msg) {
    if (!msg || typeof msg !== 'object' || !msg.type) return;
    if (msg.type === 'hello') {
      const otherIdx = net.mode === 'host' ? 1 : 0;
      state.names[otherIdx] = cleanText(msg.name, 20, otherIdx === 0 ? 'Pareja 1' : 'Pareja 2');
      state.names[net.myPlayerIndex] = state.myName;
      if (state.names[0] === state.names[1]) state.names[1] = `${state.names[1].slice(0, 18)} 2`;
      if (net.mode === 'host') {
        net.send({ type: 'names', names: state.names });
        if (state.currentGameId && state.gameState) sendGuestSync();
        else net.send({ type: 'leaveGame' });
      }
      renderCurrent();
    } else if (msg.type === 'names' && net.mode === 'guest' && Array.isArray(msg.names)) {
      state.names = [
        cleanText(msg.names[0], 20, 'Pareja 1'),
        cleanText(msg.names[1], 20, 'Pareja 2'),
      ];
      renderCurrent();
    } else if (msg.type === 'startGame' && net.mode === 'guest') {
      if (!Object.hasOwn(GAMES, msg.gameId) || !msg.gameState) return;
      clearTimeout(botTimer);
      state.paused = null;
      state.currentGameId = msg.gameId;
      state.gameState = sanitizeRemoteState(msg.gameState);
      state.showRules = false;
      state.gameTab = 'play';
      sfx.dice();
      renderCurrent();
    } else if (msg.type === 'leaveGame' && net.mode === 'guest') {
      clearGame();
      renderCurrent();
    } else if (msg.type === 'action' && net.mode === 'host') {
      if (msg.action && typeof msg.action === 'object') {
        handleAction(msg.action, 1, true);
      }
    } else if (msg.type === 'sync' && net.mode === 'guest') {
      if (!Object.hasOwn(GAMES, msg.gameId) || !msg.gameState) return;
      state.paused = null;
      state.currentGameId = msg.gameId;
      state.gameState = sanitizeRemoteState(msg.gameState);
      if (Array.isArray(msg.names)) {
        state.names = [
          cleanText(msg.names[0], 20, 'Pareja 1'),
          cleanText(msg.names[1], 20, 'Pareja 2'),
        ];
      }
      if (Object.hasOwn(sfx, msg.sound)) sfx[msg.sound]();
      if (msg.toast) showToast(cleanText(msg.toast, 100, ''));
      renderCurrent();
    } else if (msg.type === 'react') {
      spawnReactionTag(msg.label);
    } else if (msg.type === 'chat') {
      sfx.msg();
      showChatBubble(msg.sender, msg.text);
    }
  },
});

const inviteUrl = () => `${window.location.origin}${window.location.pathname}?sala=${state.roomCode}`;
const whatsappUrl = () => `https://wa.me/?text=${encodeURIComponent(`¡Vamos a jugar! Pulsa aquí y entras en mi sala: ${inviteUrl()}`)}`;

function copyInviteLink() {
  if (!state.roomCode) return;
  const url = inviteUrl();
  navigator.clipboard?.writeText(url).then(() => {
    sfx.click();
    showToast(`Enlace de sala ${state.roomCode} copiado`);
  }).catch(() => {
    prompt('Copia este enlace:', url);
  });
}

function scheduleBotIfNeeded() {
  clearTimeout(botTimer);
  if (inSession() || state.playMode !== 'bot') return;
  if (!state.currentGameId || !state.gameState) return;
  // En Fiebre del Oro la máquina solo piensa cuando le toca (también para responder o pagar en tu turno)
  if (state.currentGameId === 'fiebreOro' && GAMES.fiebreOro.mod.getActor(state.gameState) !== 1) return;
  if (state.currentGameId === 'ballena' && state.gameState.turn !== 1) return;
  const action = pickBotAction(state.currentGameId, state.gameState);
  if (!action) return;
  if (state.currentGameId === 'citaSorpresa' && action.type === 'rollDice') return;
  const botDelay = state.currentGameId === 'ito' ? 350 : state.currentGameId === 'pulpos' ? 1650 : state.currentGameId === 'fiebreOro' ? 1100 : state.currentGameId === 'ballena' ? 1400 : 580;
  botTimer = setTimeout(() => {
    if (!state.currentGameId || !state.gameState || state.playMode !== 'bot' || inSession()) return;
    handleAction(action, 1);
  }, botDelay);
}

function startGame(gameId, customInitArg = undefined) {
  const g = GAMES[gameId];
  if (!g) return;
  if (isGuest()) {
    showToast('El anfitrión elige o reinicia el juego');
    return;
  }
  clearTimeout(botTimer);
  const initial = g.mod.createInitialState(customInitArg);
  state.currentGameId = gameId;
  state.gameState = initial;
  state.gameTab = 'play';
  state.showRules = false;
  state.movesMade = 0;
  state.handoverTo = null;
  if (!inSession()) {
    state.names = [state.myName, state.playMode === 'bot' ? 'Máquina' : 'Pareja'];
  }
  sfx.dice();
  if (net.isOnline() && net.mode === 'host') {
    const redactedForGuest = redactStateForPlayer(gameId, initial, 1);
    net.send({ type: 'startGame', gameId, gameState: redactedForGuest });
  }
  renderCurrent();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  scheduleBotIfNeeded();
}

function handleAction(action, explicitActor = null, fromPartner = false) {
  const g = GAMES[state.currentGameId];
  if (!g || !state.gameState || !action || typeof action !== 'object') return;
  if (action.type === 'toggleRules') {
    if (fromPartner) return;
    state.showRules = !state.showRules;
    sfx.click();
    renderCurrent();
    return;
  }
  if (inSession() && !net.isOnline()) {
    showToast('Esperando a que tu pareja se reconecte...');
    return;
  }
  if (isGuest()) {
    net.send({ type: 'action', action });
    return;
  }
  let actor = explicitActor;
  if (actor === null) {
    if (inSession()) actor = net.myPlayerIndex;
    else if (state.playMode === 'bot') actor = 0;
    else actor = g.mod.getActor(state.gameState);
  }
  if (action.type === 'startBattle') action = { ...action, onlineReady: inSession() };
  try {
    const res = g.mod.applyAction(state.gameState, action, actor);
    if (!res || !res.state) return;
    state.gameState = res.state;
    state.movesMade += 1;
    if (Object.hasOwn(sfx, res.sound)) sfx[res.sound]();
    // Los avisos de jugada no válida solo interesan a quien la intentó
    if (res.toast && !fromPartner) showToast(res.toast);
    sendGuestSync({ sound: res.sound, toast: fromPartner ? res.toast : undefined });
    if (state.playMode === 'local' && HANDOVER_GAMES.has(g.id) && !isGameOver(res.state)) {
      const next = g.mod.getActor(res.state);
      if (next !== actor) state.handoverTo = next;
    }
    renderCurrent();
    scheduleBotIfNeeded();
  } catch (err) {
    console.error('Error aplicando jugada:', err);
    if (!fromPartner) showToast('No se pudo realizar esa jugada.');
  }
}

function requestRestart(arg) {
  const unfinished = state.movesMade > 0 && !isGameOver(state.gameState);
  if (unfinished && Date.now() - restartArmedAt > 3000) {
    restartArmedAt = Date.now();
    showToast('Hay una partida en marcha. Pulsa otra vez para empezar de nuevo.');
    return;
  }
  restartArmedAt = 0;
  startGame(state.currentGameId, arg);
}

function updateChrome() {
  const modeLabel = state.roomStatus === 'online'
    ? 'Online'
    : state.roomStatus === 'waiting'
      ? 'Esperando'
      : state.playMode === 'bot'
        ? 'vs Máquina'
        : 'Local';
  pillModeText.textContent = modeLabel;
  pillRoom.classList.toggle('hidden', !state.roomCode);
  if (state.roomCode) pillRoomText.textContent = `Sala ${state.roomCode}`;

  if (storeTopTitle && storeTopSub) {
    if (state.currentGameId) {
      storeTopTitle.textContent = GAMES[state.currentGameId].short;
      storeTopSub.textContent = GAMES[state.currentGameId].meta;
    } else if (state.tab === 'games') {
      storeTopTitle.textContent = 'Juegos';
      storeTopSub.textContent = '11 juegos para dos y 3 en grupo';
    } else if (state.tab === 'room') {
      storeTopTitle.textContent = 'Sala';
      storeTopSub.textContent = 'Juega online desde cualquier lugar';
    } else {
      storeTopTitle.textContent = 'Hoy';
      storeTopSub.textContent = `Hola, ${state.myName} · 14 juegos listos`;
    }
  }

  const soundOn = isSoundEnabled();
  soundSvgOn?.classList.toggle('hidden', !soundOn);
  soundSvgOff?.classList.toggle('hidden', soundOn);

  document.querySelectorAll('.drawer-link[data-nav]').forEach(btn => {
    btn.classList.toggle('active', !state.currentGameId && btn.dataset.nav === state.tab);
  });
  document.querySelectorAll('.drawer-link[data-start-nav]').forEach(btn => {
    btn.classList.toggle('active', state.currentGameId === btn.dataset.startNav);
  });
  chatDock.classList.toggle('hidden', state.roomStatus !== 'online');
}

function renderStoreCard(g, canPick) {
  return `
    <button type="button" class="game-cover" data-start-game="${g.id}" ${canPick ? '' : 'disabled'}>
      <img src="${g.cover}" width="1200" height="800" alt="${escapeHtml(g.name)}" />
      <span class="game-cover-info"><strong>${escapeHtml(g.kind)}</strong> · ${escapeHtml(g.meta)}</span>
    </button>
  `;
}

function renderHome() {
  const canPick = !isGuest();

  appEl.innerHTML = `
    ${net.mode === 'host' && net.isOnline() ? `
      <div class="store-guest-banner">
        <strong>${escapeHtml(state.names[1])} ya está en la sala</strong>
        <span>Elige un juego y empezáis los dos a la vez.</span>
      </div>
    ` : ''}
    ${isGuest() ? `
      <div class="store-guest-banner">
        <strong>Estás en la sala con ${escapeHtml(state.names[0])}</strong>
        ${state.paused ? `
          <span>Tenéis una partida de ${escapeHtml(GAMES[state.paused.gameId].name)} en marcha.</span>
          <button type="button" class="primary-btn" id="btn-resume-game">Volver a la partida</button>
        ` : '<span>Espera un momento: está eligiendo el juego.</span>'}
      </div>
    ` : ''}

    <div class="own-home-head">
      <div>
        <h1>¿A qué jugamos hoy?</h1>
        <p>${escapeHtml(state.myName)} · 11 juegos para dos y 3 en grupo</p>
      </div>
      <div class="own-mode-pills">
        <button type="button" class="own-mp ${state.roomStatus !== 'online' && state.playMode === 'bot' ? 'active' : ''}" id="hms-bot">vs Máquina</button>
        <button type="button" class="own-mp ${state.roomStatus !== 'online' && state.playMode === 'local' ? 'active' : ''}" id="hms-local">Local</button>
        <button type="button" class="own-mp ${state.roomStatus === 'online' ? 'active' : ''}" id="hms-online">Online</button>
      </div>
    </div>

    <section class="game-cover-grid" aria-label="Juegos">
      ${Object.values(GAMES).map(g => renderStoreCard(g, canPick)).join('')}
    </section>

    <section class="own-online-strip">
      <div class="own-strip-left">
        <strong>${state.roomCode ? `Sala activa: ${escapeHtml(state.roomCode)}` : 'Juega desde cualquier lugar'}</strong>
        <span>${state.roomStatus === 'online' ? `Conectado con ${escapeHtml(state.names[1 - net.myPlayerIndex])}` : 'Crea una sala online en un clic y manda el enlace a tu pareja.'}</span>
      </div>
      <div class="own-strip-actions">
        <button type="button" class="primary-btn" id="row-create">${state.roomCode ? 'Ver sala' : 'Crear sala'}</button>
        <button type="button" class="secondary-btn" id="row-join">Tengo código</button>
      </div>
    </section>
  `;

  const switchOffline = (mode) => {
    closeRoom(mode);
    setOfflineMode(mode);
    renderCurrent();
  };

  appEl.querySelector('#hms-bot')?.addEventListener('click', () => switchOffline('bot'));
  appEl.querySelector('#hms-local')?.addEventListener('click', () => switchOffline('local'));
  appEl.querySelector('#btn-resume-game')?.addEventListener('click', () => {
    const { gameId, gameState } = state.paused;
    state.paused = null;
    state.currentGameId = gameId;
    state.gameState = gameState;
    state.gameTab = 'play';
    renderCurrent();
  });
  appEl.querySelector('#hms-online')?.addEventListener('click', () => navigateTab('room'));
  appEl.querySelector('#row-join')?.addEventListener('click', () => {
    searchModal?.classList.remove('hidden');
    setTimeout(() => quickCodeInput?.focus(), 60);
  });
  appEl.querySelector('#row-create')?.addEventListener('click', () => {
    if (state.roomCode) navigateTab('room');
    else openRoom();
  });
  appEl.querySelectorAll('[data-start-game]').forEach(btn => {
    btn.addEventListener('click', () => startGame(btn.dataset.startGame));
  });
}

function renderGamesCatalog() {
  const canPick = !isGuest();
  appEl.innerHTML = `
    <section class="game-cover-grid" aria-label="Catálogo completo">
      ${Object.values(GAMES).map(g => renderStoreCard(g, canPick)).join('')}
    </section>
  `;
  appEl.querySelectorAll('[data-start-game]').forEach(btn => {
    btn.addEventListener('click', () => startGame(btn.dataset.startGame));
  });
}

// Un sitio de la sala: con nombre si hay alguien, vacío y latiendo si se espera a alguien.
const roomSeat = (name, label) => `
  <div class="room-seat ${name ? 'is-in' : ''}">
    <span class="room-seat-face" aria-hidden="true">${name ? escapeHtml(name[0].toUpperCase()) : '?'}</span>
    <strong>${escapeHtml(name || 'Tu pareja')}</strong>
    <small>${label}</small>
  </div>`;

const partnerName = () => {
  const name = state.names[1 - net.myPlayerIndex] || '';
  return name.startsWith(DEFAULT_NAME) ? 'Tu pareja' : name;
};

function renderRoom() {
  const both = state.roomStatus === 'online';
  const host = net.mode !== 'guest';
  const nameInput = `<input id="input-name" class="input" type="text" maxlength="20" value="${state.myName === DEFAULT_NAME ? '' : escapeHtml(state.myName)}" placeholder="Tu nombre" aria-label="Tu nombre" />`;

  let body;
  if (state.joining) {
    body = '<h2>Entrando en la sala...</h2>';
  } else if (state.roomError) {
    const e = state.roomError;
    body = `
      <h2>${escapeHtml(e.title)}</h2>
      <p>${escapeHtml(e.text)}</p>
      ${e.retry ? `<button type="button" class="primary-btn" id="btn-retry-room">${escapeHtml(e.button)}</button>` : ''}
      <button type="button" class="room-exit" id="btn-room-home">Ir al inicio</button>`;
  } else if (!state.roomCode) {
    body = `
      <h2>Jugar online</h2>
      <p>Crea una sala y manda el enlace. Cuando tu pareja lo abra, entra sola.</p>
      ${nameInput}
      <button type="button" class="primary-btn" id="btn-create-room">Crear sala</button>
      <div class="room-join">
        <small>¿Te han dado un código?</small>
        <div>
          <input id="input-code" class="input" type="text" maxlength="6" placeholder="ABCDE" aria-label="Código de sala" autocomplete="off" autocapitalize="characters" />
          <button type="button" class="secondary-btn" id="btn-join-room">Entrar</button>
        </div>
      </div>`;
  } else {
    body = `
      <h2>${both ? '¡Ya estáis los dos!' : 'Estás en la sala'}</h2>
      <button type="button" class="room-code" id="btn-code" title="Copiar el enlace de la sala">
        <small>Código de la sala</small>
        <b>${escapeHtml(state.roomCode)}</b>
      </button>
      <div class="room-seats">
        ${roomSeat(state.myName === DEFAULT_NAME ? 'Tú' : state.myName, state.myName === DEFAULT_NAME ? 'Dentro' : 'Tú')}
        ${roomSeat(both ? partnerName() : '', both ? 'Dentro' : 'Esperando...')}
      </div>
      ${both ? `
        ${host ? '<button type="button" class="primary-btn" id="btn-pick-game">Elegir juego</button>'
          : `<p>${net.ownSeat ? 'Has abierto tu propio enlace. Cuando entre tu pareja, ocupará este sitio.' : `${escapeHtml(partnerName())} está eligiendo el juego. Se abrirá solo.`}</p>`}
      ` : host ? `
        <p>Manda el enlace. Tu pareja lo pulsa y entra sola.</p>
        <a class="whatsapp-btn" id="btn-whatsapp" href="${escapeHtml(whatsappUrl())}" target="_blank" rel="noopener">Enviar sala por WhatsApp</a>
        <button type="button" class="secondary-btn" id="btn-copy">Copiar enlace</button>
      ` : '<p>Tu pareja no tiene la sala abierta ahora mismo. En cuanto vuelva, os conectáis solos.</p>'}
      ${state.myName === DEFAULT_NAME ? nameInput : ''}
      <button type="button" class="room-exit" id="btn-back-local">Salir de la sala</button>`;
  }
  appEl.innerHTML = `<div class="room-card store-room-card room-view">${body}</div>`;

  const nameEl = appEl.querySelector('#input-name');
  nameEl?.addEventListener('input', () => {
    state.myName = cleanText(nameEl.value, 20, DEFAULT_NAME);
    safeSet('mpd_name', state.myName);
    net.myName = state.myName;
  });
  nameEl?.addEventListener('change', () => {
    if (!inSession()) return;
    state.names[net.myPlayerIndex] = state.myName;
    if (net.isOnline()) net.send({ type: 'hello', name: state.myName, clientId: net.clientId });
    renderCurrent();
  });
  appEl.querySelector('#btn-copy')?.addEventListener('click', copyInviteLink);
  appEl.querySelector('#btn-code')?.addEventListener('click', copyInviteLink);
  appEl.querySelector('#btn-retry-room')?.addEventListener('click', () => state.roomError.retry());
  appEl.querySelector('#btn-room-home')?.addEventListener('click', () => {
    cleanLink();
    navigateTab('home');
  });
  appEl.querySelector('#btn-pick-game')?.addEventListener('click', () => navigateTab('home'));
  appEl.querySelector('#btn-create-room')?.addEventListener('click', openRoom);
  appEl.querySelector('#btn-join-room')?.addEventListener('click', () => joinWithCode(appEl.querySelector('#input-code')?.value));
  appEl.querySelector('#btn-back-local')?.addEventListener('click', () => {
    closeRoom();
    cleanLink();
    state.tab = 'home';
    renderCurrent();
  });
}

// Repinta la pantalla conservando el campo de texto en el que se está escribiendo.
function renderCurrent() {
  const el = document.activeElement;
  const key = el?.dataset?.clueId ? `[data-clue-id="${CSS.escape(el.dataset.clueId)}"]` : el?.id ? `#${CSS.escape(el.id)}` : null;
  const typing = key && el.tagName === 'INPUT' && appEl.contains(el);
  const { value, selectionStart } = typing ? el : {};
  paint();
  saveHostGame();
  const again = typing && appEl.querySelector(key);
  if (!again) return;
  again.value = value;
  again.focus();
  again.setSelectionRange(selectionStart, selectionStart);
}

function renderHandover(mount) {
  const name = escapeHtml(state.names[state.handoverTo]);
  mount.innerHTML = `
    <div class="handover-card">
      <small>Cambio de turno</small>
      <h2>Le toca a ${name}</h2>
      <p>${escapeHtml(state.gameState.lastLog || '')}</p>
      <button type="button" class="primary-btn" id="btn-handover">Soy ${name}, ver mi mano</button>
    </div>
  `;
  mount.querySelector('#btn-handover').addEventListener('click', () => {
    state.handoverTo = null;
    renderCurrent();
  });
}

function paint() {
  updateChrome();
  document.body.dataset.game = state.gameState ? state.currentGameId || '' : '';
  if (state.currentGameId && state.gameState) {
    const g = GAMES[state.currentGameId];
    const inOnline = inSession();
    // La barra y el contenedor del juego se conservan mientras sigues en la misma partida:
    // así el juego puede actualizar solo lo que cambia y las cartas no parpadean.
    const shellKey = [state.currentGameId, state.gameTab, inOnline, state.playMode].join('|');
    if (!appEl.querySelector('#game-mount') || appEl.dataset.shell !== shellKey) {
      appEl.innerHTML = `
        <div class="compact-game-bar">
          <div class="game-view-tabs" style="margin-bottom:0;">
            <button type="button" class="gvt-btn ${state.gameTab === 'play' ? 'active' : ''}" id="tab-play">Jugar</button>
            <button type="button" class="gvt-btn ${state.gameTab === 'howto' ? 'active' : ''}" id="tab-howto">Cómo jugar</button>
          </div>
          <div class="compact-game-actions">
            ${!inOnline ? `
              <button type="button" class="ghost-btn" id="btn-toggle-bot">
                ${state.playMode === 'bot' ? 'Cambiar a en pareja' : 'Cambiar a vs máquina'}
              </button>
            ` : ''}
            <button type="button" class="ghost-btn" id="btn-in-game-back">‹ Inicio</button>
          </div>
        </div>

        <div id="game-mount"></div>
      `;
      appEl.querySelector('#btn-in-game-back')?.addEventListener('click', goHome);
      appEl.querySelector('#tab-play')?.addEventListener('click', () => { state.gameTab = 'play'; renderCurrent(); });
      appEl.querySelector('#tab-howto')?.addEventListener('click', () => { state.gameTab = 'howto'; renderCurrent(); });
      appEl.querySelector('#btn-toggle-bot')?.addEventListener('click', () => {
        setOfflineMode(state.playMode === 'bot' ? 'local' : 'bot');
        renderCurrent();
        scheduleBotIfNeeded();
      });
      appEl.dataset.shell = shellKey;
    }
    const mount = appEl.querySelector('#game-mount');
    if (state.gameTab === 'howto') {
      const h = HOW_TO[state.currentGameId];
      const gtext = g.darkText ? '#1b1f2a' : '#ffffff';
      mount.innerHTML = `
        <div class="howto-wrap" style="--gcolor:${g.color};--gtext:${gtext};">
          <div class="howto-hero">
            <img src="${h.image}" alt="Cómo jugar a ${escapeHtml(g.name)}" />
            <div>
              <small>Qué hay que conseguir</small>
              <h3>${escapeHtml(g.name)}</h3>
              <p>${escapeHtml(h.goal)}</p>
            </div>
          </div>

          ${h.turn ? `
            <div class="howto-turn">
              <h4>${escapeHtml(h.turn.title)}</h4>
              <ul>${h.turn.items.map(it => `<li>${escapeHtml(it)}</li>`).join('')}</ul>
            </div>` : ''}

          <h4 class="howto-sub">Lo que tienes que saber</h4>
          <div class="howto-steps">
            ${h.steps.map(st => `
              <div class="howto-step-card">
                <span class="howto-num">${st.n}</span>
                <div class="howto-step-body">
                  <h4>${escapeHtml(st.title)}</h4>
                  <p>${escapeHtml(st.body)}</p>
                </div>
              </div>
            `).join('')}
          </div>

          ${h.win ? `<div class="howto-win"><h4>Cómo se gana</h4><p>${escapeHtml(h.win)}</p></div>` : ''}

          <div class="howto-cta">
            <button type="button" class="howto-play-btn" id="btn-go-play">Empezar a jugar</button>
          </div>
        </div>
      `;
      mount.querySelector('#btn-go-play')?.addEventListener('click', () => { state.gameTab = 'play'; renderCurrent(); });
      return;
    }

    if (state.handoverTo !== null && state.playMode === 'local') {
      renderHandover(mount);
      return;
    }

    // Nunca se pinta información secreta del otro: ni online, ni contra la máquina, ni pasando el móvil.
    const solo = state.playMode === 'local' && !inOnline;
    const viewerIndex = inOnline ? net.myPlayerIndex : 0;
    const base = isGuest() || (solo && !HANDOVER_GAMES.has(g.id))
      ? state.gameState
      : redactStateForPlayer(g.id, state.gameState, solo ? g.mod.getActor(state.gameState) : viewerIndex);
    const viewState = { ...base, showRules: state.showRules };

    g.mod.renderGame(mount, viewState, {
      isOnline: inOnline || state.playMode === 'bot',
      isRealOnline: inOnline,
      myIndex: viewerIndex,
      names: state.names,
      dispatch: handleAction,
      restart: requestRestart,
      toast: showToast,
    });
    return;
  }
  if (state.tab === 'room') renderRoom();
  else if (state.tab === 'games') renderGamesCatalog();
  else renderHome();
}

function navigateTab(targetTab) {
  if (state.currentGameId && net.isOnline() && net.mode === 'host') net.send({ type: 'leaveGame' });
  const paused = isGuest() && state.currentGameId
    ? { gameId: state.currentGameId, gameState: state.gameState }
    : state.paused;
  clearGame();
  state.paused = paused;
  state.roomError = null;
  state.tab = targetTab;
  renderCurrent();
}

const goHome = () => navigateTab('home');

let roomBusy = false;

// Ejecuta una operación de sala; si falla, no deja una sala fantasma a medias.
async function withRoom(task, okToast) {
  if (roomBusy) return;
  roomBusy = true;
  try {
    await task();
    sfx.gem();
    showToast(okToast);
  } catch (err) {
    clearGame();
    closeRoom(state.playMode === 'online' ? 'local' : state.playMode);
    showToast(err.message || 'No se pudo conectar con la sala');
  } finally {
    roomBusy = false;
    state.joining = false;
    renderCurrent();
  }
}

function openRoom() {
  state.names = [state.myName, 'Pareja'];
  return withRoom(async () => {
    await net.createRoom(state.myName);
    state.playMode = 'online';
    state.tab = 'room';
  }, 'Sala creada');
}

function explainRoomError(err, code, asHost = false) {
  const retry = (opts) => () => joinWithCode(code, { asHost, ...opts });
  switch (err.code) {
    case 'full':
      return {
        title: 'Ese sitio está ocupado',
        text: 'Ya hay dos personas en la sala. Si eres tú desde otro móvil u otra pestaña, entra aquí y la otra se cierra.',
        button: 'Soy yo, entrar aquí',
        retry: retry({ force: true }),
      };
    case 'replaced':
      return {
        title: 'Tienes la sala abierta en otro sitio',
        text: 'La has abierto en otra pestaña o en otro móvil.',
        button: 'Seguir aquí',
        retry: retry({ force: true }),
      };
    case 'ceded':
      return { title: 'Tu pareja ya ha entrado', text: 'Vuelve a la pestaña donde creaste la sala para jugar.' };
    case 'notfound':
    case 'gone':
    case 'hostgone':
      return {
        title: 'Esta sala ya no está abierta',
        text: 'Pide a tu pareja que cree una sala y te mande el enlace nuevo.',
        button: 'Probar otra vez',
        retry: retry(),
      };
    default:
      return { title: 'No hemos podido entrar', text: err.message, button: 'Probar otra vez', retry: retry() };
  }
}

const cleanLink = () => history.replaceState(null, '', window.location.pathname);

async function joinWithCode(raw, opts = {}) {
  const code = sanitizeRoomCode(raw);
  if (!code || roomBusy) return;
  roomBusy = true;
  clearGame();
  state.tab = 'room';
  state.roomError = null;
  state.joining = true;
  searchModal.classList.add('hidden');
  quickCodeInput.value = '';
  renderCurrent();
  try {
    for (let i = 0; ; i++) {
      try {
        await net.joinRoom(code, state.myName, opts);
        break;
      } catch (err) {
        if (err.code || i >= 2) throw err; // si es un corte de red, se reintenta solo
        await new Promise((ok) => setTimeout(ok, 1200));
      }
    }
    state.playMode = 'online';
    state.prefillCode = '';
    cleanLink();
    if (net.mode === 'host' && !state.currentGameId && restoreHostGame(code)) sendGuestSync();
    sfx.gem();
  } catch (err) {
    closeRoom();
    state.roomError = explainRoomError(err, code, opts.asHost);
  } finally {
    roomBusy = false;
    state.joining = false;
    renderCurrent();
  }
}

function setDrawerOpen(open) {
  navDrawer?.classList.toggle('open', open);
  navDrawer?.setAttribute('aria-hidden', open ? 'false' : 'true');
  drawerBackdrop?.classList.toggle('hidden', !open);
  btnToggleDrawer?.setAttribute('aria-expanded', open ? 'true' : 'false');
}

btnHome.addEventListener('click', () => { setDrawerOpen(false); goHome(); });
btnOpenRoom.addEventListener('click', () => { setDrawerOpen(false); navigateTab('room'); });
btnToggleDrawer?.addEventListener('click', () => setDrawerOpen(!navDrawer?.classList.contains('open')));
btnCloseDrawer?.addEventListener('click', () => setDrawerOpen(false));
drawerBackdrop?.addEventListener('click', () => setDrawerOpen(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') setDrawerOpen(false);
});

// En plena partida copia el enlace: ir a la sala cerraría el juego a los dos.
pillRoom?.addEventListener('click', () => (state.currentGameId ? copyInviteLink() : navigateTab('room')));
pillMode?.addEventListener('click', () => {
  if (inSession()) {
    navigateTab('room');
    return;
  }
  setOfflineMode(state.playMode === 'bot' ? 'local' : 'bot');
  renderCurrent();
  scheduleBotIfNeeded();
});

document.querySelectorAll('.drawer-link[data-nav]').forEach(btn => {
  btn.addEventListener('click', () => { setDrawerOpen(false); navigateTab(btn.dataset.nav); });
});

document.querySelectorAll('.drawer-link[data-start-nav]').forEach(btn => {
  btn.addEventListener('click', () => { setDrawerOpen(false); startGame(btn.dataset.startNav); });
});

btnSoundTop?.addEventListener('click', () => {
  const on = toggleSound();
  updateChrome();
  showToast(on ? 'Sonido activado' : 'Silenciado');
});

btnTabSearch?.addEventListener('click', () => {
  setDrawerOpen(false);
  searchModal?.classList.remove('hidden');
  setTimeout(() => quickCodeInput?.focus(), 60);
});
btnCloseSearch?.addEventListener('click', () => searchModal?.classList.add('hidden'));
searchModal?.addEventListener('click', (e) => {
  if (e.target === searchModal) searchModal.classList.add('hidden');
});
btnSubmitSearch?.addEventListener('click', () => joinWithCode(quickCodeInput.value));
quickCodeInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') joinWithCode(quickCodeInput.value);
});

chatDock.querySelectorAll('[data-react]').forEach(btn => {
  btn.addEventListener('click', () => {
    const label = btn.dataset.react;
    sfx.click();
    spawnReactionTag(label);
    if (net.isOnline()) net.send({ type: 'react', label });
  });
});

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = cleanText(chatInput.value, 120, '');
  if (!text) return;
  chatInput.value = '';
  sfx.msg();
  showChatBubble(state.myName, text);
  if (net.isOnline()) net.send({ type: 'chat', sender: state.myName, text });
});

renderCurrent();

// Si esta pestaña tenía una sala abierta (recarga, vuelta desde otra app), se recupera su sitio.
// Si abre el enlace de una sala, entra directamente, sin escribir nada.
const savedRoom = net.savedRoom();
const linkCode = sanitizeRoomCode(state.prefillCode);
if (linkCode && savedRoom?.code !== linkCode) {
  joinWithCode(linkCode);
} else if (savedRoom) {
  state.playMode = 'online';
  state.names = [state.myName, 'Pareja'];
  state.prefillCode = '';
  state.tab = 'room';
  const restored = savedRoom.mode === 'host' && restoreHostGame(savedRoom.code);
  withRoom(() => net.resume(state.myName), restored
    ? `Sala ${savedRoom.code} recuperada con vuestra partida.`
    : `Has vuelto a la sala ${savedRoom.code}.`);
}
