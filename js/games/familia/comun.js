// Piezas comunes de los juegos de familia (Sobremesa y ¿Quién es más probable?):
// lista de jugadores, pantalla de preparación, cartas ya salidas y utilidades.
import { escapeHtml } from '../../utils.js';

export const esc = escapeHtml;
export const MAX_JUGADORES = 16;
const CLAVE_JUGADORES = 'familia-jugadores';

export const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];

function leer(clave, defecto) {
  try { return JSON.parse(globalThis.localStorage?.getItem(clave)) ?? defecto; } catch { return defecto; }
}
function guardar(clave, valor) {
  try { globalThis.localStorage?.setItem(clave, JSON.stringify(valor)); } catch { /* sin espacio: se juega igual */ }
}

export const jugadoresGuardados = () => {
  const lista = leer(CLAVE_JUGADORES, []);
  return Array.isArray(lista) ? lista.filter(n => typeof n === 'string').slice(0, MAX_JUGADORES) : [];
};
export const guardarJugadores = (lista) => guardar(CLAVE_JUGADORES, lista);

// Cartas ya salidas en partidas anteriores, para no repetirlas.
export const leerUsadas = (juego) => { const l = leer(`${juego}-usadas`, []); return Array.isArray(l) ? l : []; };
export const guardarUsadas = (juego, lista) => guardar(`${juego}-usadas`, lista.slice(-2000));

export function ocasionPorFecha() {
  const hoy = new Date();
  const m = hoy.getMonth(), d = hoy.getDate();
  if ((m === 11 && d >= 28) || (m === 0 && d <= 2)) return 'nye';
  if (m === 11 || (m === 0 && d <= 6)) return 'nav';
  return '*';
}

export function limpiarNombre(texto) {
  return String(texto ?? '').replace(/[<>"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18);
}

// Acciones de la preparación, iguales en los dos juegos. Devuelve true si la ha gestionado.
export function accionPreparar(s, a, minimo) {
  if (a.type === 'addPlayer') {
    const n = limpiarNombre(a.name);
    if (n && s.jugadores.length < MAX_JUGADORES && !s.jugadores.some(j => j.toLowerCase() === n.toLowerCase())) s.jugadores.push(n);
    return true;
  }
  if (a.type === 'removePlayer' && Number.isInteger(a.index)) { s.jugadores.splice(a.index, 1); return true; }
  if (a.type === 'movePlayer' && Number.isInteger(a.index) && (a.dir === 1 || a.dir === -1)) {
    const j = a.index + a.dir;
    if (j >= 0 && j < s.jugadores.length) [s.jugadores[a.index], s.jugadores[j]] = [s.jugadores[j], s.jugadores[a.index]];
    return true;
  }
  if (a.type === 'option' && typeof a.key === 'string' && Object.hasOwn(s.opciones, a.key)) {
    s.opciones[a.key] = a.value;
    return true;
  }
  return s.jugadores.length < minimo && a.type === 'start';
}

// Borrador del nombre que se está escribiendo, para no perderlo si la pantalla se repinta.
let borrador = '';

const TEXTOS_ES = {
  quien: '¿Quién está en la mesa?',
  ejemplo: 'Mamá, Abuelo, Lucía…',
  faltan: (m) => `Hacen falta al menos ${m} personas.`,
  orden: 'Ponedlos en el orden en que estáis sentados: el turno irá pasando así.',
  empezar: 'A la mesa',
  anadir: 'Añadir',
};

export function pantallaPreparar({ s, titulo, intro, minimo, opciones, extra = '', textos = {} }) {
  const tx = { ...TEXTOS_ES, ...textos };
  const n = s.jugadores.length;
  const op = (key, valor, texto) =>
    `<button type="button" class="fm-op ${s.opciones[key] === valor ? 'is-on' : ''}" data-opt="${key}" data-val='${JSON.stringify(valor)}'>${texto}</button>`;
  return `
  <section class="fm-panel fm-preparar">
    <h1>${titulo}</h1>
    <p class="fm-intro">${intro}</p>
    <h2>${tx.quien}</h2>
    <form class="fm-nuevo" data-form="jugador">
      <input type="text" maxlength="18" placeholder="${tx.ejemplo}" autocomplete="off" value="${esc(borrador)}" ${n >= MAX_JUGADORES ? 'disabled' : ''} />
      <button class="fm-btn fm-btn-peq" type="submit">${tx.anadir}</button>
    </form>
    <ol class="fm-chips">
      ${s.jugadores.map((j, i) => `<li><span>${esc(j)}</span>
        <button type="button" data-move="${i}" data-dir="-1" aria-label="Subir a ${esc(j)}" ${i === 0 ? 'disabled' : ''}>‹</button>
        <button type="button" data-move="${i}" data-dir="1" aria-label="Bajar a ${esc(j)}" ${i === n - 1 ? 'disabled' : ''}>›</button>
        <button type="button" data-remove="${i}" aria-label="Quitar a ${esc(j)}">×</button></li>`).join('')}
    </ol>
    <p class="fm-suave">${n < minimo ? tx.faltan(minimo) : tx.orden}</p>
    ${opciones.map(g => `
      <h2>${g.titulo}</h2>
      <div class="fm-ops">${g.valores.map(([v, t]) => op(g.key, v, t)).join('')}</div>
      ${g.nota ? `<p class="fm-suave">${g.nota}</p>` : ''}`).join('')}
    ${extra}
    <button type="button" class="fm-btn fm-btn-grande" data-act="start" ${n < minimo ? 'disabled' : ''}>${tx.empezar}</button>
  </section>`;
}

export function enlazarPreparar(container, dispatch) {
  const form = container.querySelector('[data-form="jugador"]');
  const input = form?.querySelector('input');
  input?.addEventListener('input', () => { borrador = input.value; });
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = input.value;
    borrador = '';
    dispatch({ type: 'addPlayer', name });
    requestAnimationFrame(() => container.querySelector('[data-form="jugador"] input')?.focus());
  });
  container.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => dispatch({ type: 'removePlayer', index: Number(b.dataset.remove) })));
  container.querySelectorAll('[data-move]').forEach(b => b.addEventListener('click', () => dispatch({ type: 'movePlayer', index: Number(b.dataset.move), dir: Number(b.dataset.dir) })));
  container.querySelectorAll('[data-opt]').forEach(b => b.addEventListener('click', () => dispatch({ type: 'option', key: b.dataset.opt, value: JSON.parse(b.dataset.val) })));
}

// Todos los botones con data-act lanzan esa acción.
export function enlazarAcciones(container, dispatch) {
  container.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
    const extra = b.dataset.arg !== undefined ? JSON.parse(b.dataset.arg) : {};
    dispatch({ type: b.dataset.act, ...extra });
  }));
}
