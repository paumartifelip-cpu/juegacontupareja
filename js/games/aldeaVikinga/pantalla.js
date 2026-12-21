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
let showEv = false;        // ventana con el detalle de los cobros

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
// Carta con forma de carta: la imagen entera (marco, dado, precio, nombre y efecto).
// Si se puede tocar es un botón; al tocarla se abre grande en la hoja inferior.
function cardEl(item, { k, n = 0, why = '', pile = false, data = '', cls = '', label = '' } = {}) {
  const tag = data ? 'button type="button"' : 'div';
  const end = data ? 'button' : 'div';
  return `<${tag} data-k="${k}" class="av-c ${why ? 'is-off' : ''} ${pile ? 'is-pile' : ''} ${cls}" ${data} aria-label="${escapeHtml(label || item.nombre)}"><img src="${item.carta}" alt="" draggable="false">${n > 1 ? `<span class="av-c-n">×${n}</span>` : ''}${why ? `<span class="av-c-why">${escapeHtml(why).replace(/ (\d+)$/, ' <b>$1</b>')}</span>` : ''}</${end}>`;
}
const cardLabel = (c, extra = '') => {
  const col = COLORES[c.color] || COLORES.blanco;
  return `${c.nombre}. ${col.nombre}.${c.dados ? ` Dado ${diceLabel(c)}.` : ''} Cuesta ${c.coste}. ${c.texto}${extra ? `. ${extra}` : ''}`;
};
// Motivo corto para que quepa encima de una carta pequeña
const shortWhy = (r) => (r === 'Agotado' ? 'Agotada' : r === 'Ya la tienes' ? 'Tuya' : r === 'Ya reclutado' ? 'Tuyo' : r.replace(/^Te faltan/, 'Faltan'));

