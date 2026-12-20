// El Impostor Mexicano — todos reciben la misma palabra secreta menos el impostor, que no la sabe.
// Por turnos cada quien dice una palabra relacionada, se discute y se vota. Si atrapan al impostor,
// aún puede ganar adivinando la palabra. Se juega con un solo celular que se va pasando. De 3 a 16.
import { uid } from '../utils.js';
import { PALABRAS, CATEGORIAS } from './familia/impostorPalabras.js';
import {
  esc, azar, jugadoresGuardados, guardarJugadores, leerUsadas, guardarUsadas,
  accionPreparar, pantallaPreparar, enlazarPreparar, enlazarAcciones,
} from './familia/comun.js';

const JUEGO = 'impostor';
const MINIMO = 3;
const MIN_PARA_DOS = 6; // con 2 impostores hacen falta al menos 6 personas

export function createInitialState() {
  return {
    uid: uid(),
    game: JUEGO,
    phase: 'setup', // setup | reparto | ronda | voto | adivina | resultado | finished
    jugadores: jugadoresGuardados(),
    opciones: { categoria: '*', impostores: 1, pista: true },
    puntos: [],
    ronda: 0,
    palabra: null,
    impostores: [],
    turnoReparto: 0,
    visible: false,
    empieza: 0,
    seleccion: [],
    gana: null, // 'grupo' | 'impostor'
    pillado: false,
    algunoPillado: false,
    usadas: leerUsadas(JUEGO),
  };
}

export const getActor = () => 0;

const numImpostores = (s) => (s.opciones.impostores === 2 && s.jugadores.length >= MIN_PARA_DOS ? 2 : 1);

function nuevaRonda(s) {
  const cat = s.opciones.categoria;
  const base = PALABRAS.filter(p => cat === '*' || p.cat === cat);
  let libres = base.filter(p => !s.usadas.includes(p.id));
  if (!libres.length) { s.usadas = s.usadas.filter(id => !base.some(p => p.id === id)); libres = base; }
  const p = azar(libres);
  s.usadas.push(p.id);
  guardarUsadas(JUEGO, s.usadas);

  const n = s.jugadores.length;
  const orden = [...Array(n).keys()].sort(() => Math.random() - 0.5);
  s.impostores = orden.slice(0, numImpostores(s)).sort((a, b) => a - b);
  s.palabra = { cat: p.cat, t: p.t };
  s.ronda += 1;
  s.turnoReparto = 0;
  s.visible = false;
  // Empieza cualquiera, también el impostor (así nadie sospecha por el orden).
  s.empieza = Math.floor(Math.random() * n);
  s.seleccion = [];
  s.gana = null;
  s.pillado = false;
  s.algunoPillado = false;
  s.phase = 'reparto';
}

function cerrar(s, gana) {
  s.gana = gana;
  s.phase = 'resultado';
  s.jugadores.forEach((_, i) => {
    const esImpostor = s.impostores.includes(i);
    if (gana === 'grupo' && !esImpostor) s.puntos[i] += 1;
    if (gana === 'impostor' && esImpostor) s.puntos[i] += s.pillado || s.algunoPillado ? 2 : 3;
  });
}

