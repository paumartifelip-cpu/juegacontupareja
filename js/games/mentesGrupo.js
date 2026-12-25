// Mentes en Sintonía · En grupo — cada persona recibe un número secreto del 1 al 100 y dice en voz alta
// algo del tema que encaje con él. Entre todos ordenan los nombres de menor a mayor. De 3 a 16 personas, un solo móvil.
import { uid } from '../utils.js';
import { TEMAS, MAZOS } from './familia/mentesTemas.js';
import {
  esc, azar, jugadoresGuardados, guardarJugadores, leerUsadas, guardarUsadas,
  accionPreparar, pantallaPreparar, enlazarPreparar, enlazarAcciones,
} from './familia/comun.js';

const JUEGO = 'mentesGrupo';
const MINIMO = 3;

export function createInitialState() {
  return {
    uid: uid(),
    game: JUEGO,
    phase: 'setup', // setup | play | finished
    jugadores: jugadoresGuardados(),
    opciones: { mazo: '*', rondas: 5 },
    ronda: 0,
    paso: 'reparto', // reparto | ordenar | destapar
    tema: null,
    numeros: [],
    turno: 0,
    visible: false,
    orden: [],
    destapados: 0,
    aciertos: 0,
    total: 0,
    usadas: leerUsadas(JUEGO),
  };
}

export const getActor = () => 0;

function sacarTema(s) {
  const base = TEMAS.filter(t => s.opciones.mazo === '*' || t.m === s.opciones.mazo);
  let libres = base.filter(t => !s.usadas.includes(t.t));
  if (!libres.length) { s.usadas = s.usadas.filter(u => !base.some(t => t.t === u)); libres = base; }
  s.tema = azar(libres);
  s.usadas.push(s.tema.t);
  guardarUsadas(JUEGO, s.usadas);
}

function nuevaRonda(s) {
  s.ronda += 1;
  const n = new Set();
  while (n.size < s.jugadores.length) n.add(1 + Math.floor(Math.random() * 100));
  Object.assign(s, { paso: 'reparto', numeros: [...n], turno: 0, visible: false, orden: [], destapados: 0 });
  sacarTema(s);
}

// Va bien si no es menor que ninguno de los anteriores
export const vaBien = (s, k) => s.orden.slice(0, k).every(i => s.numeros[i] < s.numeros[s.orden[k]]);

export function applyAction(prev, a) {
  const s = structuredClone(prev);
  const n = s.jugadores.length;
  if (s.phase === 'setup') {
    if (a.type === 'start' && n >= MINIMO) {
      guardarJugadores(s.jugadores);
      Object.assign(s, { phase: 'play', ronda: 0, aciertos: 0, total: 0 });
      nuevaRonda(s);
      return { state: s, sound: 'dice' };
    }
    return accionPreparar(s, a, MINIMO) ? { state: s, sound: 'click' } : { state: s };
  }
  if (s.phase === 'play') {
    if (a.type === 'skip' && (s.paso === 'ordenar' || (s.paso === 'reparto' && !s.turno && !s.visible))) { sacarTema(s); return { state: s, sound: 'flip' }; }
    if (s.paso === 'reparto') {
      if (a.type === 'reveal' && !s.visible) { s.visible = true; return { state: s, sound: 'flip' }; }
      if (a.type === 'hide' && s.visible) {
        s.visible = false;
        s.turno += 1;
        if (s.turno >= n) s.paso = 'ordenar';
        return { state: s, sound: 'click' };
      }
    }
    if (s.paso === 'ordenar') {
      if (a.type === 'toggle' && Number.isInteger(a.index) && a.index >= 0 && a.index < n) {
        s.orden = s.orden.includes(a.index) ? s.orden.filter(i => i !== a.index) : [...s.orden, a.index];
        return { state: s, sound: 'click' };
      }
      if (a.type === 'confirm' && s.orden.length === n) { s.paso = 'destapar'; return { state: s, sound: 'flip' }; }
    }
    if (s.paso === 'destapar') {
      if (a.type === 'next' && s.destapados < n) {
        const ok = vaBien(s, s.destapados);
        s.destapados += 1;
        s.total += 1;
        if (ok) s.aciertos += 1;
        return { state: s, sound: ok ? 'gem' : 'oops' };
      }
      if (a.type === 'round' && s.destapados >= n) {
        if (s.opciones.rondas && s.ronda >= s.opciones.rondas) { s.phase = 'finished'; return { state: s, sound: 'win' }; }
        nuevaRonda(s);
        return { state: s, sound: 'dice' };
      }
    }
    if (a.type === 'finish') { s.phase = 'finished'; return { state: s, sound: 'win' }; }
  }
  if (a.type === 'newGame') {
    const x = createInitialState();
    x.jugadores = s.jugadores;
    x.opciones = s.opciones;
    return { state: x, sound: 'click' };
  }
  return { state: s };
}

// ─── Pantallas ───
const barra = (s) => `<div class="fm-barra">
    <span class="fm-chip">Ronda ${s.ronda}${s.opciones.rondas ? ` de ${s.opciones.rondas}` : ''}</span>
    <button type="button" class="fm-chip fm-chip-btn" data-act="finish">Terminar</button>
  </div>`;
const tema = (s) => `<article class="fm-carta mg-tema">
    <p class="fm-carta-tipo">${esc(MAZOS[s.tema.m])}</p>
    <p class="fm-carta-texto">${esc(s.tema.t)}</p>
    <div class="mg-escala"><span><b>1</b>${esc(s.tema.lo)}</span><span><b>100</b>${esc(s.tema.hi)}</span></div>
  </article>`;

