// Pruebas de los fallos corregidos. Ejecutar: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { NetManager } from '../js/net.js';
import { installFakeCloud } from './fake-cloud.mjs';
import { SalaLogic, LIMITS, isAllowedOrigin, parseConnect } from '../worker/sala.js';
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
import * as mentesGrupo from '../js/games/mentesGrupo.js';
import * as impostor from '../js/games/impostor.js';
import * as aldea from '../js/games/aldeaVikinga/reglas.js';
import * as fiebre from '../js/games/fiebreOro/reglas.js';
import * as ballena from '../js/games/ballena/reglas.js';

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

// Helpers para colocar la cama a mano
const mantaBoard = (fill = null) => Array.from({ length: 5 }, () => Array(5).fill(fill));

test('Manta: preparación oficial (25 fichas, pirámide 5/4/3, Ventaja para quien va segundo)', () => {
  const s = manta.createInitialState();
  assert.equal(s.board.flat().filter(Boolean).length, 25);
  assert.equal(s.bag.length, 0);
  assert.deepEqual([1, 2, 3].map(t => s.market[t].length), [5, 4, 3]);
  assert.deepEqual([1, 2, 3].map(t => s.market[t].length + s.decks[t].length), [30, 24, 13]);
  assert.equal(s.players[1 - s.turn].scrolls, 1);
  assert.equal(s.players[s.turn].scrolls, 0);
  assert.equal(s.scrollPool, 2);
  assert.equal(s.royals.length, 4);
});

test('Manta: rellenar da Ventaja al rival y después ya no se usan Ventajas', () => {
  let s = manta.createInitialState();
  s.turn = 0;
  s.players[0].scrolls = 1; s.players[1].scrolls = 0; s.scrollPool = 2;
  s.bag.push(s.board[0][0]); s.board[0][0] = null;
  s = manta.applyAction(s, { type: 'refill' }, 0).state;
  assert.equal(s.players[1].scrolls, 1);
  assert.equal(s.turn, 0, 'rellenar no gasta el turno');
  const before = s.players[0].gems.red;
  s.board[1][1] = 'red';
  s = manta.applyAction(s, { type: 'useScroll', x: 1, y: 1 }, 0).state;
  assert.equal(s.players[0].gems.red, before, 'Ventajas solo antes de rellenar');
});

test('Manta: 3 fichas iguales dan Ventaja al rival, quitándosela a quien las coge si no quedan libres', () => {
  let s = manta.createInitialState();
  s.turn = 0;
  s.board = mantaBoard('white');
  s.board[0] = ['red', 'red', 'red', 'blue', 'green'];
  s.scrollPool = 0; s.players[0].scrolls = 3; s.players[1].scrolls = 0;
  s = manta.applyAction(s, { type: 'takeGems', coords: [[0, 0], [1, 0], [2, 0]] }, 0).state;
  assert.equal(s.players[0].gems.red, 3);
  assert.equal(s.players[1].scrolls, 1);
  assert.equal(s.players[0].scrolls, 2);
  assert.equal(s.turn, 1);
});

test('Manta: no se cogen fichas con un hueco o un Edredón en medio', () => {
  const s = manta.createInitialState();
  s.turn = 0;
  s.board = mantaBoard('white');
  s.board[0] = ['red', null, 'red', 'edredon', 'red'];
  for (const coords of [[[0, 0], [1, 0], [2, 0]], [[2, 0], [3, 0], [4, 0]], [[0, 0], [2, 0]]]) {
    const after = manta.applyAction(s, { type: 'takeGems', coords }, 0).state;
    assert.equal(after.turn, 0);
    assert.equal(after.players[0].gems.red, 0);
  }
});

test('Manta: con más de 10 fichas hay que devolver antes de pasar el turno', () => {
  let s = manta.createInitialState();
  s.turn = 0;
  s.board = mantaBoard('white');
  s.players[0].gems = { red: 3, blue: 3, green: 3, white: 0, black: 0, calor: 0, edredon: 0 };
  s = manta.applyAction(s, { type: 'takeGems', coords: [[0, 0], [1, 0]] }, 0).state;
  assert.equal(s.turn, 0);
  assert.equal(s.queue[0].kind, 'discard');
  s = manta.applyAction(s, { type: 'discard', token: 'red' }, 0).state;
  assert.equal(manta.totalTokens(s.players[0]), 10);
  assert.equal(s.turn, 1);
});

test('Manta: con 3 coronas se elige una Carta Real y se aplica su efecto', () => {
  let s = manta.createInitialState();
  s.turn = 0;
  s.players[0].crowns = 2;
  s.players[0].gems = { red: 5, blue: 5, green: 5, white: 5, black: 5, calor: 0, edredon: 0 };
  s.market[1][0] = { id: 999, tier: 1, color: 'red', bonusN: 1, name: 'Pie fuera', pts: 0, crowns: 1, ability: null, cost: { blue: 1 } };
  s = manta.applyAction(s, { type: 'buyCard', tier: 1, index: 0 }, 0).state;
  assert.equal(s.queue[0].kind, 'royal');
  assert.equal(s.turn, 0);
  s = manta.applyAction(s, { type: 'pickRoyal', id: 'n3' }, 0).state; // 2 puntos + turno extra
  assert.equal(s.players[0].pts, 2);
  assert.equal(s.turn, 0, 'turno extra');
  assert.equal(s.royals.length, 3);
});

