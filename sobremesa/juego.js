// Sobremesa — el juego: preparación, turnos, niveles y carta final.
import { CARTAS, NIVELES, TIPOS } from './cartas.js';
import { ICONOS } from './iconos.js';

const app = document.getElementById('app');
const CLAVE_PARTIDA = 'sobremesa-partida';
const CLAVE_USADAS = 'sobremesa-usadas';
const CLAVE_JUGADORES = 'sobremesa-jugadores';
const MAX_JUGADORES = 16;

// Peso de cada tipo de carta en cada nivel.
const PESOS = {
  1: { ti: 42, todos: 26, otro: 10, reto: 13, ronda: 9 },
  2: { ti: 52, otro: 20, todos: 10, reto: 9, ronda: 9 },
  3: { ti: 48, otro: 28, reto: 13, ronda: 11 },
};

// ─── Utilidades ───
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];
const leer = (clave, defecto) => { try { return JSON.parse(localStorage.getItem(clave)) ?? defecto; } catch { return defecto; } };
const guardar = (clave, valor) => { try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin espacio: se juega igual */ } };

function ocasionPorFecha() {
  const hoy = new Date();
  const m = hoy.getMonth(), d = hoy.getDate();
  if ((m === 11 && d >= 28) || (m === 0 && d <= 2)) return 'nye';
  if (m === 11 || (m === 0 && d <= 6)) return 'nav';
  return '*';
}

// ─── Estado ───
let s = leer(CLAVE_PARTIDA, null);
if (!s || !s.fase) s = nuevoEstado();
let usadas = new Set(leer(CLAVE_USADAS, []));
let modal = null; // 'reglas' | 'menu' | 'salir'

function nuevoEstado() {
  return {
    fase: 'inicio',
    jugadores: leer(CLAVE_JUGADORES, []),
    ocasion: ocasionPorFecha(),
    duracion: 2,
    ninos: false,
    ausencia: false,
    nivel: 1,
    turno: 0,
    hechas: 0,
    objetivo: 0,
    carta: null,
    ultimoTipo: null,
    señalados: [],
    notas: null,
    reanudar: null,
  };
}

function persistir() {
  guardar(CLAVE_PARTIDA, s);
  guardar(CLAVE_USADAS, [...usadas]);
}

// ─── Mazo ───
const valeOcasion = (c) => c.o === '*' || c.o === s.ocasion;
const valeMarca = (c) => (c.marca !== 'adulto' || !s.ninos) && (c.marca !== 'ausencia' || s.ausencia);

function candidatas(nivel, tipo) {
  const base = CARTAS.filter(c => c.n === nivel && c.tipo === tipo && valeOcasion(c) && valeMarca(c));
  let libres = base.filter(c => !usadas.has(c.id));
  if (!libres.length && base.length) {
    // Ya salieron todas las de este tipo y nivel: se vuelve a barajar ese montón.
    base.forEach(c => usadas.delete(c.id));
    libres = base;
  }
  return libres;
}

function elegirTipo() {
  const pesos = { ...PESOS[s.nivel] };
  // Los tipos especiales no salen dos veces seguidas.
  if (s.ultimoTipo && s.ultimoTipo !== 'ti') delete pesos[s.ultimoTipo];
  const tipos = Object.keys(pesos).filter(t => candidatas(s.nivel, t).length);
  const total = tipos.reduce((a, t) => a + pesos[t], 0);
  let r = Math.random() * total;
  for (const t of tipos) { r -= pesos[t]; if (r <= 0) return t; }
  return tipos[0] || 'ti';
}

function elegirOtro() {
  // La persona a la que menos le ha tocado, para que nadie se quede fuera.
  const otros = s.jugadores.map((_, i) => i).filter(i => i !== s.turno);
  const minimo = Math.min(...otros.map(i => s.señalados[i] || 0));
  const i = azar(otros.filter(j => (s.señalados[j] || 0) === minimo));
  s.señalados[i] = (s.señalados[i] || 0) + 1;
  return i;
}

function sacarCarta() {
  const tipo = elegirTipo();
  let lista = candidatas(s.nivel, tipo);
  // En Navidad o Nochevieja, las cartas de la ocasión salen más a menudo.
  if (s.ocasion !== '*' && Math.random() < 0.45) {
    const propias = lista.filter(c => c.o === s.ocasion);
    if (propias.length) lista = propias;
  }
  const carta = azar(lista);
  usadas.add(carta.id);
  s.ultimoTipo = tipo;
  s.carta = { id: carta.id, tipo, t: carta.t, otro: carta.t.includes('{otro}') ? elegirOtro() : null };
  persistir();
}

