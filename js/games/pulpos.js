// Pulpos — Reglas oficiales completas de Stratego (10x10, 40 piezas por bando, 2 lagos 2x2, colocación secreta, cero emojis)
import { escapeHtml, uid } from '../utils.js?v=17';

const SIZE = 10;

const LAKES = new Set([
  '2,4','3,4','2,5','3,5',
  '6,4','7,4','6,5','7,5',
]);
function isLake(x, y) {
  return LAKES.has(`${x},${y}`);
}

export const PIECE_INFO = {
  '?': { rank: 0,  name: 'Pieza oculta', short: '?',  movable: false },
  P:   { rank: 0,  name: 'Perla',        short: 'P',  movable: false, svgPearl: true },
  B:   { rank: 0,  name: 'Bomba',        short: 'B',  movable: false, img: 'assets/pulpo-bomba.jpg' },
  1:   { rank: 1,  name: 'Espía',        short: '1',  movable: true },
  2:   { rank: 2,  name: 'Explorador',   short: '2',  movable: true },
  3:   { rank: 3,  name: 'Desactivador', short: '3',  movable: true },
  4:   { rank: 4,  name: 'Sargento',     short: '4',  movable: true },
  5:   { rank: 5,  name: 'Teniente',     short: '5',  movable: true },
  6:   { rank: 6,  name: 'Capitán',      short: '6',  movable: true },
  7:   { rank: 7,  name: 'Comandante',   short: '7',  movable: true },
  8:   { rank: 8,  name: 'Coronel',      short: '8',  movable: true },
  9:   { rank: 9,  name: 'General',      short: '9',  movable: true },
  10:  { rank: 10, name: 'Jefe',         short: '10', movable: true },
};

// 40 piezas exactas de Stratego clásico
const ARMY_TEMPLATE = [
  'P',
  'B','B','B','B','B','B',
  '1',
  '2','2','2','2','2','2','2','2',
  '3','3','3','3','3',
  '4','4','4','4',
  '5','5','5','5',
  '6','6','6','6',
  '7','7','7',
  '8','8',
  '9',
  '10',
];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function createArmyGrid(owner, startId) {
  const pool = shuffle(ARMY_TEMPLATE.filter(t => t !== 'P' && t !== 'B'));
  const rows = Array.from({ length: 4 }, () => Array(SIZE).fill(null));
  const backRow = owner === 0 ? 3 : 0;

  const pearlCol = Math.floor(Math.random() * SIZE);
  rows[backRow][pearlCol] = 'P';
  const backOpen = shuffle([0,1,2,3,4,5,6,7,8,9].filter(c => rows[backRow][c] === null));
  for (let i = 0; i < 3; i++) rows[backRow][backOpen.pop()] = 'B';

  const midRow = owner === 0 ? 2 : 1;
  const midOpen = shuffle([0,1,2,3,4,5,6,7,8,9]);
  for (let i = 0; i < 3; i++) rows[midRow][midOpen.pop()] = 'B';

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!rows[r][c]) rows[r][c] = pool.pop();
    }
  }

  let nid = startId;
  return {
    rows: rows.map(row => row.map(t => ({ id: nid++, owner, type: t, revealed: false }))),
    nextId: nid,
  };
}

export function createInitialState() {
  const board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  const a1 = createArmyGrid(1, 1);
  const a0 = createArmyGrid(0, a1.nextId);

  for (let r = 0; r < 4; r++) {
    board[r] = a1.rows[r];
    board[6 + r] = a0.rows[r];
  }

  return {
    uid: uid(),
    game: 'pulpos',
    phase: 'setup',
    ready: [false, false],
    setupViewer: 0,
    board,
    turn: 0,
    status: 'playing',
    winner: null,
    winReason: '',
    lastBattle: null,
    pendingBattle: null,
    lastMove: null,
    lastLog: 'Stratego oficial 10x10 (40 piezas). Pulsa dos de tus pulpos para intercambiarlos antes de empezar.',
    localReveal: [true, false],
  };
}

