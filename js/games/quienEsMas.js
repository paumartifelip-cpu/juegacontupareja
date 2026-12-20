// ¿Quién es más probable? · Edición familia — se lee una pregunta, a la de tres todos señalan,
// el más señalado tiene 10 segundos para defenderse y la mesa decide: culpable o inocente.
// Gana la corona quien acabe con más puntos. De 3 a 16 personas.
import { uid } from '../utils.js';
import { CARTAS, SORPRESAS, CATEGORIAS } from './familia/quienCartas.js';
import {
  esc, azar, jugadoresGuardados, guardarJugadores, leerUsadas, guardarUsadas, ocasionPorFecha,
  accionPreparar, pantallaPreparar, enlazarPreparar, enlazarAcciones,
} from './familia/comun.js';

const JUEGO = 'quienEsMas';
const MINIMO = 3;

export function createInitialState() {
  return {
    uid: uid(),
    game: JUEGO,
    phase: 'setup', // setup | play | finished
    jugadores: jugadoresGuardados(),
    opciones: { ocasion: ocasionPorFecha(), duracion: 20 },
    puntos: [],
    ronda: 0,
    lector: 0,
    paso: 'leer', // leer | votar | veredicto
    carta: null,
    seleccion: [],
    usadas: leerUsadas(JUEGO),
    ultimaSorpresa: false,
  };
}

export const getActor = () => 0;

function sacarCarta(s) {
  const o = s.opciones.ocasion;
  const base = CARTAS.filter(c => c.o === '*' || c.o === o);
  let libres = base.filter(c => !s.usadas.includes(c.id));
  if (!libres.length) { s.usadas = []; libres = base; }
  if (o !== '*' && Math.random() < 0.35) {
    const propias = libres.filter(c => c.o === o);
    if (propias.length) libres = propias;
  }
  const c = azar(libres);
  s.usadas.push(c.id);
  guardarUsadas(JUEGO, s.usadas);
  const conSorpresa = !s.ultimaSorpresa && s.ronda > 1 && Math.random() < 0.15;
  s.ultimaSorpresa = conSorpresa;
  s.carta = { cat: c.cat, t: c.t, sorpresa: conSorpresa ? azar(SORPRESAS) : null };
  s.paso = 'leer';
  s.seleccion = [];
}

export function applyAction(prev, a) {
  const s = structuredClone(prev);

  if (s.phase === 'setup') {
    if (a.type === 'start' && s.jugadores.length >= MINIMO) {
      guardarJugadores(s.jugadores);
      Object.assign(s, { phase: 'play', puntos: s.jugadores.map(() => 0), ronda: 1, lector: 0, ultimaSorpresa: false });
      sacarCarta(s);
      return { state: s, sound: 'dice' };
    }
    if (accionPreparar(s, a, MINIMO)) return { state: s, sound: 'click' };
    return { state: s };
  }

  if (s.phase === 'play') {
    if (a.type === 'skip' && s.paso === 'leer') { sacarCarta(s); return { state: s, sound: 'flip' }; }
    if (a.type === 'point' && s.paso === 'leer') { s.paso = 'votar'; return { state: s, sound: 'click' }; }
    if (a.type === 'toggle' && s.paso === 'votar' && Number.isInteger(a.index) && a.index >= 0 && a.index < s.jugadores.length) {
      s.seleccion = s.seleccion.includes(a.index) ? s.seleccion.filter(i => i !== a.index) : [...s.seleccion, a.index];
      return { state: s, sound: 'click' };
    }
    if (a.type === 'confirm' && s.paso === 'votar' && s.seleccion.length) {
      const pts = s.carta.sorpresa?.puntos || 1;
      s.seleccion.forEach(i => { s.puntos[i] += pts; });
      s.paso = 'veredicto';
      return { state: s, sound: 'gem' };
    }
    if (a.type === 'verdict' && s.paso === 'veredicto') {
      if (a.innocent) {
        const pts = s.carta.sorpresa?.puntos || 1;
        s.seleccion.forEach(i => { s.puntos[i] = Math.max(0, s.puntos[i] - pts); });
      }
      if (s.opciones.duracion && s.ronda >= s.opciones.duracion) {
        s.phase = 'finished';
        s.carta = null;
        return { state: s, sound: 'win' };
      }
      s.ronda += 1;
      s.lector = (s.lector + 1) % s.jugadores.length;
      sacarCarta(s);
      return { state: s, sound: a.innocent ? 'click' : 'flip' };
    }
    if (a.type === 'finish') { s.phase = 'finished'; s.carta = null; return { state: s, sound: 'win' }; }
  }

  if (a.type === 'newGame') {
    const n = createInitialState();
    n.jugadores = s.jugadores;
    n.opciones = s.opciones;
    return { state: n, sound: 'click' };
  }
  return { state: s };
}

