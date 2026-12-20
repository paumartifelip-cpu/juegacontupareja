// Mentes en Sintonía — Cooperativo de intuición y escalas (inspirado en Ito)

const THEMES = [
  { t: 'Cosas que llevarías a una isla desierta', lo: 'Inútil total', hi: 'Te salva la vida' },
  { t: 'Excusas para llegar tarde a una cita', lo: 'Cero creíble', hi: 'Irrefutable' },
  { t: 'Planes para un domingo lluvioso en pareja', lo: 'Aburridísimo', hi: 'Planazo de 10' },
  { t: 'Qué tan grave es dejar en visto', lo: 'Da igual', hi: 'Drama nivel novela' },
  { t: 'Superpoderes que querrías tener', lo: 'Cutre pero gracioso', hi: 'Romperías el mundo' },
  { t: 'Comidas que mejoran cualquier mal día', lo: 'Meh', hi: 'Abrazo al alma' },
  { t: 'Destinos para hacer una escapada de 3 días', lo: 'Paso', hi: 'Maletas hechas ya' },
  { t: 'Cosas que dan más vergüenza ajena', lo: 'Ni se nota', hi: 'Trágame tierra' },
  { t: 'Regalos improvisados de cumpleaños', lo: 'Desastre', hi: 'Lágrimas de emoción' },
  { t: 'Canciones para cantar a gritos en el coche', lo: 'Nadie la canta', hi: 'Himno mundial' },
  { t: 'Qué tan aterrador sería encontrarse a ese animal', lo: 'Adorable', hi: 'Adiós mundo' },
  { t: 'Objetos que no deberían faltar en casa', lo: 'Decoración', hi: 'Imprescindible' },
];

function dealCards(countPerPlayer) {
  const pool = Array.from({ length: 100 }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const hands = [[], []];
  for (let p = 0; p < 2; p++) {
    for (let k = 0; k < countPerPlayer; k++) {
      hands[p].push({
        id: `${p}-${k}-${Math.random().toString(36).slice(2, 6)}`,
        owner: p,
        num: pool.pop(),
        clue: '',
      });
    }
  }
  return hands;
}

export function createInitialState(round = 1, hearts = 3, themeIdx = null) {
  const idx = themeIdx ?? Math.floor(Math.random() * THEMES.length);
  const perPlayer = Math.min(4, round); // Oficial: Ronda 1 = 1 carta, Ronda 2 = 2, Ronda 3 = 3, Ronda 4 = 4
  return {
    game: 'ito',
    round, // 1..3
    hearts,
    themeIdx: idx,
    hands: dealCards(perPlayer),
    phase: 'clues', // clues | order | reveal | won | lost
    timeline: [], // array of { id, owner, num, clue }
    revealedCount: 0,
    revealResults: [], // boolean ok/bad for each index
    localActivePlayer: 0,
    localShowNum: false,
    showRules: false,
  };
}

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);

  if (action.type === 'toggleRules') {
    s.showRules = !s.showRules;
    return { state: s, sound: 'click' };
  }

  if (action.type === 'switchLocalPlayer') {
    s.localActivePlayer = action.player;
    s.localShowNum = false;
    return { state: s, sound: 'click' };
  }

  if (action.type === 'toggleLocalNum') {
    s.localShowNum = !s.localShowNum;
    return { state: s, sound: 'flip' };
  }

  if (action.type === 'saveClue' && s.phase === 'clues') {
    const card = s.hands[actorIndex].find(c => c.id === action.cardId);
    if (!card) return { state: s };
    card.clue = String(action.clue || '').trim().slice(0, 60);
    return { state: s, sound: 'click' };
  }

  if (action.type === 'startOrder' && s.phase === 'clues') {
    const all = [...s.hands[0], ...s.hands[1]];
    if (all.some(c => !c.clue)) return { state: s, toast: 'Escribid una pista para todas las cartas primero.' };
    // Shuffle initially so order isn't given away
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    s.timeline = all;
    s.phase = 'order';
    return { state: s, sound: 'flip' };
  }

  if (action.type === 'moveCard' && s.phase === 'order') {
    const { index, dir } = action;
    const target = index + dir;
    if (target < 0 || target >= s.timeline.length) return { state: s };
    [s.timeline[index], s.timeline[target]] = [s.timeline[target], s.timeline[index]];
    return { state: s, sound: 'click' };
  }

  if (action.type === 'startReveal' && s.phase === 'order') {
    s.phase = 'reveal';
    s.revealedCount = 0;
    s.revealResults = [];
    return { state: s, sound: 'flip' };
  }

  if (action.type === 'revealNext' && s.phase === 'reveal') {
    const i = s.revealedCount;
    if (i >= s.timeline.length) return { state: s };
    const curr = s.timeline[i].num;
    const prevMax = i === 0 ? 0 : Math.max(...s.timeline.slice(0, i).map(c => c.num));
    const ok = curr >= prevMax;
    s.revealResults.push(ok);
    s.revealedCount += 1;
    let sound = ok ? 'gem' : 'oops';
    if (!ok) {
      s.hearts -= 1;
    }
    if (s.hearts <= 0) {
      s.phase = 'lost';
      sound = 'oops';
    } else if (s.revealedCount >= s.timeline.length) {
      if (s.round >= 3) {
        s.phase = 'won';
        sound = 'win';
      }
    }
    return { state: s, sound };
  }

  if (action.type === 'nextRound' && s.phase === 'reveal' && s.revealedCount >= s.timeline.length && s.hearts > 0) {
    const nextIdx = (s.themeIdx + 1 + Math.floor(Math.random() * (THEMES.length - 1))) % THEMES.length;
    return { state: createInitialState(s.round + 1, s.hearts, nextIdx), sound: 'dice' };
  }

  return { state: s };
}

