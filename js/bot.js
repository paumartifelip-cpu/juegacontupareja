// Smart, fair AI bot (Player 1) for all 6 official-rules games (zero cheating on hidden info)

import {
  getBlueMarker,
  getOrangeMarker,
  getBrakeLevel,
  mustPlayMandatoryOnly,
} from './games/citaSorpresa.js';
import { normalizeCells, rotateCells, flipCells, getActor as getPisoActor } from './games/nuestroPiso.js';
import { canBuy, hasEmptyBoardCell, totalTokens } from './games/ladronesManta.js';
import { getLegalMoves as getPulposMoves, PIECE_INFO } from './games/pulpos.js';
import { getLegalPlacements as getRebajasMoves, getMap as getRebajasMap } from './games/guerraRebajas.js';
import { GOODS_ORDER as ANDES_GOODS, ITEM_META as ANDES_META, handCount as andesHandCount, isValidExchange as andesValidExchange } from './games/oroAndes.js';
import { ingresosPrevistos as aldeaPrevistos, puedeComprar as aldeaPuedeComprar, puedeReclutar as aldeaPuedeReclutar, cartasCambiables as aldeaCambiables } from './games/aldeaVikinga/reglas.js';
import * as FO from './games/fiebreOro/reglas.js';
import * as BA from './games/ballena/reglas.js';
import { CARTA as FO_CARTA, COLECCIONES as FO_COL, ORDEN_COLECCIONES as FO_ORDEN } from './games/fiebreOro/datos.js';
import { CARTAS as ALDEA_CARTAS, CARTA as ALDEA_CARTA, PERSONAJES as ALDEA_PERSONAJES } from './games/aldeaVikinga/datos.js';
import { getLegalPawnMoves as getFugaMoves, shortestPath as fugaShortestPath, canPlaceWall as fugaCanPlaceWall, SIZE as FUGA_SIZE } from './games/fugaCarcel.js';

// ---- 1. Cita Sorpresa (Flow / Player 1) ----
function maxSafeMoveSteps(s) {
  let safe = 0;
  for (let step = 1; step <= 2; step++) {
    const prevDist = s.distance - (step - 1);
    const nextDist = s.distance - step;
    if (nextDist < 0) break;
    if (s.obstacles[prevDist] > 0 || s.obstacles[nextDist] > 0) break;
    safe = step;
  }
  return safe;
}

export function pickCitaSorpresaAction(s) {
  if (s.phase === 'discuss') return { type: 'rollDice' };
  if (s.phase !== 'place' || s.turn !== 1) return null;

  const avail = s.dice[1]
    .map((val, i) => ({ val, i }))
    .filter(d => !s.used[1][d.i]);
  if (!avail.length) return null;

  const mandatoryOnly = mustPlayMandatoryOnly(s, 1);

  // Helper to choose best Axis die (and optionally use Coffee to prevent crash or nail 0 on round 7)
  if (s.slots.axisP1 === null && (mandatoryOnly || s.slots.axisP0 !== null)) {
    const refP0 = s.slots.axisP0 ?? 3;
    const ideal = Math.max(1, Math.min(6, refP0 - s.axis));
    const best = [...avail].sort((a, b) => Math.abs(a.val - ideal) - Math.abs(b.val - ideal))[0];
    if (s.slots.axisP0 !== null) {
      const resultingAxis = s.axis + (best.val - s.slots.axisP0);
      const mustFix = Math.abs(resultingAxis) >= 3 || (s.round === 7 && resultingAxis !== 0);
      if (mustFix && s.coffee > 0) {
        const delta = best.val < ideal ? 1 : -1;
        const nextVal = best.val + delta;
        if (nextVal >= 1 && nextVal <= 6) {
          return { type: 'coffeeMod', dieIndex: best.i, delta };
        }
      }
      return { type: 'place', dieIndex: best.i, slot: 'axis' };
    }
    if (mandatoryOnly) {
      return { type: 'place', dieIndex: best.i, slot: 'axis' };
    }
  }

  // Helper to choose safe Engine die when mandatoryOnly or late in round
  const pickSmartEngine = () => {
    const blue = getBlueMarker(s.slots.look);
    const orange = getOrangeMarker(s.slots.prep);
    const brake = getBrakeLevel(s.slots.calm);
    const p0Eng = s.slots.engP0 ?? 3;
    const safeSteps = maxSafeMoveSteps(s);

    const scoreEngineDie = (val) => {
      const sum = p0Eng + val;
      if (s.round === 7) {
        return sum <= brake ? 100 - (brake - sum) : -50 - (sum - brake) * 10;
      }
      const move = sum <= blue ? 0 : sum <= orange ? 1 : 2;
      if (move > safeSteps) return -100 - (move - safeSteps) * 40;
      // Prefer advancing as much as safely allowed while leaving room for remaining rounds
      return move * 25 - Math.abs(val - 3);
    };

    const ranked = [...avail].sort((a, b) => scoreEngineDie(b.val) - scoreEngineDie(a.val));
    const top = ranked[0];
    if (scoreEngineDie(top.val) < -40 && s.coffee > 0 && top.val > 1) {
      return { type: 'coffeeMod', dieIndex: top.i, delta: -1 };
    }
    return { type: 'place', dieIndex: top.i, slot: 'engine' };
  };

  if (mandatoryOnly) {
    if (s.slots.engP1 === null) return pickSmartEngine();
    if (s.slots.axisP1 === null) return { type: 'place', dieIndex: avail[0].i, slot: 'axis' };
  }

  // Optional 1: Radio — clear nearest obstacles ahead!
  if (s.slots.radioP1.some(v => !v)) {
    const radioHits = avail
      .map(d => ({ ...d, dist: s.distance - (d.val - 1) }))
      .filter(d => d.dist >= 0 && d.dist < s.obstacles.length && s.obstacles[d.dist] > 0)
      .sort((a, b) => b.dist - a.dist); // clear closest to current position first
    if (radioHits.length) {
      return { type: 'place', dieIndex: radioHits[0].i, slot: 'radio' };
    }
  }

  // Optional 2: Sequential Prep switches (4 total)
  const nextPrep = s.slots.prep.findIndex(v => !v);
  if (nextPrep >= 0) {
    const matchPrep = (idx, v) =>
      (idx === 0 && (v === 1 || v === 2)) ||
      (idx === 1 && (v === 2 || v === 3)) ||
      (idx === 2 && (v === 4 || v === 5)) ||
      (idx === 3 && (v === 5 || v === 6));
    const found = avail.find(d => matchPrep(nextPrep, d.val));
    if (found) return { type: 'place', dieIndex: found.i, slot: 'prep' };
  }

  // Mandatory Engine if still open
  if (s.slots.engP1 === null) return pickSmartEngine();

  // Mandatory Axis if still open
  if (s.slots.axisP1 === null) {
    const best = [...avail].sort((a, b) => Math.abs(a.val - 3.5) - Math.abs(b.val - 3.5))[0];
    return { type: 'place', dieIndex: best.i, slot: 'axis' };
  }

  // Optional 3: Brew Coffee if below 3
  if (s.coffee < 3 && s.slots.coffeeSlots.some(x => !x)) {
    return { type: 'place', dieIndex: avail[0].i, slot: 'coffee' };
  }
  if (s.slots.coffeeSlots.some(x => !x)) {
    return { type: 'place', dieIndex: avail[0].i, slot: 'coffee' };
  }
  if (s.slots.radioP1.some(v => !v)) {
    return { type: 'place', dieIndex: avail[0].i, slot: 'radio' };
  }
  return null;
}

