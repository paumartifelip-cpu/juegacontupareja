// Dentro de la Ballena — pantalla. Solo pinta el estado y envía acciones; las reglas están en reglas.js.
// Minimalista: dos marcadores, el montón de fichas y una línea de ayuda de alto fijo. Sin desplazarse: fit() calcula el tamaño de ficha.
import { escapeHtml } from '../../utils.js';
import { OBJETOS, ORDEN, COLUMNAS, FILAS, BONUS_COLECCION, situacion, parejas, valorPareja } from './reglas.js';
import { dibujo } from './dibujos.js';

// ---- Estado solo de la pantalla (no viaja por la red) ----
let sel = null;        // id de la ficha elegida
let pista = null;      // [id, id]
let nota = '';         // aviso corto al tocar una ficha que no se puede coger
let vista = { partida: null, seq: -1 };
let lastArgs = null;
let onResize = false;

const esc = (t) => escapeHtml(String(t ?? ''));
const signo = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const puntos = (n) => `${signo(n)} ${Math.abs(n) === 1 ? 'punto' : 'puntos'}`;
const rerender = () => { if (lastArgs) renderGame(...lastArgs); };

// ---- Pintado sin parpadeo (igual que en Fiebre del Oro) ----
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


// ---- Tamaño: que todo quepa sin bajar ----
function fit(container) {
  if (typeof window === 'undefined' || !container || typeof container.querySelector !== 'function') return;
  const ba = container.querySelector('.ba');
  if (!ba || typeof ba.getBoundingClientRect !== 'function') return;
  const top = ba.getBoundingClientRect().top + (window.scrollY || 0);
  const dock = document.querySelector('.chat-dock:not(.hidden)');
  const dockH = dock ? dock.getBoundingClientRect().height + 8 : 0;
  const minH = window.innerWidth > window.innerHeight ? 240 : 360;
  const h = Math.max(minH, Math.floor(window.innerHeight - top - dockH - 6));
  ba.style.setProperty('--ba-h', `${h}px`);
  const extra = document.documentElement.scrollHeight - window.innerHeight;
  if (extra > 0 && extra < 200) ba.style.setProperty('--ba-h', `${Math.max(minH, h - extra)}px`);
  const zona = ba.querySelector('.ba-zona');
  if (!zona) return;
  const W = zona.clientWidth - 4, H = zona.clientHeight - 4;
  // d = grosor de la ficha; el montón ocupa 7 fichas + 3 grosores de ancho y 6 fichas + 3 grosores de alto
  const tw = Math.min(W / (COLUMNAS + 0.33), H / (1.2 * FILAS + 0.33), 104);
  const th = Math.min(tw * 1.38, (H - tw * 0.33) / FILAS);
  ba.style.setProperty('--tw', `${tw.toFixed(2)}px`);
  ba.style.setProperty('--th', `${th.toFixed(2)}px`);
}

// ---- Piezas ----
// El número es lo que ganaría ahora quien mira (con los 3 de más si ya tiene la otra pareja)
function ficha(f, s, quien) {
  const o = OBJETOS[f.k];
  const v = valorPareja(s, f.k, quien);
  const sit = situacion(s.fichas, f);
  const cls = ['ba-f', `is-${sit}`, sel === f.id ? 'is-sel' : '', pista?.includes(f.id) ? 'is-pista' : ''].filter(Boolean).join(' ');
  const z = f.z * 100 + Math.round(f.y * 2) * 8 + Math.round(f.x);
  const estado = sit === 'libre' ? 'libre' : sit === 'tapada' ? 'tiene otra encima' : 'apretada entre dos';
  return `<button type="button" data-k="${f.id}" data-act="f:${f.id}" class="${cls}" style="--x:${f.x};--y:${f.y};--z:${f.z};z-index:${z}" aria-label="${esc(`${o.nombre}, ${puntos(v.total)}${o.otra ? ' y otro turno' : ''}, ${estado}`)}"${sit === 'libre' ? '' : ' aria-disabled="true"'}>`
    + `<span class="ba-cara">${dibujo(f.k)}<b class="ba-n${v.coleccion ? ' is-mas' : ''}">${String(v.total).replace('-', '−')}</b>${o.otra ? OTRA : ''}</span></button>`;
}
const OTRA = '<svg class="ba-otra" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a8 8 0 1 0 2 6" fill="none" stroke="#22304f" stroke-width="3.500" stroke-linecap="round"/><path d="M21.500 2v9h-9z" fill="#22304f"/></svg>';

function marcador(s, i, names) {
  const toca = s.status === 'playing' && s.turn === i;
  return `<section class="ba-j ba-j${i}${toca ? ' is-turno' : ''}" data-k="j${i}" data-j="${i}" aria-label="${esc(names[i])}: ${s.puntos[i]} puntos${toca ? ', le toca' : ''}">
    <span class="ba-nombre">${esc(names[i])}</span><strong class="ba-pts">${s.puntos[i]}</strong>
  </section>`;
}

function textoAyuda(s, names, mia, miIndice, solo) {
  if (s.status === 'finished') return 'El montón está vacío';
  if (nota) return esc(nota);
  if (sel) return 'Ahora toca otra igual';
  const u = s.ultima;
  if (!u) return mia ? 'Toca dos blancas iguales' : `Empieza ${esc(names[s.turn])}`;
  if (u.revuelto) return '¡Estornudo! Otro turno';
  const quien = u.j === miIndice && !solo ? 'Tú' : names[u.j];
  return `${esc(quien)}: ${esc(OBJETOS[u.k].nombre.toLowerCase())} ${signo(u.total)}${u.otra ? ' y repite' : ''}`;
}

