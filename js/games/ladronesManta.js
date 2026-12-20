// Ladrones de Manta — las reglas de Splendor Duel con el tema de la cama (sin emojis).
// Meta: 20 puntos, 10 coronas o 10 puntos en cartas de un mismo color.
// Turno: (opcional) usar Ventajas -> (opcional) rellenar la cama -> 1 acción obligatoria:
//   coger hasta 3 fichas en línea, coger 1 Edredón y reservar 1 carta, o comprar 1 carta.
// Después: efecto de la carta, Carta Real con 3 y 6 coronas, máximo 10 fichas y comprobar victoria.
import { playerSign, restartButton, endCard } from '../mesa.js';
import { escapeHtml, uid, slug } from '../utils.js';

const COLORS = ['red', 'blue', 'green', 'white', 'black'];
const TOKEN_META = {
  red:     { label: 'Esquina',  bg: '#b98063', text: '#fff' },
  blue:    { label: 'Almohada', bg: '#6680a8', text: '#fff' },
  green:   { label: 'Calcetín', bg: '#7d9c80', text: '#fff' },
  white:   { label: 'Sábana',   bg: '#d8d5cd', text: '#1b1f2a' },
  black:   { label: 'Pijama',   bg: '#545a72', text: '#fff' },
  calor:   { label: 'Calor',    bg: '#bd7f78', text: '#fff' },
  edredon: { label: 'Edredón',  bg: '#d8bd78', text: '#1b1f2a' },
};
const TOKEN_KEYS = Object.keys(TOKEN_META);
const JOKER_BG = '#8a7fa8';

// Las 4 Cartas Reales: una de 3 puntos y tres de 2 puntos con efecto.
const ROYALS = [
  { id: 'n1', name: 'Reina del Edredón',  pts: 3, ability: null },
  { id: 'n2', name: 'Barón del Cojín',    pts: 2, ability: 'scroll' },
  { id: 'n3', name: 'Duque de la Siesta', pts: 2, ability: 'extraTurn' },
  { id: 'n4', name: 'Dama de la Manta',   pts: 2, ability: 'steal' },
];

const CARD_NAMES = {
  1: ['Estirar pierna', 'Girar almohada', 'Tirar borde', 'Frío táctico', 'Media esquina', 'Pie fuera', 'Cojín extra', 'Vuelta rápida'],
  2: ['Robar sábana', 'Modo croqueta', 'Robo nocturno', 'Doble almohada', 'Calor robado', 'Codo en medio', 'Lado bueno', 'Manta larga'],
  3: ['Fortaleza total', 'Noche polar', 'Rey de la cama', 'Edredón eterno', 'Cama entera', 'Robo maestro', 'Imperio tibio', 'Colchón VIP'],
};

const ABILITY_LABEL = {
  extraTurn: 'Turno extra',
  token: 'Coge 1 ficha',
  scroll: '+1 Ventaja',
  steal: 'Roba 1 ficha',
  joker: 'Copia un color',
};
const ABILITY_HELP = {
  extraTurn: 'Al acabar este turno, vuelves a jugar.',
  token: 'Coges gratis 1 ficha de su color de la cama.',
  scroll: 'Ganas 1 Ventaja.',
  steal: 'Le quitas 1 ficha a tu rival (no un Edredón).',
  joker: 'Se pone encima de una de tus cartas y cuenta como de ese color.',
};

// Tamaños oficiales: mazos de 30, 24 y 13 cartas; pirámide de 5, 4 y 3.
const PYRAMID = { 1: 5, 2: 4, 3: 3 };
const PRIVILEGES = 3;
const MAX_TOKENS = 10;
const MAX_RESERVED = 3;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 25 fichas: 4 de cada color, 2 de Calor y 3 Edredones.
function makeBag() {
  const bag = [];
  for (const c of COLORS) for (let i = 0; i < 4; i++) bag.push(c);
  bag.push('calor', 'calor', 'edredon', 'edredon', 'edredon');
  return shuffle(bag);
}

// Orden de la espiral impresa: del centro hacia fuera.
const SPIRAL = (() => {
  const out = [[2, 2]];
  let x = 2, y = 2, len = 1;
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let d = 0;
  while (out.length < 25) {
    for (let rep = 0; rep < 2; rep++) {
      for (let k = 0; k < len; k++) {
        x += dirs[d][0]; y += dirs[d][1];
        if (x >= 0 && x < 5 && y >= 0 && y < 5) out.push([x, y]);
      }
      d = (d + 1) % 4;
    }
    len++;
  }
  return out.slice(0, 25);
})();

function fillBoard(board, bag) {
  const mixed = shuffle(bag);
  bag.length = 0;
  for (const [x, y] of SPIRAL) {
    if (!mixed.length) break;
    if (!board[y][x]) board[y][x] = mixed.pop();
  }
  bag.push(...mixed);
}

export function hasEmptyBoardCell(board) {
  return board.some(row => row.some(g => !g));
}

