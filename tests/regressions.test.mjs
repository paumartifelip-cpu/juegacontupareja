// Pruebas de los fallos corregidos. Ejecutar: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { NetManager } from '../js/net.js';
import { redactStateForPlayer, sanitizeRemoteState } from '../js/utils.js';
import { pickBotAction } from '../js/bot.js';
import * as cita from '../js/games/citaSorpresa.js';
import * as ito from '../js/games/ito.js';
import * as piso from '../js/games/nuestroPiso.js';
import * as manta from '../js/games/ladronesManta.js';
import * as pulpos from '../js/games/pulpos.js';
import * as rebajas from '../js/games/guerraRebajas.js';
import * as oro from '../js/games/oroAndes.js';
import * as fuga from '../js/games/fugaCarcel.js';

test('Pulpos: las piezas se tapan al empezar y al cambiar de turno', () => {
  let s = pulpos.applyAction(pulpos.createInitialState(), { type: 'startBattle' }, 0).state;
  assert.deepEqual(s.localReveal, [false, false]);
  s.localReveal = [true, true];
  const m = pulpos.getLegalMoves(s.board, 0).find((x) => !s.board[x.ty][x.tx]);
  s = pulpos.applyAction(s, { type: 'move', ...m }, 0).state;
  assert.equal(s.turn, 1);
  assert.deepEqual(s.localReveal, [false, false]);
});

test('Pulpos: no se cambian piezas después de confirmar', () => {
  const s = pulpos.applyAction(pulpos.createInitialState(), { type: 'startBattle', onlineReady: true }, 0).state;
  const mine = [];
  s.board.forEach((row, y) => row.forEach((p, x) => { if (p?.owner === 0) mine.push({ x, y, id: p.id }); }));
  const [a, b] = mine;
  const after = pulpos.applyAction(s, { type: 'swap', ax: a.x, ay: a.y, bx: b.x, by: b.y }, 0).state;
  assert.equal(after.board[a.y][a.x].id, a.id);
});

test('Cita: los dados se tapan al colocar y hace falta un dado válido', () => {
  let s = cita.applyAction(cita.createInitialState(), { type: 'rollDice' }, 0).state;
  s.localReveal = [true, true];
  const bad = cita.applyAction(s, { type: 'place', slot: 'axis' }, s.turn).state;
  assert.equal(bad.slots.axisP0, null);
  s = cita.applyAction(s, { type: 'place', dieIndex: 0, slot: 'axis' }, s.turn).state;
  assert.deepEqual(s.localReveal, [false, false]);
});

test('Ito: un movimiento inválido no rompe la línea', () => {
  const s = ito.createInitialState();
  s.phase = 'order';
  s.timeline = [...s.hands[0], ...s.hands[1]];
  const after = ito.applyAction(s, { type: 'moveCard', index: 0, dir: 0.5 }, 0).state;
  assert.deepEqual(after.timeline, s.timeline);
});

test('Manta: no se aceptan niveles de carta inventados', () => {
  const s = manta.createInitialState();
  s.turn = 0;
  for (const type of ['buyCard', 'reserveCard']) {
    assert.doesNotThrow(() => manta.applyAction(s, { type, tier: 'constructor', index: 0, x: 0, y: 0 }, 0));
  }
});

test('Rebajas: la partida acaba si tras robar el rival no puede jugar', () => {
  const s = rebajas.createInitialState();
  s.hands = [[1], []];
  s.decks = [[1, 1], []];
  const after = rebajas.applyAction(s, { type: 'draw' }, 0).state;
  assert.equal(after.status, 'finished');
});

test('Piso: en empate de casilla repite quien llegó el último', () => {
  const s = piso.createInitialState();
  assert.equal(piso.getActor({ ...s, pos: [8, 8], lastMover: 1 }), 1);
  assert.equal(piso.getActor({ ...s, pos: [8, 8], lastMover: 0 }), 0);
});

