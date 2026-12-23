// Dentro de la Ballena — reglas. Mahjong corto para dos: cada uno tiene 7 fichas secretas.
// En tu turno coges una ficha libre del montón (o robas la que acaba de tirar el otro) y tiras una. No se roba dos veces seguidas.
// Quien junta 2 grupos y 1 pareja (8 fichas) completa la mano, puntúa y saca 7 nuevas; el otro conserva las suyas.
// Un grupo son 3 iguales (trío) o 3 distintas de la misma familia. Se acaba al vaciar el montón: debajo hay un secreto.
import { elegirSecreto } from './secretos.js';

// 4 familias de 4 objetos, 4 fichas de cada objeto
export const FAMILIAS = {
  barco: { nombre: 'Barco', objetos: ['ancla', 'timon', 'barril', 'campana'] },
  mar: { nombre: 'Mar', objetos: ['faro', 'escafandra', 'chorro', 'espina'] },
  casa: { nombre: 'Casa', objetos: ['silla', 'piano', 'reloj', 'llave'] },
  maleta: { nombre: 'Maleta', objetos: ['bota', 'paraguas', 'botella', 'cofre'] },
};
const NOMBRES = {
  ancla: 'Ancla', timon: 'Timón', barril: 'Barril', campana: 'Campana', faro: 'Faro', escafandra: 'Escafandra', chorro: 'Chorro', espina: 'Espina',
  silla: 'Silla', piano: 'Piano', reloj: 'Reloj', llave: 'Llave', bota: 'Bota', paraguas: 'Paraguas', botella: 'Botella', cofre: 'Cofre',
};
export const OBJETOS = Object.fromEntries(Object.entries(FAMILIAS).flatMap(([fam, f]) => f.objetos.map(k => [k, { nombre: NOMBRES[k], fam }])));
export const ORDEN = Object.keys(OBJETOS);
export const MANO = 7;
export const VENTAJA_SEGUNDO = 1;  // empezar es ventaja: el segundo sale con este punto
export const PTS = { mano: 3, trio: 2, robo: 2 };
export const COLUMNAS = 7;
export const FILAS = 5;

// Forma del montón (50 fichas): 31 abajo, 16 en medio (a caballo entre las de abajo) y 3 arriba
export const HUECOS = (() => {
  const h = [];
  for (let y = 0; y < FILAS; y++) {
    const borde = y === 0 || y === FILAS - 1 ? 1 : 0;
    for (let x = borde; x < COLUMNAS - borde; x++) h.push({ x, y, z: 0 });
  }
  for (let y = 0.5; y < 4; y++) for (let x = 1.5; x < 5; x++) h.push({ x, y, z: 1 });
  for (let x = 2; x < 5; x++) h.push({ x, y: 2, z: 2 });
  return h;
})();

