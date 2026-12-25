import { save } from './storage.js';

// Synthesised placeholder sound effects (Web Audio).
export let actx = null;
export function audio() {
  if (!save.sound) return null;
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
export function tone(f, d, type, vol, when, slide) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + (when || 0), o = a.createOscillator(), g = a.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + d);
  g.gain.setValueAtTime(vol || .08, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + d + .02);
}
export const sfx = {
  shutter() {
    const a = audio(); if (!a) return;
    const len = Math.floor(a.sampleRate * .07), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const s = a.createBufferSource(), hp = a.createBiquadFilter(), g = a.createGain();
    hp.type = 'highpass'; hp.frequency.value = 1800; g.gain.value = .35; s.buffer = buf;
    s.connect(hp).connect(g).connect(a.destination); s.start();
    tone(2400, .025, 'square', .05);
  },
  legend() { [880, 1175, 1568, 2093].forEach((f, i) => tone(f, .16, 'triangle', .07, .06 + i * .07)); },
  good() { [784, 1047].forEach((f, i) => tone(f, .14, 'triangle', .06, .05 + i * .08)); },
  fail() { tone(260, .22, 'square', .05, .04, 130); },
  treat() { [1047, 1319].forEach((f, i) => tone(f, .09, 'triangle', .05, .3 + i * .07)); },
  heal() { [659, 784, 1047, 1319].forEach((f, i) => tone(f, .16, 'triangle', .07, .3 + i * .08)); },
  beat(up) { tone(up ? 660 : 440, .06, 'square', .04); },
  tap() { tone(1200, .03, 'square', .03); }
};
