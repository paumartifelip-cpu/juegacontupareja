// Fuga de la Cárcel — Reglas oficiales completas de Quoridor (9x9, 10 barrotes por jugador, salto y salto diagonal, BFS anti-encierro)
import { escapeHtml, uid } from '../utils.js?v=34';

export const SIZE = 9;
export const START_WALLS = 10;

export function createInitialState() {
  return {
    uid: uid(),
    game: 'fugaCarcel',
    pawns: [
      { x: 4, y: 8 }, // Jugador 0 (Naranja) -> meta fila y = 0 (Salida Norte)
      { x: 4, y: 0 }, // Jugador 1 (Azul)    -> meta fila y = 8 (Salida Sur)
    ],
    wallsLeft: [START_WALLS, START_WALLS],
    walls: [], // { x: 0..7, y: 0..7, dir: 'h' | 'v', owner: 0 | 1 }
    turn: 0,
    status: 'playing',
    winner: null,
    winReason: '',
    lastMove: null,
    lastLog: 'Llega a la salida opuesta antes que tu pareja o planta barrotes para hacerla dar un rodeo.',
    showRules: false,
  };
}

function isInside(x, y) {
  return x >= 0 && x < SIZE && y >= 0 && y < SIZE;
}

export function isEdgeBlocked(walls, x1, y1, x2, y2) {
  if (!isInside(x1, y1) || !isInside(x2, y2)) return true;
  if (Math.abs(x1 - x2) + Math.abs(y1 - y2) !== 1) return true;

  if (y1 === y2) {
    // Horizontal movement between (minX, y1) and (minX+1, y1)
    const minX = Math.min(x1, x2);
    const y = y1;
    return walls.some(w => w.dir === 'v' && w.x === minX && (w.y === y || w.y === y - 1));
  }
  // Vertical movement between (x1, minY) and (x1, minY+1)
  const minY = Math.min(y1, y2);
  const x = x1;
  return walls.some(w => w.dir === 'h' && w.y === minY && (w.x === x || w.x === x - 1));
}

export function shortestPath(walls, start, goalRow) {
  const queue = [{ x: start.x, y: start.y, dist: 0, prev: null }];
  const visited = new Set([`${start.x},${start.y}`]);
  const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];

  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.y === goalRow) {
      const path = [];
      let node = cur;
      while (node) {
        path.push({ x: node.x, y: node.y });
        node = node.prev;
      }
      path.reverse();
      return { dist: cur.dist, path };
    }
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (!isInside(nx, ny) || visited.has(key)) continue;
      if (isEdgeBlocked(walls, cur.x, cur.y, nx, ny)) continue;
      visited.add(key);
      queue.push({ x: nx, y: ny, dist: cur.dist + 1, prev: cur });
    }
  }
  return { dist: Infinity, path: [] };
}

export function canPlaceWall(s, owner, wx, wy, dir) {
  if (s.wallsLeft[owner] <= 0) return false;
  if (dir !== 'h' && dir !== 'v') return false;
  if (!Number.isInteger(wx) || !Number.isInteger(wy)) return false;
  if (wx < 0 || wx >= SIZE - 1 || wy < 0 || wy >= SIZE - 1) return false;

  // Check exact overlap, perpendicular crossing, and half-segment overlap
  for (const w of s.walls) {
    if (w.x === wx && w.y === wy) return false; // same spot or crossing
    if (w.dir === dir) {
      if (dir === 'h' && w.y === wy && Math.abs(w.x - wx) === 1) return false;
      if (dir === 'v' && w.x === wx && Math.abs(w.y - wy) === 1) return false;
    }
  }

  // Official anti-trap rule: both players must keep at least 1 valid path to their exit row
  const testWalls = [...s.walls, { x: wx, y: wy, dir, owner }];
  if (shortestPath(testWalls, s.pawns[0], 0).dist === Infinity) return false;
  if (shortestPath(testWalls, s.pawns[1], SIZE - 1).dist === Infinity) return false;
  return true;
}

