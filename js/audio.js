// All sound is synthesised with WebAudio: no asset files.
import { S } from './state.js';

let ctx = null;
let musicTimer = null;

function tone(freq, dur = 0.1, type = 'sine', gain = 0.08, when = 0, slide = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur);
}

const SFX = {
  click: () => tone(520, 0.05, 'triangle', 0.05),
  chip: () => { tone(1800, 0.04, 'square', 0.025); tone(2400, 0.05, 'square', 0.02, 0.04); },
  card: () => tone(300, 0.07, 'sawtooth', 0.03, 0, -200),
  tick: () => tone(900, 0.025, 'square', 0.02),
  stop: () => tone(180, 0.09, 'square', 0.05),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, i * 0.08)),
  bigwin: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, i * 0.1)),
  lose: () => { tone(220, 0.18, 'sawtooth', 0.04, 0, -80); tone(165, 0.25, 'sawtooth', 0.04, 0.14, -60); },
  coin: () => { tone(988, 0.08, 'square', 0.04); tone(1319, 0.2, 'square', 0.04, 0.08); },
  boom: () => tone(120, 0.5, 'sawtooth', 0.12, 0, -90),
};
export function sfx(name) { if (S.settings.sound) SFX[name]?.(); }

// A slow lounge progression (ii-V-I-vi), one chord and a few melody notes per bar.
const CHORDS = [[146.8, 174.6, 220, 261.6], [196, 246.9, 293.7, 349.2], [130.8, 164.8, 196, 246.9], [110, 130.8, 164.8, 196]];
let bar = 0;
function playBar() {
  if (!S.settings.music || document.hidden) return;
  const chord = CHORDS[bar++ % CHORDS.length];
  chord.forEach((f) => tone(f, 2.6, 'sine', 0.018));
  for (let i = 0; i < 4; i++) {
    tone(chord[0] / 2, 0.35, 'triangle', 0.035, i * 0.65);
    if (Math.random() < 0.5) tone(chord[Math.floor(Math.random() * 4)] * 4, 0.4, 'sine', 0.012, i * 0.65 + 0.32);
  }
}
// Browsers only allow audio after a user gesture.
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    musicTimer = setInterval(playBar, 2600);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
