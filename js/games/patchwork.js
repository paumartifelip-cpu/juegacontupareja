// Colcha de Parches — Puzle espacial acogedor para dos (inspirado en Patchwork)

const TRACK_END = 28;
const INCOME_MARKS = [5, 10, 15, 20, 25];
const GRID = 7;

const RAW_PATCHES = [
  { id: 1, cost: 2, time: 1, buttons: 0, color: '#e87254', cells: [[0,0],[1,0]] },
  { id: 2, cost: 2, time: 2, buttons: 1, color: '#4ea898', cells: [[0,0],[1,0],[0,1]] },
  { id: 3, cost: 3, time: 2, buttons: 1, color: '#e9c46a', cells: [[0,0],[1,0],[2,0]] },
  { id: 4, cost: 4, time: 3, buttons: 2, color: '#b388eb', cells: [[0,0],[1,0],[0,1],[1,1]] },
  { id: 5, cost: 3, time: 3, buttons: 1, color: '#72b5f2', cells: [[0,0],[1,0],[2,0],[1,1]] },
  { id: 6, cost: 5, time: 3, buttons: 2, color: '#e5989b', cells: [[0,0],[1,0],[2,0],[2,1]] },
  { id: 7, cost: 4, time: 4, buttons: 2, color: '#6fd19f', cells: [[0,0],[1,0],[1,1],[2,1]] },
  { id: 8, cost: 1, time: 2, buttons: 0, color: '#f4a261', cells: [[0,0],[0,1],[0,2]] },
  { id: 9, cost: 2, time: 3, buttons: 1, color: '#e76f51', cells: [[0,0],[1,0],[2,0],[0,1]] },
  { id: 10, cost: 5, time: 4, buttons: 3, color: '#e9c46a', cells: [[0,0],[1,0],[2,0],[1,1],[1,2]] },
  { id: 11, cost: 3, time: 1, buttons: 1, color: '#58b88c', cells: [[0,0],[1,0],[2,0],[3,0]] },
  { id: 12, cost: 4, time: 2, buttons: 2, color: '#d489ad', cells: [[0,0],[1,0],[1,1],[2,1],[2,2]] },
  { id: 13, cost: 1, time: 1, buttons: 0, color: '#9ec1ff', cells: [[0,0],[0,1]] },
  { id: 14, cost: 6, time: 4, buttons: 3, color: '#e87254', cells: [[0,0],[1,0],[2,0],[0,1],[2,1]] },
  { id: 15, cost: 2, time: 2, buttons: 1, color: '#86e3b8', cells: [[0,0],[1,0],[1,1]] },
  { id: 16, cost: 3, time: 2, buttons: 2, color: '#f6bd60', cells: [[0,0],[1,0],[0,1],[1,1]] },
  { id: 17, cost: 5, time: 3, buttons: 2, color: '#84a59d', cells: [[0,0],[1,0],[2,0],[3,0],[2,1]] },
  { id: 18, cost: 2, time: 1, buttons: 1, color: '#f28482', cells: [[0,0],[0,1],[1,1]] },
];

function emptyBoard() {
  return Array.from({ length: GRID }, () => Array(GRID).fill(null));
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function normalizeCells(cells) {
  const minX = Math.min(...cells.map(c => c[0]));
  const minY = Math.min(...cells.map(c => c[1]));
  return cells.map(([x, y]) => [x - minX, y - minY]);
}

export function rotateCells(cells) {
  return normalizeCells(cells.map(([x, y]) => [-y, x]));
}

export function flipCells(cells) {
  return normalizeCells(cells.map(([x, y]) => [-x, y]));
}

function canPlace(board, cells, gx, gy) {
  return cells.every(([dx, dy]) => {
    const x = gx + dx;
    const y = gy + dy;
    return x >= 0 && x < GRID && y >= 0 && y < GRID && board[y][x] === null;
  });
}

function computeTurn(pos) {
  if (pos[0] >= TRACK_END && pos[1] >= TRACK_END) return -1;
  return pos[0] <= pos[1] ? 0 : 1;
}

export function createInitialState() {
  return {
    game: 'patchwork',
    boards: [emptyBoard(), emptyBoard()],
    buttons: [5, 5],
    income: [0, 0],
    pos: [0, 0],
    market: shuffle(RAW_PATCHES),
    status: 'playing', // playing | finished
    winner: null,
    lastLog: 'Elegid uno de los 3 primeros parches o avanzad para ganar botones.',
  };
}

function scorePlayer(s, p) {
  let empty = 0;
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (s.boards[p][y][x] === null) empty++;
    }
  }
  return s.buttons[p] - empty * 2;
}