export function getLegalPawnMoves(s, owner) {
  const me = s.pawns[owner];
  const opp = s.pawns[1 - owner];
  const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const moves = [];
  const seen = new Set();

  const add = (x, y) => {
    const k = `${x},${y}`;
    if (isInside(x, y) && !seen.has(k)) {
      seen.add(k);
      moves.push({ x, y });
    }
  };

  for (const [dx, dy] of dirs) {
    const nx = me.x + dx;
    const ny = me.y + dy;
    if (!isInside(nx, ny) || isEdgeBlocked(s.walls, me.x, me.y, nx, ny)) continue;

    if (nx === opp.x && ny === opp.y) {
      // Official jump rule: try straight jump first
      const jx = opp.x + dx;
      const jy = opp.y + dy;
      if (isInside(jx, jy) && !isEdgeBlocked(s.walls, opp.x, opp.y, jx, jy)) {
        add(jx, jy);
      } else {
        // Blocked behind opponent -> allow diagonal jumps left/right if no side wall blocks
        const sides = dx === 0 ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]];
        for (const [sx, sy] of sides) {
          const lx = opp.x + sx;
          const ly = opp.y + sy;
          if (isInside(lx, ly) && !isEdgeBlocked(s.walls, opp.x, opp.y, lx, ly)) {
            add(lx, ly);
          }
        }
      }
    } else {
      add(nx, ny);
    }
  }
  return moves;
}

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);

  if (action.type === 'toggleRules') {
    s.showRules = !s.showRules;
    return { state: s, sound: 'click' };
  }

  if (s.status !== 'playing' || actorIndex !== s.turn) return { state: s };

  if (action.type === 'move') {
    const { x, y } = action;
    const legal = getLegalPawnMoves(s, actorIndex);
    if (!legal.some(m => m.x === x && m.y === y)) return { state: s };

    const from = s.pawns[actorIndex];
    s.pawns[actorIndex] = { x, y };
    s.lastMove = { kind: 'pawn', owner: actorIndex, fx: from.x, fy: from.y, tx: x, ty: y, ts: Date.now() };
    const jumped = Math.abs(x - from.x) + Math.abs(y - from.y) > 1;
    s.lastLog = jumped ? 'Saltó por encima del rival.' : 'Avanzó su ficha.';

    const goalRow = actorIndex === 0 ? 0 : SIZE - 1;
    if (y === goalRow) {
      s.status = 'finished';
      s.winner = actorIndex;
      s.winReason = 'Escapó por la salida contraria.';
      s.lastLog = s.winReason;
      return { state: s, sound: 'win' };
    }

    s.turn = 1 - actorIndex;
    return { state: s, sound: 'place' };
  }

  if (action.type === 'placeWall') {
    const { x, y, dir } = action;
    if (!canPlaceWall(s, actorIndex, x, y, dir)) {
      return { state: s, toast: 'No puedes poner ese barrote ahí (se cruza o encierra al rival).' };
    }
    s.walls.push({ x, y, dir, owner: actorIndex });
    s.wallsLeft[actorIndex] -= 1;
    s.lastMove = { kind: 'wall', owner: actorIndex, x, y, dir, ts: Date.now() };
    s.lastLog = `Colocó un barrote ${dir === 'h' ? 'horizontal' : 'vertical'} (${s.wallsLeft[actorIndex]} restantes).`;
    s.turn = 1 - actorIndex;
    return { state: s, sound: 'dice' };
  }

  return { state: s };
}

let uiTool = 'move'; // 'move' | 'h' | 'v'
let lastGameUid = null;
let lastAnimTs = 0;

