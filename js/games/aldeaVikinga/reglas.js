// Aldea Vikinga — motor de reglas (Machi Koro clásico, siempre 2 jugadores, sin emojis).
// Turno: tirar (1 o 2 dados con la Navegante) -> (Vidente: repetir una vez) -> cobrar en el orden oficial
//   (naranjas del rival, luego azules de los dos y amarillas del que tira, luego negras con un 6)
//   -> (Thing: cambio opcional) -> construir una cosa, reclutar un personaje o pasar.
// Gana quien recluta antes a los 4 personajes.
import { uid } from '../../utils.js';
import { CARTAS, CARTA, PERSONAJES, PERSONAJE, INICIALES, PLATA_INICIAL } from './datos.js';

// Azar sustituible (solo para las pruebas).
let azar = Math.random;
export function _fijarAzar(fn) { azar = typeof fn === 'function' ? fn : Math.random; }

function dado() { return 1 + Math.floor(azar() * 6); }

const ICONOS_MERCADER = ['hogaza', 'cuerno'];

export function createInitialState() {
  const market = {};
  for (const c of CARTAS) market[c.id] = c.copias;
  const crew = () => Object.fromEntries(PERSONAJES.map(p => [p.id, false]));
  const first = azar() < 0.5 ? 0 : 1;
  return {
    uid: uid(),
    game: 'aldeaVikinga',
    phase: 'roll',
    turn: first,
    first,
    coins: [PLATA_INICIAL, PLATA_INICIAL],
    cities: [{ ...INICIALES }, { ...INICIALES }],
    crew: [crew(), crew()],
    market,
    dice: [],
    total: null,
    doubles: false,
    rerollUsed: false,
    events: [],
    bought: null,
    extraTurn: false,
    winner: null,
    turnCount: 0,
  };
}

export const getActor = (s) => s.turn;

// ---- Ayudas para la pantalla y la máquina ----

export function puedeComprar(s, jugador, cartaId) {
  const c = CARTA[cartaId];
  if (!c) return { ok: false, motivo: 'Esa carta no existe' };
  if (!(s.market[cartaId] > 0)) return { ok: false, motivo: 'No quedan' };
  if (c.color === 'negro' && (s.cities[jugador][cartaId] || 0) > 0) return { ok: false, motivo: 'Ya tienes una' };
  const falta = c.coste - s.coins[jugador];
  if (falta > 0) return { ok: false, motivo: `Te faltan ${falta} de plata` };
  return { ok: true, motivo: '' };
}

export function puedeReclutar(s, jugador, personajeId) {
  const p = PERSONAJE[personajeId];
  if (!p) return { ok: false, motivo: 'Ese personaje no existe' };
  if (s.crew[jugador][personajeId]) return { ok: false, motivo: p.nombre.startsWith('La ') ? 'Ya la tienes' : 'Ya lo tienes' };
  const falta = p.coste - s.coins[jugador];
  if (falta > 0) return { ok: false, motivo: `Te faltan ${falta} de plata` };
  return { ok: true, motivo: '' };
}

// Cartas que se pueden cambiar con el Thing (todas menos las negras).
export function cartasCambiables(s, jugador) {
  return Object.keys(s.cities[jugador]).filter(id => s.cities[jugador][id] > 0 && CARTA[id] && CARTA[id].color !== 'negro');
}

function copias(s, jugador, id) { return s.cities[jugador][id] || 0; }

function extraMercader(s, jugador, carta) {
  return s.crew[jugador].mercader && ICONOS_MERCADER.includes(carta.icono) ? 1 : 0;
}

function textoCopias(carta, n) { return n > 1 ? `${carta.nombre} x${n}` : carta.nombre; }

