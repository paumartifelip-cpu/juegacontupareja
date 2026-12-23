// Dentro de la Ballena — pantalla. Solo pinta el estado y envía acciones; las reglas están en reglas.js.
// De arriba abajo: marcadores, montón, ayuda (con la ficha que se puede robar) y tu mano. Sin desplazarse: fit() calcula los tamaños.
import { escapeHtml } from '../../utils.js';
import { OBJETOS, ORDEN, FAMILIAS, COLUMNAS, FILAS, PTS, situacion, analizar, aconsejar } from './reglas.js';
import { dibujo } from './dibujos.js';
import { SECRETOS, dibujoSecreto, descubiertos, guardarSecreto } from './secretos.js';

// ---- Estado solo de la pantalla (no viaja por la red) ----
let pista = null;      // id de la ficha aconsejada, o 'robar'
let nota = '';         // aviso corto al tocar algo que no toca
let vista = { seq: -1 };
let rondaVista = 0;    // última mano completada que ya se ha cerrado
let lastArgs = null;
let onResize = false;
const VISTA = 'jctp-ballena-explicado-2';
let explicar = null;   // la explicación sale una vez en cada móvil

const esc = (t) => escapeHtml(String(t ?? ''));
const nom = (k) => OBJETOS[k].nombre.toLowerCase();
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
  // El montón ocupa 7x5 fichas más 3 grosores (el grosor es 0,09 del ancho)
  const tw = Math.min(W / (COLUMNAS + 0.33), H / (1.12 * FILAS + 0.33), 104);
  const th = Math.min(tw * 1.38, (H - tw * 0.33) / FILAS);
  ba.style.setProperty('--tw', `${tw.toFixed(2)}px`);
  ba.style.setProperty('--th', `${th.toFixed(2)}px`);
  ba.classList.toggle('con-cola', H - th * FILAS - tw * 0.33 > 70);
}

// ---- Piezas ----
// Cada familia tiene su señal en la esquina: se distinguen por la forma, no por el color
const SENAL = {
  barco: '<path d="M12 2l10 19H2z"/>',
  mar: '<circle cx="12" cy="12" r="10"/>',
  casa: '<path d="M3 3h18v18H3z"/>',
  maleta: '<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z"/>',
};
const senal = (fam) => `<svg class="ba-senal" viewBox="0 0 24 24" aria-hidden="true" fill="#22304f">${SENAL[fam]}</svg>`;
const cara = (k) => `<span class="ba-cara" data-k="cara">${dibujo(k)}${senal(OBJETOS[k].fam)}</span>`;
const etiqueta = (k) => `${OBJETOS[k].nombre}, familia ${FAMILIAS[OBJETOS[k].fam].nombre}`;
const TIPO = { trio: 'Trío', familia: 'Familia', pareja: 'Pareja' };

function ficha(f, s) {
  const sit = situacion(s.fichas, f);
  const ve = sit === 'libre' && f.k;
  const z = f.z * 100 + Math.round(f.y * 2) * 8 + Math.round(f.x);
  return `<button type="button" data-k="${f.id}" data-act="f:${f.id}" class="ba-f is-${sit}${pista === f.id ? ' is-pista' : ''}" style="--x:${f.x};--y:${f.y};--z:${f.z};z-index:${z}" aria-label="${ve ? esc(etiqueta(f.k)) : 'Boca abajo'}"${ve ? '' : ' aria-disabled="true"'}>`
    + (ve ? cara(f.k) : '<span class="ba-dorso" data-k="dorso"></span>') + '</button>';
}

// La mano se ordena sola: primero los grupos hechos (con una raya debajo) y luego lo suelto por familias
function ordenarMano(mano) {
  const { meta } = analizar(mano);
  let quedan = [...mano].sort((a, b) => ORDEN.indexOf(a.k) - ORDEN.indexOf(b.k) || (a.id < b.id ? -1 : 1));
  const out = [];
  for (const g of [{ tipo: meta.a.tipo, ks: meta.a.ks }, { tipo: meta.b.tipo, ks: meta.b.ks }, { tipo: 'pareja', ks: [meta.p, meta.p] }]) {
    const van = [];
    for (const k of g.ks) { const f = quedan.find(x => x.k === k && !van.includes(x)); if (f) van.push(f); }
    if (van.length < g.ks.length) continue;
    quedan = quedan.filter(x => !van.includes(x));
    van.forEach((f, i) => out.push({ f, g: g.tipo, pos: i === 0 ? 'ini' : i === van.length - 1 ? 'fin' : 'med' }));
  }
  return [...out, ...quedan.map(f => ({ f }))];
}