// Mazos fijos (siempre las mismas 67 cartas, barajadas).
function buildDecks() {
  const decks = { 1: [], 2: [], 3: [] };
  let id = 1;
  const add = (tier, color, cost, pts, crowns, ability = null, bonusN = 1) => {
    const list = CARD_NAMES[tier];
    decks[tier].push({ id, tier, color, bonusN, name: list[(id * 3 + tier) % list.length], pts, crowns, ability, cost });
    id++;
  };
  COLORS.forEach((c, i) => {
    const o = (k) => COLORS[(i + k) % 5];
    // Nivel 1: 5 por color
    add(1, c, { [o(1)]: 3 }, 0, 0, 'token');
    add(1, c, { [o(1)]: 1, [o(2)]: 1, [o(3)]: 1 }, 0, 1);
    add(1, c, { [o(2)]: 2, [o(4)]: 2 }, 1, 0);
    add(1, c, { [o(3)]: 2, [o(4)]: 1, calor: 1 }, 0, 0, 'extraTurn');
    add(1, c, { [o(3)]: 4 }, 0, 0, null, 2);
    // Nivel 2: 4 por color
    add(2, c, { [o(1)]: 4, [o(2)]: 2 }, 1, 1, 'scroll');
    add(2, c, { [o(2)]: 2, [o(3)]: 2, [o(4)]: 2, calor: 1 }, 2, 0, 'steal');
    add(2, c, { [o(3)]: 5, calor: 1 }, 2, 2);
    add(2, c, { [o(1)]: 2, [o(4)]: 4 }, 1, 0, 'token', 2);
    // Nivel 3: 2 por color
    add(3, c, { [o(1)]: 6, [o(2)]: 2, [o(3)]: 2 }, 4, 0);
    add(3, c, { [o(2)]: 5, [o(3)]: 3, calor: 1 }, 3, 2, 'extraTurn');
  });
  // Cartas comodín (copian un color): 5 + 4 + 3
  COLORS.forEach((c, i) => add(1, 'joker', { [c]: 2, [COLORS[(i + 1) % 5]]: 2, calor: 1 }, 1, 0));
  for (let i = 0; i < 4; i++) add(2, 'joker', { [COLORS[i]]: 4, [COLORS[(i + 2) % 5]]: 2, calor: 1 }, 2, 1);
  for (let i = 0; i < 3; i++) add(3, 'joker', { [COLORS[i]]: 6, [COLORS[(i + 3) % 5]]: 3 }, 3, 3);
  return { 1: shuffle(decks[1]), 2: shuffle(decks[2]), 3: shuffle(decks[3]) };
}

function emptyTokens() {
  return { red: 0, blue: 0, green: 0, white: 0, black: 0, calor: 0, edredon: 0 };
}
function emptyBonus() {
  return { red: 0, blue: 0, green: 0, white: 0, black: 0 };
}
function newPlayer(scrolls) {
  return { gems: emptyTokens(), bonus: emptyBonus(), reserved: [], pts: 0, colorPts: emptyBonus(), crowns: 0, scrolls, royals: [], royalChecks: 0, cards: 0 };
}

export function createInitialState() {
  const bag = makeBag();
  const board = Array.from({ length: 5 }, () => Array(5).fill(null));
  fillBoard(board, bag);
  const decks = buildDecks();
  const market = {};
  for (const tier of [1, 2, 3]) market[tier] = decks[tier].splice(0, PYRAMID[tier]);
  const first = Math.random() < 0.5 ? 0 : 1;
  const players = [newPlayer(0), newPlayer(0)];
  players[1 - first].scrolls = 1; // quien empieza segundo recibe 1 Ventaja
  return {
    uid: uid(),
    game: 'ladronesManta',
    bag,
    board,
    decks,
    market,
    royals: ROYALS.map(r => ({ ...r })),
    scrollPool: PRIVILEGES - 1,
    turn: first,
    players,
    usedRefill: false,
    extraTurn: false,
    queue: [],
    status: 'playing',
    winner: null,
    winReason: '',
    lastLog: 'Empieza la noche. Quien juega segundo tiene 1 Ventaja.',
    lastActor: null,
    turnLog: '',
    showRules: false,
  };
}

export function isValidLine(coords) {
  if (!Array.isArray(coords) || !coords.length || coords.length > 3) return false;
  const seen = new Set();
  for (const c of coords) {
    if (!Array.isArray(c) || c.length !== 2 || !Number.isInteger(c[0]) || !Number.isInteger(c[1])) return false;
    if (c[0] < 0 || c[0] >= 5 || c[1] < 0 || c[1] >= 5) return false;
    const k = `${c[0]},${c[1]}`;
    if (seen.has(k)) return false;
    seen.add(k);
  }
  if (coords.length === 1) return true;
  const sorted = [...coords].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const dx = sorted[1][0] - sorted[0][0];
  const dy = sorted[1][1] - sorted[0][1];
  if ((dx === 0 && dy === 0) || Math.abs(dx) > 1 || Math.abs(dy) > 1) return false;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i][0] - sorted[i - 1][0] !== dx || sorted[i][1] - sorted[i - 1][1] !== dy) return false;
  }
  return true;
}

export function canAfford(p, card) {
  if (!card || card.hidden || !card.cost) return false;
  let wild = 0;
  for (const [c, amt] of Object.entries(card.cost)) {
    const disc = c === 'calor' ? 0 : (p.bonus[c] || 0);
    const net = Math.max(0, amt - disc);
    if ((p.gems[c] || 0) < net) wild += net - (p.gems[c] || 0);
  }
  return (p.gems.edredon || 0) >= wild;
}

const hasAnyBonus = (p) => COLORS.some(c => (p.bonus[c] || 0) > 0);

// Se puede comprar: hay fichas suficientes y, si es comodín, ya tienes alguna carta de color.
export function canBuy(p, card) {
  return canAfford(p, card) && (card.color !== 'joker' || hasAnyBonus(p));
}