export function applyAction(prev, a) {
  const s = structuredClone(prev);
  const n = s.jugadores.length;

  if (s.phase === 'setup') {
    if (a.type === 'start' && n >= MINIMO) {
      guardarJugadores(s.jugadores);
      s.puntos = s.jugadores.map(() => 0);
      s.ronda = 0;
      nuevaRonda(s);
      return { state: s, sound: 'dice' };
    }
    if (accionPreparar(s, a, MINIMO)) return { state: s, sound: 'click' };
    return { state: s };
  }

  if (s.phase === 'reparto') {
    if (a.type === 'reveal' && !s.visible) { s.visible = true; return { state: s, sound: 'flip' }; }
    if (a.type === 'hide' && s.visible) {
      s.visible = false;
      s.turnoReparto += 1;
      if (s.turnoReparto >= n) s.phase = 'ronda';
      return { state: s, sound: 'click' };
    }
  }

  if (s.phase === 'ronda' && a.type === 'vote') { s.phase = 'voto'; s.seleccion = []; return { state: s, sound: 'click' }; }

  if (s.phase === 'voto') {
    const max = s.impostores.length;
    if (a.type === 'toggle' && Number.isInteger(a.index) && a.index >= 0 && a.index < n) {
      if (s.seleccion.includes(a.index)) s.seleccion = s.seleccion.filter(i => i !== a.index);
      else s.seleccion = [...s.seleccion, a.index].slice(-max);
      return { state: s, sound: 'click' };
    }
    if (a.type === 'confirm' && s.seleccion.length === max) {
      s.pillado = s.impostores.every(i => s.seleccion.includes(i));
      if (s.pillado) { s.phase = 'adivina'; return { state: s, sound: 'gem' }; }
      s.algunoPillado = s.impostores.some(i => s.seleccion.includes(i));
      cerrar(s, 'impostor');
      return { state: s, sound: 'win' };
    }
    if (a.type === 'back') { s.phase = 'ronda'; return { state: s, sound: 'click' }; }
  }

  if (s.phase === 'adivina' && a.type === 'guess') {
    cerrar(s, a.ok ? 'impostor' : 'grupo');
    return { state: s, sound: 'win' };
  }

  if (s.phase === 'resultado' && a.type === 'next') { nuevaRonda(s); return { state: s, sound: 'dice' }; }

  if (a.type === 'finish' && s.phase !== 'setup') { s.phase = 'finished'; return { state: s, sound: 'win' }; }

  if (a.type === 'newGame') {
    const nuevo = createInitialState();
    nuevo.jugadores = s.jugadores;
    nuevo.opciones = s.opciones;
    return { state: nuevo, sound: 'click' };
  }
  return { state: s };
}

// ─── Pantallas ───
const lista = (s, idx) => {
  const l = idx.map(i => `<b>${esc(s.jugadores[i])}</b>`);
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0];
};

function marcador(s) {
  const max = Math.max(...s.puntos);
  return `<div class="qm-marcador">${s.jugadores.map((j, i) =>
    `<span class="${max > 0 && s.puntos[i] === max ? 'is-top' : ''}">${esc(j)} <b>${s.puntos[i]}</b></span>`).join('')}</div>`;
}

const barra = (s) => `<div class="fm-barra">
    <span class="fm-chip">Ronda ${s.ronda}</span>
    <button type="button" class="fm-chip fm-chip-btn" data-act="finish">Terminar y ver quién ganó</button>
  </div>`;

const LUPA = `<svg class="im-icono" viewBox="0 0 100 100" aria-hidden="true"><circle cx="42" cy="42" r="26" fill="#fff6e0" stroke="#33241d" stroke-width="8"/><path d="M61 61 86 86" stroke="#33241d" stroke-width="12" stroke-linecap="round"/><path d="M30 34a14 14 0 0 1 12-9" stroke="#f3c451" stroke-width="6" fill="none" stroke-linecap="round"/></svg>`;
const SECRETO = `<svg class="im-icono" viewBox="0 0 100 100" aria-hidden="true"><rect x="18" y="12" width="64" height="78" rx="10" fill="#fff6e0" stroke="#33241d" stroke-width="6"/><text x="50" y="68" text-anchor="middle" font-size="48" font-weight="900" fill="#c2185b" font-family="sans-serif">?</text></svg>`;

function pantallaReparto(s) {
  const i = s.turnoReparto;
  const nombre = esc(s.jugadores[i]);
  const total = s.jugadores.length;
  const progreso = `<div class="fm-progreso">${s.jugadores.map((_, k) => `<i class="${k < i ? 'is-done' : ''}"></i>`).join('')}</div>`;
  if (!s.visible) {
    return `${barra(s)}
    <section class="fm-centro">
      ${progreso}
      <p class="fm-le-toca">Pásenle el celular a</p>
      <h1 class="fm-nombre">${nombre}</h1>
      <p class="fm-suave">Que nadie más vea la pantalla. Persona ${i + 1} de ${total}.</p>
      <button type="button" class="fm-dorso im-dorso" data-act="reveal"><span>${SECRETO}<em>Soy ${nombre}</em><small>Toca para ver</small></span></button>
    </section>`;
  }
  const esImpostor = s.impostores.includes(i);
  const otros = s.impostores.filter(k => k !== i);
  const carta = esImpostor
    ? `<article class="fm-carta im-carta im-es-impostor">
        ${LUPA}
        <p class="fm-carta-tipo">Shhh…</p>
        <p class="fm-carta-texto">Eres el impostor</p>
        <p class="fm-carta-ayuda">${s.opciones.pista ? `Pista: la palabra es de <b>${CATEGORIAS[s.palabra.cat]}</b>.` : 'No sabes la palabra.'} Escucha a los demás y disimula.</p>
        ${otros.length ? `<p class="fm-carta-ayuda">Tu cómplice: <b>${esc(s.jugadores[otros[0]])}</b></p>` : ''}
      </article>`
    : `<article class="fm-carta im-carta">
        <p class="fm-carta-tipo">${CATEGORIAS[s.palabra.cat]}</p>
        <p class="fm-carta-texto">${esc(s.palabra.t)}</p>
        <p class="fm-carta-ayuda">Esta es la palabra secreta. No la digas: el impostor no la sabe.</p>
      </article>`;
  return `${barra(s)}
  <section class="fm-centro">
    ${progreso}
    <p class="fm-le-toca">${nombre}, memorízala</p>
    ${carta}
    <button type="button" class="fm-btn fm-btn-grande" data-act="hide">${i + 1 < total ? 'Ya la vi: esconder y pasar' : 'Ya la vi: a jugar'}</button>
  </section>`;
}

