// Cita Sorpresa — Cooperativo de dados en silencio (reglas oficiales tipo Sky Team, cero emojis)
import { escapeHtml, uid } from '../utils.js?v=17';

const OBSTACLE_LABELS = {
  4: ['Llaves perdidas'],
  3: ['Tráfico denso'],
  2: ['Taxi cancelado', 'Pelo rebelde'],
  1: ['Cola en la puerta'],
  0: ['Confirmar mesa'],
};

function rollFour() {
  return Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6));
}

function getStartingPlayer(round) {
  return round % 2 === 1 ? 0 : 1;
}

export function createInitialState() {
  return {
    uid: uid(),
    game: 'citaSorpresa',
    round: 1,
    phase: 'discuss', // discuss | place | won | lost
    distance: 6,
    axis: 0,
    turn: 0,
    coffee: 0,
    rerolls: 1,
    obstacles: [1, 1, 2, 1, 1, 0, 0],
    dice: [rollFour(), rollFour()],
    used: [[false, false, false, false], [false, false, false, false]],
    slots: {
      axisP0: null,
      axisP1: null,
      engP0: null,
      engP1: null,
      coffeeSlots: [false, false, false],
      radioP0: false,
      radioP1: [false, false],
      look: [false, false, false],
      prep: [false, false, false, false],
      calm: [false, false, false],
    },
    roundLog: ['60 min para la reserva: hablad y acordad vuestro plan antes de tirar los dados.'],
    endReason: '',
    localReveal: [false, false],
    showRules: false,
  };
}

export function getBlueMarker(look) {
  return 4 + look.filter(Boolean).length;
}

export function getOrangeMarker(prep) {
  return 8 + prep.filter(Boolean).length;
}

export function getBrakeLevel(calm) {
  if (calm[2]) return 6;
  if (calm[1]) return 4;
  if (calm[0]) return 2;
  return 0;
}

function getNextPrepIndex(prep) {
  return prep.findIndex(v => !v);
}

function getNextCalmIndex(calm) {
  return calm.findIndex(v => !v);
}

function calmRequiredValue(idx) {
  return [2, 4, 6][idx] ?? 99;
}

function checkLookMatch(idx, val) {
  if (idx === 0) return val === 1 || val === 2;
  if (idx === 1) return val === 3 || val === 4;
  if (idx === 2) return val === 5 || val === 6;
  return false;
}

function checkPrepMatch(idx, val) {
  if (idx === 0) return val === 1 || val === 2;
  if (idx === 1) return val === 2 || val === 3;
  if (idx === 2) return val === 4 || val === 5;
  if (idx === 3) return val === 5 || val === 6;
  return false;
}

export function mustPlayMandatoryOnly(s, playerIndex) {
  const unused = s.used[playerIndex].filter(u => !u).length;
  const missingAxis = playerIndex === 0 ? s.slots.axisP0 === null : s.slots.axisP1 === null;
  const missingEng = playerIndex === 0 ? s.slots.engP0 === null : s.slots.engP1 === null;
  const missingCount = (missingAxis ? 1 : 0) + (missingEng ? 1 : 0);
  return unused <= missingCount && missingCount > 0;
}

function clearObstacleAtDistance(s, stepsAhead) {
  const targetDist = s.distance - (stepsAhead - 1);
  if (targetDist < 0 || targetDist >= s.obstacles.length) return false;
  if (s.obstacles[targetDist] > 0) {
    s.obstacles[targetDist] -= 1;
    return targetDist;
  }
  return false;
}