function checkFinish(s) {
  if (s.pos[0] >= TRACK_END && s.pos[1] >= TRACK_END) {
    s.status = 'finished';
    const sc0 = scorePlayer(s, 0);
    const sc1 = scorePlayer(s, 1);
    s.winner = sc0 > sc1 ? 0 : sc1 > sc0 ? 1 : 'tie';
    return 'win';
  }
  return 'place';
}

function advancePlayer(s, p, steps) {
  const oldPos = s.pos[p];
  const newPos = Math.min(TRACK_END, oldPos + steps);
  s.pos[p] = newPos;
  let gained = 0;
  for (const m of INCOME_MARKS) {
    if (oldPos < m && newPos >= m) {
      gained += s.income[p];
    }
  }
  if (gained > 0) s.buttons[p] += gained;
  return gained;
}

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);
  if (s.status !== 'playing') return { state: s };
  const active = computeTurn(s.pos);
  if (actorIndex !== active) return { state: s };

  if (action.type === 'pass') {
    const other = 1 - active;
    const target = Math.min(TRACK_END, s.pos[other] + 1);
    const steps = Math.max(1, target - s.pos[active]);
    const incomeGained = advancePlayer(s, active, steps);
    s.buttons[active] += steps;
    s.lastLog = `Avanzó ${steps} casillas (+${steps} botones${incomeGained ? ` y +${incomeGained} de cosecha` : ''}).`;
    const sound = checkFinish(s);
    return { state: s, sound };
  }

  if (action.type === 'buy') {
    const { marketIndex, cells, gx, gy } = action;
    if (marketIndex < 0 || marketIndex >= Math.min(3, s.market.length)) return { state: s };
    const patch = s.market[marketIndex];
    if (s.buttons[active] < patch.cost) return { state: s };
    if (!canPlace(s.boards[active], cells, gx, gy)) return { state: s };

    s.buttons[active] -= patch.cost;
    for (const [dx, dy] of cells) {
      s.boards[active][gy + dy][gx + dx] = patch.color;
    }
    s.income[active] += patch.buttons;
    const inc = advancePlayer(s, active, patch.time);
    s.market.splice(marketIndex, 1);
    s.lastLog = `Cosió un parche (-${patch.cost}🔘, ${patch.time}⏱${inc ? `, +${inc}🔘 cosecha` : ''}).`;
    const sound = checkFinish(s);
    return { state: s, sound };
  }

  return { state: s };
}

let uiSelectedIdx = null;
let uiCells = null;
let uiHover = null;