function mano(s, quien, tirar) {
  const m = (s.manos[quien] || []).filter(f => f && f.k);
  if (!m.length) return '';
  return ordenarMano(m).map(({ f, g, pos }) => {
    const nueva = s.fase === 'tirar' && s.turn === quien && s.ultima?.id === f.id;
    return `<button type="button" data-k="${f.id}" data-act="m:${f.id}" class="ba-m${g ? ` is-grupo is-${pos}` : ''}${nueva ? ' is-nueva' : ''}${pista === f.id ? ' is-pista' : ''}" aria-label="${tirar ? 'Tirar ' : ''}${esc(etiqueta(f.k))}${g ? `, ${TIPO[g].toLowerCase()}` : ''}${nueva ? ', recién cogida' : ''}">${cara(f.k)}</button>`;
  }).join('');
}

function marcador(s, i, names, soyYo) {
  const toca = s.status === 'playing' && s.turn === i;
  const una = s.status === 'playing' && s.falta[i] === 1;
  return `<section class="ba-j${toca ? ' is-turno' : ''}" data-k="j${i}" data-j="${i}" aria-label="${esc(names[i])}: ${s.puntos[i]} puntos${toca ? ', le toca' : ''}">
    <span class="ba-nombre">${esc(names[i])}${una ? `<small>${soyYo ? '¡Te falta 1!' : '¡Le falta 1!'}</small>` : ''}</span><strong class="ba-pts">${s.puntos[i]}</strong>
  </section>`;
}

function textoAyuda(s, names, mia, yo) {
  if (s.status === 'finished') return `Dentro había ${SECRETOS[s.secreto]?.nombre || 'un secreto'}`;
  if (nota) return esc(nota);
  const otro = esc(names[s.turn]);
  if (!mia) return s.fase === 'tirar' ? `${otro} ${s.ultima?.tipo === 'robar' ? 'te roba' : 'coge'} ${nom(s.ultima.k)}` : `Le toca a ${otro}`;
  if (s.fase === 'tirar') return 'Ahora tira una de tus fichas';
  const { sirven } = analizar(s.manos[yo]);
  if (sirven.length && sirven.length <= 2) return `Te falta ${sirven.map(nom).join(' o ')}`;
  if (sirven.length) return `Te falta 1: te sirven ${sirven.length} objetos`;
  return s.tirada && !s.tirada.fija ? 'Coge del montón o roba esta' : 'Coge una ficha del montón';
}

function tirada(s, mia) {
  const t = s.tirada;
  if (!t) return '<div class="ba-tirada" data-k="tirada" aria-hidden="true"></div>';
  const puede = mia && s.fase === 'coger' && !t.fija;
  return `<div class="ba-tirada" data-k="tirada"><button type="button" data-k="t-${t.id}" data-act="robar" class="ba-m${puede ? ' is-robable' : ' is-fija'}${pista === 'robar' ? ' is-pista' : ''}" aria-label="${puede ? 'Robar ' : 'Tirada: '}${esc(etiqueta(t.k))}">${cara(t.k)}</button></div>`;
}

const mini = (k) => `<i class="ba-mini">${dibujo(k)}${senal(OBJETOS[k].fam)}</i>`;
const grupo = (g) => `<div class="ba-g"><span>${g.ks.map(mini).join('')}</span><small>${TIPO[g.tipo]}</small></div>`;

