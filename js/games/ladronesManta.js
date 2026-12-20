// Ladrones de Manta — Reglas oficiales completas de Splendor Duel (cero emojis)
// Meta: 20 puntos, 10 coronas o 10 puntos en un mismo color.
// Incluye: Reserva de cartas con Edredón comodín (máx 3), 3 Ventajas (Pergaminos), 4 Cartas Reales (a 3 y 6 coronas) y habilidades.
import { escapeHtml, uid } from '../utils.js?v=17';

const COLORS = ['red', 'blue', 'green', 'white', 'black'];
const TOKEN_META = {
  red:     { label: 'Esquina',  bg: '#cb5f2f', text: '#fff' },
  blue:    { label: 'Almohada', bg: '#2748a8', text: '#fff' },
  green:   { label: 'Calcetín', bg: '#45a957', text: '#fff' },
  white:   { label: 'Sábana',   bg: '#e7e8ee', text: '#1b1f2a' },
  black:   { label: 'Pijama',   bg: '#2b2d3c', text: '#fff' },
  calor:   { label: 'Calor',    bg: '#ee6d5c', text: '#fff' },
  edredon: { label: 'Edredón',  bg: '#f4d150', text: '#1b1f2a' },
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
    const card = s.market[tier]?.[index];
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
    const card = s.market[tier]?.[index];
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

  const renderPlayer = (pIdx) => {
    const pl = s.players[pIdx];
    const isActive = pIdx === active && s.status === 'playing';
    const isViewer = pIdx === viewer;
    return `
      <div class="panel" style="padding:14px 16px;${isActive ? 'border:2px solid var(--ink);' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
          <strong style="font-size:0.98rem;">${escapeHtml(names[pIdx])}</strong>
          <div style="display:flex;gap:10px;font-size:0.78rem;font-weight:800;">
            <span>${pl.pts}/20 pts</span>
            <span style="color:#9a6e04;">${pl.crowns}/10 cor</span>
            <span style="color:var(--cobalt);">${pl.scrolls} vent</span>
          </div>
        </div>
        <div class="gem-counts">
          ${Object.keys(TOKEN_META).map(g => {
            const have = pl.gems[g] || 0;
            const bonus = pl.bonus[g] || 0;
            if (!have && !bonus) return '';
            const m = TOKEN_META[g];
            return `<span class="gem-count-pill">
              <span style="width:10px;height:10px;border-radius:50%;background:${m.bg};display:inline-block;"></span>
              ${m.label}: ${have}${bonus ? ` (+${bonus})` : ''}
            </span>`;
          }).join('') || `<span style="font-size:0.8rem;color:var(--muted);">Sin fichas todavía</span>`}
        </div>
        ${pl.reserved?.length ? `
          <div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border);display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
            <span style="font-size:0.72rem;font-weight:800;color:var(--muted);">Reservadas (${pl.reserved.length}/3):</span>
            ${pl.reserved.map((rc, ri) => {
              if (rc.hidden || !isViewer) {
                return `<span class="badge">Nivel ${rc.tier} oculta</span>`;
              }
              const okBuy = canAct && pIdx === active && canAfford(pl, rc);
              return `<button type="button" class="mini-btn" style="${okBuy ? 'border-color:var(--cobalt);background:#e8eefc;' : ''}"
                data-buy-res="${ri}" ${okBuy ? '' : 'disabled'}
                title="${Object.entries(rc.cost).map(([c, a]) => `${a} ${TOKEN_META[c].label}`).join(', ')}">
                ${escapeHtml(rc.name)} (${rc.pts}pt${rc.crowns ? `/${rc.crowns}c` : ''})
              </button>`;
            }).join('')}
          </div>
        ` : ''}
      </div>
    `;
  };

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-header">
        <div class="game-status-line">${escapeHtml(s.lastLog)}</div>
        <div class="player-chips">
          <span class="badge time">Reales restantes: ${s.nobles.length}</span>
          <button type="button" class="ghost-btn" id="btn-restart-manta">Reiniciar</button>
        </div>
      </div>

      ${s.status === 'finished' ? `
        <div class="end-banner">
          <div>
            <h3>Victoria de ${escapeHtml(names[s.winner])}</h3>
            <p>${escapeHtml(s.winReason)}</p>
          </div>
          <button type="button" class="primary-btn" id="btn-play-again">Revancha</button>
        </div>
      ` : ''}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        ${renderPlayer(0)}
        ${renderPlayer(1)}
      </div>

      <div class="gem-layout">
        <div class="panel">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h3 style="margin:0;">Cama 5x5</h3>
            <span style="font-size:0.78rem;color:var(--muted);font-weight:700;">Bolsa: ${s.bag.length}</span>
          </div>
          <div class="gem-board">
            ${s.board.map((row, y) => row.map((g, x) => {
              const m = g ? TOKEN_META[g] : null;
              return `<button type="button" class="gem-cell ${g ? '' : 'empty'} ${isSel(x, y) ? 'selected' : ''}"
                data-gx="${x}" data-gy="${y}"
                style="${m ? `background:${m.bg};color:${m.text};font-size:0.62rem;font-weight:800;` : ''}"
                ${(!g || !canAct) ? 'disabled' : ''} title="${m ? m.label : ''}">
                ${m ? m.label.slice(0, 3).toUpperCase() : ''}
              </button>`;
            }).join('')).join('')}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
            ${selectedSingleEdredon ? `
              <div style="font-size:0.8rem;font-weight:700;background:#fff4cc;color:#7a5600;padding:10px 12px;border-radius:12px;">
                ${canReserveMode
                  ? 'Edredón seleccionado: pulsa cualquier carta a la derecha para reservarla y llevarte el Edredón.'
                  : 'Ya tienes 3 cartas reservadas o 10 fichas en mano.'}
              </div>
            ` : `
              <button type="button" class="primary-btn" id="btn-take-gems" ${(!canAct || uiSelected.length === 0) ? 'disabled' : ''}>
                Coger fichas (${uiSelected.length}/3)
              </button>
            `}
            ${canAct && me.scrolls > 0 && uiSelected.length === 1 && !selectedSingleEdredon ? `
              <button type="button" class="teal-btn" id="btn-use-scroll">Usar 1 Ventaja (no gasta turno)</button>
            ` : ''}
            <button type="button" class="secondary-btn" id="btn-refill" ${canRefill ? '' : 'disabled'}>
              Rellenar tablero
            </button>
            ${totalTokens(me) >= 10 && canAct ? `
              <button type="button" class="ghost-btn" id="btn-pass-manta">Soltar 1 ficha y pasar</button>
            ` : ''}
          </div>
        </div>

        <div class="panel">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
            <h3 style="margin:0;">Jugadas nocturnas</h3>
            ${canReserveMode ? `<span class="badge time">Modo reserva con Edredón activo</span>` : ''}
          </div>
          ${[3, 2, 1].map(tier => `
            <div style="margin-bottom:6px;font-size:0.76rem;color:var(--muted);font-weight:800;">Nivel ${tier}</div>
            <div class="cards-row">
              ${s.market[tier].map((card, i) => {
                const okBuy = canAct && !canReserveMode && canAfford(me, card);
                const okRes = canReserveMode;
                const enabled = okBuy || okRes;
                const cm = TOKEN_META[card.color];
                return `
                  <button type="button" class="jewel-card ${okBuy ? 'affordable' : ''} ${okRes ? 'reservable' : ''}"
                    data-card-tier="${tier}" data-card-idx="${i}" ${enabled ? '' : 'disabled'}>
                    <div class="jewel-card-head">
                      <span style="width:12px;height:12px;border-radius:50%;background:${cm.bg};display:inline-block;"></span>
                      <span style="font-size:0.76rem;">${card.pts ? `${card.pts} pt` : ''} ${card.crowns ? `${card.crowns} cor` : ''}</span>
                    </div>
                    <div style="font-size:0.76rem;font-weight:700;text-align:left;color:var(--ink);">${escapeHtml(card.name)}</div>
                    ${okRes
                      ? `<div style="font-size:0.66rem;font-weight:800;color:#9a6e04;text-align:left;">Reservar + Edredón</div>`
                      : card.ability
                        ? `<div style="font-size:0.66rem;font-weight:800;color:var(--cobalt);text-align:left;">${ABILITY_LABEL[card.ability]}</div>`
                        : ''}
                    <div class="cost-pills">
                      ${Object.entries(card.cost).map(([c, amt]) => `
                        <span class="cost-pill" style="background:${TOKEN_META[c].bg};color:${TOKEN_META[c].text};">${amt} ${TOKEN_META[c].label.slice(0,3)}</span>
                      `).join('')}
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          `).join('')}
        </div>
      </div>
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
