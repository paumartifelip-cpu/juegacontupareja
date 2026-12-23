// Dentro de la Ballena — lo que hay debajo de todo: 8 cosas enormes, dibujadas planas en un lienzo de 350x420.
const K = '#22304f', C = '#e8503f', M = '#f0ab2e', T = '#2b8c8c', W = '#fffdf8', R = '#f5b5a3', A = '#8fd0cf';
const f = (c, d) => `<path fill="${c}" fill-rule="evenodd" d="${d}"/>`;
const l = (c, w, d) => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" d="${d}"/>`;
const o = (c, x, y, r) => `<circle fill="${c}" cx="${x}" cy="${y}" r="${r}"/>`;
const r = (c, x, y, w, h, rx = 0) => `<rect fill="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;
const cabina = (i) => { const a = (i * Math.PI) / 4, x = 175 + 118 * Math.cos(a), y = 175 + 118 * Math.sin(a); return l(W, 5, `M175 175L${x.toFixed(1)} ${y.toFixed(1)}`) + r([C, M, A, R][i % 4], x - 19, y - 8, 38, 34, 9); };

export const SECRETOS = [
  { id: 'submarino', nombre: 'un submarino', d: r(M, 145, 95, 74, 80, 12) + l(M, 14, 'M182 100V52h42') + r(M, 30, 160, 270, 160, 80) + f(C, 'M296 240l40-52v104z') + o(K, 100, 240, 32) + o(A, 100, 240, 21) + o(K, 180, 240, 32) + o(A, 180, 240, 21) + r(C, 60, 318, 200, 16, 8) + o(A, 50, 120, 12) + o(A, 78, 82, 8) },
  { id: 'casa', nombre: 'una casa con la luz encendida', d: r(C, 236, 76, 36, 80) + f(C, 'M175 60L330 196H20z') + r(W, 52, 192, 246, 178) + r(M, 82, 226, 70, 66, 4) + l(K, 6, 'M117 226v66M82 259h70') + r(T, 196, 246, 66, 124, 4) + o(M, 248, 312, 6) + r(T, 14, 370, 322, 20, 10) + o(R, 254, 46, 14) + o(R, 280, 22, 9) },
  { id: 'barco', nombre: 'un barco de vela', d: r(M, 168, 34, 12, 250) + f(W, 'M186 62c80 18 98 86 82 158h-82z') + f(R, 'M160 84C90 104 72 160 84 220h76z') + f(C, 'M180 20h72l-18 18 18 18h-72z') + f(M, 'M16 268h318c-14 62-44 98-86 98H102c-42 0-72-36-86-98z') + r(C, 16, 256, 318, 20, 6) + o(K, 110, 316, 13) + o(K, 175, 316, 13) + o(K, 240, 316, 13) + l(A, 9, 'M20 392q26-18 52 0t52 0 52 0 52 0 52 0 52 0') },
  { id: 'castillo', nombre: 'un castillo entero', d: f(W, 'M34 160h26v22h22v-22h26v22h22v-22h22v220H34z') + f(W, 'M198 160h22v22h22v-22h26v22h22v-22h26v220H198z') + r(R, 126, 210, 98, 170) + f(C, 'M34 160l56-84 60 84z') + f(C, 'M200 160l58-84 58 84z') + l(M, 6, 'M91 78V38M258 78V38') + f(M, 'M94 38h42l-14 14 14 14H94z') + f(M, 'M261 38h42l-14 14 14 14h-42z') + f(K, 'M146 380v-58a29 29 0 0 1 58 0v58z') + r(K, 82, 226, 18, 38, 9) + r(K, 250, 226, 18, 38, 9) + r(T, 14, 378, 322, 18, 9) },
  { id: 'cohete', nombre: 'un cohete espacial', d: f(C, 'M112 230l-62 72v44l66-32zM238 230l62 72v44l-66-32z') + f(W, 'M175 24c58 48 72 116 66 190l-14 112H123l-14-112c-6-74 8-142 66-190z') + f(C, 'M175 24c28 23 46 51 56 82H119c10-31 28-59 56-82z') + o(K, 175, 172, 35) + o(A, 175, 172, 24) + r(M, 132, 326, 86, 18, 5) + f(M, 'M140 350h70c0 26-16 42-35 62-19-20-35-36-35-62z') + o(R, 48, 90, 7) + o(R, 300, 130, 9) + o(R, 74, 196, 5) + o(R, 292, 46, 5) },
  { id: 'isla', nombre: 'una isla con su palmera', d: o(M, 270, 84, 40) + l(C, 17, 'M186 326c10-70 2-130-26-186') + f(T, 'M160 142C124 92 66 92 34 134c44-12 84-8 126 8zM160 142c-8-62 32-100 84-98-34 26-56 58-84 98zM160 142c56-28 110-8 128 42-42-26-82-40-128-42zM160 142c-54 6-88 44-84 94 26-40 50-68 84-94z') + o(K, 154, 152, 11) + o(K, 174, 156, 11) + f(M, 'M42 344c44-52 222-52 266 0z') + l(A, 9, 'M20 362q26-18 52 0t52 0 52 0 52 0 52 0 52 0M46 392q22-16 44 0t44 0 44 0 44 0 44 0') },
  { id: 'noria', nombre: 'una noria de feria', d: l(C, 15, 'M175 175L96 384M175 175l79 209') + `<circle cx="175" cy="175" r="118" fill="none" stroke="${W}" stroke-width="9"/>` + Array.from({ length: 8 }, (_, i) => cabina(i)).join('') + o(M, 175, 175, 20) + r(T, 40, 380, 270, 18, 9) },
  { id: 'ballena', nombre: 'otra ballena más pequeña', d: '<g transform="translate(8 24) scale(.9)">' + f(A, 'M24 262c0-74 58-118 124-118 74 0 96 62 142 62 20 0 26-18 26-38-28 0-44-18-46-46 24-2 44 6 56 22 12-16 24-24 24-24s8 46-14 68c-8 100-70 156-172 156-86 0-140-26-140-82z') + f(W, 'M34 290c50 28 128 28 190 6-26 34-60 48-96 48-52 0-88-20-94-54z') + l(W, 11, 'M130 122V84c0-22-30-24-34-4M130 84c0-22 30-24 34-4') + o(R, 56, 372, 7) + o(R, 82, 392, 5) + '</g>' },
];
export const dibujoSecreto = (i, cls = '') => `<svg class="${cls}" viewBox="0 0 350 420" aria-hidden="true" focusable="false">${SECRETOS[i]?.d || ''}</svg>`;

// ---- Colección (se guarda en este móvil) ----
const CLAVE = 'jctp-ballena-secretos';
export function descubiertos() {
  if (typeof document === 'undefined') return [];
  try { const v = JSON.parse(localStorage.getItem(CLAVE) || '[]'); return Array.isArray(v) ? v.filter(x => SECRETOS.some(q => q.id === x)) : []; } catch { return []; }
}
export function guardarSecreto(i) {
  const id = SECRETOS[i]?.id, ya = descubiertos();
  if (!id || ya.includes(id) || typeof document === 'undefined') return;
  try { localStorage.setItem(CLAVE, JSON.stringify([...ya, id])); } catch { /* sin memoria: no pasa nada */ }
}
// Primero salen los que aún no se han descubierto
export function elegirSecreto() {
  const ya = descubiertos();
  let quedan = SECRETOS.map((_, i) => i).filter(i => !ya.includes(SECRETOS[i].id));
  if (!quedan.length) quedan = SECRETOS.map((_, i) => i);
  return quedan[Math.floor(Math.random() * quedan.length)];
}
