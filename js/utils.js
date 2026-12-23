// Shared security, sanitization, and online state-redaction helpers
import { ocultar as ocultarBallena } from './games/ballena/reglas.js';

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

export function cleanText(s, maxLen = 60, fallback = '') {
  const trimmed = String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
  return trimmed || fallback;
}

export function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// El estado que llega de la red se pinta como HTML: se neutralizan los caracteres que abren etiquetas o atributos.
export function sanitizeRemoteState(value) {
  if (typeof value === 'string') return value.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”');
  if (Array.isArray(value)) return value.map(sanitizeRemoteState);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [sanitizeRemoteState(k), sanitizeRemoteState(v)]));
  }
  return value;
}

/**
 * Redacts hidden information from authoritative host state before sending to a specific player
 * over WebRTC (or rendering against Bot) so opponent dice, secret Ito numbers, face-down reserved
 * cards, hidden Stratego pieces, and opponent hand/deck are never exposed.
 */
export function redactStateForPlayer(gameId, rawState, viewerIndex) {
  if (!rawState) return rawState;
  const s = structuredClone(rawState);
  const other = 1 - viewerIndex;

  if (gameId === 'citaSorpresa') {
    if (s.phase === 'discuss') {
      s.dice = [[0, 0, 0, 0], [0, 0, 0, 0]];
    } else if (s.phase === 'place') {
      s.dice[other] = s.dice[other].map((val, i) => (s.used[other][i] ? val : 0));
    }
    s.localReveal = [false, false];
  } else if (gameId === 'ito') {
    if (s.phase === 'clues') {
      s.hands[other] = s.hands[other].map((c) => ({ ...c, num: 0 }));
    } else if (s.phase === 'order') {
      s.hands[other] = s.hands[other].map((c) => ({ ...c, num: 0 }));
      s.timeline = s.timeline.map((c) => ({ ...c, num: 0 }));
    } else if (s.phase === 'reveal') {
      s.hands[other] = s.hands[other].map((c) => ({ ...c, num: 0 }));
      s.timeline = s.timeline.map((c, idx) =>
        idx < s.revealedCount ? c : { ...c, num: 0 }
      );
    }
  } else if (gameId === 'ladronesManta') {
    // Los montones boca abajo: solo se sabe cuántas cartas quedan.
    if (s.decks && typeof s.decks === 'object') {
      for (const tier of [1, 2, 3]) {
        if (Array.isArray(s.decks[tier])) s.decks[tier] = s.decks[tier].map(() => ({ tier, hidden: true }));
      }
    }
    if (s.status !== 'finished' && Array.isArray(s.players?.[other]?.reserved)) {
      s.players[other].reserved = s.players[other].reserved.map((c) => ({
        id: c.id,
        tier: c.tier,
        hidden: true,
      }));
    }
  } else if (gameId === 'pulpos') {
    if (s.status !== 'finished') {
      for (let y = 0; y < s.board.length; y++) {
        for (let x = 0; x < s.board[y].length; x++) {
          const p = s.board[y][x];
          if (p && p.owner === other && !p.revealed) {
            s.board[y][x] = { id: p.id, owner: p.owner, type: '?', revealed: false };
          }
        }
      }
    }
    s.localReveal = [false, false];
  } else if (gameId === 'guerraRebajas') {
    if (s.status !== 'finished') {
      s.hands[other] = s.hands[other].map(() => 0);
      s.decks = [
        s.decks[0].map(() => 0),
        s.decks[1].map(() => 0),
      ];
    }
  } else if (gameId === 'fiebreOro') {
    // La mano del rival y el mazo van boca abajo: solo se sabe cuántas cartas hay.
    if (s.status !== 'finished' && s.players?.[other]) {
      s.players[other].hand = s.players[other].hand.map(() => null);
    }
    if (Array.isArray(s.deck)) s.deck = s.deck.map(() => null);
  } else if (gameId === 'ballena') {
    // Las fichas boca abajo no se saben hasta que quedan libres, y la mano del otro no se ve
    if (s.status !== 'finished' && Array.isArray(s.manos?.[other])) s.manos[other] = s.manos[other].map(() => null);
    if (Array.isArray(s.fichas)) s.fichas = ocultarBallena(s.fichas);
  } else if (gameId === 'oroAndes') {
    if (s.phase !== 'finished' && s.phase !== 'roundEnd') {
      const hiddenHand = {};
      let total = 0;
      for (const [k, v] of Object.entries(s.hands[other] || {})) {
        hiddenHand[k] = 0;
        total += v || 0;
      }
      s.hands[other] = hiddenHand;
      // Los puntos de las fichas de combo son secretos hasta el final de la ronda
      const rival = s.roundStats[other];
      rival.score -= rival.bonusPoints || 0;
      rival.bonusPoints = 0;
      s.hiddenHandCounts = [0, 0];
      s.hiddenHandCounts[other] = total;
      s.deck = s.deck.map(() => '?');
      for (const tier of [3, 4, 5]) {
        if (Array.isArray(s.bonusStacks?.[tier])) {
          s.bonusStacks[tier] = s.bonusStacks[tier].map(() => 0);
        }
      }
    }
  }

  return s;
}

// Nombre de carta o pieza -> nombre de su archivo de ilustración.
export function slug(name) {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '-');
}