test('Manta: la carta comodín necesita otra carta de color y copia el color elegido', () => {
  let s = manta.createInitialState();
  s.turn = 0;
  s.players[0].gems = { red: 2, blue: 0, green: 0, white: 0, black: 0, calor: 0, edredon: 0 };
  s.market[1][0] = { id: 998, tier: 1, color: 'joker', bonusN: 1, name: 'Pie fuera', pts: 1, crowns: 0, ability: null, cost: { red: 1 } };
  assert.equal(manta.canBuy(s.players[0], s.market[1][0]), false);
  s.players[0].bonus.blue = 1; s.players[0].bonus.green = 1;
  s = manta.applyAction(s, { type: 'buyCard', tier: 1, index: 0 }, 0).state;
  assert.equal(s.queue[0].kind, 'joker');
  s = manta.applyAction(s, { type: 'pickColor', color: 'green' }, 0).state;
  assert.equal(s.players[0].bonus.green, 2);
  assert.equal(s.players[0].colorPts.green, 1);
  assert.equal(s.turn, 1);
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

// Deja correr las promesas pendientes (con los relojes simulados no se puede usar setTimeout).
async function drain(n = 30) { for (let i = 0; i < n; i++) await Promise.resolve(); }

function fakeSessionStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

test('Red: un intento de reconexión fallido no tumba la conexión buena posterior', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const cloud = installFakeCloud();
  const host = new NetManager();
  const code = await host.createRoom('Pau');
  const net = new NetManager();
  await net.joinRoom(code, 'Ana');
  await drain();
  assert.equal(net.connected, true);
  cloud.FakeWebSocket.offline = true;
  net.ws.drop(); // se corta
  await drain();
  t.mock.timers.tick(600); // primer reintento: falla (sin red)
  await drain();
  cloud.FakeWebSocket.offline = false;
  t.mock.timers.tick(1100); // el segundo funciona
  await drain();
  assert.equal(net.connected, true);
  const ws = net.ws;
  t.mock.timers.tick(15500); // aquí saltaba el temporizador viejo
  await drain();
  assert.equal(net.ws, ws);
  assert.equal(net.connected, true);
  host.destroy();
  net.destroy();
  cloud.uninstall();
});

test('Red: si el código ya está en uso al crear la sala, se genera otro', async () => {
  const cloud = installFakeCloud();
  const a = new NetManager();
  const codeA = await a.createRoom('A');
  const realRandom = Math.random;
  // Fuerza que el primer código generado coincida con el de la sala A
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const forced = [...codeA].map((c) => (chars.indexOf(c) + 0.5) / chars.length);
  let i = 0;
  Math.random = () => (i < forced.length ? forced[i++] : realRandom());
  const b = new NetManager();
  let codeB;
  try { codeB = await b.createRoom('B'); } finally { Math.random = realRandom; }
  assert.notEqual(codeB, codeA);
  assert.equal(b.mode, 'host');
  a.destroy(); b.destroy(); cloud.uninstall();
});

test('Red: el invitado que recarga recupera su sitio y el anfitrión no pierde la partida', async () => {
  const cloud = installFakeCloud();
  const store = fakeSessionStorage();
  globalThis.sessionStorage = store;
  const hostMsgs = [];
  let hostLeaves = 0;
  const host = new NetManager({ onMessage: (m) => hostMsgs.push(m), onPeerLeave: () => hostLeaves++ });
  host.clientId = 'host-cid-1';
  const code = await host.createRoom('Pau');
  globalThis.sessionStorage = fakeSessionStorage(); // la pestaña del invitado
  const guestStore = globalThis.sessionStorage;
  const guest = new NetManager();
  await guest.joinRoom(code, 'Ana');
  await drain();
  assert.ok(host.isOnline());
  // Recarga: se cierra la página y se abre otra con la misma sessionStorage
  guest._suspend();
  await drain();
  assert.equal(host.isOnline(), false);
  globalThis.sessionStorage = guestStore;
  const guest2 = new NetManager();
  assert.equal(guest2.clientId, guest.clientId);
  assert.equal(guest2.savedRoom().code, code);
  await guest2.resume('Ana');
  await drain();
  assert.ok(host.isOnline() && guest2.isOnline());
  assert.equal(host.mode, 'host'); // la sala del anfitrión sigue igual
  assert.ok(hostMsgs.filter((m) => m.type === 'hello').length >= 2);
  host.destroy(); guest2.destroy(); cloud.uninstall();
  delete globalThis.sessionStorage;
});

test('Red: el anfitrión que recarga recupera la misma sala (la partida en curso se pierde)', async () => {
  const cloud = installFakeCloud();
  globalThis.sessionStorage = fakeSessionStorage();
  const hostStore = globalThis.sessionStorage;
  const host = new NetManager();
  const code = await host.createRoom('Pau');
  globalThis.sessionStorage = fakeSessionStorage();
  let guestLeft = 0, guestJoined = 0;
  const guest = new NetManager({ onPeerLeave: () => guestLeft++, onPeerJoin: () => guestJoined++ });
  await guest.joinRoom(code, 'Ana');
  await drain();
  host._suspend();
  await drain();
  assert.equal(guestLeft, 1);
  assert.equal(guest.mode, 'guest'); // el invitado sigue esperando en la sala
  globalThis.sessionStorage = hostStore;
  const host2 = new NetManager();
  await host2.resume('Pau');
  await drain();
  assert.equal(host2.roomCode, code);
  assert.ok(host2.isOnline() && guest.isOnline());
  assert.equal(guestJoined, 2);
  host2.destroy(); guest.destroy(); cloud.uninstall();
  delete globalThis.sessionStorage;
});

test('Red: otra persona no puede hacerse pasar por el anfitrión', async () => {
  const cloud = installFakeCloud();
  const host = new NetManager();
  host.clientId = 'host-real';
  const code = await host.createRoom('Pau');
  const fake = new NetManager();
  fake.clientId = 'impostor';
  fake.mode = 'host'; fake.roomCode = code; fake._resetSession(); fake._manualClose = false;
  await assert.rejects(() => fake._connect(false), /pertenece a otra persona/);
  assert.ok(host.mode === 'host');
  host.destroy(); fake.destroy(); cloud.uninstall();
});

// --- Servidor (Durable Object) ---

function fakeCtx() {
  const sockets = new Set();
  const data = new Map();
  const ctx = {
    alarmAt: null,
    acceptWebSocket(ws, tags) { ws.tags = tags; sockets.add(ws); },
    getWebSockets(tag) { return [...sockets].filter((w) => !tag || w.tags.includes(tag)); },
    storage: {
      async get(k) { return data.get(k); },
      async put(k, v) { data.set(k, v); },
      async deleteAll() { data.clear(); },
      async setAlarm(t) { ctx.alarmAt = t; },
      async deleteAlarm() { ctx.alarmAt = null; },
    },
    data,
  };
  return ctx;
}
function srvSocket() {
  return {
    readyState: 1, out: [], closedWith: null, tags: [], _a: null,
    send(s) { this.out.push(JSON.parse(s)); },
    close(code) { this.readyState = 3; this.closedWith = code; },
    serializeAttachment(a) { this._a = a; },
    deserializeAttachment() { return this._a; },
  };
}
const conn = (code, role, cid, extra = '') => parseConnect(`https://x.test/ws?sala=${code}&rol=${role}&cid=${cid}&sid=s-${cid}${extra}`);

test('Sala: valida mensajes, limita tamaño y ritmo, y no guarda nada del chat', async () => {
  const ctx = fakeCtx();
  const sala = new SalaLogic(ctx);
  const h = srvSocket(); const g = srvSocket();
  await sala.connect(h, conn('ABCDE', 'host', 'hostid', '&nuevo=1'));
  await sala.connect(g, conn('ABCDE', 'guest', 'guestid'));
  g.out = [];
  await sala.message(h, JSON.stringify({ t: 'm', s: 's-hostid', n: 1, d: { type: 'chat', text: 'hola' } }));
  assert.equal(g.out.at(-1).d.text, 'hola');
  await sala.message(h, '{no es json');
  await sala.message(h, JSON.stringify({ t: 'm', s: 's-hostid', n: 2, d: { type: '<script>' } }));
  await sala.message(h, JSON.stringify({ t: 'm', s: 's-otro', n: 3, d: { type: 'chat' } })); // suplantar
  await sala.message(h, 'x'.repeat(LIMITS.maxBytes + 1));
  assert.equal(g.out.length, 1);
  // Ritmo: tras la ráfaga permitida se descartan
  for (let i = 0; i < LIMITS.burst + 10; i++) {
    await sala.message(h, JSON.stringify({ t: 'm', s: 's-hostid', n: 10 + i, d: { type: 'react', label: 'x' } }));
  }
  assert.ok(g.out.length <= LIMITS.burst + 2);
  assert.ok(h.out.some((m) => m.t === 'warn' && m.code === 'rate'));
  // Lo único guardado es la ficha de la sala
  assert.deepEqual([...ctx.data.keys()], ['meta']);
  assert.ok(!JSON.stringify([...ctx.data.values()]).includes('hola'));
});

test('Sala: nunca dice que está llena si no lo está', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const nueva = async () => {
    const sala = new SalaLogic(fakeCtx());
    const entra = async (role, cid, did, extra = '') => {
      const ws = srvSocket();
      await sala.connect(ws, conn('ABCDE', role, cid, `&did=${did}${extra}`));
      return ws;
    };
    return { sala, entra, host: await entra('host', 'host-1', 'movil-pau', '&nuevo=1') };
  };

  // La pareja abre el enlace dos veces: la segunda pestaña sustituye a la primera
  let r = await nueva();
  const ana1 = await r.entra('guest', 'ana-1', 'movil-ana');
  const ana2 = await r.entra('guest', 'ana-2', 'movil-ana');
  assert.equal(ana2.out[0].t, 'ok');
  assert.equal(ana1.out.at(-1).code, 'replaced');
  // Un tercero de verdad sí se rechaza, salvo que diga que es la misma persona
  assert.equal((await r.entra('guest', 'otro-1', 'movil-otro')).out[0].code, 'full');
  assert.equal((await r.entra('guest', 'ana-3', 'tablet-ana', '&forzar=1')).out[0].t, 'ok');

  // El anfitrión abre su propio enlace: cede el sitio cuando llega la pareja
  r = await nueva();
  const propio = await r.entra('guest', 'host-2', 'movil-pau');
  assert.equal(propio.out[0].own, true);
  const ana = await r.entra('guest', 'ana-1', 'movil-ana');
  assert.equal(ana.out[0].t, 'ok');
  assert.equal(propio.out.at(-1).code, 'ceded');
  assert.equal(r.host.readyState, 1);

  // El anfitrión cerró su pestaña y abre su enlace: vuelve como anfitrión, no como invitado
  r = await nueva();
  r.host.readyState = 3; await r.sala.close(r.host);
  assert.equal((await r.entra('guest', 'host-2', 'movil-pau')).out[0].code, 'self');
  assert.equal((await r.entra('host', 'host-2', 'movil-pau')).out[0].t, 'ok');
  assert.equal((await r.entra('host', 'otro-1', 'movil-otro')).out[0].code, 'forbidden');

  // Conexión muerta (móvil sin red): no ocupa sitio
  r = await nueva();
  await r.entra('guest', 'ana-1', 'movil-ana');
  t.mock.timers.tick(LIMITS.staleMs + 1);
  assert.equal((await r.entra('guest', 'ana-9', 'otro-navegador')).out[0].t, 'ok');
});

