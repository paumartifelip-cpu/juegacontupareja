// Aterrizaje Ciego — Cooperativo de dados sin hablar (inspirado en Sky Team)

function rollFour() {
  return Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6));
}

export function createInitialState() {
  return {
    game: 'skyTeam',
    round: 1, // 1..7
    distance: 6, // 6 = lejos, 0 = aeropuerto
    axis: 0, // -3..+3 (crash at -3 or +3)
    turn: 0, // 0 piloto, 1 copiloto
    coffee: 1, // reroll tokens shared (max 3)
    dice: [rollFour(), rollFour()],
    used: [[false, false, false, false], [false, false, false, false]],
    selectedDie: null, // local UI or synced? kept in local view
    slots: {
      axisP0: null,
      axisP1: null,
      engP0: null,
      engP1: null,
      gear: [false, false, false], // needs [1-2], [3-4], [5-6]
      flaps: [false, false, false, false], // needs [1-2], [2-3], [4-5], [5-6]
      brakes: [false, false, false], // needs 2, 4, 6
      radioUsed: false,
    },
    roundLog: ['Ronda 1: ¡Poned el avión en ruta sin chivar los números!'],
    status: 'playing', // playing | won | lost
    endReason: '',
    localReveal: [false, false],
  };
}

function getRoundSpeedThresholds(flapsCount) {
  // Base blue/orange markers simplified and intuitive
  const slow = 4 + flapsCount; // need <= slow to move 1, else 2
  const fast = 8 + flapsCount; // need > fast to move 3
  return { slow, fast };
}

function computeBrakeLevel(brakes) {
  let lvl = 0;
  if (brakes[0]) lvl += 2;
  if (brakes[1]) lvl += 4;
  if (brakes[2]) lvl += 6;
  return lvl;
}

function checkRoundComplete(s) {
  const allP0 = s.used[0].every(Boolean);
  const allP1 = s.used[1].every(Boolean);
  return allP0 && allP1;
}