function final(s, names, miIndice, solo) {
  const g = s.winner;
  const titulo = g === 'draw' ? 'Empate' : solo ? `Gana ${names[g]}` : g === miIndice ? '¡Has ganado!' : `Gana ${names[g]}`;
  const fila = (i) => {
    const dobles = ORDEN.filter(k => s.botin[i].filter(x => x === k).length > 1).length;
    return `<div class="ba-fila${g === i ? ' is-gana' : ''}"><span>${esc(names[i])}</span><strong>${s.puntos[i]}</strong><small>${s.botin[i].length} parejas · ${dobles} ${dobles === 1 ? 'objeto completo' : 'objetos completos'} (+${dobles * BONUS_COLECCION})${s.primero !== i ? ' · +3 de salida' : ''}</small></div>`;
  };
  return `<div class="ba-fin" data-k="fin" role="dialog" aria-label="Fin de la partida"><div class="ba-fin-caja">
    <small>Habéis salido de la ballena</small><h2>${esc(titulo)}</h2>${fila(0)}${fila(1)}
    <button type="button" class="ba-btn is-gold" data-act="again">Jugar otra vez</button></div></div>`;
}

// ---- La pareja se queda un momento marcada y se desvanece, sin moverse ni crecer ----
function despedir(origen) {
  if (!origen.length || typeof document === 'undefined' || !Element.prototype.animate) return;
  for (const { el, r } of origen) {
    el.className = 'ba-f ba-fantasma';
    el.removeAttribute('data-act'); el.removeAttribute('data-k');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--tw:${r.width}px`;
    document.body.appendChild(el);
    const an = el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }], { duration: 700, fill: 'both' });
    an.onfinish = an.oncancel = () => el.remove();
  }
}

// ---- Toques ----
function onClick(e) {
  const b = e.target.closest?.('[data-act]');
  if (!b || !lastArgs || !b.closest('.ba')) return;
  const [, s, ctx] = lastArgs;
  const act = b.dataset.act;
  if (act === 'again') { ctx.restart(); return; }
  if (s.status !== 'playing') return;
  const mia = !ctx.isOnline || s.turn === ctx.myIndex;
  if (!mia) { ctx.toast(`Espera, le toca a ${ctx.names[s.turn]}`); return; }
  if (act === 'pista') {
    const mejor = parejas(s.fichas).sort((x, y) => OBJETOS[y[0].k].pts - OBJETOS[x[0].k].pts)[0];
    sel = null; nota = '';
    pista = mejor ? mejor.map(f => f.id) : null;
    rerender();
    return;
  }
  const f = s.fichas.find(x => x.id === act.slice(2));
  if (!f) return;
  const sit = situacion(s.fichas, f);
  if (sit !== 'libre') {
    nota = sit === 'tapada' ? 'Esa tiene otra encima' : 'Esa está apretada entre dos';
    rerender();
    return;
  }
  nota = '';
  const otra = sel && sel !== f.id && s.fichas.find(x => x.id === sel);
  if (otra && otra.k === f.k) {
    sel = null; pista = null;
    ctx.dispatch({ type: 'pair', a: otra.id, b: f.id });
    return;
  }
  sel = sel === f.id ? null : f.id;
  rerender();
}

export function renderGame(container, s, ctx) {
  const names = ctx.names || ['Jugador 1', 'Jugador 2'];
  const solo = !ctx.isOnline;
  const yo = ctx.myIndex ?? 0;
  const mia = s.status === 'playing' && (solo || s.turn === yo);
  const nueva = vista.seq !== s.seq || s.seq === 0 && vista.partida !== s.fichas[0]?.k + s.fichas[63]?.k;
  if (nueva || !mia) { nota = ''; pista = null; }
  if (sel && (!mia || !s.fichas.some(f => f.id === sel))) sel = null;

  // Se guardan las dos fichas que se van antes de repintar, para que vuelen al marcador
  const origen = [];
  if (s.ultima && s.seq === vista.seq + 1 && container.querySelector) {
    for (const id of s.ultima.ids) {
      const el = container.querySelector(`[data-k="${id}"]`);
      if (el?.getBoundingClientRect) origen.push({ el: el.cloneNode(true), r: el.getBoundingClientRect() });
    }
  }
  vista = { seq: s.seq, partida: s.fichas.length === 64 ? s.fichas[0].k + s.fichas[63].k : null };
  lastArgs = [container, s, ctx];

  const primero = solo ? 0 : yo;
  const quien = solo ? s.turn : yo;
  paint(container, `<div class="ba${mia ? ' is-mia' : ''}" data-k="ba">
    ${marcador(s, primero, names)}
    ${marcador(s, 1 - primero, names)}
    <div class="ba-zona" data-k="zona"><div class="ba-monton${s.ultima?.revuelto ? ' is-estornudo' : ''}">${s.fichas.map(f => ficha(f, s, quien)).join('')}</div></div>
    <div class="ba-pie" data-k="pie"><p aria-live="polite">${textoAyuda(s, names, mia, yo, solo)}</p><button type="button" class="ba-btn" data-act="pista"${mia ? '' : ' disabled'}>Pista</button></div>
    ${s.status === 'finished' ? final(s, names, yo, solo) : ''}
  </div>`);

  if (typeof container.addEventListener === 'function' && !container.__ballena) {
    container.__ballena = true;
    container.addEventListener('click', onClick);
  }
  if (typeof window !== 'undefined' && !onResize) {
    onResize = true;
    const again = () => { if (lastArgs && document.body.dataset.game === 'ballena') fit(lastArgs[0]); };
    window.addEventListener('resize', again);
    document.fonts?.ready?.then(again);
  }
  fit(container);
  if (origen.length) despedir(origen);
}
