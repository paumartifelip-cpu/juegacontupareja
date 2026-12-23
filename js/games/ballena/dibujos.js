// Dentro de la Ballena — los 16 objetos: siluetas planas, pocas formas y cuatro tintas. Lienzo de 64x64.
const K = '#22304f', C = '#e8503f', M = '#f0ab2e', T = '#2b8c8c', W = '#fffdf8';
const f = (c, d) => `<path fill="${c}" fill-rule="evenodd" d="${d}"/>`;
const l = (c, w, d) => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" d="${d}"/>`;
const o = (c, x, y, r) => `<circle fill="${c}" cx="${x}" cy="${y}" r="${r}"/>`;
const r = (c, x, y, w, h, rx = 2) => `<rect fill="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;

const DIBUJOS = {
  bota: f(C, 'M19 8h22v24c0 5 17 5 17 18v2H19z') + r(K, 17, 51, 43, 7, 3),
  paraguas: f(T, 'M4 34a28 28 0 0 1 56 0q-7-6-14 0-7-6-14 0-7-6-14 0-7-6-14 0z') + l(K, 4, 'M32 32v20a6 6 0 0 1-12 0M32 6V3'),
  botella: f(T, 'M26 12h12v10c0 5 8 6 8 14v20a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5V36c0-8 8-9 8-14z') + r(K, 26, 3, 12, 7) + r(W, 24, 38, 16, 12, 1),
  llave: `<g transform="rotate(40 32 32)">${f(M, 'M32 1a14 14 0 1 1 0 28 14 14 0 0 1 0-28zm0 8a6 6 0 1 0 0 12 6 6 0 0 0 0-12z')}${f(M, 'M29 27h6v18h9v6h-9v4h7v6H29z')}</g>`,
  barril: f(M, 'M17 5h30c10 18 10 36 0 54H17C7 41 7 23 17 5z') + r(K, 10, 16, 44, 6, 0) + r(K, 10, 42, 44, 6, 0),
  silla: f(C, 'M18 5h28v27H18z') + l(K, 5, 'M17 5v55M47 5v55') + r(K, 14, 34, 36, 8),
  ancla: l(K, 6, 'M32 20v38M20 27h24M7 40c2 11 12 18 25 18s23-7 25-18') + `<circle cx="32" cy="12" r="7" fill="none" stroke="${K}" stroke-width="5"/>` + f(K, 'M1 45l5-13 11 9zM63 45l-5-13-11 9z'),
  timon: l(K, 5, 'M32 4v56M4 32h56M12 12l40 40M52 12L12 52') + `<circle cx="32" cy="32" r="17" fill="${W}" stroke="${C}" stroke-width="7"/>` + l(K, 4, 'M32 18v28M18 32h28') + o(C, 32, 32, 6),
  reloj: r(K, 27, 2, 10, 9, 3) + o(K, 32, 36, 25) + o(W, 32, 36, 18) + l(C, 4.5, 'M32 25v12l8 5'),
  campana: o(K, 32, 55, 6) + f(M, 'M32 7c12 0 16 9 16 20 0 13 3 17 9 22H7c6-5 9-9 9-22C16 16 20 7 32 7z') + o(K, 32, 6, 4),
  faro: f(C, 'M32 2l12 11H20z') + r(M, 23, 14, 18, 10, 0) + f(K, 'M18 24h28v5H18z') + f(C, 'M23 31h18l5 29H18z') + f(W, 'M21.700 38.500h20.600l1.300 8H20.400z'),
  piano: f(K, 'M8 27L16 6h26c10 0 14 8 14 21z') + r(K, 4, 30, 56, 14, 2) + r(W, 8, 33, 48, 7, 0) + l(K, 3.500, 'M16 34v3M25 34v3M39 34v3M48 34v3') + l(K, 5, 'M12 46v14M52 46v14'),
  escafandra: r(M, 3, 20, 58, 12, 4) + o(M, 32, 25, 22) + f(M, 'M14 42h36l8 13q-26 12-52 0z') + o(K, 32, 25, 13) + l(M, 3.500, 'M32 12v26M19 25h26') + l(K, 3, 'M15 45h34'),
  cofre: f(C, 'M6 27C6 14 12 8 20 8h24c8 0 14 6 14 19z') + r(C, 6, 31, 52, 27, 3) + r(M, 25, 23, 14, 18, 3) + o(K, 32, 32, 3.500),
  chorro: l(T, 7, 'M32 56V26C32 12 12 8 9 26M32 26C32 12 52 8 55 26') + o(T, 9, 38, 3.500) + o(T, 55, 38, 3.500) + l(K, 5, 'M14 59h36'),
  espina: `<g transform="rotate(-24 32 32)">${l(K, 4.500, 'M18 32h34M27 21v22M36 23v18M44 26v12')}${f(K, 'M20 19v26C9 45 1 38 1 32s8-13 19-13zM50 32l12-12v24z')}${o(W, 12, 29, 2.500)}</g>`,
};
export const dibujo = (k) => `<svg class="ba-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${DIBUJOS[k] || ''}</svg>`;