// ---- 2. Mentes en Sintonía (Ito) — 10 respuestas graduadas por tema sin duplicados ----
const ITO_THEME_CLUES = {
  0: [
    'Un ticket de parking caducado',
    'Un zapato de tacón suelto',
    'Unas gafas de sol sin cristal',
    'Un cojín pequeño de sofá',
    'Una sombrilla de playa',
    'Una cuerda larga resistente',
    'Una lona impermeable grande',
    'Una navaja multiusos',
    'Un mechero lleno de gas',
    'Potabilizador de agua y botiquín',
  ],
  1: [
    'No tenía ganas de levantarme',
    'Me quedé mirando vídeos',
    'No encontraba mis calcetines',
    'Salí cinco minutos tarde de casa',
    'Había cola en la cafetería',
    'Un atasco largo en la avenida',
    'Se averió el metro a mitad de línea',
    'Me quedé encerrado en el ascensor',
    'Tuve una avería de agua en casa',
    'Ayudé en una urgencia médica en la calle',
  ],
  2: [
    'Limpiar los cristales por fuera',
    'Ordenar facturas antiguas',
    'Planchar toda la ropa acumulada',
    'Salir a hacer recados rápidos',
    'Echar una siesta corta',
    'Jugar unas partidas de mesa en casa',
    'Merienda caliente viendo llover',
    'Peli buena con manta y palomitas',
    'Cocinar juntos vuestra cena favorita',
    'Cabaña rural con chimenea y jacuzzi',
  ],
  3: [
    'Tardar dos minutos en contestar',
    'Responder al terminar de ducharse',
    'Contestar a la hora de comer',
    'Leerlo en el trabajo y olvidar responder',
    'Dejar en visto toda la tarde',
    'Contestar al día siguiente con un ok',
    'Ignorar un mensaje importante dos días',
    'Dejar en visto en pleno aniversario',
    'Desaparecer una semana entera',
    'Dejar en visto y bloquear sin explicación',
  ],
  4: [
    'Mover las orejas un milímetro',
    'Enfriar un poco la sopa soplando',
    'Saber siempre dónde están las llaves',
    'Doblar sábanas bajeras a la primera',
    'Hablar con perros y gatos',
    'No necesitar dormir nunca',
    'Volar a velocidad de avión',
    'Hablar todos los idiomas del mundo',
    'Teletransportarse al instante',
    'Controlar y viajar en el tiempo',
  ],
  5: [
    'Lechuga tibia sin aliñar',
    'Tortita de arroz seca',
    'Sopa aguada de máquina',
    'Un yogur natural normal',
    'Tostada crujiente con aceite',
    'Bocadillo caliente recién hecho',
    'Plato de pasta casera con queso',
    'Pizza artesanal recién salida del horno',
    'Croquetas caseras y postre de chocolate',
    'Tu plato favorito hecho con cariño',
  ],
  6: [
    'Una rotonda sin sombra',
    'Un polígono industrial cerrado',
    'El barrio de al lado lloviendo',
    'Un área de servicio de autopista',
    'Un pueblo tranquilo a media hora',
    'Una ciudad bonita con buen tapeo',
    'Hotel con encanto frente al mar',
    'Ruta por la montaña con spa',
    'Cala escondida en Baleares o Italia',
    'Viaje soñado con vuelos y todo pagado',
  ],
  7: [
    'Carraspear bajito en una sala',
    'Tropezar un poco tú solo sin que nadie mire',
    'Empujar una puerta que ponía tirar',
    'Saludar con la mano a quien saludaba a otro',
    'Llamar mamá o papá al jefe sin querer',
    'Que te suene el móvil a tope en el teatro',
    'Enviar una captura a la persona de la captura',
    'Cantar fatal creyendo que tenías el micro apagado',
    'Equivocarse de nombre en plena primera cita',
    'Tropezar con la tarta en medio de una boda',
  ],
  8: [
    'Un recibo arrugado del bolsillo',
    'Un bolígrafo de propaganda gastado',
    'Un paquete de chicles empezado',
    'Unos calcetines básicos del súper',
    'Una vela aromática sencilla',
    'Una planta bonita con nota escrita',
    'Un libro elegido pensando en ti',
    'Una cena sorpresa en tu sitio favorito',
    'Entradas en primera fila para tu artista',
    'Escapada sorpresa de fin de semana completo',
  ],
  9: [
    'Sonido de estática de radio',
    'Música de espera telefónica',
    'Una balada instrumental muy lenta',
    'Canción desconocida de fondo',
    'Tema pop agradable de cafetería',
    'Éxito veraniego pegadizo',
    'Clásico de los 2000 que anima el viaje',
    'Temazo de rock con estribillo épico',
    'Himno que todo el coche canta a coro',
    'Vuestra canción favorita a todo volumen',
  ],
  10: [
    'Una mariposa posada en una flor',
    'Un pollito recién nacido',
    'Un conejo pequeño comiendo trébol',
    'Un gato callejero mirándote fijo',
    'Un ganso corriendo hacia ti',
    'Un mapache abriendo tu mochila de noche',
    'Un jabalí grande en mitad del sendero',
    'Una serpiente venenosa a un metro',
    'Una manada de lobos en el bosque',
    'Un oso pardo gigante a dos pasos',
  ],
  11: [
    'Una caja de cartón vacía',
    'Un cenicero roto sin usar',
    'Un figurín decorativo polvoriento',
    'Una alfombra pequeña de entrada',
    'Un espejo grande de pared',
    'Una buena lámpara de lectura',
    'Una cafetera lista cada mañana',
    'Internet rápido y enchufes cerca',
    'Un colchón cómodo y buena ducha caliente',
    'Nevera llena, agua potable y calefacción',
  ],
};

