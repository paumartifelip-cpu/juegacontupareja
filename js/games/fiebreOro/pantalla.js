// Fiebre del Oro — pantalla. Solo pinta el estado y envía acciones; las reglas están en reglas.js.
// Móvil en vertical primero: rival arriba (franja), tu mesa por colecciones en el centro,
// tu mano en abanico y la barra de turno abajo. Sin desplazarse: fit() reparte el alto.
import { escapeHtml } from '../../utils.js';
import { COLECCIONES, ORDEN_COLECCIONES, CARTA, PLANTILLAS, MAX_JUGADAS, MAX_MANO, COLECCIONES_PARA_GANAR } from './datos.js';
import {
  getActor, completa, renta, suelto, colDe, pagables, autoPago, puedeJugar, coloresCobro, coleccionesCompletas,
} from './reglas.js';

// ---- Estado solo de la pantalla (no viaja por la red) ----
let sel = null;        // { k, from:'hand'|'mesa'|'rival'|'rivalMesa', step, dobles, target }
let uiKey = '';
let payKey = '';
let paySel = new Set();
let lastArgs = null;
let handlers = null;

const RATIO = 893 / 600;
const esc = (t) => escapeHtml(String(t ?? ''));
const plural = (n, uno, varios) => (n === 1 ? uno : varios);
const coin = (n, cls = '') => `<span class="fo-coin ${cls}">${n}</span>`;
const rerender = () => { if (lastArgs) renderGame(...lastArgs); };

// Chip de color con el nombre (nunca solo color)
const colChip = (col, extra = '') => {
  const c = COLECCIONES[col];
  return `<span class="fo-chip" style="--c:${c.color};--t:${c.tinta}"><i></i>${esc(c.nombre)}${extra}</span>`;
};

function cardEl(k, { key = `c-${k}`, data = '', cls = '', label = '', badge = '' } = {}) {
  const c = CARTA[k];
  if (!c) return '';
  const tag = data ? 'button type="button"' : 'div';
  const end = data ? 'button' : 'div';
  return `<${tag} data-k="${key}" class="fo-c ${cls}" ${data} aria-label="${esc(label || c.nombre)}"><img src="${c.carta}" alt="" draggable="false">${badge}</${end}>`;
}

const cardLabel = (k) => {
  const c = CARTA[k];
  if (!c) return '';
  const cols = c.cols && !c.todas ? ` (${c.cols.map(x => COLECCIONES[x].nombre).join(' o ')})` : '';
  const txt = c.tipo === 'dinero' ? `Vale ${c.valor} de oro` : c.texto || '';
  return `${c.nombre}${cols}. ${txt}${c.valor ? ` Vale ${c.valor} de oro.` : ''}`;
};