function pantallaRonda(s) {
  const n = s.jugadores.length;
  const orden = [...Array(n).keys()].map(k => (s.empieza + k) % n);
  return `${barra(s)}
  <section class="fm-centro">
    <p class="fm-le-toca">Empieza</p>
    <h1 class="fm-nombre">${esc(s.jugadores[s.empieza])}</h1>
    <article class="fm-carta im-carta im-reglas">
      <p class="fm-carta-tipo">Cómo va la ronda</p>
      <ol class="im-pasos">
        <li>Por turnos, cada quien dice <b>una sola palabra</b> relacionada con la palabra secreta.</li>
        <li>Ni muy obvia (el impostor la adivinaría) ni muy rara (van a sospechar de ti).</li>
        <li>Pueden dar dos vueltas. Luego discutan: ¿quién se hizo el que sabía?</li>
      </ol>
      <p class="im-orden">${orden.map(k => esc(s.jugadores[k])).join(' → ')}</p>
    </article>
    <button type="button" class="fm-btn fm-btn-grande" data-act="vote">¡A votar!</button>
  </section>${marcador(s)}`;
}

function pantallaVoto(s) {
  const max = s.impostores.length;
  return `${barra(s)}
  <section class="fm-centro">
    <h1 class="qm-titulo">${max > 1 ? '¿A quiénes votaron?' : '¿A quién votaron?'}</h1>
    <p class="fm-suave">A la de tres, todos señalan. Marquen ${max > 1 ? 'a las 2 personas más señaladas' : 'a la persona más señalada'}.</p>
    <div class="qm-nombres">${s.jugadores.map((j, i) =>
      `<button type="button" class="qm-nombre ${s.seleccion.includes(i) ? 'is-on' : ''}" data-act="toggle" data-arg='{"index":${i}}'>${esc(j)}</button>`).join('')}</div>
    <div class="fm-acciones">
      <button type="button" class="fm-btn fm-btn-suave" data-act="back">Seguir discutiendo</button>
      <button type="button" class="fm-btn" data-act="confirm" ${s.seleccion.length === max ? '' : 'disabled'}>Descubrir</button>
    </div>
  </section>${marcador(s)}`;
}

function pantallaAdivina(s) {
  const varios = s.impostores.length > 1;
  return `${barra(s)}
  <section class="fm-centro">
    ${LUPA}
    <p class="fm-le-toca">¡Los atraparon! ${varios ? 'Los impostores eran' : 'El impostor era'}</p>
    <h1 class="fm-nombre im-pillado">${lista(s, s.impostores)}</h1>
    <p class="qm-defensa">Última oportunidad: ${varios ? 'que digan' : 'que diga'} en voz alta cuál cree que era la palabra.</p>
    <p class="fm-suave">Cuando lo ${varios ? 'hayan dicho' : 'haya dicho'}, toquen para ver si acertó.</p>
    <details class="im-desvela"><summary class="fm-btn">Ver la palabra</summary>
      <article class="fm-carta im-carta"><p class="fm-carta-tipo">La palabra era</p><p class="fm-carta-texto">${esc(s.palabra.t)}</p></article>
      <div class="fm-acciones">
        <button type="button" class="fm-btn fm-btn-suave" data-act="guess" data-arg='{"ok":false}'>No acertó</button>
        <button type="button" class="fm-btn" data-act="guess" data-arg='{"ok":true}'>¡Acertó!</button>
      </div>
    </details>
  </section>${marcador(s)}`;
}