// ─── Acciones ───
const siguienteJugador = () => (s.turno + 1) % s.jugadores.length;

function empezarPartida() {
  guardar(CLAVE_JUGADORES, s.jugadores);
  Object.assign(s, { fase: 'turno', nivel: 1, turno: 0, hechas: 0, carta: null, ultimoTipo: null, señalados: [], notas: null });
  s.objetivo = s.duracion ? s.jugadores.length * s.duracion : 0; // 0 = sin límite
  persistir();
}

function siguiente() {
  s.carta = null;
  s.hechas += 1;
  s.turno = siguienteJugador();
  if (s.objetivo && s.hechas >= s.objetivo) s.fase = 'subir';
  persistir();
}

function subirNivel() {
  if (s.nivel >= 3) return empezarNotas();
  s.nivel += 1;
  s.hechas = 0;
  s.carta = null;
  s.ultimoTipo = null;
  s.objetivo = s.duracion ? s.jugadores.length * s.duracion : 0;
  s.fase = 'turno';
  persistir();
}

function unaRondaMas() {
  if (s.objetivo) s.objetivo = s.hechas + s.jugadores.length;
  s.fase = 'turno';
  persistir();
}

// Cada persona escribe a otra, sin que nadie se escriba a sí misma.
function sorteoNotas(n) {
  const idx = [...Array(n).keys()];
  for (let intento = 0; intento < 200; intento++) {
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    if (idx.every((v, i) => v !== i)) return [...idx];
  }
  return idx.map((_, i) => (i + 1) % n);
}

function empezarNotas() {
  s.notas = { para: sorteoNotas(s.jugadores.length), paso: 0, visto: false };
  s.fase = 'notas';
  s.carta = null;
  persistir();
}

// ─── Pantallas ───
const NOMBRE_OCASION = { nav: 'Navidad', nye: 'Nochevieja', '*': 'Cualquier día' };
const PIDE_NOTA = {
  nav: 'Escribe algo que le agradeces de corazón.',
  nye: 'Escribe un deseo para su año que empieza.',
  '*': 'Escribe algo que admiras de su forma de ser.',
};
const CUANDO_LEER = {
  nav: 'Se leen mañana por la mañana, o al abrir los regalos.',
  nye: 'Se leen después de las campanadas.',
  '*': 'Se leen al despedirse, o al día siguiente.',
};

function pantallaInicio() {
  const enCurso = !!s.reanudar && s.jugadores.length >= 2;
  return `
  <section class="inicio">
    <img class="portada" src="../assets/cover-sobremesa.jpg" alt="Sobremesa: preguntas para la familia" />
    <p class="lema">El juego de preguntas para alargar la sobremesa en familia: de las risas a los recuerdos, y de los recuerdos a lo que de verdad importa.</p>
    <div class="botones">
      ${enCurso ? `<button class="btn" data-a="continuar">Continuar la partida</button>` : ''}
      <button class="btn ${enCurso ? 'btn-suave' : ''}" data-a="preparar">${enCurso ? 'Empezar otra' : 'Empezar'}</button>
      <button class="enlace" data-a="reglas">Cómo se juega</button>
    </div>
  </section>`;
}