// ---- Pintado sin parpadeo (igual que en Aldea Vikinga) ----
function syncAttrs(from, to) {
  for (const a of [...from.attributes]) if (!to.hasAttribute(a.name)) from.removeAttribute(a.name);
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

// Los dibujos se cargan poco a poco al empezar, para que no aparezcan de golpe al robar.
let preloaded = false;
function preloadImages() {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  const srcs = [...new Set(Object.values(PLANTILLAS).map(p => p.carta))];
  let i = 0;
  const next = () => { if (i >= srcs.length) return; const im = new Image(); im.onload = im.onerror = next; im.src = srcs[i++]; };
  for (let n = 0; n < 4; n++) next();
}

// ---- Ajuste al hueco: nada de bajar ----
function fit(container) {
  if (typeof window === 'undefined' || !container || typeof container.querySelector !== 'function') return;
  const fo = container.querySelector('.fo');
  if (!fo || typeof fo.getBoundingClientRect !== 'function') return;
  const top = fo.getBoundingClientRect().top + (window.scrollY || 0);
  const dock = document.querySelector('.chat-dock:not(.hidden)');
  const dockH = dock ? dock.getBoundingClientRect().height + 8 : 0;
  const minH = window.innerWidth > window.innerHeight ? 270 : 380;
  const h = Math.max(minH, Math.floor(window.innerHeight - top - dockH - 6));
  fo.style.setProperty('--fo-h', `${h}px`);
  const extra = document.documentElement.scrollHeight - window.innerHeight;
  if (extra > 0 && extra < 200) fo.style.setProperty('--fo-h', `${Math.max(minH, h - extra)}px`);

  // Mano en abanico
  const fan = fo.querySelector('.fo-fan');
  if (fan) {
    const n = Math.max(1, fan.querySelectorAll('.fo-fan-i').length);
    const W = fan.clientWidth - 8, H = fan.clientHeight - 10;
    const w = Math.min(H / RATIO, W / (1 + 0.42 * (n - 1)), 180);
    fan.style.setProperty('--w', `${Math.max(40, Math.floor(w))}px`);
  }

  // Tu mesa: busca el tamaño de carta más grande con el que caben todas las colecciones
  const g = fo.querySelector('.fo-groups');
  if (g) {
    const groups = [...g.querySelectorAll(':scope > .fo-g')];
    const W = g.clientWidth, H = g.clientHeight, gap = 6;
    const head = 42, off = 0.2;
    // Primero con columnas cómodas; si no caben, más estrechas; si aun así no, la mesa se desplaza por dentro.
    let best = null;
    for (const minG of W < 420 ? [72, 58] : [84, 62]) {
      for (let cw = 130; cw >= (minG > 62 ? 32 : 22); cw -= 2) {
        const gw = Math.max(cw + 6, minG);
        const cols = Math.max(1, Math.floor((W + gap) / (gw + gap)));
        let total = 0;
        for (let r = 0; r < groups.length; r += cols) {
          const maxN = Math.max(...groups.slice(r, r + cols).map(x => Number(x.dataset.n) || 1));
          total += head + cw * RATIO * (1 + off * (maxN - 1)) + 4 + (r ? gap : 0);
        }
        if (total <= H - 2) { best = { cw, gw }; break; }
      }
      if (best) break;
    }
    const roll = !best;
    best ||= { cw: 44, gw: 76 };
    g.classList.toggle('is-roll', roll);
    g.classList.toggle('is-tight', best.gw < 72);
    g.style.setProperty('--cw', `${best.cw}px`);
    g.style.setProperty('--gw', `${best.gw}px`);
  }
}

function bindOnce(container) {
  if (!container || typeof container.addEventListener !== 'function' || container.__foBound) return;
  container.__foBound = true;
  if (typeof window !== 'undefined') {
    let raf = 0;
    const refit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => fit(container)); };
    window.addEventListener('resize', refit);
    window.visualViewport?.addEventListener('resize', refit);
  }
  container.addEventListener('click', (ev) => {
    const el = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!el || !container.contains(el) || !handlers || !el.closest('.fo')) return;
    if (el.disabled) return;
    const [a, ...rest] = el.dataset.act.split(':');
    handlers[a]?.(...rest);
  });
}

// ---- Piezas de la pantalla ----
function rivalStrip(s, rival, names, finished, restart) {
  const p = s.players[rival];
  const hand = (p.hand || []).length;
  const bank = (p.bank || []).reduce((a, k) => a + (CARTA[k]?.valor || 0), 0);
  const done = coleccionesCompletas(p).length;
  const cols = ORDEN_COLECCIONES.filter(c => (p.mesa[c] || []).length);
  const tiles = cols.map(col => {
    const ks = p.mesa[col];
    const c = COLECCIONES[col];
    const ok = completa(p, col);
    const m = p.mejoras[col] || {};
    return `<div class="fo-rg ${ok ? 'is-done' : ''}" data-k="rg-${col}" style="--c:${c.color};--t:${c.tinta}">
      <span class="fo-rg-h">${esc(c.nombre)} <b>${Math.min(ks.length, c.size)}/${c.size}${ok ? ' ✓' : ''}</b>${m.pozo ? ' +Pozo' : ''}${m.maquina ? ' +Máq.' : ''}</span>
      <span class="fo-rg-cards">${ks.map(k => `<img data-k="ri-${k}" src="${CARTA[k].carta}" alt="">`).join('')}</span>
    </div>`;
  }).join('');
  return `
    <section class="fo-panel fo-rival" aria-label="Rival">
      <div class="fo-rival-top">
        <span class="fo-rival-name ${s.turn === rival && !finished ? 'is-turn' : ''}">${esc(names[rival])}</span>
        <span class="fo-backs" aria-label="${hand} ${plural(hand, 'carta', 'cartas')} en la mano"><span class="fo-back"></span><span class="fo-back"></span><b>${hand}</b></span>
        <span class="fo-stat" aria-label="Banco: ${bank} de oro">Banco ${coin(bank)}</span>
        <span class="fo-prog" aria-label="Colecciones completas ${done} de ${COLECCIONES_PARA_GANAR}">★ ${done}/${COLECCIONES_PARA_GANAR}</span>
        ${typeof restart === 'function' ? '<button type="button" class="fo-restart" data-act="restart" aria-label="Reiniciar partida" title="Reiniciar partida">↺</button>' : ''}
      </div>
      <button type="button" class="fo-rival-mesa" data-act="viewRival" aria-label="Ver la mesa de ${esc(names[rival])}">${tiles || '<span class="fo-empty">Sin lugares en la mesa</span>'}</button>
    </section>`;
}

