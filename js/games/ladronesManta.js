// Ladrones de Manta — Reglas oficiales completas de Splendor Duel (cero emojis)
// Meta: 20 puntos, 10 coronas o 10 puntos en un mismo color.
// Incluye: Reserva de cartas con Edredón comodín (máx 3), 3 Ventajas (Pergaminos), 4 Cartas Reales (a 3 y 6 coronas) y habilidades.
import { playerSign, restartButton, endCard, mesaButton, linkButton } from '../mesa.js';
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

const NOBLES_TEMPLATE = [
  { id: 'n1', name: 'Reina del Edredón', pts: 3, ability: 'extraTurn', desc: '3 pts + turno extra' },
  { id: 'n2', name: 'Barón del Cojín',   pts: 2, ability: 'scroll',    desc: '2 pts + 1 ventaja' },
  { id: 'n3', name: 'Duque de la Siesta',pts: 2, ability: 'none',      desc: '2 pts' },
  { id: 'n4', name: 'Dama de la Manta',  pts: 2, ability: 'none',      desc: '2 pts' },
];

const CARD_NAMES = {
  1: ['Estirar pierna', 'Girar almohada', 'Tirar borde', 'Frío táctico', 'Media esquina', 'Pie fuera', 'Cojín extra', 'Vuelta rápida'],
  2: ['Robar sábana', 'Modo croqueta', 'Robo nocturno', 'Doble almohada', 'Calor robado', 'Codo en medio', 'Lado bueno', 'Manta larga'],
  3: ['Fortaleza total', 'Noche polar', 'Rey de la cama', 'Edredón eterno', 'Cama entera', 'Robo maestro', 'Imperio tibio', 'Colchón VIP'],
};

const ABILITY_LABEL = {
  extraTurn: 'Turno extra',
  scroll: '+1 Ventaja',
  steal: 'Roba 1 ficha',
};

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeBag() {
  return shuffle([
    'red','red','red','red',
    'blue','blue','blue','blue',
    'green','green','green','green',
    'white','white','white','white',
    'black','black','black','black',
    'calor','calor',
    'edredon','edredon','edredon',
  ]);
}

function fillBoard(board, bag) {
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      if (!board[y][x] && bag.length > 0) board[y][x] = bag.pop();
    }
  }
}

export function hasEmptyBoardCell(board) {
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      if (!board[y][x]) return true;
    }
  }
  return false;
}

function makeCard(tier, id) {
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  const name = CARD_NAMES[tier][(id * 3 + tier) % CARD_NAMES[tier].length];
  const cost = {};
  const others = shuffle(COLORS.filter(c => c !== color));
  let ability = null;
  const roll = Math.random();
  if (roll < 0.22) ability = 'extraTurn';
  else if (roll < 0.40) ability = 'scroll';
  else if (roll < 0.55) ability = 'steal';

  if (tier === 1) {
    cost[others[0]] = 1 + Math.floor(Math.random() * 2);
    cost[others[1]] = 1;
    if (Math.random() < 0.4) cost.calor = 1;
    return { id, tier, color, name, pts: Math.random() < 0.35 ? 1 : 0, crowns: Math.random() < 0.25 ? 1 : 0, ability, cost };
  }
  if (tier === 2) {
    cost[others[0]] = 2 + Math.floor(Math.random() * 2);
    cost[others[1]] = 2;
    if (Math.random() < 0.5) cost.calor = 1;
    return { id, tier, color, name, pts: 1 + Math.floor(Math.random() * 3), crowns: Math.random() < 0.5 ? 1 : 0, ability, cost };
  }
  cost[others[0]] = 3;
  cost[others[1]] = 2 + Math.floor(Math.random() * 2);
  cost[others[2]] = 2;
  return { id, tier, color, name, pts: 3 + Math.floor(Math.random() * 3), crowns: Math.random() < 0.65 ? 2 : 1, ability, cost };
}

function emptyTokens() {
  return { red: 0, blue: 0, green: 0, white: 0, black: 0, calor: 0, edredon: 0 };
}
function emptyBonus() {
  return { red: 0, blue: 0, green: 0, white: 0, black: 0 };
}

