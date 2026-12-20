// Oro de los Andes — Reglas oficiales completas de Jaipur (Perú: 55 cartas, 3 Llamas iniciales, límite 7, bonus 3/4/5+, mejor de 3 rondas)
import { escapeHtml, uid } from '../utils.js?v=18';

export const GOODS_ORDER = ['oro', 'esmeralda', 'plata', 'poncho', 'cacao', 'cafe'];
export const ALL_TYPES = [...GOODS_ORDER, 'llama'];

export const ITEM_META = {
  oro:       { label: 'Oro Inca',   short: 'Oro',   count: 6,  minSell: 2, bg: '#f4c531', text: '#1b1f2a', expensive: true,  img: 'assets/andes-oro.jpg' },
  esmeralda: { label: 'Esmeralda',  short: 'Esm',   count: 6,  minSell: 2, bg: '#2e9e64', text: '#ffffff', expensive: true,  img: 'assets/andes-esmeralda.jpg' },
  plata:     { label: 'Plata',      short: 'Pla',   count: 6,  minSell: 2, bg: '#8ea0b2', text: '#ffffff', expensive: true,  img: 'assets/andes-plata.jpg' },
  poncho:    { label: 'Poncho',     short: 'Pon',   count: 8,  minSell: 1, bg: '#c94b4b', text: '#ffffff', expensive: false, img: 'assets/andes-poncho.jpg' },
  cacao:     { label: 'Cacao',      short: 'Cac',   count: 8,  minSell: 1, bg: '#8f5a38', text: '#ffffff', expensive: false, img: 'assets/andes-cacao.jpg' },
  cafe:      { label: 'Café',       short: 'Caf',   count: 10, minSell: 1, bg: '#4c4a6b', text: '#ffffff', expensive: false, img: 'assets/andes-cafe.jpg' },
  llama:     { label: 'Llama',      short: 'Lla',   count: 11, minSell: 0, bg: '#e07a32', text: '#ffffff', expensive: false, img: 'assets/andes-llama.jpg' },
};

