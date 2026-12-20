// Duelo de Gemas — Estrategia cara a cara con 3 formas de ganar (inspirado en Splendor Duel)

const COLORS = ['red', 'blue', 'green', 'white', 'black'];
const GEM_META = {
  red: { label: 'Rubí', icon: '♦', bg: '#b8293d' },
  blue: { label: 'Zafiro', icon: '◆', bg: '#2254a8' },
  green: { label: 'Esmeralda', icon: '❖', bg: '#1e7a52' },
  white: { label: 'Diamante', icon: '✧', bg: '#9b948c' },
  black: { label: 'Ónix', icon: '⬢', bg: '#3e3645' },
  pearl: { label: 'Perla', icon: '●', bg: '#c9789e' },
  gold: { label: 'Oro', icon: '★', bg: '#c98e1e' },
};

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeBag() {
  return shuffle([
    'red','red','red','red',
    'blue','blue','blue','blue',
    'green','green','green','green',
    'white','white','white','white',
    'black','black','black','black',
    'pearl','pearl',
    'gold','gold','gold',
  ]);
}

function fillBoard(board, bag) {
  // spiral-ish fill for empty slots
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      if (!board[y][x] && bag.length > 0) {
        board[y][x] = bag.pop();
      }
    }
  }
}

function makeCard(tier, id) {
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  const cost = {};
  const otherColors = shuffle(COLORS.filter(c => c !== color));
  if (tier === 1) {
    cost[otherColors[0]] = 1 + Math.floor(Math.random() * 2);
    cost[otherColors[1]] = 1;
    if (Math.random() < 0.45) cost.pearl = 1;
    return { id, tier, color, pts: Math.random() < 0.4 ? 1 : 0, crowns: Math.random() < 0.25 ? 1 : 0, cost };
  }
  if (tier === 2) {
    cost[otherColors[0]] = 2 + Math.floor(Math.random() * 2);
    cost[otherColors[1]] = 2;
    if (Math.random() < 0.5) cost.pearl = 1;
    return { id, tier, color, pts: 1 + Math.floor(Math.random() * 3), crowns: Math.random() < 0.5 ? 1 : 0, cost };
  }
  cost[otherColors[0]] = 3;
  cost[otherColors[1]] = 2 + Math.floor(Math.random() * 2);
  cost[otherColors[2]] = 2;
  return { id, tier, color, pts: 3 + Math.floor(Math.random() * 3), crowns: Math.random() < 0.6 ? 2 : 1, cost };
}

function emptyGems() {
  return { red: 0, blue: 0, green: 0, white: 0, black: 0, pearl: 0, gold: 0 };
}

function emptyBonus() {
  return { red: 0, blue: 0, green: 0, white: 0, black: 0 };
}

export function createInitialState() {
  const bag = makeBag();
  const board = Array.from({ length: 5 }, () => Array(5).fill(null));
  fillBoard(board, bag);
  let cid = 1;
  const market = {
    1: Array.from({ length: 4 }, () => makeCard(1, cid++)),
    2: Array.from({ length: 4 }, () => makeCard(2, cid++)),
    3: Array.from({ length: 4 }, () => makeCard(3, cid++)),
  };
  return {
    game: 'splendorDuel',
    bag,
    board,
    market,
    nextCardId: cid,
    turn: 0,
    players: [
      { gems: emptyGems(), bonus: emptyBonus(), pts: 0, colorPts: emptyBonus(), crowns: 0, scrolls: 0 },
      { gems: emptyGems(), bonus: emptyBonus(), pts: 0, colorPts: emptyBonus(), crowns: 0, scrolls: 1 },
    ],
    status: 'playing',
    winner: null,
    winReason: '',
    lastLog: 'Toma hasta 3 gemas en línea (horizontal, vertical o diagonal) o compra una joya.',
  };
}

function isValidLineSelection(coords) {
  if (coords.length === 0 || coords.length > 3) return false;
  if (coords.length === 1) return true;
  const sorted = [...coords].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const dx = sorted[1][0] - sorted[0][0];
  const dy = sorted[1][1] - sorted[0][1];
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) return false;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i][0] - sorted[i - 1][0] !== dx || sorted[i][1] - sorted[i - 1][1] !== dy) return false;
  }
  return true;
}

function canAffordCard(player, card) {
  let neededGold = 0;
  for (const [c, amt] of Object.entries(card.cost)) {
    const discount = c === 'pearl' ? 0 : (player.bonus[c] || 0);
    const net = Math.max(0, amt - discount);
    const have = player.gems[c] || 0;
    if (have < net) neededGold += (net - have);
  }
  return (player.gems.gold || 0) >= neededGold;
}