export function createInitialState() {
  const bag = makeBag();
  const board = Array.from({ length: 5 }, () => Array(5).fill(null));
  fillBoard(board, bag);
  let cid = 1;
  return {
    uid: uid(),
    game: 'ladronesManta',
    bag,
    board,
    nobles: [...NOBLES_TEMPLATE],
    scrollPool: 2, // 1 starts with P1 (second player)
    market: {
      1: Array.from({ length: 4 }, () => makeCard(1, cid++)),
      2: Array.from({ length: 4 }, () => makeCard(2, cid++)),
      3: Array.from({ length: 4 }, () => makeCard(3, cid++)),
    },
    nextCardId: cid,
    turn: 0,
    players: [
      { gems: emptyTokens(), bonus: emptyBonus(), reserved: [], pts: 0, colorPts: emptyBonus(), crowns: 0, scrolls: 0, noblesClaimed: 0 },
      { gems: emptyTokens(), bonus: emptyBonus(), reserved: [], pts: 0, colorPts: emptyBonus(), crowns: 0, scrolls: 1, noblesClaimed: 0 },
    ],
    status: 'playing',
    winner: null,
    winReason: '',
    lastLog: 'Meta oficial: 20 puntos, 10 coronas o 10 puntos en un color.',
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

function checkWinner(s, pIdx) {
  const p = s.players[pIdx];
  if (p.pts >= 20) {
    s.status = 'finished'; s.winner = pIdx;
    s.winReason = 'Alcanzó 20 puntos de comodidad.';
    return true;
  }
  if (p.crowns >= 10) {
    s.status = 'finished'; s.winner = pIdx;
    s.winReason = 'Reunió 10 coronas de la cama.';
    return true;
  }
  if (Math.max(...COLORS.map(c => p.colorPts[c])) >= 10) {
    s.status = 'finished'; s.winner = pIdx;
    s.winReason = 'Consiguió 10 puntos en una sola categoría.';
    return true;
  }
  return false;
}

export function totalTokens(p) {
  return Object.values(p.gems).reduce((a, b) => a + b, 0);
}

function completeCardPurchase(s, actorIndex, card) {
  const p = s.players[actorIndex];
  const other = s.players[1 - actorIndex];

  payCard(p, card, s.bag);
  p.bonus[card.color] += 1;
  p.pts += card.pts;
  p.colorPts[card.color] += card.pts;
  p.crowns += card.crowns;

  let extraTurn = false;
  const notes = [];
  if (card.ability === 'extraTurn') { extraTurn = true; notes.push('turno extra'); }
  if (card.ability === 'scroll') { giveScroll(s, actorIndex); notes.push('+1 Ventaja'); }
  if (card.ability === 'steal') {
    const stealKey = Object.keys(other.gems).find(k => k !== 'edredon' && other.gems[k] > 0);
    if (stealKey && totalTokens(p) < 10) {
      other.gems[stealKey] -= 1;
      p.gems[stealKey] += 1;
      notes.push(`robó 1 ${TOKEN_META[stealKey].label}`);
    }
  }

  if (((p.crowns >= 3 && p.noblesClaimed === 0) || (p.crowns >= 6 && p.noblesClaimed === 1)) && s.nobles.length > 0) {
    const noble = s.nobles.shift();
    p.pts += noble.pts;
    p.noblesClaimed += 1;
    notes.push(`Carta Real "${noble.name}" (+${noble.pts} pts)`);
    if (noble.ability === 'extraTurn') extraTurn = true;
    if (noble.ability === 'scroll') giveScroll(s, actorIndex);
  }

  s.lastLog = `Jugó "${card.name}" (+${card.pts} pts${card.crowns ? `, +${card.crowns} cor` : ''}${notes.length ? `, ${notes.join(', ')}` : ''}).`;
  if (checkWinner(s, actorIndex)) return { state: s, sound: 'win' };
  if (!extraTurn) s.turn = 1 - actorIndex;
  return { state: s, sound: 'place' };
}

const marketCard = (s, tier, index) =>
  [1, 2, 3].includes(tier) && Number.isInteger(index) ? s.market[tier][index] : undefined;

export const getActor = (s) => s.turn;

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);

  if (action.type === 'toggleRules') {
    s.showRules = !s.showRules;
    return { state: s, sound: 'click' };
  }

  if (s.status !== 'playing' || actorIndex !== s.turn) return { state: s };
  const p = s.players[actorIndex];

  if (action.type === 'useScroll') {
    const { x, y } = action;
    if (p.scrolls <= 0) return { state: s };
    const g = s.board[y]?.[x];
    if (!g || g === 'edredon') return { state: s, toast: 'Con una Ventaja no se puede coger Edredón.' };
    if (totalTokens(p) >= 10) return { state: s, toast: 'Máximo 10 fichas en mano.' };
    p.scrolls -= 1;
    s.scrollPool += 1;
    p.gems[g] += 1;
    s.board[y][x] = null;
    s.lastLog = `Usó 1 Ventaja para coger ${TOKEN_META[g].label} (no gasta turno).`;
    return { state: s, sound: 'gem' };
  }

  if (action.type === 'refill') {
    if (!s.bag.length || !hasEmptyBoardCell(s.board)) return { state: s };
    s.bag = shuffle(s.bag);
    fillBoard(s.board, s.bag);
    giveScroll(s, 1 - actorIndex);
    s.lastLog = 'Tablero rellenado. Tu pareja recibe 1 Ventaja.';
    return { state: s, sound: 'dice' };
  }

  if (action.type === 'passTurn') {
    const firstHave = Object.keys(p.gems).find(k => p.gems[k] > 0);
    if (firstHave) {
      p.gems[firstHave] -= 1;
      s.bag.push(firstHave);
      s.lastLog = `Soltó 1 ${TOKEN_META[firstHave].label} a la bolsa y pasó turno.`;
    } else {
      s.lastLog = 'Pasó turno.';
    }
    s.turn = 1 - actorIndex;
    return { state: s, sound: 'click' };
  }

  if (action.type === 'reserveCard') {
    const { x, y, tier, index } = action;
    if (p.reserved.length >= 3) return { state: s, toast: 'Máximo 3 cartas reservadas.' };
    if (totalTokens(p) >= 10) return { state: s, toast: 'Máximo 10 fichas en mano.' };
    if (s.board[y]?.[x] !== 'edredon') return { state: s };
    const card = marketCard(s, tier, index);
    if (!card) return { state: s };

    s.board[y][x] = null;
    p.gems.edredon += 1;
    p.reserved.push(card);
    s.market[tier][index] = makeCard(tier, s.nextCardId++);
    s.lastLog = 'Cogió 1 Edredón comodín y reservó 1 jugada nocturna.';
    s.turn = 1 - actorIndex;
    return { state: s, sound: 'gem' };
  }

  if (action.type === 'takeGems') {
    const coords = action.coords || [];
    if (!isValidLine(coords)) return { state: s };
    const taken = [];
    for (const [x, y] of coords) {
      const g = s.board[y]?.[x];
      if (!g) return { state: s };
      if (g === 'edredon') {
        return { state: s, toast: 'Para coger un Edredón comodín, selecciónalo y pulsa una carta para reservarla.' };
      }
      taken.push(g);
    }
    if (totalTokens(p) + taken.length > 10) return { state: s, toast: 'Máximo 10 fichas en mano.' };
    for (const [x, y] of coords) {
      p.gems[s.board[y][x]] += 1;
      s.board[y][x] = null;
    }

    const allSame3 = taken.length === 3 && taken[0] === taken[1] && taken[1] === taken[2];
    const twoCalor = taken.filter(t => t === 'calor').length >= 2;
    let msg = `Cogió: ${taken.map(g => TOKEN_META[g].label).join(', ')}.`;
    if (allSame3 || twoCalor) {
      giveScroll(s, 1 - actorIndex);
      msg += ' El rival recibe 1 Ventaja.';
    }
    s.lastLog = msg;
    s.turn = 1 - actorIndex;
    return { state: s, sound: 'gem' };
  }

  if (action.type === 'buyCard') {
    const { tier, index } = action;
    const card = marketCard(s, tier, index);
    if (!card || !canAfford(p, card)) return { state: s };
    s.market[tier][index] = makeCard(tier, s.nextCardId++);
    return completeCardPurchase(s, actorIndex, card);
  }

  if (action.type === 'buyReserved') {
    const { index } = action;
    const card = p.reserved?.[index];
    if (!card || !canAfford(p, card)) return { state: s };
    p.reserved.splice(index, 1);
    return completeCardPurchase(s, actorIndex, card);
  }

  return { state: s };
}