function pantallaPreparar() {
  const n = s.jugadores.length;
  const op = (grupo, valor, texto) =>
    `<button class="op ${s[grupo] === valor ? 'activa' : ''}" data-a="op" data-g="${grupo}" data-v="${valor}">${texto}</button>`;
  return `
  <section class="preparar">
    <h1>¿Quién está en la mesa?</h1>
    <form class="nuevo" data-form="jugador">
      <input id="nombre" type="text" maxlength="18" placeholder="Escribe un nombre: Mamá, Abuelo, Lucía…" autocomplete="off" ${n >= MAX_JUGADORES ? 'disabled' : ''} />
      <button class="btn btn-peq" type="submit" ${n >= MAX_JUGADORES ? 'disabled' : ''}>Añadir</button>
    </form>
    <ul class="chips">
      ${s.jugadores.map((j, i) => `<li><span>${esc(j)}</span><button data-a="quitar" data-i="${i}" aria-label="Quitar a ${esc(j)}">×</button></li>`).join('')}
    </ul>
    ${n < 2 ? '<p class="nota-suave">Hacen falta al menos dos personas.</p>' : ''}

    <h2>¿Qué noche es?</h2>
    <div class="ops">${op('ocasion', 'nav', 'Navidad')}${op('ocasion', 'nye', 'Nochevieja')}${op('ocasion', '*', 'Cualquier día')}</div>

    <h2>¿Cuánto rato?</h2>
    <div class="ops">${op('duracion', 2, 'Corta')}${op('duracion', 3, 'Larga')}${op('duracion', 0, 'Sin límite')}</div>
    <p class="nota-suave">${s.duracion === 0 ? 'Suben de nivel cuando quieran, desde el menú.'
      : `${s.duracion} cartas por persona en cada nivel${n >= 2 ? `: unas ${n * s.duracion * 3} cartas en total` : ''}.`}</p>

    <h2>Antes de empezar</h2>
    <label class="interruptor"><input type="checkbox" data-a="check" data-g="ninos" ${s.ninos ? 'checked' : ''} /><span></span>Hay niños en la mesa <small>(se quitan las preguntas más delicadas)</small></label>
    <label class="interruptor"><input type="checkbox" data-a="check" data-g="ausencia" ${s.ausencia ? 'checked' : ''} /><span></span>Recordar a quien ya no está <small>(preguntas sobre familiares que faltan)</small></label>

    <div class="pie">
      <button class="enlace" data-a="inicio">Volver</button>
      <button class="btn" data-a="empezar" ${n < 2 ? 'disabled' : ''}>A la mesa</button>
    </div>
  </section>`;
}

function textoCarta(c) {
  const otro = c.otro != null ? `<b>${esc(s.jugadores[c.otro])}</b>` : '';
  return esc(c.t).replaceAll('{otro}', otro);
}

function cabecera() {
  const total = s.objetivo || 0;
  const puntos = total && total <= 48
    ? `<div class="progreso">${Array.from({ length: total }, (_, i) => `<i class="${i < s.hechas ? 'hecha' : ''}"></i>`).join('')}</div>` : '';
  return `
  <header class="barra">
    <div class="nivel-chip">Nivel ${s.nivel} · ${NIVELES[s.nivel].nombre}</div>
    <button class="menu-btn" data-a="menu" aria-label="Menú">···</button>
  </header>${puntos}`;
}

function pantallaTurno() {
  const quien = esc(s.jugadores[s.turno]);
  const prox = esc(s.jugadores[siguienteJugador()]);
  if (!s.carta) {
    return `${cabecera()}
    <section class="turno">
      <p class="le-toca">Le toca a</p>
      <h1 class="nombre">${quien}</h1>
      <button class="dorso" data-a="sacar" aria-label="Sacar carta">
        <span class="dorso-marco"><em>Sobremesa</em><small>${NIVELES[s.nivel].nombre}</small></span>
      </button>
      <button class="btn btn-grande" data-a="sacar">Sacar carta</button>
    </section>`;
  }
  const c = s.carta;
  const tipo = TIPOS[c.tipo];
  return `${cabecera()}
  <section class="turno">
    <p class="le-toca">Turno de <b>${quien}</b></p>
    <article class="carta tipo-${c.tipo}">
      <div class="carta-icono">${ICONOS[c.tipo]}</div>
      <p class="carta-tipo">${tipo.nombre}</p>
      <p class="carta-texto">${textoCarta(c)}</p>
      ${tipo.ayuda ? `<p class="carta-ayuda">${tipo.ayuda}</p>` : ''}
    </article>
    <div class="acciones">
      <button class="btn btn-suave" data-a="otra">Otra pregunta</button>
      <button class="btn" data-a="siguiente">Siguiente: ${prox}</button>
    </div>
    <p class="nota-suave">Pasar está permitido, sin explicaciones.</p>
  </section>`;
}

function pantallaSubir() {
  const final = s.nivel >= 3;
  const sig = NIVELES[s.nivel + 1];
  return `${cabecera()}
  <section class="interludio">
    <div class="carta-icono grande">${final ? ICONOS.nota : ICONOS[s.nivel === 1 ? 'ronda' : 'ti']}</div>
    ${final
      ? `<h1>Queda la carta final</h1><p>Cada persona escribirá una nota en papel para alguien de la mesa. Tengan a mano papel y bolígrafo.</p>`
      : `<h1>¿Subimos al nivel ${s.nivel + 1}?</h1><p><b>${sig.nombre}</b>: ${sig.lema.toLowerCase()}.</p>`}
    <div class="acciones">
      <button class="btn btn-suave" data-a="ronda">Una ronda más aquí</button>
      <button class="btn" data-a="subir">${final ? 'Ir a la carta final' : `Subir a ${sig.nombre}`}</button>
    </div>
  </section>`;
}

