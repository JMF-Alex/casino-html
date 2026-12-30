// Arcade corner: Comet Crash, Moon Mines, Comet Derby, Claw Machine.
import * as R from '../rules.js';
import { THREE, add, box, cyl, ball, mat, glow, GOLD, group, table, canvasTex, screen, sign, text, tween, ease } from '../engine.js';
import { sfx } from '../audio.js';
import { S, commit } from '../state.js';

export const crash = {
  id: 'crash', name: 'Balloon', blurb: 'Cash out before it pops', view: { pos: [0, 2.4, 5.2], look: [0, 2.2, 0] },
  how: [
    'Bet and launch. The multiplier climbs as the balloon rises.',
    'Press Cash Out before it pops to win stake × multiplier.',
    'If it pops first, the stake is lost. It can pop instantly!',
    'Set "Auto cash out" to leave at a target automatically.',
  ],
  setup(g) {
    let mult = 1, state = 'idle', history = [];
    const tex = canvasTex(768, 512, () => {});
    const draw = () => tex.redraw((c) => {
      c.fillStyle = '#9fd0e8'; c.fillRect(0, 0, 768, 512);
      for (let i = 0; i < 8; i++) { // drifting clouds
        const cx = (i * 233) % 768, cy = (i * 97 + (state === 'idle' ? 0 : mult * 60)) % 560 - 20;
        c.fillStyle = '#ffffffcc';
        for (const [dx, r] of [[-34, 22], [0, 32], [36, 20]]) { c.beginPath(); c.arc(cx + dx, cy, r, 0, 7); c.fill(); }
      }
      const t = Math.min(1, Math.log(mult) / Math.log(12));
      const x = 40 + t * 640, y = 470 - t * t * 380 - t * 20;
      c.strokeStyle = '#f4ead5'; c.lineWidth = 6; c.setLineDash([14, 12]);
      c.beginPath(); c.moveTo(40, 470); c.quadraticCurveTo(40 + t * 420, 470, x, y); c.stroke(); c.setLineDash([]);
      if (state === 'boom') {
        for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#d9482b' : '#e9a825'; c.beginPath(); c.arc(x + Math.cos(i * 0.52) * (40 + (i % 3) * 16), y + Math.sin(i * 0.52) * (40 + (i % 3) * 16), 12, 0, 7); c.fill(); }
      } else {
        c.fillStyle = '#d9482b'; c.beginPath(); c.arc(x, y - 36, 40, 0, 7); c.fill();
        c.fillStyle = '#e9a825'; c.beginPath(); c.ellipse(x, y - 36, 16, 40, 0, 0, 7); c.fill();
        c.strokeStyle = '#22202a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 24, y - 4); c.lineTo(x - 10, y + 22); c.moveTo(x + 24, y - 4); c.lineTo(x + 10, y + 22); c.stroke();
        c.fillStyle = '#7a5230'; c.fillRect(x - 13, y + 20, 26, 18);
      }
      text(c, `${mult.toFixed(2)}×`, 384, 190, 120, state === 'boom' ? '#a8231c' : state === 'out' ? '#2f6b34' : '#22202a', 800);
      history.slice(-7).forEach((h, i) => text(c, `${h.toFixed(2)}×`, 70 + i * 105, 34, 28, h >= 2 ? '#2f6b34' : '#a8231c'));
    });
    draw();
    box(g, 3.9, 2.7, 0.2, mat(0x6b4a2b), 0, 2.25, -0.5);
    screen(g, 3.7, 2.47, tex, 0, 2.25, -0.38);
    box(g, 1.4, 0.8, 0.6, mat(0x6b4a2b), 0, 0.4, 0);
    const button = cyl(g, 0.25, 0.25, 0.15, glow(0xd9482b, 0.3), 0, 0.88, 0);
    let press = null;
    return {
      pick(obj) { if (obj === button) press?.(); },
      panel(el, ctx) {
        ctx.line(el, 'Launch, then cash out in time.');
        const label = el.appendChild(document.createElement('label'));
        label.textContent = 'Auto cash out at × ';
        const auto = label.appendChild(document.createElement('input'));
        Object.assign(auto, { type: 'number', min: '1.01', step: '0.1', placeholder: 'off' });
        const row = ctx.row(el);
        let stake = 0, cashed = false;
        const cash = (at) => {
          if (state !== 'fly' || cashed) return;
          cashed = true;
          state = 'out';
          ctx.say(`Cashed out at ${at.toFixed(2)}×`, 'win');
          ctx.settle(stake, stake * at, [at >= 2 && 'crash2', at >= 10 && 'crash10'].filter(Boolean));
          main.textContent = 'Cashed!'; main.disabled = true;
        };
        const launch = async () => {
          stake = ctx.wager();
          if (!stake) return;
          const point = R.crashPoint();
          const target = parseFloat(auto.value) >= 1.01 ? parseFloat(auto.value) : Infinity;
          ctx.busy(true); ctx.say('');
          state = 'fly'; cashed = false; mult = 1;
          main.textContent = 'Cash Out';
          // Time to reach the crash point grows with its logarithm; capped so huge rounds still end.
          const duration = Math.min(30000, (Math.log(point) / 0.00012) || 0);
          let elapsed = 0, prev = 0;
          await new Promise((done) => {
            const tick = (k) => {
              elapsed = k * duration;
              mult = Math.min(point, Math.floor(point ** k * 100) / 100);
              if (!cashed && mult >= target && target <= point) cash(target);
              if (!cashed) main.textContent = `Cash Out ${Math.floor(stake * mult)}`;
              if (elapsed - prev > 250) { prev = elapsed; sfx('tick'); }
              draw();
              if (k === 1) done();
            };
            // Crash timing is the game, so it ignores the reduced-motion shortcut.
            flight(duration, tick);
          });
          history.push(point);
          mult = point;
          if (!cashed) { state = 'boom'; sfx('boom'); ctx.say(`Crashed at ${point.toFixed(2)}×`, 'lose'); ctx.settle(stake, 0); }
          draw();
          ctx.busy(false);
          main.textContent = 'Launch'; main.disabled = false;
        };
        const main = ctx.btn(row, 'Launch', () => (state === 'fly' ? cash(mult) : press()), 'primary');
        press = () => { if (state === 'fly') cash(mult); else if (!main.disabled) launch(); };
      },
      update(dt) {
        if (!run) return;
        run.t = Math.min(run.ms, run.t + dt);
        const k = run.ms ? run.t / run.ms : 1;
        const r = run;
        if (k >= 1) run = null;
        r.fn(k);
      },
    };
  },
};
let run = null;
const flight = (ms, fn) => { run = { ms, fn, t: 0 }; };

