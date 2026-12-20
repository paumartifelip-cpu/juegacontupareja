// Guerra de Rebajas — Duelo táctico de conexiones (reglas oficiales tipo Toy Battle, cero emojis)

const MEDAL_GOAL = 6; // Oficial estilo Toy Battle (se consiguen rodeando tiendas; 4 tiendas x 2 = 8)

// 11 nodos en plano de centro comercial (coordenadas en porcentaje sobre el mapa 640x420)
export const NODES = [
  { id: 'HQ1', label: 'Entrada Norte', x: 50, y: 12, hq: 1 },
  { id: 'A3',  label: 'Pasillo O3',    x: 20, y: 31 },
  { id: 'C3',  label: 'Plaza Norte',   x: 50, y: 31 },
  { id: 'B3',  label: 'Pasillo E3',    x: 80, y: 31 },
  { id: 'A2',  label: 'Galería O2',    x: 16, y: 50 },
  { id: 'C2',  label: 'Fuente Central',x: 50, y: 50 },
  { id: 'B2',  label: 'Galería E2',    x: 84, y: 50 },
  { id: 'A1',  label: 'Pasillo O1',    x: 20, y: 69 },
  { id: 'C1',  label: 'Plaza Sur',     x: 50, y: 69 },
  { id: 'B1',  label: 'Pasillo E1',    x: 80, y: 69 },
  { id: 'HQ0', label: 'Entrada Sur',   x: 50, y: 88, hq: 0 },
];

export const EDGES = [
  ['HQ1', 'A3'], ['HQ1', 'C3'], ['HQ1', 'B3'],
  ['A3', 'C3'],  ['C3', 'B3'],
  ['A3', 'A2'],  ['C3', 'C2'],  ['B3', 'B2'],
  ['A2', 'C2'],  ['C2', 'B2'],
  ['A2', 'A1'],  ['C2', 'C1'],  ['B2', 'B1'],
  ['A1', 'C1'],  ['C1', 'B1'],
  ['A1', 'HQ0'], ['C1', 'HQ0'], ['B1', 'HQ0'],
];

// 4 tiendas (regiones) — al ocupar las 4 esquinas de una tienda, te llevas sus 2 medallas para siempre
export const REGIONS = [
  { id: 'zapas', name: 'Zapatillas', medals: 2, nodes: ['A1', 'A2', 'C1', 'C2'], x: 34, y: 59.5 },
  { id: 'ropa',  name: 'Ropa VIP',   medals: 2, nodes: ['C1', 'C2', 'B1', 'B2'], x: 66, y: 59.5 },
  { id: 'helado',name: 'Heladería',  medals: 2, nodes: ['A2', 'A3', 'C2', 'C3'], x: 34, y: 40.5 },
  { id: 'cine',  name: 'Cine',       medals: 2, nodes: ['C2', 'C3', 'B2', 'B3'], x: 66, y: 40.5 },
];

const ADJ = {};
for (const n of NODES) ADJ[n.id] = [];
for (const [a, b] of EDGES) { ADJ[a].push(b); ADJ[b].push(a); }

const TILE_META = {
  1: { label: 'Oferta',  ability: 'draw',    desc: '+1 ficha' },
  2: { label: '2x1',     ability: 'drop',    desc: 'Libre' },
  3: { label: 'Cupón',   ability: 'destroy', desc: 'Quita menor' },
  4: { label: 'VIP',     ability: null,      desc: 'Fuerza 4' },
  5: { label: 'Chollo',  ability: null,      desc: 'Fuerza 5' },
  6: { label: 'Oro',     ability: null,      desc: 'Fuerza 6' },
};

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeDeck() {
  return shuffle([
    1,1,1,1,1,
    2,2,2,2,2,
    3,3,3,3,3,
    4,4,4,4,
    5,5,5,
    6,6,
  ]);
}

export function createInitialState() {
  const d0 = makeDeck();
  const d1 = makeDeck();
  const hands = [d0.splice(0, 3), d1.splice(0, 3)];
  const board = {};
  for (const n of NODES) {
    if (n.id === 'HQ0') board[n.id] = { owner: 0, val: 99, hq: true };
    else if (n.id === 'HQ1') board[n.id] = { owner: 1, val: 99, hq: true };
    else board[n.id] = null;
  }
  return {
    game: 'guerraRebajas',
    board,
    decks: [d0, d1],
    hands,
    medals: [0, 0],
    claimedRegions: {}, // regionId -> owner
    turn: 0,
    status: 'playing', // playing | finished
    winner: null,
    winReason: '',
    lastNode: null,
    lastLog: 'Coloca una bolsa conectada a tu entrada o roba 2 fichas.',
  };
}

