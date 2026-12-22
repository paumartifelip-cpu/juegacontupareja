// Fiebre del Oro — reglas (2 jugadores). Mismas reglas que el clásico juego de cartas de propiedades:
// robar 2 (5 si no tienes cartas), hasta 3 jugadas, máximo 7 en la mano, gana quien junte 3 colecciones
// completas de colores distintos.
import {
  COLECCIONES, ORDEN_COLECCIONES, CARTAS, CARTA, MANO_INICIAL, MAX_JUGADAS, MAX_MANO,
  COLECCIONES_PARA_GANAR, MEJORA,
} from './datos.js';

let azar = Math.random;
export function _fijarAzar(fn) { azar = typeof fn === 'function' ? fn : Math.random; }

function barajar(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const nuevoJugador = () => ({ hand: [], bank: [], mesa: {}, mejoras: {} });

export function createInitialState() {
  const s = {
    status: 'playing', deck: barajar(CARTAS.map(c => c.k)), discard: [],
    players: [nuevoJugador(), nuevoJugador()], turn: 0, plays: 0, pending: null,
    winner: null, log: [], seq: 0,
    // hechos: lo que ha pasado en este turno; previo: lo del turno anterior ({j, items}), para contárselo al otro
    hechos: [], previo: null, lastLog: 'Fiebre del Oro: gana quien complete 3 colecciones.',
  };
  for (let r = 0; r < MANO_INICIAL; r++) for (const p of s.players) p.hand.push(s.deck.pop());
  robarInicioTurno(s);
  return s;
}

// ---------- consultas ----------
export const carta = k => CARTA[k];
export const coleccion = id => COLECCIONES[id];

export function completa(p, col) {
  if (!Object.hasOwn(COLECCIONES, col ?? '')) return false;
  const n = (p.mesa[col] || []).length;
  return n >= COLECCIONES[col].size && (p.mesa[col] || []).some(k => !CARTA[k].todas);
}
export function coleccionesCompletas(p) { return ORDEN_COLECCIONES.filter(c => completa(p, c)); }

export function renta(p, col) {
  const n = Math.min((p.mesa[col] || []).length, COLECCIONES[col].size);
  if (!n || !(p.mesa[col] || []).some(k => !CARTA[k].todas)) return 0;
  let r = COLECCIONES[col].rentas[n - 1];
  const m = p.mejoras[col] || {};
  if (completa(p, col) && m.pozo) r += MEJORA.pozo;
  if (completa(p, col) && m.maquina) r += MEJORA.maquina;
  return r;
}

// ¿Se puede quitar este lugar (Saltar la parcela / Trato)? Solo si su colección no está completa,
// o si le sobran cartas.
export function suelto(p, k) {
  const col = colDe(p, k);
  if (!col) return false;
  return !completa(p, col) || p.mesa[col].length > COLECCIONES[col].size;
}
export function colDe(p, k) { return ORDEN_COLECCIONES.find(c => (p.mesa[c] || []).includes(k)) || null; }

// Lo que un jugador puede usar para pagar: banco, lugares de la mesa (no el Mapa maestro) y mejoras.
export function pagables(p) {
  const out = [...p.bank];
  for (const c of ORDEN_COLECCIONES) for (const k of p.mesa[c] || []) if (CARTA[k].valor > 0) out.push(k);
  for (const c of ORDEN_COLECCIONES) { const m = p.mejoras[c]; if (m?.pozo) out.push(m.pozo); if (m?.maquina) out.push(m.maquina); }
  return out;
}
export const totalPagable = p => pagables(p).reduce((a, k) => a + CARTA[k].valor, 0);
export const totalBanco = p => p.bank.reduce((a, k) => a + CARTA[k].valor, 0);

// Pago sugerido: primero billetes pequeños del banco, luego mejoras, luego lugares sueltos baratos;
// lo último, lugares de colecciones completas.
export function autoPago(s, i, cantidad) {
  const p = s.players[i];
  const todos = pagables(p);
  if (todos.reduce((a, k) => a + CARTA[k].valor, 0) <= cantidad) return todos;
  const peso = k => {
    const c = CARTA[k];
    if (p.bank.includes(k)) return 0;
    if (c.tipo === 'accion') return 1;
    const col = colDe(p, k);
    return col && completa(p, col) ? 3 : 2;
  };
  // Intenta cubrir con el menor desperdicio dentro de cada grupo, por orden.
  const elegidas = []; let suma = 0;
  const grupos = [0, 1, 2, 3].map(g => todos.filter(k => peso(k) === g));
  for (const g of grupos) {
    if (suma >= cantidad) break;
    const falta = cantidad - suma;
    // ¿una sola carta del grupo lo cubre? la más pequeña que llegue
    const una = g.filter(k => CARTA[k].valor >= falta).sort((a, b) => CARTA[a].valor - CARTA[b].valor)[0];
    const resto = g.slice().sort((a, b) => CARTA[b].valor - CARTA[a].valor);
    const sumaGrupo = g.reduce((a, k) => a + CARTA[k].valor, 0);
    if (sumaGrupo >= falta) {
      // mejor combinación ávida vs una sola carta
      const avida = []; let s2 = 0;
      for (const k of resto) { if (s2 >= falta) break; avida.push(k); s2 += CARTA[k].valor; }
      // quita sobrantes pequeños
      for (const k of avida.slice().sort((a, b) => CARTA[a].valor - CARTA[b].valor)) {
        if (s2 - CARTA[k].valor >= falta) { avida.splice(avida.indexOf(k), 1); s2 -= CARTA[k].valor; }
      }
      const pick = una && CARTA[una].valor < s2 ? [una] : avida;
      for (const k of pick) { elegidas.push(k); suma += CARTA[k].valor; }
    } else {
      for (const k of g) { elegidas.push(k); suma += CARTA[k].valor; }
    }
  }
  return elegidas;
}

export function getActor(s) {
  if (!s || s.status === 'finished') return s ? s.turn : 0;
  const pd = s.pending;
  if (pd?.type === 'respond') return pd.nos % 2 === 0 ? pd.to : pd.from;
  if (pd?.type === 'pay') return pd.from;
  return s.turn;
}

// Colores en los que se puede poner un lugar/comodín
export const coloresDe = k => CARTA[k].cols || [];

// Colores válidos para cobrar con una carta de cobro (tienes lugares de ese color)
export function coloresCobro(s, i, k) {
  const p = s.players[i];
  return (CARTA[k].cols || []).filter(c => renta(p, c) > 0);
}

// ¿Se puede jugar esta acción ahora mismo? Devuelve true o el motivo.
export function puedeJugar(s, i, k) {
  const c = CARTA[k]; const p = s.players[i]; const r = s.players[1 - i];
  if (!c) return 'Carta desconocida';
  if (c.tipo === 'cobro') return coloresCobro(s, i, k).length ? true : 'No tienes lugares de esos colores';
  if (c.tipo !== 'accion') return true;
  switch (c.accion) {
    case 'filon': case 'deuda': case 'fiesta': return true;
    case 'nihablar': return 'Se usa cuando el rival te juega una carta';
    case 'fiebre': return 'Se juega junto a una carta de Cobrar el paso';
    case 'saltar': return ORDEN_COLECCIONES.some(col => (r.mesa[col] || []).some(x => suelto(r, x))) ? true : 'El rival no tiene lugares sueltos';
    case 'trato':
      if (!ORDEN_COLECCIONES.some(col => (r.mesa[col] || []).some(x => suelto(r, x)))) return 'El rival no tiene lugares sueltos';
      return ORDEN_COLECCIONES.some(col => (p.mesa[col] || []).some(x => suelto(p, x))) ? true : 'No tienes lugares sueltos para cambiar';
    case 'asalto': return coleccionesCompletas(r).length ? true : 'El rival no tiene colecciones completas';
    case 'pozo': return ORDEN_COLECCIONES.some(col => completa(p, col) && COLECCIONES[col].mejorable && !p.mejoras[col]?.pozo) ? true : 'Necesitas una colección completa (no estaciones ni servicios)';
    case 'maquina': return ORDEN_COLECCIONES.some(col => completa(p, col) && p.mejoras[col]?.pozo && !p.mejoras[col]?.maquina) ? true : 'Necesitas una colección con Pozo más hondo';
  }
  return true;
}

// ---------- mutaciones internas ----------
function robar(s, i, n) {
  const p = s.players[i];
  for (let x = 0; x < n; x++) {
    if (!s.deck.length) {
      if (!s.discard.length) return;
      s.deck = barajar(s.discard); s.discard = [];
    }
    p.hand.push(s.deck.pop());
  }
}
function robarInicioTurno(s) { const p = s.players[s.turn]; robar(s, s.turn, p.hand.length ? 2 : 5); s.plays = 0; }

function quitarDeMano(p, k) { const i = p.hand.indexOf(k); if (i < 0) return false; p.hand.splice(i, 1); return true; }

function quitarDeMesa(p, k) {
  for (const c of ORDEN_COLECCIONES) {
    const a = p.mesa[c]; if (!a) continue;
    const i = a.indexOf(k);
    if (i >= 0) { a.splice(i, 1); if (!a.length) delete p.mesa[c]; return c; }
  }
  for (const c of Object.keys(p.mejoras)) {
    const m = p.mejoras[c];
    if (m.pozo === k) { delete m.pozo; if (m.maquina) { p.bank.push(m.maquina); delete m.maquina; } }
    else if (m.maquina === k) delete m.maquina;
    else continue;
    if (!m.pozo && !m.maquina) delete p.mejoras[c];
    return 'mejora';
  }
  const b = p.bank.indexOf(k); if (b >= 0) { p.bank.splice(b, 1); return 'bank'; }
  return null;
}

// Si una colección deja de estar completa, sus mejoras pasan al banco como dinero.
function arreglarMejoras(p) {
  for (const c of Object.keys(p.mejoras)) {
    if (completa(p, c)) continue;
    const m = p.mejoras[c];
    if (m.pozo) p.bank.push(m.pozo);
    if (m.maquina) p.bank.push(m.maquina);
    delete p.mejoras[c];
  }
}

function ponerEnMesa(p, k, col) {
  const c = CARTA[k];
  if (!col || !c.cols.includes(col)) col = c.cols[0];
  (p.mesa[col] ||= []).push(k);
}

function anotar(s, txt) {
  s.log.push(txt); if (s.log.length > 8) s.log.shift();
  s.hechos.push(txt); s.lastLog = txt; s.seq++;
}

function comprobarFin(s) {
  for (const i of [s.turn, 1 - s.turn]) {
    if (coleccionesCompletas(s.players[i]).length >= COLECCIONES_PARA_GANAR) { s.status = 'finished'; s.winner = i; s.pending = null; return true; }
  }
  return false;
}

function nombreCol(c) { return COLECCIONES[c].nombre; }

// Resuelve la acción pendiente cuando nadie la ha anulado.
function resolver(s, a) {
  const yo = s.players[a.from]; const el = s.players[a.to];
  switch (a.accion) {
    case 'deuda': case 'fiesta': case 'cobro':
      if (totalPagable(el) <= 0) { anotar(s, 'El rival no tiene nada con que pagar'); s.pending = null; return; }
      s.pending = { type: 'pay', from: a.to, to: a.from, amount: a.amount, motivo: a.motivo };
      return;
    case 'saltar': {
      if (!suelto(el, a.k)) { s.pending = null; return; }
      quitarDeMesa(el, a.k); ponerEnMesa(yo, a.k, CARTA[a.k].cols.includes(a.col) ? a.col : null); arreglarMejoras(el);
      anotar(s, `Se lleva ${CARTA[a.k].nombre}`);
      break;
    }
    case 'trato': {
      if (!suelto(el, a.k) || !suelto(yo, a.mio)) { s.pending = null; return; }
      const colSuyo = colDe(el, a.k); const colMio = colDe(yo, a.mio);
      quitarDeMesa(el, a.k); quitarDeMesa(yo, a.mio);
      ponerEnMesa(yo, a.k, colSuyo); ponerEnMesa(el, a.mio, colMio);
      arreglarMejoras(el); arreglarMejoras(yo);
      anotar(s, `Cambio: ${CARTA[a.mio].nombre} por ${CARTA[a.k].nombre}`);
      break;
    }
    case 'asalto': {
      if (!completa(el, a.col)) { s.pending = null; return; }
      const cartas = el.mesa[a.col]; delete el.mesa[a.col];
      (yo.mesa[a.col] ||= []).push(...cartas);
      const m = el.mejoras[a.col];
      if (m) { delete el.mejoras[a.col]; const mm = (yo.mejoras[a.col] ||= {}); if (m.pozo && !mm.pozo) mm.pozo = m.pozo; else if (m.pozo) yo.bank.push(m.pozo); if (m.maquina && !mm.maquina) mm.maquina = m.maquina; else if (m.maquina) yo.bank.push(m.maquina); }
      anotar(s, `Asalto: se lleva la colección ${nombreCol(a.col)}`);
      break;
    }
  }
  s.pending = null;
}

// ---------- acciones ----------
// {type:'bank', k} · {type:'place', k, col} · {type:'recolor', k, col}
// {type:'play', k, col?, target?, mio?, dobles?:[k]} · {type:'end'} · {type:'discard', k}
// {type:'accept'} · {type:'nohablar'} · {type:'pay', cards:[k]}
export function applyAction(prev, action, actorIndex) {
  const fail = toast => ({ state: prev, toast });
  if (!prev || prev.status === 'finished') return fail('La partida ha terminado');
  const s = structuredClone(prev);
  const yo = typeof actorIndex === 'number' ? actorIndex : getActor(s);
  if (yo !== getActor(s)) return fail('No es tu turno');
  const p = s.players[yo]; const r = s.players[1 - yo];
  const t = action?.type;
  const pd = s.pending;

  if (pd?.type === 'respond') {
    if (t === 'nohablar') {
      const k = p.hand.find(x => CARTA[x].accion === 'nihablar');
      if (!k) return fail('No tienes ¡Ni hablar, forastero!');
      quitarDeMano(p, k); s.discard.push(k); pd.nos++;
      anotar(s, '¡Ni hablar, forastero!');
      return { state: s, sound: 'oops', toast: '¡Ni hablar, forastero!' };
    }
    if (t === 'accept') {
      if (pd.nos % 2 === 1) { s.pending = null; anotar(s, 'La carta queda anulada'); return { state: s, sound: 'click' }; }
      resolver(s, pd);
      comprobarFin(s);
      return { state: s, sound: s.status === 'finished' ? 'win' : 'click' };
    }
    return fail('Primero responde a la carta');
  }

  if (pd?.type === 'pay') {
    if (t !== 'pay') return fail('Primero tienes que pagar');
    const cards = [...new Set(Array.isArray(action.cards) ? action.cards : [])];
    const disp = pagables(p);
    if (cards.some(k => !disp.includes(k))) return fail('No puedes pagar con esa carta');
    const suma = cards.reduce((a, k) => a + CARTA[k].valor, 0);
    if (suma < pd.amount && cards.length < disp.length && suma < totalPagable(p)) return fail(`Faltan ${pd.amount - suma}`);
    const cobra = s.players[pd.to];
    for (const k of cards) {
      const donde = quitarDeMesa(p, k);
      if (donde === 'bank' || donde === 'mejora') cobra.bank.push(k);
      else ponerEnMesa(cobra, k, donde);
    }
    arreglarMejoras(p);
    const lugares = cards.filter(k => CARTA[k].cols).map(k => CARTA[k].nombre);
    anotar(s, `El rival paga ${suma} de oro${lugares.length ? ` (con ${lugares.join(', ')})` : ''}`);
    s.pending = null;
    comprobarFin(s);
    return { state: s, sound: s.status === 'finished' ? 'win' : 'gem' };
  }

  if (pd?.type === 'discard') {
    if (t !== 'discard') return fail(`Descarta hasta quedarte con ${MAX_MANO}`);
    if (!quitarDeMano(p, action.k)) return fail('Esa carta no está en tu mano');
    s.discard.push(action.k);
    if (p.hand.length <= MAX_MANO) { s.pending = null; return finTurno(s); }
    return { state: s, sound: 'click' };
  }

  if (yo !== s.turn) return fail('No es tu turno');

  if (t === 'recolor') {
    const c = CARTA[action.k];
    const col = colDe(p, action.k);
    if (!col || c.tipo !== 'comodin') return fail('Solo los mapas cambian de colección');
    if (!c.cols.includes(action.col) || action.col === col) return fail('Ese color no vale');
    quitarDeMesa(p, action.k); ponerEnMesa(p, action.k, action.col); arreglarMejoras(p);
    comprobarFin(s);
    return { state: s, sound: 'click' };
  }

  if (t === 'end') {
    if (p.hand.length > MAX_MANO) { s.pending = { type: 'discard' }; return { state: s, toast: `Tienes ${p.hand.length} cartas: descarta hasta quedarte con ${MAX_MANO}` }; }
    return finTurno(s);
  }

  if (!['bank', 'place', 'play'].includes(t)) return fail('Acción desconocida');
  const k = action.k; const c = CARTA[k];
  if (!c || !p.hand.includes(k)) return fail('Esa carta no está en tu mano');
  if (s.plays >= MAX_JUGADAS) return fail('Ya has jugado 3 cartas: termina el turno');

  if (t === 'bank') {
    if (c.tipo === 'lugar' || c.tipo === 'comodin') return fail('Los lugares no van al banco');
    quitarDeMano(p, k); p.bank.push(k); s.plays++;
    anotar(s, `Guarda ${c.valor} de oro`);
    return { state: s, sound: 'gem' };
  }

  if (t === 'place') {
    if (c.tipo !== 'lugar' && c.tipo !== 'comodin') return fail('Eso no es un lugar');
    const col = c.cols.includes(action.col) ? action.col : c.cols[0];
    quitarDeMano(p, k); ponerEnMesa(p, k, col); s.plays++;
    anotar(s, `Pone ${c.nombre}`);
    comprobarFin(s);
    return { state: s, sound: s.status === 'finished' ? 'win' : 'place' };
  }

  // play
  const ok = puedeJugar(s, yo, k);
  if (ok !== true) return fail(ok);
  const usar = () => { quitarDeMano(p, k); s.discard.push(k); s.plays++; };

  if (c.tipo === 'cobro') {
    const col = action.col;
    if (!coloresCobro(s, yo, k).includes(col)) return fail('Elige un color en el que tengas lugares');
    const dobles = [...new Set(Array.isArray(action.dobles) ? action.dobles : [])].filter(x => p.hand.includes(x) && CARTA[x].accion === 'fiebre');
    if (s.plays + 1 + dobles.length > MAX_JUGADAS) return fail('No te quedan jugadas para doblar');
    usar();
    for (const d of dobles) { quitarDeMano(p, d); s.discard.push(d); s.plays++; }
    const amount = renta(p, col) * 2 ** dobles.length;
    anotar(s, `Cobra el paso de ${nombreCol(col)}: ${amount}`);
    return pedir(s, yo, { accion: 'cobro', amount, motivo: `Paso por ${nombreCol(col)}` , k });
  }

  switch (c.accion) {
    case 'filon': usar(); robar(s, yo, 2); anotar(s, 'Nuevo filón: roba 2'); return { state: s, sound: 'flip' };
    case 'deuda': usar(); anotar(s, 'Deuda de juego: 5'); return pedir(s, yo, { accion: 'deuda', amount: 5, motivo: 'Deuda de juego', k });
    case 'fiesta': usar(); anotar(s, 'Fiesta en el saloon: 2'); return pedir(s, yo, { accion: 'fiesta', amount: 2, motivo: 'Fiesta en el saloon', k });
    case 'saltar': {
      if (!suelto(r, action.target)) return fail('Elige un lugar suelto del rival');
      usar(); anotar(s, `Saltar la parcela: ${CARTA[action.target].nombre}`);
      return pedir(s, yo, { accion: 'saltar', k: action.target, col: colDe(r, action.target), carta: k });
    }
    case 'trato': {
      if (!suelto(r, action.target)) return fail('Elige un lugar suelto del rival');
      if (!suelto(p, action.mio)) return fail('Elige un lugar suelto tuyo');
      usar(); anotar(s, `Trato: ${CARTA[action.mio].nombre} por ${CARTA[action.target].nombre}`);
      return pedir(s, yo, { accion: 'trato', k: action.target, mio: action.mio, carta: k });
    }
    case 'asalto': {
      if (!completa(r, action.col)) return fail('Elige una colección completa del rival');
      usar(); anotar(s, `Asalto al tren: ${nombreCol(action.col)}`);
      return pedir(s, yo, { accion: 'asalto', col: action.col, carta: k });
    }
    case 'pozo': case 'maquina': {
      const col = action.col;
      const m = p.mejoras[col] || {};
      const vale = completa(p, col) && COLECCIONES[col].mejorable && (c.accion === 'pozo' ? !m.pozo : (m.pozo && !m.maquina));
      if (!vale) return fail(c.accion === 'pozo' ? 'Va sobre una colección completa' : 'Va sobre una colección con Pozo más hondo');
      quitarDeMano(p, k); s.plays++;
      (p.mejoras[col] ||= {})[c.accion] = k;
      anotar(s, `${c.nombre} en ${nombreCol(col)}`);
      return { state: s, sound: 'place' };
    }
  }
  return fail('No se puede jugar');
}

function pedir(s, yo, a) {
  s.pending = { type: 'respond', from: yo, to: 1 - yo, nos: 0, ...a };
  // Si le piden oro y no tiene ¡Ni hablar!, pasa directo a pagar. Si le quitan un lugar, siempre se le
  // enseña la carta antes, para que vea qué pierde.
  if (['cobro', 'deuda', 'fiesta'].includes(a.accion) && !s.players[1 - yo].hand.some(x => CARTA[x].accion === 'nihablar')) {
    resolver(s, s.pending);
    comprobarFin(s);
  }
  return { state: s, sound: s.status === 'finished' ? 'win' : 'flip' };
}

function finTurno(s) {
  s.previo = { j: s.turn, items: s.hechos.length ? s.hechos : ['No juega ninguna carta'] };
  s.hechos = [];
  s.lastLog = s.previo.items.join(' · ');
  s.turn = 1 - s.turn;
  robarInicioTurno(s);
  s.seq++;
  return { state: s, sound: 'flip' };
}

export const constantes = { MAX_JUGADAS, MAX_MANO, COLECCIONES_PARA_GANAR };
