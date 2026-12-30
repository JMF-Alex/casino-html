// Boot, camera, input and the frame loop.
import { THREE, step } from './engine.js';
import { OutlineEffect } from '../vendor/OutlineEffect.js';
import { createWorld } from './world.js';
import * as UI from './ui.js';
import * as St from './state.js';
import { S } from './state.js';
import { sfx, unlockAudio } from './audio.js';

const $ = (s) => document.querySelector(s);
// Signs are painted onto canvases once, so the fonts must be ready first.
await Promise.all(['40px "Display"', '500 40px "Body"', '800 40px "Body"'].map((f) => document.fonts.load(f))).catch(() => {});

const high = S.settings.quality === 'high';
const renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: high });
renderer.setPixelRatio(high ? Math.min(devicePixelRatio, 2) : 0.8);
const ink = new OutlineEffect(renderer, { defaultThickness: 0.0025, defaultColor: [0.13, 0.1, 0.12] });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 220);
const world = createWorld(scene);
const player = world.player;
UI.setWorld(world);

let current = null; // station being played
let route = [], goal = null; // waypoints, and what to do on arrival
let yaw = 0, zoom = 1;
const keys = new Set();
const look = new THREE.Vector3(0, 1, -2);
camera.userData.look = look;
camera.position.set(0, 30, 40);

/* ---------- places and people ---------- */
function interact(target) {
  route = []; goal = null;
  if (target.lines) return UI.showTalk(target);
  if (!target.game) return UI.openMenu(target.id);
  if (current) return;
  current = target;
  world.setPlaying(true);
  $('#prompt').hidden = true;
  document.body.classList.add('playing');
  UI.openPanel(target.game, target.api, leave);
}
function leave() {
  if (!current || UI.panelBusy()) return;
  UI.closePanel();
  world.setPlaying(false);
  player.position.set(current.x, 0, current.z + 3);
  current = null;
  document.body.classList.remove('playing');
}
// Where you stand to use something: in front of a door, or a step away from a person.
const spot = (t) => ({ x: t.x, z: t.z + (t.lines ? 1.2 : 3) });
function walkTo(point, target = null) {
  route = world.nav.path(player.position, point);
  goal = target;
}
UI.onTravel((id) => {
  if (current && UI.panelBusy()) return UI.toast({ text: 'Finish this round first.' });
  leave();
  if (world.jobs.active) { world.jobs.cancel(); UI.toast({ text: 'You left the parcel behind.' }); }
  const st = world.stations.find((s) => s.id === id);
  player.position.set(st.x, 0, st.z + 3);
  route = [];
  interact(st);
});

/* ---------- input ---------- */
const canvas = $('#scene');
const ray = new THREE.Raycaster();
let down = null;
canvas.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY, last: e.clientX, dragged: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!down) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.dragged = true;
  if (down.dragged && !current) yaw -= (e.clientX - down.last) * 0.006;
  down.last = e.clientX;
});
canvas.addEventListener('pointercancel', () => (down = null));
canvas.addEventListener('pointerup', (e) => {
  const tap = down && !down.dragged;
  down = null;
  if (!tap) return;
  ray.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: -(e.clientY / innerHeight) * 2 + 1 }, camera);
  if (current) {
    const hit = ray.intersectObjects(current.group.children, true).find((h) => h.object !== current.hit);
    if (hit) current.api.pick?.(hit.object);
    return;
  }
  const thing = ray.intersectObjects([...world.stations.map((s) => s.hit), ...world.locals.map((l) => l.hit)])[0];
  if (thing) {
    const t = thing.object.userData.station || thing.object.userData.local;
    sfx('click');
    return walkTo(spot(t), t);
  }
  const ground = ray.intersectObject(world.floor)[0];
  if (ground) walkTo({ x: ground.point.x, z: ground.point.z });
});
canvas.addEventListener('wheel', (e) => { zoom = THREE.MathUtils.clamp(zoom + e.deltaY * 0.001, 0.55, 2); }, { passive: true });
const keyName = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select') || document.querySelector('dialog[open]')) return;
  const k = keyName(e);
  if (current) {
    if (k === 'Escape') leave();
    else if (k.startsWith('Arrow')) { e.preventDefault(); current.api.key?.(k); }
    return;
  }
  if (k === 'e' && near) return interact(near);
  if (k === 'm') return UI.openMenu('map');
  if (k === 'j') return UI.openMenu('quests');
  if (k === 'Shift') keys.add(k);
  if (/^(Arrow|[wasd]$)/.test(k)) { keys.add(k); route = []; goal = null; }
});
addEventListener('keyup', (e) => keys.delete(keyName(e)));
addEventListener('blur', () => keys.clear());
addEventListener('pointerdown', unlockAudio);
addEventListener('keydown', unlockAudio);

/* ---------- movement ---------- */
const dir = new THREE.Vector3();
let near = null;
function move(dt) {
  dir.set(0, 0, 0);
  const x = (keys.has('d') || keys.has('ArrowRight')) - (keys.has('a') || keys.has('ArrowLeft'));
  const z = (keys.has('s') || keys.has('ArrowDown')) - (keys.has('w') || keys.has('ArrowUp'));
  const speed = keys.has('Shift') ? 12 : 7.5;
  let stride = speed * dt;
  if (x || z) dir.set(x * Math.cos(yaw) + z * Math.sin(yaw), 0, z * Math.cos(yaw) - x * Math.sin(yaw)).normalize();
  else if (route.length) {
    dir.set(route[0].x - player.position.x, 0, route[0].z - player.position.z);
    const left = dir.length();
    stride = Math.min(stride, left);
    if (left <= speed * dt) route.shift();
    dir.normalize();
    if (!route.length) {
      player.position.addScaledVector(dir, stride);
      if (goal) interact(goal);
      return false;
    }
  } else return false;
  const nx = player.position.x + dir.x * stride, nz = player.position.z + dir.z * stride;
  // Keyboard walking slides along walls; routes are already clear.
  if (route.length || !world.nav.blocked(nx, nz) || world.nav.blocked(player.position.x, player.position.z)) player.position.set(nx, 0, nz);
  else if (!world.nav.blocked(nx, player.position.z)) player.position.x = nx;
  else if (!world.nav.blocked(player.position.x, nz)) player.position.z = nz;
  let turn = Math.atan2(dir.x, dir.z) - player.rotation.y;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  player.rotation.y += turn * Math.min(1, dt * 12);
  return true;
}