function payCard(p, card, bag) {
  for (const [c, amt] of Object.entries(card.cost)) {
    const disc = c === 'calor' ? 0 : (p.bonus[c] || 0);
    let net = Math.max(0, amt - disc);
    const useColor = Math.min(p.gems[c] || 0, net);
    p.gems[c] -= useColor;
    for (let i = 0; i < useColor; i++) bag.push(c);
    net -= useColor;
    if (net > 0) {
      p.gems.edredon -= net;
      for (let i = 0; i < net; i++) bag.push('edredon');
    }
  }
}

// Recibir 1 Ventaja: de las libres; si no quedan, se le quita al rival; si ya tienes las 3, nada.
function giveScroll(s, pIdx) {
  if (s.scrollPool > 0) {
    s.scrollPool -= 1;
    s.players[pIdx].scrolls += 1;
    return true;
  }
  const other = 1 - pIdx;
  if (s.players[other].scrolls > 0) {
    s.players[other].scrolls -= 1;
    s.players[pIdx].scrolls += 1;
    return true;
  }
  return false;
}

export function totalTokens(p) {
  return Object.values(p.gems).reduce((a, b) => a + b, 0);
}

const boardHas = (s, pred) => s.board.some(row => row.some(g => g && pred(g)));

// ¿Puede hacer alguna de las 3 acciones obligatorias?
export function canDoMandatory(s, pIdx) {
  const p = s.players[pIdx];
  if (boardHas(s, g => g !== 'edredon')) return true;
  if (boardHas(s, g => g === 'edredon') && p.reserved.length < MAX_RESERVED) return true;
  if (p.reserved.some(c => canBuy(p, c))) return true;
  return [1, 2, 3].some(t => s.market[t].some(c => c && canBuy(p, c)));
}

function checkWinner(s, pIdx) {
  const p = s.players[pIdx];
  let reason = '';
  if (p.pts >= 20) reason = 'Llegó a 20 puntos.';
  else if (p.crowns >= 10) reason = 'Reunió 10 coronas.';
  else if (Math.max(...COLORS.map(c => p.colorPts[c])) >= 10) reason = 'Sumó 10 puntos con cartas de un mismo color.';
  if (!reason) return false;
  s.status = 'finished';
  s.winner = pIdx;
  s.winReason = reason;
  s.queue = [];
  return true;
}

// Fin del turno: máximo 10 fichas, victoria y cambio de turno (o turno extra).
function endTurn(s, actor) {
  const p = s.players[actor];
  if (totalTokens(p) > MAX_TOKENS) {
    s.queue = [{ kind: 'discard' }];
    return;
  }
  if (checkWinner(s, actor)) return;
  if (!s.extraTurn) s.turn = 1 - actor;
  else s.lastLog += ' ¡Vuelve a jugar!';
  s.extraTurn = false;
  s.usedRefill = false;
  s.queue = [];
}

export const tokenOptions = (s, kind, actor) => {
  if (kind === 'steal') {
    const other = s.players[1 - actor];
    return TOKEN_KEYS.filter(k => k !== 'edredon' && other.gems[k] > 0);
  }
  if (kind === 'joker') return COLORS.filter(c => s.players[actor].bonus[c] > 0);
  return [];
};

function cellsOf(s, color) {
  const out = [];
  s.board.forEach((row, y) => row.forEach((g, x) => { if (g === color) out.push([x, y]); }));
  return out;
}

function applyJoker(s, actor, step, color) {
  const p = s.players[actor];
  p.bonus[color] += step.bonusN;
  p.colorPts[color] += step.pts;
  s.lastLog += ` La carta comodín cuenta como ${TOKEN_META[color].label}.`;
}
function applySteal(s, actor, key) {
  const other = s.players[1 - actor];
  other.gems[key] -= 1;
  s.players[actor].gems[key] += 1;
  s.lastLog += ` Robó 1 ${TOKEN_META[key].label}.`;
}
function applyRoyal(s, actor, idx) {
  const p = s.players[actor];
  const r = s.royals.splice(idx, 1)[0];
  p.royals.push(r);
  p.pts += r.pts;
  s.lastLog += ` Carta Real "${r.name}" (+${r.pts} pts).`;
  if (r.ability) s.queue.unshift({ kind: r.ability });
}

// Resuelve la cola de efectos; se para cuando hace falta que el jugador elija.
function advance(s, actor) {
  while (s.queue.length) {
    const step = s.queue[0];
    if (step.kind === 'extraTurn') { s.extraTurn = true; s.queue.shift(); continue; }
    if (step.kind === 'scroll') {
      s.queue.shift();
      if (giveScroll(s, actor)) s.lastLog += ' +1 Ventaja.';
      continue;
    }
    if (step.kind === 'token') {
      const cells = cellsOf(s, step.color);
      if (!cells.length) { s.queue.shift(); continue; }
      if (cells.length === 1) {
        s.queue.shift();
        const [x, y] = cells[0];
        s.board[y][x] = null;
        s.players[actor].gems[step.color] += 1;
        s.lastLog += ` Cogió 1 ${TOKEN_META[step.color].label} de regalo.`;
        continue;
      }
      return;
    }
    if (step.kind === 'steal' || step.kind === 'joker') {
      const opts = tokenOptions(s, step.kind, actor);
      if (!opts.length) { s.queue.shift(); continue; }
      if (opts.length === 1) {
        s.queue.shift();
        if (step.kind === 'steal') applySteal(s, actor, opts[0]);
        else applyJoker(s, actor, step, opts[0]);
        continue;
      }
      return;
    }
    if (step.kind === 'royal') {
      if (!s.royals.length) { s.queue.shift(); continue; }
      if (s.royals.length === 1) { s.queue.shift(); applyRoyal(s, actor, 0); continue; }
      return;
    }
    if (step.kind === 'discard') {
      if (totalTokens(s.players[actor]) <= MAX_TOKENS) { s.queue.shift(); continue; }
      return;
    }
    s.queue.shift();
  }
  endTurn(s, actor);
}