export function renderGame(container, s, ctx) {
  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const active = computeTurn(s.pos);
  const canAct = s.status === 'playing' && (!isOnline || myIndex === active);

  if (uiSelectedIdx !== null && uiSelectedIdx >= Math.min(3, s.market.length)) {
    uiSelectedIdx = null;
    uiCells = null;
  }
  const offers = s.market.slice(0, 3);
  const sc0 = scorePlayer(s, 0);
  const sc1 = scorePlayer(s, 1);

  const renderShapeSvg = (cells, color) => {
    const norm = normalizeCells(cells);
    const maxX = Math.max(...norm.map(c => c[0])) + 1;
    const maxY = Math.max(...norm.map(c => c[1])) + 1;
    const set = new Set(norm.map(([x, y]) => `${x},${y}`));
    let html = `<div class="mini-shape" style="grid-template-columns:repeat(${maxX},14px);">`;
    for (let y = 0; y < maxY; y++) {
      for (let x = 0; x < maxX; x++) {
        html += `<div class="mini-shape-cell" style="background:${set.has(`${x},${y}`) ? color : 'transparent'}"></div>`;
      }
    }
    html += `</div>`;
    return html;
  };

  const renderQuilt = (pIdx) => {
    const interactive = canAct && pIdx === active && uiCells !== null;
    let previewSet = new Set();
    let previewOk = false;
    if (interactive && uiHover) {
      previewOk = canPlace(s.boards[pIdx], uiCells, uiHover[0], uiHover[1]);
      for (const [dx, dy] of uiCells) {
        const x = uiHover[0] + dx, y = uiHover[1] + dy;
        if (x >= 0 && x < GRID && y >= 0 && y < GRID) previewSet.add(`${x},${y}`);
      }
    }
    return `
      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 style="margin:0;">${pIdx === 0 ? '🧶' : '🧵'} ${names[pIdx]}</h3>
          <span class="badge ${pIdx === active && s.status === 'playing' ? 'time' : ''}">${pIdx === active && s.status === 'playing' ? 'Su turno' : `Puntos: ${pIdx === 0 ? sc0 : sc1}`}</span>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;font-size:0.84rem;color:var(--muted);margin-bottom:10px;">
          <span>🔘 Botones: <strong style="color:var(--text)">${s.buttons[pIdx]}</strong></span>
          <span>✨ Ingreso: <strong style="color:var(--gold)">+${s.income[pIdx]}</strong></span>
          <span>⏱ Tiempo: <strong style="color:var(--text)">${s.pos[pIdx]}/${TRACK_END}</strong></span>
          <span>Puntos: <strong style="color:var(--text)">${pIdx === 0 ? sc0 : sc1}</strong></span>
        </div>
        <div class="quilt-grid" data-board="${pIdx}">
          ${s.boards[pIdx].map((row, y) => row.map((col, x) => {
            const key = `${x},${y}`;
            const pv = previewSet.has(key) ? (previewOk ? 'preview-ok' : 'preview-bad') : '';
            return `<div class="quilt-cell ${pv}" data-x="${x}" data-y="${y}" data-bp="${pIdx}" style="${col ? `background:${col};border-color:rgba(255,255,255,0.22);` : ''}"></div>`;
          }).join('')).join('')}
        </div>
      </div>
    `;
  };

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-header">
        <div>
          <h2>🧵 Colcha de Parches</h2>
          <div class="game-status-line">${s.lastLog}</div>
        </div>
        <div class="player-chips">
          <div class="player-chip ${active === 0 ? 'active' : ''}">
            <span class="player-dot" style="background:var(--p1)"></span> ${names[0]} (${s.pos[0]}/${TRACK_END})
          </div>
          <div class="player-chip ${active === 1 ? 'active' : ''}">
            <span class="player-dot" style="background:var(--p2)"></span> ${names[1]} (${s.pos[1]}/${TRACK_END})
          </div>
          <button class="ghost-btn" id="btn-restart-pw">Reiniciar</button>
        </div>
      </div>

      ${s.status === 'finished' ? `
        <div class="end-banner">
          <div>
            <h3>${s.winner === 'tie' ? '🤝 ¡Empate precioso!' : `🏆 ¡Gana ${names[s.winner]}!`}</h3>
            <p style="margin:0;color:var(--muted);">${names[0]}: ${sc0} pts · ${names[1]}: ${sc1} pts (botones - 2×huecos).</p>
          </div>
          <button class="primary-btn" id="btn-play-again">Nueva colcha</button>
        </div>
      ` : ''}

      <div class="panel">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
          <div>
            <h3 style="margin:0;">Mercado de parches (elige uno de los 3)</h3>
            <span style="font-size:0.84rem;color:var(--muted);">
              ${canAct ? 'Selecciona un parche, rótalo si quieres y haz clic en tu colcha.' : 'Esperando al turno de tu pareja...'}
            </span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${uiCells ? `
              <button class="secondary-btn" style="padding:8px 12px;font-size:0.84rem;" id="btn-rot">↻ Rotar</button>
              <button class="secondary-btn" style="padding:8px 12px;font-size:0.84rem;" id="btn-flip">⇄ Voltear</button>
            ` : ''}
            <button class="teal-btn" style="padding:8px 14px;font-size:0.86rem;" id="btn-pass" ${canAct ? '' : 'disabled'}>
              Avanzar y cobrar botones
            </button>
          </div>
        </div>

        <div class="patch-market">
          ${offers.length ? offers.map((p, i) => {
            const afford = canAct && s.buttons[active] >= p.cost;
            return `
              <button type="button" class="patch-offer ${uiSelectedIdx === i ? 'selected' : ''} ${!afford ? 'disabled' : ''}"
                data-offer="${i}" ${afford ? '' : 'disabled'}>
                ${renderShapeSvg(uiSelectedIdx === i && uiCells ? uiCells : p.cells, p.color)}
                <div style="display:flex;gap:8px;font-size:0.82rem;font-weight:700;">
                  <span>🔘 ${p.cost}</span>
                  <span>⏱ ${p.time}</span>
                  <span style="color:var(--gold);">+${p.buttons}</span>
                </div>
              </button>
            `;
          }).join('') : `<p style="color:var(--muted);">¡Se acabaron los parches! Avanzad hasta la meta.</p>`}
        </div>
      </div>

      <div class="patch-layout">
        ${renderQuilt(0)}
        ${renderQuilt(1)}
      </div>
    </div>
  `;

  container.querySelector('#btn-restart-pw')?.addEventListener('click', () => {
    uiSelectedIdx = null; uiCells = null; uiHover = null;
    restart();
  });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => {
    uiSelectedIdx = null; uiCells = null; uiHover = null;
    restart();
  });

  container.querySelector('#btn-pass')?.addEventListener('click', () => {
    uiSelectedIdx = null; uiCells = null; uiHover = null;
    dispatch({ type: 'pass' });
  });

  container.querySelector('#btn-rot')?.addEventListener('click', () => {
    if (!uiCells) return;
    uiCells = rotateCells(uiCells);
    renderGame(container, s, ctx);
  });

  container.querySelector('#btn-flip')?.addEventListener('click', () => {
    if (!uiCells) return;
    uiCells = flipCells(uiCells);
    renderGame(container, s, ctx);
  });

  container.querySelectorAll('[data-offer]').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.offer);
      if (uiSelectedIdx === i) {
        uiSelectedIdx = null;
        uiCells = null;
      } else {
        uiSelectedIdx = i;
        uiCells = normalizeCells(s.market[i].cells);
      }
      renderGame(container, s, ctx);
    });
  });

  container.querySelectorAll(`[data-bp="${active}"]`).forEach(cell => {
    cell.addEventListener('mouseenter', () => {
      if (!uiCells || !canAct) return;
      uiHover = [Number(cell.dataset.x), Number(cell.dataset.y)];
      // light DOM preview update without full re-render
      const ok = canPlace(s.boards[active], uiCells, uiHover[0], uiHover[1]);
      container.querySelectorAll(`[data-bp="${active}"]`).forEach(c => c.classList.remove('preview-ok', 'preview-bad'));
      for (const [dx, dy] of uiCells) {
        const tx = uiHover[0] + dx, ty = uiHover[1] + dy;
        const target = container.querySelector(`[data-bp="${active}"][data-x="${tx}"][data-y="${ty}"]`);
        if (target) target.classList.add(ok ? 'preview-ok' : 'preview-bad');
      }
    });
    cell.addEventListener('click', () => {
      if (!uiCells || !canAct || uiSelectedIdx === null) return;
      const gx = Number(cell.dataset.x), gy = Number(cell.dataset.y);
      if (!canPlace(s.boards[active], uiCells, gx, gy)) return;
      const chosenIdx = uiSelectedIdx;
      const chosenCells = uiCells;
      uiSelectedIdx = null; uiCells = null; uiHover = null;
      dispatch({ type: 'buy', marketIndex: chosenIdx, cells: chosenCells, gx, gy });
    });
  });
}