// ─── Pantallas ───
const nombres = (s, idx) => {
  const l = idx.map(i => `<b>${esc(s.jugadores[i])}</b>`);
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0];
};

function marcador(s) {
  const max = Math.max(...s.puntos);
  return `<div class="qm-marcador">${s.jugadores.map((j, i) =>
    `<span class="${max > 0 && s.puntos[i] === max ? 'is-top' : ''}">${esc(j)} <b>${s.puntos[i]}</b></span>`).join('')}</div>`;
}

function cartaHtml(s) {
  const c = s.carta;
  return `<article class="fm-carta qm-carta">
    <p class="fm-carta-tipo">${CATEGORIAS[c.cat]}</p>
    <p class="qm-pre">¿Quién es más probable que…</p>
    <p class="fm-carta-texto">…${esc(c.t)}?</p>
    ${c.sorpresa ? `<p class="qm-sorpresa"><b>Sorpresa:</b> ${esc(c.sorpresa.t)}</p>` : ''}
  </article>`;
}

function pantallaJuego(s) {
  const total = s.opciones.duracion;
  const barra = `<div class="fm-barra">
      <span class="fm-chip">Pregunta ${s.ronda}${total ? ` de ${total}` : ''}</span>
      <button type="button" class="fm-chip fm-chip-btn" data-act="finish">Terminar y ver la corona</button>
    </div>`;

  if (s.paso === 'leer') {
    return `${barra}
    <section class="fm-centro">
      <p class="fm-le-toca">Lee en voz alta: <b>${esc(s.jugadores[s.lector])}</b></p>
      ${cartaHtml(s)}
      <div class="fm-acciones">
        <button type="button" class="fm-btn fm-btn-suave" data-act="skip">Otra pregunta</button>
        <button type="button" class="fm-btn" data-act="point">1, 2, 3… ¡señalad!</button>
      </div>
    </section>${marcador(s)}`;
  }
  if (s.paso === 'votar') {
    return `${barra}
    <section class="fm-centro">
      <h1 class="qm-titulo">¿A quién han señalado más?</h1>
      <p class="fm-suave">Si hay empate, marcad a todos los empatados.</p>
      <div class="qm-nombres">${s.jugadores.map((j, i) =>
        `<button type="button" class="qm-nombre ${s.seleccion.includes(i) ? 'is-on' : ''}" data-act="toggle" data-arg='{"index":${i}}'>${esc(j)}</button>`).join('')}</div>
      <button type="button" class="fm-btn fm-btn-grande" data-act="confirm" ${s.seleccion.length ? '' : 'disabled'}>Señalado</button>
    </section>${marcador(s)}`;
  }
  const varios = s.seleccion.length > 1;
  return `${barra}
  <section class="fm-centro">
    <p class="fm-le-toca">${varios ? 'Han salido' : 'Ha salido'}</p>
    <h1 class="fm-nombre qm-señalado">${nombres(s, s.seleccion)}</h1>
    <p class="qm-defensa">${varios ? 'Tenéis' : 'Tienes'} 10 segundos para ${varios ? 'defenderos' : 'defenderte'}.</p>
    <div class="qm-reloj" aria-hidden="true"><i></i></div>
    <p class="fm-suave">Después, que decida la mesa:</p>
    <div class="fm-acciones">
      <button type="button" class="fm-btn fm-btn-suave" data-act="verdict" data-arg='{"innocent":true}'>Inocente (sin punto)</button>
      <button type="button" class="fm-btn" data-act="verdict" data-arg='{"innocent":false}'>¡Culpable!</button>
    </div>
  </section>${marcador(s)}`;
}