function groupEl(p, col, { tap = '', pickable = null, keyPre = 'g' } = {}) {
  const ks = p.mesa[col] || [];
  const c = COLECCIONES[col];
  const ok = completa(p, col);
  const m = p.mejoras[col] || {};
  const r = renta(p, col);
  const cards = ks.map(k => {
    const can = pickable ? pickable(k) : null;
    const data = can === false ? '' : (can ? `data-act="${can}"` : (tap ? `data-act="${tap}:${k}"` : ''));
    return cardEl(k, { key: `${keyPre}c-${k}`, data, cls: `${CARTA[k].tipo === 'comodin' ? 'is-wild' : ''} ${can === false ? 'is-off' : ''}`, label: cardLabel(k) });
  }).join('');
  return `<div class="fo-g ${ok ? 'is-done' : ''}" data-k="${keyPre}-${col}" data-n="${ks.length}" style="--c:${c.color};--t:${c.tinta}">
    <div class="fo-gh"><b>${esc(c.nombre)}</b><span>${Math.min(ks.length, c.size)}/${c.size}${ok ? ' ✓' : ''} · ${coin(r, 'fo-coin-sm')}</span></div>
    <div class="fo-stack">${cards}</div>
    ${m.pozo || m.maquina ? `<div class="fo-mej">${m.pozo ? '<span>Pozo +3</span>' : ''}${m.maquina ? '<span>Máquina +4</span>' : ''}</div>` : ''}
  </div>`;
}

function myTable(s, viewer, isMe, names, canTurn) {
  const p = s.players[viewer];
  const bank = p.bank.reduce((a, k) => a + CARTA[k].valor, 0);
  const done = coleccionesCompletas(p).length;
  const cols = ORDEN_COLECCIONES.filter(c => (p.mesa[c] || []).length);
  const top = p.bank[p.bank.length - 1];
  const bankEl = `<div class="fo-g fo-bank" data-k="g-bank" data-n="1">
      <div class="fo-gh"><b>Banco</b><span>${p.bank.length} ${plural(p.bank.length, 'carta', 'cartas')}</span></div>
      <div class="fo-stack">${top ? `<button type="button" data-k="bank-top" class="fo-c ${p.bank.length > 1 ? 'is-pile' : ''}" data-act="viewBank" aria-label="Banco: ${bank} de oro"><img src="${CARTA[top].carta}" alt="" draggable="false"><span class="fo-bank-sum">${bank}<small>oro</small></span></button>` : `<div class="fo-c fo-c-empty" data-k="bank-empty"><span class="fo-bank-sum">0<small>oro</small></span></div>`}</div>
    </div>`;
  const groups = cols.map(col => groupEl(p, col, { tap: canTurn ? 'mesa' : 'view' })).join('');
  return `
    <section class="fo-panel fo-me" aria-label="Tu mesa">
      <div class="fo-me-top">
        <h3>${isMe ? 'Tu mesa' : `Mesa de ${esc(names[viewer])}`}</h3>
        <span class="fo-prog ${done ? 'is-on' : ''}">★ Colecciones ${done}/${COLECCIONES_PARA_GANAR}</span>
      </div>
      <div class="fo-groups">${bankEl}${groups}${cols.length ? '' : '<p class="fo-empty fo-hint" data-k="hint">Pon lugares de tu mano en la mesa. Gana quien complete 3 colecciones.</p>'}</div>
    </section>`;
}

