// Nuestro Piso — Reglas oficiales completas de Patchwork (9x9, 53 casillas, 33 piezas, bonus 7x7, 5 cojines 1x1, cero emojis)
import { escapeHtml, uid } from '../utils.js?v=17';

const TRACK_END = 53;
const INCOME_MARKS = [5, 11, 17, 23, 29, 35, 41, 47, 53];
const BONUS_PATCH_MARKS = [20, 26, 32, 38, 44]; // Primer jugador en cruzar gana 1 cojín 1x1 gratis
const GRID = 9;

const BASE_FURNITURE = [
  { name: 'Cojín',      cost: 2, time: 1, income: 0, color: '#cb5f2f', cells: [[0,0],[1,0]] },
  { name: 'Taburete',   cost: 2, time: 2, income: 1, color: '#2748a8', cells: [[0,0],[1,0],[0,1]] },
  { name: 'Alfombra',   cost: 3, time: 2, income: 1, color: '#f4d150', cells: [[0,0],[1,0],[2,0]] },
  { name: 'Cama doble', cost: 4, time: 3, income: 2, color: '#60b5e5', cells: [[0,0],[1,0],[0,1],[1,1]] },
  { name: 'Mesa salón', cost: 3, time: 3, income: 1, color: '#45a957', cells: [[0,0],[1,0],[2,0],[1,1]] },
  { name: 'Sofá en L',  cost: 5, time: 3, income: 2, color: '#cb5f2f', cells: [[0,0],[1,0],[2,0],[2,1]] },
  { name: 'Isla cocina',cost: 4, time: 4, income: 2, color: '#6c56e8', cells: [[0,0],[1,0],[1,1],[2,1]] },
  { name: 'Estantería', cost: 1, time: 2, income: 0, color: '#f09c5a', cells: [[0,0],[0,1],[0,2]] },
  { name: 'Escritorio', cost: 2, time: 3, income: 1, color: '#2748a8', cells: [[0,0],[1,0],[2,0],[0,1]] },
  { name: 'Salón XXL',  cost: 5, time: 4, income: 3, color: '#cb5f2f', cells: [[0,0],[1,0],[2,0],[1,1],[1,2]] },
  { name: 'Mueble TV',  cost: 3, time: 1, income: 1, color: '#45a957', cells: [[0,0],[1,0],[2,0],[3,0]] },
  { name: 'Zona verde', cost: 4, time: 2, income: 2, color: '#58b874', cells: [[0,0],[1,0],[1,1],[2,1],[2,2]] },
  { name: 'Lámpara',    cost: 1, time: 1, income: 0, color: '#f4d150', cells: [[0,0],[0,1]] },
  { name: 'Armario U',  cost: 6, time: 4, income: 3, color: '#6c56e8', cells: [[0,0],[1,0],[2,0],[0,1],[2,1]] },
  { name: 'Bañera',     cost: 2, time: 2, income: 1, color: '#60b5e5', cells: [[0,0],[1,0],[1,1]] },
  { name: 'Comedor',    cost: 3, time: 2, income: 2, color: '#ee6d5c', cells: [[0,0],[1,0],[0,1],[1,1]] },
  { name: 'Cocina L',   cost: 5, time: 3, income: 2, color: '#2748a8', cells: [[0,0],[1,0],[2,0],[3,0],[2,1]] },
  { name: 'Butaca',     cost: 2, time: 1, income: 1, color: '#cb5f2f', cells: [[0,0],[0,1],[1,1]] },
  { name: 'Sofá cama',  cost: 6, time: 5, income: 3, color: '#cb5f2f', cells: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]] },
  { name: 'Mesa centro',cost: 2, time: 2, income: 0, color: '#60b5e5', cells: [[0,0],[1,0],[1,1],[2,1]] },
  { name: 'Vestidor',   cost: 7, time: 4, income: 3, color: '#2748a8', cells: [[0,0],[1,0],[2,0],[3,0],[0,1],[1,1]] },
  { name: 'Pasillo',    cost: 3, time: 3, income: 1, color: '#45a957', cells: [[0,0],[0,1],[0,2],[0,3],[0,4]] },
  { name: 'Terraza',    cost: 4, time: 3, income: 2, color: '#58b874', cells: [[0,0],[1,0],[0,1],[1,1],[0,2]] },
  { name: 'Banco',      cost: 1, time: 3, income: 0, color: '#f4d150', cells: [[0,0],[1,0],[2,0],[3,0]] },
  { name: 'Biombo',     cost: 2, time: 4, income: 1, color: '#ee6d5c', cells: [[0,0],[0,1],[1,1],[1,2],[2,2]] },
  { name: 'Aparador',   cost: 5, time: 2, income: 2, color: '#6c56e8', cells: [[0,0],[1,0],[2,0],[1,1]] },
  { name: 'Despacho',   cost: 4, time: 4, income: 2, color: '#2748a8', cells: [[0,0],[1,0],[0,1],[0,2],[1,2]] },
  { name: 'Tocador',    cost: 3, time: 1, income: 1, color: '#f09c5a', cells: [[0,0],[1,0],[0,1]] },
  { name: 'Librería L', cost: 6, time: 3, income: 2, color: '#45a957', cells: [[0,0],[0,1],[0,2],[1,2],[2,2]] },
  { name: 'Isla bar',   cost: 5, time: 5, income: 3, color: '#60b5e5', cells: [[0,0],[1,0],[2,0],[2,1],[2,2]] },
  { name: 'Zapatero',   cost: 1, time: 2, income: 0, color: '#cb5f2f', cells: [[0,0],[1,0],[2,0]] },
  { name: 'Rincón té',  cost: 4, time: 2, income: 2, color: '#ee6d5c', cells: [[0,0],[1,0],[1,1],[2,1]] },
  { name: 'Cama king',  cost: 8, time: 6, income: 3, color: '#6c56e8', cells: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]] },
];