export const mines = {
  id: 'mines', name: 'Quarry Dig', blurb: 'Dig for moon gems', view: { pos: [0, 4.4, 2.6], look: [0, 0.9, 0] },
  how: [
    'Choose how many mines hide in the 5×5 field, then press Start.',
    'Dig tiles (tap the 3D field or the panel). Each gem raises your multiplier.',
    'Cash out any time after your first gem. Hit a mine and the stake is gone.',
    'More mines = faster growth, more danger.',
  ],
  setup(g) {
    table(g, 1.9, 1.9, 0x8a7a5c);
    const tiles = Array.from({ length: 25 }, (_, i) => box(g, 0.44, 0.1, 0.44, mat(0xb8a888), ((i % 5) - 2) * 0.5, 1.05, (Math.floor(i / 5) - 2) * 0.5));
    const items = group(g);
    let dig = null;
    const reset = () => {
      tiles.forEach((t) => { t.material = mat(0xb8a888); t.scale.y = 1; });
      items.clear();
    };
    const reveal = (i, isMine) => {
      const t = tiles[i];
      t.material = mat(isMine ? 0x8a1c1c : 0x14532d);
      t.scale.y = 0.4;
      const m = isMine ? ball(items, 0.13, mat(0x111111, { emissive: 0x550000 }), t.position.x, 1.2, t.position.z)
        : add(items, new THREE.OctahedronGeometry(0.14), glow(0x22d3ee, 0.6), t.position.x, 1.22, t.position.z);
      tween(250, (k) => m.scale.setScalar(ease(k)));
    };
    return {
      pick(obj) { const i = tiles.indexOf(obj); if (i >= 0) dig?.(i); },
      panel(el, ctx) {
        let active = false, bombs = new Set(), open = new Set(), stake = 0, count = 3;
        const info = ctx.line(el, 'Pick a mine count and start.');
        const label = el.appendChild(document.createElement('label'));
        label.textContent = 'Mines ';
        const sel = label.appendChild(document.createElement('select'));
        for (const n of [1, 3, 5, 10, 15, 20, 24]) sel.add(new Option(n, n, n === 3, n === 3));
        const grid = el.appendChild(document.createElement('div'));
        grid.className = 'numgrid mines';
        const btns = Array.from({ length: 25 }, (_, i) => ctx.btn(grid, '', () => dig(i), 'num'));
        const mark = (i, kind) => {
          btns[i].className = `num ${kind}`;
          btns[i].setAttribute('aria-label', `Tile ${i + 1}${kind ? `: ${kind}` : ''}`);
        };
        btns.forEach((_, i) => mark(i, ''));
        const row = ctx.row(el);
        const end = (won) => {
          active = false; sel.disabled = false;
          bombs.forEach((i) => { if (!open.has(i)) reveal(i, true); mark(i, 'bomb'); });
          const mult = won ? R.minesMultiplier(count, open.size) : 0;
          ctx.settle(stake, stake * mult, won && open.size >= 10 ? ['mines10'] : []);
          ctx.busy(false); main.textContent = 'Start';
        };
        dig = (i) => {
          if (!active || open.has(i)) return;
          if (bombs.has(i)) { sfx('boom'); reveal(i, true); mark(i, 'bomb'); open.add(i); return end(false); }
          open.add(i); reveal(i, false); mark(i, 'gem'); sfx('coin');
          const m = R.minesMultiplier(count, open.size);
          info.textContent = `${open.size} gems · ${m}× · next ${R.minesMultiplier(count, open.size + 1) || '—'}×`;
          main.textContent = `Cash Out ${Math.floor(stake * m)}`;
          if (open.size === 25 - count) end(true);
        };
        const main = ctx.btn(row, 'Start', () => {
          if (active) {
            if (!open.size) return ctx.say('Dig at least one tile first.');
            return end(true);
          }
          stake = ctx.wager();
          if (!stake) return;
          count = +sel.value;
          bombs = new Set(R.shuffle([...Array(25).keys()]).slice(0, count));
          open = new Set(); active = true; sel.disabled = true;
          reset(); btns.forEach((_, i) => mark(i, ''));
          ctx.busy(true); ctx.say('');
          info.textContent = `${count} mines hidden. Dig!`;
          main.textContent = 'Cash Out';
        }, 'primary');
      },
    };
  },
};

