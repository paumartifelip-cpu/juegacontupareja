// Dentro de la Ballena — pantalla. Solo pinta el estado y envía acciones; las reglas están en reglas.js.
// Marcadores de los dos, el montón de fichas y una línea de ayuda. Sin desplazarse: fit() calcula el tamaño de ficha.
import { escapeHtml } from '../../utils.js';
import { OBJETOS, ORDEN, COLUMNAS, FILAS, BONUS_COLECCION, situacion, parejas } from './reglas.js';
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
function ficha(f, fichas, activa) {
  const o = OBJETOS[f.k];
  const sit = situacion(fichas, f);
  const cls = ['ba-f', `is-${sit}`, sel === f.id ? 'is-sel' : '', pista?.includes(f.id) ? 'is-pista' : '', o.pts < 0 ? 'is-mala' : ''].filter(Boolean).join(' ');
  const z = f.z * 100 + Math.round(f.y * 2) * 8 + Math.round(f.x);
  const estado = sit === 'libre' ? 'libre' : sit === 'tapada' ? 'tiene otra encima' : 'apretada entre dos';
  return `<button type="button" data-k="${f.id}" data-act="f:${f.id}" class="${cls}" style="--x:${f.x};--y:${f.y};--z:${f.z};z-index:${z}" aria-label="${esc(`${o.nombre}, ${puntos(o.pts)}${o.otra ? ' y otro turno' : ''}, ${estado}`)}"${sit === 'libre' ? '' : ' aria-disabled="true"'}${activa ? '' : ' tabindex="-1"'}>`
    + `<span class="ba-cara">${dibujo(f.k)}<b class="ba-n">${o.pts < 0 ? '−2' : o.pts}</b>${o.otra ? '<svg class="ba-otra" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#0d3b5c"/><path d="M17 9.500a6 6 0 1 0 .8 4.500" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round"/><path d="M18.800 5v6h-6z" fill="#fff"/></svg>' : ''}</span></button>`;
}

function marcador(s, i, names, yo) {
  const toca = s.status === 'playing' && s.turn === i;
  const cuenta = {};
  for (const k of s.botin[i]) cuenta[k] = (cuenta[k] || 0) + 1;
  const cosas = ORDEN.filter(k => cuenta[k]).map(k => `<span data-k="b${i}-${k}" class="ba-cosa${cuenta[k] > 1 ? ' is-doble' : ''}" title="${esc(OBJETOS[k].nombre)}">${dibujo(k)}${cuenta[k] > 1 ? '<b>x2</b>' : ''}</span>`).join('');
  return `<section class="ba-j ba-j${i}${toca ? ' is-turno' : ''}" data-k="j${i}" data-j="${i}" aria-label="${esc(names[i])}: ${s.puntos[i]} puntos">
    <div class="ba-j-top"><span class="ba-nombre">${esc(names[i])}${yo ? ' <small>(tú)</small>' : ''}</span><strong class="ba-pts">${s.puntos[i]}</strong></div>
    <div class="ba-cosas">${cosas || '<em>Todavía nada</em>'}</div>
    <span class="ba-toca">${toca ? 'Le toca' : ''}</span>
  </section>`;
}

function textoAyuda(s, names, mia, miIndice, solo) {
  if (nota) return `<b>${esc(nota)}</b>`;
  const u = s.ultima;
  if (s.status === 'finished') return '<b>Fin de la partida.</b> El montón está vacío';
  const quien = mia ? (solo ? `Turno de ${names[s.turn]}` : 'Te toca') : `Turno de ${names[s.turn]}`;
  if (sel) { const f = s.fichas.find(x => x.id === sel); return `<b>${esc(OBJETOS[f.k].nombre)}.</b> Ahora toca otra igual`; }
  if (!u) return `<b>${esc(quien)}.</b> Busca dos fichas claras iguales`;
  const hizo = u.j === miIndice && !solo ? 'Has sacado' : `${names[u.j]} ha sacado`;
  let t = `${esc(hizo)}: ${esc(OBJETOS[u.k].nombre.toLowerCase())} (${signo(u.total)})`;
  if (u.coleccion) t += ', las dos parejas';
  if (u.revuelto) t = 'No quedaban parejas: la ballena ha estornudado y repite turno quien ha jugado';
  else if (u.otra) t += '. El chorro da otro turno';
  return `<b>${esc(quien)}.</b> ${t}`;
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

// ---- Vuelo de la pareja hacia el marcador de quien se la lleva ----
function volar(container, u, origen) {
  if (!origen.length || typeof document === 'undefined' || !Element.prototype.animate) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const meta = container.querySelector(`.ba-j${u.j}`)?.getBoundingClientRect();
  if (!meta) return;
  origen.forEach(({ el, r }, i) => {
    el.className = 'ba-f ba-fantasma';
    el.removeAttribute('data-act'); el.removeAttribute('data-k');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--tw:${r.width}px`;
    document.body.appendChild(el);
    const dx = meta.left + meta.width / 2 - (r.left + r.width / 2), dy = meta.top + meta.height / 2 - (r.top + r.height / 2);
    const an = el.animate([
      { transform: 'none', opacity: 1 },
      { transform: 'scale(1.22)', opacity: 1, offset: 0.25 },
      { transform: 'scale(1.22)', opacity: 1, offset: 0.55, easing: 'cubic-bezier(.5,0,.8,.4)' },
      { transform: `translate(${dx}px, ${dy}px) scale(.35)`, opacity: 0.5 },
    ], { duration: 1050, delay: i * 60, fill: 'both' });
    an.onfinish = an.oncancel = () => el.remove();
  });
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
    nota = sit === 'tapada' ? 'Tiene otra encima: quita antes la de arriba' : 'Está apretada entre dos: libera un lado';
    b.animate?.([{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 220 });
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
  paint(container, `<div class="ba${mia ? ' is-mia' : ''}" data-k="ba">
    ${marcador(s, primero, names, !solo)}
    ${marcador(s, 1 - primero, names, false)}
    <div class="ba-zona" data-k="zona"><div class="ba-monton">${s.fichas.map(f => ficha(f, s.fichas, mia)).join('')}</div></div>
    <div class="ba-pie" data-k="pie"><p aria-live="polite">${textoAyuda(s, names, mia, yo, solo)}</p><span class="ba-quedan">Quedan ${s.fichas.length}</span><button type="button" class="ba-btn" data-act="pista"${mia ? '' : ' disabled'}>Pista</button></div>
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
  if (origen.length) volar(container, s.ultima, origen);
}