export function renderGame(container, s, ctx) {
  if (s.uid && s.uid !== lastGameUid) {
    lastGameUid = s.uid;
    uiTool = 'move';
    lastAnimTs = 0;
  }

  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const active = s.turn;
  const canAct = s.status === 'playing' && (!isOnline || myIndex === active);
  if (uiTool !== 'move' && s.wallsLeft[active] <= 0) uiTool = 'move';

  const isNewAnim = Boolean(s.lastMove && s.lastMove.ts !== lastAnimTs);
  if (isNewAnim) lastAnimTs = s.lastMove.ts;

  const legalMoves = canAct && uiTool === 'move' ? getLegalPawnMoves(s, active) : [];
  const moveSet = new Set(legalMoves.map(m => `${m.x},${m.y}`));

  const d0 = shortestPath(s.walls, s.pawns[0], 0).dist;
  const d1 = shortestPath(s.walls, s.pawns[1], SIZE - 1).dist;

  // Render cells + placed walls + interactive wall grooves
  let cellsHtml = '';
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const isGoal0 = y === 0;
      const isGoal1 = y === SIZE - 1;
      const isTarget = moveSet.has(`${x},${y}`);
      const hasP0 = s.pawns[0].x === x && s.pawns[0].y === y;
      const hasP1 = s.pawns[1].x === x && s.pawns[1].y === y;
      const pClass = hasP0 ? 'p0' : hasP1 ? 'p1' : '';
      const didSlide = isNewAnim && s.lastMove?.kind === 'pawn' && s.lastMove.tx === x && s.lastMove.ty === y;
      const slideStyle = didSlide
        ? `--sx:${(s.lastMove.fx - x) * 100}%;--sy:${(s.lastMove.fy - y) * 100}%;`
        : '';

      cellsHtml += `<button type="button"
        class="jail-cell ${isGoal0 ? 'goal-p0' : ''} ${isGoal1 ? 'goal-p1' : ''} ${isTarget ? 'is-target' : ''}"
        style="grid-column:${x + 1};grid-row:${y + 1};"
        data-jx="${x}" data-jy="${y}"
        ${isTarget ? '' : 'disabled'}>
        ${(hasP0 || hasP1) ? `<span class="jail-pawn ${pClass} ${didSlide ? 'did-slide' : ''}" style="${slideStyle}"></span>` : ''}
      </button>`;
    }
  }

  // Placed steel walls positioned using percentage coordinates on the 9x9 overlay layer
  const stepPct = 100 / SIZE;
  const wallsHtml = s.walls.map(w => {
    const isNewWall = isNewAnim && s.lastMove?.kind === 'wall' && s.lastMove.x === w.x && s.lastMove.y === w.y && s.lastMove.dir === w.dir;
    if (w.dir === 'h') {
      return `<div class="jail-wall is-h ${w.owner === 0 ? 'w0' : 'w1'} ${isNewWall ? 'is-new' : ''}"
        style="left:${w.x * stepPct}%;top:${(w.y + 1) * stepPct}%;width:${stepPct * 2}%;"></div>`;
    }
    return `<div class="jail-wall is-v ${w.owner === 0 ? 'w0' : 'w1'} ${isNewWall ? 'is-new' : ''}"
      style="left:${(w.x + 1) * stepPct}%;top:${w.y * stepPct}%;height:${stepPct * 2}%;"></div>`;
  }).join('');

  // Interactive wall slots only when a wall tool ('h' or 'v') is active
  let wallSlotsHtml = '';
  if (canAct && (uiTool === 'h' || uiTool === 'v')) {
    for (let wy = 0; wy < SIZE - 1; wy++) {
      for (let wx = 0; wx < SIZE - 1; wx++) {
        if (!canPlaceWall(s, active, wx, wy, uiTool)) continue;
        if (uiTool === 'h') {
          wallSlotsHtml += `<button type="button" class="jail-wall-slot is-h"
            style="left:${wx * stepPct}%;top:${(wy + 1) * stepPct}%;width:${stepPct * 2}%;"
            data-wx="${wx}" data-wy="${wy}" data-wdir="h" aria-label="Poner barrote horizontal"></button>`;
        } else {
          wallSlotsHtml += `<button type="button" class="jail-wall-slot is-v"
            style="left:${(wx + 1) * stepPct}%;top:${wy * stepPct}%;height:${stepPct * 2}%;"
            data-wx="${wx}" data-wy="${wy}" data-wdir="v" aria-label="Poner barrote vertical"></button>`;
        }
      }
    }
  }

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-header">
        <div class="game-status-line">${escapeHtml(s.lastLog)}</div>
        <div class="player-chips">
          <span class="badge">${escapeHtml(names[0])}: ${d0} pasos · ${s.wallsLeft[0]} barr</span>
          <span class="badge">${escapeHtml(names[1])}: ${d1} pasos · ${s.wallsLeft[1]} barr</span>
          <button type="button" class="ghost-btn" id="btn-restart-fuga">Reiniciar</button>
        </div>
      </div>

      ${s.status === 'finished' ? `
        <div class="end-banner">
          <div>
            <h3>Victoria de ${escapeHtml(names[s.winner])}</h3>
            <p>${escapeHtml(s.winReason)}</p>
          </div>
          <button type="button" class="primary-btn" id="btn-play-again">Revancha</button>
        </div>
      ` : ''}

      <div class="fuga-layout">
        <div class="jail-board-wrap">
          <div class="jail-exit-label top">SALIDA DE ${escapeHtml(names[0]).toUpperCase()}</div>
          <div class="jail-board">
            ${cellsHtml}
            <div class="jail-wall-layer">
              ${wallsHtml}
              ${wallSlotsHtml}
            </div>
          </div>
          <div class="jail-exit-label bottom">SALIDA DE ${escapeHtml(names[1]).toUpperCase()}</div>
        </div>

        <aside class="panel fuga-side">
          <div class="fuga-player-box ${active === 0 && s.status === 'playing' ? 'is-turn p0' : ''}">
            <span class="fuga-dot p0"></span>
            <div>
              <strong>${escapeHtml(names[0])}</strong>
              <small>${s.wallsLeft[0]}/10 barrotes · ${d0} pasos a la salida</small>
            </div>
          </div>

          <div class="fuga-player-box ${active === 1 && s.status === 'playing' ? 'is-turn p1' : ''}">
            <span class="fuga-dot p1"></span>
            <div>
              <strong>${escapeHtml(names[1])}</strong>
              <small>${s.wallsLeft[1]}/10 barrotes · ${d1} pasos a la salida</small>
            </div>
          </div>

          <div class="fuga-tools">
            <div class="slot-label">Elige tu acción (${canAct ? 'Tu turno' : `Turno de ${escapeHtml(names[active])}`})</div>
            <button type="button" class="fuga-tool-btn ${uiTool === 'move' ? 'active' : ''}" id="btn-tool-move" ${canAct ? '' : 'disabled'}>
              Mover ficha (1 paso o salto)
            </button>
            <button type="button" class="fuga-tool-btn ${uiTool === 'h' ? 'active' : ''}" id="btn-tool-h" ${(!canAct || s.wallsLeft[active] <= 0) ? 'disabled' : ''}>
              Poner barrote horizontal (${s.wallsLeft[active]})
            </button>
            <button type="button" class="fuga-tool-btn ${uiTool === 'v' ? 'active' : ''}" id="btn-tool-v" ${(!canAct || s.wallsLeft[active] <= 0) ? 'disabled' : ''}>
              Poner barrote vertical (${s.wallsLeft[active]})
            </button>
          </div>

          <div class="fuga-tip">
            Regla sagrada: nunca puedes encerrar del todo a tu pareja. Siempre debe quedar al menos un camino libre hasta su salida.
          </div>
        </aside>
      </div>
    </div>
  `;

  container.querySelector('#btn-restart-fuga')?.addEventListener('click', () => { uiTool = 'move'; restart(); });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => { uiTool = 'move'; restart(); });

  container.querySelector('#btn-tool-move')?.addEventListener('click', () => { uiTool = 'move'; renderGame(container, s, ctx); });
  container.querySelector('#btn-tool-h')?.addEventListener('click', () => { uiTool = 'h'; renderGame(container, s, ctx); });
  container.querySelector('#btn-tool-v')?.addEventListener('click', () => { uiTool = 'v'; renderGame(container, s, ctx); });

  container.querySelectorAll('[data-jx]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!canAct || uiTool !== 'move') return;
      const x = Number(btn.dataset.jx), y = Number(btn.dataset.jy);
      if (!moveSet.has(`${x},${y}`)) return;
      dispatch({ type: 'move', x, y });
    });
  });

  container.querySelectorAll('[data-wx]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!canAct) return;
      const x = Number(btn.dataset.wx), y = Number(btn.dataset.wy);
      const dir = btn.dataset.wdir;
      uiTool = 'move';
      dispatch({ type: 'placeWall', x, y, dir });
    });
  });
}