test('Sala: tercera persona rechazada, sitio libre al salir y salas abandonadas borradas', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const ctx = fakeCtx();
  const sala = new SalaLogic(ctx);
  const h = srvSocket(); const g = srvSocket(); const x = srvSocket();
  await sala.connect(h, conn('ABCDE', 'host', 'hostid', '&nuevo=1'));
  await sala.connect(g, conn('ABCDE', 'guest', 'guestid'));
  await sala.connect(x, conn('ABCDE', 'guest', 'tercero'));
  assert.equal(x.out[0].code, 'full');
  // El invitado se va: su sitio queda libre al momento, sin decir que hay 2 jugadores
  g.readyState = 3; await sala.close(g);
  const x3 = srvSocket();
  await sala.connect(x3, conn('ABCDE', 'guest', 'tercero'));
  assert.equal(x3.out[0].t, 'ok');
  // Todos se van: la sala se borra pasado el tiempo
  h.readyState = 3; await sala.close(h);
  x3.readyState = 3; await sala.close(x3);
  assert.ok(ctx.alarmAt);
  t.mock.timers.tick(LIMITS.emptyRoomMs + 1);
  await sala.alarm();
  assert.equal(ctx.data.size, 0);
  const late = srvSocket();
  await sala.connect(late, conn('ABCDE', 'guest', 'guestid'));
  assert.equal(late.out[0].code, 'notfound');
});