function resolveRound(s) {
  const log = [];
  if (s.slots.axisP0 === null || s.slots.axisP1 === null || s.slots.engP0 === null || s.slots.engP1 === null) {
    s.phase = 'lost';
    s.endReason = 'Faltó cubrir Balance o Ritmo obligatorio en esta ronda.';
    s.roundLog = ['Balance y Ritmo son obligatorios en todas las rondas.'];
    return 'oops';
  }

  const diff = s.slots.axisP1 - s.slots.axisP0;
  s.axis += diff;
  log.push(`Balance (${s.slots.axisP0} vs ${s.slots.axisP1}): ${s.axis === 0 ? 'equilibrado (0)' : (s.axis > 0 ? `+${s.axis} estrés` : `${s.axis} calma excesiva`)}.`);
  if (s.axis <= -3 || s.axis >= 3) {
    s.phase = 'lost';
    s.endReason = 'El estrés se disparó y la noche se descontroló (balance en +-3).';
    s.roundLog = log;
    return 'oops';
  }

  const speed = s.slots.engP0 + s.slots.engP1;
  const blue = getBlueMarker(s.slots.look);
  const orange = getOrangeMarker(s.slots.prep);
  const brakeLvl = getBrakeLevel(s.slots.calm);
  const remainingObs = s.obstacles.reduce((a, b) => a + b, 0);

  if (s.round === 7) {
    if (s.distance > 0) {
      s.phase = 'lost';
      s.endReason = `Llegasteis tarde: faltaban ${s.distance} tramos para el restaurante.`;
      s.roundLog = log;
      return 'oops';
    }
    if (s.axis !== 0) {
      s.phase = 'lost';
      s.endReason = `Balance final en ${s.axis > 0 ? '+' : ''}${s.axis} (tenía que ser 0).`;
      s.roundLog = log;
      return 'oops';
    }
    if (remainingObs > 0) {
      s.phase = 'lost';
      s.endReason = `Quedaban ${remainingObs} imprevisto(s) sin resolver.`;
      s.roundLog = log;
      return 'oops';
    }
    if (s.slots.look.filter(Boolean).length < 3) {
      s.phase = 'lost';
      s.endReason = 'Faltaban detalles del look por completar.';
      s.roundLog = log;
      return 'oops';
    }
    if (s.slots.prep.filter(Boolean).length < 4) {
      s.phase = 'lost';
      s.endReason = 'Faltaban preparativos de la cita por tachar.';
      s.roundLog = log;
      return 'oops';
    }
    if (speed > brakeLvl) {
      s.phase = 'lost';
      s.endReason = `Llegasteis demasiado acelerados: ritmo ${speed} mayor que calma ${brakeLvl}.`;
      s.roundLog = log;
      return 'oops';
    }
    s.phase = 'won';
    s.endReason = `Noche perfecta: llegasteis a tiempo, en calma (${brakeLvl}) y sin imprevistos.`;
    s.roundLog = log;
    return 'win';
  }

  let move = 0;
  if (speed <= blue) move = 0;
  else if (speed <= orange) move = 1;
  else move = 2;

  for (let step = 0; step < move; step++) {
    const nextDist = s.distance - 1;
    if (nextDist < 0) {
      s.phase = 'lost';
      s.endReason = 'Os pasasteis del restaurante por ir demasiado rápido.';
      s.roundLog = log;
      return 'oops';
    }
    if (s.obstacles[s.distance] > 0) {
      s.phase = 'lost';
      s.endReason = `Un imprevisto en el tramo ${s.distance} os frenó en seco.`;
      s.roundLog = log;
      return 'oops';
    }
    s.distance = nextDist;
    if (s.obstacles[s.distance] > 0) {
      s.phase = 'lost';
      s.endReason = `Chocasteis con un imprevisto sin resolver en el tramo ${s.distance}.`;
      s.roundLog = log;
      return 'oops';
    }
  }

  log.push(`Ritmo ${speed} (<= ${blue}: 0 | <= ${orange}: 1 | > ${orange}: 2) -> avanzáis ${move}. Faltan ${s.distance} tramos.`);

  s.round += 1;
  s.phase = 'discuss';
  s.turn = getStartingPlayer(s.round);
  if ((s.round === 3 || s.round === 5) && s.rerolls < 3) {
    s.rerolls += 1;
    log.push('Ganasteis +1 ficha de relanzamiento.');
  }
  s.dice = [rollFour(), rollFour()];
  s.used = [[false, false, false, false], [false, false, false, false]];
  s.slots.axisP0 = null;
  s.slots.axisP1 = null;
  s.slots.engP0 = null;
  s.slots.engP1 = null;
  s.slots.coffeeSlots = [false, false, false];
  s.slots.radioP0 = false;
  s.slots.radioP1 = [false, false];
  s.localReveal = [false, false];
  log.push(`Faltan ${(8 - s.round) * 10} min. Hablad el plan y luego tirad dados.`);
  s.roundLog = log;
  return 'dice';
}

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);

  if (action.type === 'toggleRules') {
    s.showRules = !s.showRules;
    return { state: s, sound: 'click' };
  }

  if (action.type === 'localReveal') {
    if (action.player === 0 || action.player === 1) {
      s.localReveal[action.player] = !s.localReveal[action.player];
    }
    return { state: s, sound: 'flip' };
  }

  if (s.phase === 'won' || s.phase === 'lost') return { state: s };

  if (action.type === 'rollDice' && s.phase === 'discuss') {
    s.phase = 'place';
    s.dice = [rollFour(), rollFour()];
    s.used = [[false, false, false, false], [false, false, false, false]];
    s.localReveal = [false, false];
    s.roundLog = [`Silencio total. Ronda ${s.round} en marcha. Empieza ${s.turn === 0 ? 'Plan' : 'Flow'}.`];
    return { state: s, sound: 'dice' };
  }

  if (s.phase !== 'place') return { state: s };
  if (actorIndex !== s.turn) return { state: s };

  if (action.type === 'coffeeMod') {
    if (s.coffee <= 0) return { state: s };
    const { dieIndex, delta } = action;
    if (dieIndex < 0 || dieIndex > 3 || (delta !== 1 && delta !== -1)) return { state: s };
    if (s.used[actorIndex][dieIndex]) return { state: s };
    const nextVal = s.dice[actorIndex][dieIndex] + delta;
    if (nextVal < 1 || nextVal > 6) return { state: s, toast: 'Un dado no puede pasar de 1 ni de 6.' };
    s.dice[actorIndex][dieIndex] = nextVal;
    s.coffee -= 1;
    s.roundLog = [`Café usado: dado ajustado en ${delta > 0 ? '+1' : '-1'}.`];
    return { state: s, sound: 'gem' };
  }

  if (action.type === 'rerollAllMine') {
    if (s.rerolls <= 0) return { state: s };
    s.used[actorIndex].forEach((u, i) => {
      if (!u) s.dice[actorIndex][i] = 1 + Math.floor(Math.random() * 6);
    });
    s.rerolls -= 1;
    s.roundLog = ['Ficha de relanzamiento usada en secreto.'];
    return { state: s, sound: 'dice' };
  }

  if (action.type === 'place') {
    const { dieIndex, slot } = action;
    if (typeof slot !== 'string' || dieIndex < 0 || dieIndex > 3) return { state: s };
    if (s.used[actorIndex][dieIndex]) return { state: s };

    const mandatoryOnly = mustPlayMandatoryOnly(s, actorIndex);
    if (mandatoryOnly && slot !== 'axis' && slot !== 'engine') {
      return { state: s, toast: 'Debes reservar tus últimos dados para Balance y Ritmo (obligatorios).' };
    }

    const val = s.dice[actorIndex][dieIndex];
    let ok = false;
    let sound = 'place';

    if (slot === 'axis' && actorIndex === 0 && s.slots.axisP0 === null) {
      s.slots.axisP0 = val; ok = true;
    } else if (slot === 'axis' && actorIndex === 1 && s.slots.axisP1 === null) {
      s.slots.axisP1 = val; ok = true;
    } else if (slot === 'engine' && actorIndex === 0 && s.slots.engP0 === null) {
      s.slots.engP0 = val; ok = true;
    } else if (slot === 'engine' && actorIndex === 1 && s.slots.engP1 === null) {
      s.slots.engP1 = val; ok = true;
    } else if (slot === 'coffee') {
      const idx = s.slots.coffeeSlots.findIndex(v => !v);
      if (idx >= 0) {
        s.slots.coffeeSlots[idx] = true;
        if (s.coffee < 3) s.coffee += 1;
        ok = true;
        sound = 'gem';
        s.roundLog = [`+1 ficha de Café (ahora tenéis ${s.coffee}/3).`];
      }
    } else if (slot === 'radio') {
      const canRadio = actorIndex === 0 ? !s.slots.radioP0 : s.slots.radioP1.some(v => !v);
      if (canRadio) {
        if (actorIndex === 0) s.slots.radioP0 = true;
        else {
          const rIdx = s.slots.radioP1.findIndex(v => !v);
          s.slots.radioP1[rIdx] = true;
        }
        const cleared = clearObstacleAtDistance(s, val);
        ok = true;
        sound = cleared !== false ? 'gem' : 'click';
        s.roundLog = [
          cleared !== false
            ? `Imprevisto despejado en el tramo ${cleared}.`
            : `Llamada usada (dado ${val}), sin imprevisto a esa distancia.`
        ];
      }
    } else if (slot.startsWith('look') && actorIndex === 0) {
      const idx = Number(slot.replace('look', ''));
      if (!s.slots.look[idx] && checkLookMatch(idx, val)) {
        s.slots.look[idx] = true;
        ok = true;
        s.roundLog = [`Detalle del look listo (umbral lento: ${getBlueMarker(s.slots.look)}).`];
      }
    } else if (slot === 'prep' && actorIndex === 1) {
      const idx = getNextPrepIndex(s.slots.prep);
      if (idx >= 0 && checkPrepMatch(idx, val)) {
        s.slots.prep[idx] = true;
        ok = true;
        s.roundLog = [`Preparativo ${idx + 1} tachado (umbral rápido: ${getOrangeMarker(s.slots.prep)}).`];
      }
    } else if (slot === 'calm' && actorIndex === 0) {
      const idx = getNextCalmIndex(s.slots.calm);
      if (idx >= 0 && val === calmRequiredValue(idx)) {
        s.slots.calm[idx] = true;
        ok = true;
        s.roundLog = [`Calma activada al nivel ${getBrakeLevel(s.slots.calm)}.`];
      }
    }

    if (!ok) return { state: s };

    s.used[actorIndex][dieIndex] = true;
    const allDone = s.used[0].every(Boolean) && s.used[1].every(Boolean);
    if (allDone) {
      const resSound = resolveRound(s);
      return { state: s, sound: resSound };
    }

    const other = 1 - actorIndex;
    if (!s.used[other].every(Boolean)) s.turn = other;
    return { state: s, sound };
  }

  return { state: s };
}

