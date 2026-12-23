// Dentro de la Ballena — pantalla. Solo pinta el estado y envía acciones; las reglas están en reglas.js.
// Minimalista: dos marcadores, el montón de fichas y una línea de ayuda de alto fijo. Sin desplazarse: fit() calcula el tamaño de ficha.
import { escapeHtml } from '../../utils.js';
import { OBJETOS, COLUMNAS, FILAS, situacion, parejas } from './reglas.js';
import { dibujo } from './dibujos.js';
import { SECRETOS, dibujoSecreto, descubiertos, guardarSecreto } from './secretos.js';

// ---- Estado solo de la pantalla (no viaja por la red) ----
let sel = null;        // id de la ficha elegida
let pista = null;      // [id, id]
let nota = '';         // aviso corto al tocar una ficha que no se puede coger
let vista = { seq: -1 };
let lastArgs = null;
let onResize = false;
const VISTA = 'jctp-ballena-explicado';
let explicar = null;   // la explicación sale una vez en cada móvil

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
  const W = zona.clientWidth - 4, H = zona.clientHeight - 20;
  // d = grosor de la ficha; el montón ocupa 7 fichas + 3 grosores de ancho y 6 fichas + 3 grosores de alto
  const tw = Math.min(W / (COLUMNAS + 0.33), H / (1.2 * FILAS + 0.33), 104);
  const th = Math.min(tw * 1.38, (H - tw * 0.33) / FILAS);
  ba.style.setProperty('--tw', `${tw.toFixed(2)}px`);
  ba.style.setProperty('--th', `${th.toFixed(2)}px`);
  ba.classList.toggle('con-cola', H - th * FILAS - tw * 0.33 > 70);
}

// ---- Piezas ----
// Blanca y girada si está libre; si no, boca abajo
function ficha(f, s) {
  const sit = situacion(s.fichas, f);
  const o = sit === 'libre' ? OBJETOS[f.k] : null;
  const cls = ['ba-f', `is-${sit}`, sel === f.id ? 'is-sel' : '', pista?.includes(f.id) ? 'is-pista' : ''].filter(Boolean).join(' ');
  const z = f.z * 100 + Math.round(f.y * 2) * 8 + Math.round(f.x);
  const label = o ? `${o.nombre}, ${puntos(o.pts)}${o.otra ? ' y otro turno' : ''}` : 'Boca abajo';
  return `<button type="button" data-k="${f.id}" data-act="f:${f.id}" class="${cls}" style="--x:${f.x};--y:${f.y};--z:${f.z};z-index:${z}" aria-label="${esc(label)}"${o ? '' : ' aria-disabled="true"'}>`
    + (o ? `<span class="ba-cara" data-k="cara">${dibujo(f.k)}<b class="ba-n">${String(o.pts).replace('-', '−')}</b>${o.otra ? OTRA : ''}</span>` : '<span class="ba-dorso" data-k="dorso"></span>') + '</button>';
}
const OTRA = '<svg class="ba-otra" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a8 8 0 1 0 2 6" fill="none" stroke="#22304f" stroke-width="3.500" stroke-linecap="round"/><path d="M21.500 2v9h-9z" fill="#22304f"/></svg>';

function marcador(s, i, names) {
  const toca = s.status === 'playing' && s.turn === i;
  return `<section class="ba-j ba-j${i}${toca ? ' is-turno' : ''}" data-k="j${i}" data-j="${i}" aria-label="${esc(names[i])}: ${s.puntos[i]} puntos${toca ? ', le toca' : ''}">
    <span class="ba-nombre">${esc(names[i])}</span><strong class="ba-pts">${s.puntos[i]}</strong>
  </section>`;
}

function textoAyuda(s, names, mia, miIndice, solo) {
  if (s.status === 'finished') return `Dentro había ${SECRETOS[s.secreto]?.nombre || 'un secreto'}`;
  if (nota) return esc(nota);
  if (sel) return 'Ahora toca otra igual';
  const u = s.ultima;
  if (!u) return mia ? 'Toca dos fichas iguales' : `Empieza ${esc(names[s.turn])}`;
  if (u.revuelto) return '¡Estornudo! Otro turno';
  const quien = u.j === miIndice && !solo ? 'Tú' : names[u.j];
  return `${esc(quien)}: ${esc(OBJETOS[u.k].nombre.toLowerCase())} ${signo(u.pts)}${u.otra ? ' y repite' : ''}`;
}

