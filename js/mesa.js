// Piezas comunes de las mesas a pantalla completa (estilos en css/mesa.css).
import { escapeHtml } from './utils.js';

export const restartButton = (id) => `<button type="button" class="mesa-restart" id="${id}">Reiniciar</button>`;

// Cartel de jugador: nombre, cifra principal y extras opcionales.
export const playerSign = (cls, name, value, isTurn, extra = '') => `
  <div class="mesa-sign ${cls} ${isTurn ? 'is-turn' : ''}"><span>${escapeHtml(name)}</span><b>${value}</b>${extra}</div>`;

// Cuadro central de fin de partida o de ronda. `lines` ya debe venir escapado.
export const endCard = (title, lines, buttonId, buttonText) => `
  <div class="mesa-end"><div>
    <h2>${escapeHtml(title)}</h2>
    ${lines.map(l => `<p>${l}</p>`).join('')}
    <button type="button" class="mesa-btn" id="${buttonId}">${buttonText}</button>
  </div></div>`;

export const mesaButton = (id, text, enabled = true, cls = '') =>
  `<button type="button" class="mesa-btn ${cls}" id="${id}" ${enabled ? '' : 'disabled'}>${text}</button>`;

export const linkButton = (id, text, enabled = true) =>
  `<button type="button" class="mesa-link" id="${id}" ${enabled ? '' : 'disabled'}>${text}</button>`;
