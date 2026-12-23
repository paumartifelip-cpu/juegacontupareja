// Dentro de la Ballena — reglas. Un montón de fichas para los dos: por turnos, cada uno saca una pareja igual.
// Una ficha está libre si no tiene nada encima y tiene despejado el lado izquierdo o el derecho.
// Las que no están libres van boca abajo. Debajo de todo hay un secreto: lo más grande que se ha tragado la ballena.
import { elegirSecreto } from './secretos.js';

// 16 objetos, 4 fichas de cada uno (2 parejas)
export const OBJETOS = {
  bota: { nombre: 'Bota', pts: 1 },
  paraguas: { nombre: 'Paraguas', pts: 1 },
  botella: { nombre: 'Botella', pts: 1 },
  llave: { nombre: 'Llave', pts: 1 },
  barril: { nombre: 'Barril', pts: 1 },
  silla: { nombre: 'Silla', pts: 1 },
  ancla: { nombre: 'Ancla', pts: 2 },
  timon: { nombre: 'Timón', pts: 2 },
  reloj: { nombre: 'Reloj', pts: 2 },
  campana: { nombre: 'Campana', pts: 2 },
  faro: { nombre: 'Faro', pts: 3 },
  piano: { nombre: 'Piano', pts: 3 },
  escafandra: { nombre: 'Escafandra', pts: 3 },
  cofre: { nombre: 'Cofre', pts: 5 },
  chorro: { nombre: 'Chorro', pts: 1, otra: true },
  espina: { nombre: 'Espina', pts: -2 },
};
export const ORDEN = Object.keys(OBJETOS);
export const VENTAJA_SEGUNDO = 2;  // empezar es ventaja: el segundo sale con estos puntos
export const COLUMNAS = 7;
export const FILAS = 6;

// Forma del montón: 38 abajo, 20 en medio (a caballo entre las de abajo) y 6 arriba
export const HUECOS = (() => {
  const h = [];
  for (let y = 0; y < FILAS; y++) {
    const borde = y === 0 || y === FILAS - 1 ? 1 : 0;
    for (let x = borde; x < COLUMNAS - borde; x++) h.push({ x, y, z: 0 });
  }
  for (let y = 0.5; y < 5; y++) for (let x = 1.5; x < 5; x++) h.push({ x, y, z: 1 });
  for (let y = 2; y < 4; y++) for (let x = 2; x < 5; x++) h.push({ x, y, z: 2 });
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

export function parejas(fichas) {
  const l = libres(fichas), out = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[i].k === l[j].k) out.push([l[i], l[j]]);
  return out;
}

// Reparte los objetos en los huecos de forma que siempre haya al menos una manera de vaciar el montón.
function repartir(huecos, ks) {
  for (let intento = 0; intento < 200; intento++) {
    const pares = barajar([...ks]);
    let quedan = huecos.map(h => ({ ...h }));
    const fichas = [];
    while (quedan.length) {
      const l = barajar(libres(quedan)).slice(0, 2);
      if (l.length < 2) break;
      const k = pares.pop();
      for (const h of l) fichas.push({ x: h.x, y: h.y, z: h.z, k });
      quedan = quedan.filter(h => !l.includes(h));
    }
    if (!quedan.length) return fichas;
  }
  return null;
}
const ordenar = (fichas) => fichas.sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);

// Sin parejas libres: la ballena estornuda y lo revuelve todo.
function revolver(fichas) {
  const ks = [];
  for (const k of ORDEN) for (let n = fichas.filter(f => f.k === k).length; n > 0; n -= 2) ks.push(k);
  const mismas = repartir(fichas, ks);
  // Si ni así se puede (fichas unas encima de otras), caen todas al suelo
  const suelo = HUECOS.filter(h => h.z === 0).sort((a, b) => Math.abs(a.y - 2.5) - Math.abs(b.y - 2.5) || a.x - b.x);
  const nuevas = mismas || repartir(suelo.slice(0, fichas.length), ks);
  // Los id se reparten de nuevo: nadie sabe qué hay en las que vuelven a quedar boca abajo
  const ids = barajar(fichas.map(f => f.id));
  return ordenar(nuevas.map((f, i) => ({ id: ids[i], ...f })));
}

export function createInitialState() {
  const fichas = ordenar(repartir(HUECOS, [...ORDEN, ...ORDEN])).map((f, i) => ({ id: `f${i}`, ...f }));
  const turn = Math.random() < 0.5 ? 0 : 1;
  return {
    status: 'playing',
    fichas,
    puntos: turn === 0 ? [0, VENTAJA_SEGUNDO] : [VENTAJA_SEGUNDO, 0],
    parejas: [0, 0],
    secreto: elegirSecreto(),
    turn,
    primero: turn,
    seq: 0,
    ultima: null,
    winner: null,
    lastLog: 'La ballena se os ha tragado. ¿Qué más habrá aquí dentro?',
  };
}

export const getActor = (s) => s.turn;

// Lo que puede ver un jugador: de las fichas boca abajo no se sabe el dibujo
export const ocultar = (fichas) => fichas.map(f => (situacion(fichas, f) === 'libre' ? f : { ...f, k: null }));

export function applyAction(prev, action, actorIndex) {
  if (!prev || prev.status !== 'playing' || !action || action.type !== 'pair') return { state: prev };
  if (actorIndex !== prev.turn) return { state: prev };
  const a = prev.fichas.find(f => f.id === action.a);
  const b = prev.fichas.find(f => f.id === action.b);
  if (!a || !b || a === b) return { state: prev };
  if (a.k !== b.k) return { state: prev, toast: 'No son iguales', sound: 'oops' };
  if (situacion(prev.fichas, a) !== 'libre' || situacion(prev.fichas, b) !== 'libre') return { state: prev, toast: 'Esa ficha no está libre', sound: 'oops' };

  const s = structuredClone(prev);
  const j = s.turn, k = a.k, o = OBJETOS[k];
  s.fichas = s.fichas.filter(f => f.id !== a.id && f.id !== b.id);
  s.puntos[j] += o.pts;
  s.parejas[j] += 1;
  s.seq += 1;
  const quedan = s.fichas.length;
  s.ultima = { j, k, ids: [a.id, b.id], pts: o.pts, otra: !!o.otra && quedan > 0, revuelto: false };
  let sound = o.pts >= 5 ? 'gem' : o.pts < 0 ? 'oops' : 'place';
  s.lastLog = `${o.nombre}: ${o.pts > 0 ? '+' : o.pts < 0 ? '−' : ''}${Math.abs(o.pts)} ${Math.abs(o.pts) === 1 ? 'punto' : 'puntos'}`;

  if (!quedan) {
    s.status = 'finished';
    s.winner = s.puntos[0] === s.puntos[1] ? 'draw' : s.puntos[0] > s.puntos[1] ? 0 : 1;
    return { state: s, sound: 'win' };
  }
  if (!s.ultima.otra) s.turn = 1 - j;
  if (!parejas(s.fichas).length) {
    // Quien deja el montón sin parejas repite turno
    s.fichas = revolver(s.fichas);
    s.turn = j;
    s.ultima.revuelto = true;
    sound = 'dice';
  }
  return { state: s, sound };
}