const FURNITURE = BASE_FURNITURE.map((item, idx) => ({ id: idx + 1, ...item }));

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

function cellsKey(cells) {
  return normalizeCells(cells)
    .map(([x, y]) => `${x},${y}`)
    .sort()
    .join('|');
}

function isValidOrientationOf(baseCells, candidateCells) {
  if (!Array.isArray(candidateCells) || candidateCells.length !== baseCells.length) return false;
  if (!candidateCells.every(c => Array.isArray(c) && c.length === 2 && Number.isInteger(c[0]) && Number.isInteger(c[1]))) {
    return false;
  }
  const target = cellsKey(candidateCells);
  let cur = normalizeCells(baseCells);
  for (let f = 0; f < 2; f++) {
    for (let r = 0; r < 4; r++) {
      if (cellsKey(cur) === target) return true;
      cur = rotateCells(cur);
    }
    cur = flipCells(cur);
  }
  return false;
}

function canPlace(board, cells, gx, gy) {
  return cells.every(([dx, dy]) => {
    const x = gx + dx;
    const y = gy + dy;
    return x >= 0 && x < GRID && y >= 0 && y < GRID && board[y][x] === null;
  });
}

function hasSolid7x7(board) {
  for (let y = 0; y <= GRID - 7; y++) {
    for (let x = 0; x <= GRID - 7; x++) {
      let ok = true;
      for (let dy = 0; dy < 7 && ok; dy++) {
        for (let dx = 0; dx < 7; dx++) {
          if (board[y + dy][x + dx] === null) { ok = false; break; }
        }
      }
      if (ok) return true;
    }
  }
  return false;
}

function computeTurn(pos) {
  if (pos[0] >= TRACK_END && pos[1] >= TRACK_END) return -1;
  return pos[0] <= pos[1] ? 0 : 1;
}

export function createInitialState() {
  return {
    uid: uid(),
    game: 'nuestroPiso',
    boards: [emptyBoard(), emptyBoard()],
    money: [5, 5],
    income: [0, 0],
    pos: [0, 0],
    shop: shuffle(FURNITURE),
    bonusMarksClaimed: [],
    bonus7x7Owner: null,
    status: 'playing',
    winner: null,
    lastLog: 'Tablero oficial 9x9, 53 días, 33 muebles, 5 cojines 1x1 y bonus +7 por cuadrado 7x7.',
    showRules: false,
  };
}

function countEmpty(board) {
  let e = 0;
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (board[y][x] === null) e++;
  return e;
}

