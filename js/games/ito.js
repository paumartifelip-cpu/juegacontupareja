// Mentes en Sintonía — Cooperativo de intuición y escalas (reglas oficiales de Ito, 4 rondas 1->4 cartas, cero emojis)
import { escapeHtml, cleanText, uid } from '../utils.js?v=17';

const MAX_ROUNDS = 4;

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

export function createInitialState(round = 1, hearts = 3, themeIdx = null, existingUid = null) {
  const safeRound = typeof round === 'number' && round >= 1 ? round : 1;
  const idx = themeIdx ?? Math.floor(Math.random() * THEMES.length);
  const perPlayer = Math.min(4, safeRound);
  return {
    uid: existingUid || uid(),
    game: 'ito',
    round: safeRound, // 1..4
    hearts,
    themeIdx: idx,
    hands: dealCards(perPlayer),
    phase: 'clues', // clues | order | reveal | won | lost
    timeline: [],
    revealedCount: 0,
    revealResults: [],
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
    if (action.player === 0 || action.player === 1) {
      s.localActivePlayer = action.player;
      s.localShowNum = false;
    }
    return { state: s, sound: 'click' };
  }

  if (action.type === 'toggleLocalNum') {
    s.localShowNum = !s.localShowNum;
    return { state: s, sound: 'flip' };
  }

  if (action.type === 'saveClue' && s.phase === 'clues') {
    const card = s.hands[actorIndex]?.find(c => c.id === action.cardId);
    if (!card) return { state: s };
    const cleaned = cleanText(action.clue, 60, '');
    if (!cleaned) return { state: s, toast: 'Escribe una pista antes de guardar.' };
    card.clue = cleaned;
    return { state: s, sound: 'click' };
  }

  if (action.type === 'startOrder' && s.phase === 'clues') {
    const all = [...s.hands[0], ...s.hands[1]];
    if (all.some(c => !c.clue)) return { state: s, toast: 'Escribid una pista para todas las cartas primero.' };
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
    if (index < 0 || index >= s.timeline.length || target < 0 || target >= s.timeline.length) return { state: s };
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
      if (s.round >= MAX_ROUNDS) {
        s.phase = 'won';
        sound = 'win';
      }
    }
    return { state: s, sound };
  }

  if (action.type === 'nextRound' && s.phase === 'reveal' && s.revealedCount >= s.timeline.length && s.hearts > 0 && s.round < MAX_ROUNDS) {
    const nextIdx = (s.themeIdx + 1 + Math.floor(Math.random() * (THEMES.length - 1))) % THEMES.length;
    return { state: createInitialState(s.round + 1, s.hearts, nextIdx, s.uid), sound: 'dice' };
  }

  return { state: s };
}

// Preserves half-typed clue inputs when partner updates state online
const draftClues = new Map();
let lastSessionKey = '';