// Ajusta el tamaño de las cartas al hueco que hay: nada de bajar ni subir.
function fit(container) {
  if (typeof window === 'undefined' || !container || typeof container.querySelector !== 'function') return;
  const av = container.querySelector('.av');
  if (!av || typeof av.getBoundingClientRect !== 'function') return;
  const top = av.getBoundingClientRect().top + (window.scrollY || 0);
  const dock = document.querySelector('.chat-dock:not(.hidden)');
  const dockH = dock ? dock.getBoundingClientRect().height + 8 : 0;
  const h = Math.max(320, Math.floor(window.innerHeight - top - dockH - 6));
  av.style.setProperty('--av-h', `${h}px`);
  // Si la app añade margen por debajo, se descuenta para que la página no baje ni un poco
  const extra = document.documentElement.scrollHeight - window.innerHeight;
  if (extra > 0 && extra < 200) av.style.setProperty('--av-h', `${Math.max(320, h - extra)}px`);
  const g = av.querySelector('.av-mk-grid');
  const mk = av.querySelector('.av-mk');
  const me = av.querySelector('.av-me');
  if (g && mk) {
    const n = g.children.length, gap = 6;
    const split = getComputedStyle(av).display === 'grid';
    mk.style.flex = '';
    if (!split && me) {
      // Móvil: el mercado se queda con lo justo (como mucho la mitad) y tu mano con el resto.
      let both = mk.offsetHeight + me.offsetHeight;
      // Móviles muy pequeños: antes que montar el mercado encima de tus cartas, la pantalla crece lo justo
      if (both < 360) {
        const cur = parseFloat(getComputedStyle(av).height) || h;
        av.style.setProperty('--av-h', `${Math.ceil(cur + 360 - both)}px`);
        both = mk.offsetHeight + me.offsetHeight;
      }
      const chrome = mk.offsetHeight - g.clientHeight;
      const W = g.clientWidth;
      let cw = 34, mkH = 0;
      for (let c = 64; c >= 34; c--) {
        const cols = Math.max(1, Math.floor((W + gap) / (c + gap)));
        const rows = Math.ceil(n / cols);
        const h = rows * (c * 1.5 + gap) - gap + chrome + 4;
        cw = c; mkH = h;
        if (h <= both * 0.55) break;
      }
      mk.style.flex = `0 0 ${Math.min(mkH, both - 130)}px`;
      g.style.setProperty('--cw', `${cw}px`);
    } else {
      const W = g.clientWidth, H = g.clientHeight;
      let best = 0;
      for (let cols = 3; cols <= n; cols++) {
        const rows = Math.ceil(n / cols);
        const w = Math.min((W - (cols - 1) * gap) / cols, ((H - (rows - 1) * gap) / rows) / 1.5);
        if (w > best) best = w;
      }
      g.style.setProperty('--cw', `${Math.max(24, Math.floor(best))}px`);
    }
  }
  const f = av.querySelector('.av-fan');
  if (f) {
    const n = Math.max(1, f.children.length);
    const W = f.clientWidth - 12, H = f.clientHeight - 14;
    const w = Math.min(H / 1.5, W / (1 + 0.32 * (n - 1)), 170);
    f.style.setProperty('--w', `${Math.max(36, Math.floor(w))}px`);
  }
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
  if (typeof window !== 'undefined') {
    let raf = 0;
    const refit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => fit(container)); };
    window.addEventListener('resize', refit);
    window.visualViewport?.addEventListener('resize', refit);
  }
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
    if (pick && pick.buy) pick = null;   // una compra a medias se cancela; leer una carta, no
    tradeSel = { give: null, take: null };
    showEv = false;
  }
  if (pick && pick.buy && !(canAct && s.phase === 'build')) pick = null;

  const rollKey = dice.length ? `${s.turnCount}-${turn}-${dice.join(',')}-${s.rerollUsed ? 1 : 0}` : '';
  const shake = rollKey && rollKey !== lastRollKey;
  lastRollKey = rollKey;
  const boughtKey = s.bought ? `${s.turnCount}-${s.bought.who}-${s.bought.id}` : '';
  const popId = boughtKey && boughtKey !== lastBoughtKey ? s.bought.id : null;
  lastBoughtKey = boughtKey;

  const turnName = isOnline ? (turn === myIndex ? 'Tu turno' : `Turno de ${escapeHtml(names[turn])}`) : `Turno de ${escapeHtml(names[turn])}`;

  // Estructura a pantalla dividida (sin desplazarse):
  //   móvil: rival arriba · mercado · tus cartas en abanico · barra de dados y botones
  //   ordenador: rival arriba · mercado a la izquierda y tus cartas grandes a la derecha · barra abajo
  const building = canAct && s.phase === 'build';
  const view = (id) => `data-pick="view:${id}"`;

  // ---- Rival (arriba, pequeño) ----
  const rivalCards = cityIds(cities[rival]);
  const rivalBar = `
    <section class="av-panel av-rival">
      <span class="av-rival-name ${turn === rival && !finished ? 'is-turn' : ''}">${escapeHtml(names[rival])}</span>
      ${coin(coins[rival] ?? 0, 'av-coin-md')}
      <span class="av-dots" aria-label="Personajes del rival">
        ${PERSONAJES.map(p => `<span class="av-dot ${crew[rival]?.[p.id] ? 'on' : ''}" title="${escapeHtml(p.nombre)}${crew[rival]?.[p.id] ? ' (reclutado)' : ' (sin reclutar)'}">${CREW_INICIAL[p.id]}</span>`).join('')}
      </span>
      <div class="av-rival-cards">${rivalCards.map(id => cardEl(CARTA[id], { k: `r-${id}`, n: cities[rival][id], data: view(id), label: cardLabel(CARTA[id], `${names[rival]} tiene ${cities[rival][id]}`) })).join('') || '<span class="av-empty">Sin edificios</span>'}</div>
      ${typeof restart === 'function' ? '<button type="button" class="av-restart" data-act="restart" title="Reiniciar partida" aria-label="Reiniciar partida">↺</button>' : ''}
    </section>`;

  // ---- Mercado ----
  const market = s.market || {};
  const marketCards = CARTAS.slice().sort((a, b) => a.dados[0] - b.dados[0] || a.coste - b.coste);
  const mkCards = marketCards.map(c => {
    const left = market[c.id] ?? 0;
    const why = shortWhy(building ? cardReason(s, turn, c.id) : (left <= 0 ? 'Agotado' : ''));
    return cardEl(c, { k: `t-${c.id}`, why, pile: left > 1, data: finished ? '' : `data-pick="card:${c.id}"`, label: cardLabel(c, why) });
  }).join('');
  const mkCrew = PERSONAJES.map(p => {
    const why = shortWhy(building ? crewReason(s, turn, p.id) : (crew[turn]?.[p.id] ? 'Ya reclutado' : ''));
    return cardEl(p, { k: `t-${p.id}`, why, data: finished ? '' : `data-pick="crew:${p.id}"`, label: cardLabel(p, why) });
  }).join('');
  const marketSec = `
    <section class="av-panel av-mk ${building ? 'is-buy' : ''}" aria-label="Mercado">
      <div class="av-h"><h3>Mercado</h3><small>${building ? `Tienes ${coin(coins[turn] ?? 0)} · toca una carta para comprar` : 'toca una carta para leerla'}</small></div>
      <div class="av-mk-grid">${mkCards}${mkCrew}</div>
    </section>`;

  // ---- Tu aldea: tus cartas en abanico, grandes ----
  const myCards = cityIds(cities[viewer]);
  const hits = new Set((Array.isArray(s.events) ? s.events : [])
    .filter(e => e && (e.to === viewer || (e.who === viewer && !Number.isInteger(e.to))) && Number(e.amount) > 0)
    .map(e => e.card));
  const isMe = isOnline || viewer === turn;
  const myVillage = `
    <section class="av-panel av-me">
      <div class="av-me-top">
        <h3>${isMe ? 'Tu aldea' : `Aldea de ${escapeHtml(names[viewer])}`}</h3>
        <span class="av-mine-coins">${coin(coins[viewer] ?? 0, 'av-coin-lg')}</span>
        <div class="av-me-crew" aria-label="Personajes">${PERSONAJES.map(p => {
          const on = !!crew[viewer]?.[p.id];
          return cardEl(p, { k: `p-${p.id}`, cls: `${on ? '' : 'is-dim'} ${popId === p.id && s.bought?.who === viewer ? 'pop' : ''}`, data: view(p.id), label: cardLabel(p, on ? 'Reclutado' : 'Sin reclutar') });
        }).join('')}</div>
      </div>
      <div class="av-fan" style="--n:${Math.max(1, myCards.length)}">${myCards.map(id => `<span data-k="w-${id}" class="av-fan-i ${popId === id && s.bought?.who === viewer ? 'pop' : ''}">${cardEl(CARTA[id], { k: `m-${id}`, n: cities[viewer][id], cls: hits.has(id) ? 'is-hit' : '', data: view(id), label: cardLabel(CARTA[id], `Tienes ${cities[viewer][id]}`) })}</span>`).join('') || '<span class="av-empty">Sin edificios</span>'}</div>
    </section>`;

  // ---- Barra de abajo: dados, qué toca y botones ----
  const nav = !!crew[turn]?.navegante;
  const { lines, net } = eventLines(s, viewer, names);
  const netTxt = (i) => `${i === viewer && isMe ? 'Tú' : escapeHtml(names[i])} <b class="${net[i] > 0 ? 'pos' : net[i] < 0 ? 'neg' : ''}">${net[i] > 0 ? '+' : net[i] < 0 ? '−' : ''}${Math.abs(net[i])}</b>`;
  let msg = '';
  if (finished) msg = 'Fin de la partida';
  else if (!canAct) msg = `Turno de ${escapeHtml(names[turn])}…`;
  else if (s.phase === 'roll') msg = 'Tira los dados';
  else if (s.phase === 'reroll') msg = '¿Repetir tirada? (La Vidente)';
  else if (s.phase === 'trade') msg = 'El Thing: ¿cambias un edificio?';
  else if (s.phase === 'build') msg = 'Toca una carta para comprar';
  const total = s.total ?? dice.reduce((a, b) => a + b, 0);
  let sub = dice.length && s.phase !== 'roll' ? `Sacaste ${total}${s.doubles ? ' (dobles)' : ''}` : (finished ? '' : turnName);
  if (dice.length && s.phase !== 'roll' && !finished) {
    sub += lines.length ? ` · ${netTxt(viewer)} · ${netTxt(rival)} <button type="button" class="av-link" data-act="showEv">ver</button>` : ' · nadie cobra';
  }
  let btns = '';
  if (canAct && s.phase === 'roll') {
    btns = nav ? '<button type="button" class="av-btn is-main" data-act="roll1">1 dado</button><button type="button" class="av-btn is-main" data-act="roll2">2 dados</button>'
      : '<button type="button" class="av-btn is-main" data-act="roll1">Tirar dado</button>';
  } else if (canAct && s.phase === 'reroll') {
    btns = `<button type="button" class="av-btn" data-act="reroll1">${nav ? 'Repetir 1' : 'Repetir'}</button>${nav ? '<button type="button" class="av-btn" data-act="reroll2">Repetir 2</button>' : ''}<button type="button" class="av-btn is-main" data-act="keep">Me quedo</button>`;
  } else if (building) {
    btns = '<button type="button" class="av-btn" data-act="pass">Pasar</button>';
  }
  const showDice = dice.length && s.phase !== 'roll' && !finished;
  const bar = `
    <section class="av-panel av-bar ${canAct ? 'is-mine' : ''}">
      ${showDice ? `<div class="av-bar-dice">${dice.map(v => diceFace(v, shake ? 'shake' : '')).join('')}</div>` : ''}
      <div class="av-status">${s.extraTurn && !finished ? '<span class="av-extra">Turno extra del Berserker</span>' : ''}<small>${sub}</small><b>${msg}</b></div>
      ${btns ? `<div class="av-btns ${(btns.match(/<button/g) || []).length > 2 ? 'is-many' : ''}">${btns}</div>` : ''}
    </section>`;

  // ---- Ventanas encima: El Thing, cobros y fin ----
  let over = '';
  if (s.phase === 'trade' && !finished && canAct) {
    const mine = cityIds(cities[turn]).filter(id => CARTA[id].color !== 'negro');
    const theirs = cityIds(cities[1 - turn]).filter(id => CARTA[id].color !== 'negro');
    const ready = tradeSel.give && tradeSel.take;
    const pickRow = (ids, city, attr, sel) => ids.map(id => cardEl(CARTA[id], { k: `${attr}-${id}`, n: city[id], cls: sel === id ? 'is-sel' : '', data: `data-${attr}="${id}"`, label: cardLabel(CARTA[id]) })).join('');
    over = `
      <div class="av-sheet-bg"></div>
      <div class="av-sheet av-trade" role="dialog" aria-label="El Thing">
        <h3>1. Das uno tuyo</h3>
        <div class="av-row">${pickRow(mine, cities[turn], 'give', tradeSel.give) || '<span class="av-empty">No tienes edificios para dar</span>'}</div>
        <h3>2. Te llevas uno de ${escapeHtml(names[1 - turn])}</h3>
        <div class="av-row">${pickRow(theirs, cities[1 - turn], 'take', tradeSel.take) || '<span class="av-empty">No tiene edificios para cambiar</span>'}</div>
        <p class="av-trade-sum">${ready ? `Das <b>${escapeHtml(CARTA[tradeSel.give].nombre)}</b> y te llevas <b>${escapeHtml(CARTA[tradeSel.take].nombre)}</b>` : 'Toca una carta de cada fila'}</p>
        <div class="av-btns">
          <button type="button" class="av-btn is-main" data-act="trade" ${ready ? '' : 'disabled'}>Cambiar</button>
          <button type="button" class="av-btn" data-act="skipTrade">No cambiar</button>
        </div>
      </div>`;
  } else if (finished) {
    const w = s.winner;
    const won = Number.isInteger(w);
    const title = !won ? 'Fin de la partida' : isOnline ? (w === myIndex ? '¡Has ganado!' : `Gana ${escapeHtml(names[w])}`) : `Gana ${escapeHtml(names[w])}`;
    over = `
      <div class="av-sheet-bg"></div>
      <div class="av-sheet av-end" role="dialog" aria-label="Fin de la partida">
        <h2>${title}</h2>
        ${won ? `<p>${escapeHtml(names[w])} ha reclutado a los 4 personajes.</p>` : ''}
        <p>${escapeHtml(names[0])}: ${coin(coins[0] ?? 0)} · ${escapeHtml(names[1])}: ${coin(coins[1] ?? 0)}</p>
        <button type="button" class="av-btn is-main" data-act="newGame">Jugar otra vez</button>
      </div>`;
  } else if (showEv && lines.length) {
    over = `
      <div class="av-sheet-bg" data-act="hideEv"></div>
      <div class="av-sheet av-events" role="dialog" aria-label="Cobros de la tirada">
        <h3>Cobros de la tirada</h3>
        <ul>${lines.join('')}</ul>
        <p class="av-net">${netTxt(viewer)} · ${netTxt(rival)}</p>
        <button type="button" class="av-btn" data-act="hideEv">Cerrar</button>
      </div>`;
  }

  // ---- Carta grande (hoja inferior): comprar o solo leerla ----
  let sheet = '';
  if (pick && !finished) {
    const item = CARTA[pick.id] || PERSONAJE[pick.id];
    if (item) {
      const buying = pick.kind !== 'view';
      const verb = pick.kind === 'card' ? 'Construir' : 'Reclutar a';
      const why = building && buying ? (pick.kind === 'card' ? cardReason(s, turn, pick.id) : crewReason(s, turn, pick.id)) : '';
      const canBuy = building && buying && !why;
      const msg2 = !buying ? '' : canBuy ? `Te quedarán ${coin((coins[turn] ?? 0) - item.coste)}`
        : building ? `<b class="av-sheet-why">${escapeHtml(why)}</b>`
        : 'Podrás comprar en tu turno, después de tirar los dados.';
      sheet = `
        <div class="av-sheet-bg" data-act="cancelPick"></div>
        <div class="av-sheet" role="dialog" aria-label="${canBuy ? 'Confirmar compra' : 'Ver carta'}">
          <div class="av-sheet-card"><img class="av-carta-img" src="${item.carta}" alt="${escapeHtml(cardLabel(item))}"></div>
          ${msg2 ? `<p>${msg2}</p>` : ''}
          ${canBuy ? `<button type="button" class="av-btn is-main" data-act="confirmPick">${verb} ${escapeHtml(item.nombre)} por ${item.coste}</button>` : ''}
          <button type="button" class="av-btn" data-act="cancelPick">${canBuy ? 'Cancelar' : 'Cerrar'}</button>
        </div>`;
    }
  }

  paint(container, `
    <div class="av ${pick ? 'has-sheet' : ''}">
      <div class="av-slot" data-k="rival">${rivalBar}</div>
      <div class="av-slot" data-k="market">${marketSec}</div>
      <div class="av-slot" data-k="mine">${myVillage}</div>
      <div class="av-slot" data-k="bar">${bar}</div>
      <div class="av-slot" data-k="over">${over}</div>
      <div class="av-slot" data-k="sheet">${sheet}</div>
    </div>`);
  fit(container);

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
    showEv: () => { showEv = true; rerender(); },
    hideEv: () => { showEv = false; rerender(); },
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
    pick: (v) => { const [kind, id] = v.split(':'); pick = { kind, id, buy: building && kind !== 'view' }; rerender(); },
    give: (v) => { tradeSel.give = v; rerender(); },
    take: (v) => { tradeSel.take = v; rerender(); },
  };
}