let uiSelected = [];
let lastGameUid = null;

const tokenArt = (g) => `assets/arte/manta/ficha-${g}.webp`;

export function renderGame(container, s, ctx) {
  if (s.uid && s.uid !== lastGameUid) {
    lastGameUid = s.uid;
    uiSelected = [];
  }

  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const active = s.turn;
  const canAct = s.status === 'playing' && (!isOnline || myIndex === active);
  const viewer = isOnline ? myIndex : active;
  const me = s.players[active];
  const isSel = (x, y) => uiSelected.some(([sx, sy]) => sx === x && sy === y);

  // Drop stale selections if board cell became empty
  uiSelected = uiSelected.filter(([sx, sy]) => Boolean(s.board[sy]?.[sx]));

  const selectedSingleEdredon =
    canAct &&
    uiSelected.length === 1 &&
    s.board[uiSelected[0][1]]?.[uiSelected[0][0]] === 'edredon';
  const canReserveMode = selectedSingleEdredon && me.reserved.length < 3 && totalTokens(me) < 10;
  const canRefill = canAct && s.bag.length > 0 && hasEmptyBoardCell(s.board);

  const playing = s.status === 'playing';
  const mine = s.players[viewer];
  const renderCard = (card, attrs, cls) => `
    <button type="button" class="mt-card ${cls}" style="--card:${TOKEN_META[card.color].bg};" ${attrs}
      title="${escapeHtml(card.name)}: te da ${TOKEN_META[card.color].label}${card.ability ? ` · ${ABILITY_LABEL[card.ability]}` : ''}">
      <img class="art" src="assets/arte/manta/${slug(card.name)}.webp" alt="${escapeHtml(card.name)}" />
      <img class="gives" src="${tokenArt(card.color)}" alt="Da ${TOKEN_META[card.color].label}" />
      <b>${card.pts || ''}${card.crowns ? '<i class="crown"></i>'.repeat(card.crowns) : ''}</b>
      ${card.ability ? `<small>${ABILITY_LABEL[card.ability]}</small>` : ''}
      <span>${Object.entries(card.cost).map(([c, n]) => `${n}<img src="${tokenArt(c)}" alt="${TOKEN_META[c].label}" />`).join('')}</span>
    </button>`;

  container.innerHTML = `
    <div class="mesa">
      ${restartButton('btn-restart-manta')}
      ${[viewer, 1 - viewer].map((p, i) => playerSign(`mt-sign p${p} ${i ? 'is-rival' : 'is-me'}`, names[p], s.players[p].pts, playing && p === active,
        `<i class="crown" title="Coronas: ganas con 10"></i><b>${s.players[p].crowns}</b>${s.players[p].scrolls ? `<i class="scroll" title="Ventajas"></i><b>${s.players[p].scrolls}</b>` : ''}`)).join('')}
      <p class="mesa-hint mt-hint">${!canAct ? (playing ? `Juega ${escapeHtml(names[active])}` : '') : canReserveMode ? 'Elige la carta que quieres guardar'
        : selectedSingleEdredon ? 'No te caben más cartas o fichas' : uiSelected.length ? 'Hasta 3 fichas en línea' : 'Coge fichas o compra una carta iluminada'}<small>Gana quien llegue a 20 puntos</small></p>

      <div class="mt-tray">
        ${s.board.map((row, y) => row.map((g, x) => `<button type="button" class="gem-cell ${g ? '' : 'empty'} ${isSel(x, y) ? 'is-on' : ''}" data-gx="${x}" data-gy="${y}"
          ${!g || !canAct ? 'disabled' : ''} title="${g ? TOKEN_META[g].label : ''}">${g ? `<img src="${tokenArt(g)}" alt="${TOKEN_META[g].label}" />` : ''}</button>`).join('')).join('')}
      </div>

      <div class="mt-cards">
        ${[3, 2, 1].map(tier => s.market[tier].map((card, i) => {
          const ok = canReserveMode || (canAct && canAfford(me, card));
          return renderCard(card, `data-card-tier="${tier}" data-card-idx="${i}" ${ok ? '' : 'disabled'}`, ok ? 'is-open' : '');
        }).join('')).join('')}
      </div>

      <div class="mt-mine">
        ${Object.keys(TOKEN_META).map(g => {
          const have = mine.gems[g] || 0, bonus = mine.bonus[g] || 0;
          return have || bonus ? `<span title="${TOKEN_META[g].label}"><i><img src="${tokenArt(g)}" alt="${TOKEN_META[g].label}" /></i>${have}${bonus ? `<em title="Descuento fijo">+${bonus}</em>` : ''}</span>` : '';
        }).join('') || '<small>Aquí verás tus fichas</small>'}
      </div>
      <div class="mt-reserved">
        ${(mine.reserved || []).filter(c => !c.hidden).map((card, i) => {
          const ok = canAct && viewer === active && canAfford(mine, card);
          return renderCard(card, `data-buy-res="${i}" ${ok ? '' : 'disabled'}`, ok ? 'is-open' : '');
        }).join('')}
      </div>

      ${playing ? `
        ${mesaButton('btn-take-gems', uiSelected.length > 1 ? `Coger ${uiSelected.length}` : 'Coger', canAct && uiSelected.length > 0 && !selectedSingleEdredon, 'mt-go')}
        <div class="mt-extra">
          ${linkButton('btn-refill', 'Rellenar', canRefill)}
          ${canAct && me.scrolls > 0 && uiSelected.length === 1 && !selectedSingleEdredon ? linkButton('btn-use-scroll', 'Usar ventaja') : ''}
          ${canAct && totalTokens(me) >= 10 ? linkButton('btn-pass-manta', 'Soltar 1 y pasar') : ''}
        </div>` : endCard(`Gana ${names[s.winner]}`, [escapeHtml(s.winReason)], 'btn-play-again', 'Revancha')}
    </div>
  `;

  container.querySelector('#btn-restart-manta')?.addEventListener('click', () => { uiSelected = []; restart(); });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => { uiSelected = []; restart(); });

  container.querySelectorAll('[data-gx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const x = Number(btn.dataset.gx), y = Number(btn.dataset.gy);
      const tok = s.board[y]?.[x];
      const idx = uiSelected.findIndex(([sx, sy]) => sx === x && sy === y);
      if (idx >= 0) {
        uiSelected.splice(idx, 1);
      } else if (tok === 'edredon') {
        uiSelected = [[x, y]];
      } else {
        const hadEdredon = uiSelected.some(([sx, sy]) => s.board[sy]?.[sx] === 'edredon');
        const base = hadEdredon ? [] : uiSelected;
        const next = [...base, [x, y]];
        uiSelected = next.length <= 3 && isValidLine(next) ? next : [[x, y]];
      }
      renderGame(container, s, ctx);
    });
  });

  container.querySelector('#btn-take-gems')?.addEventListener('click', () => {
    if (!uiSelected.length) return;
    const coords = [...uiSelected];
    uiSelected = [];
    dispatch({ type: 'takeGems', coords });
  });

  container.querySelector('#btn-use-scroll')?.addEventListener('click', () => {
    if (uiSelected.length !== 1) return;
    const [x, y] = uiSelected[0];
    uiSelected = [];
    dispatch({ type: 'useScroll', x, y });
  });

  container.querySelector('#btn-refill')?.addEventListener('click', () => {
    uiSelected = [];
    dispatch({ type: 'refill' });
  });

  container.querySelector('#btn-pass-manta')?.addEventListener('click', () => {
    uiSelected = [];
    dispatch({ type: 'passTurn' });
  });

  container.querySelectorAll('[data-card-tier]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tier = Number(btn.dataset.cardTier);
      const index = Number(btn.dataset.cardIdx);
      if (canReserveMode && uiSelected.length === 1) {
        const [x, y] = uiSelected[0];
        uiSelected = [];
        dispatch({ type: 'reserveCard', x, y, tier, index });
      } else {
        uiSelected = [];
        dispatch({ type: 'buyCard', tier, index });
      }
    });
  });

  container.querySelectorAll('[data-buy-res]').forEach(btn => {
    btn.addEventListener('click', () => {
      uiSelected = [];
      dispatch({ type: 'buyReserved', index: Number(btn.dataset.buyRes) });
    });
  });
}
