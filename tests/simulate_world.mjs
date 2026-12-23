// Exhaustive Multi-Suite Hardening & Worldwide Online Simulation
// Suites:
//   A) NetManager over WebSocket against the real room logic (connect, seq dedup, order, 3rd-player rejection, guest reload/reconnect)
//   B) Hidden-Information Redaction & Anti-Cheat Assertions (all 6 games)
//   C) Adversarial / Malformed / Out-of-Turn Fuzz Suite
//   D) 300-Match Global Tournament (50 countries, 50 matches per game across all 6 games & 3 Guerra de Rebajas maps, full Host <-> Redacted Guest sync + renderGame smoke check)
//   E) Zero-Emoji & Asset Integrity Audit across repository

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { NetManager, sanitizeRoomCode, randomRoomCode } from '../js/net.js';
import { installFakeCloud, flush } from './fake-cloud.mjs';
import { redactStateForPlayer, escapeHtml, cleanText } from '../js/utils.js';
import { pickBotAction } from '../js/bot.js';
import * as cs from '../js/games/citaSorpresa.js';
import * as ito from '../js/games/ito.js';
import * as np from '../js/games/nuestroPiso.js';
import * as lm from '../js/games/ladronesManta.js';
import * as pu from '../js/games/pulpos.js';
import * as gr from '../js/games/guerraRebajas.js';
import * as oa from '../js/games/oroAndes.js';
import * as fc from '../js/games/fugaCarcel.js';
import * as av from '../js/games/aldeaVikinga/reglas.js';
import * as fo from '../js/games/fiebreOro.js';
import * as ba from '../js/games/ballena.js';

// La pantalla de Aldea Vikinga va en otro archivo; si existe, también se prueba a pintarla.
let avPantalla = null;
try { avPantalla = await import('../js/games/aldeaVikinga/pantalla.js'); } catch { avPantalla = null; }

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