function completeCardPurchase(s, actorIndex, card) {
  const p = s.players[actorIndex];
  payCard(p, card, s.bag);
  p.cards += 1;
  p.pts += card.pts;
  p.crowns += card.crowns;
  s.queue = [];
  if (card.color === 'joker') {
    s.queue.push({ kind: 'joker', bonusN: card.bonusN, pts: card.pts });
  } else {
    p.bonus[card.color] += card.bonusN;
    p.colorPts[card.color] += card.pts;
    if (card.ability === 'token') s.queue.push({ kind: 'token', color: card.color });
    else if (card.ability) s.queue.push({ kind: card.ability });
  }
  const due = (p.crowns >= 3 ? 1 : 0) + (p.crowns >= 6 ? 1 : 0);
  while (p.royalChecks < due) {
    p.royalChecks += 1;
    s.queue.push({ kind: 'royal' });
  }
  logStep(s, actorIndex, `Compró "${card.name}" (+${card.pts} pts${card.crowns ? `, +${card.crowns} coronas` : ''}${card.ability ? `, ${ABILITY_LABEL[card.ability]}` : ''}).`);
  advance(s, actorIndex);
  return { state: s, sound: s.status === 'finished' ? 'win' : 'place' };
}

function refillMarket(s, tier, index) {
  s.market[tier][index] = s.decks[tier].length ? s.decks[tier].shift() : null;
}

// La última jugada junta todo el turno: Ventajas, rellenar y la acción obligatoria.
function logStep(s, actor, msg, main = true) {
  s.lastActor = actor;
  s.turnLog = s.turnLog ? `${s.turnLog} ${msg}` : msg;
  s.lastLog = s.turnLog;
  if (main) s.turnLog = '';
}

const marketCard = (s, tier, index) =>
  [1, 2, 3].includes(tier) && Number.isInteger(index) ? s.market[tier][index] : undefined;

export const getActor = (s) => s.turn;

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);
  if (!action || typeof action !== 'object') return { state: s };

  if (action.type === 'toggleRules') {
    s.showRules = !s.showRules;
    return { state: s, sound: 'click' };
  }

  if (s.status !== 'playing' || actorIndex !== s.turn) return { state: s };
  const p = s.players[actorIndex];
  if (!Array.isArray(s.queue)) s.queue = [];
  const step = s.queue[0];

  // ---- Elecciones pendientes (efectos de carta, Carta Real, descartes) ----
  if (step) {
    if (action.type === 'pickToken' && step.kind === 'token') {
      const { x, y } = action;
      if (s.board[y]?.[x] !== step.color) return { state: s };
      s.board[y][x] = null;
      p.gems[step.color] += 1;
      s.lastLog += ` Cogió 1 ${TOKEN_META[step.color].label} de regalo.`;
      s.queue.shift();
    } else if (action.type === 'steal' && step.kind === 'steal') {
      if (!tokenOptions(s, 'steal', actorIndex).includes(action.token)) return { state: s };
      applySteal(s, actorIndex, action.token);
      s.queue.shift();
    } else if (action.type === 'pickColor' && step.kind === 'joker') {
      if (!tokenOptions(s, 'joker', actorIndex).includes(action.color)) return { state: s };
      applyJoker(s, actorIndex, step, action.color);
      s.queue.shift();
    } else if (action.type === 'pickRoyal' && step.kind === 'royal') {
      const idx = s.royals.findIndex(r => r.id === action.id);
      if (idx < 0) return { state: s };
      s.queue.shift();
      applyRoyal(s, actorIndex, idx);
    } else if (action.type === 'discard' && step.kind === 'discard') {
      const k = action.token;
      if (!TOKEN_KEYS.includes(k) || !(p.gems[k] > 0)) return { state: s };
      p.gems[k] -= 1;
      s.bag.push(k);
      s.lastLog += ` Devolvió 1 ${TOKEN_META[k].label} (máximo 10 fichas).`;
    } else {
      return { state: s };
    }
    advance(s, actorIndex);
    return { state: s, sound: s.status === 'finished' ? 'win' : 'gem' };
  }

  // ---- Acciones opcionales ----
  if (action.type === 'useScroll') {
    const { x, y } = action;
    if (p.scrolls <= 0) return { state: s };
    if (s.usedRefill) return { state: s, toast: 'Las Ventajas se usan antes de rellenar la cama.' };
    const g = s.board[y]?.[x];
    if (!g) return { state: s };
    if (g === 'edredon') return { state: s, toast: 'Con una Ventaja no se puede coger un Edredón.' };
    p.scrolls -= 1;
    s.scrollPool += 1;
    p.gems[g] += 1;
    s.board[y][x] = null;
    logStep(s, actorIndex, `Usó 1 Ventaja y cogió 1 ${TOKEN_META[g].label}.`, false);
    return { state: s, sound: 'gem' };
  }

  if (action.type === 'refill') {
    if (!s.bag.length || !hasEmptyBoardCell(s.board)) return { state: s };
    fillBoard(s.board, s.bag);
    s.usedRefill = true;
    giveScroll(s, 1 - actorIndex);
    logStep(s, actorIndex, 'Rellenó la cama (su rival gana 1 Ventaja).', false);
    return { state: s, sound: 'dice' };
  }

  // Solo si de verdad no se puede hacer nada (cama y bolsa vacías).
  if (action.type === 'passTurn') {
    if (canDoMandatory(s, actorIndex) || s.bag.length) return { state: s };
    logStep(s, actorIndex, 'No podía hacer nada y pasó.');
    endTurn(s, actorIndex);
    return { state: s, sound: 'click' };
  }

  // ---- Acción obligatoria ----
  if (action.type === 'reserveCard') {
    const { x, y } = action;
    if (p.reserved.length >= MAX_RESERVED) return { state: s, toast: 'Ya tienes 3 cartas guardadas.' };
    if (s.board[y]?.[x] !== 'edredon') return { state: s };
    let card;
    if ([1, 2, 3].includes(action.deck)) {
      card = s.decks[action.deck][0];
      if (!card) return { state: s };
      s.decks[action.deck].shift();
    } else {
      card = marketCard(s, action.tier, action.index);
      if (!card) return { state: s };
      refillMarket(s, action.tier, action.index);
    }
    s.board[y][x] = null;
    p.gems.edredon += 1;
    p.reserved.push(card);
    logStep(s, actorIndex, `Cogió 1 Edredón y guardó 1 carta${[1, 2, 3].includes(action.deck) ? ' del montón' : ''}.`);
    endTurn(s, actorIndex);
    return { state: s, sound: 'gem' };
  }

  if (action.type === 'takeGems') {
    const coords = action.coords || [];
    if (!isValidLine(coords)) return { state: s };
    const taken = [];
    for (const [x, y] of coords) {
      const g = s.board[y]?.[x];
      if (!g) return { state: s };
      if (g === 'edredon') return { state: s, toast: 'Los Edredones solo se cogen para guardar una carta.' };
      taken.push(g);
    }
    for (const [x, y] of coords) {
      p.gems[s.board[y][x]] += 1;
      s.board[y][x] = null;
    }
    const allSame3 = taken.length === 3 && taken.every(t => t === taken[0]);
    const twoCalor = taken.filter(t => t === 'calor').length === 2;
    logStep(s, actorIndex, `Cogió ${taken.map(g => TOKEN_META[g].label).join(', ')}.`);
    if (allSame3 || twoCalor) {
      giveScroll(s, 1 - actorIndex);
      s.lastLog += ' Su rival gana 1 Ventaja.';
    }
    endTurn(s, actorIndex);
    return { state: s, sound: 'gem' };
  }

  if (action.type === 'buyCard') {
    const { tier, index } = action;
    const card = marketCard(s, tier, index);
    if (!card || !canBuy(p, card)) return { state: s };
    refillMarket(s, tier, index);
    return completeCardPurchase(s, actorIndex, card);
  }

  if (action.type === 'buyReserved') {
    const card = Number.isInteger(action.index) ? p.reserved[action.index] : undefined;
    if (!card || !canBuy(p, card)) return { state: s };
    p.reserved.splice(action.index, 1);
    return completeCardPurchase(s, actorIndex, card);
  }

  return { state: s };
}