function pantallaJuego(s) {
  const n = s.jugadores.length;
  if (s.paso === 'reparto') {
    const nombre = esc(s.jugadores[s.turno]);
    return `${barra(s)}<section class="fm-centro">
      ${tema(s)}
      <p class="fm-le-toca">${s.visible ? `${nombre}, este es tu número` : `Persona ${s.turno + 1} de ${n}. Pasadle el móvil a`}</p>
      ${s.visible ? `<p class="mg-numero">${s.numeros[s.turno]}</p>
        <p class="fm-suave">No lo digas. Piensa algo del tema que encaje con él.</p>
        <button type="button" class="fm-btn fm-btn-grande" data-act="hide">${s.turno + 1 < n ? 'Esconder y pasar' : 'Esconder y empezar'}</button>`
      : `<h1 class="fm-nombre">${nombre}</h1>
        <button type="button" class="fm-btn fm-btn-grande" data-act="reveal">Ver mi número</button>
        ${s.turno ? '' : '<button type="button" class="fm-chip fm-chip-btn" data-act="skip">Otro tema</button>'}`}
    </section>`;
  }
  if (s.paso === 'ordenar') {
    const listo = s.orden.length === n;
    return `${barra(s)}<section class="fm-centro">
      ${tema(s)}
      <p class="fm-suave">Cada uno dice lo suyo en voz alta. Después, tocad los nombres <b>de menor a mayor</b>.</p>
      <div class="qm-nombres">${s.jugadores.map((j, i) => {
        const k = s.orden.indexOf(i);
        return `<button type="button" class="qm-nombre ${k >= 0 ? 'is-on' : ''}" data-act="toggle" data-arg='{"index":${i}}'>${k >= 0 ? `<b class="mg-pos">${k + 1}</b>` : ''}${esc(j)}</button>`;
      }).join('')}</div>
      <button type="button" class="fm-btn fm-btn-grande" data-act="confirm" ${listo ? '' : 'disabled'}>${listo ? 'Destapar' : `Faltan ${n - s.orden.length}`}</button>
    </section>`;
  }
  const fin = s.destapados >= n;
  const bien = s.orden.filter((_, k) => k < s.destapados && vaBien(s, k)).length;
  return `${barra(s)}<section class="fm-centro">
    <p class="fm-le-toca">${esc(s.tema.t)}</p>
    <ol class="mg-orden">${s.orden.map((i, k) => {
      const ve = k < s.destapados, ok = ve && vaBien(s, k);
      return `<li class="${ve ? (ok ? 'is-ok' : 'is-mal') : ''}"><span>${esc(s.jugadores[i])}</span>${ve ? `<small>${ok ? '✓ bien' : '✗ antes'}</small>` : ''}<b>${ve ? s.numeros[i] : '?'}</b></li>`;
    }).join('')}</ol>
    ${fin ? `<h1 class="qm-titulo">${bien === n ? '¡Sintonía total!' : `${bien} de ${n} en su sitio`}</h1>` : ''}
    <button type="button" class="fm-btn fm-btn-grande" data-act="${fin ? 'round' : 'next'}">${fin ? (s.opciones.rondas && s.ronda >= s.opciones.rondas ? 'Ver el resultado' : 'Siguiente ronda') : `Destapar a ${esc(s.jugadores[s.orden[s.destapados]])}`}</button>
  </section>`;
}

function pantallaFin(s) {
  const p = s.total ? Math.round(100 * s.aciertos / s.total) : 0;
  const frase = p >= 90 ? 'Sois la misma mente repartida en varios cuerpos.' : p >= 70 ? 'Os entendéis casi sin hablar.' : p >= 50 ? 'Hay conexión… con algún corte.' : 'Cada uno vive en su planeta. Y qué planetas.';
  return `<section class="fm-centro fm-panel">
    <p class="fm-le-toca">Vuestra sintonía</p>
    <p class="mg-numero">${p}%</p>
    <h1 class="qm-titulo">${frase}</h1>
    <p class="fm-suave">${s.aciertos} de ${s.total} en su sitio</p>
    <button type="button" class="fm-btn" data-act="newGame">Jugar otra vez</button>
  </section>`;
}

export function renderGame(container, s, ctx) {
  const html = s.phase === 'setup' ? pantallaPreparar({
    s, minimo: MINIMO,
    titulo: 'Mentes en Sintonía',
    intro: 'Cada uno recibe un número secreto del 1 al 100 y dice algo del tema que encaje con él. ¿Sabréis ordenaros de menor a mayor? Ideal de 5 a 10 personas.',
    textos: { quien: '¿Quién juega?', ejemplo: 'Marta, Leo, Lucía…', orden: 'Ponedlos en el orden en que estáis sentados: el móvil irá pasando así.', empezar: 'Empezar' },
    opciones: [
      { key: 'mazo', titulo: '¿De qué van los temas?', valores: [['*', 'De todo'], ...Object.entries(MAZOS)] },
      { key: 'rondas', titulo: '¿Cuántas rondas?', valores: [[3, '3'], [5, '5'], [8, '8'], [0, 'Sin límite']] },
    ],
  }) : s.phase === 'play' ? pantallaJuego(s) : pantallaFin(s);
  container.innerHTML = `<div class="fm fm-mentes">
    ${s.phase !== 'setup' ? '<button type="button" class="fm-reiniciar" id="fm-reiniciar">Empezar de nuevo</button>' : ''}
    ${html}</div>`;
  container.querySelector('#fm-reiniciar')?.addEventListener('click', () => ctx.restart());
  enlazarPreparar(container, ctx.dispatch);
  enlazarAcciones(container, ctx.dispatch);
}
