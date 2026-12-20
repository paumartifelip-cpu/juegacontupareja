// Oro de los Andes — Reglas oficiales completas de Jaipur (Perú: 55 cartas, 3 Llamas iniciales, límite 7, bonus 3/4/5+, mejor de 3 rondas)
import { escapeHtml, uid } from '../utils.js';

export const GOODS_ORDER = ['oro', 'esmeralda', 'plata', 'poncho', 'cacao', 'cafe'];
export const ALL_TYPES = [...GOODS_ORDER, 'llama'];

export const ITEM_META = {
  oro:       { label: 'Oro Inca',   short: 'Oro',   count: 6,  minSell: 2, bg: '#d9b65a', text: '#1b1f2a', expensive: true,  img: 'assets/arte/oro/oro.webp' },
  esmeralda: { label: 'Esmeralda',  short: 'Esm',   count: 6,  minSell: 2, bg: '#6f9c82', text: '#ffffff', expensive: true,  img: 'assets/arte/oro/esmeralda.webp' },
  plata:     { label: 'Plata',      short: 'Pla',   count: 6,  minSell: 2, bg: '#9aa7b1', text: '#ffffff', expensive: true,  img: 'assets/arte/oro/plata.webp' },
  poncho:    { label: 'Poncho',     short: 'Pon',   count: 8,  minSell: 1, bg: '#b56a5f', text: '#ffffff', expensive: false, img: 'assets/arte/oro/poncho.webp' },
  cacao:     { label: 'Cacao',      short: 'Cac',   count: 8,  minSell: 1, bg: '#94705a', text: '#ffffff', expensive: false, img: 'assets/arte/oro/cacao.webp' },
  cafe:      { label: 'Café',       short: 'Caf',   count: 10, minSell: 1, bg: '#6a6a88', text: '#ffffff', expensive: false, img: 'assets/arte/oro/cafe.webp' },
  llama:     { label: 'Llama',      short: 'Lla',   count: 11, minSell: 0, bg: '#c78f66', text: '#ffffff', expensive: false, img: 'assets/arte/oro/llama.webp' },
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

const isMarketIndex = (s, i) => Number.isInteger(i) && i >= 0 && i < s.market.length;

export function canTakeGood(s, playerIndex, marketIndex) {
  if (!isMarketIndex(s, marketIndex)) return false;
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
    if (!isMarketIndex(s, idx)) return false;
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

export const getActor = (s) => s.turn;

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
      s.roundStats[actorIndex].bonusPoints = (s.roundStats[actorIndex].bonusPoints || 0) + bonus;
    }

    s.lastLog = `Vendió ${sellCount} ${ITEM_META[goodType].label}: +${earned} pts${bonus ? ' y una ficha secreta de combo' : ''}.`;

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
let uiTakeLlamas = false;
let uiGiveGoods = emptyHandCounts();
let uiGiveLlamas = 0;
let uiSellType = null;
let lastGameUid = null;
let lastRoundNum = 0;

function resetUi() {
  uiTakeLlamas = false;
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

  // Lo que se puede hacer ahora mismo: un único botón principal, según lo elegido
  const playing = s.phase === 'playing';
  const sellCoins = uiSellType ? s.tokens[uiSellType].slice(-sellHave).reduce((a, v) => a + v, 0) : 0;
  let action = null;
  let hint = canAct ? 'Elige cartas del mercado o de tu mano' : `Juega ${escapeHtml(names[active])}`;
  if (uiTakeLlamas && canAct && llamasInMarket) {
    action = { id: 'btn-take-llamas', text: `Coger ${llamasInMarket}`, ok: true };
    hint = llamasInMarket > 1 ? 'Te llevas todas las llamas' : 'Te llevas la llama';
  } else if (exchangeMode) {
    action = { id: 'btn-do-exchange', text: 'Cambiar', ok: canConfirmExchange };
    hint = `Da ${uiMarketSel.length} de tus cartas: llevas ${giveTotal}`;
  } else if (uiMarketSel.length === 1) {
    action = { id: 'btn-take-one', text: 'Coger', ok: canTakeSingle };
    hint = canTakeSingle ? 'O elige otra más para cambiar' : 'Tienes 7 cartas: elige otra para cambiar';
  } else if (uiSellType) {
    action = { id: 'btn-confirm-sell', text: 'Vender', ok: canConfirmSell };
    hint = canConfirmSell ? `${sellHave} por ${sellCoins} puntos${sellHave >= 3 ? ' + bonus' : ''}` : `Necesitas ${ITEM_META[uiSellType].minSell} como mínimo`;
  }

  const sign = (pIdx, cls) => `
    <div class="oro-sign ${cls} ${playing && pIdx === active ? 'is-turn' : ''}">
      <span>${escapeHtml(names[pIdx])}</span><b>${s.roundStats[pIdx].score}</b>
      ${s.seals[pIdx] ? `<i title="Rondas ganadas">${'<em></em>'.repeat(s.seals[pIdx])}</i>` : ''}
    </div>`;
  const card = (type, cls, attrs, extra = '') => `
    <button type="button" class="oro-card ${cls}" ${attrs}>
      <img src="${ITEM_META[type].img}" alt="" />
      <span>${escapeHtml(type === 'oro' ? 'Oro' : ITEM_META[type].label)}</span>${extra}
    </button>`;
  const rivalCards = s.hiddenHandCounts?.[other] ?? handCount(s.hands[other]);
  const mid = (myHandCards.length - 1) / 2;

  container.innerHTML = `
    <div class="oro-stage">
      <button type="button" class="oro-restart" id="btn-restart-andes">Reiniciar</button>
      ${sign(viewer, 'is-me')}
      ${sign(other, 'is-rival')}
      <p class="oro-info">${s.lastLog.startsWith('Ronda') ? `Ronda ${s.round} de 3` : escapeHtml(s.lastLog)}</p>

      <div class="oro-fan" title="${escapeHtml(names[other])}: ${rivalCards} cartas y ${s.llamas[other]} llamas. Quedan ${s.deck.length} en el mazo">
        ${Array.from({ length: rivalCards }, (_, i) => `<i style="--r:${(i - (rivalCards - 1) / 2) * 7}deg"></i>`).join('')}
      </div>

      <div class="oro-prices">
        ${GOODS_ORDER.map(k => {
          const coins = [...s.tokens[k]].reverse();
          return `<div class="${coins.length ? '' : 'is-empty'}" title="${escapeHtml(ITEM_META[k].label)}: ${coins.join(', ') || 'agotado'}">
            <b>${coins[0] ?? ''}</b><img src="${ITEM_META[k].img}" alt="${escapeHtml(ITEM_META[k].label)}" />
          </div>`;
        }).join('')}
      </div>

      <h3 class="oro-title">Mercado</h3>
      <div class="oro-market">
        ${s.market.map((type, idx) => {
          const isLlama = type === 'llama';
          const on = isLlama ? uiTakeLlamas : uiMarketSel.includes(idx);
          return card(type, on ? 'is-on' : '', `data-m-idx="${idx}" ${canAct ? '' : 'disabled'}`);
        }).join('')}
      </div>

      <div class="oro-hand">
        ${myHandCards.map((c, i) => {
          const give = exchangeMode && c.idxInType < (uiGiveGoods[c.type] || 0);
          const sell = !exchangeMode && uiSellType === c.type;
          return card(c.type, give || sell ? 'is-on' : '', `style="--r:${(i - mid) * 1.6}deg;--y:${Math.abs(i - mid) ** 2 * 2.2};" data-hand-card="${c.type}" data-hand-idx="${c.idxInType}" ${canAct ? '' : 'disabled'}`);
        }).join('')}
      </div>
      <h3 class="oro-title is-hand">Tu mano</h3>

      ${s.llamas[viewer] ? `<div class="oro-herd">
        ${card('llama', uiGiveLlamas ? 'is-on' : '', `id="btn-hand-llama-toggle" ${canAct && exchangeMode ? '' : 'disabled'}`, `<b>${uiGiveLlamas ? `−${uiGiveLlamas}` : s.llamas[viewer]}</b>`)}
      </div>` : ''}

      ${playing ? `<div class="oro-action">
        <p>${hint}</p>
        ${action ? `<button type="button" class="oro-btn" id="${action.id}" ${action.ok ? '' : 'disabled'}>${action.text}</button>
        <button type="button" class="oro-cancel" id="btn-clear-sel">Cancelar</button>` : ''}
      </div>` : ''}

      ${s.phase === 'roundEnd' ? `<div class="oro-end"><div>
        <h2>Ronda para ${escapeHtml(names[s.roundWinner])}</h2>
        <p>${escapeHtml(names[0])} ${s.roundStats[0].score} · ${escapeHtml(names[1])} ${s.roundStats[1].score}</p>
        <p>${s.llamaBonusWinner !== 'tie' ? `+5 por tener más llamas: ${escapeHtml(names[s.llamaBonusWinner])}` : 'Empate en llamas'}</p>
        <button type="button" class="oro-btn" id="btn-next-round-andes">Seguir</button>
      </div></div>` : ''}
      ${s.phase === 'finished' ? `<div class="oro-end"><div>
        <h2>Gana ${escapeHtml(names[s.winner])}</h2>
        <p>${escapeHtml(s.winReason)}</p>
        <button type="button" class="oro-btn" id="btn-play-again">Otra vez</button>
      </div></div>` : ''}
    </div>
  `;

  container.querySelector('#btn-restart-andes')?.addEventListener('click', () => { resetUi(); restart(); });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => { resetUi(); restart(); });
  container.querySelector('#btn-next-round-andes')?.addEventListener('click', () => { resetUi(); dispatch({ type: 'nextRound' }); });

  container.querySelectorAll('[data-m-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.mIdx);
      const isLlama = s.market[idx] === 'llama';
      uiTakeLlamas = isLlama && !uiTakeLlamas;
      uiSellType = null;
      if (isLlama) {
        uiMarketSel = [];
        renderGame(container, s, ctx);
        return;
      }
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
        uiMarketSel = [];
        uiTakeLlamas = false;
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

}