// ---------------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------------
let uiSelected = [];
let lastGameUid = null;

const tokenArt = (g) => `assets/arte/manta/ficha-${g}.webp`;
const tokenImg = (g) => `<img src="${tokenArt(g)}" alt="${TOKEN_META[g].label}" />`;

function costText(card) {
  return Object.entries(card.cost).map(([c, n]) => `${n} ${TOKEN_META[c].label}`).join(', ');
}

function renderCard(card, attrs, cls) {
  if (!card) return `<div class="mt-card mt-slot ${cls}"></div>`;
  const joker = card.color === 'joker';
  const bg = joker ? JOKER_BG : TOKEN_META[card.color].bg;
  const ability = joker ? 'joker' : card.ability;
  const gives = joker ? 'Copia el color de una de tus cartas' : `Te da ${card.bonusN} de descuento en ${TOKEN_META[card.color].label}`;
  const title = `${card.name}. ${gives}. Cuesta: ${costText(card)}.${card.pts ? ` ${card.pts} puntos.` : ''}${card.crowns ? ` ${card.crowns} coronas.` : ''}${ability ? ` ${ABILITY_HELP[ability]}` : ''}`;
  return `
    <button type="button" class="mt-card ${joker ? 'is-joker' : ''} ${cls}" style="--card:${bg};" ${attrs} title="${escapeHtml(title)}">
      <img class="art" src="assets/arte/manta/${slug(card.name)}.webp" alt="${escapeHtml(card.name)}" />
      <span class="gives">${joker ? '<i class="joker-dot"></i>' : tokenImg(card.color).repeat(card.bonusN)}</span>
      <b>${card.pts || ''}${card.crowns ? '<i class="crown"></i>'.repeat(card.crowns) : ''}</b>
      ${ability ? `<small>${ABILITY_LABEL[ability]}</small>` : ''}
      <span class="cost">${Object.entries(card.cost).map(([c, n]) => `<em>${n}${tokenImg(c)}</em>`).join('')}</span>
    </button>`;
}

function tokenRow(p, opts = {}) {
  const { clickable = () => false, attr = 'data-tok', showBonus = true } = opts;
  return TOKEN_KEYS.map(g => {
    const have = p.gems[g] || 0;
    const bonus = showBonus && COLORS.includes(g) ? (p.bonus[g] || 0) : 0;
    const on = clickable(g);
    return `<button type="button" class="mt-tok ${have ? '' : 'is-zero'} ${on ? 'is-pick' : ''}" ${on ? `${attr}="${g}"` : 'disabled'}
      title="${TOKEN_META[g].label}: ${have} ficha${have === 1 ? '' : 's'}${bonus ? ` y ${bonus} de descuento fijo` : ''}">
      <i>${tokenImg(g)}</i><span>${have}</span>${bonus ? `<em>+${bonus}</em>` : ''}</button>`;
  }).join('');
}