function final(s, names, miIndice, solo) {
  const g = s.winner;
  const titulo = g === 'draw' ? 'Empate' : solo ? `Gana ${names[g]}` : g === miIndice ? '¡Has ganado!' : `Gana ${names[g]}`;
  const ya = descubiertos();
  const col = SECRETOS.map((q, i) => (ya.includes(q.id) ? `<span class="ba-q is-ya" role="img" aria-label="${esc(q.nombre)}">${dibujoSecreto(i)}</span>` : '<span class="ba-q" role="img" aria-label="Sin descubrir">?</span>')).join('');
  const fila = (i) => `<div class="ba-fila"><span>${esc(names[i])}${g === i ? ' <small>gana</small>' : ''}</span><strong>${s.puntos[i]}</strong></div>`;
  return `<div class="ba-fin" data-k="fin" role="dialog" aria-label="Fin de la partida"><div class="ba-fin-caja">
    <div class="ba-fin-dib">${dibujoSecreto(s.secreto)}</div>
    <div><p>Dentro había ${esc(SECRETOS[s.secreto]?.nombre || 'un secreto')}</p><h2>${esc(titulo)}</h2>${fila(0)}${fila(1)}
    <p class="ba-col-t">Habéis descubierto ${ya.length} de ${SECRETOS.length}</p><div class="ba-col">${col}</div>
    <button type="button" class="ba-btn" data-act="again">Jugar otra vez</button></div></div></div>`;
}

function explicacion() {
  const mini = (k) => `<i class="ba-mini">${k ? dibujo(k) : ''}</i>`;
  return `<div class="ba-fin is-ya" data-k="exp" role="dialog" aria-label="Cómo se juega"><div class="ba-fin-caja ba-exp">
    <h2>¿Qué hay dentro de la ballena?</h2>
    <div class="ba-paso"><span>${mini('ancla')}${mini('ancla')}</span><p>Toca dos fichas iguales y te llevas sus puntos.</p></div>
    <div class="ba-paso"><span>${mini('')}${mini('cofre')}</span><p>Al quitarlas, otras se giran y descubres qué son.</p></div>
    <div class="ba-paso"><span><i class="ba-mini is-secreto">?</i></span><p>Debajo de todo hay algo enorme. ¡A ver qué es!</p></div>
    <button type="button" class="ba-btn" data-act="empezar">Empezar</button></div></div>`;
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
  if (act === 'empezar') {
    explicar = false;
    try { localStorage.setItem(VISTA, '1'); } catch { /* sin memoria */ }
    rerender();
    return;
  }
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
    nota = sit === 'tapada' ? 'Aún no: tiene otra encima' : 'Aún no: está entre dos fichas';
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
  const nueva = vista.seq !== s.seq;
  if (nueva || !mia) { nota = ''; pista = null; }
  if (sel && (!mia || !s.fichas.some(f => f.id === sel && f.k && situacion(s.fichas, f) === 'libre'))) sel = null;

  // Se guardan las dos fichas que se van antes de repintar, para que vuelen al marcador
  const origen = [];
  if (s.ultima && s.seq === vista.seq + 1 && container.querySelector) {
    for (const id of s.ultima.ids) {
      const el = container.querySelector(`[data-k="${id}"]`);
      if (el?.getBoundingClientRect) origen.push({ el: el.cloneNode(true), r: el.getBoundingClientRect() });
    }
  }
  vista = { seq: s.seq };
  lastArgs = [container, s, ctx];

  const primero = solo ? 0 : yo;
  if (explicar === null) {
    explicar = false;
    if (typeof document !== 'undefined') try { explicar = !localStorage.getItem(VISTA); } catch { /* sin memoria */ }
  }
  if (s.status === 'finished') guardarSecreto(s.secreto);
  paint(container, `<div class="ba${mia ? ' is-mia' : ''}" data-k="ba">
    ${marcador(s, primero, names)}
    ${marcador(s, 1 - primero, names)}
    <div class="ba-zona" data-k="zona"><div class="ba-monton${s.ultima?.revuelto ? ' is-estornudo' : ''}">
      <div class="ba-barriga" data-k="barriga-${s.secreto}"><svg class="ba-cola" viewBox="0 0 120 70" aria-hidden="true"><path fill="#22304f" d="M52 70C56 48 54 40 36 34 16 28 6 14 4 0c22 0 42 6 54 24C70 6 92 0 116 2c-2 18-16 30-32 34-10 4-6 18 6 34z"/></svg>${dibujoSecreto(s.secreto, 'ba-secreto')}</div>
      ${s.fichas.map(f => ficha(f, s)).join('')}</div></div>
    <div class="ba-pie" data-k="pie"><p aria-live="polite">${textoAyuda(s, names, mia, yo, solo)}</p>${s.status === 'finished' ? '' : `<button type="button" class="ba-btn" data-act="pista"${mia ? '' : ' disabled'}>Pista</button>`}</div>
    ${s.status === 'finished' ? final(s, names, yo, solo) : explicar ? explicacion() : ''}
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