test('Sala: si el anfitrión no vuelve, se avisa al invitado y se borra la sala', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 5_000_000 });
  const ctx = fakeCtx();
  const sala = new SalaLogic(ctx);
  const h = srvSocket(); const g = srvSocket();
  await sala.connect(h, conn('QWERT', 'host', 'hostid', '&nuevo=1'));
  await sala.connect(g, conn('QWERT', 'guest', 'guestid'));
  h.readyState = 3; await sala.close(h);
  assert.deepEqual(g.out.at(-1), { t: 'peer', on: false });
  t.mock.timers.tick(LIMITS.hostAwayMs + 1);
  await sala.alarm();
  assert.equal(g.out.at(-1).code, 'hostgone');
  assert.equal(ctx.data.size, 0);
});

test('Worker: solo acepta conexiones desde la propia web y parámetros válidos', () => {
  const req = (origin) => ({ url: 'https://juegacontupareja.pau.workers.dev/ws?x', headers: { get: (k) => (k === 'Origin' ? origin : null) } });
  assert.equal(isAllowedOrigin(req('https://juegacontupareja.pau.workers.dev')), true);
  assert.equal(isAllowedOrigin(req('https://otra-web.com')), false);
  assert.equal(isAllowedOrigin(req(null)), false);
  assert.equal(parseConnect('https://a.b/ws?sala=AB<CD&rol=host&cid=abcd&sid=abcd').error, 'invalid');
  assert.equal(parseConnect('https://a.b/ws?sala=ABCDE&rol=admin&cid=abcd&sid=abcd').error, 'invalid');
  assert.equal(parseConnect('https://a.b/ws?sala=abcde&rol=guest&cid=abcd&sid=abcd').code, 'ABCDE');
});

// ─── El Impostor Mexicano (un solo celular que se pasa) ───
function impostorCon(nombres, opciones = {}) {
  let s = impostor.createInitialState();
  s.jugadores = [];
  for (const name of nombres) s = impostor.applyAction(s, { type: 'addPlayer', name }).state;
  for (const [key, value] of Object.entries(opciones)) s = impostor.applyAction(s, { type: 'option', key, value }).state;
  return s;
}
const impostorEmpezar = (s) => impostor.applyAction(s, { type: 'start' }).state;
function impostorRepartir(s) {
  for (let i = 0; i < s.jugadores.length; i++) {
    assert.equal(s.phase, 'reparto');
    assert.equal(s.turnoReparto, i);
    s = impostor.applyAction(s, { type: 'reveal' }).state;
    assert.equal(s.visible, true);
    s = impostor.applyAction(s, { type: 'hide' }).state;
    assert.equal(s.visible, false);
  }
  return s;
}
function impostorVotar(s, indices) {
  s = impostor.applyAction(s, { type: 'vote' }).state;
  assert.equal(s.phase, 'voto');
  for (const index of indices) s = impostor.applyAction(s, { type: 'toggle', index }).state;
  return impostor.applyAction(s, { type: 'confirm' }).state;
}