function statsLine(p) {
  const best = Math.max(...COLORS.map(c => p.colorPts[c]));
  return `<span title="Coronas: con 10 ganas"><i class="crown"></i>${p.crowns}/10</span>
    <span title="Puntos: con 20 ganas">${p.pts}/20 pts</span>
    <span title="Mejor color: con 10 puntos en un color ganas">${best}/10 color</span>
    <span title="Ventajas"><i class="scroll"></i>${p.scrolls}</span>`;
}

export function renderGame(container, s, ctx) {
  if (s.uid && s.uid !== lastGameUid) {
    lastGameUid = s.uid;
    uiSelected = [];
  }

  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const active = s.turn;
  const playing = s.status === 'playing';
  const canAct = playing && (!isOnline || myIndex === active);
  const viewer = isOnline ? myIndex : active;
  const rivalIdx = 1 - viewer;
  const me = s.players[active];
  const mine = s.players[viewer];
  const rival = s.players[rivalIdx];
  const queue = Array.isArray(s.queue) ? s.queue : [];
  const step = playing ? queue[0] : null;
  const isSel = (x, y) => uiSelected.some(([sx, sy]) => sx === x && sy === y);

  uiSelected = uiSelected.filter(([sx, sy]) => Boolean(s.board[sy]?.[sx]));
  if (!canAct || step) uiSelected = [];

  const selTokens = uiSelected.map(([x, y]) => s.board[y][x]);
  const selGold = uiSelected.length === 1 && selTokens[0] === 'edredon';
  const reserveMode = canAct && selGold && me.reserved.length < MAX_RESERVED;
  const canRefill = canAct && !step && s.bag.length > 0 && hasEmptyBoardCell(s.board);
  const mustRefill = canAct && !step && !canDoMandatory(s, active);
  const mustPass = mustRefill && !s.bag.length;
  const canScroll = canAct && !step && me.scrolls > 0 && !s.usedRefill && uiSelected.length === 1 && !selGold;
  const canTake = canAct && !step && uiSelected.length > 0 && !selGold && isValidLine(uiSelected);

  // ---- Qué hay que hacer ahora (frase grande) ----
  const rivalName = escapeHtml(names[1 - active]);
  let title = '';
  let todo = '';
  if (!playing) {
    title = `Gana ${escapeHtml(names[s.winner])}`;
  } else if (!canAct) {
    title = `Turno de ${escapeHtml(names[active])}`;
    todo = 'Espera a que termine su jugada.';
  } else {
    title = isOnline ? 'Tu turno' : `Turno de ${escapeHtml(names[active])}`;
    if (step?.kind === 'joker') todo = 'Tu carta comodín: elige de qué color cuenta.';
    else if (step?.kind === 'token') todo = `Regalo de la carta: toca 1 ${TOKEN_META[step.color].label} brillante en la cama.`;
    else if (step?.kind === 'steal') todo = `Robo: toca 1 ficha de ${rivalName} en su zona.`;
    else if (step?.kind === 'royal') todo = '¡Coronas! Elige 1 Carta Real.';
    else if (step?.kind === 'discard') todo = `Tienes ${totalTokens(me)} fichas: devuelve ${totalTokens(me) - MAX_TOKENS} tocándolas en tu zona (máximo 10).`;
    else if (mustPass) todo = 'No puedes hacer nada este turno: pasa.';
    else if (mustRefill) todo = 'No puedes coger ni comprar nada: rellena la cama primero.';
    else if (selGold && reserveMode) todo = 'Ahora toca la carta o el montón que quieres guardar.';
    else if (selGold) todo = 'Ya tienes 3 cartas guardadas: no puedes coger Edredón.';
    else if (uiSelected.length) todo = canTake ? `Pulsa «Coger ${uiSelected.length}» o añade más fichas en línea.` : 'Esas fichas no están seguidas en línea.';
    else todo = 'Coge fichas de la cama, toca un Edredón para guardar una carta, o compra una carta brillante.';
  }

  const stepIdx = !canAct || step ? -1 : s.usedRefill ? 2 : 0;
  const flow = `
    <ol class="mt-flow">
      <li class="${stepIdx === 0 ? 'on' : ''}"><b>1</b> Ventajas <small>si quieres</small></li>
      <li class="${stepIdx >= 0 && stepIdx <= 1 ? 'on' : ''}"><b>2</b> Rellenar <small>si quieres</small></li>
      <li class="${stepIdx >= 0 ? 'on must' : ''}"><b>3</b> Coger, guardar o comprar <small>obligatorio</small></li>
    </ol>`;

  // ---- Botones de acción y por qué están apagados ----
  const takeWhy = !canAct ? '' : step ? 'Primero resuelve lo de arriba' : selGold ? 'El Edredón es para guardar' : !uiSelected.length ? 'Toca de 1 a 3 fichas seguidas' : !canTake ? 'Deben ir seguidas en línea' : 'Acaba tu turno';
  const scrollWhy = me.scrolls <= 0 ? 'No tienes Ventajas' : s.usedRefill ? 'Solo antes de rellenar' : uiSelected.length !== 1 || selGold ? 'Toca 1 ficha (no Edredón)' : 'Gratis: sigues jugando';
  const refillWhy = !s.bag.length ? 'La bolsa está vacía' : !hasEmptyBoardCell(s.board) ? 'La cama está llena' : `Tu rival gana 1 Ventaja`;
  const actions = playing && canAct ? `
    <div class="mt-actions">
      <button type="button" class="mesa-btn mt-go" id="btn-take-gems" ${canTake ? '' : 'disabled'}>${uiSelected.length > 1 && canTake ? `Coger ${uiSelected.length}` : 'Coger'}<small>${takeWhy}</small></button>
      <button type="button" class="mt-act" id="btn-use-scroll" ${canScroll ? '' : 'disabled'}><i class="scroll"></i>Usar Ventaja<small>${step ? '' : scrollWhy}</small></button>
      <button type="button" class="mt-act ${mustRefill && canRefill ? 'is-hot' : ''}" id="btn-refill" ${canRefill ? '' : 'disabled'}>Rellenar cama<small>${step ? '' : refillWhy}</small></button>
      ${mustPass ? '<button type="button" class="mt-act is-hot" id="btn-pass-manta">Pasar turno<small>No hay nada que hacer</small></button>' : ''}
    </div>` : '';

  // ---- Pirámide ----
  const cardPick = (card) => (canAct && !step && card && (reserveMode || canBuy(me, card)));
  const pyramid = [3, 2, 1].map(tier => {
    const deckN = s.decks?.[tier]?.length || 0;
    const deckOk = reserveMode && deckN > 0;
    return `<div class="mt-row">
      <button type="button" class="mt-deck t${tier}" ${deckOk ? `data-deck="${tier}"` : 'disabled'} title="Montón de nivel ${tier}: ${deckN} cartas${deckOk ? '. Tócalo para guardar la de arriba sin verla.' : ''}">
        <span>Nivel ${tier}</span><b>${deckN}</b></button>
      ${s.market[tier].map((card, i) => {
        const ok = cardPick(card);
        return renderCard(card, `data-card-tier="${tier}" data-card-idx="${i}" ${ok ? '' : 'disabled'}`, ok ? (reserveMode ? 'is-open is-reserve' : 'is-open') : '');
      }).join('')}
    </div>`;
  }).join('');

  // ---- Cartas Reales ----
  const royalPick = canAct && step?.kind === 'royal';
  const royals = `
    <div class="mt-panel mt-royals ${royalPick ? 'is-focus' : ''}">
      <h3>Cartas Reales <small>con 3 y 6 coronas</small></h3>
      <div>${(s.royals || []).map(r => `
        <button type="button" class="mt-royal ${royalPick ? 'is-open' : ''}" ${royalPick ? `data-royal="${r.id}"` : 'disabled'} title="${escapeHtml(r.name)}: ${r.pts} puntos${r.ability ? `. ${ABILITY_HELP[r.ability]}` : ''}">
          <img src="assets/arte/manta/real-${r.id}.webp" alt="${escapeHtml(r.name)}" />
          <b>${r.pts}</b>${r.ability ? `<small>${ABILITY_LABEL[r.ability]}</small>` : ''}
        </button>`).join('') || '<p>Ya no quedan</p>'}</div>
    </div>`;

  // ---- Zona del rival ----
  const stealPick = canAct && step?.kind === 'steal' && viewer === active;
  const stealOpts = stealPick ? tokenOptions(s, 'steal', active) : [];
  const rivalZone = `
    <div class="mt-panel mt-rival ${stealPick ? 'is-focus' : ''}">
      <h3>${escapeHtml(names[rivalIdx])} <small>${totalTokens(rival)} fichas</small></h3>
      <div class="mt-toks">${tokenRow(rival, { clickable: g => stealOpts.includes(g), attr: 'data-steal' })}</div>
      <p class="mt-stats">${statsLine(rival)}</p>
      <p class="mt-backs" title="Cartas guardadas del rival (secretas)">Guardadas: ${(rival.reserved || []).length
        ? (rival.reserved || []).map(() => '<i class="mt-back"></i>').join('') : 'ninguna'}</p>
    </div>`;

  // ---- Mi zona ----
  const discardPick = canAct && step?.kind === 'discard' && viewer === active;
  const jokerPick = canAct && step?.kind === 'joker' && viewer === active;
  const jokerOpts = jokerPick ? tokenOptions(s, 'joker', active) : [];
  const myZone = `
    <div class="mt-panel mt-me ${discardPick || jokerPick ? 'is-focus' : ''}">
      <h3>${isOnline ? 'Tu zona' : `Zona de ${escapeHtml(names[viewer])}`} <small>${totalTokens(mine)}/10 fichas · el número amarillo es tu descuento fijo</small></h3>
      <div class="mt-toks">${tokenRow(mine, { clickable: g => discardPick && mine.gems[g] > 0, attr: 'data-discard' })}</div>
      ${jokerPick ? `<div class="mt-colors">${jokerOpts.map(c => `<button type="button" class="mt-act is-hot" data-color="${c}">${tokenImg(c)} ${TOKEN_META[c].label}</button>`).join('')}</div>` : ''}
      <p class="mt-stats">${statsLine(mine)}</p>
      <div class="mt-reserved"><span>Guardadas (${(mine.reserved || []).length}/3):</span>
        ${(mine.reserved || []).map((card, i) => {
          if (card.hidden) return '<i class="mt-back"></i>';
          const ok = canAct && viewer === active && !step && canBuy(mine, card);
          return renderCard(card, `data-buy-res="${i}" ${ok ? '' : 'disabled'}`, ok ? 'is-open' : '');
        }).join('')}</div>
    </div>`;

  // ---- La cama (tablero) ----
  const tokenPick = canAct && step?.kind === 'token';
  const cellOn = (g) => canAct && g && (!step || (tokenPick && g === step.color));
  const board = `
    <div class="mt-tray ${tokenPick ? 'is-focus' : ''}">
      ${s.board.map((row, y) => row.map((g, x) => `<button type="button" class="gem-cell ${g ? '' : 'empty'} ${isSel(x, y) ? 'is-on' : ''} ${tokenPick && g === step.color ? 'is-pick' : ''}" data-gx="${x}" data-gy="${y}"
        ${cellOn(g) ? '' : 'disabled'} title="${g ? TOKEN_META[g].label : 'Hueco'}">${g ? tokenImg(g) : ''}</button>`).join('')).join('')}
    </div>
    <p class="mt-bag"><span title="Fichas en la bolsa: vuelven a la cama al rellenar">Bolsa: <b>${s.bag.length}</b></span>
      <span title="Ventajas libres">Ventajas libres: <b>${s.scrollPool}</b></span></p>`;

  container.innerHTML = `
    <div class="mesa mt-mesa">
      ${restartButton('btn-restart-manta')}
      ${[viewer, 1 - viewer].map((pi, i) => playerSign(`mt-sign p${pi} ${i ? 'is-rival' : 'is-me'}`, names[pi], s.players[pi].pts, playing && pi === active,
        `<i class="crown" title="Coronas"></i><b>${s.players[pi].crowns}</b>`)).join('')}
      <div class="mt-turn ${canAct ? 'is-mine' : ''}">
        <h2>${title}</h2>
        ${playing ? `<p>${todo}</p>${canAct && !step ? flow : ''}` : ''}
      </div>
      ${board}
      ${actions}
      <div class="mt-pyr">${pyramid}</div>
      ${royals}
      ${rivalZone}
      <p class="mt-log"><b>Última jugada${Number.isInteger(s.lastActor) ? ` de ${escapeHtml(names[s.lastActor])}` : ''}:</b> ${escapeHtml(s.lastLog || '')}</p>
      ${myZone}
      ${playing ? '' : endCard(`Gana ${names[s.winner]}`, [escapeHtml(s.winReason)], 'btn-play-again', 'Revancha')}
    </div>
  `;

  const rerender = () => renderGame(container, s, ctx);
  container.querySelector('#btn-restart-manta')?.addEventListener('click', () => { uiSelected = []; restart(); });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => { uiSelected = []; restart(); });

  container.querySelectorAll('[data-gx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const x = Number(btn.dataset.gx), y = Number(btn.dataset.gy);
      if (tokenPick) { dispatch({ type: 'pickToken', x, y }); return; }
      const tok = s.board[y]?.[x];
      const idx = uiSelected.findIndex(([sx, sy]) => sx === x && sy === y);
      if (idx >= 0) {
        uiSelected.splice(idx, 1);
      } else if (tok === 'edredon') {
        uiSelected = [[x, y]];
      } else {
        const base = selGold ? [] : uiSelected;
        const next = [...base, [x, y]];
        uiSelected = next.length <= 3 && isValidLine(next) ? next : [[x, y]];
      }
      rerender();
    });
  });

  container.querySelector('#btn-take-gems')?.addEventListener('click', () => {
    if (!canTake) return;
    const coords = [...uiSelected];
    uiSelected = [];
    dispatch({ type: 'takeGems', coords });
  });
  container.querySelector('#btn-use-scroll')?.addEventListener('click', () => {
    if (!canScroll) return;
    const [x, y] = uiSelected[0];
    uiSelected = [];
    dispatch({ type: 'useScroll', x, y });
  });
  container.querySelector('#btn-refill')?.addEventListener('click', () => { uiSelected = []; dispatch({ type: 'refill' }); });
  container.querySelector('#btn-pass-manta')?.addEventListener('click', () => { uiSelected = []; dispatch({ type: 'passTurn' }); });

  container.querySelectorAll('[data-card-tier]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tier = Number(btn.dataset.cardTier);
      const index = Number(btn.dataset.cardIdx);
      if (reserveMode) {
        const [x, y] = uiSelected[0];
        uiSelected = [];
        dispatch({ type: 'reserveCard', x, y, tier, index });
      } else {
        uiSelected = [];
        dispatch({ type: 'buyCard', tier, index });
      }
    });
  });
  container.querySelectorAll('[data-deck]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!reserveMode) return;
      const [x, y] = uiSelected[0];
      uiSelected = [];
      dispatch({ type: 'reserveCard', x, y, deck: Number(btn.dataset.deck) });
    });
  });
  container.querySelectorAll('[data-buy-res]').forEach(btn => {
    btn.addEventListener('click', () => { uiSelected = []; dispatch({ type: 'buyReserved', index: Number(btn.dataset.buyRes) }); });
  });
  container.querySelectorAll('[data-royal]').forEach(btn => {
    btn.addEventListener('click', () => dispatch({ type: 'pickRoyal', id: btn.dataset.royal }));
  });
  container.querySelectorAll('[data-steal]').forEach(btn => {
    btn.addEventListener('click', () => dispatch({ type: 'steal', token: btn.dataset.steal }));
  });
  container.querySelectorAll('[data-discard]').forEach(btn => {
    btn.addEventListener('click', () => dispatch({ type: 'discard', token: btn.dataset.discard }));
  });
  container.querySelectorAll('[data-color]').forEach(btn => {
    btn.addEventListener('click', () => dispatch({ type: 'pickColor', color: btn.dataset.color }));
  });
}