function resolveRound(s) {
  const log = [];
  // 1. Axis tilt
  const diff = (s.slots.axisP1 ?? 0) - (s.slots.axisP0 ?? 0);
  s.axis += diff;
  log.push(`Eje ajustado (${s.slots.axisP0} vs ${s.slots.axisP1}) → inclinación ${s.axis >= 0 ? '+' : ''}${s.axis}.`);
  if (s.axis <= -3 || s.axis >= 3) {
    s.status = 'lost';
    s.endReason = '¡El avión se ha inclinado demasiado y ha perdido estabilidad!';
    s.roundLog = log;
    return 'oops';
  }

  // 2. Engines / Speed
  const speed = (s.slots.engP0 ?? 0) + (s.slots.engP1 ?? 0);
  const flapsDone = s.slots.flaps.filter(Boolean).length;
  const gearDone = s.slots.gear.filter(Boolean).length;
  const brakesLvl = computeBrakeLevel(s.slots.brakes);

  if (s.round === 7) {
    // Final landing round!
    if (s.distance > 0) {
      s.status = 'lost';
      s.endReason = `No llegasteis al aeropuerto (faltaban ${s.distance} pasos).`;
      s.roundLog = log;
      return 'oops';
    }
    if (s.axis !== 0) {
      s.status = 'lost';
      s.endReason = `El avión tocó pista torcido (eje en ${s.axis > 0 ? '+' : ''}${s.axis}).`;
      s.roundLog = log;
      return 'oops';
    }
    if (gearDone < 3) {
      s.status = 'lost';
      s.endReason = '¡Faltaba desplegar el tren de aterrizaje!';
      s.roundLog = log;
      return 'oops';
    }
    if (flapsDone < 4) {
      s.status = 'lost';
      s.endReason = '¡No desplegasteis todos los flaps a tiempo!';
      s.roundLog = log;
      return 'oops';
    }
    if (speed > brakesLvl) {
      s.status = 'lost';
      s.endReason = `¡Demasiado rápido al frenar! Velocidad ${speed} > frenos ${brakesLvl}.`;
      s.roundLog = log;
      return 'oops';
    }
    s.status = 'won';
    s.endReason = `¡Aterrizaje perfecto en pista! Velocidad ${speed} frenada con nivel ${brakesLvl}.`;
    s.roundLog = log;
    return 'win';
  }

  const { slow, fast } = getRoundSpeedThresholds(flapsDone);
  let move = 0;
  if (speed <= slow) move = 0;
  else if (speed <= fast) move = 1;
  else move = 2;

  s.distance = Math.max(0, s.distance - move);
  log.push(`Motores: ${speed} (flaps: ${flapsDone}) → avanzáis ${move}. Distancia: ${s.distance}.`);

  // Next round
  s.round += 1;
  s.dice = [rollFour(), rollFour()];
  s.used = [[false, false, false, false], [false, false, false, false]];
  s.slots.axisP0 = null;
  s.slots.axisP1 = null;
  s.slots.engP0 = null;
  s.slots.engP1 = null;
  s.slots.radioUsed = false;
  s.turn = s.round % 2 === 1 ? 0 : 1;
  s.localReveal = [false, false];
  log.push(`Ronda ${s.round}: ¡Nuevos dados lanzados! Empieza ${s.turn === 0 ? 'Piloto' : 'Copiloto'}.`);
  s.roundLog = log;
  return 'dice';
}

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);

  if (action.type === 'localReveal') {
    s.localReveal[action.player] = !s.localReveal[action.player];
    return { state: s, sound: 'flip' };
  }

  if (s.status !== 'playing') return { state: s };

  if (action.type === 'reroll') {
    if (s.coffee <= 0) return { state: s };
    if (actorIndex !== s.turn) return { state: s };
    const idx = action.dieIndex;
    if (s.used[actorIndex][idx]) return { state: s };
    s.coffee -= 1;
    s.dice[actorIndex][idx] = 1 + Math.floor(Math.random() * 6);
    s.roundLog = [`☕ Café usado: dado relanzado en secreto.`];
    return { state: s, sound: 'dice' };
  }

  if (action.type === 'place') {
    if (actorIndex !== s.turn) return { state: s };
    const { dieIndex, slot } = action;
    if (s.used[actorIndex][dieIndex]) return { state: s };
    const val = s.dice[actorIndex][dieIndex];

    let placed = false;
    if (slot === 'axis' && actorIndex === 0 && s.slots.axisP0 === null) {
      s.slots.axisP0 = val; placed = true;
    } else if (slot === 'axis' && actorIndex === 1 && s.slots.axisP1 === null) {
      s.slots.axisP1 = val; placed = true;
    } else if (slot === 'engine' && actorIndex === 0 && s.slots.engP0 === null) {
      s.slots.engP0 = val; placed = true;
    } else if (slot === 'engine' && actorIndex === 1 && s.slots.engP1 === null) {
      s.slots.engP1 = val; placed = true;
    } else if (slot === 'coffee' && s.coffee < 3) {
      s.coffee += 1; placed = true;
      s.roundLog = [`☕ ${actorIndex === 0 ? 'Piloto' : 'Copiloto'} preparó un café (ficha de relanzar).`];
    } else if (slot === 'gear0' && actorIndex === 0 && !s.slots.gear[0] && (val === 1 || val === 2)) {
      s.slots.gear[0] = true; placed = true;
    } else if (slot === 'gear1' && actorIndex === 0 && !s.slots.gear[1] && (val === 3 || val === 4)) {
      s.slots.gear[1] = true; placed = true;
    } else if (slot === 'gear2' && actorIndex === 0 && !s.slots.gear[2] && (val === 5 || val === 6)) {
      s.slots.gear[2] = true; placed = true;
    } else if (slot === 'flap0' && actorIndex === 1 && !s.slots.flaps[0] && (val === 1 || val === 2)) {
      s.slots.flaps[0] = true; placed = true;
    } else if (slot === 'flap1' && actorIndex === 1 && !s.slots.flaps[1] && (val === 2 || val === 3)) {
      s.slots.flaps[1] = true; placed = true;
    } else if (slot === 'flap2' && actorIndex === 1 && !s.slots.flaps[2] && (val === 4 || val === 5)) {
      s.slots.flaps[2] = true; placed = true;
    } else if (slot === 'flap3' && actorIndex === 1 && !s.slots.flaps[3] && (val === 5 || val === 6)) {
      s.slots.flaps[3] = true; placed = true;
    } else if (slot === 'brake0' && actorIndex === 0 && !s.slots.brakes[0] && val >= 2) {
      s.slots.brakes[0] = true; placed = true;
    } else if (slot === 'brake1' && actorIndex === 0 && !s.slots.brakes[1] && val >= 4) {
      s.slots.brakes[1] = true; placed = true;
    } else if (slot === 'brake2' && actorIndex === 0 && !s.slots.brakes[2] && val >= 6) {
      s.slots.brakes[2] = true; placed = true;
    } else if (slot === 'radio' && !s.slots.radioUsed) {
      s.slots.radioUsed = true; placed = true;
      s.roundLog = [`📡 Radio activada: podéis daros una pista breve (sin decir el número exacto).`];
    }

    if (!placed) return { state: s };

    s.used[actorIndex][dieIndex] = true;
    if (checkRoundComplete(s)) {
      const sound = resolveRound(s);
      return { state: s, sound };
    }

    // Switch turn if other still has dice
    const other = 1 - actorIndex;
    if (!s.used[other].every(Boolean)) {
      s.turn = other;
    }
    return { state: s, sound: 'place' };
  }

  return { state: s };
}

