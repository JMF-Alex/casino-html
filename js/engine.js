// Small Three.js toolkit shared by the hall and the games.
import * as THREE from 'three';
import { RANKS } from './rules.js';
import { S } from './state.js';
export { THREE };
export const DISPLAY = '"Display", Georgia, serif';
export const BODY = '"Body", system-ui, sans-serif';

// Cartoon look: three flat bands of light instead of smooth shading.
const bands = new THREE.DataTexture(new Uint8Array([110, 180, 255]), 3, 1, THREE.RedFormat);
bands.needsUpdate = true;
export const noInk = (material) => { material.userData.outlineParameters = { visible: false }; return material; };
const materials = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!materials.has(key)) {
    const m = new THREE.MeshToonMaterial({ color, gradientMap: bands, ...o });
    materials.set(key, o.transparent ? noInk(m) : m);
  }
  return materials.get(key);
}
export const glow = (color, i = 1) => mat(color, { emissive: color, emissiveIntensity: i * 0.7 });
export const GOLD = () => mat(0xffc83d, { emissive: 0x6b4500 });

export function add(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export const box = (p, w, h, d, m, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
export const cyl = (p, rt, rb, h, m, x, y, z, seg = 32) => add(p, new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z);
export const ball = (p, r, m, x, y, z) => add(p, new THREE.SphereGeometry(r, 20, 14), m, x, y, z);
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/* ---------- canvas textures ---------- */
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.redraw = (fn = draw) => { g.clearRect(0, 0, w, h); fn(g, w, h); tex.needsUpdate = true; };
  tex.redraw();
  return tex;
}
export function text(g, str, x, y, size, color = '#fff', weight = 700) {
  g.font = `${weight} ${size}px ${BODY}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(str, x, y);
}
// Flat screen/sign that always renders at full brightness.
export function screen(parent, w, h, tex, x, y, z) {
  return add(parent, new THREE.PlaneGeometry(w, h), noInk(new THREE.MeshBasicMaterial({ map: tex, transparent: true })), x, y, z);
}
// A painted enamel board.
export function sign(parent, str, color, x, y, z, width = 3) {
  const tex = canvasTex(512, 128, (g) => {
    g.fillStyle = '#f4ead5'; g.beginPath(); g.roundRect(6, 6, 500, 116, 22); g.fill();
    g.strokeStyle = '#22202a'; g.lineWidth = 8; g.stroke();
    g.strokeStyle = color; g.lineWidth = 5; g.beginPath(); g.roundRect(20, 20, 472, 88, 12); g.stroke();
    let size = 58;
    g.font = `${size}px ${DISPLAY}`;
    while (g.measureText(str).width > 440) g.font = `${--size}px ${DISPLAY}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = color; g.fillText(str, 256, 68);
  });
  return screen(parent, width, width / 4, tex, x, y, z);
}

export function marigold(g, x, y, r) {
  g.fillStyle = '#f2a71b';
  for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(x + Math.cos(i * 0.524) * r * 0.62, y + Math.sin(i * 0.524) * r * 0.62, r * 0.38, 0, 7); g.fill(); }
  g.fillStyle = '#b8620f'; g.beginPath(); g.arc(x, y, r * 0.48, 0, 7); g.fill();
}

/* ---------- animation ---------- */
const tweens = new Set();
export const ease = (t) => 1 - (1 - t) ** 3;
// Overshoots then settles: the cartoon "pop".
export const pop = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export function tween(ms, fn = () => {}) {
  if (!S.settings.motion) ms = Math.min(ms, 250);
  return new Promise((done) => tweens.add({ t: 0, ms, fn, done }));
}
export const sleep = (ms) => tween(ms);
export function step(dtMs) {
  for (const tw of tweens) {
    tw.t = Math.min(tw.ms, tw.t + dtMs);
    const k = tw.ms ? tw.t / tw.ms : 1;
    tw.fn(k);
    if (k >= 1) { tweens.delete(tw); tw.done(); }
  }
}

