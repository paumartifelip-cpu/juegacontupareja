// Mentes en Sintonía — Cooperativo de intuición y escalas (reglas oficiales de Ito, 4 rondas 1->4 cartas, cero emojis)
import { restartButton, mesaButton, linkButton } from '../mesa.js';
import { escapeHtml, cleanText, uid } from '../utils.js';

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

export const getActor = (s) => s.localActivePlayer;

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
    if (!Number.isInteger(index) || (dir !== 1 && dir !== -1)) return { state: s };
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

// Cara y color según el número: de azul tranquilo (1) a coral desatado (100).
const MOODS = ['#3f80b3', '#4c7cbc', '#6674c2', '#7c68bb', '#8e5cab', '#a65b99', '#c06085', '#d96672', '#ea6156', '#ee5044'];

function numberCard(num, clue = '') {
  const mood = num ? Math.min(10, Math.ceil(num / 10)) : 0;
  return `<div class="mn-face ${num ? '' : 'is-hidden'}" style="--tint:${mood ? MOODS[mood - 1] : '#8462a6'};">
    <img src="assets/arte/mentes/${mood || 5}.webp" alt="" />
    ${num ? `<strong>${num}</strong>` : ''}${clue ? `<span>${escapeHtml(clue)}</span>` : num ? '' : '<strong>?</strong>'}
  </div>`;
}

export function renderGame(container, s, ctx) {
  const sessionKey = `${s.uid || ''}-${s.round}`;
  if (sessionKey !== lastSessionKey) {
    lastSessionKey = sessionKey;
    draftClues.clear();
  }

  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const theme = THEMES[s.themeIdx] || THEMES[0];
  const viewer = isOnline ? myIndex : s.localActivePlayer;
  const other = 1 - viewer;
  const showNums = isOnline ? true : s.localShowNum;
  const myDone = s.hands[viewer].filter(c => c.clue).length;
  const allCluesDone = [...s.hands[0], ...s.hands[1]].every(c => c.clue.length > 0);
  const roundDone = s.phase === 'reveal' && s.revealedCount >= s.timeline.length && s.hearts > 0;

  container.innerHTML = `
    <div class="mesa">
      ${restartButton('btn-restart-ito')}
      <h2 class="mn-theme">${escapeHtml(theme.t)}</h2>
      <div class="mn-scale"><span><b>1</b> ${escapeHtml(theme.lo)}</span><i></i><span>${escapeHtml(theme.hi)} <b>100</b></span></div>

      <div class="mn-hearts" title="Vidas">${[0, 1, 2].map(i => `<i class="${i < s.hearts ? '' : 'is-lost'}"></i>`).join('')}<span>Ronda ${s.round} de ${MAX_ROUNDS}</span></div>

      ${s.phase === 'clues' ? `
        <div class="mn-cards">
          ${s.hands[viewer].map(c => `
            <div class="mn-slot ${c.clue ? 'is-done' : ''}">
              ${numberCard(showNums && c.num)}
              <div class="mn-clue">
                <input type="text" maxlength="60" placeholder="Tu pista" data-clue-id="${escapeHtml(c.id)}"
                  value="${escapeHtml(draftClues.has(c.id) ? draftClues.get(c.id) : c.clue)}" />
                <button type="button" data-save-clue="${escapeHtml(c.id)}" aria-label="Guardar pista">${c.clue ? '✓' : 'OK'}</button>
              </div>
            </div>`).join('')}
        </div>
        <p class="mesa-hint mn-hint">${allCluesDone ? 'Todas las pistas están listas'
          : myDone < s.hands[viewer].length ? 'Escribe una pista sin decir el número' : `Falta ${escapeHtml(names[other])}`}
          ${!isOnline ? `<br />${linkButton('btn-toggle-num', showNums ? 'Tapar números' : 'Ver mis números')} <button type="button" class="mesa-link" data-switch="${other}">Pasar a ${escapeHtml(names[other])}</button>` : ''}</p>
        ${mesaButton('btn-start-order', 'Ordenar', allCluesDone, 'mn-go')}
      ` : `
        <div class="mn-cards is-line n${s.timeline.length}">
          ${s.timeline.map((c, i) => {
            const shown = i < s.revealedCount || s.phase === 'won' || s.phase === 'lost';
            const cls = i < s.revealedCount ? (s.revealResults[i] ? 'is-ok' : 'is-bad') : '';
            return `<div class="mn-slot ${cls}">
              ${numberCard(shown && c.num, c.clue)}
              ${s.phase === 'order' ? `<div class="mn-arrows">
                <button type="button" data-move="${i}" data-dir="-1" aria-label="Mover a la izquierda" ${i === 0 ? 'disabled' : ''}>‹</button>
                <button type="button" data-move="${i}" data-dir="1" aria-label="Mover a la derecha" ${i === s.timeline.length - 1 ? 'disabled' : ''}>›</button>
              </div>` : ''}
            </div>`;
          }).join('')}
        </div>
        <p class="mesa-hint mn-hint">${s.phase === 'order' ? 'Ordenadlas de menor a mayor' : roundDone ? 'Ronda superada' : s.phase === 'reveal' ? '¿Van en orden?' : ''}</p>
        ${s.phase === 'order' ? mesaButton('btn-start-reveal', 'Revelar', true, 'mn-go') : ''}
        ${s.phase === 'reveal' && s.revealedCount < s.timeline.length ? mesaButton('btn-reveal-next', 'Siguiente', true, 'mn-go') : ''}
        ${roundDone && s.round < MAX_ROUNDS ? mesaButton('btn-next-round', 'Seguir', true, 'mn-go') : ''}
        ${s.phase === 'won' || s.phase === 'lost' ? `
          <p class="mesa-hint mn-result">${s.phase === 'won' ? `¡Telepatía total! Os sobran ${s.hearts} vida${s.hearts === 1 ? '' : 's'}` : 'Sin vidas: así eran los números'}</p>
          ${mesaButton('btn-play-again', 'Otra vez', true, 'mn-go')}` : ''}
      `}
    </div>
  `;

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