// Cobro de una tirada (modifica s). Devuelve true si toca el cambio del Thing.
function resolverCobro(s, total) {
  const roller = s.turn;
  const rival = 1 - roller;
  const events = [];

  // 1) Naranjas del rival: el que tira paga, solo lo que tenga.
  for (const c of CARTAS) {
    if (c.color !== 'naranja' || !c.dados.includes(total)) continue;
    const n = copias(s, rival, c.id);
    if (!n) continue;
    const debe = n * (c.efecto.plata + extraMercader(s, rival, c));
    const paga = Math.min(debe, s.coins[roller]);
    s.coins[roller] -= paga;
    s.coins[rival] += paga;
    events.push({ who: rival, card: c.id, amount: paga, from: roller, to: rival,
      text: paga < debe ? `${textoCopias(c, n)}: cobra ${paga} de ${debe}` : `${textoCopias(c, n)}: cobra ${paga}` });
  }

  // 2) Azules de los dos (primero el que tira) y amarillas del que tira: paga el banco.
  for (const c of CARTAS) {
    if (!c.dados.includes(total)) continue;
    const duenos = c.color === 'azul' ? [roller, rival] : c.color === 'amarillo' ? [roller] : [];
    for (const who of duenos) {
      const n = copias(s, who, c.id);
      if (!n) continue;
      let porCopia = c.efecto.plata;
      if (c.efecto.tipo === 'porIcono') {
        let iconos = 0;
        for (const id of Object.keys(s.cities[who])) {
          if (CARTA[id] && c.efecto.iconos.includes(CARTA[id].icono)) iconos += s.cities[who][id];
        }
        porCopia = c.efecto.plata * iconos;
      } else {
        porCopia += extraMercader(s, who, c);
      }
      const gana = n * porCopia;
      s.coins[who] += gana;
      events.push({ who, card: c.id, amount: gana, from: 'bank', to: who, text: `${textoCopias(c, n)}: +${gana}` });
    }
  }

  // 3) Negras del que tira (solo con un 6).
  let cambio = false;
  if (total === 6) {
    for (const c of CARTAS) {
      if (c.color !== 'negro' || !copias(s, roller, c.id)) continue;
      if (c.efecto.tipo === 'cambio') {
        cambio = cartasCambiables(s, roller).length > 0 && cartasCambiables(s, rival).length > 0;
        continue;
      }
      const debe = c.efecto.plata;
      const paga = Math.min(debe, s.coins[rival]);
      s.coins[rival] -= paga;
      s.coins[roller] += paga;
      events.push({ who: roller, card: c.id, amount: paga, from: rival, to: roller,
        text: paga < debe ? `${c.nombre}: cobra ${paga} de ${debe}` : `${c.nombre}: cobra ${paga}` });
    }
  }
  s.events = events;
  return cambio;
}

// Qué pasaría con una tirada concreta, sin tocar el estado. Lo usan la pantalla y la máquina.
// roller: quién tira (por defecto s.turn). Devuelve { deltas: [d0, d1], events, cambio }.
export function ingresosPrevistos(s, total, roller = s.turn) {
  const t = {
    ...s,
    turn: roller,
    coins: [...s.coins],
    cities: s.cities,
    crew: s.crew,
  };
  const cambio = resolverCobro(t, total);
  return { deltas: [t.coins[0] - s.coins[0], t.coins[1] - s.coins[1]], events: t.events, cambio };
}

function tirar(s, count) {
  s.dice = count === 2 ? [dado(), dado()] : [dado()];
  s.total = s.dice.reduce((a, b) => a + b, 0);
  s.doubles = s.dice.length === 2 && s.dice[0] === s.dice[1];
}

function cobrar(s) {
  const cambio = resolverCobro(s, s.total);
  s.phase = cambio ? 'trade' : 'build';
}

function terminarTurno(s, teniaBerserker) {
  const yo = s.turn;
  s.turnCount += 1;
  if (PERSONAJES.every(p => s.crew[yo][p.id])) {
    s.winner = yo;
    s.phase = 'finished';
    return true;
  }
  const otraVez = s.doubles && s.dice.length === 2 && teniaBerserker;
  s.extraTurn = otraVez;
  if (!otraVez) s.turn = 1 - yo;
  s.phase = 'roll';
  s.dice = [];
  s.total = null;
  s.doubles = false;
  s.rerollUsed = false;
  return false;
}