function scorePlayer(s, p) {
  return s.money[p] - countEmpty(s.boards[p]) * 2 + (s.bonus7x7Owner === p ? 7 : 0);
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

function advancePlayer(s, p, days) {
  const oldPos = s.pos[p];
  const newPos = Math.min(TRACK_END, oldPos + days);
  s.pos[p] = newPos;
  let gained = 0;
  for (const m of INCOME_MARKS) {
    if (oldPos < m && newPos >= m) gained += s.income[p];
  }
  if (gained > 0) s.money[p] += gained;

  let freePatches = 0;
  for (const bm of BONUS_PATCH_MARKS) {
    if (!s.bonusMarksClaimed.includes(bm) && oldPos < bm && newPos >= bm) {
      s.bonusMarksClaimed.push(bm);
      freePatches += 1;
    }
  }
  for (let k = 0; k < freePatches; k++) {
    let placed = false;
    for (let y = 0; y < GRID && !placed; y++) {
      for (let x = 0; x < GRID && !placed; x++) {
        if (s.boards[p][y][x] === null) {
          s.boards[p][y][x] = '#d9a441';
          placed = true;
        }
      }
    }
  }
  return { gained, freePatches };
}

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);

  if (action.type === 'toggleRules') {
    s.showRules = !s.showRules;
    return { state: s, sound: 'click' };
  }

  if (s.status !== 'playing') return { state: s };
  const active = computeTurn(s.pos);
  if (actorIndex !== active) return { state: s };

  if (action.type === 'pass') {
    const other = 1 - active;
    const target = Math.min(TRACK_END, s.pos[other] + 1);
    const steps = Math.max(1, target - s.pos[active]);
    const { gained, freePatches } = advancePlayer(s, active, steps);
    s.money[active] += steps;
    s.lastLog = `Descansó ${steps} día(s) (+${steps} mon${gained ? `, +${gained} paga` : ''}${freePatches ? `, +${freePatches} cojín 1x1` : ''}).`;
    const sound = checkFinish(s);
    return { state: s, sound };
  }

  if (action.type === 'buy') {
    const { marketIndex, cells, gx, gy } = action;
    if (!Number.isInteger(gx) || !Number.isInteger(gy)) return { state: s };
    if (marketIndex < 0 || marketIndex >= Math.min(3, s.shop.length)) return { state: s };
    const item = s.shop[marketIndex];
    if (s.money[active] < item.cost) return { state: s };
    if (!isValidOrientationOf(item.cells, cells)) return { state: s };
    const norm = normalizeCells(cells);
    if (!canPlace(s.boards[active], norm, gx, gy)) return { state: s };

    s.money[active] -= item.cost;
    for (const [dx, dy] of norm) s.boards[active][gy + dy][gx + dx] = item.color;
    s.income[active] += item.income;
    const { gained, freePatches } = advancePlayer(s, active, item.time);
    s.shop.splice(marketIndex, 1);

    let bonusMsg = '';
    if (s.bonus7x7Owner === null && hasSolid7x7(s.boards[active])) {
      s.bonus7x7Owner = active;
      bonusMsg = ' Bonus 7x7 (+7 pts).';
    }
    s.lastLog = `Colocó ${item.name} (-${item.cost} mon, +${item.time}d${gained ? `, +${gained} paga` : ''}${freePatches ? `, +${freePatches} cojín 1x1` : ''}).${bonusMsg}`;
    const sound = checkFinish(s);
    return { state: s, sound };
  }

  return { state: s };
}

let uiSelectedIdx = null;
let uiCells = null;
let uiHover = null;
let lastGameUid = null;

