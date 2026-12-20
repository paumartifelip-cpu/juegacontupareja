// Nuestro Piso — Reglas oficiales completas de Patchwork (9x9, 53 casillas, 33 piezas, bonus 7x7, 5 cojines 1x1, cero emojis)
import { restartButton, endCard, mesaButton, linkButton } from '../mesa.js';
import { escapeHtml, uid, slug } from '../utils.js';

const TRACK_END = 53;
const INCOME_MARKS = [5, 11, 17, 23, 29, 35, 41, 47, 53];
const BONUS_PATCH_MARKS = [20, 26, 32, 38, 44]; // Primer jugador en cruzar gana 1 cojín 1x1 gratis
const GRID = 9;

const BASE_FURNITURE = [
  { name: 'Cojín',      cost: 2, time: 1, income: 0, color: '#d3a48d', cells: [[0,0],[1,0]] },
  { name: 'Taburete',   cost: 2, time: 2, income: 1, color: '#9db0c9', cells: [[0,0],[1,0],[0,1]] },
  { name: 'Alfombra',   cost: 3, time: 2, income: 1, color: '#e6d3a0', cells: [[0,0],[1,0],[2,0]] },
  { name: 'Cama doble', cost: 4, time: 3, income: 2, color: '#b3d0dc', cells: [[0,0],[1,0],[0,1],[1,1]] },
  { name: 'Mesa salón', cost: 3, time: 3, income: 1, color: '#b0c5a4', cells: [[0,0],[1,0],[2,0],[1,1]] },
  { name: 'Sofá en L',  cost: 5, time: 3, income: 2, color: '#d3a48d', cells: [[0,0],[1,0],[2,0],[2,1]] },
  { name: 'Isla cocina',cost: 4, time: 4, income: 2, color: '#c0b1d0', cells: [[0,0],[1,0],[1,1],[2,1]] },
  { name: 'Estantería', cost: 1, time: 2, income: 0, color: '#e3bb99', cells: [[0,0],[0,1],[0,2]] },
  { name: 'Escritorio', cost: 2, time: 3, income: 1, color: '#9db0c9', cells: [[0,0],[1,0],[2,0],[0,1]] },
  { name: 'Salón XXL',  cost: 5, time: 4, income: 3, color: '#d3a48d', cells: [[0,0],[1,0],[2,0],[1,1],[1,2]] },
  { name: 'Mueble TV',  cost: 3, time: 1, income: 1, color: '#b0c5a4', cells: [[0,0],[1,0],[2,0],[3,0]] },
  { name: 'Zona verde', cost: 4, time: 2, income: 2, color: '#a9c9ad', cells: [[0,0],[1,0],[1,1],[2,1],[2,2]] },
  { name: 'Lámpara',    cost: 1, time: 1, income: 0, color: '#e6d3a0', cells: [[0,0],[0,1]] },
  { name: 'Armario U',  cost: 6, time: 4, income: 3, color: '#c0b1d0', cells: [[0,0],[1,0],[2,0],[0,1],[2,1]] },
  { name: 'Bañera',     cost: 2, time: 2, income: 1, color: '#b3d0dc', cells: [[0,0],[1,0],[1,1]] },
  { name: 'Comedor',    cost: 3, time: 2, income: 2, color: '#dfaba2', cells: [[0,0],[1,0],[0,1],[1,1]] },
  { name: 'Cocina L',   cost: 5, time: 3, income: 2, color: '#9db0c9', cells: [[0,0],[1,0],[2,0],[3,0],[2,1]] },
  { name: 'Butaca',     cost: 2, time: 1, income: 1, color: '#d3a48d', cells: [[0,0],[0,1],[1,1]] },
  { name: 'Sofá cama',  cost: 6, time: 5, income: 3, color: '#d3a48d', cells: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]] },
  { name: 'Mesa centro',cost: 2, time: 2, income: 0, color: '#b3d0dc', cells: [[0,0],[1,0],[1,1],[2,1]] },
  { name: 'Vestidor',   cost: 7, time: 4, income: 3, color: '#9db0c9', cells: [[0,0],[1,0],[2,0],[3,0],[0,1],[1,1]] },
  { name: 'Pasillo',    cost: 3, time: 3, income: 1, color: '#b0c5a4', cells: [[0,0],[0,1],[0,2],[0,3],[0,4]] },
  { name: 'Terraza',    cost: 4, time: 3, income: 2, color: '#a9c9ad', cells: [[0,0],[1,0],[0,1],[1,1],[0,2]] },
  { name: 'Banco',      cost: 1, time: 3, income: 0, color: '#e6d3a0', cells: [[0,0],[1,0],[2,0],[3,0]] },
  { name: 'Biombo',     cost: 2, time: 4, income: 1, color: '#dfaba2', cells: [[0,0],[0,1],[1,1],[1,2],[2,2]] },
  { name: 'Aparador',   cost: 5, time: 2, income: 2, color: '#c0b1d0', cells: [[0,0],[1,0],[2,0],[1,1]] },
  { name: 'Despacho',   cost: 4, time: 4, income: 2, color: '#9db0c9', cells: [[0,0],[1,0],[0,1],[0,2],[1,2]] },
  { name: 'Tocador',    cost: 3, time: 1, income: 1, color: '#e3bb99', cells: [[0,0],[1,0],[0,1]] },
  { name: 'Librería L', cost: 6, time: 3, income: 2, color: '#b0c5a4', cells: [[0,0],[0,1],[0,2],[1,2],[2,2]] },
  { name: 'Isla bar',   cost: 5, time: 5, income: 3, color: '#b3d0dc', cells: [[0,0],[1,0],[2,0],[2,1],[2,2]] },
  { name: 'Zapatero',   cost: 1, time: 2, income: 0, color: '#d3a48d', cells: [[0,0],[1,0],[2,0]] },
  { name: 'Rincón té',  cost: 4, time: 2, income: 2, color: '#dfaba2', cells: [[0,0],[1,0],[1,1],[2,1]] },
  { name: 'Cama king',  cost: 8, time: 6, income: 3, color: '#c0b1d0', cells: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]] },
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