let uiSelectedDie = null;
let lastGameUid = null;

export function renderGame(container, s, ctx) {
  if (s.uid && s.uid !== lastGameUid) {
    lastGameUid = s.uid;
    uiSelectedDie = null;
  }

  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const active = s.turn;
  const canAct = s.phase === 'place' && (!isOnline || myIndex === active);
  const myVal = uiSelectedDie !== null && !s.used[active][uiSelectedDie]
    ? s.dice[active][uiSelectedDie]
    : null;
  if (myVal === null) uiSelectedDie = null;

  const blue = getBlueMarker(s.slots.look);
  const orange = getOrangeMarker(s.slots.prep);
  const brakeLvl = getBrakeLevel(s.slots.calm);
  const nextPrep = getNextPrepIndex(s.slots.prep);
  const nextCalm = getNextCalmIndex(s.slots.calm);
  const totalObs = s.obstacles.reduce((a, b) => a + b, 0);
  const minsLeft = (8 - s.round) * 10;
  const mandatoryOnly = s.phase === 'place' && mustPlayMandatoryOnly(s, active);

  const canSlot = (slot) => {
    if (!canAct || myVal === null) return false;
    if (mandatoryOnly && slot !== 'axis' && slot !== 'engine') return false;
    const v = myVal;
    if (slot === 'axis') return active === 0 ? s.slots.axisP0 === null : s.slots.axisP1 === null;
    if (slot === 'engine') return active === 0 ? s.slots.engP0 === null : s.slots.engP1 === null;
    if (slot === 'coffee') return s.slots.coffeeSlots.some(x => !x);
    if (slot === 'radio') return active === 0 ? !s.slots.radioP0 : s.slots.radioP1.some(x => !x);
    if (slot.startsWith('look')) {
      const idx = Number(slot.replace('look', ''));
      return active === 0 && !s.slots.look[idx] && checkLookMatch(idx, v);
    }
    if (slot === 'prep') return active === 1 && nextPrep >= 0 && checkPrepMatch(nextPrep, v);
    if (slot === 'calm') return active === 0 && nextCalm >= 0 && v === calmRequiredValue(nextCalm);
    return false;
  };

  const renderTray = (pIdx) => {
    const isMine = isOnline ? pIdx === myIndex : s.localReveal[pIdx];
    const roleLabel = pIdx === 0 ? 'Plan' : 'Flow';
    const isTurn = s.phase === 'place' && s.turn === pIdx;
    return `
      <div class="panel cita-player-panel ${isTurn ? 'cita-turn-glow' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <h3 style="margin:0;">${roleLabel} · ${escapeHtml(names[pIdx])}</h3>
          ${!isOnline && s.phase === 'place' ? `<button class="mini-btn" data-reveal="${pIdx}">${s.localReveal[pIdx] ? 'Ocultar' : 'Ver dados'}</button>` : ''}
        </div>
        <p style="margin:6px 0 0;font-size:0.83rem;color:var(--muted);">
          ${s.phase === 'discuss'
            ? 'Hablad el plan antes de lanzar.'
            : isTurn
              ? (mandatoryOnly ? 'Tu turno: debes cubrir Balance o Ritmo obligatorio.' : 'Tu turno: elige un dado y una casilla.')
              : 'Esperando turno del otro jugador.'}
        </p>
        <div class="dice-tray">
          ${s.dice[pIdx].map((v, i) => {
            const used = s.used[pIdx][i];
            const selected = isTurn && canAct && uiSelectedDie === i && !used;
            if (s.phase === 'discuss') return `<div class="die hidden-die">-</div>`;
            if (!isMine && !used) return `<div class="die hidden-die" title="Dado oculto">?</div>`;
            return `<button type="button" class="die ${pIdx === 0 ? 'p1' : 'p2'} ${used ? 'used' : ''} ${selected ? 'selected' : ''}"
              data-die-p="${pIdx}" data-die-i="${i}" ${(!isTurn || !canAct || used || !isMine) ? 'disabled' : ''}>${v}</button>`;
          }).join('')}
        </div>

        ${isTurn && canAct && isMine ? `
          <div style="margin-top:12px;display:flex;gap:6px;flex-wrap:wrap;">
            ${myVal !== null && s.coffee > 0 ? `
              <button type="button" class="mini-btn" id="btn-coffee-minus" ${myVal <= 1 ? 'disabled' : ''}>Café -1</button>
              <button type="button" class="mini-btn" id="btn-coffee-plus" ${myVal >= 6 ? 'disabled' : ''}>Café +1</button>
            ` : ''}
            ${s.rerolls > 0 ? `
              <button type="button" class="mini-btn" id="btn-reroll-all">Relanzar (${s.rerolls})</button>
            ` : ''}
          </div>
        ` : ''}

        <div style="margin-top:10px;font-size:0.78rem;color:var(--muted);">
          ${pIdx === 0 ? 'Solo Plan: Look (3) y Calma (2, 4, 6).' : 'Solo Flow: Preparativos (4 en orden) y 2 Radios.'}
        </div>
      </div>
    `;
  };

  const lookMeta = [['look0', '1-2', 'Ropa'], ['look1', '3-4', 'Perfume'], ['look2', '5-6', 'Regalo']];
  const prepMeta = [['1-2', 'Reserva'], ['2-3', 'Playlist'], ['4-5', 'Mensaje'], ['5-6', 'Abrigos']];

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-header">
        <div class="game-status-line">
          Ronda <strong>${s.round}/7</strong> · Faltan <strong>${minsLeft} min</strong> · Imprevistos: <strong>${totalObs}</strong> · Café: <strong>${s.coffee}/3</strong> · Relanzar: <strong>${s.rerolls}/3</strong>
        </div>
        <div class="player-chips">
          <button type="button" class="ghost-btn" id="btn-rules-cita">${s.showRules ? 'Ocultar reglas' : 'Reglas rápidas'}</button>
          <button type="button" class="ghost-btn" id="btn-restart-cita">Reiniciar</button>
        </div>
      </div>

      ${s.showRules ? `
        <div class="panel" style="background:var(--terra-soft);">
          <h3 style="margin:0 0 8px;">Reglas oficiales de Cita Sorpresa</h3>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;font-size:0.86rem;line-height:1.45;">
            <div><strong>1. Charla y silencio:</strong> hablad el plan antes de tirar. Después de lanzar los dados, no digáis los números.</div>
            <div><strong>2. Balance y Ritmo:</strong> obligatorios en cada ronda. Balance en +-3 es derrota; en ronda 7 debe acabar en 0.</div>
            <div><strong>3. Imprevistos:</strong> coloca un dado de valor X en Radio para despejar el obstáculo a X tramos.</div>
            <div><strong>4. Para ganar (ronda 7):</strong> llegar al tramo 0 con Balance 0, Look (3/3), Preparativos (4/4), 0 imprevistos y Ritmo &lt;= Calma.</div>
          </div>
        </div>
      ` : ''}

      ${s.phase === 'discuss' ? `
        <div class="end-banner">
          <div>
            <h3>Fase de charla — Ronda ${s.round} (${minsLeft} min)</h3>
            <p>Acordad vuestro plan antes de lanzar. Después, silencio total.</p>
          </div>
          <button class="primary-btn" id="btn-roll-start">Tirar dados en secreto</button>
        </div>
      ` : ''}

      ${s.phase === 'won' ? `
        <div class="end-banner">
          <div>
            <h3>Cita Sorpresa completada</h3>
            <p>${escapeHtml(s.endReason)}</p>
          </div>
          <button class="primary-btn" id="btn-play-again">Otra cita</button>
        </div>
      ` : ''}

      ${s.phase === 'lost' ? `
        <div class="end-banner lose">
          <div>
            <h3>Plan truncado</h3>
            <p>${escapeHtml(s.endReason)}</p>
          </div>
          <button class="primary-btn" id="btn-play-again">Volver a intentarlo</button>
        </div>
      ` : ''}

      <div class="sky-layout">
        ${renderTray(0)}

        <div class="panel cockpit-meter">
          <div>
            <div class="slot-label" style="margin-bottom:6px;">Ruta al restaurante (6 = casa, 0 = mesa reservada)</div>
            <div class="track-row">
              ${[6,5,4,3,2,1,0].map(d => {
                const obs = s.obstacles[d];
                return `
                  <div class="track-cell ${s.distance === d ? 'active' : ''} ${obs > 0 ? 'danger' : ''}" title="${obs > 0 ? (OBSTACLE_LABELS[d] || []).join(', ') : ''}">
                    <div>${d === 0 ? 'META' : d}</div>
                    ${obs > 0 ? `<div style="font-size:0.65rem;">${obs} imp</div>` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div>
            <div class="slot-label" style="margin-bottom:6px;">Balance Elegancia / Estrés (ronda 7 debe ser 0)</div>
            <div class="axis-bar">
              ${[-3,-2,-1,0,1,2,3].map(n => `
                <div class="axis-cell ${n === 0 ? 'center' : ''} ${Math.abs(n) === 3 ? 'crash' : ''} ${s.axis === n ? 'active' : ''}">
                  ${n === 0 ? '0' : (n > 0 ? `+${n}` : n)}
                </div>
              `).join('')}
            </div>
          </div>

          <div class="slot-label" style="text-align:center;">
            Ritmo: &lt;= <strong>${blue}</strong> avanza 0 · ${blue + 1}-${orange} avanza 1 · &gt; <strong>${orange}</strong> avanza 2
          </div>

          <div class="slot-grid">
            <button type="button" class="cockpit-slot ${s.slots.axisP0 !== null && s.slots.axisP1 !== null ? 'filled' : ''} ${canSlot('axis') ? 'can-place' : ''}" data-slot="axis">
              <span class="slot-label">Balance (Obligatorio)</span>
              <strong>${s.slots.axisP0 !== null ? s.slots.axisP0 : '-'} / ${s.slots.axisP1 !== null ? s.slots.axisP1 : '-'}</strong>
            </button>
            <button type="button" class="cockpit-slot ${s.slots.engP0 !== null && s.slots.engP1 !== null ? 'filled' : ''} ${canSlot('engine') ? 'can-place' : ''}" data-slot="engine">
              <span class="slot-label">Ritmo (Obligatorio)</span>
              <strong>${s.slots.engP0 !== null ? s.slots.engP0 : '-'} + ${s.slots.engP1 !== null ? s.slots.engP1 : '-'}</strong>
            </button>
            <button type="button" class="cockpit-slot ${canSlot('coffee') ? 'can-place' : ''}" data-slot="coffee">
              <span class="slot-label">Café (+1 / -1)</span>
              <strong>${s.coffee}/3 (${s.slots.coffeeSlots.filter(x => !x).length} libres)</strong>
            </button>
            <button type="button" class="cockpit-slot ${canSlot('radio') ? 'can-place' : ''}" data-slot="radio">
              <span class="slot-label">Despejar imprevisto</span>
              <strong>${myVal !== null ? `Tramo ${Math.max(0, s.distance - (myVal - 1))}` : 'Dado X'}</strong>
            </button>
          </div>

          <div>
            <div class="slot-label" style="margin-bottom:6px;">Look perfecto · Plan (${s.slots.look.filter(Boolean).length}/3)</div>
            <div class="track-row">
              ${lookMeta.map(([k, rng, lbl], i) => `
                <button type="button" class="cockpit-slot ${s.slots.look[i] ? 'filled' : ''} ${canSlot(k) ? 'can-place' : ''}" style="min-height:56px;flex:1;" data-slot="${k}">
                  <span class="slot-label">${lbl} (${rng})</span>
                  <strong>${s.slots.look[i] ? 'OK' : '-'}</strong>
                </button>
              `).join('')}
            </div>
          </div>

          <div>
            <div class="slot-label" style="margin-bottom:6px;">Preparativos en orden · Flow (${s.slots.prep.filter(Boolean).length}/4)</div>
            <div class="track-row">
              ${prepMeta.map(([rng, lbl], i) => {
                const isNext = i === nextPrep;
                return `
                  <button type="button" class="cockpit-slot ${s.slots.prep[i] ? 'filled' : ''} ${isNext && canSlot('prep') ? 'can-place' : ''}" style="min-height:56px;flex:1;" data-slot="${isNext ? 'prep' : ''}">
                    <span class="slot-label">${lbl} (${rng})</span>
                    <strong>${s.slots.prep[i] ? 'OK' : isNext ? 'Sig' : 'Bloq'}</strong>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div>
            <div class="slot-label" style="margin-bottom:6px;">Calma final en orden · Plan (Nivel ${brakeLvl}/6)</div>
            <div class="track-row">
              ${[2, 4, 6].map((req, i) => {
                const isNext = i === nextCalm;
                return `
                  <button type="button" class="cockpit-slot ${s.slots.calm[i] ? 'filled' : ''} ${isNext && canSlot('calm') ? 'can-place' : ''}" style="min-height:56px;flex:1;" data-slot="${isNext ? 'calm' : ''}">
                    <span class="slot-label">Exacto ${req}</span>
                    <strong>${s.slots.calm[i] ? 'OK' : isNext ? 'Sig' : 'Bloq'}</strong>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="cockpit-log">
            ${s.roundLog.map(l => `<div>${escapeHtml(l)}</div>`).join('')}
          </div>
        </div>

        ${renderTray(1)}
      </div>
    </div>
  `;

  container.querySelector('#btn-rules-cita')?.addEventListener('click', () => dispatch({ type: 'toggleRules' }));
  container.querySelector('#btn-restart-cita')?.addEventListener('click', () => { uiSelectedDie = null; restart(); });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => { uiSelectedDie = null; restart(); });
  container.querySelector('#btn-roll-start')?.addEventListener('click', () => dispatch({ type: 'rollDice' }));

  container.querySelectorAll('[data-reveal]').forEach(btn => {
    btn.addEventListener('click', () => dispatch({ type: 'localReveal', player: Number(btn.dataset.reveal) }));
  });

  container.querySelectorAll('[data-die-i]').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.dieI);
      uiSelectedDie = uiSelectedDie === i ? null : i;
      renderGame(container, s, ctx);
    });
  });

  container.querySelector('#btn-coffee-minus')?.addEventListener('click', () => {
    if (uiSelectedDie === null) return;
    dispatch({ type: 'coffeeMod', dieIndex: uiSelectedDie, delta: -1 });
  });
  container.querySelector('#btn-coffee-plus')?.addEventListener('click', () => {
    if (uiSelectedDie === null) return;
    dispatch({ type: 'coffeeMod', dieIndex: uiSelectedDie, delta: 1 });
  });
  container.querySelector('#btn-reroll-all')?.addEventListener('click', () => {
    uiSelectedDie = null;
    dispatch({ type: 'rerollAllMine' });
  });

  container.querySelectorAll('[data-slot]').forEach(btn => {
    btn.addEventListener('click', () => {
      const slot = btn.dataset.slot;
      if (!slot || uiSelectedDie === null || !canSlot(slot)) return;
      const d = uiSelectedDie;
      uiSelectedDie = null;
      dispatch({ type: 'place', dieIndex: d, slot });
    });
  });
}