export function renderGame(container, s, ctx) {
  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const theme = THEMES[s.themeIdx];
  const viewer = isOnline ? myIndex : s.localActivePlayer;
  const other = 1 - viewer;
  const showNums = isOnline ? true : s.localShowNum;
  const myDone = s.hands[viewer].filter(c => c.clue).length;
  const otherDone = s.hands[other].filter(c => c.clue).length;
  const allCluesDone = [...s.hands[0], ...s.hands[1]].every(c => c.clue.length > 0);
  const roundDone = s.phase === 'reveal' && s.revealedCount >= s.timeline.length && s.hearts > 0;

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-header">
        <div class="game-status-line">
          Ronda <strong>${s.round}/3</strong> · Vidas: <strong>${Math.max(0, s.hearts)}/3</strong> · ${myDone}/${s.hands[viewer].length} tus pistas · ${otherDone}/${s.hands[other].length} de ${names[other]}
        </div>
        <div class="player-chips">
          <div class="player-chip ${viewer === 0 ? 'active' : ''}">
            <span class="player-dot" style="background:var(--p1)"></span> ${names[0]}
          </div>
          <div class="player-chip ${viewer === 1 ? 'active' : ''}">
            <span class="player-dot" style="background:var(--p2)"></span> ${names[1]}
          </div>
          <button class="ghost-btn" id="btn-rules-ito">${s.showRules ? 'Ocultar reglas' : 'Cómo se juega'}</button>
          <button class="ghost-btn" id="btn-restart-ito">Reiniciar</button>
        </div>
      </div>

      ${s.showRules ? `
        <div class="panel" style="background:var(--lavender-soft);">
          <h3 style="margin:0 0 8px;">Cómo se juega a Mentes en Sintonía</h3>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;font-size:0.86rem;line-height:1.45;">
            <div><strong>1. Números secretos:</strong> cada uno recibe cartas del 1 al 100. Nunca puedes ver los números del otro.</div>
            <div><strong>2. Pistas:</strong> según el tema, escribe una cosa/frase para cada carta sin decir el número y pulsa <strong>Guardar pista</strong>.</div>
            <div><strong>3. Ordenar:</strong> cuando estén todas, moved las tarjetas de <strong>menor (izquierda) a mayor (derecha)</strong>.</div>
            <div><strong>4. Revelar:</strong> girad una a una. Si van en orden ganáis la ronda; cada fallo quita 1 vida (tenéis 3).</div>
          </div>
        </div>
      ` : ''}

      <div class="ito-theme-card">
        <div class="label">Tema de la ronda</div>
        <h3>"${theme.t}"</h3>
        <div class="ito-scale">
          <span>1 · ${theme.lo}</span>
          <span>100 · ${theme.hi}</span>
        </div>
      </div>

      ${s.phase === 'won' ? `
        <div class="end-banner">
          <div>
            <h3>Telepatía total</h3>
            <p>Superasteis las 3 rondas con ${s.hearts} ${s.hearts === 1 ? 'vida' : 'vidas'} restantes.</p>
          </div>
          <button class="primary-btn" id="btn-play-again">Jugar otra partida</button>
        </div>
      ` : ''}

      ${s.phase === 'lost' ? `
        <div class="end-banner lose">
          <div>
            <h3>Sin vidas restantes</h3>
            <p>Estuvo cerca, pero el orden no coincidió.</p>
          </div>
          <button class="primary-btn" id="btn-play-again">Reintentar</button>
        </div>
      ` : ''}

      ${s.phase === 'clues' ? `
        <div class="panel">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
            <div>
              <h3 style="margin:0;">1. Tus cartas secretas (${names[viewer]})</h3>
              <p style="margin:4px 0 0;color:var(--muted);font-size:0.86rem;">
                Escribe una pista para cada número (sin decir el número) y pulsa <strong>Guardar pista</strong>.
              </p>
            </div>
            ${!isOnline ? `
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="secondary-btn" style="padding:8px 12px;font-size:0.82rem;" data-switch="${other}">
                  Pasar a ${names[other]}
                </button>
                <button class="ghost-btn" id="btn-toggle-num">${showNums ? 'Ocultar números' : 'Ver mis números'}</button>
              </div>
            ` : ''}
          </div>

          <div class="ito-hand">
            ${s.hands[viewer].map(c => `
              <div class="ito-card-box">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <div class="ito-number-badge">${showNums ? c.num : '?'}</div>
                  <span style="font-size:0.76rem;font-weight:700;color:${c.clue ? 'var(--success)' : 'var(--muted)'};">${c.clue ? 'Pista guardada' : 'Pendiente'}</span>
                </div>
                <input class="input" type="text" maxlength="60" placeholder="Escribe tu pista..."
                  data-clue-id="${c.id}" value="${c.clue.replace(/"/g, '&quot;')}" />
                <button class="secondary-btn" style="padding:8px 12px;font-size:0.84rem;" data-save-clue="${c.id}">Guardar pista</button>
              </div>
            `).join('')}
          </div>

          <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">
            <div style="font-size:0.84rem;font-weight:700;color:var(--muted);margin-bottom:8px;">
              Cartas de ${names[other]} (números siempre ocultos)
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:10px;">
              ${s.hands[other].map((c, idx) => `
                <div style="background:var(--soft);border-radius:14px;padding:10px 14px;display:flex;align-items:center;gap:10px;">
                  <span style="width:32px;height:32px;border-radius:10px;background:#fff;display:grid;place-items:center;font-weight:800;color:var(--muted);">?</span>
                  <div>
                    <div style="font-size:0.78rem;font-weight:700;">Carta ${idx + 1}</div>
                    <div style="font-size:0.76rem;color:${c.clue ? 'var(--success)' : 'var(--muted)'};">
                      ${c.clue ? `Pista lista: "${c.clue}"` : 'Esperando pista...'}
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <div style="margin-top:16px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
            <span style="font-size:0.88rem;color:var(--muted);">
              Pistas totales listas: <strong>${myDone + otherDone} / ${s.hands[0].length * 2}</strong>
            </span>
            <button class="primary-btn" id="btn-start-order" ${allCluesDone ? '' : 'disabled'}>
              Ordenar todas las pistas →
            </button>
          </div>
        </div>
      ` : `
        <div class="panel">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;">${s.phase === 'order' ? '2. Ordenad de MENOR (izq) a MAYOR (der)' : '3. Revelando en orden'}</h3>
              <p style="margin:4px 0 0;color:var(--muted);font-size:0.86rem;">
                ${s.phase === 'order' ? 'Mueve las tarjetas con las flechas hasta creer que van en orden ascendente.' : 'Pulsa para girar una por una y comprobar si van de menor a mayor.'}
              </p>
            </div>
            ${s.phase === 'order' ? `<button class="primary-btn" id="btn-start-reveal">Listos, revelar</button>` : ''}
            ${s.phase === 'reveal' && s.revealedCount < s.timeline.length ? `
              <button class="primary-btn" id="btn-reveal-next">Revelar carta ${s.revealedCount + 1}</button>
            ` : ''}
            ${roundDone && s.round < 3 ? `
              <button class="teal-btn" id="btn-next-round">Siguiente ronda →</button>
            ` : ''}
          </div>

          <div class="ito-timeline">
            ${s.timeline.map((c, i) => {
              const revealed = i < s.revealedCount;
              const ok = revealed ? s.revealResults[i] : null;
              return `
                <div class="ito-order-card ${revealed ? (ok ? 'revealed-ok' : 'revealed-bad') : ''}">
                  <span style="font-size:0.75rem;font-weight:700;color:${c.owner === 0 ? 'var(--p1)' : 'var(--p2)'};">${names[c.owner]}</span>
                  <div class="ito-number-badge" style="width:46px;height:46px;font-size:1.3rem;">${revealed ? c.num : '?'}</div>
                  <div style="font-size:0.88rem;line-height:1.35;min-height:38px;">"${c.clue}"</div>
                  ${s.phase === 'order' ? `
                    <div class="order-arrows">
                      <button class="mini-btn" data-move="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>←</button>
                      <button class="mini-btn" data-move="${i}" data-dir="1" ${i === s.timeline.length - 1 ? 'disabled' : ''}>→</button>
                    </div>
                  ` : `<span style="font-size:0.78rem;font-weight:700;">${revealed ? (ok ? 'En orden' : 'Fuera de orden') : 'Oculta'}</span>`}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `}
    </div>
  `;

  container.querySelector('#btn-rules-ito')?.addEventListener('click', () => dispatch({ type: 'toggleRules' }));
  container.querySelector('#btn-restart-ito')?.addEventListener('click', restart);
  container.querySelector('#btn-play-again')?.addEventListener('click', restart);

  container.querySelectorAll('[data-switch]').forEach(b => {
    b.addEventListener('click', () => dispatch({ type: 'switchLocalPlayer', player: Number(b.dataset.switch) }));
  });
  container.querySelector('#btn-toggle-num')?.addEventListener('click', () => dispatch({ type: 'toggleLocalNum' }));

  container.querySelectorAll('[data-save-clue]').forEach(b => {
    b.addEventListener('click', () => {
      const id = b.dataset.saveClue;
      const input = container.querySelector(`[data-clue-id="${id}"]`);
      dispatch({ type: 'saveClue', cardId: id, clue: input?.value || '' }, viewer);
    });
  });

  container.querySelector('#btn-start-order')?.addEventListener('click', () => dispatch({ type: 'startOrder' }));
  container.querySelector('#btn-start-reveal')?.addEventListener('click', () => dispatch({ type: 'startReveal' }));
  container.querySelector('#btn-reveal-next')?.addEventListener('click', () => dispatch({ type: 'revealNext' }));
  container.querySelector('#btn-next-round')?.addEventListener('click', () => dispatch({ type: 'nextRound' }));

  container.querySelectorAll('[data-move]').forEach(b => {
    b.addEventListener('click', () => {
      dispatch({ type: 'moveCard', index: Number(b.dataset.move), dir: Number(b.dataset.dir) });
    });
  });
}