// Valores oficiales de Jaipur (tope = final del array para hacer .pop())
function makeTokenStacks() {
  return {
    oro:       [5, 5, 5, 7, 7],
    esmeralda: [5, 5, 5, 6, 6],
    plata:     [5, 5, 5, 5, 5],
    poncho:    [1, 1, 2, 2, 3, 3, 5],
    cacao:     [1, 1, 2, 2, 3, 3, 5],
    cafe:      [1, 1, 1, 1, 1, 1, 2, 3, 4],
  };
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeBonusStacks() {
  return {
    3: shuffle([1, 1, 2, 2, 2, 3, 3]),
    4: shuffle([4, 4, 5, 5, 6, 6]),
    5: shuffle([8, 8, 9, 10, 10]),
  };
}

function emptyHandCounts() {
  return { oro: 0, esmeralda: 0, plata: 0, poncho: 0, cacao: 0, cafe: 0 };
}

export function handCount(hand) {
  return GOODS_ORDER.reduce((sum, k) => sum + (hand[k] || 0), 0);
}

function emptyRoundStacks() {
  return { score: 0, goodsTokens: 0, bonusTokens: 0 };
}

function setupRound(roundNum, seals, startingPlayer, gameUid) {
  // Preparación oficial de Jaipur: 3 Llamas fijas en el mercado
  const deck = [];
  for (const t of GOODS_ORDER) {
    for (let i = 0; i < ITEM_META[t].count; i++) deck.push(t);
  }
  for (let i = 0; i < ITEM_META.llama.count - 3; i++) deck.push('llama');
  const shuffled = shuffle(deck);

  const market = ['llama', 'llama', 'llama', shuffled.pop(), shuffled.pop()];
  const hands = [emptyHandCounts(), emptyHandCounts()];
  const llamas = [0, 0];

  for (let p = 0; p < 2; p++) {
    for (let k = 0; k < 5; k++) {
      const card = shuffled.pop();
      if (card === 'llama') llamas[p] += 1;
      else hands[p][card] += 1;
    }
  }

  return {
    uid: gameUid || uid(),
    game: 'oroAndes',
    round: roundNum,
    seals: [...seals], // Sellos del Sol (mejor de 3: gana quien llegue a 2)
    phase: 'playing', // playing | roundEnd | finished
    turn: startingPlayer,
    deck: shuffled,
    market,
    hands,
    llamas,
    tokens: makeTokenStacks(),
    bonusStacks: makeBonusStacks(),
    roundStats: [emptyRoundStacks(), emptyRoundStacks()],
    llamaBonusWinner: null,
    roundWinner: null,
    winner: null,
    winReason: '',
    lastLog: `Ronda ${roundNum} en Cusco: coge 1 mercancía, todas las Llamas, intercambia o vende un lote.`,
    showRules: false,
  };
}

export function createInitialState() {
  return setupRound(1, [0, 0], 0, uid());
}

function countEmptyStacks(tokens) {
  return GOODS_ORDER.filter(k => (tokens[k] || []).length === 0).length;
}

function finishRound(s) {
  if (s.llamas[0] > s.llamas[1]) {
    s.roundStats[0].score += 5;
    s.llamaBonusWinner = 0;
  } else if (s.llamas[1] > s.llamas[0]) {
    s.roundStats[1].score += 5;
    s.llamaBonusWinner = 1;
  } else {
    s.llamaBonusWinner = 'tie';
  }

  const r0 = s.roundStats[0];
  const r1 = s.roundStats[1];
  let rw = 0;
  if (r0.score > r1.score) rw = 0;
  else if (r1.score > r0.score) rw = 1;
  else if (r0.bonusTokens > r1.bonusTokens) rw = 0;
  else if (r1.bonusTokens > r0.bonusTokens) rw = 1;
  else if (r0.goodsTokens > r1.goodsTokens) rw = 0;
  else if (r1.goodsTokens > r0.goodsTokens) rw = 1;
  else rw = s.turn; // desempate mínimo

  s.roundWinner = rw;
  s.seals[rw] += 1;

  if (s.seals[rw] >= 2) {
    s.phase = 'finished';
    s.winner = rw;
    s.winReason = `Consiguió 2 Sellos del Sol (${s.seals[0]} - ${s.seals[1]}).`;
    s.lastLog = `Partida terminada. Victoria con ${r0.score} vs ${r1.score} en la ronda ${s.round}.`;
    return 'win';
  }

  s.phase = 'roundEnd';
  s.lastLog = `Fin de la ronda ${s.round}: ${r0.score} vs ${r1.score}. Sello del Sol para el ganador.`;
  return 'gem';
}

function refillMarket(s) {
  let ranOut = false;
  while (s.market.length < 5) {
    if (!s.deck.length) {
      ranOut = true;
      break;
    }
    s.market.push(s.deck.pop());
  }
  return ranOut;
}

export function canTakeGood(s, playerIndex, marketIndex) {
  const card = s.market[marketIndex];
  if (!card || card === 'llama') return false;
  return handCount(s.hands[playerIndex]) < 7;
}

export function canSellGood(s, playerIndex, goodType) {
  if (!GOODS_ORDER.includes(goodType)) return false;
  const have = s.hands[playerIndex][goodType] || 0;
  return have >= ITEM_META[goodType].minSell;
}

export function isValidExchange(s, playerIndex, marketIndices, giveGoods, giveLlamas = 0) {
  if (!Array.isArray(marketIndices) || marketIndices.length < 2 || marketIndices.length > 5) return false;
  const uniq = new Set(marketIndices);
  if (uniq.size !== marketIndices.length) return false;

  const takenTypes = [];
  for (const idx of marketIndices) {
    const c = s.market[idx];
    if (!c || c === 'llama') return false; // No se pueden coger Llamas al intercambiar
    takenTypes.push(c);
  }

  const gCounts = emptyHandCounts();
  let totalGoodsGiven = 0;
  for (const [k, v] of Object.entries(giveGoods || {})) {
    if (!GOODS_ORDER.includes(k) || !Number.isInteger(v) || v < 0) return false;
    if (v > (s.hands[playerIndex][k] || 0)) return false;
    if (v > 0 && takenTypes.includes(k)) return false; // Regla oficial: no intercambiar el mismo tipo
    gCounts[k] = v;
    totalGoodsGiven += v;
  }

  if (!Number.isInteger(giveLlamas) || giveLlamas < 0 || giveLlamas > s.llamas[playerIndex]) return false;
  if (totalGoodsGiven + giveLlamas !== marketIndices.length) return false;

  // Límite de 7 cartas de mercancía en mano tras el intercambio
  const finalHand = handCount(s.hands[playerIndex]) - totalGoodsGiven + marketIndices.length;
  return finalHand <= 7;
}

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);

  if (action.type === 'toggleRules') {
    s.showRules = !s.showRules;
    return { state: s, sound: 'click' };
  }

  if (action.type === 'nextRound' && s.phase === 'roundEnd') {
    const nextStarter = 1 - s.roundWinner; // quien perdió la ronda empieza la siguiente (regla oficial)
    return { state: setupRound(s.round + 1, s.seals, nextStarter, s.uid), sound: 'dice' };
  }

  if (s.phase !== 'playing' || actorIndex !== s.turn) return { state: s };

  // 1. Coger 1 sola mercancía
  if (action.type === 'takeOne') {
    const { marketIndex } = action;
    if (!canTakeGood(s, actorIndex, marketIndex)) return { state: s };
    const [card] = s.market.splice(marketIndex, 1);
    s.hands[actorIndex][card] += 1;
    const ranOut = refillMarket(s);
    s.lastLog = `Cogió 1 ${ITEM_META[card].label} del mercado.`;
    if (ranOut) {
      const sound = finishRound(s);
      return { state: s, sound };
    }
    s.turn = 1 - actorIndex;
    return { state: s, sound: 'place' };
  }

  // 2. Coger TODAS las Llamas del mercado
  if (action.type === 'takeLlamas') {
    const llamaCount = s.market.filter(c => c === 'llama').length;
    if (!llamaCount) return { state: s };
    s.market = s.market.filter(c => c !== 'llama');
    s.llamas[actorIndex] += llamaCount;
    const ranOut = refillMarket(s);
    s.lastLog = `Se llevó ${llamaCount} Llama${llamaCount > 1 ? 's' : ''} del mercado.`;
    if (ranOut) {
      const sound = finishRound(s);
      return { state: s, sound };
    }
    s.turn = 1 - actorIndex;
    return { state: s, sound: 'gem' };
  }

  // 3. Intercambiar 2-5 cartas con el mercado
  if (action.type === 'exchange') {
    const { marketIndices, giveGoods, giveLlamas } = action;
    if (!isValidExchange(s, actorIndex, marketIndices, giveGoods, giveLlamas || 0)) {
      return { state: s, toast: 'Intercambio no válido (mismo número, sin repetir tipo y máx 7 en mano).' };
    }
    const sorted = [...marketIndices].sort((a, b) => b - a);
    const taken = [];
    for (const idx of sorted) {
      taken.push(s.market.splice(idx, 1)[0]);
    }
    for (const card of taken) {
      s.hands[actorIndex][card] += 1;
    }
    for (const k of GOODS_ORDER) {
      const v = giveGoods?.[k] || 0;
      if (v > 0) {
        s.hands[actorIndex][k] -= v;
        for (let i = 0; i < v; i++) s.market.push(k);
      }
    }
    const llamasOut = giveLlamas || 0;
    if (llamasOut > 0) {
      s.llamas[actorIndex] -= llamasOut;
      for (let i = 0; i < llamasOut; i++) s.market.push('llama');
    }
    s.lastLog = `Intercambió ${taken.length} carta(s) en el mercado.`;
    s.turn = 1 - actorIndex;
    return { state: s, sound: 'flip' };
  }

  // 4. Vender cartas de 1 solo tipo
  if (action.type === 'sell') {
    const { goodType, count } = action;
    if (!GOODS_ORDER.includes(goodType)) return { state: s };
    const have = s.hands[actorIndex][goodType] || 0;
    const sellCount = Number.isInteger(count) ? count : have;
    if (sellCount < ITEM_META[goodType].minSell || sellCount > have) {
      return { state: s, toast: `Mínimo ${ITEM_META[goodType].minSell} carta(s) para vender ${ITEM_META[goodType].label}.` };
    }

    s.hands[actorIndex][goodType] -= sellCount;
    let earned = 0;
    let tokTaken = 0;
    const stack = s.tokens[goodType];
    for (let i = 0; i < sellCount; i++) {
      if (stack.length > 0) {
        earned += stack.pop();
        tokTaken += 1;
      }
    }
    s.roundStats[actorIndex].score += earned;
    s.roundStats[actorIndex].goodsTokens += tokTaken;

    let bonus = 0;
    const bTier = sellCount >= 5 ? 5 : sellCount === 4 ? 4 : sellCount === 3 ? 3 : 0;
    if (bTier && s.bonusStacks[bTier].length > 0) {
      bonus = s.bonusStacks[bTier].pop();
      s.roundStats[actorIndex].score += bonus;
      s.roundStats[actorIndex].bonusTokens += 1;
    }

    s.lastLog = `Vendió ${sellCount} ${ITEM_META[goodType].label}: +${earned} pts${bonus ? ` (+${bonus} bonus combo)` : ''}.`;

    if (countEmptyStacks(s.tokens) >= 3) {
      const sound = finishRound(s);
      return { state: s, sound };
    }

    s.turn = 1 - actorIndex;
    return { state: s, sound: bonus ? 'gem' : 'place' };
  }

  return { state: s };
}