export function getItoBotClue(num, themeIdx = 0, alreadyUsed = new Set()) {
  const list = ITO_THEME_CLUES[themeIdx] || ITO_THEME_CLUES[0];
  const idealBucket = Math.min(list.length - 1, Math.max(0, Math.floor((num - 1) / 10)));
  if (!alreadyUsed.has(list[idealBucket])) return list[idealBucket];

  // Search nearest unused bucket in direction matching offset within decile
  for (let delta = 1; delta < list.length; delta++) {
    const up = idealBucket + delta;
    const down = idealBucket - delta;
    if (num % 10 >= 5) {
      if (up < list.length && !alreadyUsed.has(list[up])) return list[up];
      if (down >= 0 && !alreadyUsed.has(list[down])) return list[down];
    } else {
      if (down >= 0 && !alreadyUsed.has(list[down])) return list[down];
      if (up < list.length && !alreadyUsed.has(list[up])) return list[up];
    }
  }
  return list[idealBucket];
}

export function pickItoBotAction(s) {
  if (s.phase !== 'clues') return null;
  // Fill bot cards in ascending order so tie-breaking buckets preserve true order!
  const missing = [...s.hands[1]].filter(c => !c.clue).sort((a, b) => a.num - b.num)[0];
  if (!missing) return null;
  const used = new Set(s.hands[1].filter(c => c.clue).map(c => c.clue));
  return { type: 'saveClue', cardId: missing.id, clue: getItoBotClue(missing.num, s.themeIdx, used) };
}

// ---- 3. Nuestro Piso (Patchwork) ----
function canFit(board, cells, gx, gy) {
  const n = board.length;
  return cells.every(([dx, dy]) => {
    const x = gx + dx, y = gy + dy;
    return x >= 0 && x < n && y >= 0 && y < n && board[y][x] === null;
  });
}

function allOrientations(baseCells) {
  const out = [];
  const seen = new Set();
  let cur = normalizeCells(baseCells);
  for (let f = 0; f < 2; f++) {
    for (let r = 0; r < 4; r++) {
      const k = cur.map(([x, y]) => `${x},${y}`).sort().join('|');
      if (!seen.has(k)) {
        seen.add(k);
        out.push(cur);
      }
      cur = rotateCells(cur);
    }
    cur = flipCells(cur);
  }
  return out;
}

// El cojín 1x1 va al hueco más encerrado, que es el más difícil de llenar.
function pickPatchCell(board) {
  let best = null;
  board.forEach((row, y) => row.forEach((cell, x) => {
    if (cell !== null) return;
    const closed = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .filter(([dx, dy]) => board[y + dy]?.[x + dx] !== null).length;
    if (!best || closed > best.closed) best = { closed, gx: x, gy: y };
  }));
  return best && { type: 'placePatch', gx: best.gx, gy: best.gy };
}

export function pickNuestroPisoAction(s) {
  if (s.status !== 'playing') return null;
  if (getPisoActor(s) !== 1) return null;

  const board = s.boards[1];
  const n = board.length;
  if (s.pendingPatches[1] > 0) return pickPatchCell(board);
  const remainingPaydays = [5, 11, 17, 23, 29, 35, 41, 47, 53].filter(m => m > s.pos[1]).length;
  const offers = s.shop.slice(0, 3);
  let best = null;
  let bestScore = -999;

  offers.forEach((item, idx) => {
    if (s.money[1] < item.cost) return;
    const baseVal = item.cells.length * 2 + item.income * remainingPaydays - item.cost - item.time * 0.65;
    for (const cells of allOrientations(item.cells)) {
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          if (!canFit(board, cells, x, y)) continue;
          // Reward touching borders or already filled cells to minimize holes
          let touching = 0;
          for (const [dx, dy] of cells) {
            const px = x + dx, py = y + dy;
            if (px === 0 || py === 0 || px === n - 1 || py === n - 1) touching += 0.35;
            if (px > 0 && board[py][px - 1]) touching += 0.4;
            if (py > 0 && board[py - 1][px]) touching += 0.4;
          }
          const score = baseVal + touching;
          if (score > bestScore) {
            bestScore = score;
            best = { type: 'buy', marketIndex: idx, cells, gx: x, gy: y };
          }
        }
      }
    }
  });

  if (best && bestScore > -1.5) return best;
  return { type: 'pass' };
}

// ---- 4. Ladrones de Manta (reglas de Splendor Duel) ----
const MANTA_COLORS = ['red', 'blue', 'green', 'white', 'black'];