// Juega quien va más atrás; si empatan en la casilla, repite quien llegó el último.
// Un cojín pendiente de colocar retiene el turno de su dueño.
export function getActor(s) {
  if (s.pendingPatches[0] > 0) return 0;
  if (s.pendingPatches[1] > 0) return 1;
  if (s.pos[0] >= TRACK_END && s.pos[1] >= TRACK_END) return -1;
  if (s.pos[0] === s.pos[1]) return s.lastMover ?? 0;
  return s.pos[0] < s.pos[1] ? 0 : 1;
}

export function createInitialState() {
  return {
    uid: uid(),
    game: 'nuestroPiso',
    boards: [emptyBoard(), emptyBoard()],
    placed: [[], []], // muebles colocados, para dibujarlos sobre el plano
    money: [5, 5],
    income: [0, 0],
    pos: [0, 0],
    shop: shuffle(FURNITURE),
    bonusMarksClaimed: [],
    bonus7x7Owner: null,
    pendingPatches: [0, 0],
    lastMover: null,
    firstToEnd: null,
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
  if (!s.pendingPatches[0] && !s.pendingPatches[1] && s.pos[0] >= TRACK_END && s.pos[1] >= TRACK_END) {
    s.status = 'finished';
    const sc0 = scorePlayer(s, 0);
    const sc1 = scorePlayer(s, 1);
    s.winner = sc0 > sc1 ? 0 : sc1 > sc0 ? 1 : s.firstToEnd; // en empate gana quien llegó antes
    return 'win';
  }
  return 'place';
}

const PATCH_COLOR = '#d9a441';

function claimBonus7x7(s, p) {
  if (s.bonus7x7Owner !== null || !hasSolid7x7(s.boards[p])) return '';
  s.bonus7x7Owner = p;
  return ' Bonus 7x7 (+7 pts).';
}

function advancePlayer(s, p, days) {
  const oldPos = s.pos[p];
  const newPos = Math.min(TRACK_END, oldPos + days);
  s.pos[p] = newPos;
  s.lastMover = p;
  if (newPos === TRACK_END && s.firstToEnd === null) s.firstToEnd = p;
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
  s.pendingPatches[p] += Math.min(freePatches, countEmpty(s.boards[p]));
  return { gained, freePatches };
}

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);

  if (action.type === 'toggleRules') {
    s.showRules = !s.showRules;
    return { state: s, sound: 'click' };
  }

  if (s.status !== 'playing') return { state: s };
  const active = getActor(s);
  if (actorIndex !== active) return { state: s };

  if (action.type === 'placePatch') {
    const { gx, gy } = action;
    if (!s.pendingPatches[active] || !Number.isInteger(gx) || !Number.isInteger(gy)) return { state: s };
    if (!canPlace(s.boards[active], [[0, 0]], gx, gy)) return { state: s };
    s.boards[active][gy][gx] = PATCH_COLOR;
    s.placed[active].push({ name: 'Cojín', x: gx, y: gy, w: 1, h: 1 });
    s.pendingPatches[active] -= 1;
    s.lastLog = `Colocó un cojín 1x1 gratis.${claimBonus7x7(s, active)}`;
    return { state: s, sound: checkFinish(s) };
  }
  if (s.pendingPatches[active]) return { state: s };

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
    if (!Number.isInteger(marketIndex) || marketIndex < 0 || marketIndex >= Math.min(3, s.shop.length)) return { state: s };
    const item = s.shop[marketIndex];
    if (s.money[active] < item.cost) return { state: s };
    if (!isValidOrientationOf(item.cells, cells)) return { state: s };
    const norm = normalizeCells(cells);
    if (!canPlace(s.boards[active], norm, gx, gy)) return { state: s };

    s.money[active] -= item.cost;
    for (const [dx, dy] of norm) s.boards[active][gy + dy][gx + dx] = item.color;
    s.placed[active].push({ name: item.name, x: gx, y: gy, w: Math.max(...norm.map(c => c[0])) + 1, h: Math.max(...norm.map(c => c[1])) + 1 });
    s.income[active] += item.income;
    const { gained, freePatches } = advancePlayer(s, active, item.time);
    // Los muebles saltados pasan al final de la fila, como en el círculo oficial
    s.shop = [...s.shop.slice(marketIndex + 1), ...s.shop.slice(0, marketIndex)];

    const bonusMsg = claimBonus7x7(s, active);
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

