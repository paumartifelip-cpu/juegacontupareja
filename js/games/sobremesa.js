// Sobremesa — preguntas para la familia: 3 niveles (Calentar, Recordar, Agradecer),
// 5 tipos de carta y una carta final de notas en papel. De 2 a 16 personas, pasando el móvil.
import { uid } from '../utils.js';
import { CARTAS, NIVELES, TIPOS } from './familia/sobremesaCartas.js';
import { ICONOS } from './familia/iconos.js';
import {
  esc, azar, jugadoresGuardados, guardarJugadores, leerUsadas, guardarUsadas, ocasionPorFecha,
  accionPreparar, pantallaPreparar, enlazarPreparar, enlazarAcciones,
} from './familia/comun.js';

const JUEGO = 'sobremesa';
const MINIMO = 2;

// Peso de cada tipo de carta en cada nivel.
const PESOS = {
  1: { ti: 42, todos: 26, otro: 10, reto: 13, ronda: 9 },
  2: { ti: 52, otro: 20, todos: 10, reto: 9, ronda: 9 },
  3: { ti: 48, otro: 28, reto: 13, ronda: 11 },
};

export function createInitialState() {
  return {
    uid: uid(),
    game: JUEGO,
    phase: 'setup', // setup | play | levelUp | notes | finished
    jugadores: jugadoresGuardados(),
    opciones: { ocasion: ocasionPorFecha(), duracion: 2, ninos: false, ausencia: false },
    nivel: 1,
    turno: 0,
    hechas: 0,
    objetivo: 0, // 0 = sin límite
    carta: null,
    ultimoTipo: null,
    señalados: [],
    usadas: leerUsadas(JUEGO),
    notas: null,
  };
}

export const getActor = () => 0;

// ─── Mazo ───
function candidatas(s, tipo) {
  const o = s.opciones;
  const base = CARTAS.filter(c => c.n === s.nivel && c.tipo === tipo
    && (c.o === '*' || c.o === o.ocasion)
    && (c.marca !== 'adulto' || !o.ninos)
    && (c.marca !== 'ausencia' || o.ausencia));
  let libres = base.filter(c => !s.usadas.includes(c.id));
  if (!libres.length && base.length) {
    // Ya salieron todas: se vuelve a barajar ese montón.
    const ids = new Set(base.map(c => c.id));
    s.usadas = s.usadas.filter(id => !ids.has(id));
    libres = base;
  }
  return libres;
}

function elegirTipo(s) {
  const pesos = { ...PESOS[s.nivel] };
  if (s.ultimoTipo && s.ultimoTipo !== 'ti') delete pesos[s.ultimoTipo]; // los especiales no se repiten seguidos
  const tipos = Object.keys(pesos).filter(t => candidatas(s, t).length);
  let r = Math.random() * tipos.reduce((a, t) => a + pesos[t], 0);
  for (const t of tipos) { r -= pesos[t]; if (r <= 0) return t; }
  return tipos[0] || 'ti';
}

function elegirOtro(s) {
  // A quien menos le ha tocado, para que nadie se quede fuera.
  const otros = s.jugadores.map((_, i) => i).filter(i => i !== s.turno);
  const min = Math.min(...otros.map(i => s.señalados[i] || 0));
  const i = azar(otros.filter(j => (s.señalados[j] || 0) === min));
  s.señalados[i] = (s.señalados[i] || 0) + 1;
  return i;
}

function sacarCarta(s) {
  const tipo = elegirTipo(s);
  let lista = candidatas(s, tipo);
  if (s.opciones.ocasion !== '*' && Math.random() < 0.45) {
    const propias = lista.filter(c => c.o === s.opciones.ocasion);
    if (propias.length) lista = propias;
  }
  const c = azar(lista);
  s.usadas.push(c.id);
  guardarUsadas(JUEGO, s.usadas);
  s.ultimoTipo = tipo;
  s.carta = { tipo, t: c.t, otro: c.t.includes('{otro}') ? elegirOtro(s) : null };
}