// Devuelve el conjunto de casillas alcanzables desde la base del jugador por camino propio continuo
export function getConnectedTargets(board, owner) {
  const hqId = owner === 0 ? 'HQ0' : 'HQ1';
  const visited = new Set([hqId]);
  const queue = [hqId];
  const targets = new Set();

  while (queue.length > 0) {
    const curr = queue.shift();
    for (const nb of ADJ[curr]) {
      targets.add(nb);
      const occ = board[nb];
      if (occ && occ.owner === owner && !visited.has(nb)) {
        visited.add(nb);
        queue.push(nb);
      }
    }
  }
  targets.delete(hqId);
  return targets;
}

export function getLegalPlacements(state, owner) {
  const hand = state.hands[owner];
  if (!hand.length) return [];
  const targets = getConnectedTargets(state.board, owner);
  const enemyHq = owner === 0 ? 'HQ1' : 'HQ0';
  const out = [];

  for (let i = 0; i < hand.length; i++) {
    const val = hand[i];
    // Ability "drop" (value 2): can also be placed on ANY empty non-HQ node ignoring connection!
    const allowedNodes = val === 2
      ? new Set([...targets, ...NODES.filter(n => !n.hq && !state.board[n.id]).map(n => n.id)])
      : targets;
    for (const nodeId of allowedNodes) {
      const occ = state.board[nodeId];
      if (nodeId === enemyHq) {
        if (targets.has(enemyHq)) out.push({ handIndex: i, val, nodeId, kind: 'hq' });
      } else if (!occ) {
        out.push({ handIndex: i, val, nodeId, kind: 'empty' });
      } else if (occ.owner === owner) {
        out.push({ handIndex: i, val, nodeId, kind: 'reinforce' });
      } else if (val > occ.val) {
        out.push({ handIndex: i, val, nodeId, kind: 'capture' });
      }
    }
  }
  return out;
}