export const derby = {
  id: 'derby', name: 'Derby', blurb: 'Back a horse', view: { pos: [0, 4.6, 3.6], look: [0, 0.8, 0] },
  how: [
    'Six horses race. Pick one: its button shows what it pays.',
    'Favourites win more often and pay less. Outsiders pay big.',
    'Watch the race: the finish line is on the right.',
  ],
  setup(g) {
    box(g, 4.4, 0.9, 2.3, mat(0x2b160a), 0, 0.45, 0);
    box(g, 4.2, 0.06, 2.1, mat(0xb07d4f), 0, 0.93, 0);
    for (let i = 0; i < 6; i++) box(g, 4.0, 0.01, 0.02, mat(0xf4ead5), 0, 0.97, -0.84 + i * 0.34 + 0.17);
    box(g, 0.05, 0.02, 2.05, glow(0xffffff), 1.8, 0.97, 0);
    sign(g, 'DOCKSIDE DERBY', '#2f3442', 0, 2.1, -1.1, 3);
    const comets = R.RACERS.map((r, i) => {
      const c = group(g, -1.85, 1.16, -0.84 + i * 0.34);
      const coat = mat(r.color);
      box(c, 0.32, 0.14, 0.13, coat, 0, 0, 0);
      box(c, 0.08, 0.2, 0.09, coat, 0.16, 0.11, 0).rotation.z = -0.5;
      box(c, 0.16, 0.09, 0.1, coat, 0.25, 0.21, 0);
      box(c, 0.04, 0.12, 0.14, mat(0x22202a), 0.13, 0.17, 0);
      for (const x of [-0.11, 0.11]) box(c, 0.05, 0.15, 0.1, mat(0x22202a), x, -0.13, 0);
      return c;
    });
    return {
      panel(el, ctx) {
        const info = ctx.line(el, 'Back a horse to start the race.');
        const row = ctx.row(el, 'stack');
        let racing = false;
        const btns = R.RACERS.map((r, i) => {
          const b = ctx.btn(row, `${r.name}  ${R.derbyOdds(i)}×`, async () => {
            if (racing) return;
            const stake = ctx.wager();
            if (!stake) return;
            racing = true; btns.forEach((x) => (x.disabled = true)); ctx.busy(true); ctx.say('');
            info.textContent = 'And they are off!';
            const win = R.derbyWinner();
            // Winner finishes at t=1; everyone else falls short by a random margin, with wobble on the way.
            const ends = comets.map((_, j) => (j === win ? 1 : 0.8 + R.rand() * 0.17));
            const phase = comets.map(() => R.rand() * 6);
            await tween(5000, (k) => {
              comets.forEach((c, j) => {
                const p = k * ends[j] + Math.sin(k * 11 + phase[j]) * 0.06 * Math.sin(k * Math.PI);
                c.position.x = -1.85 + p * 3.65;
                c.position.y = 1.16 + Math.abs(Math.sin(k * 40 + j)) * 0.07;
                c.rotation.z = Math.sin(k * 40 + j) * 0.18;
              });
              if (Math.random() < 0.15) sfx('tick');
            });
            info.textContent = `${R.RACERS[win].name} wins!`;
            ctx.settle(stake, win === i ? stake * R.derbyOdds(i) : 0, win === i && i === 5 ? ['longshot'] : []);
            await tween(900);
            comets.forEach((c) => { c.position.x = -1.85; c.rotation.z = 0; });
            racing = false; btns.forEach((x) => (x.disabled = false)); ctx.busy(false);
          });
          b.style.borderColor = '#' + r.color.toString(16).padStart(6, '0');
          return b;
        });
      },
    };
  },
};

