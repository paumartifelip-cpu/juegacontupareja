// Guerra de Rebajas — Duelo táctico de conexiones (reglas oficiales tipo Toy Battle con 3 mapas seleccionables, cero emojis)
import { escapeHtml, uid } from '../utils.js?v=17';

export const MAPS = {
  plantaBaja: {
    id: 'plantaBaja',
    name: 'Planta Baja',
    medalGoal: 6,
    nodes: [
      { id: 'HQ1', label: 'Entrada Norte', x: 50, y: 11, hq: 1 },
      { id: 'A3',  label: 'Pasillo O3',    x: 20, y: 31 },
      { id: 'C3',  label: 'Plaza Norte',   x: 50, y: 31 },
      { id: 'B3',  label: 'Pasillo E3',    x: 80, y: 31 },
      { id: 'A2',  label: 'Galería O2',    x: 16, y: 50 },
      { id: 'C2',  label: 'Fuente Central',x: 50, y: 50 },
      { id: 'B2',  label: 'Galería E2',    x: 84, y: 50 },
      { id: 'A1',  label: 'Pasillo O1',    x: 20, y: 69 },
      { id: 'C1',  label: 'Plaza Sur',     x: 50, y: 69 },
      { id: 'B1',  label: 'Pasillo E1',    x: 80, y: 69 },
      { id: 'HQ0', label: 'Entrada Sur',   x: 50, y: 89, hq: 0 },
    ],
    edges: [
      ['HQ1', 'A3'], ['HQ1', 'C3'], ['HQ1', 'B3'],
      ['A3', 'C3'],  ['C3', 'B3'],
      ['A3', 'A2'],  ['C3', 'C2'],  ['B3', 'B2'],
      ['A2', 'C2'],  ['C2', 'B2'],
      ['A2', 'A1'],  ['C2', 'C1'],  ['B2', 'B1'],
      ['A1', 'C1'],  ['C1', 'B1'],
      ['A1', 'HQ0'], ['C1', 'HQ0'], ['B1', 'HQ0'],
    ],
    regions: [
      { id: 'zapas',  name: 'Zapatillas', medals: 2, nodes: ['A1', 'A2', 'C1', 'C2'], x: 33.5, y: 59.5 },
      { id: 'ropa',   name: 'Ropa VIP',   medals: 2, nodes: ['C1', 'C2', 'B1', 'B2'], x: 66.5, y: 59.5 },
      { id: 'helado', name: 'Heladería',  medals: 2, nodes: ['A2', 'A3', 'C2', 'C3'], x: 33.5, y: 40.5 },
      { id: 'cine',   name: 'Cine',       medals: 2, nodes: ['C2', 'C3', 'B2', 'B3'], x: 66.5, y: 40.5 },
    ],
  },

  zonaGourmet: {
    id: 'zonaGourmet',
    name: 'Zona Gourmet',
    medalGoal: 7,
    nodes: [
      { id: 'HQ1', label: 'Acceso Terraza', x: 50, y: 10, hq: 1 },
      { id: 'L3',  label: 'Barra Norte O',  x: 24, y: 27 },
      { id: 'M3',  label: 'Mirador Norte',  x: 50, y: 25 },
      { id: 'R3',  label: 'Barra Norte E',  x: 76, y: 27 },
      { id: 'L2',  label: 'Kiosco Oeste',   x: 14, y: 50 },
      { id: 'ML',  label: 'Isla Oeste',     x: 37, y: 50 },
      { id: 'MR',  label: 'Isla Este',      x: 63, y: 50 },
      { id: 'R2',  label: 'Kiosco Este',    x: 86, y: 50 },
      { id: 'L1',  label: 'Barra Sur O',    x: 24, y: 73 },
      { id: 'M1',  label: 'Mirador Sur',    x: 50, y: 75 },
      { id: 'R1',  label: 'Barra Sur E',    x: 76, y: 73 },
      { id: 'HQ0', label: 'Acceso Parking', x: 50, y: 90, hq: 0 },
    ],
    edges: [
      ['HQ1', 'L3'], ['HQ1', 'M3'], ['HQ1', 'R3'],
      ['L3', 'M3'],  ['M3', 'R3'],
      ['L3', 'L2'],  ['L3', 'ML'],  ['M3', 'ML'], ['M3', 'MR'], ['R3', 'MR'], ['R3', 'R2'],
      ['L2', 'ML'],  ['ML', 'MR'],  ['MR', 'R2'],
      ['L2', 'L1'],  ['ML', 'L1'],  ['ML', 'M1'], ['MR', 'M1'], ['MR', 'R1'], ['R2', 'R1'],
      ['L1', 'M1'],  ['M1', 'R1'],
      ['L1', 'HQ0'], ['M1', 'HQ0'], ['R1', 'HQ0'],
    ],
    regions: [
      { id: 'sushi',   name: 'Sushi Bar',   medals: 2, nodes: ['L3', 'L2', 'ML'],       x: 24, y: 42 },
      { id: 'dulces',  name: 'Dulces',      medals: 2, nodes: ['R3', 'R2', 'MR'],       x: 76, y: 42 },
      { id: 'vip',     name: 'Terraza VIP', medals: 3, nodes: ['M3', 'ML', 'MR', 'M1'], x: 50, y: 50 },
      { id: 'cafe',    name: 'Cafetería',   medals: 2, nodes: ['L2', 'L1', 'ML'],       x: 24, y: 58 },
      { id: 'tapas',   name: 'Tapas',       medals: 2, nodes: ['R2', 'R1', 'MR'],       x: 76, y: 58 },
    ],
  },

  granGaleria: {
    id: 'granGaleria',
    name: 'Gran Galería',
    medalGoal: 8,
    nodes: [
      { id: 'HQ1', label: 'Puerta Real',     x: 50, y: 10, hq: 1 },
      { id: 'NW',  label: 'Ala Noroeste',    x: 22, y: 24 },
      { id: 'NE',  label: 'Ala Noreste',     x: 78, y: 24 },
      { id: 'UP',  label: 'Puente Norte',    x: 50, y: 33 },
      { id: 'WL',  label: 'Pasarela Oeste',  x: 15, y: 50 },
      { id: 'CL',  label: 'Rotonda Oeste',   x: 38, y: 50 },
      { id: 'CR',  label: 'Rotonda Este',    x: 62, y: 50 },
      { id: 'ER',  label: 'Pasarela Este',   x: 85, y: 50 },
      { id: 'DN',  label: 'Puente Sur',      x: 50, y: 67 },
      { id: 'SW',  label: 'Ala Suroeste',    x: 22, y: 76 },
      { id: 'SE',  label: 'Ala Sureste',     x: 78, y: 76 },
      { id: 'HQ0', label: 'Puerta Jardín',   x: 50, y: 90, hq: 0 },
    ],
    edges: [
      ['HQ1', 'NW'], ['HQ1', 'UP'], ['HQ1', 'NE'],
      ['NW', 'UP'],  ['UP', 'NE'],
      ['NW', 'WL'],  ['NW', 'CL'],  ['UP', 'CL'], ['UP', 'CR'], ['NE', 'CR'], ['NE', 'ER'],
      ['WL', 'CL'],  ['CL', 'CR'],  ['CR', 'ER'],
      ['WL', 'SW'],  ['CL', 'SW'],  ['CL', 'DN'], ['CR', 'DN'], ['CR', 'SE'], ['ER', 'SE'],
      ['SW', 'DN'],  ['DN', 'SE'],
      ['SW', 'HQ0'], ['DN', 'HQ0'], ['SE', 'HQ0'],
    ],
    regions: [
      { id: 'perfume', name: 'Perfumería', medals: 2, nodes: ['NW', 'UP', 'CL'],       x: 36, y: 36 },
      { id: 'modaN',   name: 'Moda Norte', medals: 2, nodes: ['NE', 'UP', 'CR'],       x: 64, y: 36 },
      { id: 'joyas',   name: 'Joyería',    medals: 3, nodes: ['NW', 'WL', 'CL', 'SW'], x: 22, y: 50 },
      { id: 'libros',  name: 'Librería',   medals: 3, nodes: ['NE', 'ER', 'CR', 'SE'], x: 78, y: 50 },
      { id: 'modaS',   name: 'Moda Sur',   medals: 2, nodes: ['CL', 'CR', 'DN'],       x: 50, y: 58 },
    ],
  },
};