export function applyAction(prev, action, actorIndex) {
  const s = structuredClone(prev);
  if (s.status !== 'playing' || actorIndex !== s.turn) return { state: s };

  if (action.type === 'draw') {
    if (s.decks[actorIndex].length === 0) return { state: s };
    if (s.hands[actorIndex].length >= 6) return { state: s, toast: 'Máximo 6 fichas en la mano.' };
    const take = Math.min(2, s.decks[actorIndex].length, 6 - s.hands[actorIndex].length);
    for (let k = 0; k < take; k++) s.hands[actorIndex].push(s.decks[actorIndex].pop());
    s.lastNode = null;
    s.lastLog = `Robó ${take} ficha(s) de la reserva.`;
    s.turn = 1 - actorIndex;
    return { state: s, sound: 'flip' };
  }

  if (action.type === 'place') {
    const { handIndex, nodeId } = action;
    const legal = getLegalPlacements(s, actorIndex);
    const move = legal.find(m => m.handIndex === handIndex && m.nodeId === nodeId);
    if (!move) return { state: s };

    const [val] = s.hands[actorIndex].splice(handIndex, 1);
    const enemyHq = actorIndex === 0 ? 'HQ1' : 'HQ0';
    s.lastNode = { id: nodeId, ts: Date.now() };

    if (nodeId === enemyHq) {
      s.board[nodeId] = { owner: actorIndex, val, hq: true };
      s.status = 'finished';
      s.winner = actorIndex;
      s.winReason = 'Conquistó la entrada rival del centro comercial.';
      s.lastLog = s.winReason;
      return { state: s, sound: 'win' };
    }

    const prevOcc = s.board[nodeId];
    s.board[nodeId] = { owner: actorIndex, val, hq: false };
    const label = NODES.find(n => n.id === nodeId)?.label || nodeId;

    if (prevOcc && prevOcc.owner !== actorIndex) {
      s.lastLog = `Superó (${prevOcc.val}) en ${label} con ${val}.`;
    } else if (prevOcc && prevOcc.owner === actorIndex) {
      s.lastLog = `Reforzó ${label} con ${val}.`;
    } else {
      s.lastLog = `Colocó ${val} (${TILE_META[val].label}) en ${label}.`;
    }

    // Apply official-style special troop abilities
    if (val === 1 && s.decks[actorIndex].length > 0 && s.hands[actorIndex].length < 6) {
      s.hands[actorIndex].push(s.decks[actorIndex].pop());
      s.lastLog += ' Habilidad: robó +1 ficha.';
    } else if (val === 3) {
      const adjEnemy = ADJ[nodeId].find(nb => s.board[nb] && !s.board[nb].hq && s.board[nb].owner !== actorIndex && s.board[nb].val < 3);
      if (adjEnemy) {
        s.board[adjEnemy] = null;
        s.lastLog += ` Habilidad: retiró una ficha rival adyacente.`;
      }
    }

    // Check newly surrounded regions
    let sound = prevOcc ? 'dice' : 'place';
    for (const reg of REGIONS) {
      if (s.claimedRegions[reg.id] !== undefined) continue;
      if (reg.nodes.every(nid => s.board[nid] && s.board[nid].owner === actorIndex)) {
        s.claimedRegions[reg.id] = actorIndex;
        s.medals[actorIndex] += reg.medals;
        s.lastLog += ` Rodeo la tienda ${reg.name} (+${reg.medals} medallas).`;
        sound = 'gem';
      }
    }

    if (s.medals[actorIndex] >= MEDAL_GOAL) {
      s.status = 'finished';
      s.winner = actorIndex;
      s.winReason = `Alcanzó ${s.medals[actorIndex]} medallas rodeando tiendas.`;
      return { state: s, sound: 'win' };
    }

    // Next turn exhaustion check
    const next = 1 - actorIndex;
    const nextLegal = getLegalPlacements(s, next);
    const nextCanDraw = s.decks[next].length > 0 && s.hands[next].length < 6;
    if (!nextLegal.length && !nextCanDraw) {
      s.status = 'finished';
      if (s.medals[0] > s.medals[1]) s.winner = 0;
      else if (s.medals[1] > s.medals[0]) s.winner = 1;
      else s.winner = actorIndex; // tie goes to player who didn't run out
      s.winReason = 'El rival se quedó sin jugadas disponibles.';
      return { state: s, sound: 'win' };
    }

    s.turn = next;
    return { state: s, sound };
  }

  return { state: s };
}

let uiHandIdx = null;
let lastAnimTs = 0;