/* ---------- camera ---------- */
const wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
function frameCamera(dt) {
  const W = innerWidth, H = innerHeight;
  let freeW = W, freeH = H, ox = 0, oy = 0;
  if (current) {
    const r = $('#panel').getBoundingClientRect();
    if (r.width < W * 0.8) { freeW = W - r.width; ox = r.width / 2; }
    else { freeH = H - r.height; oy = r.height / 2; }
  }
  camera.aspect = W / H;
  camera.setViewOffset(W, H, ox, oy, W, H);
  if (current) {
    const view = current.game.view || { pos: [0, 3.6, 4.2], look: [0, 1.1, 0] };
    wantLook.set(current.x + view.look[0], view.look[1], current.z + view.look[2]);
    wantPos.set(current.x + view.pos[0], view.pos[1], current.z + view.pos[2]);
    // Back away when the free area is narrow or short so the whole table stays in view.
    const back = Math.max(1, 1.25 / (freeW / freeH), (H / freeH) * 0.85);
    wantPos.sub(wantLook).multiplyScalar(Math.min(back, 2.6)).add(wantLook);
  } else {
    const tall = Math.max(1, 0.9 / camera.aspect);
    const d = 13 * zoom * tall;
    wantLook.copy(player.position).setY(1.5);
    wantPos.set(player.position.x + Math.sin(yaw) * d, 9.5 * zoom * tall, player.position.z + Math.cos(yaw) * d);
  }
  const k = 1 - Math.exp(-dt * (S.settings.motion ? 5 : 30));
  camera.position.lerp(wantPos, k);
  look.lerp(wantLook, k);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
}

/* ---------- loop ---------- */
addEventListener('resize', () => renderer.setSize(innerWidth, innerHeight));
renderer.setSize(innerWidth, innerHeight);
const events = {
  token: (n) => { sfx('coin'); UI.confetti(40); UI.toast({ text: `Gold token ${n} of 10. +100 chips` }); },
  delivered: (job) => { sfx('win'); UI.confetti(60); UI.toast({ text: `Delivered to ${job.to.venue}. +${job.pay} chips` }); },
  late: () => { sfx('lose'); UI.toast({ text: 'Too slow. The parcel went back to the Post Office.' }); },
};
let before = performance.now(), mapAt = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - before) / 1000);
  before = now;
  const paused = !!document.querySelector('dialog[open]');
  const moving = !current && !paused && move(dt);
  step(dt * 1000);
  world.update(dt, moving, camera, events, paused || !!current);
  if (!current) {
    const at = (t, r) => Math.hypot(t.x - player.position.x, t.z - player.position.z) < r;
    near = world.locals.find((l) => at(l, 2)) || world.stations.find((s) => at(s, s.radius + 1.6)) || null;
    const prompt = $('#prompt');
    prompt.hidden = !near;
    if (near) prompt.textContent = near.lines ? `Talk to ${near.name} (E)` : `${near.game ? 'Play at' : 'Visit'} ${near.venue} (E)`;
  }
  frameCamera(dt);
  UI.tickHud(dt);
  UI.tickTutorial();
  UI.showJob(current ? null : world.jobs.active, player.position, yaw);
  if (now - mapAt > 100) { mapAt = now; UI.drawMinimap(player.position, player.rotation.y, world.jobs.active); }
  ink.render(scene, camera);
});

/* ---------- HUD wiring ---------- */
$('#prompt').onclick = () => near && interact(near);
$('#mapBtn').onclick = $('#minimapBtn').onclick = () => UI.openMenu('map');
$('#questBtn').onclick = () => UI.openMenu('quests');
$('#menuBtn').onclick = () => UI.openMenu('settings');
$('#helpBtn').onclick = () => UI.openMenu('help');
$('#mute').onclick = () => {
  const on = !(S.settings.sound || S.settings.music);
  S.settings.sound = S.settings.music = on;
  St.commit();
};
$('#bailout').onclick = () => { if (St.bailout()) { sfx('coin'); UI.toast({ text: 'The street sweeper found 500 chips for you.' }); } };
$('#menu').addEventListener('close', UI.refreshHud);

let plushSeen = Object.keys(S.plush).length;
St.on((type, data) => {
  if (type === 'toast') UI.toast(data);
  if (type === 'change') UI.refreshHud();
  if (type === 'cosmetics') world.applyCosmetics();
  if (type === 'change' && Object.keys(S.plush).length !== plushSeen) { plushSeen = Object.keys(S.plush).length; world.applyCosmetics(); }
});
document.body.classList.toggle('calm', !S.settings.motion);
UI.setProbe(() => ({ pos: player.position.clone() }));
UI.refreshHud();
$('#loading').remove();
if (!S.tutorial) UI.startTutorial();
else if (St.bonusReady()) UI.toast({ text: 'Today’s allowance is waiting in your Journal.' });
St.commit();