const furnitureArt = (name) => `assets/arte/piso/${slug(name)}.webp`;

export function renderGame(container, s, ctx) {
  if (s.uid && s.uid !== lastGameUid) {
    lastGameUid = s.uid;
    uiSelectedIdx = null;
    uiCells = null;
    uiHover = null;
  }

  const { isOnline, myIndex, names, dispatch, restart, toast } = ctx;
  const active = getActor(s);
  const patchMode = s.status === 'playing' && s.pendingPatches[active] > 0;
  const canAct = s.status === 'playing' && (!isOnline || myIndex === active);

  if (uiSelectedIdx !== null && uiSelectedIdx >= Math.min(3, s.shop.length)) {
    uiSelectedIdx = null;
    uiCells = null;
  }

  if (patchMode && canAct) {
    uiSelectedIdx = null;
    uiCells = [[0, 0]];
  } else if (uiSelectedIdx === null) {
    uiCells = null;
  }

  const viewer = isOnline ? myIndex : active;
  const playing = s.status === 'playing';

  const renderShape = (cells, color) => {
    const norm = normalizeCells(cells);
    const maxX = Math.max(...norm.map(c => c[0])) + 1;
    const maxY = Math.max(...norm.map(c => c[1])) + 1;
    const set = new Set(norm.map(([x, y]) => `${x},${y}`));
    let html = `<div class="mini-shape" style="grid-template-columns:repeat(${maxX},1fr);--n:${maxX};">`;
    for (let y = 0; y < maxY; y++) {
      for (let x = 0; x < maxX; x++) {
        html += `<div class="mini-shape-cell" style="background:${set.has(`${x},${y}`) ? color : 'transparent'}"></div>`;
      }
    }
    html += `</div>`;
    return html;
  };

  const renderPlan = (p, cls) => `
    <div class="quilt-grid ps-plan ${cls}">
      ${s.boards[p].map((row, y) => row.map((col, x) =>
        `<div class="quilt-cell" data-x="${x}" data-y="${y}" data-bp="${p}" style="grid-area:${y + 1}/${x + 1};${col ? `background:${col};` : ''}"></div>`
      ).join('')).join('')}
      ${s.placed[p].map(f => `<img src="${furnitureArt(f.name)}" alt="" style="grid-area:${f.y + 1}/${f.x + 1}/span ${f.h}/span ${f.w};" />`).join('')}
    </div>`;

  container.innerHTML = `
    <div class="mesa">
      ${restartButton('btn-restart-piso')}
      <div class="ps-day">Día ${s.pos[viewer]}</div>
      <div class="ps-track">
        ${Array.from({ length: TRACK_END + 1 }, (_, d) => {
          const pay = INCOME_MARKS.includes(d);
          const patch = BONUS_PATCH_MARKS.includes(d) && !s.bonusMarksClaimed.includes(d);
          return `<i class="${pay ? 'is-pay' : patch ? 'is-patch' : ''}" title="${pay ? `Día ${d}: cobras` : patch ? `Día ${d}: ganas un cojín` : `Día ${d}`}">
            ${[0, 1].map(p => (s.pos[p] === d ? `<em class="p${p}" title="${escapeHtml(names[p])}"></em>` : '')).join('')}</i>`;
        }).join('')}
      </div>

      ${[viewer, 1 - viewer].map((p, i) => `
        <div class="ps-who ${i ? 'is-rival' : 'is-me'} ${playing && p === active ? 'is-turn' : ''}">
          <strong>${escapeHtml(names[p])}</strong><span title="Monedas"><i class="coin"></i>${s.money[p]}</span><span title="Lo que cobras cada vez">+${s.income[p]}</span>
        </div>
        ${renderPlan(p, i ? 'is-rival' : 'is-me')}`).join('')}

      <p class="mesa-hint ps-hint">${!canAct ? (playing ? `Juega ${escapeHtml(names[active])}` : '')
        : patchMode ? 'Has ganado un cojín: ponlo en un hueco' : uiCells ? 'Pulsa en tu piso para colocarlo' : 'Elige un mueble o descansa para cobrar'}</p>
      ${uiCells && !patchMode ? `<div class="ps-turn">${linkButton('btn-rot', 'Girar')}${linkButton('btn-flip', 'Voltear')}</div>` : ''}

      <div class="ps-shop">
        ${s.shop.slice(0, 3).map((item, i) => {
          const afford = canAct && !patchMode && s.money[active] >= item.cost;
          return `<button type="button" class="ps-offer ${uiSelectedIdx === i ? 'is-on' : ''}" data-offer="${i}" ${afford ? '' : 'disabled'}>
            <strong>${escapeHtml(item.name)}</strong>
            <img src="${furnitureArt(item.name)}" alt="" />
            ${renderShape(uiSelectedIdx === i && uiCells ? uiCells : item.cells, item.color)}
            <span title="Cuesta"><i class="coin"></i>${item.cost}</span><span title="Días que tarda"><i class="cal"></i>${item.time}</span><span title="Paga extra">+${item.income}</span>
          </button>`;
        }).join('')}
      </div>
      ${playing ? mesaButton('btn-pass', 'Descansar', canAct && !patchMode, 'ps-rest') : endCard(s.winner === 'tie' ? 'Empate' : `Gana ${names[s.winner]}`,
        [`${escapeHtml(names[0])} ${scorePlayer(s, 0)} · ${escapeHtml(names[1])} ${scorePlayer(s, 1)}`, 'Dinero menos 2 por cada hueco'], 'btn-play-again', 'Otro piso')}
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
      if (!uiCells || !canAct) return;
      const gx = Number(cell.dataset.x), gy = Number(cell.dataset.y);
      if (!canPlace(s.boards[active], uiCells, gx, gy)) {
        toast?.('No cabe ahí: prueba otra esquina o pulsa Girar.');
        return;
      }
      if (patchMode) {
        uiCells = null;
        dispatch({ type: 'placePatch', gx, gy });
        return;
      }
      const idx = uiSelectedIdx, cells = uiCells;
      uiSelectedIdx = null; uiCells = null; uiHover = null;
      dispatch({ type: 'buy', marketIndex: idx, cells, gx, gy });
    });
  });
}