test('Piso: los muebles saltados pasan al final de la tienda', () => {
  const s = piso.createInitialState();
  s.money = [99, 99];
  const [a, b, c, d] = s.shop.map((x) => x.id);
  const after = piso.applyAction(s, { type: 'buy', marketIndex: 2, cells: s.shop[2].cells, gx: 0, gy: 0 }, 0).state;
  assert.equal(after.shop[0].id, d);
  assert.deepEqual(after.shop.slice(-2).map((x) => x.id), [a, b]);
  assert.ok(!after.shop.some((x) => x.id === c));
});

test('Piso: el cojín gratis se elige, retiene el turno y puede dar el bonus 7x7', () => {
  let s = piso.createInitialState();
  s.pos = [19, 25];
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (x + y) s.boards[0][y][x] = '#000';
  s = piso.applyAction(s, { type: 'pass' }, 0).state;
  assert.equal(s.pendingPatches[0], 2); // marcas 20 y 26
  assert.equal(piso.getActor(s), 0);
  s = piso.applyAction(s, { type: 'placePatch', gx: 0, gy: 0 }, 0).state;
  assert.equal(s.bonus7x7Owner, 0);
});

test('Oro: los índices de mercado deben ser enteros', () => {
  const s = oro.createInitialState();
  s.market = ['cafe', 'oro', 'llama', 'cacao', 'plata'];
  assert.equal(oro.canTakeGood(s, 0, 'length'), false);
  assert.equal(oro.canTakeGood(s, 0, '1'), false);
  assert.equal(oro.isValidExchange({ ...s, llamas: [2, 0] }, 0, [0, '0'], {}, 2), false);
});

test('Oro: el rival no ve los puntos de combo hasta acabar la ronda', () => {
  const s = oro.createInitialState();
  s.roundStats[0] = { ...s.roundStats[0], score: 20, bonusPoints: 8 };
  assert.equal(redactStateForPlayer('oroAndes', s, 1).roundStats[0].score, 12);
  assert.equal(redactStateForPlayer('oroAndes', s, 0).roundStats[0].score, 20);
});

test('Fuga: la máquina pone barrotes cuando va perdiendo', () => {
  const at = (p0, p1) => ({ ...fuga.createInitialState(), turn: 1, pawns: [p0, p1] });
  assert.equal(pickBotAction('fugaCarcel', at({ x: 7, y: 3 }, { x: 0, y: 0 })).type, 'placeWall');
  assert.equal(pickBotAction('fugaCarcel', at({ x: 4, y: 1 }, { x: 4, y: 3 })).type, 'placeWall');
});

test('El estado recibido por la red no puede meter HTML', () => {
  const out = JSON.stringify(sanitizeRemoteState({ walls: ['<img src=x onerror=1>'], n: 3, ok: true, z: null }));
  assert.ok(!/[<>]/.test(out));
  assert.deepEqual(JSON.parse(out).n, 3);
});

test('Red: un intento de reconexión fallido no tumba la conexión buena posterior', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const peers = [];
  class Emitter {
    constructor() { this.h = {}; }
    on(e, f) { (this.h[e] ||= []).push(f); }
    emit(e, a) { (this.h[e] || []).forEach((f) => f(a)); }
  }
  globalThis.window = {
    addEventListener() {},
    Peer: class extends Emitter {
      constructor() { super(); this.destroyed = false; peers.push(this); }
      connect() { this.c = Object.assign(new Emitter(), { open: false, send() {}, close() { this.open = false; this.emit('close'); } }); return this.c; }
      destroy() { this.destroyed = true; if (this.c?.open) this.c.close(); }
      reconnect() {}
    },
  };
  const net = new NetManager();
  net.joinRoom('ABCDE', 'Ana');
  const open = (p) => { p.emit('open'); p.c.open = true; p.c.emit('open'); };
  open(peers[0]);
  assert.equal(net.connected, true);
  peers[0].c.close(); // se corta
  t.mock.timers.tick(1300);
  peers[1].emit('error', {}); // primer reintento falla
  t.mock.timers.tick(2500);
  open(peers[2]); // el segundo funciona
  assert.equal(net.connected, true);
  t.mock.timers.tick(15500); // aquí saltaba el temporizador viejo
  assert.equal(peers[2].destroyed, false);
  assert.equal(peers.length, 3);
  net.destroy();
  delete globalThis.window;
});