export function renderGame(container, s, ctx) {
  const sessionKey = `${s.uid || ''}-${s.round}`;
  if (sessionKey !== lastSessionKey) {
    lastSessionKey = sessionKey;
    draftClues.clear();
  }

  // Capture currently focused input before replacing innerHTML
  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  const focusedClueId = activeEl?.dataset?.clueId || null;
  const selectionPos = focusedClueId && typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null;

  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const theme = THEMES[s.themeIdx] || THEMES[0];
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
          Ronda <strong>${s.round}/${MAX_ROUNDS}</strong> · Vidas: <strong>${Math.max(0, s.hearts)}/3</strong> · ${myDone}/${s.hands[viewer].length} tus pistas · ${otherDone}/${s.hands[other].length} de ${escapeHtml(names[other])}
        </div>
        <div class="player-chips">
          <div class="player-chip ${viewer === 0 ? 'active' : ''}">
            <span class="player-dot" style="background:var(--p1)"></span> ${escapeHtml(names[0])}
          </div>
          <div class="player-chip ${viewer === 1 ? 'active' : ''}">
            <span class="player-dot" style="background:var(--p2)"></span> ${escapeHtml(names[1])}
          </div>
          <button type="button" class="ghost-btn" id="btn-rules-ito">${s.showRules ? 'Ocultar reglas' : 'Reglas rápidas'}</button>
          <button type="button" class="ghost-btn" id="btn-restart-ito">Reiniciar</button>
        </div>
      </div>

      ${s.showRules ? `
        <div class="panel" style="background:var(--lavender-soft);">
          <h3 style="margin:0 0 8px;">Reglas oficiales de Mentes en Sintonía</h3>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;font-size:0.86rem;line-height:1.45;">
            <div><strong>1. Números secretos:</strong> cada uno recibe cartas del 1 al 100 (de 1 carta en ronda 1 hasta 4 cartas en ronda 4).</div>
            <div><strong>2. Pistas:</strong> según el tema, escribe una pista para cada carta sin decir el número y pulsa <strong>Guardar pista</strong>.</div>
            <div><strong>3. Ordenar:</strong> cuando estén todas, moved las tarjetas de <strong>menor (izquierda) a mayor (derecha)</strong>.</div>
            <div><strong>4. Revelar:</strong> girad una a una. Cada carta menor que una anterior resta 1 vida (tenéis 3).</div>
          </div>
        </div>
      ` : ''}

      <div class="ito-theme-card">
        <div class="label">Tema de la ronda ${s.round}</div>
        <h3>"${escapeHtml(theme.t)}"</h3>
        <div class="ito-scale">
          <span>1 · ${escapeHtml(theme.lo)}</span>
          <span>100 · ${escapeHtml(theme.hi)}</span>
        </div>
      </div>

      ${s.phase === 'won' ? `
        <div class="end-banner">
          <div>
            <h3>Telepatía total</h3>
            <p>Superasteis las ${MAX_ROUNDS} rondas con ${s.hearts} ${s.hearts === 1 ? 'vida' : 'vidas'} restantes.</p>
          </div>
          <button type="button" class="primary-btn" id="btn-play-again">Jugar otra partida</button>
        </div>
      ` : ''}

      ${s.phase === 'lost' ? `
        <div class="end-banner lose">
          <div>
            <h3>Sin vidas restantes</h3>
            <p>Estuvo cerca, mirad abajo todos los números reales de la ronda.</p>
          </div>
          <button type="button" class="primary-btn" id="btn-play-again">Reintentar</button>
        </div>
      ` : ''}

      ${s.phase === 'clues' ? `
        <div class="panel">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
            <div>
              <h3 style="margin:0;">1. Tus cartas secretas (${escapeHtml(names[viewer])})</h3>
              <p style="margin:4px 0 0;color:var(--muted);font-size:0.86rem;">
                Escribe una pista para cada número (sin decir el número) y pulsa <strong>Guardar pista</strong> o Enter.
              </p>
            </div>
            ${!isOnline ? `
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="secondary-btn" style="padding:8px 12px;font-size:0.82rem;" data-switch="${other}">
                  Pasar a ${escapeHtml(names[other])}
                </button>
                <button type="button" class="ghost-btn" id="btn-toggle-num">${showNums ? 'Ocultar números' : 'Ver mis números'}</button>
              </div>
            ` : ''}
          </div>

          <div class="ito-hand">
            ${s.hands[viewer].map(c => {
              const displayValue = draftClues.has(c.id) ? draftClues.get(c.id) : c.clue;
              return `
                <div class="ito-card-box">
                  <div style="display:flex;align-items:center;justify-content:space-between;">
                    <div class="ito-number-badge">${showNums ? c.num : '?'}</div>
                    <span style="font-size:0.76rem;font-weight:700;color:${c.clue ? 'var(--success)' : 'var(--muted)'};">${c.clue ? 'Pista guardada' : 'Pendiente'}</span>
                  </div>
                  <input class="input" type="text" maxlength="60" placeholder="Escribe tu pista..."
                    data-clue-id="${escapeHtml(c.id)}" value="${escapeHtml(displayValue)}" />
                  <button type="button" class="secondary-btn" style="padding:8px 12px;font-size:0.84rem;" data-save-clue="${escapeHtml(c.id)}">
                    ${c.clue ? 'Actualizar pista' : 'Guardar pista'}
                  </button>
                </div>
              `;
            }).join('')}
          </div>

          <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">
            <div style="font-size:0.84rem;font-weight:700;color:var(--muted);margin-bottom:8px;">
              Cartas de ${escapeHtml(names[other])} (números siempre ocultos)
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:10px;">
              ${s.hands[other].map((c, idx) => `
                <div style="background:var(--soft);border-radius:14px;padding:10px 14px;display:flex;align-items:center;gap:10px;">
                  <span style="width:32px;height:32px;border-radius:10px;background:#fff;display:grid;place-items:center;font-weight:800;color:var(--muted);">?</span>
                  <div>
                    <div style="font-size:0.78rem;font-weight:700;">Carta ${idx + 1}</div>
                    <div style="font-size:0.76rem;color:${c.clue ? 'var(--success)' : 'var(--muted)'};">
                      ${c.clue ? `Pista lista: "${escapeHtml(c.clue)}"` : 'Esperando pista...'}
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <div style="margin-top:16px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
            <span style="font-size:0.88rem;color:var(--muted);">
              Pistas totales listas: <strong>${myDone + otherDone} / ${s.hands[0].length + s.hands[1].length}</strong>
            </span>
            <button type="button" class="primary-btn" id="btn-start-order" ${allCluesDone ? '' : 'disabled'}>
              Ordenar todas las pistas →
            </button>
          </div>
        </div>
      ` : `
        <div class="panel">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;">${s.phase === 'order' ? '2. Ordenad de MENOR (izq) a MAYOR (der)' : '3. Resultado en la línea'}</h3>
              <p style="margin:4px 0 0;color:var(--muted);font-size:0.86rem;">
                ${s.phase === 'order' ? 'Mueve las tarjetas con las flechas hasta creer que van en orden ascendente.' : 'Comprobación carta por carta de izquierda a derecha.'}
              </p>
            </div>
            ${s.phase === 'order' ? `<button type="button" class="primary-btn" id="btn-start-reveal">Listos, revelar</button>` : ''}
            ${s.phase === 'reveal' && s.revealedCount < s.timeline.length ? `
              <button type="button" class="primary-btn" id="btn-reveal-next">Revelar carta ${s.revealedCount + 1}</button>
            ` : ''}
            ${roundDone && s.round < MAX_ROUNDS ? `
              <button type="button" class="teal-btn" id="btn-next-round">Siguiente ronda (${s.round + 1}/${MAX_ROUNDS}) →</button>
            ` : ''}
          </div>

          <div class="ito-timeline">
            ${s.timeline.map((c, i) => {
              const showAllFinal = s.phase === 'won' || s.phase === 'lost';
              const revealed = showAllFinal || i < s.revealedCount;
              const ok = i < s.revealedCount ? s.revealResults[i] : null;
              const cls = i < s.revealedCount ? (ok ? 'revealed-ok' : 'revealed-bad') : '';
              return `
                <div class="ito-order-card ${cls}">
                  <span style="font-size:0.75rem;font-weight:700;color:${c.owner === 0 ? 'var(--p1)' : 'var(--p2)'};">${escapeHtml(names[c.owner])}</span>
                  <div class="ito-number-badge" style="width:46px;height:46px;font-size:1.3rem;">${revealed && c.num ? c.num : '?'}</div>
                  <div style="font-size:0.88rem;line-height:1.35;min-height:38px;">"${escapeHtml(c.clue)}"</div>
                  ${s.phase === 'order' ? `
                    <div class="order-arrows">
                      <button type="button" class="mini-btn" data-move="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>←</button>
                      <button type="button" class="mini-btn" data-move="${i}" data-dir="1" ${i === s.timeline.length - 1 ? 'disabled' : ''}>→</button>
                    </div>
                  ` : `<span style="font-size:0.78rem;font-weight:700;">${i < s.revealedCount ? (ok ? 'En orden' : 'Fuera de orden') : (showAllFinal ? 'Número real' : 'Oculta')}</span>`}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `}
    </div>
  `;

  // Restore focus if the player was actively typing a clue when partner updated state
  if (focusedClueId) {
    const restoredInput = container.querySelector(`[data-clue-id="${CSS.escape ? CSS.escape(focusedClueId) : focusedClueId}"]`);
    if (restoredInput) {
      restoredInput.focus();
      if (selectionPos !== null) {
        try { restoredInput.setSelectionRange(selectionPos, selectionPos); } catch {}
      }
    }
  }

  container.querySelector('#btn-rules-ito')?.addEventListener('click', () => dispatch({ type: 'toggleRules' }));
  container.querySelector('#btn-restart-ito')?.addEventListener('click', () => { draftClues.clear(); restart(); });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => { draftClues.clear(); restart(); });

  container.querySelectorAll('[data-switch]').forEach(b => {
    b.addEventListener('click', () => dispatch({ type: 'switchLocalPlayer', player: Number(b.dataset.switch) }));
  });
  container.querySelector('#btn-toggle-num')?.addEventListener('click', () => dispatch({ type: 'toggleLocalNum' }));

  const submitClue = (id) => {
    const input = container.querySelector(`[data-clue-id="${id}"]`);
    const val = input?.value || '';
    draftClues.delete(id);
    dispatch({ type: 'saveClue', cardId: id, clue: val }, viewer);
  };

  container.querySelectorAll('[data-clue-id]').forEach(inp => {
    inp.addEventListener('input', () => {
      draftClues.set(inp.dataset.clueId, inp.value);
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitClue(inp.dataset.clueId);
      }
    });
  });

  container.querySelectorAll('[data-save-clue]').forEach(b => {
    b.addEventListener('click', () => submitClue(b.dataset.saveClue));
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