function pantallaNotas() {
  const { para, paso, visto } = s.notas;
  if (paso >= s.jugadores.length) {
    return `
    <section class="interludio">
      <div class="carta-icono grande">${ICONOS.nota}</div>
      <h1>Notas escritas</h1>
      <p>Doblen las notas y dénselas a quien corresponde, sin leerlas todavía.</p>
      <p><b>${CUANDO_LEER[s.ocasion]}</b></p>
      <p class="nota-suave">Gracias por esta sobremesa.</p>
      <div class="acciones">
        <button class="btn btn-suave" data-a="seguir">Seguir sacando cartas</button>
        <button class="btn" data-a="otra-partida">Jugar otra vez</button>
      </div>
    </section>`;
  }
  const quien = esc(s.jugadores[paso]);
  if (!visto) {
    return `
    <section class="interludio">
      <p class="le-toca">Carta final · ${paso + 1} de ${s.jugadores.length}</p>
      <h1>Pasa el teléfono a<br /><span class="nombre">${quien}</span></h1>
      <p>Que nadie más mire la pantalla.</p>
      <button class="btn btn-grande" data-a="ver-nota">Soy ${quien}: enséñame</button>
    </section>`;
  }
  return `
  <section class="interludio">
    <article class="carta tipo-nota">
      <div class="carta-icono">${ICONOS.nota}</div>
      <p class="carta-tipo">Tu nota es para</p>
      <p class="carta-texto"><b>${esc(s.jugadores[para[paso]])}</b></p>
      <p class="carta-ayuda">${PIDE_NOTA[s.ocasion]} En papel, a mano, sin firmar si prefieres.</p>
    </article>
    <button class="btn btn-grande" data-a="ocultar-nota">Hecho: ocultar y pasar</button>
  </section>`;
}

function ventana() {
  if (modal === 'reglas') {
    return `<div class="velo" data-a="cerrar"><div class="ventana" role="dialog" aria-label="Cómo se juega" data-no-cierra>
      <h2>Cómo se juega</h2>
      <ol>
        <li><b>Escriban los nombres</b> de quienes están en la mesa y elijan qué noche es.</li>
        <li><b>Pasen el teléfono.</b> La app dice a quién le toca; esa persona saca una carta y la lee en voz alta.</li>
        <li><b>Cinco tipos de carta:</b> preguntas para ti, preguntas sobre alguien de la mesa, «¿quién de la mesa…?» (todos señalan a la vez), rondas en las que responden todos, y comodines que se hacen en vez de responder.</li>
        <li><b>Tres niveles:</b> Calentar, Recordar y Agradecer. Cuando todos han jugado, la app pregunta si suben. Decide la mesa.</li>
        <li><b>Pasar siempre está permitido.</b> Basta con pedir otra pregunta.</li>
        <li><b>Carta final:</b> la app sortea a quién le escribe cada uno una nota en papel. Se leen más tarde.</li>
      </ol>
      <p class="nota-suave">Las cartas que ya salieron no se repiten en las próximas partidas, hasta que se acaba el montón.</p>
      <button class="btn" data-a="cerrar">Entendido</button>
    </div></div>`;
  }
  if (modal === 'menu') {
    const enJuego = s.fase === 'turno' || s.fase === 'subir';
    return `<div class="velo" data-a="cerrar"><div class="ventana" role="dialog" aria-label="Menú" data-no-cierra>
      <h2>Menú</h2>
      <div class="lista-menu">
        ${enJuego && s.nivel < 3 ? `<button class="btn btn-suave" data-a="subir">Subir ya a ${NIVELES[s.nivel + 1].nombre}</button>` : ''}
        ${enJuego && s.nivel === 3 ? `<button class="btn btn-suave" data-a="subir">Ir a la carta final</button>` : ''}
        <button class="btn btn-suave" data-a="reglas">Cómo se juega</button>
        <button class="btn btn-suave" data-a="confirmar-salir">Terminar la partida</button>
        <button class="enlace" data-a="cerrar">Volver al juego</button>
      </div>
    </div></div>`;
  }
  if (modal === 'salir') {
    return `<div class="velo" data-a="cerrar"><div class="ventana" role="dialog" aria-label="Terminar" data-no-cierra>
      <h2>¿Terminar la partida?</h2>
      <p>Se vuelve a la portada. Las cartas que ya salieron no se repetirán la próxima vez.</p>
      <div class="acciones">
        <button class="btn btn-suave" data-a="cerrar">Seguir jugando</button>
        <button class="btn" data-a="salir">Terminar</button>
      </div>
    </div></div>`;
  }
  return '';
}