function payCard(player, card, bag) {
  for (const [c, amt] of Object.entries(card.cost)) {
    const discount = c === 'pearl' ? 0 : (player.bonus[c] || 0);
    let net = Math.max(0, amt - discount);
    const useColor = Math.min(player.gems[c] || 0, net);
    player.gems[c] -= useColor;
    for (let i = 0; i < useColor; i++) bag.push(c);
    net -= useColor;
    if (net > 0) {
      player.gems.gold -= net;
      for (let i = 0; i < net; i++) bag.push('gold');
    }
  }
}

function checkWinner(s, pIdx) {
  const p = s.players[pIdx];
  if (p.pts >= 16) {
    s.status = 'finished'; s.winner = pIdx;
    s.winReason = '¡Alcanzó 16+ puntos de prestigio!';
    return true;
  }
  if (p.crowns >= 8) {
    s.status = 'finished'; s.winner = pIdx;
    s.winReason = '¡Reunió 8+ coronas reales!';
    return true;
  }
  const maxSingle = Math.max(...COLORS.map(c => p.colorPts[c]));
  if (maxSingle >= 9) {
    s.status = 'finished'; s.winner = pIdx;
    s.winReason = '¡Logró 9+ puntos en un solo color!';
    return true;
  }
  return false;
}

function totalGems(p) {
  return Object.values(p.gems).reduce((a, b) => a + b, 0);
}

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);
  if (s.status !== 'playing' || actorIndex !== s.turn) return { state: s };
  const p = s.players[actorIndex];
  const other = s.players[1 - actorIndex];

  if (action.type === 'refill') {
    if (s.bag.length === 0) return { state: s };
    s.bag = shuffle(s.bag);
    fillBoard(s.board, s.bag);
    other.scrolls += 1;
    s.lastLog = 'Rellenó el tablero de gemas (su pareja recibe un pergamino).';
    return { state: s, sound: 'dice' };
  }

  if (action.type === 'takeGems') {
    const coords = action.coords || [];
    if (!isValidLineSelection(coords)) return { state: s };
    const taken = [];
    for (const [x, y] of coords) {
      const g = s.board[y]?.[x];
      if (!g) return { state: s };
      if (g === 'gold' && coords.length > 1) return { state: s, toast: 'El oro solo se toma de 1 en 1.' };
      taken.push(g);
    }
    if (totalGems(p) + taken.length > 10) {
      return { state: s, toast: 'Máximo 10 gemas en mano.' };
    }
    for (const [x, y] of coords) {
      const g = s.board[y][x];
      p.gems[g] += 1;
      s.board[y][x] = null;
    }
    const extraTurn = taken.length === 3 && taken[0] === taken[1] && taken[1] === taken[2];
    if (extraTurn) other.scrolls += 1;
    s.lastLog = `Tomó ${taken.map(g => GEM_META[g].label).join(', ')}.`;
    s.turn = 1 - actorIndex;
    return { state: s, sound: 'gem' };
  }

  if (action.type === 'buyCard') {
    const { tier, index } = action;
    const card = s.market[tier]?.[index];
    if (!card || !canAffordCard(p, card)) return { state: s };
    payCard(p, card, s.bag);
    p.bonus[card.color] += 1;
    p.pts += card.pts;
    p.colorPts[card.color] += card.pts;
    p.crowns += card.crowns;
    s.market[tier][index] = makeCard(tier, s.nextCardId++);
    s.lastLog = `Compró una joya de ${GEM_META[card.color].label} (${card.pts} pts${card.crowns ? `, ${card.crowns}♛` : ''}).`;
    if (checkWinner(s, actorIndex)) return { state: s, sound: 'win' };
    s.turn = 1 - actorIndex;
    return { state: s, sound: 'place' };
  }

  return { state: s };
}

let uiSelected = [];