export function getMap(mapId) {
  return MAPS[mapId] || MAPS.plantaBaja;
}

function buildAdj(map) {
  const adj = {};
  for (const n of map.nodes) adj[n.id] = [];
  for (const [a, b] of map.edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj;
}

// Keep legacy exports pointing to default map for backward compatibility
export const NODES = MAPS.plantaBaja.nodes;
export const EDGES = MAPS.plantaBaja.edges;
export const REGIONS = MAPS.plantaBaja.regions;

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

export function createInitialState(mapId = 'plantaBaja') {
  const map = getMap(mapId);
  const d0 = makeDeck();
  const d1 = makeDeck();
  const hands = [d0.splice(0, 3), d1.splice(0, 3)];
  const board = {};
  for (const n of map.nodes) {
    if (n.id === 'HQ0') board[n.id] = { owner: 0, val: 99, hq: true };
    else if (n.id === 'HQ1') board[n.id] = { owner: 1, val: 99, hq: true };
    else board[n.id] = null;
  }
  return {
    uid: uid(),
    game: 'guerraRebajas',
    mapId: map.id,
    board,
    decks: [d0, d1],
    hands,
    medals: [0, 0],
    claimedRegions: {},
    turn: 0,
    status: 'playing',
    winner: null,
    winReason: '',
    lastNode: null,
    lastLog: `${map.name}: llega a la entrada rival o consigue ${map.medalGoal} medallas.`,
  };
}

export function getConnectedTargets(board, owner, mapId = 'plantaBaja') {
  const map = getMap(mapId);
  const adj = buildAdj(map);
  const hqId = owner === 0 ? 'HQ0' : 'HQ1';
  const visited = new Set([hqId]);
  const queue = [hqId];
  const targets = new Set();

  while (queue.length > 0) {
    const curr = queue.shift();
    for (const nb of adj[curr] || []) {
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
  const map = getMap(state.mapId);
  const hand = state.hands[owner];
  if (!hand.length) return [];
  const targets = getConnectedTargets(state.board, owner, map.id);
  const enemyHq = owner === 0 ? 'HQ1' : 'HQ0';
  const out = [];

  for (let i = 0; i < hand.length; i++) {
    const val = hand[i];
    if (!val) continue; // redacted card slot
    const allowedNodes = val === 2
      ? new Set([...targets, ...map.nodes.filter(n => !n.hq && !state.board[n.id]).map(n => n.id)])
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
  if (action.type === 'selectMap') {
    if (actorIndex !== 0) return { state: prev };
    const nextMap = getMap(action.mapId);
    return { state: createInitialState(nextMap.id), sound: 'dice' };
  }

  const s = structuredClone(prev);
  if (s.status !== 'playing' || actorIndex !== s.turn) return { state: s };
  const map = getMap(s.mapId);
  const adj = buildAdj(map);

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
    const label = map.nodes.find(n => n.id === nodeId)?.label || nodeId;

    if (prevOcc && prevOcc.owner !== actorIndex) {
      s.lastLog = `Superó (${prevOcc.val}) en ${label} con ${val}.`;
    } else if (prevOcc && prevOcc.owner === actorIndex) {
      s.lastLog = `Reforzó ${label} con ${val}.`;
    } else {
      s.lastLog = `Colocó ${val} (${TILE_META[val].label}) en ${label}.`;
    }

    if (val === 1 && s.decks[actorIndex].length > 0 && s.hands[actorIndex].length < 6) {
      s.hands[actorIndex].push(s.decks[actorIndex].pop());
      s.lastLog += ' Habilidad: robó +1 ficha.';
    } else if (val === 3) {
      const adjEnemy = (adj[nodeId] || []).find(
        nb => s.board[nb] && !s.board[nb].hq && s.board[nb].owner !== actorIndex && s.board[nb].val < 3
      );
      if (adjEnemy) {
        s.board[adjEnemy] = null;
        s.lastLog += ' Habilidad: retiró una ficha rival adyacente.';
      }
    }

    let sound = prevOcc ? 'dice' : 'place';
    for (const reg of map.regions) {
      if (s.claimedRegions[reg.id] !== undefined) continue;
      if (reg.nodes.every(nid => s.board[nid] && s.board[nid].owner === actorIndex)) {
        s.claimedRegions[reg.id] = actorIndex;
        s.medals[actorIndex] += reg.medals;
        s.lastLog += ` Rodeó ${reg.name} (+${reg.medals} medallas).`;
        sound = 'gem';
      }
    }

    if (s.medals[actorIndex] >= map.medalGoal) {
      s.status = 'finished';
      s.winner = actorIndex;
      s.winReason = `Alcanzó ${s.medals[actorIndex]} medallas rodeando tiendas.`;
      return { state: s, sound: 'win' };
    }

    const next = 1 - actorIndex;
    const nextLegal = getLegalPlacements(s, next);
    const nextCanDraw = s.decks[next].length > 0 && s.hands[next].length < 6;
    if (!nextLegal.length && !nextCanDraw) {
      s.status = 'finished';
      if (s.medals[0] > s.medals[1]) s.winner = 0;
      else if (s.medals[1] > s.medals[0]) s.winner = 1;
      else s.winner = actorIndex;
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
let lastGameUid = null;

export function renderGame(container, s, ctx) {
  if (s.uid && s.uid !== lastGameUid) {
    lastGameUid = s.uid;
    uiHandIdx = null;
    lastAnimTs = 0;
  }

  const { isOnline, isRealOnline, myIndex, names, dispatch, restart } = ctx;
  const map = getMap(s.mapId);
  const active = s.turn;
  const canAct = s.status === 'playing' && (!isOnline || myIndex === active);
  const viewer = isOnline ? myIndex : active;
  const canPickMap = !isRealOnline || myIndex === 0;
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
        <div class="game-status-line">${escapeHtml(s.lastLog)}</div>
        <div class="player-chips">
          <div class="player-chip ${active === 0 && s.status === 'playing' ? 'active' : ''}">
            <span class="player-dot" style="background:var(--terra)"></span> ${escapeHtml(names[0])} · ${s.medals[0]}/${map.medalGoal} med
          </div>
          <div class="player-chip ${active === 1 && s.status === 'playing' ? 'active' : ''}">
            <span class="player-dot" style="background:var(--cobalt)"></span> ${escapeHtml(names[1])} · ${s.medals[1]}/${map.medalGoal} med
          </div>
          <button type="button" class="ghost-btn" id="btn-restart-rb">Reiniciar</button>
        </div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div class="map-picker" role="tablist" aria-label="Elegir mapa">
          ${Object.values(MAPS).map(m => `
            <button type="button" class="map-btn ${m.id === map.id ? 'active' : ''}" data-map-id="${m.id}" ${canPickMap ? '' : 'disabled'}>
              ${escapeHtml(m.name)} (${m.medalGoal} med)
            </button>
          `).join('')}
        </div>
      </div>

      ${s.status === 'finished' ? `
        <div class="end-banner">
          <div>
            <h3>Victoria de ${escapeHtml(names[s.winner])}</h3>
            <p>${escapeHtml(s.winReason)}</p>
          </div>
          <button type="button" class="primary-btn" id="btn-play-again">Otra partida</button>
        </div>
      ` : ''}

      <div class="rebajas-layout">
        <div class="panel" style="padding:14px;">
          <div class="mall-map">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="mall-lines">
              ${map.edges.map(([a, b]) => {
                const na = map.nodes.find(n => n.id === a);
                const nb = map.nodes.find(n => n.id === b);
                return `<line x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}" stroke="#d6dbe6" stroke-width="1.35" stroke-linecap="round" />`;
              }).join('')}
            </svg>

            ${map.regions.map(r => {
              const owner = s.claimedRegions[r.id];
              const cls = owner === 0 ? 'claimed-0' : owner === 1 ? 'claimed-1' : '';
              return `<div class="mall-shop ${cls}" style="left:${r.x}%;top:${r.y}%;">
                <span>${escapeHtml(r.name)}</span>
                <strong>${owner !== undefined ? escapeHtml((owner === 0 ? names[0] : names[1]).slice(0, 5)) : `${r.medals} med`}</strong>
              </div>`;
            }).join('')}

            ${map.nodes.map(n => {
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
                title="${escapeHtml(n.label)}">
                ${isHq0 && occ?.owner === 0 ? `<strong>SUR</strong>` :
                  isHq1 && occ?.owner === 1 ? `<strong>NTE</strong>` :
                  occ ? `<strong>${occ.val}</strong>` : `<span class="node-dot"></span>`}
              </button>`;
            }).join('')}
          </div>
        </div>

        <div class="panel" style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <h3 style="margin:0 0 4px;">Tu mano (${escapeHtml(names[viewer])})</h3>
            <div style="font-size:0.8rem;color:var(--muted);">Reserva: ${s.decks[viewer].length} fichas · Rival: ${s.hands[1 - viewer].length} en mano</div>
          </div>

          <div class="rebajas-hand">
            ${s.hands[viewer].filter(Boolean).map((val, i) => `
              <button type="button" class="rebajas-tile ${viewer === 0 ? 't0' : 't1'} ${canAct && uiHandIdx === i ? 'selected' : ''}"
                data-hand="${i}" ${canAct ? '' : 'disabled'}>
                <strong>${val}</strong>
                <small>${TILE_META[val].desc}</small>
              </button>
            `).join('') || `<div style="font-size:0.86rem;color:var(--muted);">Sin fichas en mano. Roba 2 de la reserva.</div>`}
          </div>

          <button type="button" class="secondary-btn" id="btn-draw-rb" ${canDraw ? '' : 'disabled'}>
            Robar 2 fichas (${s.decks[viewer].length} quedan)
          </button>

          <div style="font-size:0.82rem;color:var(--muted);line-height:1.5;background:var(--soft);padding:12px 14px;border-radius:14px;">
            <strong>Meta (${escapeHtml(map.name)}):</strong> llega a la <strong>Entrada rival</strong> o consigue <strong>${map.medalGoal} medallas</strong> rodeando tiendas.
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-restart-rb')?.addEventListener('click', () => { uiHandIdx = null; restart(map.id); });
  container.querySelector('#btn-play-again')?.addEventListener('click', () => { uiHandIdx = null; restart(map.id); });
  container.querySelector('#btn-draw-rb')?.addEventListener('click', () => { uiHandIdx = null; dispatch({ type: 'draw' }); });

  container.querySelectorAll('[data-map-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextId = btn.dataset.mapId;
      if (nextId === map.id) return;
      uiHandIdx = null;
      dispatch({ type: 'selectMap', mapId: nextId });
    });
  });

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