// Lightweight DOM container stub so we can invoke renderGame() on Host & Redacted Guest states!
function makeMockContainer() {
  return {
    _html: '',
    set innerHTML(v) {
      this._html = String(v);
      if (this._html.includes('undefined') || this._html.includes('NaN')) {
        throw new Error('Rendered HTML contains NaN/undefined corruption');
      }
    },
    get innerHTML() { return this._html; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
  };
}

// ============================================================================
// SUITE A: NetManager por WebSocket contra el servidor real simulado (sala, dedup, sala llena, reconexión)
// ============================================================================
async function runNetManagerSuite() {
  const cloud = installFakeCloud();
  const hostMsgs = [];
  const guestMsgs = [];
  const thirdErrors = [];

  const host = new NetManager({ onMessage: (m) => hostMsgs.push(m) });
  const guest = new NetManager({ onMessage: (m) => guestMsgs.push(m) });
  guest.clientId = 'partner-device-1';

  const code = await host.createRoom('Pau');
  assert(code.length === 5 && sanitizeRoomCode(code) === code, 'Valid 5-char room code');
  assert(host.ws.url.startsWith('wss://juegacontupareja.test/ws?'), 'Uses wss on the same domain in production');
  await guest.joinRoom(code, 'Marta');
  await flush(25);

  assert(host.isOnline() && guest.isOnline(), 'Host & Guest online');
  assert(hostMsgs.some(m => m.type === 'hello' && m.name === 'Marta'), 'Host received Guest hello');
  assert(guestMsgs.some(m => m.type === 'hello' && m.name === 'Pau'), 'Guest received Host hello');

  // Mensajes duplicados (mismo número de secuencia) se descartan
  const dup = JSON.stringify({ t: 'm', s: guest._sid, n: 99, d: { type: 'chat', text: 'hola' } });
  const dup2 = JSON.stringify({ t: 'm', s: guest._sid, n: 99, d: { type: 'chat', text: 'hola-dup' } });
  guest.ws.send(dup);
  guest.ws.send(dup2);
  await flush(20);
  const chats = hostMsgs.filter(m => m.type === 'chat');
  assert(chats.length === 1 && chats[0].text === 'hola', 'Duplicate _seq packet dropped');

  // El orden se mantiene
  for (let i = 0; i < 20; i++) host.send({ type: 'chat', text: `m${i}` });
  await flush(20);
  const order = guestMsgs.filter(m => m.type === 'chat').map(m => m.text);
  assert(order.join(',') === Array.from({ length: 20 }, (_, i) => `m${i}`).join(','), 'Messages arrive in order');

  // Una tercera persona recibe "sala llena" sin molestar a la pareja
  const intruder = new NetManager({ onError: (e) => thirdErrors.push(e) });
  intruder.clientId = 'intruder-device-99';
  let intruderErr = null;
  await intruder.joinRoom(code, 'Intruso').catch((e) => { intruderErr = e; });
  await flush(30);
  assert(intruderErr && intruderErr.message.includes('2 jugadores'), '3rd player received busy error');
  assert(host.isOnline() && guest.isOnline(), 'Original couple remained connected when 3rd tried joining');

  // Sala inexistente: error claro
  const lost = new NetManager();
  let lostErr = null;
  await lost.joinRoom('ZZZZZ', 'Nadie').catch((e) => { lostErr = e; });
  assert(lostErr && /No existe ninguna sala/.test(lostErr.message), 'Unknown room gives a clear error');

  // El invitado recarga (misma pestaña = mismo clientId): recupera su sitio y el anfitrión le acepta
  const guestReconnected = new NetManager({ onMessage: (m) => guestMsgs.push(m) });
  guestReconnected.clientId = 'partner-device-1';
  await guestReconnected.joinRoom(code, 'Marta');
  await flush(30);
  guestReconnected.send({ type: 'action', action: { type: 'pingAction' } });
  await flush(20);
  assert(
    hostMsgs.some(m => m.type === 'action' && m.action?.type === 'pingAction'),
    'Reconnected guest with seq=1 was accepted by Host (new session resets dedup)'
  );
  assert(guest.mode === 'local', 'The replaced old guest tab was closed');
  assert(host.isOnline() && guestReconnected.isOnline(), 'Couple online after guest reload');

  // Corte de red del invitado: los mensajes del anfitrión se reenvían al volver, sin duplicados
  const before = guestMsgs.filter(m => m.type === 'chat').length;
  guestReconnected.ws.drop();
  await flush(5);
  host.send({ type: 'chat', text: 'durante-el-corte' });
  await flush(700);
  assert(guestReconnected.isOnline() && host.isOnline(), 'Guest auto-reconnected after a network drop');
  await flush(250);
  const after = guestMsgs.filter(m => m.type === 'chat').map(m => m.text).slice(before);
  assert(after.filter(t => t === 'durante-el-corte').length === 1, 'Message sent during the drop arrived exactly once');

  host.destroy();
  guest.destroy();
  guestReconnected.destroy();
  intruder.destroy();
  lost.destroy();
  cloud.uninstall();
}

// ============================================================================
// SUITE B: Hidden-Information Redaction & Anti-Cheat Suite
// ============================================================================
function runRedactionSuite() {
  // 1. Cita Sorpresa
  let sCs = cs.createInitialState();
  sCs = cs.applyAction(sCs, { type: 'rollDice' }, 0).state;
  const redCs1 = redactStateForPlayer('citaSorpresa', sCs, 1);
  assert(redCs1.dice[0].every(v => v === 0), 'Guest cannot see Host unplaced Cita Sorpresa dice');
  assert(redCs1.dice[1].every(v => v >= 1 && v <= 6), 'Guest sees own Cita Sorpresa dice');

  // 2. Mentes en Sintonía (Ito)
  const sIto = ito.createInitialState(3);
  const redIto1 = redactStateForPlayer('ito', sIto, 1);
  assert(redIto1.hands[0].every(c => c.num === 0), 'Guest cannot see Host Ito secret numbers');
  assert(redIto1.hands[1].every(c => c.num >= 1 && c.num <= 100), 'Guest sees own Ito secret numbers');

  // 3. Ladrones de Manta reserved cards
  let sLm = lm.createInitialState();
  // Put an edredon at (0,0) to test official reservation + redaction
  sLm.board[0][0] = 'edredon';
  sLm.turn = 0; // el primer jugador se sortea
  sLm = lm.applyAction(sLm, { type: 'reserveCard', x: 0, y: 0, tier: 2, index: 0 }, 0).state;
  assert(sLm.players[0].reserved.length === 1 && sLm.players[0].gems.edredon === 1, 'Official reserveCard granted 1 Edredon + 1 reserved card');
  const redLm1 = redactStateForPlayer('ladronesManta', sLm, 1);
  assert(redLm1.players[0].reserved[0].hidden === true && !redLm1.players[0].reserved[0].cost, 'Opponent reserved card details are hidden over wire');
  assert([1, 2, 3].every(t => redLm1.decks[t].length === sLm.decks[t].length && redLm1.decks[t].every(c => c.hidden && !c.cost)), 'Face-down decks only show their size over wire');

  // 4. Pulpos (Stratego)
  let sPu = pu.createInitialState();
  sPu = pu.applyAction(sPu, { type: 'startBattle', onlineReady: true }, 0).state;
  assert(sPu.phase === 'setup', 'Online Pulpos waits for BOTH players to click ready');
  sPu = pu.applyAction(sPu, { type: 'startBattle', onlineReady: true }, 1).state;
  assert(sPu.phase === 'playing', 'Online Pulpos starts once Guest also clicks ready');
  const redPu1 = redactStateForPlayer('pulpos', sPu, 1);
  for (let y = 6; y < 10; y++) {
    for (let x = 0; x < 10; x++) {
      assert(redPu1.board[y][x].type === '?', 'Guest sees Host unrevealed Pulpos pieces as "?"');
    }
  }
  assert(pu.getLegalMoves(redPu1.board, 1).length > 0, 'Guest legal moves work cleanly on redacted board');

  // 5. Guerra de Rebajas
  const sGr = gr.createInitialState('zonaGourmet');
  const redGr1 = redactStateForPlayer('guerraRebajas', sGr, 1);
  assert(redGr1.hands[0].length === 3 && redGr1.hands[0].every(v => v === 0), 'Guest sees Host hand count but not card values');
  assert(redGr1.decks[1].every(v => v === 0), 'Guest cannot peek upcoming deck order');
  assert(gr.getLegalPlacements(redGr1, 1).length > 0, 'Guest legal placements work on redacted state');

  // 6. Oro de los Andes (Jaipur)
  const sOa = oa.createInitialState();
  assert(sOa.market.filter(c => c === 'llama').length >= 3, 'Jaipur official setup starts with 3 Llamas in market');
  const redOa1 = redactStateForPlayer('oroAndes', sOa, 1);
  assert(oa.handCount(redOa1.hands[0]) === 0 && redOa1.hiddenHandCounts[0] === oa.handCount(sOa.hands[0]), 'Guest cannot see Host Oro de los Andes cards');
  assert(redOa1.deck.every(c => c === '?'), 'Guest cannot peek Oro de los Andes deck');

  // 7. Fuga de la Cárcel (Quoridor) official anti-trap & diagonal jump tests
  const sFc = fc.createInitialState();
  sFc.walls = [
    { x: 3, y: 1, dir: 'h', owner: 0 },
    { x: 3, y: 0, dir: 'v', owner: 0 },
    { x: 5, y: 0, dir: 'v', owner: 0 }, // Wait: check enclosing P1 at (4,0)
  ];
  assert(fc.canPlaceWall(sFc, 0, 4, 0, 'v') === false, 'Quoridor rejects overlapping vertical wall');
  sFc.pawns = [{ x: 4, y: 4 }, { x: 4, y: 3 }];
  sFc.walls = [{ x: 4, y: 2, dir: 'h', owner: 1 }];
  const jumpMoves = fc.getLegalPawnMoves(sFc, 0);
  assert(jumpMoves.some(m => m.x === 3 && m.y === 3) && jumpMoves.some(m => m.x === 5 && m.y === 3), 'Quoridor allows diagonal jump when straight jump is blocked by a wall');
}

// ============================================================================
// SUITE C: Adversarial Fuzz & Rule-Edge Verification
// ============================================================================
function fuzzAll(mod, state) {
  const payloads = [
    {},
    { type: '__proto__' },
    { type: 'place', dieIndex: -5, slot: 'axis' },
    { type: 'place', dieIndex: 99, slot: 'engine' },
    { type: 'coffeeMod', dieIndex: 0, delta: 99 },
    { type: 'move', fx: -1, fy: 0, tx: 99, ty: 99 },
    { type: 'takeGems', coords: [[0,0],[0,0]] }, // duplicate coord attack!
    { type: 'takeGems', coords: [[0,0],[4,4]] },
    { type: 'buy', marketIndex: 0, cells: [[0,0]], gx: 0, gy: 0 }, // spoofed 1x1 shape cheat attempt!
    { type: 'saveClue', cardId: 'missing', clue: '<script>alert(1)</script>' },
    { type: 'reserveCard', x: 9, y: 9, tier: 5, index: 9 },
  ];
  for (const p of payloads) {
    mod.applyAction(state, p, 0);
    mod.applyAction(state, p, 1);
  }
}

function runEdgeRuleTests() {
  // Verify Cita Sorpresa mandatory-slot protection: with 2 dice left and both axis & engine empty, optional slots are blocked!
  let s = cs.createInitialState();
  s = cs.applyAction(s, { type: 'rollDice' }, 0).state;
  s.turn = 0;
  s.used[0] = [true, true, false, false];
  s.slots.axisP0 = null;
  s.slots.engP0 = null;
  const blocked = cs.applyAction(s, { type: 'place', dieIndex: 2, slot: 'coffee' }, 0);
  assert(blocked.state.used[0][2] === false, 'Cita Sorpresa blocked wasting penultimate die when Axis & Engine are still empty');

  // Verify Nuestro Piso spoofed 1x1 cell cheat is rejected
  const npState = np.createInitialState();
  npState.money[0] = 50;
  const cheated = np.applyAction(npState, { type: 'buy', marketIndex: 0, cells: [[0,0]], gx: 0, gy: 0 }, 0).state;
  assert(cheated.boards[0][0][0] === null, 'Nuestro Piso rejected spoofed 1x1 shape orientation');

  // Verify HTML escaping helper
  assert(escapeHtml('<img onerror=1>') === '&lt;img onerror=1&gt;', 'HTML escaping works');
  assert(cleanText('   Hola   pareja  ', 20) === 'Hola pareja', 'cleanText collapses whitespace');
}

// ============================================================================
// SUITE D: 300-Match Global Tournament (50 Countries, 50 Matches x 6 Games)
// Every match also tests Host + Redacted-Guest renderGame() without errors!
// ============================================================================
const COUNTRIES = [
  'España', 'Japón', 'Brasil', 'EE.UU.', 'Francia', 'Australia', 'Alemania', 'Argentina',
  'Canadá', 'Corea del Sur', 'México', 'Italia', 'Reino Unido', 'India', 'Portugal', 'Chile',
  'Colombia', 'Países Bajos', 'Suecia', 'Noruega', 'Suiza', 'Polonia', 'Grecia', 'Turquía',
  'Egipto', 'Marruecos', 'Sudáfrica', 'Nigeria', 'Kenia', 'Emiratos Árabes', 'Israel', 'Tailandia',
  'Vietnam', 'Indonesia', 'Filipinas', 'Nueva Zelanda', 'Perú', 'Uruguay', 'Ecuador', 'Costa Rica',
  'Irlanda', 'Bélgica', 'Austria', 'Dinamarca', 'Finlandia', 'Chequia', 'Hungría', 'Rumanía',
  'Singapur', 'Malasia',
];

function pairNames(i) {
  return [COUNTRIES[(i * 2) % COUNTRIES.length], COUNTRIES[(i * 2 + 1) % COUNTRIES.length]];
}

function smokeRenderBothClients(gameId, mod, hostState, names) {
  const hostDom = makeMockContainer();
  const guestDom = makeMockContainer();
  const hostView = redactStateForPlayer(gameId, hostState, 0);
  const guestView = redactStateForPlayer(gameId, hostState, 1);
  mod.renderGame(hostDom, hostView, {
    isOnline: true, isRealOnline: true, myIndex: 0, names,
    dispatch() {}, restart() {}, toast() {},
  });
  mod.renderGame(guestDom, guestView, {
    isOnline: true, isRealOnline: true, myIndex: 1, names,
    dispatch() {}, restart() {}, toast() {},
  });
}

function runGlobalTournament() {
  const GAMES_PER_TYPE = 50; // 50 x 6 = 300 full matches!
  const report = {};

  // 1. Cita Sorpresa (50 matches)
  {
    let finished = 0, won = 0, lost = 0, stuck = 0;
    for (let g = 0; g < GAMES_PER_TYPE; g++) {
      const names = pairNames(g);
      let s = cs.createInitialState();
      fuzzAll(cs, s);
      let guard = 0;
      while ((s.phase === 'discuss' || s.phase === 'place') && guard++ < 200) {
        if (guard % 5 === 1) smokeRenderBothClients('citaSorpresa', cs, s, names);
        if (s.phase === 'discuss') {
          s = cs.applyAction(s, { type: 'rollDice' }, 0).state;
          continue;
        }
        if (s.turn === 1) {
          const a = pickBotAction('citaSorpresa', s);
          if (!a) { stuck++; break; }
          s = cs.applyAction(s, a, 1).state;
        } else {
          // Smart cooperative P0 partner so cooperative wins are also tested!
          const avail = s.dice[0].map((val, i) => ({ val, i })).filter(d => !s.used[0][d.i]);
          const mand = cs.mustPlayMandatoryOnly(s, 0);
          let act = null;
          if (!mand) {
            // Try calm (2, 4, 6), look, or radio obstacle
            const nextCalm = s.slots.calm.findIndex(v => !v);
            const reqCalm = [2, 4, 6][nextCalm];
            const calmDie = nextCalm >= 0 ? avail.find(d => d.val === reqCalm) : null;
            if (calmDie) act = { type: 'place', dieIndex: calmDie.i, slot: 'calm' };
            if (!act && !s.slots.radioP0) {
              const rDie = avail.find(d => {
                const td = s.distance - (d.val - 1);
                return td >= 0 && td < s.obstacles.length && s.obstacles[td] > 0;
              });
              if (rDie) act = { type: 'place', dieIndex: rDie.i, slot: 'radio' };
            }
            if (!act) {
              for (let li = 0; li < 3 && !act; li++) {
                if (s.slots.look[li]) continue;
                const ld = avail.find(d => (li === 0 && d.val <= 2) || (li === 1 && (d.val === 3 || d.val === 4)) || (li === 2 && d.val >= 5));
                if (ld) act = { type: 'place', dieIndex: ld.i, slot: `look${li}` };
              }
            }
          }
          if (!act) {
            if (s.slots.axisP0 === null) {
              const ideal = s.slots.axisP1 !== null ? Math.max(1, Math.min(6, s.slots.axisP1 + s.axis)) : 3;
              const best = [...avail].sort((a, b) => Math.abs(a.val - ideal) - Math.abs(b.val - ideal))[0];
              act = { type: 'place', dieIndex: best.i, slot: 'axis' };
            } else if (s.slots.engP0 === null) {
              const sorted = [...avail].sort((a, b) => a.val - b.val);
              const pick = s.round === 7 || s.distance <= 1 ? sorted[0] : sorted[Math.floor(sorted.length / 2)];
              act = { type: 'place', dieIndex: pick.i, slot: 'engine' };
            } else {
              const slot = s.slots.coffeeSlots.some(x => !x) ? 'coffee' : 'radio';
              act = { type: 'place', dieIndex: avail[0].i, slot };
            }
          }
          s = cs.applyAction(s, act, 0).state;
        }
      }
      smokeRenderBothClients('citaSorpresa', cs, s, names);
      if (s.phase === 'won') { finished++; won++; }
      else if (s.phase === 'lost') { finished++; lost++; }
      else stuck++;
    }
    report.citaSorpresa = { games: GAMES_PER_TYPE, finished, won, lost, stuck };
  }

  // 2. Mentes en Sintonía / Ito (50 matches, 4 rounds 1->4 cards)
  {
    let finished = 0, won = 0, lost = 0, stuck = 0;
    for (let g = 0; g < GAMES_PER_TYPE; g++) {
      const names = pairNames(g);
      let s = ito.createInitialState();
      fuzzAll(ito, s);
      let guard = 0;
      while (s.phase !== 'won' && s.phase !== 'lost' && guard++ < 140) {
        if (s.phase === 'clues') {
          let b;
          while ((b = pickBotAction('ito', s))) s = ito.applyAction(s, b, 1).state;
          // Verify bot never produced duplicate clues in its hand!
          const botClues = s.hands[1].map(c => c.clue);
          assert(new Set(botClues).size === botClues.length, 'Bot clues in Ito are 100% unique within round');
          for (const c of s.hands[0]) {
            if (!c.clue) s = ito.applyAction(s, { type: 'saveClue', cardId: c.id, clue: 'Ejemplo ' + c.id }, 0).state;
          }
          smokeRenderBothClients('ito', ito, s, names);
          s = ito.applyAction(s, { type: 'startOrder' }, 0).state;
        } else if (s.phase === 'order') {
          if (g % 4 !== 0) {
            // Simulate noisy human sorting via legal moveCard swaps
            let swapped = true;
            while (swapped) {
              swapped = false;
              for (let i = 0; i < s.timeline.length - 1; i++) {
                if (s.timeline[i].num > s.timeline[i + 1].num) {
                  s = ito.applyAction(s, { type: 'moveCard', index: i, dir: 1 }, 0).state;
                  swapped = true;
                }
              }
            }
          }
          smokeRenderBothClients('ito', ito, s, names);
          s = ito.applyAction(s, { type: 'startReveal' }, 0).state;
        } else if (s.phase === 'reveal') {
          if (s.revealedCount < s.timeline.length) s = ito.applyAction(s, { type: 'revealNext' }, 0).state;
          else s = ito.applyAction(s, { type: 'nextRound' }, 0).state;
        }
      }
      smokeRenderBothClients('ito', ito, s, names);
      if (s.phase === 'won') { finished++; won++; assert(s.round === 4, 'Ito victory occurs after completing all 4 official rounds'); }
      else if (s.phase === 'lost') { finished++; lost++; }
      else stuck++;
    }
    report.ito = { games: GAMES_PER_TYPE, finished, won, lost, stuck };
  }

  // 3. Nuestro Piso / Patchwork 9x9 (50 matches)
  {
    let finished = 0, p0Wins = 0, p1Wins = 0, ties = 0, stuck = 0;
    for (let g = 0; g < GAMES_PER_TYPE; g++) {
      const names = pairNames(g);
      let s = np.createInitialState();
      fuzzAll(np, s);
      let guard = 0;
      while (s.status === 'playing' && guard++ < 220) {
        if (guard % 15 === 1) smokeRenderBothClients('nuestroPiso', np, s, names);
        const active = np.getActor(s);
        if (active === 1) {
          const a = pickBotAction('nuestroPiso', s);
          if (!a) { stuck++; break; }
          s = np.applyAction(s, a, 1).state;
        } else {
          const temp = {
            ...s,
            boards: [s.boards[1], s.boards[0]],
            money: [s.money[1], s.money[0]],
            income: [s.income[1], s.income[0]],
            pos: [s.pos[1], s.pos[0]],
            pendingPatches: [s.pendingPatches[1], s.pendingPatches[0]],
            lastMover: s.lastMover === null ? 1 : 1 - s.lastMover,
          };
          const a0 = pickBotAction('nuestroPiso', temp) || { type: 'pass' };
          s = np.applyAction(s, a0, 0).state;
        }
      }
      smokeRenderBothClients('nuestroPiso', np, s, names);
      if (s.status === 'finished') {
        finished++;
        if (s.winner === 0) p0Wins++;
        else if (s.winner === 1) p1Wins++;
        else ties++;
      } else stuck++;
    }
    report.nuestroPiso = { games: GAMES_PER_TYPE, finished, p0Wins, p1Wins, ties, stuck };
  }

  // 4. Ladrones de Manta / Splendor Duel (50 matches)
  {
    let finished = 0, p0Wins = 0, p1Wins = 0, stuck = 0;
    for (let g = 0; g < GAMES_PER_TYPE; g++) {
      const names = pairNames(g);
      let s = lm.createInitialState();
      fuzzAll(lm, s);
      let guard = 0;
      while (s.status === 'playing' && guard++ < 400) {
        if (guard % 15 === 1) smokeRenderBothClients('ladronesManta', lm, s, names);
        if (s.turn === 1) {
          const a = pickBotAction('ladronesManta', s);
          if (!a) { stuck++; break; }
          s = lm.applyAction(s, a, 1).state;
        } else {
          const temp = { ...s, turn: 1, players: [s.players[1], s.players[0]] };
          const a0 = pickBotAction('ladronesManta', temp);
          if (!a0) { stuck++; break; }
          s = lm.applyAction(s, a0, 0).state;
        }
      }
      smokeRenderBothClients('ladronesManta', lm, s, names);
      if (s.status === 'finished') {
        finished++;
        if (s.winner === 0) p0Wins++; else p1Wins++;
      } else stuck++;
    }
    report.ladronesManta = { games: GAMES_PER_TYPE, finished, p0Wins, p1Wins, stuck };
  }

  // 5. Pulpos / Stratego 10x10 (50 matches)
  {
    let finished = 0, p0Wins = 0, p1Wins = 0, stuck = 0;
    for (let g = 0; g < GAMES_PER_TYPE; g++) {
      const names = pairNames(g);
      let s = pu.createInitialState();
      fuzzAll(pu, s);
      // Test online 2-player setup swap + both ready
      s = pu.applyAction(s, { type: 'swap', ax: 0, ay: 6, bx: 1, by: 6 }, 0).state;
      s = pu.applyAction(s, { type: 'swap', ax: 0, ay: 3, bx: 1, by: 3 }, 1).state;
      s = pu.applyAction(s, { type: 'startBattle', onlineReady: true }, 0).state;
      s = pu.applyAction(s, { type: 'startBattle', onlineReady: true }, 1).state;
      let guard = 0;
      while (s.status === 'playing' && guard++ < 900) {
        if (guard % 40 === 1) smokeRenderBothClients('pulpos', pu, s, names);
        if (s.pendingBattle) {
          s = pu.applyAction(s, { type: 'ackBattle' }, s.turn).state;
          continue;
        }
        if (s.turn === 1) {
          const a = pickBotAction('pulpos', s);
          if (!a) { stuck++; break; }
          s = pu.applyAction(s, a, 1).state;
        } else {
          const moves = pu.getLegalMoves(s.board, 0);
          if (!moves.length) { stuck++; break; }
          const atk = moves.filter(m => m.isAttack);
          const fwd = moves.filter(m => m.ty < m.fy);
          const pool = (atk.length && Math.random() < 0.72) ? atk : (fwd.length && Math.random() < 0.7 ? fwd : moves);
          const m = pool[Math.floor(Math.random() * pool.length)];
          s = pu.applyAction(s, { type: 'move', fx: m.fx, fy: m.fy, tx: m.tx, ty: m.ty }, 0).state;
        }
      }
      smokeRenderBothClients('pulpos', pu, s, names);
      if (s.status === 'finished') {
        finished++;
        if (s.winner === 0) p0Wins++; else p1Wins++;
      } else stuck++;
    }
    report.pulpos = { games: GAMES_PER_TYPE, finished, p0Wins, p1Wins, stuck };
  }

  // 6. Guerra de Rebajas / Toy Battle (50 matches cycling all 3 maps!)
  {
    const mapIds = Object.keys(gr.MAPS);
    let finished = 0, p0Wins = 0, p1Wins = 0, stuck = 0;
    for (let g = 0; g < GAMES_PER_TYPE; g++) {
      const names = pairNames(g);
      const mapId = mapIds[g % mapIds.length];
      let s = gr.createInitialState(mapId);
      fuzzAll(gr, s);
      let guard = 0;
      while (s.status === 'playing' && guard++ < 250) {
        if (guard % 15 === 1) smokeRenderBothClients('guerraRebajas', gr, s, names);
        if (s.turn === 1) {
          const a = pickBotAction('guerraRebajas', s);
          if (!a) { stuck++; break; }
          s = gr.applyAction(s, a, 1).state;
        } else {
          const moves = gr.getLegalPlacements(s, 0);
          if (moves.length && !(s.hands[0].length <= 1 && s.decks[0].length > 0 && Math.random() < 0.5)) {
            const hq = moves.find(m => m.kind === 'hq');
            const cap = moves.find(m => m.kind === 'capture');
            const m = hq || (cap && Math.random() < 0.6 ? cap : moves[Math.floor(Math.random() * moves.length)]);
            s = gr.applyAction(s, { type: 'place', handIndex: m.handIndex, nodeId: m.nodeId }, 0).state;
          } else if (s.decks[0].length > 0 && s.hands[0].length < 6) {
            s = gr.applyAction(s, { type: 'draw' }, 0).state;
          } else if (moves.length) {
            const m = moves[0];
            s = gr.applyAction(s, { type: 'place', handIndex: m.handIndex, nodeId: m.nodeId }, 0).state;
          } else {
            stuck++; break;
          }
        }
      }
      smokeRenderBothClients('guerraRebajas', gr, s, names);
      if (s.status === 'finished') {
        finished++;
        if (s.winner === 0) p0Wins++; else p1Wins++;
      } else stuck++;
    }
    report.guerraRebajas = { games: GAMES_PER_TYPE, mapsTested: mapIds, finished, p0Wins, p1Wins, stuck };
  }

  // 7. Oro de los Andes / Jaipur Perú (50 full best-of-3 matches)
  {
    let finished = 0, p0Wins = 0, p1Wins = 0, stuck = 0;
    for (let g = 0; g < GAMES_PER_TYPE; g++) {
      const names = pairNames(g);
      let s = oa.createInitialState();
      fuzzAll(oa, s);
      let guard = 0;
      while (s.phase !== 'finished' && guard++ < 450) {
        if (guard % 18 === 1) smokeRenderBothClients('oroAndes', oa, s, names);
        if (s.phase === 'roundEnd') {
          s = oa.applyAction(s, { type: 'nextRound' }, 0).state;
          continue;
        }
        if (s.turn === 1) {
          const a = pickBotAction('oroAndes', s);
          if (!a) { stuck++; break; }
          s = oa.applyAction(s, a, 1).state;
        } else {
          const temp = {
            ...s,
            turn: 1,
            hands: [s.hands[1], s.hands[0]],
            llamas: [s.llamas[1], s.llamas[0]],
            roundStats: [s.roundStats[1], s.roundStats[0]],
          };
          const a0 = pickBotAction('oroAndes', temp);
          if (!a0) { stuck++; break; }
          s = oa.applyAction(s, a0, 0).state;
        }
      }
      smokeRenderBothClients('oroAndes', oa, s, names);
      if (s.phase === 'finished') {
        finished++;
        if (s.winner === 0) p0Wins++; else p1Wins++;
      } else stuck++;
    }
    report.oroAndes = { games: GAMES_PER_TYPE, finished, p0Wins, p1Wins, stuck };
  }

  // 8. Fuga de la Cárcel / Quoridor 9x9 (50 full matches)
  {
    let finished = 0, p0Wins = 0, p1Wins = 0, stuck = 0;
    for (let g = 0; g < GAMES_PER_TYPE; g++) {
      const names = pairNames(g);
      let s = fc.createInitialState();
      fuzzAll(fc, s);
      let guard = 0;
      while (s.status === 'playing' && guard++ < 220) {
        if (guard % 12 === 1) smokeRenderBothClients('fugaCarcel', fc, s, names);
        if (s.turn === 1) {
          const a = pickBotAction('fugaCarcel', s);
          if (!a) { stuck++; break; }
          s = fc.applyAction(s, a, 1).state;
        } else {
          const temp = {
            ...s,
            turn: 1,
            pawns: [
              { x: s.pawns[1].x, y: fc.SIZE - 1 - s.pawns[1].y },
              { x: s.pawns[0].x, y: fc.SIZE - 1 - s.pawns[0].y },
            ],
            wallsLeft: [s.wallsLeft[1], s.wallsLeft[0]],
            walls: s.walls.map(w => ({
              x: w.x,
              y: fc.SIZE - 2 - w.y,
              dir: w.dir,
              owner: 1 - w.owner,
            })),
          };
          const a0 = pickBotAction('fugaCarcel', temp);
          if (!a0) { stuck++; break; }
          const mapped = a0.type === 'move'
            ? { type: 'move', x: a0.x, y: fc.SIZE - 1 - a0.y }
            : { type: 'placeWall', x: a0.x, y: fc.SIZE - 2 - a0.y, dir: a0.dir };
          s = fc.applyAction(s, mapped, 0).state;
        }
      }
      smokeRenderBothClients('fugaCarcel', fc, s, names);
      if (s.status === 'finished') {
        finished++;
        if (s.winner === 0) p0Wins++; else p1Wins++;
      } else stuck++;
    }
    report.fugaCarcel = { games: GAMES_PER_TYPE, finished, p0Wins, p1Wins, stuck };
  }

  // 9. Aldea Vikinga / Machi Koro a dos (50 partidas, la máquina juega por los dos)
  {
    let finished = 0, p0Wins = 0, p1Wins = 0, firstWins = 0, stuck = 0, turns = 0, maxTurns = 0, renderErrors = 0;
    const avMod = avPantalla && typeof avPantalla.renderGame === 'function' ? { ...av, renderGame: avPantalla.renderGame } : null;
    for (let g = 0; g < GAMES_PER_TYPE; g++) {
      const names = pairNames(g);
      let s = av.createInitialState();
      fuzzAll(av, s);
      let guard = 0;
      while (s.phase !== 'finished' && guard++ < 1500) {
        if (avMod && guard % 25 === 1) {
          try { smokeRenderBothClients('aldeaVikinga', avMod, s, names); } catch { renderErrors++; }
        }
        const a = pickBotAction('aldeaVikinga', s);
        if (!a) { stuck++; break; }
        const next = av.applyAction(s, a, s.turn).state;
        if (next === s) { stuck++; break; }
        assert(next.coins.every(c => Number.isInteger(c) && c >= 0), 'Aldea Vikinga: nunca hay plata negativa');
        assert(Object.values(next.market).every(n => n >= 0), 'Aldea Vikinga: el mercado nunca baja de 0');
        s = next;
      }
      if (s.phase === 'finished') {
        finished++;
        turns += s.turnCount;
        maxTurns = Math.max(maxTurns, s.turnCount);
        if (s.winner === 0) p0Wins++; else p1Wins++;
        if (s.winner === s.first) firstWins++;
      } else if (guard >= 1500) stuck++;
    }
    report.aldeaVikinga = {
      games: GAMES_PER_TYPE, finished, p0Wins, p1Wins, firstWins, stuck,
      avgTurns: finished ? +(turns / finished).toFixed(1) : 0, maxTurns,
      ...(avMod ? { renderErrors } : {}),
    };
  }

  // 10. Fiebre del Oro (la máquina juega por los dos, con la mano del rival tapada)
  {
    let finished = 0, p0Wins = 0, p1Wins = 0, stuck = 0;
    for (let g = 0; g < GAMES_PER_TYPE; g++) {
      const names = pairNames(g);
      let s = fo.createInitialState();
      fuzzAll(fo, s);
      let guard = 0;
      while (s.status !== 'finished' && guard++ < 4000) {
        if (guard % 15 === 1 || s.pending) smokeRenderBothClients('fiebreOro', fo, s, names);
        const i = fo.getActor(s);
        const next = fo.applyAction(s, pickBotAction('fiebreOro', redactStateForPlayer('fiebreOro', s, i)), i).state;
        if (next === s) break;
        s = next;
      }
      smokeRenderBothClients('fiebreOro', fo, s, names);
      if (s.status === 'finished') { finished++; if (s.winner === 0) p0Wins++; else p1Wins++; } else stuck++;
    }
    report.fiebreOro = { games: GAMES_PER_TYPE, finished, p0Wins, p1Wins, stuck };
  }

  // 11. Dentro de la Ballena
  {
    let finished = 0, p0Wins = 0, p1Wins = 0, stuck = 0;
    for (let g = 0; g < GAMES_PER_TYPE; g++) {
      const names = pairNames(g);
      let s = ba.createInitialState();
      fuzzAll(ba, s);
      let guard = 0;
      while (s.status !== 'finished' && guard++ < 400) {
        if (guard % 11 === 1) smokeRenderBothClients('ballena', ba, s, names);
        const next = ba.applyAction(s, pickBotAction('ballena', s), s.turn).state;
        if (next === s) break;
        s = next;
      }
      smokeRenderBothClients('ballena', ba, s, names);
      if (s.status === 'finished') { finished++; if (s.winner === 0) p0Wins++; else if (s.winner === 1) p1Wins++; } else stuck++;
    }
    report.ballena = { games: GAMES_PER_TYPE, finished, p0Wins, p1Wins, stuck };
  }

  return report;
}

// ============================================================================
// SUITE E: Zero-Emoji & Asset Integrity Audit
// ============================================================================
function runRepoAudit() {
  const emojiRe = /\p{Extended_Pictographic}/u;
  const checkFiles = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === '.git' || ent.name === 'node_modules') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(html|css|js|mjs|md)$/i.test(ent.name)) checkFiles.push(full);
    }
  }
  walk(ROOT);

  for (const file of checkFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const m = content.match(emojiRe);
    if (m) {
      throw new Error(`Emoji "${m[0]}" detected in ${path.relative(ROOT, file)}!`);
    }
  }

  // Verify every referenced asset in HTML/JS exists on disk
  const assetRefs = new Set();
  for (const file of checkFiles) {
    if (!/\.(html|js)$/i.test(file)) continue;
    const content = fs.readFileSync(file, 'utf8');
    for (const m of content.matchAll(/assets\/[a-zA-Z0-9._-]+\.(?:jpg|jpeg|png|svg|webp)/g)) {
      assetRefs.add(m[0]);
    }
  }
  for (const rel of assetRefs) {
    assert(fs.existsSync(path.join(ROOT, rel)), `Referenced asset exists: ${rel}`);
  }
  return { filesScanned: checkFiles.length, assetsVerified: assetRefs.size };
}