function render() {
  document.body.dataset.nivel = (s.fase === 'turno' || s.fase === 'subir') ? s.nivel : (s.fase === 'notas' ? 3 : 0);
  const pantallas = { inicio: pantallaInicio, preparar: pantallaPreparar, turno: pantallaTurno, subir: pantallaSubir, notas: pantallaNotas };
  app.innerHTML = (pantallas[s.fase] || pantallaInicio)() + ventana();
  if (s.fase === 'preparar') app.querySelector('#nombre')?.focus({ preventScroll: true });
  const carta = app.querySelector('.carta');
  if (carta && animarCarta) { carta.classList.add('entra'); animarCarta = false; }
}

let animarCarta = false;

// ─── Eventos ───
app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  // Pulsar dentro de una ventana no la cierra.
  if (el.dataset.a === 'cerrar' && el.classList.contains('velo') && e.target.closest('[data-no-cierra]')) return;
  const a = el.dataset.a;
  switch (a) {
    case 'continuar': s.fase = s.reanudar || 'turno'; s.reanudar = null; break;
    case 'preparar': s = { ...nuevoEstado(), jugadores: s.jugadores, ocasion: s.ocasion, duracion: s.duracion, ninos: s.ninos, ausencia: s.ausencia, fase: 'preparar' }; break;
    case 'inicio': s.fase = 'inicio'; break;
    case 'reglas': modal = 'reglas'; break;
    case 'menu': modal = 'menu'; break;
    case 'cerrar': modal = null; break;
    case 'confirmar-salir': modal = 'salir'; break;
    case 'salir': modal = null; s = { ...nuevoEstado(), jugadores: s.jugadores, ocasion: s.ocasion, duracion: s.duracion, ninos: s.ninos, ausencia: s.ausencia }; break;
    case 'quitar': s.jugadores.splice(Number(el.dataset.i), 1); break;
    case 'op': s[el.dataset.g] = el.dataset.g === 'duracion' ? Number(el.dataset.v) : el.dataset.v; break;
    case 'check': return; // lo gestiona el evento change
    case 'empezar': if (s.jugadores.length >= 2) empezarPartida(); break;
    case 'sacar': sacarCarta(); animarCarta = true; break;
    case 'otra': { const t = s.carta?.otro; if (t != null) s.señalados[t] = Math.max(0, (s.señalados[t] || 1) - 1); sacarCarta(); animarCarta = true; break; }
    case 'siguiente': siguiente(); break;
    case 'subir': modal = null; subirNivel(); break;
    case 'ronda': unaRondaMas(); break;
    case 'ver-nota': s.notas.visto = true; break;
    case 'ocultar-nota': s.notas.visto = false; s.notas.paso += 1; break;
    case 'seguir': Object.assign(s, { fase: 'turno', nivel: 3, hechas: 0, objetivo: 0, carta: null }); break;
    case 'otra-partida': s = { ...nuevoEstado(), jugadores: s.jugadores, ocasion: s.ocasion, duracion: s.duracion, ninos: s.ninos, ausencia: s.ausencia, fase: 'preparar' }; break;
    default: return;
  }
  persistir();
  render();
});

app.addEventListener('change', (e) => {
  const el = e.target.closest('[data-a="check"]');
  if (!el) return;
  s[el.dataset.g] = el.checked;
  persistir();
});

app.addEventListener('submit', (e) => {
  if (!e.target.matches('[data-form="jugador"]')) return;
  e.preventDefault();
  const input = e.target.querySelector('#nombre');
  const nombre = input.value.replace(/\s+/g, ' ').trim().slice(0, 18);
  if (!nombre || s.jugadores.length >= MAX_JUGADORES) return;
  if (s.jugadores.some(j => j.toLowerCase() === nombre.toLowerCase())) { input.value = ''; return; }
  s.jugadores.push(nombre);
  persistir();
  render();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal) { modal = null; render(); }
});

// Al abrir la página siempre se ve la portada; desde ahí se continúa la partida guardada.
if (['turno', 'subir', 'notas'].includes(s.fase)) { s.reanudar = s.fase; s.fase = 'inicio'; }
else if (s.fase !== 'preparar') s.fase = 'inicio';
render();