function ronda(s, names, yo, solo) {
  const r = s.ronda;
  const suma = [`Completarla +${PTS.mano}`, r.trios ? `${r.trios === 1 ? 'Un trío' : 'Dos tríos'} +${r.trios * PTS.trio}` : '', r.robo ? `Con ficha robada +${PTS.robo}` : ''].filter(Boolean);
  return `<div class="ba-fin is-ya" data-k="ronda${r.n}" role="dialog" aria-label="Mano completa"><div class="ba-fin-caja ba-ronda">
    <h2>${!solo && r.j === yo ? '¡Mano completa!' : `Mano de ${esc(names[r.j])}`}</h2>
    <div class="ba-gs">${r.grupos.map(grupo).join('')}</div>
    <p>${suma.join('<br>')}</p><strong class="ba-mas">+${r.pts}</strong>
    <button type="button" class="ba-btn" data-act="seguir">Seguir</button></div></div>`;
}

function final(s, names, yo, solo) {
  const g = s.winner;
  const titulo = g === 'draw' ? 'Empate' : !solo && g === yo ? '¡Has ganado!' : `Gana ${names[g]}`;
  const ya = descubiertos();
  const col = SECRETOS.map((q, i) => (ya.includes(q.id) ? `<span class="ba-q is-ya" role="img" aria-label="${esc(q.nombre)}">${dibujoSecreto(i)}</span>` : '<span class="ba-q" role="img" aria-label="Sin descubrir">?</span>')).join('');
  const fila = (i) => `<div class="ba-fila"><span>${esc(names[i])}${g === i ? ' <small>gana</small>' : ''}</span><strong>${s.puntos[i]}</strong></div>`;
  return `<div class="ba-fin" data-k="fin" role="dialog" aria-label="Fin de la partida"><div class="ba-fin-caja">
    <div class="ba-fin-dib">${dibujoSecreto(s.secreto)}</div>
    <div><p>Dentro había ${esc(SECRETOS[s.secreto]?.nombre || 'un secreto')}</p><h2>${esc(titulo)}</h2>${fila(0)}${fila(1)}
    ${g !== 'draw' && s.puntos[0] === s.puntos[1] ? '<p class="ba-col-t">Empate a puntos: le faltaban menos fichas</p>' : ''}
    <p class="ba-col-t">Habéis descubierto ${ya.length} de ${SECRETOS.length}</p><div class="ba-col">${col}</div>
    <button type="button" class="ba-btn" data-act="again">Jugar otra vez</button></div></div></div>`;
}

function explicacion() {
  const fams = Object.entries(FAMILIAS).map(([id, f]) => `<div class="ba-fam"><b>${senal(id)}${f.nombre}</b><span>${f.objetos.map(k => `<i class="ba-mini">${dibujo(k)}</i>`).join('')}</span></div>`).join('');
  return `<div class="ba-fin is-ya" data-k="exp" role="dialog" aria-label="Cómo se juega"><div class="ba-fin-caja ba-exp"><div>
    <h2>Completa tu mano</h2>
    <p>Junta <b>2 grupos de 3</b> y <b>1 pareja</b>.</p>
    <div class="ba-gs">${grupo({ tipo: 'trio', ks: ['bota', 'bota', 'bota'] })}${grupo({ tipo: 'familia', ks: ['ancla', 'timon', 'barril'] })}${grupo({ tipo: 'pareja', ks: ['piano', 'piano'] })}</div>
    <p>En tu turno coges una ficha y tiras otra. ¡La que tira el otro la puedes robar!</p></div>
    <div><p class="ba-fam-t">Las 4 familias</p>${fams}
    <button type="button" class="ba-btn" data-act="empezar">Vale</button></div></div></div>`;
}