function cuentaValida(s, count) {
  const n = count === undefined ? 1 : count;
  if (n !== 1 && n !== 2) return null;
  if (n === 2 && !s.crew[s.turn].navegante) return null;
  return n;
}

export function applyAction(prev, action, actorIndex) {
  if (!action || typeof action !== 'object' || typeof action.type !== 'string') return { state: prev };

  if (action.type === 'newGame') return { state: createInitialState(), sound: 'click' };

  if (prev.phase === 'finished' || actorIndex !== prev.turn) return { state: prev };
  const s = structuredClone(prev);
  const yo = s.turn;
  const rival = 1 - yo;

  switch (action.type) {
    case 'roll': {
      if (s.phase !== 'roll') return { state: prev };
      const n = cuentaValida(s, action.count);
      if (!n) return { state: prev };
      s.events = [];
      s.bought = null;
      s.rerollUsed = false;
      tirar(s, n);
      if (s.crew[yo].vidente) s.phase = 'reroll';
      else cobrar(s);
      return { state: s, sound: 'dice' };
    }
    case 'reroll': {
      if (s.phase !== 'reroll' || s.rerollUsed) return { state: prev };
      const n = cuentaValida(s, action.count === undefined ? s.dice.length : action.count);
      if (!n) return { state: prev };
      s.rerollUsed = true;
      tirar(s, n);
      cobrar(s);
      return { state: s, sound: 'dice' };
    }
    case 'keep': {
      if (s.phase !== 'reroll') return { state: prev };
      s.rerollUsed = true;
      cobrar(s);
      return { state: s, sound: 'click' };
    }
    case 'trade': {
      if (s.phase !== 'trade') return { state: prev };
      const { give, take } = action;
      if (!cartasCambiables(s, yo).includes(give) || !cartasCambiables(s, rival).includes(take)) {
        return { state: prev, toast: 'Ese cambio no vale: las hazañas no se cambian' };
      }
      s.cities[yo][give] -= 1;
      if (!s.cities[yo][give]) delete s.cities[yo][give];
      s.cities[rival][take] -= 1;
      if (!s.cities[rival][take]) delete s.cities[rival][take];
      s.cities[yo][take] = (s.cities[yo][take] || 0) + 1;
      s.cities[rival][give] = (s.cities[rival][give] || 0) + 1;
      s.events.push({ who: yo, card: 'thing', amount: 0, from: yo, to: rival,
        text: `El Thing: cambia ${CARTA[give].nombre} por ${CARTA[take].nombre}` });
      s.phase = 'build';
      return { state: s, sound: 'click' };
    }
    case 'skipTrade': {
      if (s.phase !== 'trade') return { state: prev };
      s.phase = 'build';
      return { state: s, sound: 'click' };
    }
    case 'build':
    case 'recruit':
    case 'pass': {
      if (s.phase !== 'build') return { state: prev };
      const teniaBerserker = s.crew[yo].berserker;
      let sound = 'click';
      if (action.type === 'build') {
        const r = puedeComprar(s, yo, action.card);
        if (!r.ok) return { state: prev, toast: r.motivo };
        const c = CARTA[action.card];
        s.coins[yo] -= c.coste;
        s.market[c.id] -= 1;
        s.cities[yo][c.id] = (s.cities[yo][c.id] || 0) + 1;
        s.bought = { who: yo, id: c.id, kind: 'carta' };
        sound = 'gem';
      } else if (action.type === 'recruit') {
        const r = puedeReclutar(s, yo, action.crew);
        if (!r.ok) return { state: prev, toast: r.motivo };
        const p = PERSONAJE[action.crew];
        s.coins[yo] -= p.coste;
        s.crew[yo][p.id] = true;
        s.bought = { who: yo, id: p.id, kind: 'personaje' };
        sound = 'gem';
      } else {
        s.bought = null;
      }
      if (terminarTurno(s, teniaBerserker)) sound = 'win';
      return { state: s, sound };
    }
    default:
      return { state: prev };
  }
}
