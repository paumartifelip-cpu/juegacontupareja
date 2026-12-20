// Smart lightweight AI bot (Player 1) for all 4 games

import { normalizeCells, rotateCells, flipCells } from './games/nuestroPiso.js';
import { getLegalMoves as getPulposMoves } from './games/pulpos.js';
import { getLegalPlacements as getRebajasMoves, REGIONS as REBAJAS_REGIONS } from './games/guerraRebajas.js';

const COLORS = ['red', 'blue', 'green', 'white', 'black'];

// ---- Cita Sorpresa (Flow / Player 1) ----
export function pickCitaSorpresaAction(s) {
  if (s.phase === 'discuss') return { type: 'rollDice' };
  if (s.phase !== 'place' || s.turn !== 1) return null;

  const avail = s.dice[1]
    .map((val, i) => ({ val, i }))
    .filter(d => !s.used[1][d.i]);
  if (!avail.length) return null;

  // 1. Axis (if P1 hasn't placed) — try to match P0 or reduce tilt toward 0
  if (s.slots.axisP1 === null) {
    const target = s.slots.axisP0 !== null ? Math.max(1, Math.min(6, s.slots.axisP0 - s.axis)) : 3;
    const best = [...avail].sort((a, b) => Math.abs(a.val - target) - Math.abs(b.val - target))[0];
    if (s.slots.axisP0 !== null || avail.length <= 2) {
      return { type: 'place', dieIndex: best.i, slot: 'axis' };
    }
  }

  // 2. Radio — clear an obstacle if any die matches exact distance
  if (s.slots.radioP1.some(v => !v)) {
    for (const d of avail) {
      const targetDist = s.distance - (d.val - 1);
      if (targetDist >= 0 && targetDist < s.obstacles.length && s.obstacles[targetDist] > 0) {
        return { type: 'place', dieIndex: d.i, slot: 'radio' };
      }
    }
  }

  // 3. Prep (sequential 4 switches)
  const nextPrep = s.slots.prep.findIndex(v => !v);
  if (nextPrep >= 0) {
    const matchFn = (idx, v) =>
      (idx === 0 && (v === 1 || v === 2)) ||
      (idx === 1 && (v === 2 || v === 3)) ||
      (idx === 2 && (v === 4 || v === 5)) ||
      (idx === 3 && (v === 5 || v === 6));
    const found = avail.find(d => matchFn(nextPrep, d.val));
    if (found) return { type: 'place', dieIndex: found.i, slot: 'prep' };
  }

  // 4. Engine (mandatory)
  if (s.slots.engP1 === null) {
    const sorted = [...avail].sort((a, b) => b.val - a.val);
    const chosen = s.round === 7 ? sorted[sorted.length - 1] : sorted[0];
    return { type: 'place', dieIndex: chosen.i, slot: 'engine' };
  }

  // 5. Fallback: axis if still open, coffee, or radio
  if (s.slots.axisP1 === null) return { type: 'place', dieIndex: avail[0].i, slot: 'axis' };
  if (s.slots.coffeeSlots.some(x => !x)) return { type: 'place', dieIndex: avail[0].i, slot: 'coffee' };
  if (s.slots.radioP1.some(v => !v)) return { type: 'place', dieIndex: avail[0].i, slot: 'radio' };
  return null;
}