export function getLegalMoves(board, owner) {
  const moves = [];
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const p = board[y][x];
      if (!p || p.owner !== owner) continue;
      if (!PIECE_INFO[p.type]?.movable) continue;
      const maxDist = p.type === '2' ? SIZE : 1;
      for (const [dx, dy] of dirs) {
        for (let step = 1; step <= maxDist; step++) {
          const nx = x + dx * step;
          const ny = y + dy * step;
          if (nx < 0 || nx >= SIZE || ny < 0 || ny >= SIZE) break;
          if (isLake(nx, ny)) break;
          const target = board[ny][nx];
          if (target) {
            if (target.owner !== owner) moves.push({ fx: x, fy: y, tx: nx, ty: ny, isAttack: true });
            break;
          }
          moves.push({ fx: x, fy: y, tx: nx, ty: ny, isAttack: false });
        }
      }
    }
  }
  return moves;
}

function resolveBattle(attacker, defender) {
  if (defender.type === 'P') return { winner: 'attacker', text: 'Capturó la Perla rival.' };
  if (defender.type === 'B') {
    if (attacker.type === '3') return { winner: 'attacker', text: 'Desactivador (3) retiró una Bomba.' };
    return { winner: 'defender', text: `${PIECE_INFO[attacker.type].name} (${attacker.type}) chocó con una Bomba y cae.` };
  }
  if (attacker.type === '1' && defender.type === '10') {
    return { winner: 'attacker', text: 'Espía (1) atacó primero y venció al Jefe (10).' };
  }
  const ra = PIECE_INFO[attacker.type].rank;
  const rd = PIECE_INFO[defender.type].rank;
  if (ra > rd) return { winner: 'attacker', text: `${PIECE_INFO[attacker.type].name} (${ra}) venció a ${PIECE_INFO[defender.type].name} (${rd}).` };
  if (rd > ra) return { winner: 'defender', text: `${PIECE_INFO[defender.type].name} (${rd}) frenó a ${PIECE_INFO[attacker.type].name} (${ra}).` };
  return { winner: 'tie', text: `Empate (${ra} vs ${rd}): ambos pulpos caen.` };
}

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);

  if (action.type === 'localReveal') {
    if (action.player === 0 || action.player === 1) {
      s.localReveal[action.player] = !s.localReveal[action.player];
    }
    return { state: s, sound: 'flip' };
  }

  if (action.type === 'ackBattle') {
    if (!s.pendingBattle) return { state: s };
    s.pendingBattle = null;
    if (s.status === 'playing') {
      const nextTurn = 1 - s.turn;
      if (getLegalMoves(s.board, nextTurn).length === 0) {
        s.status = 'finished';
        s.phase = 'finished';
        s.winner = s.turn;
        s.winReason = 'El rival se quedó sin pulpos que puedan moverse.';
        return { state: s, sound: 'win' };
      }
      s.turn = nextTurn;
    }
    return { state: s, sound: 'click' };
  }

  if (s.status !== 'playing' || s.pendingBattle) return { state: s };

  if (s.phase === 'setup') {
    if (action.type === 'switchSetupViewer') {
      s.setupViewer = 1 - (s.setupViewer || 0);
      return { state: s, sound: 'flip' };
    }
    if (action.type === 'swap') {
      const { ax, ay, bx, by } = action;
      const pa = s.board[ay]?.[ax];
      const pb = s.board[by]?.[bx];
      if (!pa || !pb || pa.owner !== actorIndex || pb.owner !== actorIndex) return { state: s };
      s.board[ay][ax] = pb;
      s.board[by][bx] = pa;
      return { state: s, sound: 'click' };
    }
    if (action.type === 'startBattle') {
      if (action.onlineReady) {
        s.ready[actorIndex] = true;
        if (!s.ready[0] || !s.ready[1]) {
          s.lastLog = 'Un jugador ya está listo. Esperando a que el otro confirme sus piezas...';
          return { state: s, sound: 'click' };
        }
      } else {
        s.ready = [true, true];
      }
      s.phase = 'playing';
      s.turn = 0;
      s.localReveal = [true, false];
      s.lastLog = 'Batalla iniciada. Pulsa uno de tus pulpos para moverlo.';
      return { state: s, sound: 'dice' };
    }
    return { state: s };
  }

  if (actorIndex !== s.turn) return { state: s };

  if (action.type === 'move') {
    const { fx, fy, tx, ty } = action;
    const legal = getLegalMoves(s.board, actorIndex);
    if (!legal.some(m => m.fx === fx && m.fy === fy && m.tx === tx && m.ty === ty)) return { state: s };

    const attacker = s.board[fy][fx];
    const defender = s.board[ty][tx];
    s.board[fy][fx] = null;

    if (!defender) {
      s.board[ty][tx] = attacker;
      s.lastMove = { fx, fy, tx, ty, kind: 'slide', ts: Date.now() };
      s.lastBattle = null;
      s.lastLog = 'Movimiento realizado.';
    } else {
      const res = resolveBattle(attacker, defender);
      attacker.revealed = true;
      defender.revealed = true;
      s.lastMove = { fx, fy, tx, ty, kind: res.winner === 'attacker' ? 'slide-attack' : 'impact', ts: Date.now() };
      const attLabel = `${PIECE_INFO[attacker.type].name}${attacker.type === 'P' || attacker.type === 'B' ? '' : ' (' + attacker.type + ')'}`;
      const defLabel = `${PIECE_INFO[defender.type].name}${defender.type === 'P' || defender.type === 'B' ? '' : ' (' + defender.type + ')'}`;
      s.lastBattle = { actor: actorIndex, attackerName: attLabel, defenderName: defLabel, outcome: res.winner, text: res.text };
      s.pendingBattle = s.lastBattle;
      s.lastLog = res.text;

      if (defender.type === 'P') {
        s.board[ty][tx] = attacker;
        s.status = 'finished';
        s.phase = 'finished';
        s.winner = actorIndex;
        s.winReason = 'Ha capturado la Perla secreta.';
        return { state: s, sound: 'win' };
      }

      if (res.winner === 'attacker') s.board[ty][tx] = attacker;
      else if (res.winner === 'defender') s.board[ty][tx] = defender;
      else s.board[ty][tx] = null;
      return { state: s, sound: 'dice' };
    }

    const nextTurn = 1 - actorIndex;
    if (getLegalMoves(s.board, nextTurn).length === 0) {
      s.status = 'finished';
      s.phase = 'finished';
      s.winner = actorIndex;
      s.winReason = 'El rival se quedó sin pulpos que puedan moverse.';
      return { state: s, sound: 'win' };
    }

    s.turn = nextTurn;
    return { state: s, sound: 'place' };
  }

  return { state: s };
}