/* ---------- playing cards ---------- */
const cardGeo = new THREE.PlaneGeometry(0.42, 0.6);
const faces = new Map();
function cardMaterial(card) {
  const key = card ? card.r + card.s : 'back';
  if (!faces.has(key)) {
    const tex = canvasTex(168, 240, (g, w, h) => {
      g.fillStyle = card ? '#fdfaf3' : '#2b5c8a';
      g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 18); g.fill();
      if (!card) {
        g.strokeStyle = '#f4ead5'; g.lineWidth = 6;
        g.strokeRect(16, 16, w - 32, h - 32);
        marigold(g, w / 2, h / 2, 46);
        return;
      }
      const color = card.s === '♥' || card.s === '♦' ? '#c92a2a' : '#111';
      text(g, RANKS[card.r], 46, 42, 52, color, 800);
      text(g, card.s, 46, 90, 46, color);
      text(g, card.s, w / 2 + 14, h / 2 + 34, 110, color);
    });
    faces.set(key, noInk(new THREE.MeshBasicMaterial({ map: tex, transparent: true })));
  }
  return faces.get(key);
}
export function setCard(mesh, card) { mesh.material = cardMaterial(card); }
// Slides a card from the dealer's shoe to (x, z) on a table at height y.
export function dealCard(parent, card, x, z, y = 1.02, from = [1.6, -0.8]) {
  const m = add(parent, cardGeo, cardMaterial(card), from[0], y + 0.4, from[1]);
  m.rotation.x = -Math.PI / 2;
  return {
    mesh: m,
    done: tween(320, (k) => {
      m.position.set(from[0] + (x - from[0]) * ease(k), y + 0.4 * (1 - k) + Math.sin(k * Math.PI) * 0.25, from[1] + (z - from[1]) * ease(k));
      m.rotation.z = (1 - ease(k)) * 3;
    }),
  };
}

/* ---------- dice ---------- */
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const FACE_ORDER = [1, 6, 2, 5, 3, 4]; // +x -x +y -y +z -z
const UP = { 1: [0, 0, Math.PI / 2], 6: [0, 0, -Math.PI / 2], 2: [0, 0, 0], 5: [Math.PI, 0, 0], 3: [-Math.PI / 2, 0, 0], 4: [Math.PI / 2, 0, 0] };
export function makeDie(parent, size = 0.4) {
  const mats = FACE_ORDER.map((n) => new THREE.MeshToonMaterial({
    gradientMap: bands,
    map: canvasTex(96, 96, (g) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, 96, 96);
      g.fillStyle = n === 1 ? '#c92a2a' : '#16121f';
      for (const p of PIPS[n]) { g.beginPath(); g.arc(22 + (p % 3) * 26, 22 + Math.floor(p / 3) * 26, 9, 0, 7); g.fill(); }
    }),
  }));
  return add(parent, new THREE.BoxGeometry(size, size, size), mats);
}
export const dieRotation = (n) => UP[n];

/* ---------- furniture ---------- */
export function table(g, rx, rz, felt = 0x0f7b4a) {
  const top = cyl(g, 1, 1, 0.14, mat(0x4a2511), 0, 0.9, 0, 48);
  top.scale.set(rx + 0.16, 1, rz + 0.16);
  const cloth = cyl(g, 1, 1, 0.04, mat(felt), 0, 0.98, 0, 48);
  cloth.scale.set(rx, 1, rz);
  cyl(g, 0.25, 0.55, 0.9, mat(0x2b160a), 0, 0.45, 0);
}
export function chipStack(parent, x, y, z, color, n = 5) {
  for (let i = 0; i < n; i++) cyl(parent, 0.11, 0.11, 0.035, mat(i % 2 ? 0xffffff : color), x, y + i * 0.037, z, 20);
}