const barajar = (a) => {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// 'libre' | 'tapada' (algo encima) | 'apretada' (fichas a los dos lados)
export function situacion(fichas, f) {
  let izq = false, der = false;
  for (const o of fichas) {
    if (o === f || Math.abs(o.y - f.y) >= 1) continue;
    if (o.z > f.z && Math.abs(o.x - f.x) < 1) return 'tapada';
    if (o.z === f.z) { if (o.x === f.x - 1) izq = true; else if (o.x === f.x + 1) der = true; }
  }
  return izq && der ? 'apretada' : 'libre';
}
export const libres = (fichas) => fichas.filter(f => situacion(fichas, f) === 'libre');
// Lo que puede ver un jugador: de las fichas boca abajo no se sabe el dibujo
export const ocultar = (fichas) => fichas.map(f => (situacion(fichas, f) === 'libre' ? f : { ...f, k: null }));

// ---- Manos: todas las combinaciones de 2 grupos y 1 pareja ----
const GRUPOS = [
  ...ORDEN.map(k => ({ tipo: 'trio', ks: [k, k, k] })),
  ...Object.values(FAMILIAS).flatMap(f => f.objetos.map(sin => ({ tipo: 'familia', ks: f.objetos.filter(k => k !== sin) }))),
];
const METAS = (() => {
  const out = [];
  for (let a = 0; a < GRUPOS.length; a++) for (let b = a; b < GRUPOS.length; b++) for (let p = 0; p < ORDEN.length; p++) {
    const n = new Map();
    for (const k of [...GRUPOS[a].ks, ...GRUPOS[b].ks, ORDEN[p], ORDEN[p]]) { const i = ORDEN.indexOf(k); n.set(i, (n.get(i) || 0) + 1); }
    if ([...n.values()].some(v => v > 4)) continue;
    out.push({ a: GRUPOS[a], b: GRUPOS[b], p: ORDEN[p], need: [...n].flat() });
  }
  return out;
})();
const contar = (mano) => { const c = new Array(ORDEN.length).fill(0); for (const f of mano) c[ORDEN.indexOf(f.k)]++; return c; };
const faltan = (meta, c) => { let m = 0; for (let i = 0; i < meta.need.length; i += 2) m += Math.max(0, meta.need[i + 1] - c[meta.need[i]]); return m; };
const triosDe = (m) => (m.a.tipo === 'trio') + (m.b.tipo === 'trio');

// Cuántas fichas faltan para completar, con qué meta y qué fichas la completan ya
export function analizar(mano) {
  const c = contar(mano);
  let falta = 99, meta = null;
  const sirven = new Set();
  for (const m of METAS) {
    const n = faltan(m, c);
    if (n < falta || (n === falta && triosDe(m) > triosDe(meta))) { falta = n; meta = m; }
    if (n === 1) for (let i = 0; i < m.need.length; i += 2) if (m.need[i + 1] > c[m.need[i]]) sirven.add(ORDEN[m.need[i]]);
  }
  return { falta, meta, sirven: falta === 1 ? [...sirven] : [] };
}

// Valor de cada objeto: al coger (cuánto acerca) o al tirar (cuánto se conserva sin él). Lo usan la máquina y la pista.
const peso = (n) => 25 ** -n;
export function valorar(mano, modo) {
  const c = contar(mano), v = Object.fromEntries(ORDEN.map(k => [k, 0]));
  for (const m of METAS) {
    const w = peso(faltan(m, c)) * (1 + 0.5 * triosDe(m));
    const need = new Array(ORDEN.length).fill(0);
    for (let i = 0; i < m.need.length; i += 2) need[m.need[i]] = m.need[i + 1];
    ORDEN.forEach((k, i) => {
      if (modo === 'coger') v[k] += c[i] < need[i] ? w * 25 : w;
      else if (c[i]) v[k] += c[i] <= need[i] ? w / 25 : w;
    });
  }
  return v;
}
// La mejor jugada que se puede ver desde una mano: { type:'coger', id } | { type:'robar' } | { type:'tirar', id }
export function aconsejar(s, azar = 0) {
  const mano = s.manos[s.turn];
  const v = valorar(mano, s.fase);
  const n = (k) => v[k] * (1 + Math.random() * azar);
  const mejor = (l) => l.map(f => [n(f.k), f]).sort((a, b) => b[0] - a[0])[0]?.[1];
  if (s.fase === 'tirar') return { type: 'tirar', id: mejor(mano).id };
  const f = mejor(libres(s.fichas));
  if (s.tirada && !s.tirada.fija && (!f || v[s.tirada.k] > v[f.k] * 1.01 || (v[s.tirada.k] >= v[f.k] && analizar(mano).sirven.includes(s.tirada.k)))) return { type: 'robar' };
  return { type: 'coger', id: f.id };
}

export function createInitialState() {
  const ks = barajar(ORDEN.flatMap(k => [k, k, k, k]));
  const ids = barajar(ks.map((_, i) => `f${i}`));
  const todas = ks.map((k, i) => ({ id: ids[i], k }));
  const manos = [todas.splice(0, MANO), todas.splice(0, MANO)];
  const turn = Math.random() < 0.5 ? 0 : 1;
  return {
    status: 'playing',
    fase: 'coger',             // 'coger' | 'tirar'
    fichas: HUECOS.map((h, i) => ({ ...todas[i], ...h })),
    manos,
    falta: manos.map(m => analizar(m).falta),
    tirada: null,              // la última ficha tirada: el otro la puede robar
    puntos: turn === 0 ? [0, VENTAJA_SEGUNDO] : [VENTAJA_SEGUNDO, 0],
    completas: [0, 0],
    secreto: elegirSecreto(),
    turn,
    primero: turn,
    seq: 0,
    ultima: null,              // { j, tipo, id, k }
    ronda: null,               // la última mano completada: { n, j, mano, grupos, robo, pts }
    winner: null,
    lastLog: 'La ballena se os ha tragado. ¿Qué más habrá aquí dentro?',
  };
}

export const getActor = (s) => s.turn;

function acabar(s) {
  s.status = 'finished';
  s.fichas = [];
  s.tirada = null;
  // A igualdad de puntos gana quien estaba más cerca de completar
  const d = s.puntos[0] - s.puntos[1] || s.falta[1] - s.falta[0];
  s.winner = d === 0 ? 'draw' : d > 0 ? 0 : 1;
  return { state: s, sound: 'win' };
}

export function applyAction(prev, action, actorIndex) {
  if (!prev || prev.status !== 'playing' || !action || actorIndex !== prev.turn) return { state: prev };
  const j = prev.turn;

  if (action.type === 'tirar') {
    if (prev.fase !== 'tirar' || !prev.manos[j].some(f => f.id === action.id)) return { state: prev };
    const s = structuredClone(prev);
    const f = s.manos[j].find(x => x.id === action.id);
    s.manos[j] = s.manos[j].filter(x => x !== f);
    s.falta[j] = analizar(s.manos[j]).falta;
    // No se roba dos veces seguidas: así el montón siempre baja
    s.tirada = { id: f.id, k: f.k, fija: prev.ultima?.tipo === 'robar' };
    s.seq += 1;
    s.ultima = { j, tipo: 'tirar', id: f.id, k: f.k };
    s.lastLog = `Tira ${OBJETOS[f.k].nombre.toLowerCase()}`;
    if (!s.fichas.length) return acabar(s);
    s.fase = 'coger';
    s.turn = 1 - j;
    return { state: s, sound: 'place' };
  }

  if ((action.type !== 'coger' && action.type !== 'robar') || prev.fase !== 'coger') return { state: prev };
  const robo = action.type === 'robar';
  const cual = robo ? prev.tirada : prev.fichas.find(f => f.id === action.id);
  if (!cual) return { state: prev };
  if (robo && cual.fija) return { state: prev, toast: 'No se puede robar dos veces seguidas', sound: 'oops' };
  if (!robo && situacion(prev.fichas, cual) !== 'libre') return { state: prev, toast: 'Esa ficha no está libre', sound: 'oops' };

  const s = structuredClone(prev);
  s.fichas = s.fichas.filter(f => f.id !== cual.id);
  s.tirada = null;
  s.manos[j].push({ id: cual.id, k: cual.k });
  s.seq += 1;
  s.ultima = { j, tipo: action.type, id: cual.id, k: cual.k };
  s.lastLog = `${robo ? 'Roba' : 'Coge'} ${OBJETOS[cual.k].nombre.toLowerCase()}`;
  const a = analizar(s.manos[j]);
  if (a.falta > 0) {
    s.fase = 'tirar';
    return { state: s, sound: robo ? 'gem' : 'flip' };
  }

  // Mano completa: se enseña, puntúa y saca fichas nuevas del montón. El otro conserva las suyas y empieza.
  const trios = triosDe(a.meta);
  const pts = PTS.mano + trios * PTS.trio + (robo ? PTS.robo : 0);
  s.puntos[j] += pts;
  s.completas[j] += 1;
  s.ronda = {
    n: s.completas[0] + s.completas[1], j, robo, trios, pts,
    grupos: [a.meta.a, a.meta.b, { tipo: 'pareja', ks: [a.meta.p, a.meta.p] }].map(g => ({ tipo: g.tipo, ks: [...g.ks] })),
  };
  s.lastLog = `Mano completa: +${pts}`;
  s.manos[j] = [];
  while (s.manos[j].length < MANO && s.fichas.length) {
    const l = libres(s.fichas);
    const f = l[Math.floor(Math.random() * l.length)];
    s.fichas = s.fichas.filter(x => x !== f);
    s.manos[j].push({ id: f.id, k: f.k });
  }
  s.falta[j] = s.manos[j].length === MANO ? analizar(s.manos[j]).falta : 8;
  if (!s.fichas.length) return acabar(s);
  s.fase = 'coger';
  s.turn = 1 - j;
  return { state: s, sound: 'win' };
}
