// Aldea Vikinga — pantalla. Solo pinta el estado y envía acciones; las reglas están en reglas.js.
// Pensada primero para el móvil en vertical: rival arriba, qué toca y dados, cobros, mercado y tu aldea abajo.
import { escapeHtml } from '../../utils.js';
import { COLORES, CARTAS, CARTA, PERSONAJES, PERSONAJE } from './datos.js';

// ---- Estado solo de la pantalla (no viaja por la red) ----
let pick = null;            // { kind: 'card'|'crew', id } carta tocada en el mercado, a falta de confirmar
let tradeSel = { give: null, take: null };
let uiKey = '';             // turno+fase: al cambiar, se limpia la selección
let lastRollKey = '';
let lastBoughtKey = '';
let lastArgs = null;

const CREW_INICIAL = { navegante: 'N', mercader: 'M', berserker: 'B', vidente: 'V' };

const diceLabel = (c) => (c.dados.length > 1 ? `${c.dados[0]}-${c.dados[c.dados.length - 1]}` : String(c.dados[0]));
const coin = (n, cls = '') => `<span class="av-coin ${cls}">${n}</span>`;
const plural = (n, uno, varios) => (n === 1 ? uno : varios);

function rerender() {
  if (lastArgs) renderGame(...lastArgs);
}

// ---- Lo que se puede comprar (se calcula aquí para no depender del motor) ----
function cardReason(s, who, id) {
  const c = CARTA[id];
  if (!c) return 'No existe';
  if ((s.market?.[id] ?? 0) <= 0) return 'Agotado';
  if (c.color === 'negro' && (s.cities?.[who]?.[id] ?? 0) >= 1) return 'Ya la tienes';
  const falta = c.coste - (s.coins?.[who] ?? 0);
  if (falta > 0) return `Te faltan ${falta}`;
  return '';
}
function crewReason(s, who, id) {
  const p = PERSONAJE[id];
  if (!p) return 'No existe';
  if (s.crew?.[who]?.[id]) return 'Ya reclutado';
  const falta = p.coste - (s.coins?.[who] ?? 0);
  if (falta > 0) return `Te faltan ${falta}`;
  return '';
}

// ---- Piezas ----
// Casilla compacta del mercado: todo el mercado cabe en una pantalla sin desplazarse.
function shopTile(c, { reason = '', count = null, tappable = false, kind = 'card' } = {}) {
  const col = COLORES[c.color] || COLORES.blanco;
  const tag = tappable ? 'button type="button"' : 'div';
  const end = tappable ? 'button' : 'div';
  const dice = kind === 'card' ? `<span class="av-t-dado">${diceLabel(c)}</span>` : '';
  const soldOut = kind === 'card' && count === 0;
  return `
    <${tag} data-k="t-${c.id}" class="av-tile ${kind === 'crew' ? 'is-crew' : ''} ${reason ? 'is-off' : ''}" style="--c:${col.fondo};--t:${col.texto}"
      ${tappable ? `data-pick="${kind}:${c.id}"` : ''} aria-label="${escapeHtml(`${c.nombre}. ${col.nombre}. Cuesta ${c.coste}. ${c.texto}${reason ? `. ${reason}` : ''}`)}">
      <span class="av-t-dib"><img src="${c.img}" alt="">${dice}${coin(c.coste, 'av-t-cost')}${reason ? `<span class="av-t-agotado">${escapeHtml(soldOut ? 'Agotada' : reason)}</span>` : (soldOut ? '<span class="av-t-agotado">Agotada</span>' : '')}</span>
      <span class="av-t-nombre">${escapeHtml(c.nombre)}</span>
      <span class="av-t-efecto">${escapeHtml(c.texto)}</span>
    </${end}>`;
}