test('Impostor: hacen falta al menos 3 personas para empezar', () => {
  let s = impostorEmpezar(impostorCon(['Ana', 'Beto']));
  assert.equal(s.phase, 'setup');
  s = impostor.applyAction(s, { type: 'addPlayer', name: 'Caro' }).state;
  s = impostorEmpezar(s);
  assert.equal(s.phase, 'reparto');
  assert.equal(s.impostores.length, 1);
  assert.ok(s.impostores[0] >= 0 && s.impostores[0] < 3);
  assert.deepEqual(s.puntos, [0, 0, 0]);
  assert.equal(s.ronda, 1);
  assert.ok(s.palabra && typeof s.palabra.t === 'string' && s.palabra.t.length > 0);
});

test('Impostor: 2 impostores solo con la opción y al menos 6 personas', () => {
  const cinco = impostorEmpezar(impostorCon(['A', 'B', 'C', 'D', 'E'], { impostores: 2 }));
  assert.equal(cinco.impostores.length, 1);
  const seis = impostorEmpezar(impostorCon(['A', 'B', 'C', 'D', 'E', 'F'], { impostores: 2 }));
  assert.equal(seis.impostores.length, 2);
  assert.notEqual(seis.impostores[0], seis.impostores[1]);
  const seisUno = impostorEmpezar(impostorCon(['A', 'B', 'C', 'D', 'E', 'F']));
  assert.equal(seisUno.impostores.length, 1);
});

test('Impostor: el reparto pasa por todos y luego empieza la ronda', () => {
  let s = impostorEmpezar(impostorCon(['Ana', 'Beto', 'Caro', 'Dani']));
  s = impostorRepartir(s);
  assert.equal(s.phase, 'ronda');
  assert.ok(s.empieza >= 0 && s.empieza < 4);
});

test('Impostor: si votan a otra persona gana el impostor con +3', () => {
  let s = impostorRepartir(impostorEmpezar(impostorCon(['Ana', 'Beto', 'Caro', 'Dani'])));
  const imp = s.impostores[0];
  const inocente = (imp + 1) % 4;
  s = impostorVotar(s, [inocente]);
  assert.equal(s.phase, 'resultado');
  assert.equal(s.gana, 'impostor');
  assert.equal(s.pillado, false);
  s.puntos.forEach((p, i) => assert.equal(p, i === imp ? 3 : 0));
});

test('Impostor: atrapado y no adivina gana el grupo (+1 a cada uno)', () => {
  let s = impostorRepartir(impostorEmpezar(impostorCon(['Ana', 'Beto', 'Caro', 'Dani'])));
  const imp = s.impostores[0];
  s = impostorVotar(s, [imp]);
  assert.equal(s.phase, 'adivina');
  s = impostor.applyAction(s, { type: 'guess', ok: false }).state;
  assert.equal(s.phase, 'resultado');
  assert.equal(s.gana, 'grupo');
  s.puntos.forEach((p, i) => assert.equal(p, i === imp ? 0 : 1));
});

test('Impostor: atrapado pero adivina la palabra gana el impostor con +2', () => {
  let s = impostorRepartir(impostorEmpezar(impostorCon(['Ana', 'Beto', 'Caro', 'Dani'])));
  const imp = s.impostores[0];
  s = impostorVotar(s, [imp]);
  s = impostor.applyAction(s, { type: 'guess', ok: true }).state;
  assert.equal(s.gana, 'impostor');
  s.puntos.forEach((p, i) => assert.equal(p, i === imp ? 2 : 0));
});

test('Impostor: la siguiente ronda trae otra palabra', () => {
  let s = impostorRepartir(impostorEmpezar(impostorCon(['Ana', 'Beto', 'Caro'])));
  const primeraId = s.usadas.at(-1);
  const primera = s.palabra.t;
  s = impostorVotar(s, [(s.impostores[0] + 1) % 3]);
  s = impostor.applyAction(s, { type: 'next' }).state;
  assert.equal(s.phase, 'reparto');
  assert.equal(s.ronda, 2);
  assert.equal(s.turnoReparto, 0);
  assert.equal(s.gana, null);
  assert.notEqual(s.usadas.at(-1), primeraId);
  assert.notEqual(s.palabra.t, primera);
  assert.equal(s.impostores.length, 1);
});

// ---- Aldea Vikinga ----
// Dados fijos: devuelve el valor de azar que da cada cara pedida.
function aldeaDados(...caras) {
  const cola = caras.map(c => (c - 1) / 6 + 0.01);
  aldea._fijarAzar(() => (cola.length ? cola.shift() : 0.5));
}
function aldeaBase(turn = 0) {
  aldea._fijarAzar(() => (turn === 0 ? 0.1 : 0.9));
  const s = aldea.createInitialState();
  aldea._fijarAzar();
  return s;
}

test('Aldea: las naranjas cobran antes que azules y amarillas (quien tira con 0 no paga)', () => {
  const s = aldeaBase(0);
  s.coins = [0, 0];
  s.cities[1] = { cebada: 1, horno: 1, taberna: 1 };
  aldeaDados(3);
  const r = aldea.applyAction(s, { type: 'roll', count: 1 }, 0).state;
  assert.deepEqual(r.coins, [1, 0]);
  assert.equal(r.events[0].card, 'taberna');
  assert.equal(r.events[0].amount, 0);
  assert.equal(r.events[1].card, 'horno');
  assert.equal(r.phase, 'build');
  aldea._fijarAzar();
});