// ---- Mentes en Sintonía (Ito) — respuestas reales por tema ----
const ITO_THEME_CLUES = {
  0: ['Un trozo de papel mojado', 'Unas gafas de sol rotas', 'Una almohada', 'Una cuerda larga', 'Un mechero con gas', 'Un filtro de agua potable'], // isla desierta
  1: ['No me apetecía salir', 'No encontraba la llave', 'Había un poco de tráfico', 'Se me averió el transporte', 'Me quedé en el ascensor', 'Ayudé a una urgencia real'], // excusas
  2: ['Limpiar el horno', 'Ver las noticias de ayer', 'Hacer la compra', 'Peli y palomitas', 'Cenar casero con manta', 'Escapada con chimenea y vino'], // domingo lluvioso
  3: ['Responder en 5 minutos', 'Tardar una hora normal', 'Leerlo y seguir cocinando', 'Dejar en visto medio día', 'Ignorar 3 días seguidos', 'Bloquear sin decir nada'], // dejar en visto
  4: ['Hacer burbujas pequeñas', 'No olvidar las llaves', 'Hablar con plantas', 'Leer la mente un segundo', 'Teletransportarte', 'Parar el tiempo'], // superpoderes
  5: ['Acelgas sin sal', 'Sopa fría de sobre', 'Tostada con mantequilla', 'Pasta casera rica', 'Pizza recién hecha', 'Tu comida favorita de la infancia'], // comidas
  6: ['Un polígono industrial', 'Un pueblo sin cobertura', 'Una ciudad cercana', 'Un finde de montaña', 'Una isla mediterránea', 'Japón o Bali todo incluido'], // escapadas
  7: ['Un bostezo suave', 'Tropezar solo en la calle', 'Saludar al que no era', 'Cantar mal sin saberlo', 'Equivocarse de nombre en una cita', 'Caerse delante de todo el mundo'], // vergüenza ajena
  8: ['Un bolígrafo sin tinta', 'Unos calcetines sueltos', 'Una taza con frase', 'Un libro muy elegido', 'Una cena sorpresa', 'Un viaje con todo preparado'], // regalos
  9: ['Ruido blanco de lluvia', 'Un tema lento desconocido', 'Pop normal de radio', 'Clásico de los 2000', 'Himno que todos saben', 'La canción que os sabéis de memoria'], // canciones
  10: ['Un cachorro dormido', 'Un pato tranquilo', 'Un mapache curioso', 'Un jabalí enfadado', 'Un lobo de noche', 'Un oso pardo delante de ti'], // animal aterrador
  11: ['Un jarrón roto', 'Un imán de nevera', 'Una lámpara bonita', 'Un buen colchón', 'La cafetera de cada mañana', 'Agua caliente y calefacción'], // objetos casa
};

export function getItoBotClue(num, themeIdx = 0) {
  const list = ITO_THEME_CLUES[themeIdx] || ITO_THEME_CLUES[0];
  if (num <= 16) return list[0];
  if (num <= 33) return list[1];
  if (num <= 50) return list[2];
  if (num <= 68) return list[3];
  if (num <= 85) return list[4];
  return list[5];
}

export function pickItoBotAction(s) {
  if (s.phase !== 'clues') return null;
  const missing = s.hands[1].find(c => !c.clue);
  if (!missing) return null;
  return { type: 'saveClue', cardId: missing.id, clue: getItoBotClue(missing.num, s.themeIdx) };
}

// ---- Colcha de Parches (Patchwork) ----
function canFit(board, cells, gx, gy) {
  const n = board.length;
  return cells.every(([dx, dy]) => {
    const x = gx + dx, y = gy + dy;
    return x >= 0 && x < n && y >= 0 && y < n && board[y][x] === null;
  });
}

export function pickNuestroPisoAction(s) {
  if (s.status !== 'playing') return null;
  const active = s.pos[0] <= s.pos[1] ? 0 : 1;
  if (active !== 1) return null;

  const offers = s.shop.slice(0, 3);
  let best = null;
  let bestScore = -999;

  offers.forEach((item, idx) => {
    if (s.money[1] < item.cost) return;
    let shapes = [normalizeCells(item.cells)];
    shapes.push(rotateCells(shapes[0]));
    shapes.push(flipCells(shapes[0]));
    for (const cells of shapes) {
      for (let y = 0; y < s.boards[1].length; y++) {
        for (let x = 0; x < s.boards[1].length; x++) {
          if (canFit(s.boards[1], cells, x, y)) {
            const val = cells.length * 3 + item.income * 4 - item.cost * 0.6 - item.time * 0.4;
            if (val > bestScore) {
              bestScore = val;
              best = { type: 'buy', marketIndex: idx, cells, gx: x, gy: y };
            }
          }
        }
      }
    }
  });

  if (best) return best;
  return { type: 'pass' };
}

// ---- Ladrones de Manta (Splendor Duel) ----
function totalGems(p) {
  return Object.values(p.gems).reduce((a, b) => a + b, 0);
}

function canAfford(p, card) {
  let wild = 0;
  for (const [c, amt] of Object.entries(card.cost)) {
    const disc = c === 'calor' ? 0 : (p.bonus[c] || 0);
    const net = Math.max(0, amt - disc);
    if ((p.gems[c] || 0) < net) wild += net - (p.gems[c] || 0);
  }
  return (p.gems.edredon || 0) >= wild;
}