const objetivoNivel = (s) => (s.opciones.duracion ? s.jugadores.length * s.opciones.duracion : 0);

// Cada persona escribe a otra, sin que nadie se escriba a sí misma.
function sorteoNotas(n) {
  const idx = [...Array(n).keys()];
  for (let k = 0; k < 200; k++) {
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    if (idx.every((v, i) => v !== i)) return [...idx];
  }
  return idx.map((_, i) => (i + 1) % n);
}

export function applyAction(prev, a) {
  const s = structuredClone(prev);

  if (s.phase === 'setup') {
    if (a.type === 'start' && s.jugadores.length >= MINIMO) {
      guardarJugadores(s.jugadores);
      Object.assign(s, { phase: 'play', nivel: 1, turno: 0, hechas: 0, carta: null, ultimoTipo: null, señalados: [] });
      s.objetivo = objetivoNivel(s);
      return { state: s, sound: 'dice' };
    }
    if (accionPreparar(s, a, MINIMO)) return { state: s, sound: 'click' };
    return { state: s };
  }

  if (a.type === 'draw' && s.phase === 'play') {
    if (s.carta?.otro != null) s.señalados[s.carta.otro] = Math.max(0, (s.señalados[s.carta.otro] || 1) - 1);
    sacarCarta(s);
    return { state: s, sound: 'flip' };
  }
  if (a.type === 'next' && s.phase === 'play' && s.carta) {
    s.carta = null;
    s.hechas += 1;
    s.turno = (s.turno + 1) % s.jugadores.length;
    if (s.objetivo && s.hechas >= s.objetivo) s.phase = 'levelUp';
    return { state: s, sound: 'click' };
  }
  if (a.type === 'oneMoreRound' && (s.phase === 'levelUp' || s.phase === 'play')) {
    if (s.objetivo) s.objetivo = s.hechas + s.jugadores.length;
    s.phase = 'play';
    return { state: s, sound: 'click' };
  }
  if (a.type === 'levelUp' && (s.phase === 'levelUp' || s.phase === 'play')) {
    s.carta = null;
    if (s.nivel >= 3) {
      s.notas = { para: sorteoNotas(s.jugadores.length), paso: 0, visto: false };
      s.phase = 'notes';
      return { state: s, sound: 'gem' };
    }
    Object.assign(s, { nivel: s.nivel + 1, hechas: 0, ultimoTipo: null, phase: 'play' });
    s.objetivo = objetivoNivel(s);
    return { state: s, sound: 'gem' };
  }
  if (s.phase === 'notes') {
    if (a.type === 'showNote') { s.notas.visto = true; return { state: s, sound: 'flip' }; }
    if (a.type === 'hideNote') {
      s.notas.visto = false;
      s.notas.paso += 1;
      if (s.notas.paso >= s.jugadores.length) s.phase = 'finished';
      return { state: s, sound: s.phase === 'finished' ? 'win' : 'click' };
    }
  }
  if (a.type === 'keepPlaying' && s.phase === 'finished') {
    Object.assign(s, { phase: 'play', nivel: 3, hechas: 0, objetivo: 0, carta: null });
    return { state: s, sound: 'click' };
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
const PIDE_NOTA = {
  nav: 'Escribe algo que le agradeces de corazón.',
  nye: 'Escribe un deseo para el año que empieza.',
  '*': 'Escribe algo que admiras de su forma de ser.',
};
const CUANDO_LEER = {
  nav: 'Se leen mañana por la mañana, o al abrir los regalos.',
  nye: 'Se leen después de las campanadas.',
  '*': 'Se leen al despedirse, o al día siguiente.',
};

function cabecera(s) {
  const total = s.objetivo || 0;
  return `<div class="fm-barra">
      <span class="fm-chip">Nivel ${s.nivel} · ${NIVELES[s.nivel].nombre}</span>
      ${s.phase === 'play' ? `<button type="button" class="fm-chip fm-chip-btn" data-act="levelUp">${s.nivel < 3 ? `Subir a ${NIVELES[s.nivel + 1].nombre}` : 'Ir a la carta final'}</button>` : ''}
    </div>
    ${total && total <= 48 ? `<div class="fm-progreso">${Array.from({ length: total }, (_, i) => `<i class="${i < s.hechas ? 'is-done' : ''}"></i>`).join('')}</div>` : ''}`;
}

function textoCarta(s) {
  const otro = s.carta.otro != null ? `<b>${esc(s.jugadores[s.carta.otro])}</b>` : '';
  return esc(s.carta.t).replaceAll('{otro}', otro);
}

function pantallaJuego(s) {
  const quien = esc(s.jugadores[s.turno]);
  const prox = esc(s.jugadores[(s.turno + 1) % s.jugadores.length]);
  if (!s.carta) {
    return `${cabecera(s)}
    <section class="fm-centro">
      <p class="fm-le-toca">Le toca a</p>
      <h1 class="fm-nombre">${quien}</h1>
      <button type="button" class="fm-dorso" data-act="draw" aria-label="Sacar carta"><span><em>sobremesa</em><small>${NIVELES[s.nivel].nombre}</small></span></button>
      <button type="button" class="fm-btn fm-btn-grande" data-act="draw">Sacar carta</button>
    </section>`;
  }
  const tipo = TIPOS[s.carta.tipo];
  return `${cabecera(s)}
  <section class="fm-centro">
    <p class="fm-le-toca">Turno de <b>${quien}</b></p>
    <article class="fm-carta sm-${s.carta.tipo}">
      <div class="fm-icono">${ICONOS[s.carta.tipo]}</div>
      <p class="fm-carta-tipo">${tipo.nombre}</p>
      <p class="fm-carta-texto">${textoCarta(s)}</p>
      ${tipo.ayuda ? `<p class="fm-carta-ayuda">${tipo.ayuda}</p>` : ''}
    </article>
    <div class="fm-acciones">
      <button type="button" class="fm-btn fm-btn-suave" data-act="draw">Otra pregunta</button>
      <button type="button" class="fm-btn" data-act="next">Siguiente: ${prox}</button>
    </div>
    <p class="fm-suave">Pasar está permitido, sin dar explicaciones.</p>
  </section>`;
}

function pantallaSubir(s) {
  const final = s.nivel >= 3;
  const sig = NIVELES[s.nivel + 1];
  return `${cabecera(s)}
  <section class="fm-centro fm-panel">
    <div class="fm-icono fm-icono-grande">${final ? ICONOS.nota : ICONOS[s.nivel === 1 ? 'ronda' : 'ti']}</div>
    ${final
      ? '<h1>Queda la carta final</h1><p>Cada persona escribirá una nota en papel para alguien de la mesa. Tened a mano papel y bolígrafo.</p>'
      : `<h1>¿Subimos al nivel ${s.nivel + 1}?</h1><p><b>${sig.nombre}</b>: ${sig.lema.toLowerCase()}.</p>`}
    <div class="fm-acciones">
      <button type="button" class="fm-btn fm-btn-suave" data-act="oneMoreRound">Una ronda más aquí</button>
      <button type="button" class="fm-btn" data-act="levelUp">${final ? 'Ir a la carta final' : `Subir a ${sig.nombre}`}</button>
    </div>
  </section>`;
}

function pantallaNotas(s) {
  const { para, paso, visto } = s.notas;
  const quien = esc(s.jugadores[paso]);
  if (!visto) {
    return `<section class="fm-centro fm-panel">
      <p class="fm-le-toca">Carta final · ${paso + 1} de ${s.jugadores.length}</p>
      <h1>Pasa el móvil a</h1>
      <p class="fm-nombre">${quien}</p>
      <p>Que nadie más mire la pantalla.</p>
      <button type="button" class="fm-btn fm-btn-grande" data-act="showNote">Soy ${quien}: enséñame</button>
    </section>`;
  }
  return `<section class="fm-centro">
    <article class="fm-carta sm-nota">
      <div class="fm-icono">${ICONOS.nota}</div>
      <p class="fm-carta-tipo">Tu nota es para</p>
      <p class="fm-carta-texto"><b>${esc(s.jugadores[para[paso]])}</b></p>
      <p class="fm-carta-ayuda">${PIDE_NOTA[s.opciones.ocasion]} En papel y a mano. No hace falta firmarla.</p>
    </article>
    <button type="button" class="fm-btn fm-btn-grande" data-act="hideNote">Hecho: ocultar y pasar</button>
  </section>`;
}

function pantallaFin(s) {
  return `<section class="fm-centro fm-panel">
    <div class="fm-icono fm-icono-grande">${ICONOS.nota}</div>
    <h1>Notas escritas</h1>
    <p>Doblad las notas y dádselas a quien corresponde, sin leerlas todavía.</p>
    <p><b>${CUANDO_LEER[s.opciones.ocasion]}</b></p>
    <p class="fm-suave">Gracias por esta sobremesa.</p>
    <div class="fm-acciones">
      <button type="button" class="fm-btn fm-btn-suave" data-act="keepPlaying">Seguir sacando cartas</button>
      <button type="button" class="fm-btn" data-act="newGame">Jugar otra vez</button>
    </div>
  </section>`;
}

export function renderGame(container, s, ctx) {
  const n = s.jugadores.length;
  let html;
  if (s.phase === 'setup') {
    html = pantallaPreparar({
      s, minimo: MINIMO,
      titulo: 'Sobremesa',
      intro: 'Preguntas para alargar la sobremesa en familia: de las risas a los recuerdos, y de los recuerdos a lo que de verdad importa.',
      opciones: [
        { key: 'ocasion', titulo: '¿Qué noche es?', valores: [['nav', 'Navidad'], ['nye', 'Nochevieja'], ['*', 'Cualquier día']] },
        { key: 'duracion', titulo: '¿Cuánto rato?', valores: [[2, 'Corta'], [3, 'Larga'], [0, 'Sin límite']],
          nota: s.opciones.duracion ? `${s.opciones.duracion} cartas por persona en cada nivel${n >= MINIMO ? `: unas ${n * s.opciones.duracion * 3} cartas en total` : ''}.` : 'Subís de nivel cuando queráis.' },
        { key: 'ninos', titulo: '¿Hay niños en la mesa?', valores: [[false, 'No'], [true, 'Sí']], nota: 'Si hay niños, se quitan las preguntas más delicadas.' },
        { key: 'ausencia', titulo: '¿Recordamos a quien ya no está?', valores: [[false, 'No'], [true, 'Sí']], nota: 'Añade preguntas sobre familiares que faltan.' },
      ],
    });
  } else if (s.phase === 'play') html = pantallaJuego(s);
  else if (s.phase === 'levelUp') html = pantallaSubir(s);
  else if (s.phase === 'notes') html = pantallaNotas(s);
  else html = pantallaFin(s);

  const anterior = container.querySelector('.fm-carta-texto')?.textContent;
  container.innerHTML = `<div class="fm fm-sobremesa" data-nivel="${s.phase === 'setup' ? 0 : s.nivel}">
    ${s.phase !== 'setup' ? '<button type="button" class="fm-reiniciar" id="fm-reiniciar">Empezar de nuevo</button>' : ''}
    ${html}</div>`;
  const carta = container.querySelector('.fm-carta');
  if (carta && carta.querySelector('.fm-carta-texto')?.textContent !== anterior) carta.classList.add('is-new');

  container.querySelector('#fm-reiniciar')?.addEventListener('click', () => ctx.restart());
  enlazarPreparar(container, ctx.dispatch);
  enlazarAcciones(container, ctx.dispatch);
}