function miniCard(id, n, { tappable = false, selected = false, data = '' } = {}) {
  const c = CARTA[id];
  if (!c) return '';
  const col = COLORES[c.color] || COLORES.blanco;
  const tag = tappable ? 'button type="button"' : 'div';
  const end = tappable ? 'button' : 'div';
  return `
    <${tag} data-k="m-${id}" class="av-mini ${selected ? 'is-sel' : ''}" style="--c:${col.fondo};--t:${col.texto}" ${data}
      title="${escapeHtml(`${c.nombre} (${col.nombre})`)}" aria-label="${escapeHtml(`${c.nombre}, ${col.nombre}, dado ${diceLabel(c)}, tienes ${n}`)}">
      <img src="${c.img}" alt="">
      <span class="av-mini-dado">${diceLabel(c)}</span>
      ${n > 1 ? `<span class="av-mini-n">×${n}</span>` : ''}
    </${end}>`;
}

const cityIds = (city) => Object.keys(city || {})
  .filter(id => CARTA[id] && city[id] > 0)
  .sort((a, b) => CARTA[a].dados[0] - CARTA[b].dados[0] || CARTA[a].coste - CARTA[b].coste);

function diceFace(v, cls) {
  const pips = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[v] || [];
  const cells = Array.from({ length: 9 }, (_, i) => `<i class="${pips.includes(i + 1) ? 'on' : ''}"></i>`).join('');
  return `<span class="av-die ${cls}" role="img" aria-label="Dado: ${v}">${cells}</span>`;
}

// ---- Cobros de la tirada, contados desde el punto de vista de quien mira ----
function eventLines(s, viewer, names) {
  const evs = Array.isArray(s.events) ? s.events : [];
  const net = [0, 0];
  const lines = evs.map(e => {
    const c = CARTA[e?.card] || PERSONAJE[e?.card];
    const amount = Number(e?.amount) || 0;
    const to = Number.isInteger(e?.to) ? e.to : (Number.isInteger(e?.who) ? e.who : null);
    const from = Number.isInteger(e?.from) ? e.from : null;
    if (amount > 0 && to !== null) net[to] += amount;
    if (amount > 0 && from !== null) net[from] -= amount;
    const label = c ? `<b>${escapeHtml(c.nombre)}${to !== null && to !== viewer ? ' del rival' : ''}</b>` : '';
    let txt;
    if (amount > 0 && to !== null) {
      if (from === viewer) txt = `<span class="neg">−${amount} para ti</span>`;
      else if (to === viewer) txt = `<span class="pos">+${amount} para ti</span>${from !== null ? ` (te paga ${escapeHtml(names[from])})` : ''}`;
      else txt = `+${amount} para ${escapeHtml(names[to])}`;
    } else {
      txt = escapeHtml(e?.text || '');
    }
    if (!label && !txt) return '';
    return `<li>${label}${label && txt ? ': ' : ''}${txt}</li>`;
  }).filter(Boolean);
  return { lines, net };
}

// ---- Pintado sin parpadeo ----
// En vez de borrar y recrear toda la pantalla, se actualiza solo lo que cambia: las imágenes
// se quedan cargadas, los desplegables abiertos siguen abiertos y las animaciones no se repiten.
function syncAttrs(from, to) {
  for (const a of [...from.attributes]) {
    if (from.tagName === 'DETAILS' && a.name === 'open') continue;
    if (!to.hasAttribute(a.name)) from.removeAttribute(a.name);
  }
  for (const a of [...to.attributes]) if (from.getAttribute(a.name) !== a.value) from.setAttribute(a.name, a.value);
}
function morphChildren(parent, next) {
  const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-k') : null);
  const keyed = new Map();
  for (const o of parent.childNodes) { const k = keyOf(o); if (k) keyed.set(k, o); }
  const news = [...next.childNodes];
  news.forEach((n, i) => {
    const o = parent.childNodes[i] || null;
    const k = keyOf(n);
    if (k) {
      const m = keyed.get(k);
      if (m && m.nodeName === n.nodeName) {
        keyed.delete(k);
        if (m !== o) parent.insertBefore(m, o);
        syncAttrs(m, n);
        morphChildren(m, n);
      } else parent.insertBefore(n, o);
      return;
    }
    if (!o || keyOf(o)) { parent.insertBefore(n, o); return; }
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) { parent.replaceChild(n, o); return; }
    if (o.nodeType === 3 || o.nodeType === 8) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
    if (o.nodeType === 1) { syncAttrs(o, n); morphChildren(o, n); }
  });
  while (parent.childNodes.length > news.length) parent.lastChild.remove();
}
function paint(container, html) {
  const canMorph = typeof document !== 'undefined' && container && container.childNodes && typeof container.appendChild === 'function';
  if (!canMorph) { container.innerHTML = html; return; }
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  morphChildren(container, tpl.content);
}