// Cuánto le falta de cada ficha para las cartas que tiene a la vista.
function mantaNeeds(s, me) {
  const needed = {};
  const cards = [...[1, 2, 3].flatMap(t => s.market[t].filter(Boolean)), ...(me.reserved || []).filter(c => !c.hidden)];
  for (const c of cards) {
    for (const [col, amt] of Object.entries(c.cost)) {
      const disc = col === 'calor' ? 0 : (me.bonus[col] || 0);
      const deficit = Math.max(0, amt - disc - (me.gems[col] || 0));
      if (deficit > 0) needed[col] = (needed[col] || 0) + (4 - c.tier) + c.pts * 0.5;
    }
  }
  return needed;
}

const mantaCardScore = (c) => c.pts * 4 + c.crowns * 3.5 + (c.ability ? 2 : 0) + (c.bonusN || 1) * 1.5 + c.tier;

export function pickLadronesAction(s) {
  if (s.status !== 'playing' || s.turn !== 1) return null;
  const me = s.players[1];
  const rival = s.players[0];
  const needed = mantaNeeds(s, me);
  const step = Array.isArray(s.queue) ? s.queue[0] : null;

  // Elecciones pendientes
  if (step) {
    if (step.kind === 'joker') {
      const opts = MANTA_COLORS.filter(c => me.bonus[c] > 0);
      opts.sort((a, b) => me.colorPts[b] - me.colorPts[a]);
      return { type: 'pickColor', color: opts[0] };
    }
    if (step.kind === 'token') {
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
        if (s.board[y][x] === step.color) return { type: 'pickToken', x, y };
      }
    }
    if (step.kind === 'steal') {
      const opts = Object.keys(rival.gems).filter(k => k !== 'edredon' && rival.gems[k] > 0);
      opts.sort((a, b) => (needed[b] || 0) - (needed[a] || 0));
      return { type: 'steal', token: opts[0] };
    }
    if (step.kind === 'royal') {
      const best = [...s.royals].sort((a, b) => b.pts - a.pts)[0];
      return { type: 'pickRoyal', id: best.id };
    }
    if (step.kind === 'discard') {
      const opts = Object.keys(me.gems).filter(k => me.gems[k] > 0);
      const keep = (k) => (k === 'edredon' ? 99 : k === 'calor' ? 5 : 0) + (needed[k] || 0) - me.gems[k];
      opts.sort((a, b) => keep(a) - keep(b));
      return { type: 'discard', token: opts[0] };
    }
    return null;
  }

  // 1. Comprar lo mejor que pueda pagar (guardadas o pirámide)
  let bestBuy = null;
  let bestBuyScore = -1;
  (me.reserved || []).forEach((c, i) => {
    if (!canBuy(me, c)) return;
    const sc = mantaCardScore(c) + 1;
    if (sc > bestBuyScore) { bestBuyScore = sc; bestBuy = { type: 'buyReserved', index: i }; }
  });
  for (const tier of [3, 2, 1]) {
    s.market[tier].forEach((c, i) => {
      if (!c || !canBuy(me, c)) return;
      const sc = mantaCardScore(c);
      if (sc > bestBuyScore) { bestBuyScore = sc; bestBuy = { type: 'buyCard', tier, index: i }; }
    });
  }
  if (bestBuy) return bestBuy;

  const room = 10 - totalTokens(me);

  // 2. Ventaja (opcional, antes de rellenar): coger una ficha que haga falta
  if (me.scrolls > 0 && !s.usedRefill && room >= 2) {
    let pick = null, pickVal = 0;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
      const g = s.board[y][x];
      if (!g || g === 'edredon') continue;
      const v = (needed[g] || 0) + (g === 'calor' ? 2 : 0);
      if (v > pickVal) { pickVal = v; pick = { type: 'useScroll', x, y }; }
    }
    if (pick && pickVal >= 3) return pick;
  }

  // 3. Mejor línea de hasta 3 fichas
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  let bestLine = null;
  let bestLineScore = -999;
  const maxLen = Math.max(1, Math.min(3, room));
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      const g = s.board[y][x];
      if (!g || g === 'edredon') continue;
      for (const [dx, dy] of dirs) {
        const line = [];
        for (let k = 0; k < maxLen; k++) {
          const nx = x + dx * k, ny = y + dy * k;
          const ng = s.board[ny]?.[nx];
          if (!ng || ng === 'edredon') break;
          line.push([nx, ny]);
          const toks = line.map(([lx, ly]) => s.board[ly][lx]);
          const gift = (toks.length === 3 && toks.every(t => t === toks[0])) || toks.filter(t => t === 'calor').length === 2;
          const val = toks.length * 3 + toks.reduce((sum, t) => sum + Math.min(needed[t] || 0.5, 6), 0) - (gift ? 3 : 0);
          if (val > bestLineScore) { bestLineScore = val; bestLine = [...line]; }
        }
      }
    }
  }

  // 4. Guardar una carta buena con un Edredón si no hay buena línea o va justo de sitio
  const goldCell = (() => {
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) if (s.board[y][x] === 'edredon') return [x, y];
    return null;
  })();
  if (goldCell && (me.reserved?.length || 0) < 3 && (!bestLine || bestLine.length === 1 || room <= 2)) {
    let target = null, tv = -1;
    for (const tier of [3, 2, 1]) s.market[tier].forEach((c, i) => {
      if (!c) return;
      const v = mantaCardScore(c);
      if (v > tv) { tv = v; target = { tier, index: i }; }
    });
    if (target) return { type: 'reserveCard', x: goldCell[0], y: goldCell[1], ...target };
  }

  // Rellenar si la cama está muy vacía (opcional, el rival gana 1 Ventaja)
  if ((!bestLine || bestLine.length === 1) && s.bag.length >= 6 && hasEmptyBoardCell(s.board)) {
    return { type: 'refill' };
  }
  if (bestLine) return { type: 'takeGems', coords: bestLine };

  if (s.bag.length > 0 && hasEmptyBoardCell(s.board)) return { type: 'refill' };
  if (goldCell && (me.reserved?.length || 0) < 3) {
    for (const tier of [1, 2, 3]) if (s.decks?.[tier]?.length) return { type: 'reserveCard', x: goldCell[0], y: goldCell[1], deck: tier };
  }
  return { type: 'passTurn' };
}

