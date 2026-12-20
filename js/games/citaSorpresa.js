// Cita Sorpresa — Cooperativo de dados en silencio (reglas oficiales tipo Sky Team, cero emojis)
import { restartButton, endCard, mesaButton, linkButton } from '../mesa.js';
import { escapeHtml, uid } from '../utils.js';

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
    s.endReason = 'El estrés se disparó y la noche se descontroló (balance en ±3).';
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
  log.push(`Faltan ${(7 - s.round) * 10} min. Hablad el plan y luego tirad dados.`);
  s.roundLog = log;
  return 'dice';
}

const isDieIndex = (i) => Number.isInteger(i) && i >= 0 && i <= 3;

export const getActor = (s) => s.turn;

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
    if (!isDieIndex(dieIndex) || (delta !== 1 && delta !== -1)) return { state: s };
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
    if (typeof slot !== 'string' || !isDieIndex(dieIndex)) return { state: s };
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
    s.localReveal = [false, false]; // en el mismo dispositivo, los dados se tapan al pasar el turno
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

const icon = (name) => `<img src="assets/arte/cita/${name}.webp" alt="" />`;
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const pips = (v) => PIPS[v].map(n => `<i style="grid-area:${Math.ceil(n / 3)}/${(n - 1) % 3 + 1};"></i>`).join('');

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

  const viewer = isOnline ? myIndex : active;
  const box = (slot, cls, value, label, owner) => `
    <button type="button" class="ct-box ${cls} ${value === null && canSlot(slot) && owner === `o${active}` ? 'is-open' : ''}" data-slot="${slot}">
      ${value !== null ? `<span class="ct-die ${owner}">${pips(value)}</span>` : ''}${label ? `<small>${label}</small>` : ''}
    </button>`;
  const extra = (slot, cls, art, label) => `
    <button type="button" class="ct-item ${cls} ${canSlot(slot) ? 'is-open' : ''}" data-slot="${slot}">${art}<small>${label}</small></button>`;
  const goal = (slot, art, need, done, open) => `
    <button type="button" class="ct-item ${done ? 'is-done' : ''} ${open ? 'is-open' : ''}" data-slot="${slot}" title="${need}">${icon(art)}<small>${done ? 'Listo' : need}</small></button>`;
  // Plan pone el look y la calma; Flow, los preparativos
  const goals = (p) => p === 0
    ? [['ropa', '1 o 2'], ['perfume', '3 o 4'], ['regalo', '5 o 6']].map(([art, need], i) => goal(`look${i}`, art, need, s.slots.look[i], canSlot(`look${i}`))).join('')
      + [2, 4, 6].map((need, i) => goal(i === nextCalm ? 'calm' : '', 'calma', `un ${need}`, s.slots.calm[i], i === nextCalm && canSlot('calm'))).join('')
    : [['reserva', '1 o 2'], ['playlist', '2 o 3'], ['mensaje', '4 o 5'], ['abrigos', '5 o 6']].map(([art, need], i) =>
      goal(i === nextPrep ? 'prep' : '', art, need, s.slots.prep[i], i === nextPrep && canSlot('prep'))).join('');

  container.innerHTML = `
    <div class="mesa">
      ${restartButton('btn-restart-cita')}
      <div class="ct-round">Ronda ${s.round} de 7</div>

      <div class="ct-road">
        ${[6, 5, 4, 3, 2, 1, 0].map(d => `<div class="${s.distance === d ? 'is-here' : ''}" title="${(s.obstacles[d] && OBSTACLE_LABELS[d] || []).join(', ')}">
          ${s.distance === d ? icon('taxi') : ''}${s.obstacles[d] ? `<span>${icon('imprevisto').repeat(s.obstacles[d])}</span>` : ''}</div>`).join('')}
      </div>

      <div class="ct-gauge" title="Equilibrio: si llega al extremo, perdéis"><i style="rotate:${s.axis * 26}deg;"></i></div>
      ${box('axis', 'ct-axis0', s.slots.axisP0, 'Equilibrio', 'o0')}
      ${box('axis', 'ct-axis1', s.slots.axisP1, '', 'o1')}
      ${box('engine', 'ct-eng0', s.slots.engP0, 'Ritmo', 'o0')}
      ${box('engine', 'ct-eng1', s.slots.engP1, '', 'o1')}
      <p class="ct-note">Entre los dos: hasta ${blue} no avanza,<br />de ${blue + 1} a ${orange} avanza 1, más avanza 2</p>
      ${extra('coffee', 'ct-coffee', icon('cafe'), `Café ${s.coffee}/3`)}
      ${extra('radio', 'ct-radio', icon('imprevisto'), myVal !== null && canSlot('radio') ? (s.distance - (myVal - 1) >= 0 ? 'Quita esta nube' : 'Sin efecto') : 'Quitar nube')}

      <div class="ct-goals">${goals(viewer)}</div>

      ${[viewer, 1 - viewer].map((p, i) => `
        <div class="ct-name ${i ? 'is-mate' : 'is-me'} ${s.phase === 'place' && s.turn === p ? 'is-turn' : ''}">${escapeHtml(names[p])}</div>
        <div class="ct-dice ${i ? 'is-mate' : 'is-me'}">${s.dice[p].map((v, d) => {
          const used = s.used[p][d];
          const mineToSee = isOnline ? p === myIndex : s.localReveal[p];
          if (s.phase === 'discuss' || (!mineToSee && !used)) return `<span class="ct-die o${p} is-hidden">?</span>`;
          const usable = s.turn === p && canAct && !used && mineToSee;
          return `<button type="button" class="ct-die o${p} ${used ? 'is-used' : ''} ${usable && uiSelectedDie === d ? 'is-on' : ''}" data-die-p="${p}" data-die-i="${d}" ${usable ? '' : 'disabled'} aria-label="${v}">${pips(v)}</button>`;
        }).join('')}</div>`).join('')}
      <div class="ct-mate-goals">${goals(1 - viewer)}</div>

      <div class="ct-action">
        ${s.phase === 'discuss' ? `
          <p class="mesa-hint">${s.round === 1 ? 'Hablad el plan. Después, silencio' : escapeHtml(s.roundLog[s.roundLog.length - 1] || 'Hablad el plan')}</p>
          ${mesaButton('btn-roll-start', 'Tirar')}
        ` : s.phase === 'place' ? `
          <p class="mesa-hint">${!canAct ? `Juega ${escapeHtml(names[active])}` : myVal !== null ? 'Ponlo en un sitio iluminado' : mandatoryOnly ? 'Te falta Equilibrio o Ritmo' : 'Elige un dado'}</p>
          <div>
            ${!isOnline ? `<button type="button" class="mesa-link" data-reveal="${active}">${s.localReveal[active] ? 'Tapar dados' : 'Ver mis dados'}</button>` : ''}
            ${canAct && myVal !== null && s.coffee > 0 ? `${linkButton('btn-coffee-minus', 'Café −1', myVal > 1)}${linkButton('btn-coffee-plus', 'Café +1', myVal < 6)}` : ''}
            ${canAct && myVal === null && s.rerolls > 0 && (isOnline || s.localReveal[active]) ? linkButton('btn-reroll-all', 'Volver a tirar') : ''}
          </div>` : ''}
      </div>

      ${s.phase === 'won' ? endCard('¡Cita conseguida!', [escapeHtml(s.endReason)], 'btn-play-again', 'Otra cita') : ''}
      ${s.phase === 'lost' ? endCard('No ha podido ser', [escapeHtml(s.endReason)], 'btn-play-again', 'Otra vez') : ''}
    </div>
  `;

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