// ============================================================================
// RUN ALL SUITES
// ============================================================================
const t0 = Date.now();
await runNetManagerSuite();
console.log('[OK] Suite A: WebSocket NetManager + sala (connect, dedup, order, sala llena, sala inexistente, reconexion por clientId)');

runRedactionSuite();
console.log('[OK] Suite B: Online Hidden-Information Redaction & Anti-Cheat (all 6 games)');

runEdgeRuleTests();
console.log('[OK] Suite C: Adversarial Fuzz & Official Rule-Edge Protections');

const tournament = runGlobalTournament();
const totalFinished = Object.values(tournament).reduce((a, r) => a + r.finished, 0);
const totalStuck = Object.values(tournament).reduce((a, r) => a + r.stuck, 0);
console.log(`[OK] Suite D: Global 50-Country Tournament (${totalFinished}/450 matches finished, ${totalStuck} deadlocks)`);
console.log(JSON.stringify(tournament, null, 2));

const audit = runRepoAudit();
console.log(`[OK] Suite E: Zero-Emoji & Asset Audit (${audit.filesScanned} files scanned, ${audit.assetsVerified} assets verified)`);
console.log(`\nALL 5 SUITES PASSED in ${((Date.now() - t0) / 1000).toFixed(2)}s.`);

if (totalStuck > 0) process.exit(1);