function pantallaResultado(s) {
  const varios = s.impostores.length > 1;
  const ganaImpostor = s.gana === 'impostor';
  const titulo = ganaImpostor
    ? (s.pillado ? `¡${varios ? 'Adivinaron' : 'Adivinó'} la palabra!` : `¡${varios ? 'Se salieron' : 'Se salió'} con la suya!`)
    : '¡Ganó el grupo!';
  const sub = ganaImpostor
    ? `${varios ? 'Ganan los impostores' : 'Gana el impostor'}: ${lista(s, s.impostores)} (+${s.pillado || s.algunoPillado ? 2 : 3})`
    : `Todos los demás suman +1. ${varios ? 'Los impostores eran' : 'El impostor era'} ${lista(s, s.impostores)}.`;
  return `${barra(s)}
  <section class="fm-centro">
    <p class="fm-le-toca">${ganaImpostor ? 'Ronda para el impostor' : 'Atrapado'}</p>
    <h1 class="qm-titulo">${titulo}</h1>
    <p class="fm-suave im-sub">${sub}</p>
    <article class="fm-carta im-carta"><p class="fm-carta-tipo">La palabra era</p><p class="fm-carta-texto">${esc(s.palabra.t)}</p></article>
    <button type="button" class="fm-btn fm-btn-grande" data-act="next">Otra ronda</button>
  </section>${marcador(s)}`;
}

function pantallaFin(s) {
  const orden = s.jugadores.map((j, i) => ({ j, p: s.puntos[i] || 0 })).sort((a, b) => b.p - a.p);
  const max = orden[0]?.p || 0;
  const top = orden.filter(x => x.p === max && max > 0);
  return `<section class="fm-centro fm-panel">
    ${LUPA}
    <p class="fm-le-toca">${top.length > 1 ? 'Empate en el primer lugar' : 'Gana la partida'}</p>
    <h1 class="fm-nombre">${top.length ? top.map(x => esc(x.j)).join(' y ') : 'Nadie'}</h1>
    <ol class="qm-ranking">${orden.map(x => `<li class="${x.p === max && max > 0 ? 'is-top' : ''}"><span>${esc(x.j)}</span><b>${x.p}</b></li>`).join('')}</ol>
    <div class="fm-acciones"><button type="button" class="fm-btn" data-act="newGame">Jugar otra vez</button></div>
  </section>`;
}

export function renderGame(container, s, ctx) {
  let html;
  if (s.phase === 'setup') {
    const cats = [['*', 'De todo']].concat(Object.entries(CATEGORIAS));
    html = pantallaPreparar({
      s, minimo: MINIMO,
      titulo: 'El Impostor Mexicano',
      intro: 'Todos reciben la misma palabra secreta… menos el impostor. Cada quien dice una palabra relacionada y luego votan. ¿Lo atrapan o se sale con la suya?',
      textos: {
        quien: '¿Quiénes juegan?',
        ejemplo: 'Lupita, Memo, la tía…',
        orden: 'Pónganlos en el orden en que están sentados: así irán los turnos.',
        empezar: '¡A jugar!',
        anadir: 'Agregar',
      },
      opciones: [
        { key: 'categoria', titulo: '¿De qué van las palabras?', valores: cats },
        { key: 'impostores', titulo: '¿Cuántos impostores?', valores: [[1, '1'], [2, '2']], nota: `Con 2 impostores hacen falta al menos ${MIN_PARA_DOS} personas (si son menos, habrá 1).` },
        { key: 'pista', titulo: '¿El impostor ve la categoría?', valores: [[true, 'Sí, como pista'], [false, 'No, a ciegas']] },
      ],
    });
  } else if (s.phase === 'reparto') html = pantallaReparto(s);
  else if (s.phase === 'ronda') html = pantallaRonda(s);
  else if (s.phase === 'voto') html = pantallaVoto(s);
  else if (s.phase === 'adivina') html = pantallaAdivina(s);
  else if (s.phase === 'resultado') html = pantallaResultado(s);
  else html = pantallaFin(s);

  container.innerHTML = `<div class="fm fm-impostor">
    ${s.phase !== 'setup' ? '<button type="button" class="fm-reiniciar" id="fm-reiniciar">Empezar de nuevo</button>' : ''}
    ${html}</div>`;
  container.querySelector('.fm-carta')?.classList.add('is-new');

  container.querySelector('#fm-reiniciar')?.addEventListener('click', () => ctx.restart());
  enlazarPreparar(container, ctx.dispatch);
  enlazarAcciones(container, ctx.dispatch);
}