// ---- Hoja de la carta tocada ----
function sheetHtml(s, viewer, ctxNames, st) {
  const { myTurn, playsLeft } = st;
  const p = s.players[viewer]; const r = s.players[1 - viewer];
  const k = sel.k; const c = CARTA[k];
  const bigCard = (kk = k) => `<div class="fo-sheet-card"><img src="${CARTA[kk].carta}" alt="${esc(cardLabel(kk))}"></div>`;
  const closeBtn = (txt = 'Cerrar') => `<button type="button" class="fo-btn" data-act="close">${txt}</button>`;
  const back = '<button type="button" class="fo-btn" data-act="back">Atrás</button>';
  const wrap = (inner, cls = '') => `<div class="fo-sheet-bg" data-act="close"></div><div class="fo-sheet ${cls}" role="dialog" aria-label="${esc(c?.nombre || 'Carta')}">${inner}</div>`;

  if (sel.from === 'previo') {
    const items = s.previo?.items || [];
    return wrap(`<h3>Qué ha hecho ${esc(ctxNames[1 - viewer])}</h3><ol class="fo-news-list">${items.map(x => `<li>${esc(x)}</li>`).join('')}</ol>${closeBtn()}`);
  }
  if (sel.from === 'bank') {
    const tot = p.bank.reduce((a, kk) => a + CARTA[kk].valor, 0);
    return wrap(`<h3>Tu banco: ${coin(tot)} de oro</h3>
      <div class="fo-pick-row">${p.bank.map(kk => cardEl(kk, { key: `bk-${kk}`, label: cardLabel(kk) })).join('') || '<span class="fo-empty">Vacío</span>'}</div>
      <p class="fo-note">Con el banco pagas lo que te pida el rival.</p>${closeBtn()}`, 'is-wide');
  }
  if (sel.from === 'rivalMesa') {
    const cols = ORDEN_COLECCIONES.filter(cc => (r.mesa[cc] || []).length);
    const bank = r.bank.reduce((a, kk) => a + CARTA[kk].valor, 0);
    return wrap(`<h3>Mesa de ${esc(ctxNames[1 - viewer])} · banco ${coin(bank)}</h3>
      <div class="fo-pick-groups">${cols.map(cc => groupEl(r, cc, { keyPre: 'vr' })).join('') || '<span class="fo-empty">Aún no tiene lugares</span>'}</div>${closeBtn()}`, 'is-wide');
  }
  if (!c) return '';

  // Carta de tu mesa: leerla, o cambiar de colección un mapa (gratis)
  if (sel.from === 'mesa') {
    const cur = colDe(p, k);
    const opts = c.tipo === 'comodin' && myTurn ? c.cols.filter(cc => cc !== cur) : [];
    return wrap(`${bigCard()}
      ${opts.length ? `<p class="fo-note">Mover este mapa a otra colección (no gasta jugada):</p><div class="fo-opts">${opts.map(cc => `<button type="button" class="fo-opt" data-act="recolor:${cc}">${colChip(cc, ` <small>${(p.mesa[cc] || []).length}/${COLECCIONES[cc].size}</small>`)}</button>`).join('')}</div>` : ''}
      ${closeBtn()}`);
  }
  if (sel.from !== 'hand') return wrap(`${bigCard()}${closeBtn()}`);

  // Carta de tu mano
  if (!myTurn) {
    return wrap(`${bigCard()}<p class="fo-note">${st.discard ? '' : 'Podrás jugarla en tu turno.'}</p>${st.discard ? `<button type="button" class="fo-btn is-main" data-act="discard:${k}">Descartar</button>` : ''}${closeBtn()}`);
  }
  const noPlays = playsLeft <= 0;
  const step = sel.step || 'menu';
  const sub = (txt) => `<div class="fo-sheet-head">${cardEl(k, { key: 'sh-mini', cls: 'fo-mini' })}<h3>${txt}</h3></div>`;

  if (step === 'menu') {
    let btns = '';
    if (noPlays) btns = '<p class="fo-why">Ya has jugado 3 cartas este turno. Termina el turno.</p>';
    else if (c.tipo === 'lugar') {
      const cc = c.cols[0];
      btns = `<button type="button" class="fo-btn is-main" data-act="place:${cc}">Poner en mesa · ${colChip(cc)}</button>`;
    } else if (c.tipo === 'comodin') {
      btns = `<p class="fo-note">Ponlo en una colección:</p><div class="fo-opts ${c.cols.length > 4 ? 'is-many' : ''}">${c.cols.map(cc => `<button type="button" class="fo-opt" data-act="place:${cc}">${colChip(cc, ` <small>${(p.mesa[cc] || []).length}/${COLECCIONES[cc].size}</small>`)}</button>`).join('')}</div>`;
    } else if (c.tipo === 'dinero') {
      btns = `<button type="button" class="fo-btn is-main" data-act="bank">Al banco · ${coin(c.valor)}</button>`;
    } else {
      const ok = puedeJugar(s, viewer, k);
      btns = `<button type="button" class="fo-btn is-main" data-act="play" ${ok === true ? '' : 'disabled'}>Jugar</button>
        ${ok === true ? '' : `<p class="fo-why">${esc(ok)}</p>`}
        <button type="button" class="fo-btn is-gold2" data-act="bank">Guardar como ${c.valor} de oro</button>`;
    }
    return wrap(`${bigCard()}${btns}<p class="fo-note">Jugadas ${s.plays}/${MAX_JUGADAS}</p>${closeBtn('Cancelar')}`);
  }

  if (step === 'cobro') {
    const cols = coloresCobro(s, viewer, k);
    const fiebres = p.hand.filter(x => CARTA[x]?.accion === 'fiebre');
    const maxD = Math.min(fiebres.length, playsLeft - 1);
    const d = Math.min(sel.dobles || 0, maxD);
    const mult = 2 ** d;
    return wrap(`${sub('Cobrar el paso: ¿de qué colección?')}
      <div class="fo-opts">${cols.map(cc => `<button type="button" class="fo-opt" data-act="cobro:${cc}">${colChip(cc)} <span class="fo-opt-r">cobras ${coin(renta(p, cc) * mult)}</span></button>`).join('')}</div>
      ${maxD > 0 ? `<button type="button" class="fo-toggle ${d ? 'is-on' : ''}" data-act="dobles" aria-pressed="${d ? 'true' : 'false'}"><span class="fo-box">${d ? '✓' : ''}</span>Doblar con Fiebre del oro${d > 1 ? ` ×${d}` : ''} <small>(gasta ${plural(d || 1, 'una jugada', `${d} jugadas`)} más)</small></button>` : ''}
      ${back}`);
  }
  if (step === 'saltar' || step === 'trato1') {
    const opts = ORDEN_COLECCIONES.filter(cc => (r.mesa[cc] || []).some(x => suelto(r, x)));
    return wrap(`${sub(step === 'saltar' ? 'Elige el lugar del rival que te llevas' : '1. Elige el lugar del rival que quieres')}
      <div class="fo-pick-groups">${opts.map(cc => groupEl(r, cc, { keyPre: 'pr', pickable: x => (suelto(r, x) ? `target:${x}` : false) })).join('')}</div>
      <p class="fo-note">Solo lugares que no estén en una colección completa.</p>${back}`, 'is-wide');
  }
  if (step === 'trato2') {
    const opts = ORDEN_COLECCIONES.filter(cc => (p.mesa[cc] || []).some(x => suelto(p, x)));
    return wrap(`${sub(`2. Elige qué lugar tuyo le das a cambio de ${esc(CARTA[sel.target].nombre)}`)}
      <div class="fo-pick-groups">${opts.map(cc => groupEl(p, cc, { keyPre: 'pm', pickable: x => (suelto(p, x) ? `mio:${x}` : false) })).join('')}</div>${back}`, 'is-wide');
  }
  if (step === 'asalto') {
    const opts = coleccionesCompletas(r);
    return wrap(`${sub('¿Qué colección completa le quitas?')}
      <div class="fo-pick-groups">${opts.map(cc => `<button type="button" class="fo-pick-g" data-k="pa-${cc}" data-act="col:${cc}">${groupEl(r, cc, { keyPre: 'pa' })}</button>`).join('')}</div>${back}`, 'is-wide');
  }
  if (step === 'mejora') {
    const isPozo = c.accion === 'pozo';
    const opts = ORDEN_COLECCIONES.filter(cc => completa(p, cc) && COLECCIONES[cc].mejorable && (isPozo ? !p.mejoras[cc]?.pozo : (p.mejoras[cc]?.pozo && !p.mejoras[cc]?.maquina)));
    return wrap(`${sub(`¿En qué colección pones ${esc(c.nombre)}?`)}
      <div class="fo-opts">${opts.map(cc => `<button type="button" class="fo-opt" data-act="col:${cc}">${colChip(cc)} <span class="fo-opt-r">renta ${coin(renta(p, cc))} → ${coin(renta(p, cc) + (isPozo ? 3 : 4))}</span></button>`).join('')}</div>${back}`);
  }
  return '';
}