export const PLUSHIES = [
  { id: 'bear', name: 'Bear', color: 0xc08552 }, { id: 'frog', name: 'Frog', color: 0x51cf66 },
  { id: 'pig', name: 'Pig', color: 0xfaa2c1 }, { id: 'alien', name: 'Alien', color: 0x94d82d },
  { id: 'octo', name: 'Octopus', color: 0xe8590c }, { id: 'whale', name: 'Whale', color: 0x4dabf7 },
];
export function makePlush(parent, color, x, y, z) {
  const p = group(parent, x, y, z);
  ball(p, 0.17, mat(color), 0, 0, 0);
  ball(p, 0.13, mat(color), 0, 0.23, 0);
  for (const s of [-1, 1]) {
    ball(p, 0.05, mat(color), s * 0.09, 0.34, 0);
    ball(p, 0.022, mat(0x111111), s * 0.05, 0.25, 0.12);
  }
  return p;
}

export const claw = {
  id: 'claw', name: 'Claw Machine', blurb: 'Win plushies', fixedStake: 50, view: { pos: [0, 2.8, 4.4], look: [0, 1.7, 0] },
  how: [
    'Each try costs 50 chips.',
    'Move the claw with the arrow buttons or arrow keys, then press Grab.',
    'The closer to the centre of a plush, the better your chance.',
    'A new plush goes to your collection. A duplicate is traded for 150 chips.',
  ],
  setup(g) {
    box(g, 2.6, 1, 1.8, mat(0xc1402a), 0, 0.5, 0);
    box(g, 2.7, 0.35, 1.9, mat(0xc1402a), 0, 3.15, 0);
    for (const x of [-1.25, 1.25]) for (const z of [-0.85, 0.85]) box(g, 0.08, 2, 0.08, GOLD(), x, 2, z);
    box(g, 2.5, 2, 0.04, mat(0x3d5a66), 0, 2, -0.86);
    sign(g, 'CLAW!', '#a83f63', 0, 3.15, 0.97, 1.8);
    const toys = PLUSHIES.map((p, i) => ({ ...p, mesh: makePlush(g, p.color, -0.75 + (i % 3) * 0.75, 1.18, i < 3 ? -0.4 : 0.35) }));
    const rig = group(g, 0, 2.7, 0);
    const cable = cyl(rig, 0.015, 0.015, 1, mat(0xdddddd), 0, 0, 0, 8);
    const hook = group(rig);
    ball(hook, 0.09, GOLD(), 0, 0, 0);
    for (let i = 0; i < 3; i++) {
      const prong = box(group(hook), 0.03, 0.22, 0.03, GOLD(), 0.1, -0.11, 0);
      prong.parent.rotation.y = (i / 3) * Math.PI * 2;
    }
    const setDrop = (d) => { hook.position.y = -d; cable.scale.y = d || 0.01; cable.position.y = -d / 2; };
    setDrop(0.2);
    let move = null;
    return {
      key(k) {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (d) move?.(...d);
      },
      panel(el, ctx) {
        let busy = false;
        ctx.line(el, 'Position the claw, then Grab. 50 chips a try.');
        move = (dx, dz) => {
          if (busy) return;
          rig.position.x = THREE.MathUtils.clamp(rig.position.x + dx * 0.125, -1, 1);
          rig.position.z = THREE.MathUtils.clamp(rig.position.z + dz * 0.125, -0.65, 0.65);
          sfx('tick');
        };
        const pad = ctx.row(el, 'dpad');
        for (const [label, name, dx, dz] of [['▲', 'back', 0, -1], ['◀', 'left', -1, 0], ['▼', 'forward', 0, 1], ['▶', 'right', 1, 0]]) {
          ctx.btn(pad, label, () => move(dx, dz), name).setAttribute('aria-label', `Move claw ${name}`);
        }
        const row = ctx.row(el);
        const grab = ctx.btn(row, 'Grab (50)', async () => {
          if (!ctx.wagerExact(50)) return;
          busy = true; grab.disabled = true; ctx.busy(true); ctx.say('');
          const dist = (t) => Math.hypot(t.mesh.position.x - rig.position.x, t.mesh.position.z - rig.position.z);
          const toy = [...toys].sort((a, b) => dist(a) - dist(b))[0];
          const got = R.rand() < R.clawChance(dist(toy));
          await tween(900, (k) => setDrop(0.2 + k * 1.2));
          sfx('stop');
          const home = toy.mesh.position.clone();
          await tween(900, (k) => {
            setDrop(1.4 - k * 1.2);
            if (got) toy.mesh.position.set(rig.position.x, rig.position.y - (1.4 - k * 1.2) - 0.25, rig.position.z);
          });
          if (got) {
            const dupe = S.plush[toy.id] > 0;
            S.plush[toy.id] = (S.plush[toy.id] || 0) + 1;
            ctx.say(dupe ? `Another ${toy.name}! Traded for 150 chips.` : `You won the ${toy.name} plush!`, 'win');
            ctx.settle(50, dupe ? 150 : 0, ['prize']);
            if (!dupe) sfx('bigwin');
            commit();
            await tween(600);
            toy.mesh.position.copy(home);
          } else {
            ctx.say('It slipped! Try centring the claw more.', 'lose');
            ctx.settle(50, 0);
          }
          busy = false; grab.disabled = false; ctx.busy(false);
        }, 'primary');
      },
    };
  },
};