// ---- La ficha cogida se queda un momento marcada y se desvanece, sin moverse ni crecer ----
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
  const avisar = (t) => { nota = t; rerender(); };
  if (act === 'again') { ctx.restart(); return; }
  if (act === 'seguir') { rondaVista = s.ronda?.n || 0; rerender(); return; }
  if (act === 'ayuda') { explicar = true; rerender(); return; }
  if (act === 'empezar') {
    explicar = false;
    try { localStorage.setItem(VISTA, '1'); } catch { /* sin memoria */ }
    rerender();
    return;
  }
  if (s.status !== 'playing') return;
  if (ctx.isOnline && s.turn !== ctx.myIndex) { avisar(`Espera, le toca a ${ctx.names[s.turn]}`); return; }
  if (act === 'pista') {
    const a = aconsejar(s);
    nota = '';
    pista = a.type === 'robar' ? 'robar' : a.id;
    rerender();
    return;
  }
  const id = act.slice(2);
  if (act.startsWith('m:')) {
    if (s.fase !== 'tirar') { avisar('Primero coge una ficha'); return; }
    ctx.dispatch({ type: 'tirar', id });
    return;
  }
  if (s.fase !== 'coger') { avisar('Ahora tira una de tus fichas'); return; }
  if (act === 'robar') {
    if (s.tirada?.fija) { avisar('No se roba dos veces seguidas'); return; }
    ctx.dispatch({ type: 'robar' });
    return;
  }
  const f = s.fichas.find(x => x.id === id);
  if (!f) return;
  const sit = situacion(s.fichas, f);
  if (sit !== 'libre') { avisar(sit === 'tapada' ? 'Aún no: tiene otra encima' : 'Aún no: está entre dos fichas'); return; }
  ctx.dispatch({ type: 'coger', id });
}

export function renderGame(container, s, ctx) {
  const names = ctx.names || ['Jugador 1', 'Jugador 2'];
  const solo = !ctx.isOnline;
  // En un solo móvil se enseña la mano de quien juega
  const yo = solo ? s.turn : ctx.myIndex ?? 0;
  const mia = s.status === 'playing' && s.turn === yo;
  if (vista.seq !== s.seq) { nota = ''; pista = null; }
  if (!s.ronda) rondaVista = 0;

  // Se guarda la ficha que se va del montón antes de repintar
  const origen = [];
  if (s.ultima?.tipo === 'coger' && s.seq === vista.seq + 1 && container.querySelector) {
    const el = container.querySelector(`.ba-monton [data-k="${s.ultima.id}"]`);
    if (el?.getBoundingClientRect) origen.push({ el: el.cloneNode(true), r: el.getBoundingClientRect() });
  }
  vista = { seq: s.seq };
  lastArgs = [container, s, ctx];

  const primero = solo ? 0 : yo;
  if (explicar === null) {
    explicar = false;
    if (typeof document !== 'undefined') try { explicar = !localStorage.getItem(VISTA); } catch { /* sin memoria */ }
  }
  const fin = s.status === 'finished';
  if (fin) guardarSecreto(s.secreto);
  const tapa = fin ? final(s, names, yo, solo) : explicar ? explicacion() : s.ronda && s.ronda.n > rondaVista ? ronda(s, names, yo, solo) : '';
  paint(container, `<div class="ba${mia ? ` is-mia is-${s.fase}` : ''}" data-k="ba">
    ${marcador(s, primero, names, !solo)}
    ${marcador(s, 1 - primero, names, false)}
    <div class="ba-zona" data-k="zona"><div class="ba-monton">
      <div class="ba-barriga" data-k="barriga-${s.secreto}"><svg class="ba-cola" viewBox="0 0 120 70" aria-hidden="true"><path fill="#22304f" d="M52 70C56 48 54 40 36 34 16 28 6 14 4 0c22 0 42 6 54 24C70 6 92 0 116 2c-2 18-16 30-32 34-10 4-6 18 6 34z"/></svg>${dibujoSecreto(s.secreto, 'ba-secreto')}</div>
      ${s.fichas.map(f => ficha(f, s)).join('')}</div></div>
    <div class="ba-pie" data-k="pie">${tirada(s, mia)}<p aria-live="polite">${textoAyuda(s, names, mia, yo)}</p>
      <button type="button" class="ba-btn is-claro" data-act="ayuda" aria-label="Cómo se juega y las familias">?</button><button type="button" class="ba-btn" data-act="pista"${mia ? '' : ' disabled'}>Pista</button></div>
    <div class="ba-mano" data-k="mano" role="group" aria-label="Tus fichas">${mano(s, yo, mia && s.fase === 'tirar')}</div>
    ${tapa}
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
  if (origen.length && !tapa) despedir(origen);
}