test('Aldea: las copias multiplican y el pago se corta en lo que se tiene', () => {
  const s = aldeaBase(0);
  s.coins = [3, 0];
  s.cities[1] = { cebada: 1, horno: 1, banquetes: 2 };
  aldeaDados(4, 6);
  s.crew[0].navegante = true;
  const r = aldea.applyAction(s, { type: 'roll', count: 2 }, 0).state;
  assert.equal(r.total, 10);
  assert.deepEqual(r.coins, [0, 3]);
  const t = aldeaBase(0);
  t.cities[0] = { cebada: 3, horno: 1 };
  aldeaDados(1);
  assert.equal(aldea.applyAction(t, { type: 'roll', count: 1 }, 0).state.coins[0], 6);
  aldea._fijarAzar();
});

test('Aldea: el Mercader da +1 por copia solo a hogaza y cuerno', () => {
  const s = aldeaBase(0);
  s.crew[0].mercader = true;
  s.cities[0] = { cebada: 1, horno: 2, redil: 1 };
  aldeaDados(2);
  const r = aldea.applyAction(s, { type: 'roll', count: 1 }, 0).state;
  assert.equal(r.coins[0], 3 + 1 + 4); // redil +1 (sin extra), 2 hornos x (1+1)
  const t = aldeaBase(0);
  t.crew[1].mercader = true;
  t.cities[1] = { cebada: 1, horno: 1, taberna: 2 };
  aldeaDados(3);
  // Debe 2 x (1+1) = 4, solo tiene 3: paga 3 y luego cobra su horno.
  assert.deepEqual(aldea.applyAction(t, { type: 'roll', count: 1 }, 0).state.coins, [1, 6]);
  aldea._fijarAzar();
});

test('Aldea: Telar y Mercado cuentan solo las cartas propias', () => {
  const s = aldeaBase(0);
  s.crew[0].navegante = true;
  s.cities[0] = { cebada: 2, horno: 1, redil: 1, telar: 1, huerto: 1, mercado: 1 };
  s.cities[1] = { cebada: 1, horno: 1, redil: 5 };
  aldeaDados(3, 4);
  assert.equal(aldea.applyAction(s, { type: 'roll', count: 2 }, 0).state.coins[0], 3 + 3);
  aldeaDados(5, 6);
  assert.equal(aldea.applyAction(s, { type: 'roll', count: 2 }, 0).state.coins[0], 3 + 2 * 3);
  aldea._fijarAzar();
});

test('Aldea: hazañas máximo una, el mercado no baja de 0 y sin Navegante no hay 2 dados', () => {
  let s = aldeaBase(0);
  s.coins = [100, 0];
  s.phase = 'build';
  s = aldea.applyAction(s, { type: 'build', card: 'festin' }, 0).state;
  s.turn = 0; s.phase = 'build';
  const r = aldea.applyAction(s, { type: 'build', card: 'festin' }, 0);
  assert.equal(r.state.cities[0].festin, 1);
  assert.equal(r.toast, 'Ya tienes una');
  s.market.cebada = 0;
  assert.equal(aldea.applyAction(s, { type: 'build', card: 'cebada' }, 0).toast, 'No quedan');
  assert.equal(aldea.puedeComprar({ ...s, coins: [1, 0] }, 0, 'mina').motivo, 'Te faltan 5 de plata');
  s.phase = 'roll';
  assert.equal(aldea.applyAction(s, { type: 'roll', count: 2 }, 0).state, s);
  assert.equal(aldea.applyAction(s, { type: 'roll', count: 1 }, 1).state, s);
});

test('Aldea: dobles con Berserker dan otro turno (y sin él no)', () => {
  const s = aldeaBase(0);
  s.crew[0].navegante = true;
  s.crew[0].berserker = true;
  aldeaDados(3, 3);
  let r = aldea.applyAction(s, { type: 'roll', count: 2 }, 0).state;
  assert.equal(r.doubles, true);
  r = aldea.applyAction(r, { type: 'pass' }, 0).state;
  assert.equal(r.turn, 0);
  assert.equal(r.extraTurn, true);
  assert.equal(r.phase, 'roll');
  s.crew[0].berserker = false;
  aldeaDados(3, 3);
  r = aldea.applyAction(aldea.applyAction(s, { type: 'roll', count: 2 }, 0).state, { type: 'pass' }, 0).state;
  assert.equal(r.turn, 1);
  assert.equal(r.extraTurn, false);
  aldea._fijarAzar();
});

test('Aldea: la Vidente repite una sola vez por turno y el cobro espera', () => {
  const s = aldeaBase(0);
  s.crew[0].vidente = true;
  aldeaDados(5, 1);
  let r = aldea.applyAction(s, { type: 'roll', count: 1 }, 0).state;
  assert.equal(r.phase, 'reroll');
  assert.equal(r.coins[0], 3);
  r = aldea.applyAction(r, { type: 'reroll' }, 0).state;
  assert.equal(r.total, 1);
  assert.equal(r.coins[0], 4);
  assert.equal(r.phase, 'build');
  assert.equal(aldea.applyAction(r, { type: 'reroll' }, 0).state, r);
  aldea._fijarAzar();
});