// ---- Responder a una carta del rival ----
function respondHtml(s, viewer, names) {
  const pd = s.pending;
  const p = s.players[viewer];
  const tengo = p.hand.some(x => CARTA[x]?.accion === 'nihablar');
  const rival = names[1 - viewer];
  const played = pd.carta || pd.k;
  let what = ''; let mine = ''; let extra = '';
  const nm = (k) => `<b>${esc(CARTA[k].nombre)}</b>`;
  if (pd.accion === 'saltar') { what = `Quiere llevarse tu ${nm(pd.k)}.`; mine = `ibas a llevarte su ${nm(pd.k)}.`; extra = cardEl(pd.k, { key: 'rs-t', cls: 'fo-mini' }); }
  else if (pd.accion === 'trato') { what = `Quiere cambiar su ${nm(pd.mio)} por tu ${nm(pd.k)}.`; mine = `ibas a cambiar tu ${nm(pd.mio)} por su ${nm(pd.k)}.`; extra = `${cardEl(pd.mio, { key: 'rs-m', cls: 'fo-mini' })}<span class="fo-swap" aria-hidden="true">⇄</span>${cardEl(pd.k, { key: 'rs-t', cls: 'fo-mini' })}`; }
  else if (pd.accion === 'asalto') { what = `Quiere llevarse tu colección ${colChip(pd.col)} entera.`; mine = `ibas a llevarte su colección ${colChip(pd.col)}.`; }
  else { what = `${esc(pd.motivo || '')}: te pide ${coin(pd.amount)} de oro.`; mine = `le pedías ${coin(pd.amount)} de oro (${esc(pd.motivo || '')}).`; }
  const nhImg = PLANTILLAS.nihablar.carta;
  const iAmTarget = pd.nos % 2 === 0;
  const body = iAmTarget
    ? `<h3>${esc(rival)} te juega una carta</h3>
       <div class="fo-resp">${played && CARTA[played] ? `<div class="fo-resp-card"><img src="${CARTA[played].carta}" alt="${esc(cardLabel(played))}"></div>` : ''}<div class="fo-resp-txt"><p>${what}</p>${extra ? `<div class="fo-resp-x">${extra}</div>` : ''}${pd.nos ? '<p class="fo-note">Tu ¡Ni hablar! ha sido contraatacado.</p>' : ''}</div></div>
       ${tengo ? '<button type="button" class="fo-btn is-main" data-act="nohablar">¡Ni hablar, forastero!</button>' : ''}
       <button type="button" class="fo-btn" data-act="accept">Aceptar</button>`
    : `<h3>${esc(rival)} te dice «¡Ni hablar, forastero!»</h3>
       <div class="fo-resp"><div class="fo-resp-card"><img src="${nhImg}" alt="¡Ni hablar, forastero!"></div><div class="fo-resp-txt"><p>Te anula la carta: ${mine}</p><p class="fo-note">Si tienes otro ¡Ni hablar!, puedes contraatacar.</p></div></div>
       ${tengo ? '<button type="button" class="fo-btn is-main" data-act="nohablar">Contraatacar con ¡Ni hablar!</button>' : ''}
       <button type="button" class="fo-btn" data-act="accept">Dejarlo</button>`;
  return `<div class="fo-sheet-bg"></div><div class="fo-sheet fo-respond" role="dialog" aria-label="Responder">${body}</div>`;
}