let uiSelectedDie = null;

export function renderGame(container, s, ctx) {
  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const active = s.turn;
  const canControlActive = !isOnline || myIndex === active;
  const myVal = uiSelectedDie !== null && !s.used[active][uiSelectedDie]
    ? s.dice[active][uiSelectedDie]
    : null;
  if (myVal === null) uiSelectedDie = null;

  const flapsDone = s.slots.flaps.filter(Boolean).length;
  const gearDone = s.slots.gear.filter(Boolean).length;
  const brakesLvl = computeBrakeLevel(s.slots.brakes);
  const { slow, fast } = getRoundSpeedThresholds(flapsDone);

  const canSlot = (slot) => {
    if (s.status !== 'playing' || !canControlActive || myVal === null) return false;
    const v = myVal;
    if (slot === 'axis') return active === 0 ? s.slots.axisP0 === null : s.slots.axisP1 === null;
    if (slot === 'engine') return active === 0 ? s.slots.engP0 === null : s.slots.engP1 === null;
    if (slot === 'coffee') return s.coffee < 3;
    if (slot === 'radio') return !s.slots.radioUsed;
    if (slot === 'gear0') return active === 0 && !s.slots.gear[0] && (v === 1 || v === 2);
    if (slot === 'gear1') return active === 0 && !s.slots.gear[1] && (v === 3 || v === 4);
    if (slot === 'gear2') return active === 0 && !s.slots.gear[2] && (v === 5 || v === 6);
    if (slot === 'flap0') return active === 1 && !s.slots.flaps[0] && (v === 1 || v === 2);
    if (slot === 'flap1') return active === 1 && !s.slots.flaps[1] && (v === 2 || v === 3);
    if (slot === 'flap2') return active === 1 && !s.slots.flaps[2] && (v === 4 || v === 5);
    if (slot === 'flap3') return active === 1 && !s.slots.flaps[3] && (v === 5 || v === 6);
    if (slot === 'brake0') return active === 0 && !s.slots.brakes[0] && v >= 2;
    if (slot === 'brake1') return active === 0 && !s.slots.brakes[1] && v >= 4;
    if (slot === 'brake2') return active === 0 && !s.slots.brakes[2] && v >= 6;
    return false;
  };

  const dieFace = (v) => ['','⚀','⚁','⚂','⚃','⚄','⚅'][v] || v;

  const renderTray = (pIdx) => {
    const isMine = isOnline ? pIdx === myIndex : s.localReveal[pIdx];
    const roleLabel = pIdx === 0 ? 'Piloto' : 'Copiloto';
    const isTurn = s.turn === pIdx && s.status === 'playing';
    return `
      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <h3 style="margin:0;">${pIdx === 0 ? '🧑‍✈️' : '👩‍✈️'} ${roleLabel} · ${names[pIdx]}</h3>
          ${!isOnline ? `<button class="mini-btn" data-reveal="${pIdx}">${s.localReveal[pIdx] ? 'Ocultar' : 'Ver dados'}</button>` : ''}
        </div>
        <p style="margin:6px 0 0;font-size:0.84rem;color:var(--muted);">
          ${isTurn ? 'Tu turno: elige un dado y colócalo en la cabina.' : 'Esperando al otro jugador...'}
        </p>
        <div class="dice-tray">
          ${s.dice[pIdx].map((v, i) => {
            const used = s.used[pIdx][i];
            const selected = isTurn && canControlActive && uiSelectedDie === i && !used;
            if (!isMine && !used) {
              return `<div class="die hidden-die" title="Dado oculto">?</div>`;
            }
            return `<button type="button" class="die ${pIdx === 0 ? 'p1' : 'p2'} ${used ? 'used' : ''} ${selected ? 'selected' : ''}"
              data-die-p="${pIdx}" data-die-i="${i}" ${(!isTurn || !canControlActive || used || !isMine) ? 'disabled' : ''}>
              ${dieFace(v)}
            </button>`;
          }).join('')}
        </div>
        ${isTurn && canControlActive && myVal !== null && s.coffee > 0 && isMine ? `
          <div style="margin-top:12px;">
            <button class="secondary-btn" style="padding:8px 12px;font-size:0.82rem;" id="btn-reroll">
              ☕ Gastar café y relanzar este dado (${s.coffee})
            </button>
          </div>
        ` : ''}
      </div>
    `;
  };

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-header">
        <div>
          <h2>✈️ Aterrizaje Ciego</h2>
          <div class="game-status-line">
            Ronda <strong>${s.round}/7</strong> · Distancia al aeropuerto: <strong>${s.distance}</strong> · ☕ Cafés: <strong>${s.coffee}/3</strong>
          </div>
        </div>
        <div class="player-chips">
          <div class="player-chip ${s.turn === 0 && s.status === 'playing' ? 'active' : ''}">
            <span class="player-dot" style="background:var(--p1)"></span> Piloto: ${names[0]}
          </div>
          <div class="player-chip ${s.turn === 1 && s.status === 'playing' ? 'active' : ''}">
            <span class="player-dot" style="background:var(--p2)"></span> Copiloto: ${names[1]}
          </div>
          <button class="ghost-btn" id="btn-restart-sky">Reiniciar</button>
        </div>
      </div>

      ${s.status !== 'playing' ? `
        <div class="end-banner ${s.status === 'lost' ? 'lose' : ''}">
          <div>
            <h3>${s.status === 'won' ? '🎉 ¡Aterrizaje Legendario!' : '💥 ¡Nos salimos de pista!'}</h3>
            <p style="margin:0;color:var(--muted);">${s.endReason}</p>
          </div>
          <button class="primary-btn" id="btn-play-again">Jugar otro vuelo</button>
        </div>
      ` : ''}

      <div class="sky-layout">
        ${renderTray(0)}

        <div class="panel cockpit-meter">
          <div>
            <div class="slot-label" style="margin-bottom:6px;">Inclinación del avión (en ronda 7 debe ser 0)</div>
            <div class="axis-bar">
              ${[-3,-2,-1,0,1,2,3].map(n => `
                <div class="axis-cell ${n === 0 ? 'center' : ''} ${Math.abs(n) === 3 ? 'crash' : ''} ${s.axis === n ? 'active' : ''}">
                  ${n === 0 ? '0' : (n > 0 ? '+'+n : n)}
                </div>
              `).join('')}
            </div>
          </div>

          <div>
            <div class="slot-label" style="margin-bottom:6px;">Aproximación · Motores: ≤${slow} avanza 0 | ${slow+1}-${fast} avanza 1 | &gt;${fast} avanza 2</div>
            <div class="track-row">
              ${[6,5,4,3,2,1,0].map(d => `
                <div class="track-cell ${s.distance === d ? 'active' : ''}">
                  ${d === 0 ? '🛬' : d}
                </div>
              `).join('')}
            </div>
          </div>

          <div class="slot-grid">
            <button type="button" class="cockpit-slot ${s.slots.axisP0 !== null || s.slots.axisP1 !== null ? 'filled' : ''} ${canSlot('axis') ? 'can-place' : ''}" data-slot="axis">
              <span class="slot-label">⚖️ Eje (Ambos)</span>
              <strong>${s.slots.axisP0 !== null ? dieFace(s.slots.axisP0) : '–'} / ${s.slots.axisP1 !== null ? dieFace(s.slots.axisP1) : '–'}</strong>
            </button>
            <button type="button" class="cockpit-slot ${s.slots.engP0 !== null || s.slots.engP1 !== null ? 'filled' : ''} ${canSlot('engine') ? 'can-place' : ''}" data-slot="engine">
              <span class="slot-label">🚀 Motores (Ambos)</span>
              <strong>${s.slots.engP0 !== null ? dieFace(s.slots.engP0) : '–'} + ${s.slots.engP1 !== null ? dieFace(s.slots.engP1) : '–'}</strong>
            </button>
            <button type="button" class="cockpit-slot ${canSlot('coffee') ? 'can-place' : ''}" data-slot="coffee">
              <span class="slot-label">☕ Café (+1 relanzar)</span>
              <strong>${s.coffee}/3</strong>
            </button>
            <button type="button" class="cockpit-slot ${s.slots.radioUsed ? 'filled' : ''} ${canSlot('radio') ? 'can-place' : ''}" data-slot="radio">
              <span class="slot-label">📡 Radio (1 pista)</span>
              <strong>${s.slots.radioUsed ? 'Usada' : 'Libre'}</strong>
            </button>
          </div>

          <div>
            <div class="slot-label" style="margin-bottom:6px;">Tren de aterrizaje · Piloto (${gearDone}/3)</div>
            <div class="track-row">
              ${[['gear0','1-2'],['gear1','3-4'],['gear2','5-6']].map(([k,lbl],i) => `
                <button type="button" class="cockpit-slot ${s.slots.gear[i] ? 'filled' : ''} ${canSlot(k) ? 'can-place' : ''}" style="min-height:54px;flex:1;" data-slot="${k}">
                  <span class="slot-label">🛞 ${lbl}</span>
                  <strong>${s.slots.gear[i] ? '✅' : '○'}</strong>
                </button>
              `).join('')}
            </div>
          </div>

          <div>
            <div class="slot-label" style="margin-bottom:6px;">Flaps · Copiloto (${flapsDone}/4)</div>
            <div class="track-row">
              ${[['flap0','1-2'],['flap1','2-3'],['flap2','4-5'],['flap3','5-6']].map(([k,lbl],i) => `
                <button type="button" class="cockpit-slot ${s.slots.flaps[i] ? 'filled' : ''} ${canSlot(k) ? 'can-place' : ''}" style="min-height:54px;flex:1;" data-slot="${k}">
                  <span class="slot-label">🪽 ${lbl}</span>
                  <strong>${s.slots.flaps[i] ? '✅' : '○'}</strong>
                </button>
              `).join('')}
            </div>
          </div>

          <div>
            <div class="slot-label" style="margin-bottom:6px;">Frenos · Piloto (Nivel actual: ${brakesLvl})</div>
            <div class="track-row">
              ${[['brake0','≥2'],['brake1','≥4'],['brake2','≥6']].map(([k,lbl],i) => `
                <button type="button" class="cockpit-slot ${s.slots.brakes[i] ? 'filled' : ''} ${canSlot(k) ? 'can-place' : ''}" style="min-height:54px;flex:1;" data-slot="${k}">
                  <span class="slot-label">🛑 ${lbl}</span>
                  <strong>${s.slots.brakes[i] ? '✅' : '○'}</strong>
                </button>
              `).join('')}
            </div>
          </div>

          <div style="font-size:0.84rem;color:var(--muted);line-height:1.5;background:rgba(0,0,0,0.22);padding:10px 12px;border-radius:12px;">
            ${s.roundLog.map(l => `<div>• ${l}</div>`).join('')}
          </div>
        </div>

        ${renderTray(1)}
      </div>
    </div>
  `;

  container.querySelector('#btn-restart-sky')?.addEventListener('click', restart);
  container.querySelector('#btn-play-again')?.addEventListener('click', restart);

  container.querySelectorAll('[data-reveal]').forEach(btn => {
    btn.addEventListener('click', () => {
      dispatch({ type: 'localReveal', player: Number(btn.dataset.reveal) });
    });
  });

  container.querySelectorAll('[data-die-i]').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.dieI);
      uiSelectedDie = uiSelectedDie === i ? null : i;
      renderGame(container, s, ctx);
    });
  });

  container.querySelector('#btn-reroll')?.addEventListener('click', () => {
    if (uiSelectedDie === null) return;
    dispatch({ type: 'reroll', dieIndex: uiSelectedDie });
  });

  container.querySelectorAll('[data-slot]').forEach(btn => {
    btn.addEventListener('click', () => {
      const slot = btn.dataset.slot;
      if (uiSelectedDie === null || !canSlot(slot)) return;
      const d = uiSelectedDie;
      uiSelectedDie = null;
      dispatch({ type: 'place', dieIndex: d, slot });
    });
  });
}