let uiSel = null;
let lastAnimatedTs = 0;
let lastGameUid = null;

export function renderGame(container, s, ctx) {
  if (s.uid && s.uid !== lastGameUid) {
    lastGameUid = s.uid;
    uiSel = null;
    lastAnimatedTs = 0;
  }

  const isNewMove = Boolean(s.phase !== 'setup' && s.lastMove && s.lastMove.ts !== lastAnimatedTs);
  if (isNewMove) lastAnimatedTs = s.lastMove.ts;

  const { isOnline, isRealOnline, myIndex, names, dispatch, restart } = ctx;
  const active = s.turn;
  const isSetup = s.phase === 'setup';
  const hasPending = Boolean(s.pendingBattle && s.status === 'playing');
  const setupViewer = s.setupViewer ?? 0;
  const viewer = isOnline ? myIndex : (isSetup ? setupViewer : (s.localReveal[active] ? active : -1));
  const iAmReady = isRealOnline && isSetup && Boolean(s.ready?.[myIndex]);
  const canAct = s.status === 'playing' && !hasPending && (
    isSetup
      ? !iAmReady
      : (!isOnline || myIndex === active)
  );

  if (uiSel && (!s.board[uiSel.y]?.[uiSel.x] || (!isSetup && s.board[uiSel.y][uiSel.x].owner !== active))) {
    uiSel = null;
  }

  const legal = uiSel && canAct && !isSetup
    ? getLegalMoves(s.board, active).filter(m => m.fx === uiSel.x && m.fy === uiSel.y)
    : [];
  const moveTargets = new Set(legal.map(m => `${m.tx},${m.ty}`));

  const countLeft = (owner) => {
    let t = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (s.board[y][x]?.owner === owner) t++;
    return t;
  };

  const pearlSvg = `<svg viewBox="0 0 36 36" width="26" height="26" fill="none"><path d="M5 24c1-8 6-14 13-14s12 6 13 14c-4 3-8 4-13 4s-9-1-13-4Z" fill="#f4d150"/><circle cx="18" cy="20" r="6.5" fill="#fff"/></svg>`;

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-header">
        <div class="game-status-line">${escapeHtml(s.lastLog)}</div>
        <div class="player-chips">
          <div class="player-chip ${active === 0 && s.status === 'playing' && !isSetup ? 'active' : ''}">
            <span class="player-dot" style="background:var(--terra)"></span> ${escapeHtml(names[0])} (${countLeft(0)})
          </div>
          <div class="player-chip ${active === 1 && s.status === 'playing' && !isSetup ? 'active' : ''}">
            <span class="player-dot" style="background:var(--cobalt)"></span> ${escapeHtml(names[1])} (${countLeft(1)})
          </div>
          ${!isOnline && !isSetup ? `<button type="button" class="ghost-btn" id="btn-reveal-pulpo">${s.localReveal[active] ? 'Ocultar' : 'Ver mis piezas'}</button>` : ''}
          <button type="button" class="ghost-btn" id="btn-restart-pulpo">Reiniciar</button>
        </div>
      </div>

      ${isSetup ? `
        <div class="end-banner" style="background:#3ea68e;">
          <div>
            <h3>Prepara tus 40 piezas (${escapeHtml(names[viewer])})</h3>
            <p>${iAmReady
              ? `Listo. Esperando a que ${escapeHtml(names[1 - myIndex])} pulse Listo...`
              : 'Pulsa dos de tus pulpos para intercambiarlos en secreto antes del duelo.'}</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${!isOnline ? `
              <button type="button" class="secondary-btn" id="btn-switch-setup">
                Colocar bando de ${escapeHtml(names[1 - setupViewer])}
              </button>
            ` : ''}
            <button type="button" class="primary-btn" id="btn-start-battle" style="background:#fff;color:#1b1f2a;" ${iAmReady ? 'disabled' : ''}>
              ${isRealOnline ? (iAmReady ? 'Esperando...' : 'Listo para empezar') : 'Empezar batalla'}
            </button>
          </div>
        </div>
      ` : ''}

      ${s.pendingBattle ? `
        <div class="battle-overlay">
          <div class="battle-step-card">
            <div class="battle-step-head">Ataque de ${escapeHtml(names[s.pendingBattle.actor])}</div>
            <div class="battle-step-row">
              <div class="battle-fighter ${s.pendingBattle.actor === 0 ? 't0' : 't1'}">
                <img src="assets/icon-pulpos.jpg" alt="" class="battle-fighter-img" />
                <small>${escapeHtml(names[s.pendingBattle.actor])}</small>
                <strong>${escapeHtml(s.pendingBattle.attackerName)}</strong>
              </div>
              <span class="battle-vs-label">vs</span>
              <div class="battle-fighter ${s.pendingBattle.actor === 0 ? 't1' : 't0'}">
                <img src="assets/icon-pulpos.jpg" alt="" class="battle-fighter-img" />
                <small>${escapeHtml(names[1 - s.pendingBattle.actor])}</small>
                <strong>${escapeHtml(s.pendingBattle.defenderName)}</strong>
              </div>
            </div>
            <div class="battle-step-result">${escapeHtml(s.pendingBattle.text)}</div>
            ${s.status === 'playing' ? `<button type="button" class="primary-btn" id="btn-ack-battle">Continuar</button>` : `<button type="button" class="primary-btn" id="btn-play-again-modal">Jugar otra vez</button>`}
          </div>
        </div>
      ` : ''}

      ${s.status === 'finished' ? `
        <div class="end-banner">
          <div>
            <h3>Victoria de ${escapeHtml(names[s.winner])}</h3>
            <p>${escapeHtml(s.winReason)}</p>
          </div>
          <button type="button" class="primary-btn" id="btn-play-again">Jugar otra vez</button>
        </div>
      ` : ''}

      <div class="pulpo-layout pulpo-layout-10">
        <div class="panel" style="padding:12px;">
          <div class="pulpo-board pulpo-board-10">
            ${s.board.map((row, y) => row.map((p, x) => {
              if (isLake(x, y)) return `<div class="pulpo-cell lake" title="Lago"><span>Lago</span></div>`;
              const isTarget = moveTargets.has(`${x},${y}`);
              const isSel = uiSel && uiSel.x === x && uiSel.y === y;
              const isFromGhost = !isSetup && s.lastMove && s.lastMove.fx === x && s.lastMove.fy === y;
              if (!p) return `<button type="button" class="pulpo-cell empty ${isTarget ? 'target' : ''} ${isFromGhost && isNewMove ? 'origin-ghost' : ''}" data-px="${x}" data-py="${y}" ${isTarget ? '' : 'disabled'}></button>`;
              const info = PIECE_INFO[p.type] || PIECE_INFO['?'];
              const showFace = p.type !== '?' && (p.owner === viewer || p.revealed || s.status === 'finished');
              const bg = p.owner === 0 ? 'var(--terra)' : 'var(--cobalt)';
              const isDest = !isSetup && isNewMove && s.lastMove && s.lastMove.tx === x && s.lastMove.ty === y;
              const doSlide = isDest && (s.lastMove.kind === 'slide' || s.lastMove.kind === 'slide-attack');
              const doImpact = isDest && s.lastMove.kind === 'impact';
              const slideStyle = doSlide ? `--sx:${(s.lastMove.fx - x) * 105}%;--sy:${(s.lastMove.fy - y) * 105}%;` : '';
              return `<button type="button" class="pulpo-cell occupied ${doSlide ? 'just-moved' : ''} ${doImpact ? 'just-impact' : ''} ${isSel ? 'selected' : ''} ${isTarget ? 'attack-target' : ''}"
                data-px="${x}" data-py="${y}"
                style="background:${bg};color:#fff;${slideStyle}"
                title="${showFace ? info.name : 'Pieza oculta'}">
                ${showFace
                  ? (info.img
                    ? `<img src="${info.img}" alt="${info.name}" class="pulpo-tok-img" />`
                    : info.svgPearl
                      ? pearlSvg
                      : `<img src="assets/icon-pulpos.jpg" alt="${info.name}" class="pulpo-unit-img-10" /><span class="pulpo-rank-pill-10">${info.short}</span>`)
                  : `<span style="opacity:0.78;font-weight:800;">?</span>`}
              </button>`;
            }).join('')).join('')}
          </div>
        </div>

        <div class="panel">
          <h3>Ejército oficial (40 piezas)</h3>
          <div style="display:flex;flex-direction:column;gap:6px;font-size:0.8rem;line-height:1.4;">
            <div><strong>1 Perla</strong> — Si la pierdes, pierdes.</div>
            <div><strong>6 Bombas</strong> — Solo las quita el 3.</div>
            <div><strong>1 Espía (1)</strong> — Gana al 10 si ataca primero.</div>
            <div><strong>8 Exploradores (2)</strong> — Mueven en línea recta.</div>
            <div><strong>5 Desactivadores (3)</strong> — Retiran Bombas.</div>
            <div><strong>4x4 · 4x5 · 4x6 · 3x7 · 2x8 · 1x9 · 1 Jefe (10)</strong></div>
            <div style="color:var(--muted);padding-top:6px;border-top:1px solid var(--border);">2 lagos 2x2 bloquean el paso en el centro.</div>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-restart-pulpo')?.addEventListener('click', () => { uiSel = null; restart(); });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => { uiSel = null; restart(); });
  container.querySelector('#btn-play-again-modal')?.addEventListener('click', () => { uiSel = null; restart(); });
  container.querySelector('#btn-reveal-pulpo')?.addEventListener('click', () => dispatch({ type: 'localReveal', player: active }));
  container.querySelector('#btn-switch-setup')?.addEventListener('click', () => { uiSel = null; dispatch({ type: 'switchSetupViewer' }); });
  container.querySelector('#btn-start-battle')?.addEventListener('click', () => {
    uiSel = null;
    dispatch({ type: 'startBattle', onlineReady: Boolean(isRealOnline) });
  });
  container.querySelector('#btn-ack-battle')?.addEventListener('click', () => { uiSel = null; dispatch({ type: 'ackBattle' }); });

  container.querySelectorAll('[data-px]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!canAct) return;
      const x = Number(btn.dataset.px), y = Number(btn.dataset.py);
      const cell = s.board[y][x];
      if (isSetup) {
        if (!cell || cell.owner !== viewer) return;
        if (!uiSel) { uiSel = { x, y }; renderGame(container, s, ctx); }
        else if (uiSel.x === x && uiSel.y === y) { uiSel = null; renderGame(container, s, ctx); }
        else { const ax = uiSel.x, ay = uiSel.y; uiSel = null; dispatch({ type: 'swap', ax, ay, bx: x, by: y }, viewer); }
        return;
      }
      if (moveTargets.has(`${x},${y}`) && uiSel) {
        const fx = uiSel.x, fy = uiSel.y; uiSel = null;
        dispatch({ type: 'move', fx, fy, tx: x, ty: y });
        return;
      }
      if (cell && cell.owner === active && PIECE_INFO[cell.type]?.movable) {
        uiSel = (uiSel && uiSel.x === x && uiSel.y === y) ? null : { x, y };
        renderGame(container, s, ctx);
      }
    });
  });
}