// ---- 5. Pulpos (Stratego — strictly respects revealed flag, zero peeking) ----
export function pickPulposAction(s) {
  if (s.status !== 'playing' || s.phase !== 'playing' || s.pendingBattle || s.turn !== 1) return null;
  const moves = getPulposMoves(s.board, 1);
  if (!moves.length) return null;

  let bestMove = null;
  let bestScore = -9999;

  for (const m of moves) {
    const att = s.board[m.fy][m.fx];
    const def = s.board[m.ty][m.tx];
    const ra = PIECE_INFO[att.type]?.rank || 0;
    let score = (m.ty - m.fy) * 2.2 + Math.random() * 1.5;

    if (def) {
      if (def.revealed) {
        // Only act on public revealed knowledge!
        if (def.type === 'B') {
          score += att.type === '3' ? 85 : -500; // Miner clears revealed bomb; others avoid!
        } else if (att.type === '1' && def.type === '10') {
          score += 120; // Spy assassinates revealed Marshal!
        } else {
          const rd = PIECE_INFO[def.type]?.rank || 0;
          if (ra > rd) score += 40 + rd * 4;
          else if (ra === rd) score += rd >= 7 ? 10 : -8;
          else score -= 300; // Avoid suiciding into revealed stronger piece
        }
      } else {
        // Unrevealed target: scout with Explorers (2), Miners (3), or mid-ranks (4-7); protect Spy (1)
        if (att.type === '2') score += 26;
        else if (att.type === '3') score += m.ty >= 8 ? 28 : 14;
        else if (att.type === '1') score -= 25;
        else if (ra >= 4 && ra <= 7) score += 20;
        else score += 10;
      }
    } else {
      // Non-attacking movement: advance scouts & mid pieces toward enemy lines (rows 6..9)
      if (m.ty > m.fy) score += 6;
      if (att.type === '1') score += m.ty > m.fy ? 3 : -2;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }

  return bestMove
    ? { type: 'move', fx: bestMove.fx, fy: bestMove.fy, tx: bestMove.tx, ty: bestMove.ty }
    : null;
}

// ---- 6. Guerra de Rebajas (Toy Battle — multi-map aware) ----
export function pickGuerraRebajasAction(s) {
  if (s.status !== 'playing' || s.turn !== 1) return null;
  const map = getRebajasMap(s.mapId);
  const moves = getRebajasMoves(s, 1);
  if (!moves.length) {
    if (s.decks[1].length > 0 && s.hands[1].length < 6) return { type: 'draw' };
    return null;
  }

  // 1. Instant HQ capture!
  const hqWin = moves.find(m => m.kind === 'hq');
  if (hqWin) return { type: 'place', handIndex: hqWin.handIndex, nodeId: hqWin.nodeId };

  // 2. Complete a shop region for permanent medals!
  for (const reg of map.regions) {
    if (s.claimedRegions[reg.id] !== undefined) continue;
    const missing = reg.nodes.filter(nid => !s.board[nid] || s.board[nid].owner !== 1);
    if (missing.length === 1) {
      const m = moves.filter(mv => mv.nodeId === missing[0]).sort((a, b) => b.val - a.val)[0];
      if (m) return { type: 'place', handIndex: m.handIndex, nodeId: m.nodeId };
    }
  }

  // 3. Block opponent from completing a shop region where they hold N-1 nodes!
  for (const reg of map.regions) {
    if (s.claimedRegions[reg.id] !== undefined) continue;
    const oppOwned = reg.nodes.filter(nid => s.board[nid]?.owner === 0);
    if (oppOwned.length === reg.nodes.length - 1) {
      const openNode = reg.nodes.find(nid => s.board[nid]?.owner !== 0);
      const block = moves.filter(mv => mv.nodeId === openNode || oppOwned.includes(mv.nodeId))
        .sort((a, b) => b.val - a.val)[0];
      if (block) return { type: 'place', handIndex: block.handIndex, nodeId: block.nodeId };
    }
  }

  // 4. Draw if hand is down to 1 card and deck still has supply
  if (s.hands[1].length <= 1 && s.decks[1].length > 0 && Math.random() < 0.65) {
    return { type: 'draw' };
  }

  // 5. Score moves toward enemy HQ0 (y closer to 90) and capturing enemy tiles efficiently
  const nodeY = Object.fromEntries(map.nodes.map(n => [n.id, n.y]));
  const scored = moves.map(m => {
    let sc = (nodeY[m.nodeId] || 50) * 0.35 + Math.random() * 4;
    if (m.kind === 'capture') sc += 18 - m.val;
    else if (m.kind === 'empty') sc += 14 + (m.val === 1 ? 5 : 0);
    else if (m.kind === 'reinforce') sc -= 12;
    return { m, sc };
  }).sort((a, b) => b.sc - a.sc);

  const chosen = scored[0].m;
  return { type: 'place', handIndex: chosen.handIndex, nodeId: chosen.nodeId };
}

// ---- 7. Oro de los Andes (Jaipur — Perú) ----
export function pickOroAndesAction(s) {
  if (s.phase !== 'playing' || s.turn !== 1) return null;
  const hand = s.hands[1];
  const hTotal = andesHandCount(hand);

  // 1. Sell any large batch (3+ cards) immediately for juicy bonus tokens!
  let bestSell = null;
  let bestSellScore = -1;
  for (const k of ANDES_GOODS) {
    const have = hand[k] || 0;
    if (have < ANDES_META[k].minSell) continue;
    const stack = s.tokens[k] || [];
    if (!stack.length && have < 3) continue;
    const topVal = stack.length ? stack[stack.length - 1] : 0;
    const sc = have * 3.2 + (have >= 5 ? 12 : have === 4 ? 7 : have === 3 ? 3.5 : 0) + topVal * 0.6 + (ANDES_META[k].expensive ? 2 : 0);
    if (sc > bestSellScore && (have >= 3 || hTotal >= 6 || (ANDES_META[k].expensive && have >= 2 && topVal >= 5))) {
      bestSellScore = sc;
      bestSell = { type: 'sell', goodType: k, count: have };
    }
  }
  if (bestSell) return bestSell;

  // 2. Take all Llamas if there are >= 2 in market (or hand is full)
  const llamaIndices = s.market.map((c, i) => (c === 'llama' ? i : -1)).filter(i => i >= 0);
  if (llamaIndices.length >= 2 || (llamaIndices.length >= 1 && hTotal >= 7)) {
    return { type: 'takeLlamas' };
  }

  // 3. Take best single valuable card if hand has space
  if (hTotal < 7) {
    let bestIdx = -1;
    let bestVal = -1;
    s.market.forEach((type, idx) => {
      if (type === 'llama') return;
      const have = hand[type] || 0;
      const stack = s.tokens[type] || [];
      const top = stack.length ? stack[stack.length - 1] : 0;
      const sc = top + have * 2.4 + (ANDES_META[type].expensive ? 2.5 : 0);
      if (sc > bestVal) {
        bestVal = sc;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0) return { type: 'takeOne', marketIndex: bestIdx };
  }

  // 4. Smart exchange using Llamas for valuable market goods
  const marketGoods = s.market.map((t, i) => ({ t, i })).filter(x => x.t !== 'llama');
  if (marketGoods.length >= 2 && s.llamas[1] >= 2) {
    const pick = marketGoods.slice(0, Math.min(marketGoods.length, s.llamas[1], 3));
    const marketIndices = pick.map(x => x.i);
    if (andesValidExchange(s, 1, marketIndices, {}, pick.length)) {
      return { type: 'exchange', marketIndices, giveGoods: {}, giveLlamas: pick.length };
    }
  }

  // 5. Fallback: take Llamas or sell any valid stack
  if (llamaIndices.length > 0) return { type: 'takeLlamas' };
  for (const k of ANDES_GOODS) {
    const have = hand[k] || 0;
    if (have >= ANDES_META[k].minSell) return { type: 'sell', goodType: k, count: have };
  }
  return null;
}

// ---- 8. Fuga de la Cárcel (Quoridor — real BFS shortest-path AI) ----
export function pickFugaCarcelAction(s) {
  if (s.status !== 'playing' || s.turn !== 1) return null;
  const moves = getFugaMoves(s, 1);
  if (!moves.length) return null;

  const p0Dist = fugaShortestPath(s.walls, s.pawns[0], 0).dist;
  const p1Dist = fugaShortestPath(s.walls, s.pawns[1], FUGA_SIZE - 1).dist;

  // Instant win check!
  const winMove = moves.find(m => m.y === FUGA_SIZE - 1);
  if (winMove) return { type: 'move', x: winMove.x, y: winMove.y };

  // Consider placing a steel barrier wall when Player 0 is closer or threatening escape
  if (s.wallsLeft[1] > 0 && (p0Dist <= p1Dist + 1 || (p0Dist <= 4 && Math.random() < 0.75))) {
    const p0Path = fugaShortestPath(s.walls, s.pawns[0], 0).path;
    const focusNodes = p0Path.slice(0, 4);
    let bestWall = null;
    // Basta con frenar al rival 1 paso más que a uno mismo; si está a punto de salir, vale cualquier freno
    let bestGain = p0Dist <= 1 ? -Infinity : 0;

    for (const node of focusNodes) {
      for (let dy = -1; dy <= 0; dy++) {
        for (let dx = -1; dx <= 0; dx++) {
          const wx = node.x + dx;
          const wy = node.y + dy;
          for (const dir of ['h', 'v']) {
            if (!fugaCanPlaceWall(s, 1, wx, wy, dir)) continue;
            const testWalls = [...s.walls, { x: wx, y: wy, dir, owner: 1 }];
            const newP0 = fugaShortestPath(testWalls, s.pawns[0], 0).dist;
            const newP1 = fugaShortestPath(testWalls, s.pawns[1], FUGA_SIZE - 1).dist;
            if (newP0 <= p0Dist) continue;
            const gain = (newP0 - p0Dist) - (newP1 - p1Dist);
            if (gain > bestGain || (gain === bestGain && bestWall && Math.random() < 0.4)) {
              bestGain = gain;
              bestWall = { type: 'placeWall', x: wx, y: wy, dir };
            }
          }
        }
      }
    }
    if (bestWall) return bestWall;
  }

  // Otherwise step along the shortest path to y = 8
  let bestMove = moves[0];
  let bestDist = Infinity;
  for (const m of moves) {
    const d = fugaShortestPath(s.walls, m, FUGA_SIZE - 1).dist;
    if (d < bestDist) {
      bestDist = d;
      bestMove = m;
    }
  }
  return { type: 'move', x: bestMove.x, y: bestMove.y };
}

// ---- Aldea Vikinga (Machi Koro a dos) ----
// Probabilidad de cada total con 1 o 2 dados.
const ALDEA_PROB = (() => {
  const uno = Array(13).fill(0);
  const dos = Array(13).fill(0);
  for (let a = 1; a <= 6; a++) {
    uno[a] += 1 / 6;
    for (let b = 1; b <= 6; b++) dos[a + b] += 1 / 36;
  }
  return { 1: uno, 2: dos };
})();

// Plata esperada para "yo" cuando tira "quien" con n dados.
function aldeaEsperado(s, yo, quien, n) {
  let e = 0;
  for (let t = 1; t <= 12; t++) {
    const p = ALDEA_PROB[n][t];
    if (p) e += p * aldeaPrevistos(s, t, quien).deltas[yo];
  }
  return e;
}

function aldeaMejoresDados(s, quien) {
  if (!s.crew[quien].navegante) return 1;
  return aldeaEsperado(s, quien, quien, 2) > aldeaEsperado(s, quien, quien, 1) ? 2 : 1;
}

// Plata esperada por ronda (mi turno + turno del rival).
function aldeaRenta(s, yo) {
  const rival = 1 - yo;
  return aldeaEsperado(s, yo, yo, aldeaMejoresDados(s, yo)) + aldeaEsperado(s, yo, rival, aldeaMejoresDados(s, rival));
}

export function pickAldeaVikingaAction(s) {
  const yo = s.turn;
  const rival = 1 - yo;
  if (s.phase === 'finished') return { type: 'newGame' };

  if (s.phase === 'roll') return { type: 'roll', count: aldeaMejoresDados(s, yo) };

  if (s.phase === 'reroll') {
    const n = aldeaMejoresDados(s, yo);
    const ahora = aldeaPrevistos(s, s.total, yo).deltas;
    const media = aldeaEsperado(s, yo, yo, n);
    if (ahora[yo] < media - 1 || (ahora[yo] <= 0 && ahora[rival] > 0)) return { type: 'reroll', count: n };
    return { type: 'keep' };
  }

  if (s.phase === 'trade') {
    const mias = aldeaCambiables(s, yo);
    const suyas = aldeaCambiables(s, rival);
    if (!mias.length || !suyas.length) return { type: 'skipTrade' };
    const give = mias.reduce((a, b) => (ALDEA_CARTA[b].coste < ALDEA_CARTA[a].coste ? b : a));
    const take = suyas.reduce((a, b) => (ALDEA_CARTA[b].coste > ALDEA_CARTA[a].coste ? b : a));
    if (ALDEA_CARTA[take].coste <= ALDEA_CARTA[give].coste) return { type: 'skipTrade' };
    return { type: 'trade', give, take };
  }

  if (s.phase === 'build') {
    // 1) Reclutar al siguiente personaje si llega (Navegante > Mercader > Berserker > Vidente).
    const siguiente = ALDEA_PERSONAJES.find(p => !s.crew[yo][p.id]);
    if (siguiente && aldeaPuedeReclutar(s, yo, siguiente.id).ok) return { type: 'recruit', crew: siguiente.id };

    // 2) Si casi llega al siguiente personaje, ahorra.
    if (siguiente && siguiente.coste - s.coins[yo] <= 3 && s.crew[yo].navegante) return { type: 'pass' };

    // 3) Comprar la carta que más plata esperada añade por moneda gastada.
    const base = aldeaRenta(s, yo);
    let mejor = null;
    let mejorValor = 0;
    for (const c of ALDEA_CARTAS) {
      if (!aldeaPuedeComprar(s, yo, c.id).ok) continue;
      const t = {
        ...s,
        coins: s.coins.map((v, i) => (i === yo ? v - c.coste : v)),
        cities: s.cities.map((city, i) => (i === yo ? { ...city, [c.id]: (city[c.id] || 0) + 1 } : city)),
      };
      const gana = aldeaRenta(t, yo) - base;
      const valor = gana / Math.sqrt(c.coste);
      if (gana > 0.05 && valor > mejorValor) { mejorValor = valor; mejor = c.id; }
    }
    if (mejor) return { type: 'build', card: mejor };
    return { type: 'pass' };
  }
  return null;
}

// ---------- Fiebre del Oro ----------
function foProgreso(p, col) { return ((p.mesa[col] || []).length) / FO_COL[col].size; }
function foMejorColor(p, cols) {
  let best = cols[0], bv = -1;
  for (const c of cols) {
    const n = (p.mesa[c] || []).length; if (n >= FO_COL[c].size) continue;
    const v = foProgreso(p, c) + FO_COL[c].rentas[FO_COL[c].rentas.length - 1] / 100;
    if (v > bv) { bv = v; best = c; }
  }
  return best;
}
function pickFiebreOroAction(s) {
  if (!s || s.status === 'finished') return null;
  const i = FO.getActor(s); const p = s.players[i]; const r = s.players[1 - i];
  const pd = s.pending;
  const tengoNo = p.hand.some(k => FO_CARTA[k]?.accion === 'nihablar');
  if (pd?.type === 'respond') {
    const grave = pd.accion === 'asalto' || pd.accion === 'saltar' || pd.accion === 'trato' || (pd.amount || 0) >= 3;
    if (pd.nos % 2 === 0) return tengoNo && grave ? { type: 'nohablar' } : { type: 'accept' };
    const muyBueno = pd.accion === 'asalto' || (pd.amount || 0) >= 5;
    return tengoNo && muyBueno ? { type: 'nohablar' } : { type: 'accept' };
  }
  if (pd?.type === 'pay') return { type: 'pay', cards: FO.autoPago(s, i, pd.amount) };
  if (pd?.type === 'discard') {
    const orden = p.hand.slice().sort((a, b) => foPeso(a) - foPeso(b));
    return { type: 'discard', k: orden[0] };
  }
  if (s.plays >= 3) return { type: 'end' };
  const mano = p.hand.map(k => ({ k, c: FO_CARTA[k] }));
  const de = (pred) => mano.find(x => pred(x.c));
  // 1. robar
  const filon = de(c => c.accion === 'filon');
  if (filon) return { type: 'play', k: filon.k };
  // 2. lugares (los que completan primero)
  const lugares = mano.filter(x => x.c.tipo === 'lugar' || (x.c.tipo === 'comodin' && !x.c.todas));
  if (lugares.length) {
    lugares.sort((a, b) => foProgreso(p, foMejorColor(p, b.c.cols)) - foProgreso(p, foMejorColor(p, a.c.cols)));
    const x = lugares[0]; return { type: 'place', k: x.k, col: foMejorColor(p, x.c.cols) };
  }
  const maestro = de(c => c.todas && c.tipo === 'comodin');
  if (maestro && Object.keys(p.mesa).length) return { type: 'place', k: maestro.k, col: foMejorColor(p, FO_ORDEN.filter(c => (p.mesa[c] || []).length)) };
  // 3. asalto
  const asalto = de(c => c.accion === 'asalto');
  if (asalto && FO.puedeJugar(s, i, asalto.k) === true) return { type: 'play', k: asalto.k, col: FO.coleccionesCompletas(r)[0] };
  // 4. saltar la parcela: el lugar que más me acerque
  const saltar = de(c => c.accion === 'saltar');
  if (saltar && FO.puedeJugar(s, i, saltar.k) === true) {
    const sueltos = FO_ORDEN.flatMap(c => (r.mesa[c] || []).filter(k => FO.suelto(r, k)).map(k => ({ k, col: c })));
    sueltos.sort((a, b) => foProgreso(p, b.col) - foProgreso(p, a.col) || FO_CARTA[b.k].valor - FO_CARTA[a.k].valor);
    return { type: 'play', k: saltar.k, target: sueltos[0].k };
  }
  // 5. mejoras
  for (const acc of ['maquina', 'pozo']) {
    const m = de(c => c.accion === acc);
    if (m && FO.puedeJugar(s, i, m.k) === true) {
      const col = FO.coleccionesCompletas(p).find(c => FO_COL[c].mejorable && (acc === 'pozo' ? !p.mejoras[c]?.pozo : p.mejoras[c]?.pozo && !p.mejoras[c]?.maquina));
      if (col) return { type: 'play', k: m.k, col };
    }
  }
  // 6. cobrar
  const rivalPuede = FO.totalPagable(r) > 0;
  if (rivalPuede) {
    let mejor = null;
    for (const x of mano.filter(x => x.c.tipo === 'cobro')) {
      for (const col of FO.coloresCobro(s, i, x.k)) {
        const v = FO.renta(p, col);
        if (!mejor || v > mejor.v) mejor = { k: x.k, col, v };
      }
    }
    if (mejor && mejor.v >= 2) {
      const dobles = p.hand.filter(k => FO_CARTA[k].accion === 'fiebre').slice(0, Math.max(0, 2 - s.plays));
      return { type: 'play', k: mejor.k, col: mejor.col, dobles: mejor.v >= 3 ? dobles.slice(0, 1) : [] };
    }
    const deuda = de(c => c.accion === 'deuda') || de(c => c.accion === 'fiesta');
    if (deuda) return { type: 'play', k: deuda.k };
  }
  // 7. trato si completa una colección
  const trato = de(c => c.accion === 'trato');
  if (trato && FO.puedeJugar(s, i, trato.k) === true) {
    const suyo = FO_ORDEN.flatMap(c => (r.mesa[c] || []).filter(k => FO.suelto(r, k)).map(k => ({ k, col: c })))
      .find(x => (p.mesa[x.col] || []).length === FO_COL[x.col].size - 1);
    const mio = FO_ORDEN.flatMap(c => (p.mesa[c] || []).filter(k => FO.suelto(p, k)).map(k => ({ k, col: c })))
      .filter(x => !suyo || x.col !== suyo.col).sort((a, b) => foProgreso(p, a.col) - foProgreso(p, b.col))[0];
    if (suyo && mio) return { type: 'play', k: trato.k, target: suyo.k, mio: mio.k };
  }
  // 8. al banco: dinero, y acciones que sobran (nunca el ¡Ni hablar! si el banco ya tiene algo)
  const dinero = mano.filter(x => x.c.tipo === 'dinero').sort((a, b) => b.c.valor - a.c.valor)[0];
  if (dinero) return { type: 'bank', k: dinero.k };
  const sobra = mano.filter(x => (x.c.tipo === 'accion' || x.c.tipo === 'cobro') && !(x.c.accion === 'nihablar' && FO.totalBanco(p) >= 3))
    .filter(x => FO.totalBanco(p) < 6 || p.hand.length > 6)
    .sort((a, b) => a.c.valor - b.c.valor)[0];
  if (sobra) return { type: 'bank', k: sobra.k };
  return { type: 'end' };
}
function foPeso(k) {
  const c = FO_CARTA[k];
  if (c.tipo === 'lugar' || c.tipo === 'comodin') return 10 + c.valor;
  if (c.accion === 'nihablar' || c.accion === 'asalto') return 20;
  return c.valor;
}

// ---- Dentro de la Ballena ----
// Suma lo que gana con cada pareja y resta parte de lo mejor que le deja al rival. A veces se despista un poco.
export function pickBallenaAction(s) {
  if (s.status !== 'playing') return null;
  const yo = s.turn;
  let mejor = null, nota = -Infinity;
  for (const [a, b] of BA.parejas(s.fichas)) {
    const quedan = s.fichas.filter(f => f !== a && f !== b);
    const sig = BA.parejas(quedan);
    const botin = [s.botin[0], s.botin[1]];
    botin[yo] = [...botin[yo], a.k];
    const ve = (quien) => Math.max(0, ...sig.map(([x]) => BA.valorPareja({ ...s, botin }, x.k, quien).total));
    const repite = BA.OBJETOS[a.k].otra || (quedan.length && !sig.length);
    const n = BA.valorPareja(s, a.k, yo).total + (repite ? 0.8 * ve(yo) : -0.6 * ve(1 - yo)) + Math.random() * 0.9;
    if (n > nota) { nota = n; mejor = { type: 'pair', a: a.id, b: b.id }; }
  }
  return mejor;
}

export function pickBotAction(gameId, state) {
  if (gameId === 'citaSorpresa') return pickCitaSorpresaAction(state);
  if (gameId === 'ito') return pickItoBotAction(state);
  if (gameId === 'nuestroPiso') return pickNuestroPisoAction(state);
  if (gameId === 'ladronesManta') return pickLadronesAction(state);
  if (gameId === 'pulpos') return pickPulposAction(state);
  if (gameId === 'guerraRebajas') return pickGuerraRebajasAction(state);
  if (gameId === 'oroAndes') return pickOroAndesAction(state);
  if (gameId === 'fugaCarcel') return pickFugaCarcelAction(state);
  if (gameId === 'aldeaVikinga') return pickAldeaVikingaAction(state);
  if (gameId === 'fiebreOro') return pickFiebreOroAction(state);
  if (gameId === 'ballena') return pickBallenaAction(state);
  return null;
}