function pantallaFin(s) {
  const orden = s.jugadores.map((j, i) => ({ j, p: s.puntos[i] || 0 })).sort((a, b) => b.p - a.p);
  const max = orden[0]?.p || 0;
  const min = orden[orden.length - 1]?.p || 0;
  const corona = orden.filter(x => x.p === max && max > 0);
  return `<section class="fm-centro fm-panel">
    <svg class="qm-corona" viewBox="0 0 120 90" aria-hidden="true"><path d="M10 78 4 22l30 24L60 6l26 40 30-24-6 56z" fill="#f3c451"/><rect x="10" y="72" width="100" height="12" rx="4" fill="#e0a52a"/><circle cx="60" cy="50" r="7" fill="#e85d4a"/><circle cx="32" cy="58" r="5" fill="#fdeccb"/><circle cx="88" cy="58" r="5" fill="#fdeccb"/></svg>
    <p class="fm-le-toca">${corona.length > 1 ? 'Comparten la corona de la noche' : 'Se lleva la corona de la noche'}</p>
    <h1 class="fm-nombre">${corona.length ? corona.map(x => esc(x.j)).join(' y ') : 'Nadie'}</h1>
    <ol class="qm-ranking">${orden.map(x => `<li class="${x.p === max && max > 0 ? 'is-top' : ''}"><span>${esc(x.j)}</span><b>${x.p}</b>${x.p === min && min < max ? '<small>expediente limpio</small>' : ''}</li>`).join('')}</ol>
    <div class="fm-acciones">
      <button type="button" class="fm-btn" data-act="newGame">Jugar otra vez</button>
    </div>
  </section>`;
}

export function renderGame(container, s, ctx) {
  let html;
  if (s.phase === 'setup') {
    html = pantallaPreparar({
      s, minimo: MINIMO,
      titulo: '¿Quién es más probable?',
      intro: 'Se lee una pregunta y, a la de tres, todos señalan. Quien salga más señalado tiene 10 segundos para defenderse… y la mesa decide si es culpable.',
      opciones: [
        { key: 'ocasion', titulo: '¿Qué noche es?', valores: [['nav', 'Navidad'], ['nye', 'Nochevieja'], ['*', 'Cualquier día']] },
        { key: 'duracion', titulo: '¿Cuántas preguntas?', valores: [[12, '12'], [20, '20'], [35, '35'], [0, 'Sin límite']] },
      ],
    });
  } else if (s.phase === 'play') html = pantallaJuego(s);
  else html = pantallaFin(s);

  const anterior = container.querySelector('.fm-carta-texto')?.textContent;
  container.innerHTML = `<div class="fm fm-quien">
    ${s.phase !== 'setup' ? '<button type="button" class="fm-reiniciar" id="fm-reiniciar">Empezar de nuevo</button>' : ''}
    ${html}</div>`;
  const carta = container.querySelector('.fm-carta');
  if (carta && carta.querySelector('.fm-carta-texto')?.textContent !== anterior) carta.classList.add('is-new');

  container.querySelector('#fm-reiniciar')?.addEventListener('click', () => ctx.restart());
  enlazarPreparar(container, ctx.dispatch);
  enlazarAcciones(container, ctx.dispatch);
}
