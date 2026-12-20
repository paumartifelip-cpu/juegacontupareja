import { NetManager } from './net.js?v=18';
import { sfx, toggleSound, isSoundEnabled } from './sound.js?v=18';
import { pickBotAction } from './bot.js?v=18';
import { escapeHtml, cleanText, redactStateForPlayer } from './utils.js?v=18';
import * as citaSorpresa from './games/citaSorpresa.js?v=18';
import * as ito from './games/ito.js?v=18';
import * as nuestroPiso from './games/nuestroPiso.js?v=18';
import * as ladronesManta from './games/ladronesManta.js?v=18';
import * as pulpos from './games/pulpos.js?v=18';
import * as guerraRebajas from './games/guerraRebajas.js?v=18';
import * as oroAndes from './games/oroAndes.js?v=18';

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
    meta: 'Cooperativo · Escalas del 1 al 100',
    color: '#2748a8',
    darkText: false,
  },
  nuestroPiso: {
    id: 'nuestroPiso',
    mod: nuestroPiso,
    icon: 'assets/icon-piso.jpg',
    name: 'Nuestro Piso',
    short: 'Nuestro Piso',
    meta: 'Duelo · Tablero 9x9 y 53 días',
    color: '#60b5e5',
    darkText: false,
  },
  ladronesManta: {
    id: 'ladronesManta',
    mod: ladronesManta,
    icon: 'assets/icon-manta.jpg',
    name: 'Ladrones de Manta',
    short: 'Ladrones de Manta',
    meta: 'Duelo · 20 pts, 10 coronas o 10 en 1 color',
    color: '#f4d150',
    darkText: true,
  },
  pulpos: {
    id: 'pulpos',
    mod: pulpos,
    icon: 'assets/icon-pulpos.jpg',
    name: 'Pulpos',
    short: 'Pulpos',
    meta: 'Estrategia · 10x10 y 40 piezas ocultas',
    color: '#3ea68e',
    darkText: false,
  },
  guerraRebajas: {
    id: 'guerraRebajas',
    mod: guerraRebajas,
    icon: 'assets/icon-rebajas.jpg',
    name: 'Guerra de Rebajas',
    short: 'Guerra de Rebajas',
    meta: 'Duelo · Conectar y rodear tiendas',
    color: '#d94f6d',
    darkText: false,
  },
  oroAndes: {
    id: 'oroAndes',
    mod: oroAndes,
    icon: 'assets/icon-andes.jpg',
    name: 'Oro de los Andes',
    short: 'Oro de los Andes',
    meta: 'Duelo · Mercado peruano y Llamas',
    color: '#e07a32',
    darkText: false,
  },
};