export function renderGame(container, s, ctx) {
  const { isOnline, myIndex, names, dispatch, restart } = ctx;
  const active = s.turn;
  const canAct = s.status === 'playing' && (!isOnline || myIndex === active);
  const viewer = isOnline ? myIndex : active;
  const isNewPop = Boolean(s.lastNode && s.lastNode.ts !== lastAnimTs);
  if (isNewPop) lastAnimTs = s.lastNode.ts;

  if (uiHandIdx !== null && uiHandIdx >= s.hands[active].length) uiHandIdx = null;
  if (canAct && uiHandIdx === null && s.hands[active].length > 0) uiHandIdx = 0;

  const legal = canAct && uiHandIdx !== null
    ? getLegalPlacements(s, active).filter(m => m.handIndex === uiHandIdx)
    : [];
  const legalSet = new Set(legal.map(m => m.nodeId));
  const canDraw = canAct && s.decks[active].length > 0 && s.hands[active].length < 6;

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-header">
        <div class="game-status-line">${s.lastLog}</div>
        <div class="player-chips">
          <div class="player-chip ${active === 0 && s.status === 'playing' ? 'active' : ''}">
            <span class="player-dot" style="background:var(--terra)"></span> ${names[0]} · ${s.medals[0]}/${MEDAL_GOAL} med
          </div>
          <div class="player-chip ${active === 1 && s.status === 'playing' ? 'active' : ''}">
            <span class="player-dot" style="background:var(--cobalt)"></span> ${names[1]} · ${s.medals[1]}/${MEDAL_GOAL} med
          </div>
          <button type="button" class="ghost-btn" id="btn-restart-rb">Reiniciar</button>
        </div>
      </div>

      ${s.status === 'finished' ? `
        <div class="end-banner">
          <div>
            <h3>Victoria de ${names[s.winner]}</h3>
            <p>${s.winReason}</p>
          </div>
          <button class="primary-btn" id="btn-play-again">Otra partida</button>
        </div>
      ` : ''}

      <div class="rebajas-layout">
        <div class="panel" style="padding:14px;">
          <div class="mall-map">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="mall-lines">
              ${EDGES.map(([a, b]) => {
                const na = NODES.find(n => n.id === a);
                const nb = NODES.find(n => n.id === b);
                return `<line x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}" stroke="#d6dbe6" stroke-width="1.35" stroke-linecap="round" />`;
              }).join('')}
            </svg>

            ${REGIONS.map(r => {
              const owner = s.claimedRegions[r.id];
              const cls = owner === 0 ? 'claimed-0' : owner === 1 ? 'claimed-1' : '';
              return `<div class="mall-shop ${cls}" style="left:${r.x}%;top:${r.y}%;">
                <span>${r.name}</span>
                <strong>${owner !== undefined ? (owner === 0 ? names[0].slice(0,4) : names[1].slice(0,4)) : `${r.medals} med`}</strong>
              </div>`;
            }).join('')}

            ${NODES.map(n => {
              const occ = s.board[n.id];
              const isLegal = legalSet.has(n.id);
              const pop = isNewPop && s.lastNode && s.lastNode.id === n.id;
              const isHq0 = n.id === 'HQ0';
              const isHq1 = n.id === 'HQ1';
              let bg = '#ffffff';
              let fg = 'var(--ink)';
              if (occ) {
                bg = occ.owner === 0 ? 'var(--terra)' : 'var(--cobalt)';
                fg = '#ffffff';
              }
              return `<button type="button"
                class="mall-node ${isHq0 || isHq1 ? 'hq' : ''} ${isLegal ? 'legal' : ''} ${pop ? 'just-pop' : ''}"
                style="left:${n.x}%;top:${n.y}%;background:${bg};color:${fg};"
                data-node="${n.id}"
                ${isLegal ? '' : 'disabled'}
                title="${n.label}">
                ${isHq0 && occ?.owner === 0 ? `<strong>SUR</strong>` :
                  isHq1 && occ?.owner === 1 ? `<strong>NTE</strong>` :
                  occ ? `<strong>${occ.val}</strong>` : `<span class="node-dot"></span>`}
              </button>`;
            }).join('')}
          </div>
        </div>

        <div class="panel" style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <h3 style="margin:0 0 4px;">Tu mano (${names[viewer]})</h3>
            <div style="font-size:0.8rem;color:var(--muted);">Reserva: ${s.decks[viewer].length} fichas · Rival: ${s.hands[1 - viewer].length} en mano</div>
          </div>

          <div class="rebajas-hand">
            ${s.hands[viewer].map((val, i) => `
              <button type="button" class="rebajas-tile ${viewer === 0 ? 't0' : 't1'} ${canAct && uiHandIdx === i ? 'selected' : ''}"
                data-hand="${i}" ${canAct ? '' : 'disabled'}>
                <strong>${val}</strong>
                <small>${TILE_META[val].desc}</small>
              </button>
            `).join('') || `<div style="font-size:0.86rem;color:var(--muted);">Sin fichas en mano. Roba 2 de la reserva.</div>`}
          </div>

          <button type="button" class="secondary-btn" id="btn-draw-rb" ${canDraw ? '' : 'disabled'}>
            Robar 2 fichas (${s.decks[active].length} quedan)
          </button>

          <div style="font-size:0.82rem;color:var(--muted);line-height:1.5;background:var(--soft);padding:12px 14px;border-radius:14px;">
            <strong>Meta:</strong> llega a la <strong>Entrada rival</strong> o consigue <strong>${MEDAL_GOAL} medallas</strong> rodeando las 4 esquinas de una tienda.
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-restart-rb')?.addEventListener('click', () => { uiHandIdx = null; restart(); });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => { uiHandIdx = null; restart(); });
  container.querySelector('#btn-draw-rb')?.addEventListener('click', () => { uiHandIdx = null; dispatch({ type: 'draw' }); });

  container.querySelectorAll('[data-hand]').forEach(btn => {
    btn.addEventListener('click', () => {
      uiHandIdx = Number(btn.dataset.hand);
      renderGame(container, s, ctx);
    });
  });

  container.querySelectorAll('[data-node]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!canAct || uiHandIdx === null) return;
      const nodeId = btn.dataset.node;
      if (!legalSet.has(nodeId)) return;
      const hi = uiHandIdx;
      uiHandIdx = null;
      dispatch({ type: 'place', handIndex: hi, nodeId });
    });
  });
}