// Todas las imágenes se cargan una vez al principio para que no aparezcan de golpe.
let preloaded = false;
function preloadImages() {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const c of [...CARTAS, ...PERSONAJES]) for (const src of [c.img, c.carta]) { const im = new Image(); im.src = src; }
}

let handlers = null;        // acciones de la última pintada; el escuchador único las usa
function bindOnce(container) {
  if (!container || typeof container.addEventListener !== 'function' || container.__avBound) return;
  container.__avBound = true;
  container.addEventListener('click', (ev) => {
    const el = ev.target && ev.target.closest ? ev.target.closest('[data-act],[data-pick],[data-give],[data-take]') : null;
    if (!el || !container.contains(el) || !handlers || !el.closest('.av')) return;
    if (el.disabled) return;
    if (el.dataset.act) handlers.act[el.dataset.act]?.();
    else if (el.dataset.pick) handlers.pick(el.dataset.pick);
    else if (el.dataset.give) handlers.give(el.dataset.give);
    else if (el.dataset.take) handlers.take(el.dataset.take);
  });
}

// ---- Pantalla ----
export function renderGame(container, s, ctx) {
  lastArgs = [container, s, ctx];
  const { isOnline = false, myIndex = 0, names: rawNames = [], dispatch = () => {}, restart } = ctx || {};
  const names = [rawNames[0] || 'Jugador 1', rawNames[1] || 'Jugador 2'];
  const turn = s.turn === 1 ? 1 : 0;
  const finished = s.phase === 'finished';
  const viewer = isOnline ? myIndex : turn;
  const rival = 1 - viewer;
  const canAct = !finished && (!isOnline || myIndex === turn);
  const coins = Array.isArray(s.coins) ? s.coins : [0, 0];
  const cities = Array.isArray(s.cities) ? s.cities : [{}, {}];
  const crew = Array.isArray(s.crew) ? s.crew : [{}, {}];
  const dice = Array.isArray(s.dice) ? s.dice : [];

  const key = `${s.turnCount}-${turn}-${s.phase}`;
  if (key !== uiKey) {
    uiKey = key;
    pick = null;
    tradeSel = { give: null, take: null };
  }
  if (!canAct || s.phase !== 'build') pick = null;

  const rollKey = dice.length ? `${s.turnCount}-${turn}-${dice.join(',')}-${s.rerollUsed ? 1 : 0}` : '';
  const shake = rollKey && rollKey !== lastRollKey;
  lastRollKey = rollKey;
  const boughtKey = s.bought ? `${s.turnCount}-${s.bought.who}-${s.bought.id}` : '';
  const popId = boughtKey && boughtKey !== lastBoughtKey ? s.bought.id : null;
  lastBoughtKey = boughtKey;

  const turnName = isOnline ? (turn === myIndex ? 'Tu turno' : `Turno de ${escapeHtml(names[turn])}`) : `Turno de ${escapeHtml(names[turn])}`;

  // ---- Rival (arriba, pequeño) ----
  const rivalCards = cityIds(cities[rival]);
  const rivalBar = `
    <section class="av-panel av-rival">
      <div class="av-rival-top">
        <span class="av-rival-name ${turn === rival && !finished ? 'is-turn' : ''}">${escapeHtml(names[rival])}</span>
        ${coin(coins[rival] ?? 0, 'av-coin-md')}
        <span class="av-dots" aria-label="Personajes del rival">
          ${PERSONAJES.map(p => `<span class="av-dot ${crew[rival]?.[p.id] ? 'on' : ''}" title="${escapeHtml(p.nombre)}${crew[rival]?.[p.id] ? ' (reclutado)' : ' (sin reclutar)'}">${CREW_INICIAL[p.id]}</span>`).join('')}
        </span>
      </div>
      <div class="av-strip">${rivalCards.map(id => miniCard(id, cities[rival][id])).join('') || '<span class="av-empty">Sin edificios</span>'}</div>
    </section>`;

  // ---- Qué toca ahora ----
  let todo = '';
  if (finished) todo = '';
  else if (!canAct) todo = `Turno de ${escapeHtml(names[turn])}…`;
  else if (s.phase === 'roll') todo = 'Tira los dados';
  else if (s.phase === 'reroll') todo = '¿Repetir tirada? (La Vidente)';
  else if (s.phase === 'trade') todo = 'El Thing: elige qué cambiar';
  else if (s.phase === 'build') todo = 'Elige qué construir o pasa';
  const status = finished ? '' : `
    <section class="av-status ${canAct ? 'is-mine' : ''}">
      ${s.extraTurn ? '<span class="av-extra">Turno extra del Berserker</span>' : ''}
      <small>${turnName}</small>
      <h2>${todo}</h2>
    </section>`;

  // ---- Dados ----
  const nav = !!crew[turn]?.navegante;
  let diceButtons = '';
  if (canAct && s.phase === 'roll') {
    diceButtons = `<div class="av-btns">
      <button type="button" class="av-btn is-main" data-act="roll1">Tirar 1 dado</button>
      ${nav ? '<button type="button" class="av-btn is-main" data-act="roll2">Tirar 2 dados</button>' : ''}
    </div>`;
  } else if (canAct && s.phase === 'reroll') {
    diceButtons = `<div class="av-btns">
      <button type="button" class="av-btn" data-act="reroll1">${nav ? 'Repetir con 1 dado' : 'Repetir'}</button>
      ${nav ? '<button type="button" class="av-btn" data-act="reroll2">Repetir con 2 dados</button>' : ''}
      <button type="button" class="av-btn is-main" data-act="keep">Me quedo</button>
    </div>`;
  }
  const diceArea = (dice.length || diceButtons) && !finished ? `
    <section class="av-panel av-dice">
      ${dice.length ? `<div class="av-dice-row">
        ${dice.map(v => diceFace(v, shake ? 'shake' : '')).join('')}
        <span class="av-total"><small>Total</small><b>${s.total ?? dice.reduce((a, b) => a + b, 0)}</b>${s.doubles ? '<em>Dobles</em>' : ''}</span>
      </div>` : ''}
      ${diceButtons}
    </section>` : '';

  // ---- Cobros ----
  const { lines, net } = eventLines(s, viewer, names);
  const netTxt = (i) => `${i === viewer && (isOnline || i === turn) ? 'Tú' : escapeHtml(names[i])} <b class="${net[i] > 0 ? 'pos' : net[i] < 0 ? 'neg' : ''}">${net[i] > 0 ? '+' : net[i] < 0 ? '−' : ''}${Math.abs(net[i])}</b>`;
  const events = lines.length && !finished ? `
    <section class="av-panel av-events">
      <h3>Cobros de la tirada</h3>
      <ul>${lines.join('')}</ul>
      <p class="av-net">${netTxt(viewer)} · ${netTxt(rival)}</p>
    </section>` : (dice.length && s.phase !== 'roll' && !finished ? `
    <section class="av-panel av-events"><p class="av-net">Esta tirada no da nada a nadie.</p></section>` : '');

  // ---- El Thing: cambio de edificios ----
  let trade = '';
  if (s.phase === 'trade' && !finished) {
    const mine = cityIds(cities[turn]).filter(id => CARTA[id].color !== 'negro');
    const theirs = cityIds(cities[1 - turn]).filter(id => CARTA[id].color !== 'negro');
    const ready = tradeSel.give && tradeSel.take;
    trade = canAct ? `
      <section class="av-panel av-trade">
        <h3>1. Das uno tuyo</h3>
        <div class="av-strip is-wrap">${mine.map(id => miniCard(id, cities[turn][id], { tappable: true, selected: tradeSel.give === id, data: `data-give="${id}"` })).join('') || '<span class="av-empty">No tienes edificios para dar</span>'}</div>
        <h3>2. Te llevas uno de ${escapeHtml(names[1 - turn])}</h3>
        <div class="av-strip is-wrap">${theirs.map(id => miniCard(id, cities[1 - turn][id], { tappable: true, selected: tradeSel.take === id, data: `data-take="${id}"` })).join('') || '<span class="av-empty">No tiene edificios para cambiar</span>'}</div>
        <p class="av-trade-sum">${ready ? `Das <b>${escapeHtml(CARTA[tradeSel.give].nombre)}</b> y te llevas <b>${escapeHtml(CARTA[tradeSel.take].nombre)}</b>` : 'Toca una carta de cada fila'}</p>
        <div class="av-btns">
          <button type="button" class="av-btn is-main" data-act="trade" ${ready ? '' : 'disabled'}>Cambiar</button>
          <button type="button" class="av-btn" data-act="skipTrade">No cambiar</button>
        </div>
      </section>` : `
      <section class="av-panel av-trade"><p class="av-trade-sum">${escapeHtml(names[turn])} está decidiendo si cambia un edificio contigo.</p></section>`;
  }

  // ---- Mercado ----
  const building = canAct && s.phase === 'build';
  const market = s.market || {};
  const marketCards = CARTAS.slice().sort((a, b) => a.dados[0] - b.dados[0] || a.coste - b.coste);
  const marketHtml = marketCards.map(c => {
    const reason = building ? cardReason(s, turn, c.id) : '';
    return shopTile(c, { reason, count: market[c.id] ?? 0, tappable: !finished });
  }).join('');
  const crewHtml = PERSONAJES.map(p => {
    const owned = !!crew[turn]?.[p.id];
    const reason = building ? crewReason(s, turn, p.id) : (owned ? 'Ya reclutado' : '');
    return shopTile(p, { reason, tappable: !finished, kind: 'crew' });
  }).join('');
  const marketBody = `<div class="av-shop-grid">${marketHtml}${crewHtml}</div>`;
  const marketSec = finished ? '' : building ? `
    <section class="av-shop" aria-label="Mercado">
      <div class="av-shop-head">
        <h3>Mercado <small>${s.total ? `Sacaste ${s.total} · ` : ''}Tienes ${coin(coins[turn] ?? 0)} · toca una carta</small></h3>
        <button type="button" class="av-btn av-shop-pass" data-act="pass">Pasar</button>
      </div>
      ${marketBody}
    </section>` : `
    <details class="av-panel av-market">
      <summary><span>Ver el mercado <small class="av-sum-hint">toca una carta para leerla</small></span></summary>
      ${marketBody}
    </details>`;

  // ---- Mi aldea (abajo) ----
  const myCards = cityIds(cities[viewer]);
  const myVillage = `
    <section class="av-panel av-mine">
      <div class="av-mine-top">
        <h3>${isOnline || viewer === turn ? 'Tu aldea' : `Aldea de ${escapeHtml(names[viewer])}`} <small>${escapeHtml(names[viewer])}</small></h3>
        <span class="av-mine-coins">${coin(coins[viewer] ?? 0, 'av-coin-lg')}<small>de plata</small></span>
      </div>
      <div class="av-crew">
        ${PERSONAJES.map(p => {
          const on = !!crew[viewer]?.[p.id];
          return `<div class="av-crew-one ${on ? 'on' : ''} ${popId === p.id && s.bought?.who === viewer ? 'pop' : ''}">
            <img src="${p.img}" alt="">
            <b>${escapeHtml(p.nombre.replace(/^(La|El) /, ''))}</b>
            <small>${on ? 'Reclutado' : `Cuesta ${p.coste}`}</small>
          </div>`;
        }).join('')}
      </div>
      <div class="av-strip is-wrap av-mine-cards">${myCards.map(id => `<span data-k="w-${id}" class="${popId === id && s.bought?.who === viewer ? 'pop' : ''}">${miniCard(id, cities[viewer][id])}</span>`).join('') || '<span class="av-empty">Sin edificios</span>'}</div>
    </section>`;

  // ---- Confirmación de compra (hoja inferior) ----
  let sheet = '';
  if (pick && !finished) {
    const item = pick.kind === 'card' ? CARTA[pick.id] : PERSONAJE[pick.id];
    if (item) {
      const verb = pick.kind === 'card' ? 'Construir' : 'Reclutar a';
      const why = building ? (pick.kind === 'card' ? cardReason(s, turn, pick.id) : crewReason(s, turn, pick.id)) : '';
      const canBuy = building && !why;
      const msg = canBuy ? `Te quedarán ${coin((coins[turn] ?? 0) - item.coste)}`
        : building ? `<b class="av-sheet-why">${escapeHtml(why)}</b>`
        : 'Podrás comprar en tu turno, después de tirar los dados.';
      sheet = `
        <div class="av-sheet-bg" data-act="cancelPick"></div>
        <div class="av-sheet" role="dialog" aria-label="${canBuy ? 'Confirmar compra' : 'Ver carta'}">
          <div class="av-sheet-card"><img class="av-carta-img" src="${item.carta}" alt="${escapeHtml(`${item.nombre}. Cuesta ${item.coste}. ${item.texto}`)}"></div>
          <p>${msg}</p>
          ${canBuy ? `<button type="button" class="av-btn is-main" data-act="confirmPick">${verb} ${escapeHtml(item.nombre)} por ${item.coste}</button>` : ''}
          <button type="button" class="av-btn" data-act="cancelPick">${canBuy ? 'Cancelar' : 'Cerrar'}</button>
        </div>`;
    }
  }

  // ---- Fin ----
  let end = '';
  if (finished) {
    const w = s.winner;
    const won = Number.isInteger(w);
    const title = !won ? 'Fin de la partida' : isOnline ? (w === myIndex ? '¡Has ganado!' : `Gana ${escapeHtml(names[w])}`) : `Gana ${escapeHtml(names[w])}`;
    end = `
      <section class="av-panel av-end">
        <h2>${title}</h2>
        ${won ? `<p>${escapeHtml(names[w])} ha reclutado a los 4 personajes.</p>` : ''}
        <p>${escapeHtml(names[0])}: ${coin(coins[0] ?? 0)} · ${escapeHtml(names[1])}: ${coin(coins[1] ?? 0)}</p>
        <button type="button" class="av-btn is-main" data-act="newGame">Jugar otra vez</button>
      </section>`;
  }

  paint(container, `
    <div class="av ${pick ? 'has-sheet' : ''}">
      <div class="av-slot" data-k="rival">${rivalBar}</div>
      <div class="av-slot" data-k="end">${end}</div>
      <div class="av-slot" data-k="status">${status}</div>
      <div class="av-slot" data-k="dice">${diceArea}</div>
      <div class="av-slot" data-k="events">${events}</div>
      <div class="av-slot" data-k="trade">${trade}</div>
      <div class="av-slot" data-k="market">${marketSec}</div>
      <div class="av-slot" data-k="mine">${myVillage}</div>
      ${typeof restart === 'function' ? '<button type="button" class="av-restart" data-act="restart">Reiniciar partida</button>' : ''}
      <div class="av-slot" data-k="sheet">${sheet}</div>
    </div>`);

  // ---- Eventos ----
  preloadImages();
  bindOnce(container);
  const act = {
    roll1: () => dispatch({ type: 'roll', count: 1 }),
    roll2: () => dispatch({ type: 'roll', count: 2 }),
    reroll1: () => dispatch({ type: 'reroll', count: 1 }),
    reroll2: () => dispatch({ type: 'reroll', count: 2 }),
    keep: () => dispatch({ type: 'keep' }),
    trade: () => { if (tradeSel.give && tradeSel.take) dispatch({ type: 'trade', give: tradeSel.give, take: tradeSel.take }); },
    skipTrade: () => dispatch({ type: 'skipTrade' }),
    pass: () => { pick = null; dispatch({ type: 'pass' }); },
    newGame: () => dispatch({ type: 'newGame' }),
    restart: () => restart?.(),
    cancelPick: () => { pick = null; rerender(); },
    confirmPick: () => {
      const p = pick;
      pick = null;
      if (!p) return;
      if (p.kind === 'card') dispatch({ type: 'build', card: p.id });
      else dispatch({ type: 'recruit', crew: p.id });
    },
  };
  handlers = {
    act,
    pick: (v) => { const [kind, id] = v.split(':'); pick = { kind, id }; rerender(); },
    give: (v) => { tradeSel.give = v; rerender(); },
    take: (v) => { tradeSel.take = v; rerender(); },
  };
}
