// Cozy synthesized Web Audio API sound effects (no external assets needed)

let enabled = true;
let ctx = null;

function getCtx() {
  if (!enabled) return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) ctx = new AudioCtx();
  }
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function isSoundEnabled() {
  return enabled;
}

export function toggleSound() {
  enabled = !enabled;
  return enabled;
}

function tone(freq, duration = 0.11, type = 'sine', gainVal = 0.08, delay = 0) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const sfx = {
  click() {
    tone(520, 0.07, 'triangle', 0.06);
  },
  dice() {
    tone(260, 0.06, 'square', 0.04, 0);
    tone(340, 0.06, 'square', 0.04, 0.05);
    tone(420, 0.07, 'triangle', 0.05, 0.1);
  },
  gem() {
    tone(880, 0.14, 'sine', 0.06, 0);
    tone(1174, 0.16, 'sine', 0.05, 0.05);
  },
  place() {
    tone(320, 0.08, 'triangle', 0.07, 0);
    tone(480, 0.09, 'triangle', 0.06, 0.04);
  },
  flip() {
    tone(410, 0.07, 'sine', 0.05, 0);
    tone(610, 0.09, 'sine', 0.05, 0.04);
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.08, i * 0.09));
  },
  oops() {
    tone(240, 0.18, 'sawtooth', 0.05, 0);
    tone(185, 0.24, 'sawtooth', 0.05, 0.12);
  },
  msg() {
    tone(660, 0.08, 'sine', 0.05, 0);
    tone(880, 0.08, 'sine', 0.04, 0.06);
  }
};