test('Aldea: el Thing no cambia hazañas y cambia una copia de cada', () => {
  const s = aldeaBase(0);
  s.cities[0] = { cebada: 1, horno: 1, thing: 1, festin: 1 };
  s.cities[1] = { cebada: 1, horno: 1, mina: 2, saqueo: 1 };
  s.coins = [3, 10];
  aldeaDados(6);
  let r = aldea.applyAction(s, { type: 'roll', count: 1 }, 0).state;
  assert.equal(r.phase, 'trade');
  assert.deepEqual(r.coins, [5, 8]);
  assert.equal(aldea.applyAction(r, { type: 'trade', give: 'festin', take: 'mina' }, 0).state, r);
  assert.equal(aldea.applyAction(r, { type: 'trade', give: 'horno', take: 'saqueo' }, 0).state, r);
  r = aldea.applyAction(r, { type: 'trade', give: 'horno', take: 'mina' }, 0).state;
  assert.equal(r.phase, 'build');
  assert.equal(r.cities[0].mina, 1);
  assert.equal(r.cities[0].horno, undefined);
  assert.equal(r.cities[1].mina, 1);
  assert.equal(r.cities[1].horno, 2);
  aldea._fijarAzar();
});

test('Aldea: reclutar a los 4 personajes acaba la partida', () => {
  const s = aldeaBase(1);
  s.crew[1] = { navegante: true, mercader: true, berserker: true, vidente: false };
  s.coins[1] = 22;
  s.phase = 'build';
  const r = aldea.applyAction(s, { type: 'recruit', crew: 'vidente' }, 1);
  assert.equal(r.state.phase, 'finished');
  assert.equal(r.state.winner, 1);
  assert.equal(r.sound, 'win');
  assert.equal(r.state.coins[1], 0);
  assert.equal(aldea.puedeReclutar(r.state, 1, 'vidente').motivo, 'Ya la tienes');
});

test('Aldea: la máquina siempre propone una jugada válida', () => {
  for (let g = 0; g < 10; g++) {
    let s = aldea.createInitialState();
    let guard = 0;
    while (s.phase !== 'finished' && guard++ < 2000) {
      const a = pickBotAction('aldeaVikinga', s);
      const next = aldea.applyAction(s, a, s.turn).state;
      assert.notEqual(next, s, `jugada rechazada en fase ${s.phase}: ${JSON.stringify(a)}`);
      assert.ok(next.coins.every(c => c >= 0));
      assert.ok(Object.values(next.market).every(n => n >= 0));
      s = next;
    }
    assert.equal(s.phase, 'finished');
  }
});

test('Fiebre del Oro: la máquina juega partidas enteras sin jugadas rechazadas y sin perder cartas', () => {
  for (let g = 0; g < 20; g++) {
    let s = fiebre.createInitialState();
    let guard = 0;
    while (s.status !== 'finished' && guard++ < 4000) {
      const i = fiebre.getActor(s);
      const a = pickBotAction('fiebreOro', redactStateForPlayer('fiebreOro', s, i));
      const next = fiebre.applyAction(s, a, i).state;
      assert.notEqual(next, s, `jugada rechazada: ${JSON.stringify(a)}`);
      s = next;
      const todas = [...s.deck, ...s.discard, ...s.players.flatMap(p => [...p.hand, ...p.bank, ...Object.values(p.mesa).flat(), ...Object.values(p.mejoras).flatMap(m => Object.values(m))])];
      assert.equal(new Set(todas).size, 106);
    }
    assert.equal(s.status, 'finished');
    assert.ok(fiebre.coleccionesCompletas(s.players[s.winner]).length >= 3);
  }
});

test('Fiebre del Oro: la mano del rival y el mazo no se envían', () => {
  const s = fiebre.createInitialState();
  const v = redactStateForPlayer('fiebreOro', s, 1);
  assert.ok(v.players[0].hand.every(k => k === null));
  assert.ok(v.deck.every(k => k === null));
  assert.deepEqual(v.players[1].hand, s.players[1].hand);
});

test('Fiebre del Oro: ¡Ni hablar! anula y se puede contraatacar', () => {
  const s = fiebre.createInitialState();
  s.turn = 0; s.plays = 0; s.pending = null;
  // Fabrica manos controladas
  const buscar = (acc, skip = []) => {
    for (let i = 0; i < 106; i++) { const k = 'k' + i; if (!skip.includes(k) && fiebre.carta(k).accion === acc) return k; }
  };
  const d = buscar('deuda'); const n1 = buscar('nihablar'); const n2 = buscar('nihablar', [n1]);
  for (const p of s.players) { p.hand = []; p.bank = []; p.mesa = {}; }
  s.deck = s.deck.filter(k => ![d, n1, n2].includes(k));
  s.players[0].hand = [d, n2];
  s.players[1].hand = [n1];
  s.players[1].bank = s.deck.filter(k => fiebre.carta(k).tipo === 'dinero').slice(0, 3);
  s.deck = s.deck.filter(k => !s.players[1].bank.includes(k));
  let r = fiebre.applyAction(s, { type: 'play', k: d }, 0);
  assert.equal(r.state.pending.type, 'respond');
  assert.equal(fiebre.getActor(r.state), 1);
  r = fiebre.applyAction(r.state, { type: 'nohablar' }, 1);
  assert.equal(fiebre.getActor(r.state), 0);
  r = fiebre.applyAction(r.state, { type: 'nohablar' }, 0);
  assert.equal(fiebre.getActor(r.state), 1);
  r = fiebre.applyAction(r.state, { type: 'accept' }, 1);
  assert.equal(r.state.pending.type, 'pay');
  assert.equal(r.state.pending.amount, 5);
});