// ---- Pagar ----
function payHtml(s, viewer, names) {
  const pd = s.pending;
  const p = s.players[viewer];
  const disp = pagables(p);
  const sum = [...paySel].reduce((a, k) => a + (CARTA[k]?.valor || 0), 0);
  const all = disp.reduce((a, k) => a + CARTA[k].valor, 0);
  const ok = sum >= pd.amount || paySel.size === disp.length || sum >= all;
  const where = (k) => {
    if (p.bank.includes(k)) return 'Banco';
    const col = colDe(p, k);
    if (col) return COLECCIONES[col].nombre;
    return 'Mejora';
  };
  const chips = disp.map(k => {
    const on = paySel.has(k);
    const col = colDe(p, k);
    const st = col ? `style="--c:${COLECCIONES[col].color};--t:${COLECCIONES[col].tinta}"` : '';
    return `<button type="button" data-k="pay-${k}" class="fo-pay-c ${on ? 'is-on' : ''} ${col ? 'is-place' : ''}" ${st} data-act="toggle:${k}" aria-pressed="${on}">
      <img src="${CARTA[k].carta}" alt=""><span class="fo-pay-v">${coin(CARTA[k].valor)}</span><span class="fo-pay-w">${esc(where(k))}</span>${on ? '<span class="fo-pay-ok">✓</span>' : ''}</button>`;
  }).join('');
  return `<div class="fo-sheet-bg"></div><div class="fo-sheet fo-pay is-wide" role="dialog" aria-label="Pagar">
    <h3>Pagas a ${esc(names[1 - viewer])}: ${coin(pd.amount)} <small>${esc(pd.motivo || '')}</small></h3>
    <p class="fo-note">Toca las cartas con las que pagas. No se devuelve el cambio.</p>
    <div class="fo-pay-grid">${chips}</div>
    <p class="fo-pay-sum ${ok ? 'is-ok' : ''}">Llevas ${coin(sum)} de ${coin(pd.amount)}${!ok ? ` · faltan ${pd.amount - sum}` : sum > pd.amount ? ` · sobran ${sum - pd.amount}` : ''}</p>
    <button type="button" class="fo-btn is-main" data-act="pay" ${ok ? '' : 'disabled'}>Pagar ${sum}</button>
  </div>`;
}