export function renderGame(container, s, ctx) {
  if (s.uid && s.uid !== lastGameUid) {
    lastGameUid = s.uid;
    uiSelectedIdx = null;
    uiCells = null;
    uiHover = null;
  }

  const { isOnline, myIndex, names, dispatch, restart, toast } = ctx;
  const active = computeTurn(s.pos);
  const canAct = s.status === 'playing' && (!isOnline || myIndex === active);

  if (uiSelectedIdx !== null && uiSelectedIdx >= Math.min(3, s.shop.length)) {
    uiSelectedIdx = null;
    uiCells = null;
  }

  const offers = s.shop.slice(0, 3);
  const sc0 = scorePlayer(s, 0);
  const sc1 = scorePlayer(s, 1);
  const empty0 = countEmpty(s.boards[0]);
  const empty1 = countEmpty(s.boards[1]);

  const renderShape = (cells, color) => {
    const norm = normalizeCells(cells);
    const maxX = Math.max(...norm.map(c => c[0])) + 1;
    const maxY = Math.max(...norm.map(c => c[1])) + 1;
    const set = new Set(norm.map(([x, y]) => `${x},${y}`));
    let html = `<div class="mini-shape" style="grid-template-columns:repeat(${maxX},13px);">`;
    for (let y = 0; y < maxY; y++) {
      for (let x = 0; x < maxX; x++) {
        html += `<div class="mini-shape-cell" style="background:${set.has(`${x},${y}`) ? color : 'transparent'}"></div>`;
      }
    }
    html += `</div>`;
    return html;
  };

  const renderFloorplan = (pIdx) => {
    const sc = pIdx === 0 ? sc0 : sc1;
    const emp = pIdx === 0 ? empty0 : empty1;
    return `
      <div class="panel" style="${pIdx === active && s.status === 'playing' ? 'border:2px solid var(--sky);' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;">
          <h3 style="margin:0;">${escapeHtml(names[pIdx])}${s.bonus7x7Owner === pIdx ? ' (+7)' : ''}</h3>
          <span class="badge ${pIdx === active && s.status === 'playing' ? 'time' : ''}">
            ${pIdx === active && s.status === 'playing' ? 'En turno' : `${sc} pts`}
          </span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px;text-align:center;">
          <div style="background:var(--soft);border-radius:12px;padding:7px 4px;">
            <div style="font-size:0.65rem;color:var(--muted);font-weight:700;">DINERO</div>
            <strong style="font-size:0.9rem;">${s.money[pIdx]}</strong>
          </div>
          <div style="background:var(--soft);border-radius:12px;padding:7px 4px;">
            <div style="font-size:0.65rem;color:var(--muted);font-weight:700;">PAGA</div>
            <strong style="font-size:0.9rem;">+${s.income[pIdx]}</strong>
          </div>
          <div style="background:var(--soft);border-radius:12px;padding:7px 4px;">
            <div style="font-size:0.65rem;color:var(--muted);font-weight:700;">DÍA</div>
            <strong style="font-size:0.9rem;">${s.pos[pIdx]}/${TRACK_END}</strong>
          </div>
          <div style="background:var(--soft);border-radius:12px;padding:7px 4px;">
            <div style="font-size:0.65rem;color:var(--muted);font-weight:700;">HUECOS</div>
            <strong style="font-size:0.9rem;">${emp}</strong>
          </div>
        </div>

        <div class="quilt-grid quilt-9" data-board="${pIdx}">
          ${s.boards[pIdx].map((row, y) => row.map((col, x) =>
            `<div class="quilt-cell" data-x="${x}" data-y="${y}" data-bp="${pIdx}" style="${col ? `background:${col};` : ''}"></div>`
          ).join('')).join('')}
        </div>
      </div>
    `;
  };

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-header">
        <div class="game-status-line">${escapeHtml(s.lastLog)}</div>
        <div class="player-chips">
          <span class="badge">${s.shop.length} muebles restantes</span>
          <button type="button" class="ghost-btn" id="btn-restart-piso">Reiniciar</button>
        </div>
      </div>

      ${s.status === 'finished' ? `
        <div class="end-banner">
          <div>
            <h3>${s.winner === 'tie' ? 'Empate perfecto' : `Gana ${escapeHtml(names[s.winner])}`}</h3>
            <p>${escapeHtml(names[0])}: ${sc0} pts · ${escapeHtml(names[1])}: ${sc1} pts (dinero - 2x huecos + bonus 7x7)</p>
          </div>
          <button type="button" class="primary-btn" id="btn-play-again">Amueblar otro piso</button>
        </div>
      ` : ''}

      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:8px;">
          <h3 style="margin:0;">Calendario 0-53 (amarillo = paga, borde = cojín 1x1)</h3>
          <span style="font-size:0.8rem;color:var(--muted);font-weight:700;">${escapeHtml(names[0])}: día ${s.pos[0]} · ${escapeHtml(names[1])}: día ${s.pos[1]}</span>
        </div>
        <div class="track-row" style="gap:2px;">
          ${Array.from({ length: TRACK_END + 1 }, (_, d) => {
            const has0 = s.pos[0] === d;
            const has1 = s.pos[1] === d;
            const isPay = INCOME_MARKS.includes(d);
            const isPatch = BONUS_PATCH_MARKS.includes(d) && !s.bonusMarksClaimed.includes(d);
            return `<div class="track-cell ${(has0 || has1) ? 'active' : ''}" style="min-width:16px;padding:4px 0;font-size:0.58rem;${isPay && !has0 && !has1 ? 'background:#fff4cc;color:#9a6e04;' : ''}${isPatch ? 'outline:1.5px solid #cb5f2f;' : ''}">
              ${d === TRACK_END ? 'FIN' : (has0 && has1 ? '1/2' : has0 ? '1' : has1 ? '2' : d)}
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="panel">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
          <div>
            <h3 style="margin:0;">Tienda (siguientes 3 muebles)</h3>
            <span style="font-size:0.82rem;color:var(--muted);">${canAct ? (uiCells ? 'Pulsa una casilla de tu plano 9x9 para colocar el mueble (o gíralo).' : 'Elige un mueble de la tienda o descansa para cobrar.') : `Turno de ${escapeHtml(names[active])}...`}</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${uiCells ? `
              <button type="button" class="secondary-btn" style="padding:8px 14px;font-size:0.84rem;" id="btn-rot">Girar</button>
              <button type="button" class="secondary-btn" style="padding:8px 14px;font-size:0.84rem;" id="btn-flip">Voltear</button>
            ` : ''}
            <button type="button" class="teal-btn" style="padding:8px 16px;font-size:0.84rem;" id="btn-pass" ${canAct ? '' : 'disabled'}>Descansar y cobrar</button>
          </div>
        </div>

        <div class="patch-market">
          ${offers.length ? offers.map((item, i) => {
            const afford = canAct && s.money[active] >= item.cost;
            return `
              <button type="button" class="patch-offer ${uiSelectedIdx === i ? 'selected' : ''} ${!afford ? 'disabled' : ''}" data-offer="${i}" ${afford ? '' : 'disabled'}>
                <div style="font-size:0.8rem;font-weight:800;color:var(--ink);">${escapeHtml(item.name)}</div>
                ${renderShape(uiSelectedIdx === i && uiCells ? uiCells : item.cells, item.color)}
                <div style="display:flex;gap:8px;font-size:0.76rem;font-weight:700;color:var(--muted);">
                  <span>${item.cost} mon</span>
                  <span>${item.time}d</span>
                  <span style="color:#9a6e04;">+${item.income} paga</span>
                </div>
              </button>
            `;
          }).join('') : `<p style="color:var(--muted);margin:0;">Se acabó el catálogo. Descansad hasta el día 53.</p>`}
        </div>
      </div>

      <div class="patch-layout">
        ${renderFloorplan(0)}
        ${renderFloorplan(1)}
      </div>
    </div>
  `;

  container.querySelector('#btn-restart-piso')?.addEventListener('click', () => { uiSelectedIdx = null; uiCells = null; restart(); });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => { uiSelectedIdx = null; uiCells = null; restart(); });
  container.querySelector('#btn-pass')?.addEventListener('click', () => { uiSelectedIdx = null; uiCells = null; dispatch({ type: 'pass' }); });
  container.querySelector('#btn-rot')?.addEventListener('click', () => { if (!uiCells) return; uiCells = rotateCells(uiCells); renderGame(container, s, ctx); });
  container.querySelector('#btn-flip')?.addEventListener('click', () => { if (!uiCells) return; uiCells = flipCells(uiCells); renderGame(container, s, ctx); });

  container.querySelectorAll('[data-offer]').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.offer);
      if (uiSelectedIdx === i) { uiSelectedIdx = null; uiCells = null; }
      else { uiSelectedIdx = i; uiCells = normalizeCells(s.shop[i].cells); }
      renderGame(container, s, ctx);
    });
  });

  container.querySelectorAll(`[data-bp="${active}"]`).forEach(cell => {
    cell.addEventListener('mouseenter', () => {
      if (!uiCells || !canAct) return;
      uiHover = [Number(cell.dataset.x), Number(cell.dataset.y)];
      const ok = canPlace(s.boards[active], uiCells, uiHover[0], uiHover[1]);
      container.querySelectorAll(`[data-bp="${active}"]`).forEach(c => c.classList.remove('preview-ok', 'preview-bad'));
      for (const [dx, dy] of uiCells) {
        const target = container.querySelector(`[data-bp="${active}"][data-x="${uiHover[0]+dx}"][data-y="${uiHover[1]+dy}"]`);
        if (target) target.classList.add(ok ? 'preview-ok' : 'preview-bad');
      }
    });
    cell.addEventListener('click', () => {
      if (!uiCells || !canAct || uiSelectedIdx === null) return;
      const gx = Number(cell.dataset.x), gy = Number(cell.dataset.y);
      if (!canPlace(s.boards[active], uiCells, gx, gy)) {
        toast?.('No cabe ahí: prueba otra esquina o pulsa Girar.');
        return;
      }
      const idx = uiSelectedIdx, cells = uiCells;
      uiSelectedIdx = null; uiCells = null; uiHover = null;
      dispatch({ type: 'buy', marketIndex: idx, cells, gx, gy });
    });
  });
}