const appEl = document.getElementById('app');
const btnHome = document.getElementById('btn-home');
const btnLeaveTop = document.getElementById('btn-leave-top');
const btnOpenRoom = document.getElementById('btn-open-room');
const btnSoundTop = document.getElementById('btn-sound-top');
const soundSvgOn = document.getElementById('sound-svg-on');
const soundSvgOff = document.getElementById('sound-svg-off');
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
    goal: 'Coordinad vuestros 4 dados en silencio durante 7 rondas para llegar al restaurante sin estrés.',
    steps: [
      { n: '1', title: 'Charla antes de lanzar, silencio después', body: 'En cada ronda habláis la estrategia antes de tirar. En cuanto salen los dados, nadie puede decir sus números.' },
      { n: '2', title: 'Balance y Ritmo son obligatorios', body: 'Cada jugador debe colocar 1 dado en Balance y 1 dado en Ritmo en todas las rondas. Si el Balance llega a +-3, perdéis.' },
      { n: '3', title: 'Despejad imprevistos y completad paneles', body: 'Usad Radio para quitar obstáculos en la ruta, Plan completa Look (3) y Calma (2, 4, 6), y Flow completa Preparativos (4 en orden).' },
      { n: '4', title: 'Llegada perfecta en la ronda 7', body: 'Ganáis al llegar al tramo 0 sin imprevistos, con Look y Preparativos completos, Balance en 0 y Ritmo menor o igual a vuestra Calma.' },
    ],
  },
  ito: {
    image: 'assets/guide-mentes.jpg',
    goal: 'Ordenad vuestras cartas secretas del 1 al 100 usando solo pistas del tema en 4 rondas cooperativas.',
    steps: [
      { n: '1', title: 'Cartas secretas del 1 al 100', body: 'En la ronda 1 recibís 1 carta cada uno, y sube hasta 4 cartas por persona en la ronda 4. Nunca digas tu número.' },
      { n: '2', title: 'Escribe una pista por carta', body: 'Según el tema y la escala (1 mínimo, 100 máximo), escribe una frase o ejemplo para cada una de tus cartas y guárdala.' },
      { n: '3', title: 'Ordenad de menor a mayor', body: 'Cuando todas las pistas estén guardadas, colocad las tarjetas de izquierda (número más bajo) a derecha (número más alto).' },
      { n: '4', title: 'Revelad con 3 vidas', body: 'Girad las cartas una por una. Cada carta menor que una anterior resta 1 vida; si superáis las 4 rondas con vida, ganáis.' },
    ],
  },
  nuestroPiso: {
    image: 'assets/guide-piso.jpg',
    goal: 'Amuebla tu plano de 9x9 a lo largo de 53 días gestionando monedas, tiempo e ingresos.',
    steps: [
      { n: '1', title: 'Siempre juega quien va más atrás', body: 'El calendario tiene 53 casillas. Quien esté más atrás en el recorrido juega (incluso varios turnos seguidos si sigue detrás).' },
      { n: '2', title: 'Compra uno de los 3 muebles o descansa', body: 'Puedes pagar monedas por una de las 3 siguientes piezas, girarla o voltearla y colocarla en tu 9x9, o avanzar delante del rival cobrando 1 moneda por día.' },
      { n: '3', title: 'Días de paga, cojines 1x1 y bonus 7x7', body: 'Al cruzar una marca amarilla cobras la suma de paga de tus muebles. El primero en cruzar una marca de cojín gana un 1x1 gratis, y el primer cuadrado 7x7 lleno da +7 puntos.' },
      { n: '4', title: 'Puntuación final en el día 53', body: 'Cuando ambos llegan al día 53, gana quien sume más puntos: tus monedas más el bonus 7x7 menos 2 puntos por cada hueco vacío.' },
    ],
  },
  ladronesManta: {
    image: 'assets/guide-manta.jpg',
    goal: 'Coge fichas en línea en la cama 5x5, compra jugadas nocturnas y alcanza una de las 3 victorias oficiales.',
    steps: [
      { n: '1', title: 'Hasta 3 fichas seguidas en línea', body: 'Coge 1, 2 o 3 fichas adyacentes en horizontal, vertical o diagonal (sin Edredones). Si coges 3 iguales o 2 de Calor, el rival gana 1 Ventaja.' },
      { n: '2', title: 'Reserva con Edredón comodín', body: 'Si seleccionas 1 Edredón amarillo en el tablero, puedes cogerlo reservando 1 carta del mercado (máximo 3 reservadas). El Edredón vale por cualquier color.' },
      { n: '3', title: 'Descuentos, habilidades y Cartas Reales', body: 'Cada carta comprada da descuento permanente, puntos, habilidades (turno extra, ventaja o robo) y coronas. Con 3 y 6 coronas ganas una Carta Real.' },
      { n: '4', title: 'Tres condiciones de victoria inmediata', body: 'Ganas al instante si consigues 20 puntos totales, 10 coronas o 10 puntos acumulados en un mismo color.' },
    ],
  },
  pulpos: {
    image: 'assets/guide-pulpos.jpg',
    goal: 'Coloca tus 40 piezas en secreto en el tablero 10x10 y captura la Perla oculta del rival.',
    steps: [
      { n: '1', title: 'Despliegue secreto de 40 piezas', body: 'Antes de empezar, intercambia tus pulpos libremente en tus 4 filas para esconder tu Perla detrás de tus 6 Bombas y tus rangos altos.' },
      { n: '2', title: 'Movimiento y lagos centrales', body: 'Los pulpos del 1 al 10 mueven 1 casilla en cruz (el Explorador 2 puede avanzar varias casillas libres en línea recta). Los 2 lagos centrales bloquean el paso.' },
      { n: '3', title: 'Duelos, Bombas y Espía', body: 'Al entrar en una casilla rival se revelan ambos rangos y gana el más alto (en empate caen los dos). Las Bombas derrotan a todos salvo al Desactivador (3), y el Espía (1) vence al Jefe (10) si ataca él.' },
      { n: '4', title: 'Captura la Perla rival', body: 'Ganas en cuanto atacas la Perla secreta del otro jugador o si lo dejas sin ninguna pieza móvil.' },
    ],
  },
  guerraRebajas: {
    image: 'assets/guide-rebajas.jpg',
    goal: 'Conecta fichas desde tu entrada para rodear tiendas y conquistar la entrada rival.',
    steps: [
      { n: '1', title: 'Robar 2 fichas o desplegar 1', body: 'En tu turno eliges entre robar 2 fichas de tu reserva (máximo 6 en mano) o colocar 1 ficha en el mapa del centro comercial.' },
      { n: '2', title: 'Línea continua desde tu entrada', body: 'Debes colocar en casillas conectadas a tu entrada mediante un camino ininterrumpido de tus propias fichas (salvo la ficha 2, que entra en cualquier hueco vacío).' },
      { n: '3', title: 'Apilar y habilidades 1, 2 y 3', body: 'Puedes cubrir fichas propias o fichas rivales de menor fuerza. La ficha 1 roba +1 ficha, la 2 salta a cualquier hueco libre y la 3 retira una ficha rival menor adyacente.' },
      { n: '4', title: 'Medallas permanentes o Entrada rival', body: 'Si ocupas a la vez todos los puntos alrededor de una tienda, ganas sus medallas para siempre. Ganas al llegar a la meta de medallas del mapa o al entrar en la base rival.' },
    ],
  },
  oroAndes: {
    image: 'assets/guide-andes.jpg',
    goal: 'Comercia mejor que tu pareja en el mercado secreto de Cusco para ganar 2 de 3 Sellos del Sol.',
    steps: [
      { n: '1', title: 'Elige 1 acción en tu turno', body: 'En cada turno puedes coger 1 mercancía, llevarte TODAS las Llamas del mercado, intercambiar 2 a 5 cartas o vender un lote de 1 solo tipo.' },
      { n: '2', title: 'Límite de 7 cartas y poder de las Llamas', body: 'No puedes tener más de 7 mercancías en mano, pero las Llamas van aparte. Sirven para hacer intercambios grandes y quien tenga más al final gana +5 puntos.' },
      { n: '3', title: 'Los 3 caros pagan más pero mínimo 2', body: 'Oro Inca, Esmeraldas y Plata solo se venden si juntas al menos 2 cartas. Las fichas de cada pila van bajando de valor conforme se venden.' },
      { n: '4', title: 'Combos de 3, 4 o 5+ y Sellos del Sol', body: 'Al vender 3, 4 o 5+ cartas iguales ganas una ficha secreta de bonus extra. La ronda termina al vaciar 3 pilas o acabarse el mazo; gana quien consiga 2 Sellos del Sol.' },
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
  myName: cleanText(safeGet('mpd_name', 'Pau'), 20, 'Pau'),
  names: ['Pau', 'Máquina'],
  roomStatus: 'local', // local | waiting | online | offline
  roomCode: null,
  currentGameId: null,
  gameState: null, // Authoritative on host/local/bot; redacted view on guest
  prefillCode: new URLSearchParams(window.location.search).get('sala') || '',
};
state.names[0] = state.myName;
let botTimer = null;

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
    showToast('Tu pareja está conectada en la sala.');
    state.tab = 'home';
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
  onError(msg) {
    showToast(msg);
  },
  onMessage(msg) {
    if (!msg || typeof msg !== 'object' || !msg.type) return;
    if (msg.type === 'hello') {
      const otherIdx = net.mode === 'host' ? 1 : 0;
      state.names[otherIdx] = cleanText(msg.name, 20, otherIdx === 0 ? 'Pareja 1' : 'Pareja 2');
      state.names[net.myPlayerIndex] = state.myName;
      if (net.mode === 'host') {
        net.send({ type: 'names', names: state.names });
        if (state.currentGameId && state.gameState) sendGuestSync();
      }
      renderCurrent();
    } else if (msg.type === 'names' && Array.isArray(msg.names)) {
      state.names = [
        cleanText(msg.names[0], 20, 'Pareja 1'),
        cleanText(msg.names[1], 20, 'Pareja 2'),
      ];
      renderCurrent();
    } else if (msg.type === 'startGame') {
      if (!GAMES[msg.gameId] || !msg.gameState) return;
      state.currentGameId = msg.gameId;
      state.gameState = msg.gameState;
      state.gameTab = 'play';
      sfx.dice();
      renderCurrent();
    } else if (msg.type === 'leaveGame') {
      state.currentGameId = null;
      state.gameState = null;
      renderCurrent();
    } else if (msg.type === 'action' && net.mode === 'host') {
      if (msg.action && typeof msg.action === 'object') {
        handleAction(msg.action, 1);
      }
    } else if (msg.type === 'sync' && net.mode === 'guest') {
      if (!GAMES[msg.gameId] || !msg.gameState) return;
      state.currentGameId = msg.gameId;
      state.gameState = msg.gameState;
      if (Array.isArray(msg.names)) {
        state.names = [
          cleanText(msg.names[0], 20, 'Pareja 1'),
          cleanText(msg.names[1], 20, 'Pareja 2'),
        ];
      }
      if (msg.sound && sfx[msg.sound]) sfx[msg.sound]();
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

function copyInviteLink() {
  if (!state.roomCode) return;
  const url = `${window.location.origin}${window.location.pathname}?sala=${state.roomCode}`;
  navigator.clipboard?.writeText(url).then(() => {
    sfx.click();
    showToast(`Enlace de sala ${state.roomCode} copiado`);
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
  if (state.currentGameId === 'citaSorpresa' && action.type === 'rollDice') return;
  const botDelay = state.currentGameId === 'ito' ? 350 : state.currentGameId === 'pulpos' ? 1650 : 580;
  botTimer = setTimeout(() => {
    if (!state.currentGameId || !state.gameState || state.playMode !== 'bot' || net.isOnline()) return;
    handleAction(action, 1);
  }, botDelay);
}

function startGame(gameId, customInitArg = undefined) {
  const g = GAMES[gameId];
  if (!g) return;
  if (net.mode === 'guest' && net.isOnline()) {
    showToast('El anfitrión elige o reinicia el juego');
    return;
  }
  clearTimeout(botTimer);
  const initial = g.mod.createInitialState(customInitArg);
  state.currentGameId = gameId;
  state.gameState = initial;
  state.gameTab = 'play';
  if (!net.isOnline()) {
    state.names = [state.myName || 'Pau', state.playMode === 'bot' ? 'Máquina' : 'Pareja'];
  }
  sfx.dice();
  if (net.isOnline() && net.mode === 'host') {
    const redactedForGuest = redactStateForPlayer(gameId, initial, 1);
    net.send({ type: 'startGame', gameId, gameState: redactedForGuest });
  }
  renderCurrent();
  scheduleBotIfNeeded();
}

function handleAction(action, explicitActor = null) {
  const g = GAMES[state.currentGameId];
  if (!g || !state.gameState || !action || typeof action !== 'object') return;
  if (net.mode === 'guest' && net.isOnline()) {
    net.send({ type: 'action', action });
    return;
  }
  let actor = explicitActor;
  if (actor === null) {
    if (net.isOnline()) actor = net.myPlayerIndex;
    else if (state.playMode === 'bot') {
      // Human is always player 0 in vsBot mode
      actor = 0;
    } else if (state.currentGameId === 'citaSorpresa') actor = state.gameState.turn;
    else if (state.currentGameId === 'ladronesManta') actor = state.gameState.turn;
    else if (state.currentGameId === 'pulpos') {
      actor = state.gameState.phase === 'setup' ? (state.gameState.setupViewer ?? 0) : state.gameState.turn;
    }
    else if (state.currentGameId === 'guerraRebajas') actor = state.gameState.turn;
    else if (state.currentGameId === 'oroAndes') actor = state.gameState.turn;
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
      sendGuestSync({ sound: res.sound, toast: res.toast });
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

  const soundOn = isSoundEnabled();
  soundSvgOn?.classList.toggle('hidden', !soundOn);
  soundSvgOff?.classList.toggle('hidden', soundOn);

  document.querySelectorAll('.side-link[data-nav]').forEach(btn => {
    btn.classList.toggle('active', !state.currentGameId && btn.dataset.nav === state.tab);
  });
  document.querySelectorAll('.mob-link[data-mob-nav]').forEach(btn => {
    btn.classList.toggle('active', !state.currentGameId && btn.dataset.mobNav === state.tab);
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

    ${net.mode === 'guest' && net.isOnline() ? `
      <div class="panel" style="margin-bottom:20px;background:var(--terra-soft);border-color:var(--terra);">
        <strong>Conectado con ${escapeHtml(state.names[0])}</strong>
        <span style="display:block;font-size:0.88rem;color:var(--muted);margin-top:4px;">Esperando a que el anfitrión elija uno de los 6 juegos para empezar...</span>
      </div>
    ` : ''}

    <div class="hero-cards">
      ${Object.values(GAMES).map(g => `
        <button type="button" class="hero-card ${g.darkText ? 'dark-text' : ''}" style="--c:${g.color};" data-start-game="${g.id}" ${canPick ? '' : 'disabled'}>
          <img class="hc-img" src="${g.icon}" alt="${escapeHtml(g.name)}" />
          <strong>${escapeHtml(g.short)}</strong>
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
                <strong>${state.roomCode ? `Sala ${escapeHtml(state.roomCode)}` : 'Crear sala online'}</strong>
                <small>${state.roomStatus === 'online' ? 'Ya estáis conectados · copiar enlace' : 'Comparte un enlace con tu pareja'}</small>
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
                <small>${state.roomStatus !== 'online' && state.playMode === 'bot' ? 'Activo ahora' : 'Juega solo cuando quieras'}</small>
              </div>
            </div>
            <span class="row-chevron">›</span>
          </button>

          <button type="button" class="row-item" id="row-local">
            <div class="row-item-left">
              <div class="row-ico"><svg class="ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><circle cx="16" cy="9" r="2.5"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/></svg></div>
              <div>
                <strong>Modo local</strong>
                <small>${state.roomStatus !== 'online' && state.playMode === 'local' ? 'Activo ahora' : 'Jugad en el mismo dispositivo'}</small>
              </div>
            </div>
            <span class="row-chevron">›</span>
          </button>
        </div>
      </section>
    </div>
  `;

  const switchOfflineMode = (mode, msg) => {
    net.destroy();
    state.roomStatus = 'local';
    state.roomCode = null;
    state.playMode = mode;
    showToast(msg);
    renderCurrent();
  };

  appEl.querySelector('#hms-bot')?.addEventListener('click', () => switchOfflineMode('bot', 'Modo contra la máquina activado'));
  appEl.querySelector('#hms-local')?.addEventListener('click', () => switchOfflineMode('local', 'Modo en pareja (local) activado'));
  appEl.querySelector('#hms-online')?.addEventListener('click', () => { state.tab = 'room'; renderCurrent(); });
  appEl.querySelector('#row-bot')?.addEventListener('click', () => switchOfflineMode('bot', 'Modo contra la máquina activado'));
  appEl.querySelector('#row-local')?.addEventListener('click', () => switchOfflineMode('local', 'Modo local activado'));
  appEl.querySelector('#row-join')?.addEventListener('click', () => { state.tab = 'room'; renderCurrent(); });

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
}

function renderRoom() {
  appEl.innerHTML = `
    <div class="greeting">
      <span>Jugar a distancia</span>
      <h1>Sala online</h1>
    </div>

    <div class="room-card">
      <div class="room-code-big">
        <small>${state.roomStatus === 'online' ? `Conectado con ${escapeHtml(state.names[1 - net.myPlayerIndex])}` : state.roomStatus === 'waiting' ? 'Comparte este código con tu pareja' : 'Sin sala activa'}</small>
        <strong>${escapeHtml(state.roomCode || '· · · · ·')}</strong>
      </div>

      ${state.roomCode ? `
        <button type="button" class="primary-btn" id="btn-copy">Copiar enlace de invitación</button>
      ` : ''}

      <input id="input-name" class="input" type="text" maxlength="20" value="${escapeHtml(state.myName)}" placeholder="Tu nombre" />
      <button type="button" class="primary-btn" id="btn-create-room">${state.roomCode ? 'Crear nueva sala' : 'Crear sala online'}</button>

      <input id="input-code" class="input" type="text" maxlength="6" placeholder="Código (ej: ABCDE)" value="${escapeHtml(state.prefillCode)}" style="text-transform:uppercase;letter-spacing:0.1em;" />
      <button type="button" class="teal-btn" id="btn-join-room">Unirme a la sala</button>

      ${state.roomStatus !== 'local' ? `
        <button type="button" class="secondary-btn" id="btn-back-local">Cerrar sala y volver a local</button>
      ` : ''}
    </div>
  `;

  appEl.querySelector('#input-name')?.addEventListener('input', (e) => {
    state.myName = cleanText(e.target.value, 20, 'Tú');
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
      state.prefillCode = '';
      sfx.gem();
      showToast('Conectados');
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
          <img src="${g.icon}" alt="${escapeHtml(g.name)}" />
          <div>
            <small>${inOnline ? `Online · ${escapeHtml(state.roomCode)}` : state.playMode === 'bot' ? 'Contra la máquina' : 'En pareja (local)'}</small>
            <h2>${escapeHtml(g.name)}</h2>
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
            <img src="${h.image}" alt="Cómo jugar a ${escapeHtml(g.name)}" />
            <div>
              <small>Guía oficial</small>
              <h3>${escapeHtml(g.name)}</h3>
              <p>${escapeHtml(h.goal)}</p>
            </div>
          </div>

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

          <div class="howto-cta">
            <button type="button" class="howto-play-btn" id="btn-go-play">Empezar a jugar</button>
          </div>
        </div>
      `;
      mount.querySelector('#btn-go-play')?.addEventListener('click', () => { state.gameTab = 'play'; renderCurrent(); });
      return;
    }

    const viewerIndex = inOnline ? net.myPlayerIndex : 0;
    const viewState = (inOnline && net.mode === 'host') || state.playMode === 'bot'
      ? redactStateForPlayer(state.currentGameId, state.gameState, viewerIndex)
      : state.gameState;

    g.mod.renderGame(mount, viewState, {
      isOnline: inOnline || state.playMode === 'bot',
      isRealOnline: inOnline,
      myIndex: viewerIndex,
      names: state.names,
      dispatch: handleAction,
      restart: (arg) => startGame(state.currentGameId, arg),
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

function navigateTab(targetTab) {
  clearTimeout(botTimer);
  if (state.currentGameId && net.isOnline() && net.mode === 'host') {
    net.send({ type: 'leaveGame' });
  }
  state.currentGameId = null;
  state.gameState = null;
  state.tab = targetTab;
  renderCurrent();
}

btnHome.addEventListener('click', goHome);
btnLeaveTop.addEventListener('click', goHome);
btnOpenRoom.addEventListener('click', () => navigateTab('room'));
pillRoom?.addEventListener('click', copyInviteLink);

document.querySelectorAll('.side-link[data-nav]').forEach(btn => {
  btn.addEventListener('click', () => navigateTab(btn.dataset.nav));
});

document.querySelectorAll('.mob-link[data-mob-nav]').forEach(btn => {
  btn.addEventListener('click', () => navigateTab(btn.dataset.mobNav));
});

document.querySelectorAll('.side-link[data-start-nav]').forEach(btn => {
  btn.addEventListener('click', () => startGame(btn.dataset.startNav));
});

btnSoundTop?.addEventListener('click', () => {
  const on = toggleSound();
  updateChrome();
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
    showToast('Conectados');
    state.tab = 'home';
    renderCurrent();
  } catch (err) {
    showToast(err.message || 'No se pudo entrar');
  }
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