const manoBallena = (...ks) => ks.map((k, i) => ({ id: 'm' + i + k, k }));

test('Ballena: no se pierden fichas y la partida siempre acaba, también robando todo lo posible', () => {
  for (let g = 0; g < 30; g++) {
    let s = ballena.createInitialState(), n = 0;
    while (s.status === 'playing' && n++ < 300) {
      const l = ballena.libres(s.fichas);
      const a = s.fase === 'tirar' ? { type: 'tirar', id: s.manos[s.turn][n % 8].id } : s.tirada && !s.tirada.fija ? { type: 'robar' } : { type: 'coger', id: l[n % l.length].id };
      const r = ballena.applyAction(s, a, s.turn).state;
      assert.notEqual(r, s);
      s = r;
      const ids = [...s.fichas, ...s.manos.flat()].map(f => f.id);
      assert.equal(new Set(ids).size, ids.length);
      if (s.status === 'playing') assert.deepEqual(s.manos.map(m => m.length), [0, 1].map(j => (s.fase === 'tirar' && s.turn === j ? 8 : 7)));
    }
    assert.equal(s.status, 'finished');
  }
});

test('Ballena: solo valen las jugadas de tu turno y de tu fase', () => {
  const s = ballena.createInitialState();
  const j = s.turn, libre = ballena.libres(s.fichas)[0], tapada = s.fichas.find(f => ballena.situacion(s.fichas, f) !== 'libre');
  const nada = (e, a, quien = j) => assert.equal(ballena.applyAction(e, a, quien).state, e);
  nada(s, { type: 'coger', id: libre.id }, 1 - j);
  nada(s, { type: 'coger', id: tapada.id });
  nada(s, { type: 'robar' });
  nada(s, { type: 'tirar', id: s.manos[j][0].id });
  nada(s, null);
  s.manos[j] = manoBallena('ancla', 'bota', 'silla', 'faro', 'reloj', 'cofre', 'espina');
  const t = ballena.applyAction(s, { type: 'coger', id: libre.id }, j).state;
  nada(t, { type: 'coger', id: ballena.libres(t.fichas)[0].id });
  nada(t, { type: 'tirar', id: t.manos[1 - j][0].id });
});

test('Ballena: completar con una ficha robada puntúa trío y robo, y no se roba dos veces seguidas', () => {
  const s = ballena.createInitialState();
  s.turn = 0; s.puntos = [0, 0];
  s.manos[0] = manoBallena('bota', 'bota', 'bota', 'ancla', 'timon', 'barril', 'piano');
  s.tirada = { id: 'x', k: 'piano', fija: false };
  assert.deepEqual(ballena.analizar(s.manos[0]).sirven, ['piano']);
  const r = ballena.applyAction(s, { type: 'robar' }, 0).state;
  assert.deepEqual(r.puntos, [7, 0]);
  assert.equal(r.manos[0].length, 7);
  assert.equal(r.fichas.length, 43);
  assert.equal(r.turn, 1);
  s.manos[0] = manoBallena('ancla', 'bota', 'silla', 'faro', 'reloj', 'cofre', 'espina');
  let q = ballena.applyAction(s, { type: 'robar' }, 0).state;
  q = ballena.applyAction(q, { type: 'tirar', id: q.manos[0][0].id }, 0).state;
  assert.equal(ballena.applyAction(q, { type: 'robar' }, 1).state, q);
});

test('Ballena: ni la mano del otro ni lo que está boca abajo se envían', () => {
  const s = ballena.createInitialState();
  const v = redactStateForPlayer('ballena', s, 1);
  assert.ok(v.manos[0].every(f => f === null));
  assert.deepEqual(v.manos[1], s.manos[1]);
  s.fichas.forEach((f, i) => assert.equal(v.fichas[i].k, ballena.situacion(s.fichas, f) === 'libre' ? f.k : null));
});

test('Mentes en grupo: con 10 personas, ordenar bien da el 100 % y al revés solo acierta la primera', () => {
  for (const alReves of [false, true]) {
    let s = mentesGrupo.createInitialState();
    const haz = (a) => { s = mentesGrupo.applyAction(s, a).state; };
    s.jugadores = [];
    for (let i = 0; i < 10; i++) haz({ type: 'addPlayer', name: 'J' + i });
    haz({ type: 'option', key: 'rondas', value: 3 });
    haz({ type: 'start' });
    for (let r = 0; r < 3; r++) {
      assert.equal(new Set(s.numeros).size, 10);
      for (let i = 0; i < 10; i++) { haz({ type: 'reveal' }); haz({ type: 'hide' }); }
      const orden = [...Array(10).keys()].sort((a, b) => (s.numeros[a] - s.numeros[b]) * (alReves ? -1 : 1));
      for (const index of orden) haz({ type: 'toggle', index });
      haz({ type: 'confirm' });
      for (let i = 0; i < 10; i++) haz({ type: 'next' });
      haz({ type: 'round' });
    }
    assert.equal(s.phase, 'finished');
    assert.equal(s.total, 30);
    assert.equal(s.aciertos, alReves ? 3 : 30);
  }
});