export function pickLadronesAction(s) {
  if (s.status !== 'playing' || s.turn !== 1) return null;
  const me = s.players[1];

  for (const tier of [3, 2, 1]) {
    for (let i = 0; i < s.market[tier].length; i++) {
      if (canAfford(me, s.market[tier][i])) {
        return { type: 'buyCard', tier, index: i };
      }
    }
  }

  const room = 10 - totalGems(me);
  if (room > 0) {
    const dirs = [[1,0],[0,1],[1,1],[1,-1]];
    let bestLine = null;
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 5; x++) {
        const g = s.board[y][x];
        if (!g || g === 'edredon') continue;
        for (const [dx, dy] of dirs) {
          const line = [[x, y]];
          for (let k = 1; k < Math.min(3, room); k++) {
            const nx = x + dx * k, ny = y + dy * k;
            const ng = s.board[ny]?.[nx];
            if (!ng || ng === 'edredon') break;
            line.push([nx, ny]);
          }
          if (!bestLine || line.length > bestLine.length) bestLine = line;
        }
      }
    }
    if (bestLine) return { type: 'takeGems', coords: bestLine };
  }

  if (s.bag.length > 0 && room > 0) return { type: 'refill' };
  return { type: 'passTurn' };
}

export function pickPulposAction(s) {
  if (s.status !== 'playing' || s.phase !== 'playing' || s.pendingBattle || s.turn !== 1) return null;
  const moves = getPulposMoves(s.board, 1);
  if (!moves.length) return null;
  // Prefer attacking or advancing forward (larger y)
  const attacks = moves.filter(m => m.isAttack);
  if (attacks.length && Math.random() < 0.7) {
    const m = attacks[Math.floor(Math.random() * attacks.length)];
    return { type: 'move', fx: m.fx, fy: m.fy, tx: m.tx, ty: m.ty };
  }
  const forward = moves.filter(m => m.ty > m.fy);
  const pool = forward.length ? forward : moves;
  const m = pool[Math.floor(Math.random() * pool.length)];
  return { type: 'move', fx: m.fx, fy: m.fy, tx: m.tx, ty: m.ty };
}

export function pickGuerraRebajasAction(s) {
  if (s.status !== 'playing' || s.turn !== 1) return null;
  const moves = getRebajasMoves(s, 1);
  if (!moves.length) {
    if (s.decks[1].length > 0 && s.hands[1].length < 6) return { type: 'draw' };
    return null;
  }
  // 1. Instant HQ win!
  const hqWin = moves.find(m => m.kind === 'hq');
  if (hqWin) return { type: 'place', handIndex: hqWin.handIndex, nodeId: hqWin.nodeId };

  // 2. Claim a shop region if possible
  for (const reg of REBAJAS_REGIONS) {
    if (s.claimedRegions[reg.id] !== undefined) continue;
    const missing = reg.nodes.filter(nid => !s.board[nid] || s.board[nid].owner !== 1);
    if (missing.length === 1) {
      const m = moves.find(mv => mv.nodeId === missing[0]);
      if (m) return { type: 'place', handIndex: m.handIndex, nodeId: m.nodeId };
    }
  }

  // 3. Draw if hand is low
  if (s.hands[1].length <= 1 && s.decks[1].length > 0 && Math.random() < 0.6) {
    return { type: 'draw' };
  }

  // 4. Prefer empty forward expansion or capturing enemy tile with smallest winning value
  const captures = moves.filter(m => m.kind === 'capture').sort((a, b) => a.val - b.val);
  if (captures.length && Math.random() < 0.65) {
    return { type: 'place', handIndex: captures[0].handIndex, nodeId: captures[0].nodeId };
  }
  const empties = moves.filter(m => m.kind === 'empty');
  if (empties.length) {
    const pick = empties[Math.floor(Math.random() * empties.length)];
    return { type: 'place', handIndex: pick.handIndex, nodeId: pick.nodeId };
  }
  const pick = moves[Math.floor(Math.random() * moves.length)];
  return { type: 'place', handIndex: pick.handIndex, nodeId: pick.nodeId };
}

export function pickBotAction(gameId, state) {
  if (gameId === 'citaSorpresa') return pickCitaSorpresaAction(state);
  if (gameId === 'ito') return pickItoBotAction(state);
  if (gameId === 'nuestroPiso') return pickNuestroPisoAction(state);
  if (gameId === 'ladronesManta') return pickLadronesAction(state);
  if (gameId === 'pulpos') return pickPulposAction(state);
  if (gameId === 'guerraRebajas') return pickGuerraRebajasAction(state);
  return null;
}
