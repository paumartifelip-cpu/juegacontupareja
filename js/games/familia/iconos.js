// Dibujos planos de cada tipo de carta (sin caras), en la paleta de la portada.
const R = '#a8283c';   // arándano
const V = '#1f5a46';   // pino
const O = '#d9a23b';   // mostaza
const C = '#fbf3e4';   // papel

export const ICONOS = {
  // Para ti: una vela encendida
  ti: `<svg viewBox="0 0 120 120" aria-hidden="true">
    <ellipse cx="60" cy="104" rx="30" ry="7" fill="${O}" opacity=".35"/>
    <path d="M60 14c9 12 13 20 13 27a13 13 0 0 1-26 0c0-7 4-15 13-27z" fill="${O}"/>
    <path d="M60 28c4 6 6 10 6 13a6 6 0 0 1-12 0c0-3 2-7 6-13z" fill="${R}"/>
    <rect x="58" y="50" width="4" height="8" fill="#3b2a22"/>
    <rect x="42" y="56" width="36" height="46" rx="5" fill="${C}" stroke="${R}" stroke-width="4"/>
    <path d="M52 56v14a4 4 0 0 0 8 0v-6" fill="none" stroke="${R}" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  // Sobre alguien: una estrella
  otro: `<svg viewBox="0 0 120 120" aria-hidden="true">
    <path d="M60 10l14 30 33 4-24 22 6 33-29-16-29 16 6-33-24-22 33-4z" fill="${O}"/>
    <path d="M60 30l8 17 19 2-14 13 4 19-17-9-17 9 4-19-14-13 19-2z" fill="${C}" opacity=".55"/>
  </svg>`,
  // ¿Quién de la mesa?: un cascabel
  todos: `<svg viewBox="0 0 120 120" aria-hidden="true">
    <path d="M40 22c6 6 14 8 20 8s14-2 20-8" fill="none" stroke="${R}" stroke-width="7" stroke-linecap="round"/>
    <circle cx="60" cy="68" r="34" fill="${O}"/>
    <path d="M30 62h60" stroke="${V}" stroke-width="5"/>
    <circle cx="60" cy="80" r="7" fill="#3b2a22"/>
    <path d="M60 87v13" stroke="#3b2a22" stroke-width="4" stroke-linecap="round"/>
    <circle cx="47" cy="52" r="6" fill="${C}" opacity=".6"/>
  </svg>`,
  // Todos responden: una taza humeante
  ronda: `<svg viewBox="0 0 120 120" aria-hidden="true">
    <path d="M46 16c-6 8 6 12 0 20M60 12c-6 8 6 12 0 20M74 16c-6 8 6 12 0 20" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round"/>
    <path d="M24 44h62v28a26 26 0 0 1-26 26h-10a26 26 0 0 1-26-26z" fill="${V}"/>
    <path d="M86 52h6a12 12 0 0 1 0 24h-8" fill="none" stroke="${V}" stroke-width="7"/>
    <path d="M24 44h62v8H24z" fill="#3b2a22"/>
    <path d="M30 66h50" stroke="${C}" stroke-width="4" stroke-dasharray="6 6"/>
    <ellipse cx="56" cy="104" rx="40" ry="6" fill="${O}" opacity=".35"/>
  </svg>`,
  // Comodín: un regalo con lazo
  reto: `<svg viewBox="0 0 120 120" aria-hidden="true">
    <path d="M60 36c-6-14-26-18-26-6 0 8 14 8 26 6zM60 36c6-14 26-18 26-6 0 8-14 8-26 6z" fill="${O}"/>
    <rect x="20" y="38" width="80" height="18" rx="3" fill="${R}"/>
    <rect x="26" y="56" width="68" height="46" rx="3" fill="${R}" opacity=".85"/>
    <rect x="53" y="38" width="14" height="64" fill="${O}"/>
  </svg>`,
  // Carta final: un sobre
  nota: `<svg viewBox="0 0 120 120" aria-hidden="true">
    <rect x="14" y="30" width="92" height="64" rx="6" fill="${C}" stroke="${R}" stroke-width="5"/>
    <path d="M18 36l42 30 42-30" fill="none" stroke="${R}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M60 74c-8-7-14-11-14-17a7 7 0 0 1 14-3 7 7 0 0 1 14 3c0 6-6 10-14 17z" fill="${O}"/>
  </svg>`,
};