// ---- Pantalla ----
export function renderGame(container, s, ctx) {
  lastArgs = [container, s, ctx];
  const { isOnline = false, myIndex = 0, names: rawNames = [], dispatch = () => {}, restart } = ctx || {};
  const names = [rawNames[0] || 'Jugador 1', rawNames[1] || 'Jugador 2'];
  const finished = s.status === 'finished';
  const actor = getActor(s);
  const viewer = isOnline ? myIndex : actor;
  const rival = 1 - viewer;
  const me = s.players[viewer];
  const pd = s.pending;
  const canAct = !finished && actor === viewer;
  const myTurn = canAct && s.turn === viewer && !pd;
  const discard = canAct && pd?.type === 'discard';
  const playsLeft = MAX_JUGADAS - s.plays;
  const isMe = isOnline || true;

  const key = `${s.turn}-${s.seq}-${pd?.type || ''}-${pd?.nos ?? ''}`;
  if (key !== uiKey) {
    uiKey = key;
    if (sel && sel.from === 'hand' && sel.step && sel.step !== 'menu') sel = null;
  }
  if (sel?.from === 'hand' && !me.hand.includes(sel.k)) sel = null;
  if (sel?.from === 'mesa' && !colDe(me, sel.k)) sel = null;
  if (pd && pd.type !== 'discard' && canAct) sel = null;

  // ---- Mano en abanico ----
  const hand = me.hand.filter(k => CARTA[k]);
  const fan = `
    <section class="fo-hand ${discard ? 'is-discard' : ''}" aria-label="Tu mano">
      <div class="fo-fan" style="--n:${Math.max(1, hand.length)}">${hand.map(k => `<span data-k="w-${k}" class="fo-fan-i">${cardEl(k, { key: `h-${k}`, data: `data-act="${discard ? 'discard' : 'hand'}:${k}"`, label: `${cardLabel(k)}${discard ? ' Toca para descartar.' : ''}` })}</span>`).join('') || '<span class="fo-empty">Sin cartas en la mano</span>'}</div>
    </section>`;

  // ---- Barra de abajo ----
  let msg = ''; let sub = '';
  const deckN = (s.deck || []).length;
  const lastLog = [...(s.log || [])].reverse().find(t => t !== 'Nuevo turno') || '';
  if (finished) msg = 'Fin de la partida';
  else if (discard) { const n = hand.length - MAX_MANO; msg = `Descarta ${n} ${plural(n, 'carta', 'cartas')}`; sub = `Máximo ${MAX_MANO} en la mano · toca una`; }
  else if (pd && !canAct) msg = pd.type === 'pay' ? `${esc(names[actor])} te está pagando…` : `Esperando a ${esc(names[actor])}…`;
  else if (myTurn) { msg = isOnline ? 'Tu turno' : `Turno de ${esc(names[viewer])}`; sub = 'Toca una carta de tu mano'; }
  else if (!canAct) msg = `Turno de ${esc(names[s.turn])}…`;
  // Al empezar tu turno: qué ha hecho el otro en el suyo (tocar para verlo entero)
  const news = myTurn && s.plays === 0 && s.previo?.j === rival && s.previo.items?.length
    ? `<button type="button" class="fo-news" data-act="viewPrevio"><b>${esc(names[rival])}:</b> ${esc(s.previo.items.join(' · '))}</button>` : '';
  const pips = Array.from({ length: MAX_JUGADAS }, (_, i) => `<i class="${i < s.plays ? 'on' : ''}"></i>`).join('');
  const bar = `
    <section class="fo-panel fo-bar ${myTurn || discard ? 'is-mine' : ''}">
      <div class="fo-status"><b>${msg}</b>${news || `<small>${sub || esc(lastLog)}</small>`}</div>
      <div class="fo-meta">
        <span class="fo-plays" aria-label="Jugadas ${s.plays} de ${MAX_JUGADAS}"><span class="fo-pips">${pips}</span>Jugadas ${s.plays}/${MAX_JUGADAS}</span>
        <span class="fo-deck" aria-label="Quedan ${deckN} cartas en el mazo"><span class="fo-back"></span>${deckN}</span>
      </div>
      ${myTurn ? `<button type="button" class="fo-btn is-main fo-end" data-act="end">Terminar turno</button>` : ''}
    </section>`;

  // ---- Ventanas encima ----
  let over = '';
  if (finished) {
    const w = s.winner;
    const won = Number.isInteger(w);
    const title = !won ? 'Fin de la partida' : (isOnline && w === myIndex) ? '¡Has ganado!' : `Gana ${esc(names[w])}`;
    const cols = won ? coleccionesCompletas(s.players[w]) : [];
    over = `<div class="fo-sheet-bg"></div><div class="fo-sheet fo-end" role="dialog" aria-label="Fin de la partida">
      <h2>${title}</h2>
      ${won ? `<p>${esc(names[w])} ha completado ${cols.length} colecciones:</p><div class="fo-opts">${cols.map(c => `<span class="fo-opt">${colChip(c)}</span>`).join('')}</div>` : ''}
      ${typeof restart === 'function' ? '<button type="button" class="fo-btn is-main" data-act="restart">Jugar otra vez</button>' : ''}
    </div>`;
  } else if (canAct && pd?.type === 'respond') {
    over = respondHtml(s, viewer, names);
  } else if (canAct && pd?.type === 'pay') {
    const pk = `${s.seq}-${pd.from}-${pd.amount}`;
    if (pk !== payKey) { payKey = pk; paySel = new Set(autoPago(s, viewer, pd.amount)); }
    over = payHtml(s, viewer, names);
  }

  const sheet = sel && !over ? sheetHtml(s, viewer, names, { myTurn, playsLeft, discard }) : '';

  paint(container, `
    <div class="fo ${sheet || over ? 'has-sheet' : ''}">
      <div class="fo-slot" data-k="rival">${rivalStrip(s, rival, names, finished, restart)}</div>
      <div class="fo-slot" data-k="mine">${myTable(s, viewer, isMe, names, myTurn)}</div>
      <div class="fo-slot" data-k="hand">${fan}</div>
      <div class="fo-slot" data-k="bar">${bar}</div>
      <div class="fo-slot" data-k="over">${over}</div>
      <div class="fo-slot" data-k="sheet">${sheet}</div>
    </div>`);
  fit(container);
  preloadImages();
  bindOnce(container);

  const go = (a) => { sel = null; dispatch(a); };
  handlers = {
    restart: () => restart?.(),
    close: () => { sel = null; rerender(); },
    back: () => { if (sel) { sel.step = sel.step === 'trato2' ? 'trato1' : 'menu'; sel.target = sel.step === 'trato1' ? null : sel.target; } rerender(); },
    hand: (k) => { sel = { k, from: 'hand', step: 'menu', dobles: 0 }; rerender(); },
    mesa: (k) => { sel = { k, from: 'mesa' }; rerender(); },
    view: (k) => { sel = { k, from: 'view' }; rerender(); },
    viewPrevio: () => { sel = { k: null, from: 'previo' }; rerender(); },
    viewBank: () => { sel = { k: null, from: 'bank' }; rerender(); },
    viewRival: () => { sel = { k: null, from: 'rivalMesa' }; rerender(); },
    discard: (k) => go({ type: 'discard', k }),
    end: () => go({ type: 'end' }),
    bank: () => sel && go({ type: 'bank', k: sel.k }),
    place: (col) => sel && go({ type: 'place', k: sel.k, col }),
    recolor: (col) => sel && go({ type: 'recolor', k: sel.k, col }),
    play: () => {
      if (!sel) return;
      const c = CARTA[sel.k];
      if (c.tipo === 'cobro') sel.step = 'cobro';
      else if (c.accion === 'saltar') sel.step = 'saltar';
      else if (c.accion === 'trato') sel.step = 'trato1';
      else if (c.accion === 'asalto') sel.step = 'asalto';
      else if (c.accion === 'pozo' || c.accion === 'maquina') sel.step = 'mejora';
      else return go({ type: 'play', k: sel.k });
      rerender();
    },
    dobles: () => {
      if (!sel) return;
      const fiebres = me.hand.filter(x => CARTA[x]?.accion === 'fiebre').length;
      const maxD = Math.min(fiebres, playsLeft - 1);
      sel.dobles = ((sel.dobles || 0) + 1) % (maxD + 1);
      rerender();
    },
    cobro: (col) => {
      if (!sel) return;
      const fiebres = me.hand.filter(x => CARTA[x]?.accion === 'fiebre');
      const d = Math.min(sel.dobles || 0, fiebres.length, playsLeft - 1);
      go({ type: 'play', k: sel.k, col, dobles: fiebres.slice(0, d) });
    },
    target: (k) => {
      if (!sel) return;
      if (sel.step === 'saltar') return go({ type: 'play', k: sel.k, target: k });
      sel.target = k; sel.step = 'trato2'; rerender();
    },
    mio: (k) => sel && go({ type: 'play', k: sel.k, target: sel.target, mio: k }),
    col: (col) => sel && go({ type: 'play', k: sel.k, col }),
    nohablar: () => dispatch({ type: 'nohablar' }),
    accept: () => dispatch({ type: 'accept' }),
    toggle: (k) => { if (paySel.has(k)) paySel.delete(k); else paySel.add(k); rerender(); },
    pay: () => { const cards = [...paySel].filter(k => pagables(me).includes(k)); payKey = ''; dispatch({ type: 'pay', cards }); },
  };
}