// Estado visual local (selección de intercambio / venta)
let uiMarketSel = [];
let uiGiveGoods = emptyHandCounts();
let uiGiveLlamas = 0;
let uiSellType = null;
let lastGameUid = null;
let lastRoundNum = 0;

function resetUi() {
  uiMarketSel = [];
  uiGiveGoods = emptyHandCounts();
  uiGiveLlamas = 0;
  uiSellType = null;
}

export function renderGame(container, s, ctx) {
  if (s.uid !== lastGameUid || s.round !== lastRoundNum) {
    lastGameUid = s.uid;
    lastRoundNum = s.round;
    resetUi();
  }

  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const active = s.turn;
  const canAct = s.status === 'finished' ? false : s.phase === 'playing' && (!isOnline || myIndex === active);
  const viewer = isOnline ? myIndex : active;
  const other = 1 - viewer;

  // Limpiar índices caducados
  uiMarketSel = uiMarketSel.filter(i => i >= 0 && i < s.market.length && s.market[i] !== 'llama');
  const llamasInMarket = s.market.filter(c => c === 'llama').length;
  const myHand = s.hands[viewer];
  const myHandTotal = handCount(myHand);
  // Expandir tu mano en cartas individuales reales (no agrupadas "x3")
  const myHandCards = [];
  for (const k of GOODS_ORDER) {
    const qty = myHand[k] || 0;
    for (let i = 0; i < qty; i++) myHandCards.push({ type: k, idxInType: i });
  }
  const giveGoodsTotal = GOODS_ORDER.reduce((a, k) => a + (uiGiveGoods[k] || 0), 0);
  const giveTotal = giveGoodsTotal + uiGiveLlamas;
  const exchangeMode = uiMarketSel.length >= 2;
  const canConfirmExchange = canAct && isValidExchange(s, viewer, uiMarketSel, uiGiveGoods, uiGiveLlamas);
  const canTakeSingle = canAct && uiMarketSel.length === 1 && canTakeGood(s, viewer, uiMarketSel[0]);
  const emptyCount = countEmptyStacks(s.tokens);

  if (uiSellType && (!myHand[uiSellType] || exchangeMode)) uiSellType = null;
  const sellHave = uiSellType ? (myHand[uiSellType] || 0) : 0;
  const canConfirmSell = canAct && !exchangeMode && uiSellType && sellHave >= ITEM_META[uiSellType].minSell;

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-header">
        <div class="game-status-line">${escapeHtml(s.lastLog)}</div>
        <div class="player-chips">
          <span class="badge time">Ronda ${s.round}/3 · Pilas vacías ${emptyCount}/3</span>
          <span class="badge">Mazo: ${s.deck.length}</span>
          <button type="button" class="ghost-btn" id="btn-restart-andes">Reiniciar</button>
        </div>
      </div>

      ${s.phase === 'roundEnd' ? `
        <div class="end-banner" style="background:#d9702c;">
          <div>
            <h3>Ronda ${s.round} para ${escapeHtml(names[s.roundWinner])}</h3>
            <p>${escapeHtml(names[0])}: ${s.roundStats[0].score} pts (${s.seals[0]} sellos) · ${escapeHtml(names[1])}: ${s.roundStats[1].score} pts (${s.seals[1]} sellos)${s.llamaBonusWinner !== 'tie' ? ` · Bonus Llamas (+5) para ${escapeHtml(names[s.llamaBonusWinner])}` : ' · Empate en Llamas'}</p>
          </div>
          <button type="button" class="primary-btn" id="btn-next-round-andes">Siguiente ronda</button>
        </div>
      ` : ''}

      ${s.phase === 'finished' ? `
        <div class="end-banner">
          <div>
            <h3>Victoria de ${escapeHtml(names[s.winner])}</h3>
            <p>${escapeHtml(s.winReason)}</p>
          </div>
          <button type="button" class="primary-btn" id="btn-play-again">Jugar otra vez</button>
        </div>
      ` : ''}

      <!-- Marcador de ambos jugadores -->
      <div class="andes-scores-bar">
        ${[0, 1].map(pIdx => `
          <div class="andes-score-pill ${pIdx === active && s.phase === 'playing' ? 'is-turn' : ''}">
            <div>
              <strong>${escapeHtml(names[pIdx])}${pIdx === active && s.phase === 'playing' ? ' · Tu turno' : ''}</strong>
              <small>${s.hiddenHandCounts?.[pIdx] ? s.hiddenHandCounts[pIdx] : handCount(s.hands[pIdx])}/7 cartas · ${s.llamas[pIdx]} Llamas</small>
            </div>
            <div class="andes-score-nums">
              <span class="andes-seal-chip">${s.seals[pIdx]}/2 sellos</span>
              <strong class="andes-pts-big">${s.roundStats[pIdx].score} pts</strong>
            </div>
          </div>
        `).join('')}
      </div>

      <!-- Mesa completa en 1 sola pantalla: Izquierda = PRECIOS | Derecha = MERCADO + TU MANO -->
      <div class="andes-table-top andes-one-screen">
        <aside class="panel andes-prices-panel">
          <div class="andes-zone-title">
            <span>Precios actuales</span>
            <small>El primero cobra más</small>
          </div>
          <div class="andes-price-rows">
            ${GOODS_ORDER.map(k => {
              const m = ITEM_META[k];
              const stack = s.tokens[k];
              const desc = [...stack].reverse();
              return `<div class="andes-price-row ${stack.length === 0 ? 'is-empty' : ''}">
                <img src="${m.img}" alt="${escapeHtml(m.label)}" class="andes-mini-thumb" />
                <div class="andes-price-info">
                  <strong>${escapeHtml(m.label)}</strong>
                  <div class="andes-coin-strip">
                    ${desc.length
                      ? desc.map((val, ci) => `<span class="andes-mini-coin ${ci === 0 ? 'is-next' : ''}" style="background:${m.bg};color:${m.text};">${val}</span>`).join('')
                      : `<span class="andes-sold-out">Agotado</span>`}
                  </div>
                </div>
              </div>`;
            }).join('')}
          </div>
          <div class="andes-bonus-strip">
            <span>Bonus:</span>
            <span class="badge">3+: ${s.bonusStacks[3].length}</span>
            <span class="badge">4+: ${s.bonusStacks[4].length}</span>
            <span class="badge">5+: ${s.bonusStacks[5].length}</span>
          </div>
        </aside>

        <div class="andes-right-stack">
          <section class="panel andes-market-panel">
            <div class="andes-zone-title">
              <span>Mercado de Cusco (5 cartas)</span>
              <small>${canAct ? (exchangeMode ? 'Elige abajo qué cartas das a cambio' : 'Pulsa 1 para coger o 2+ para intercambiar') : `Turno de ${escapeHtml(names[active])}...`}</small>
            </div>

            <div class="andes-market">
              ${s.market.map((type, idx) => {
                const m = ITEM_META[type];
                const isSel = uiMarketSel.includes(idx);
                const isLlama = type === 'llama';
                return `<button type="button" class="andes-card real-card ${isSel ? 'selected' : ''} ${isLlama ? 'llama-card' : ''}"
                  style="--card-bg:${m.bg};--card-fg:${m.text};"
                  data-m-idx="${idx}"
                  ${(!canAct || isLlama) ? 'disabled' : ''}>
                  <span class="andes-card-art">
                    <img src="${m.img}" alt="${escapeHtml(m.label)}" />
                    <span class="andes-card-tag">${isLlama ? 'LLAMA' : (m.minSell === 2 ? 'Mín 2' : 'Mín 1')}</span>
                  </span>
                  <span class="andes-card-foot">
                    <strong>${escapeHtml(m.label)}</strong>
                  </span>
                </button>`;
              }).join('')}
            </div>

            <div class="andes-market-actions">
              ${canTakeSingle ? `
                <button type="button" class="primary-btn" style="background:#d9702c;" id="btn-take-one">
                  Coger 1 ${escapeHtml(ITEM_META[s.market[uiMarketSel[0]]].label)}
                </button>
              ` : ''}
              ${canAct && llamasInMarket > 0 ? `
                <button type="button" class="teal-btn" style="background:#22997a;" id="btn-take-llamas">
                  Coger las ${llamasInMarket} Llama${llamasInMarket > 1 ? 's' : ''}
                </button>
              ` : ''}
              ${exchangeMode ? `
                <button type="button" class="primary-btn" id="btn-do-exchange" ${canConfirmExchange ? '' : 'disabled'}>
                  Confirmar intercambio (${giveTotal}/${uiMarketSel.length})
                </button>
                <button type="button" class="ghost-btn" id="btn-clear-sel">Cancelar</button>
              ` : ''}
            </div>
          </section>

          <section class="panel andes-hand-panel">
            <div class="andes-zone-title">
              <span>Tu mano (${escapeHtml(names[viewer])}) · ${myHandTotal}/7</span>
              <small>${exchangeMode
                ? `Elige ${uiMarketSel.length} para dar (llevas ${giveTotal})`
                : 'Pulsa una carta para vender ese tipo'}</small>
            </div>

            <div class="andes-hand-tray">
              ${myHandCards.length ? myHandCards.map((card) => {
                const m = ITEM_META[card.type];
                const givenCount = uiGiveGoods[card.type] || 0;
                const isSelectedGive = exchangeMode && card.idxInType < givenCount;
                const isSelectedSell = !exchangeMode && uiSellType === card.type;
                return `<button type="button"
                  class="andes-card andes-hand-card ${isSelectedSell ? 'selected-sell' : ''} ${isSelectedGive ? 'selected-give' : ''}"
                  style="--card-bg:${m.bg};--card-fg:${m.text};"
                  data-hand-card="${card.type}"
                  data-hand-idx="${card.idxInType}"
                  ${canAct ? '' : 'disabled'}>
                  <span class="andes-card-art">
                    <img src="${m.img}" alt="${escapeHtml(m.label)}" />
                    ${isSelectedGive ? `<span class="andes-card-tag is-dark">DAR</span>` : (isSelectedSell ? `<span class="andes-card-tag is-sell">VENDER</span>` : '')}
                  </span>
                  <span class="andes-card-foot">
                    <strong>${escapeHtml(m.label)}</strong>
                  </span>
                </button>`;
              }).join('') : `<div class="andes-empty-hand">Todavía no tienes cartas de mercancía en la mano.</div>`}

              ${s.llamas[viewer] > 0 ? `
                <button type="button"
                  class="andes-card andes-hand-card andes-llama-pile ${uiGiveLlamas > 0 ? 'selected-give' : ''}"
                  style="--card-bg:#e07a32;--card-fg:#fff;"
                  id="btn-hand-llama-toggle"
                  ${(canAct && exchangeMode) ? '' : 'disabled'}>
                  <span class="andes-card-art">
                    <img src="${ITEM_META.llama.img}" alt="Llamas" />
                    <span class="andes-card-tag">${s.llamas[viewer]} Llama${s.llamas[viewer] > 1 ? 's' : ''}</span>
                  </span>
                  <span class="andes-card-foot">
                    <strong>${exchangeMode && uiGiveLlamas > 0 ? `Dar ${uiGiveLlamas}` : 'Tu manada'}</strong>
                  </span>
                </button>
              ` : ''}
            </div>

            <div class="andes-hand-footer">
              ${uiSellType && !exchangeMode ? `
                <button type="button" class="primary-btn" style="background:${ITEM_META[uiSellType].bg};color:${ITEM_META[uiSellType].text};" id="btn-confirm-sell" ${canConfirmSell ? '' : 'disabled'}>
                  ${canConfirmSell
                    ? `Vender ${sellHave} ${escapeHtml(ITEM_META[uiSellType].label)}${sellHave >= 3 ? ' (+bonus combo)' : ''}`
                    : `Mínimo ${ITEM_META[uiSellType].minSell} ${escapeHtml(ITEM_META[uiSellType].label)}`}
                </button>
                <button type="button" class="ghost-btn" id="btn-cancel-sell">Quitar</button>
              ` : ''}
              <span class="andes-opp-note">Rival: ${s.hiddenHandCounts?.[other] ?? handCount(s.hands[other])} cartas + ${s.llamas[other]} Llamas</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-restart-andes')?.addEventListener('click', () => { resetUi(); restart(); });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => { resetUi(); restart(); });
  container.querySelector('#btn-next-round-andes')?.addEventListener('click', () => { resetUi(); dispatch({ type: 'nextRound' }); });

  container.querySelectorAll('[data-m-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.mIdx);
      const pos = uiMarketSel.indexOf(idx);
      if (pos >= 0) uiMarketSel.splice(pos, 1);
      else if (uiMarketSel.length < 5) uiMarketSel.push(idx);
      renderGame(container, s, ctx);
    });
  });

  container.querySelector('#btn-clear-sel')?.addEventListener('click', () => {
    resetUi();
    renderGame(container, s, ctx);
  });

  container.querySelector('#btn-take-one')?.addEventListener('click', () => {
    if (uiMarketSel.length !== 1) return;
    const marketIndex = uiMarketSel[0];
    resetUi();
    dispatch({ type: 'takeOne', marketIndex });
  });

  container.querySelector('#btn-take-llamas')?.addEventListener('click', () => {
    resetUi();
    dispatch({ type: 'takeLlamas' });
  });

  container.querySelector('#btn-do-exchange')?.addEventListener('click', () => {
    if (!canConfirmExchange) return;
    const action = {
      type: 'exchange',
      marketIndices: [...uiMarketSel],
      giveGoods: { ...uiGiveGoods },
      giveLlamas: uiGiveLlamas,
    };
    resetUi();
    dispatch(action);
  });

  container.querySelectorAll('[data-hand-card]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!canAct) return;
      const k = btn.dataset.handCard;
      if (exchangeMode) {
        const cur = uiGiveGoods[k] || 0;
        const idxInType = Number(btn.dataset.handIdx);
        if (idxInType < cur) uiGiveGoods[k] = cur - 1;
        else if (cur < (myHand[k] || 0) && giveTotal < uiMarketSel.length) uiGiveGoods[k] = cur + 1;
      } else {
        uiSellType = uiSellType === k ? null : k;
      }
      renderGame(container, s, ctx);
    });
  });

  container.querySelector('#btn-hand-llama-toggle')?.addEventListener('click', () => {
    if (!canAct || !exchangeMode) return;
    if (uiGiveLlamas < s.llamas[viewer] && giveTotal < uiMarketSel.length) uiGiveLlamas += 1;
    else uiGiveLlamas = 0;
    renderGame(container, s, ctx);
  });

  container.querySelector('#btn-confirm-sell')?.addEventListener('click', () => {
    if (!canConfirmSell || !uiSellType) return;
    const goodType = uiSellType;
    const count = myHand[goodType];
    resetUi();
    dispatch({ type: 'sell', goodType, count });
  });

  container.querySelector('#btn-cancel-sell')?.addEventListener('click', () => {
    uiSellType = null;
    renderGame(container, s, ctx);
  });
}