export function renderGame(container, s, ctx) {
  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const active = s.turn;
  const canAct = s.status === 'playing' && (!isOnline || myIndex === active);
  const me = s.players[active];

  const isSelected = (x, y) => uiSelected.some(([sx, sy]) => sx === x && sy === y);

  const renderPlayerBar = (pIdx) => {
    const pl = s.players[pIdx];
    return `
      <div class="panel" style="padding:12px 14px;border-color:${pIdx === active && s.status === 'playing' ? 'var(--gold)' : 'var(--border)'};">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <strong style="font-family:var(--font-display);font-size:1.05rem;">${pIdx === 0 ? '🧡' : '💚'} ${names[pIdx]}</strong>
          <div style="display:flex;gap:8px;font-size:0.82rem;font-weight:800;">
            <span>⭐ ${pl.pts}/16</span>
            <span style="color:var(--gold);">♛ ${pl.crowns}/8</span>
            <span>📜 ${pl.scrolls}</span>
          </div>
        </div>
        <div class="gem-counts">
          ${Object.keys(GEM_META).map(g => {
            const have = pl.gems[g] || 0;
            const bonus = pl.bonus[g] || 0;
            if (!have && !bonus) return '';
            return `<span class="gem-count-pill">
              <span style="color:${GEM_META[g].bg};">${GEM_META[g].icon}</span>
              ${have}${bonus ? ` <span style="color:var(--gold);">(+${bonus})</span>` : ''}
            </span>`;
          }).join('') || `<span style="font-size:0.8rem;color:var(--muted);">Sin gemas todavía</span>`}
        </div>
      </div>
    `;
  };

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-header">
        <div>
          <h2>💎 Duelo de Gemas</h2>
          <div class="game-status-line">${s.lastLog}</div>
        </div>
        <div class="player-chips">
          <span class="badge duel">Meta: 16 pts · 8 coronas · 9 en 1 color</span>
          <button class="ghost-btn" id="btn-restart-gem">Reiniciar</button>
        </div>
      </div>

      ${s.status === 'finished' ? `
        <div class="end-banner">
          <div>
            <h3>👑 ¡Victoria de ${names[s.winner]}!</h3>
            <p style="margin:0;color:var(--muted);">${s.winReason}</p>
          </div>
          <button class="primary-btn" id="btn-play-again">Revancha</button>
        </div>
      ` : ''}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        ${renderPlayerBar(0)}
        ${renderPlayerBar(1)}
      </div>

      <div class="gem-layout">
        <div class="panel">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h3 style="margin:0;">Tablero 5×5</h3>
            <span style="font-size:0.8rem;color:var(--muted);">Bolsa: ${s.bag.length}</span>
          </div>
          <div class="gem-board">
            ${s.board.map((row, y) => row.map((g, x) => `
              <button type="button" class="gem-cell ${g ? `gem-${g}` : 'empty'} ${isSelected(x, y) ? 'selected' : ''}"
                data-gx="${x}" data-gy="${y}" ${(!g || !canAct) ? 'disabled' : ''} title="${g ? GEM_META[g].label : ''}">
                ${g ? GEM_META[g].icon : ''}
              </button>
            `).join('')).join('')}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
            <button class="primary-btn" id="btn-take-gems" ${(!canAct || uiSelected.length === 0) ? 'disabled' : ''}>
              Tomar gemas (${uiSelected.length}/3)
            </button>
            <button class="secondary-btn" style="padding:9px 12px;font-size:0.84rem;" id="btn-refill" ${(!canAct || s.bag.length === 0) ? 'disabled' : ''}>
              ↻ Rellenar tablero
            </button>
          </div>
        </div>

        <div class="panel">
          <h3 style="margin:0 0 10px;">Mercado de joyas</h3>
          ${[3, 2, 1].map(tier => `
            <div style="margin-bottom:6px;font-size:0.78rem;color:var(--muted);font-weight:700;">Nivel ${tier}</div>
            <div class="cards-row">
              ${s.market[tier].map((card, i) => {
                const ok = canAct && canAffordCard(me, card);
                return `
                  <button type="button" class="jewel-card ${ok ? 'affordable' : ''}" data-buy-tier="${tier}" data-buy-idx="${i}" ${ok ? '' : 'disabled'}>
                    <div class="jewel-card-head">
                      <span style="color:${GEM_META[card.color].bg};font-size:1.15rem;">${GEM_META[card.color].icon}</span>
                      <span style="font-size:0.9rem;">${card.pts ? `⭐${card.pts}` : ''} ${card.crowns ? `<span style="color:var(--gold);">♛${card.crowns}</span>` : ''}</span>
                    </div>
                    <div class="cost-pills">
                      ${Object.entries(card.cost).map(([c, amt]) => `
                        <span class="cost-pill" style="background:${GEM_META[c].bg};">${amt} ${GEM_META[c].icon}</span>
                      `).join('')}
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-restart-gem')?.addEventListener('click', () => {
    uiSelected = [];
    restart();
  });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => {
    uiSelected = [];
    restart();
  });

  container.querySelectorAll('[data-gx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const x = Number(btn.dataset.gx);
      const y = Number(btn.dataset.gy);
      const idx = uiSelected.findIndex(([sx, sy]) => sx === x && sy === y);
      if (idx >= 0) {
        uiSelected.splice(idx, 1);
      } else {
        const next = [...uiSelected, [x, y]];
        if (next.length <= 3 && isValidLineSelection(next)) {
          uiSelected = next;
        } else {
          uiSelected = [[x, y]];
        }
      }
      renderGame(container, s, ctx);
    });
  });

  container.querySelector('#btn-take-gems')?.addEventListener('click', () => {
    if (uiSelected.length === 0) return;
    const coords = [...uiSelected];
    uiSelected = [];
    dispatch({ type: 'takeGems', coords });
  });

  container.querySelector('#btn-refill')?.addEventListener('click', () => {
    uiSelected = [];
    dispatch({ type: 'refill' });
  });

  container.querySelectorAll('[data-buy-tier]').forEach(btn => {
    btn.addEventListener('click', () => {
      uiSelected = [];
      dispatch({ type: 'buyCard', tier: Number(btn.dataset.buyTier), index: Number(btn.dataset.buyIdx) });
    });
  });
}
