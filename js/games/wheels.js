// Spinning things: Slots, Roulette, Fortune Wheel.
import * as R from '../rules.js';
import { THREE, add, box, cyl, ball, mat, glow, GOLD, noInk, group, table, canvasTex, screen, sign, text, tween, ease, marigold } from '../engine.js';
import { sfx } from '../audio.js';

const TAU = Math.PI * 2;

// Hand-drawn reel symbols, centred on 0,0 in a 256px cell.
function drawSymbol(c, i) {
  c.lineWidth = 9; c.strokeStyle = '#22202a'; c.lineJoin = c.lineCap = 'round';
  const paint = (color) => { c.fillStyle = color; c.fill(); c.stroke(); };
  const dot = (x, y, r, color) => { c.beginPath(); c.arc(x, y, r, 0, TAU); paint(color); };
  const poly = (pts, color) => { c.beginPath(); pts.forEach(([x, y], k) => c[k ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); paint(color); };
  if (i === 0) {
    c.beginPath(); c.moveTo(-36, 26); c.quadraticCurveTo(-20, -40, 34, -72); c.quadraticCurveTo(14, -20, 36, 20); c.stroke();
    dot(-38, 36, 34, '#c1272d'); dot(38, 32, 34, '#c1272d');
  } else if (i === 1) {
    c.beginPath(); c.ellipse(0, 0, 76, 52, -0.4, 0, TAU); paint('#f2cf3b');
    dot(68, -30, 9, '#f2cf3b');
  } else if (i === 2) {
    c.beginPath(); c.moveTo(-70, 40); c.quadraticCurveTo(-48, 20, -46, -20); c.quadraticCurveTo(-40, -70, 0, -70); c.quadraticCurveTo(40, -70, 46, -20); c.quadraticCurveTo(48, 20, 70, 40); c.closePath(); paint('#e9a825');
    dot(0, 58, 16, '#b8620f');
  } else if (i === 3) {
    poly(Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 34 : 78, a = -Math.PI / 2 + (k * Math.PI) / 5; return [Math.cos(a) * r, Math.sin(a) * r]; }), '#2b5c8a');
  } else if (i === 4) {
    poly([[-42, -52], [42, -52], [76, -12], [0, 68], [-76, -12]], '#5fb3c9');
    c.beginPath(); c.moveTo(-76, -12); c.lineTo(76, -12); c.moveTo(-42, -52); c.lineTo(0, 68); c.lineTo(42, -52); c.stroke();
  } else text(c, '7', 0, 8, 180, '#d9482b', 900);
}

export const slots = {
  id: 'slots', name: 'Slots', blurb: 'Line up three symbols', view: { pos: [0, 2.4, 4.6], look: [0, 1.9, 0] },
  how: [
    'Choose a chip value and press Spin (or the big red lever).',
    'Three matching symbols on the line pay out. Two cherries pay a little.',
    ...R.SLOT_SYMBOLS.map((s) => `Three ${s.s} symbols pay ${s.pay}×`),
    'Two Cherries pay 1.5×',
  ],
  setup(g) {
    box(g, 3, 3.3, 0.5, mat(0x8f2d38), 0, 1.65, -0.75);
    box(g, 3, 1.1, 1.3, mat(0x5e1f27), 0, 0.55, -0.15);
    box(g, 3.1, 0.5, 1.4, mat(0x8f2d38), 0, 3, -0.15);
    for (const sx of [-1.45, 1.45]) box(g, 0.14, 1.9, 1.3, GOLD(), sx, 1.95, -0.15);
    sign(g, 'THE PARAMOUNT', '#b23a48', 0, 3.02, 0.57, 2.6);
    const lamps = Array.from({ length: 11 }, (_, i) => ball(g, 0.07, glow(i % 2 ? 0xf4ead5 : 0xe9a825), -1.4 + i * 0.28, 3.36, 0.5));
    // Each reel is an open drum with the 6 symbols printed around it.
    // u runs around the drum (canvas x), so glyphs are turned a quarter to stand upright.
    const strip = canvasTex(256 * 6, 256, (c) => {
      c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 1536, 256);
      R.SLOT_SYMBOLS.forEach((s, i) => {
        c.save(); c.translate(i * 256 + 128, 128); c.rotate(Math.PI / 2);
        drawSymbol(c, i);
        c.restore();
      });
    });
    const reels = [-0.8, 0, 0.8].map((x) => {
      const drum = group(g, x, 1.9, -0.3);
      const m = add(drum, new THREE.CylinderGeometry(0.72, 0.72, 0.74, 48, 1, true), noInk(new THREE.MeshBasicMaterial({ map: strip })));
      m.rotation.z = Math.PI / 2;
      return drum;
    });
    // Turning the drum by this angle brings the middle of symbol i to the front.
    const angle = (i) => ((i + 0.5) / 6) * TAU;
    reels.forEach((r, i) => (r.rotation.x = angle(i * 2)));
    box(g, 2.6, 0.04, 0.04, glow(0xff0000), 0, 1.9, 0.44);
    const lever = group(g, 1.65, 1.4, 0);
    cyl(lever, 0.05, 0.05, 1, mat(0xcccccc), 0, 0.5, 0);
    const knob = ball(lever, 0.17, glow(0xe03131, 0.4), 0, 1.05, 0);
    let spin = null;
    return {
      pick(obj) { if (obj === knob) spin?.(); },
      panel(el, ctx) {
        ctx.line(el, 'Match three across the red line.');
        const row = ctx.row(el);
        let busy = false;
        const go = ctx.btn(row, 'Spin', () => spin(), 'primary');
        spin = async () => {
          if (busy) return;
          const stake = ctx.wager();
          if (!stake) return;
          busy = true; go.disabled = true; ctx.busy(true); ctx.say('');
          tween(400, (k) => (lever.rotation.x = Math.sin(k * Math.PI) * 0.9));
          const result = R.slotSpin();
          await Promise.all(reels.map((reel, i) => {
            const from = reel.rotation.x;
            let to = angle(result[i]);
            while (to < from + TAU * (3 + i)) to += TAU;
            let last = 0;
            return tween(1100 + i * 450, (k) => {
              reel.rotation.x = from + (to - from) * ease(k);
              const notch = Math.floor(reel.rotation.x / (TAU / 6));
              if (notch !== last) { last = notch; sfx('tick'); }
              if (k === 1) sfx('stop');
            });
          }));
          const mult = R.slotPayout(result);
          if (mult >= 20) lamps.forEach((l, i) => tween(1500, (k) => (l.scale.setScalar(1 + Math.abs(Math.sin(k * 12 + i))))).then(() => l.scale.setScalar(1)));
          ctx.say(`${result.map((i) => R.SLOT_SYMBOLS[i].s).join(' ')}`);
          ctx.settle(stake, stake * mult, result.every((i) => i === 5) ? ['jackpot'] : []);
          ctx.busy(false); busy = false; go.disabled = false;
        };
      },
    };
  },
};

// Sector i of a wheel texture is centred at angle (i + 0.5) / n clockwise from 3 o'clock.
function wheelTexture(labels, colors, size = 1024) {
  return canvasTex(size, size, (c) => {
    const n = labels.length, mid = size / 2;
    labels.forEach((label, i) => {
      const a = (i / n) * TAU;
      c.fillStyle = colors[i];
      c.beginPath(); c.moveTo(mid, mid); c.arc(mid, mid, mid, a, a + TAU / n); c.fill();
      c.save(); c.translate(mid, mid); c.rotate(a + TAU / n / 2);
      text(c, label, mid * 0.84, 0, n > 30 ? 34 : 54);
      c.restore();
    });
    c.strokeStyle = '#ffd43b'; c.lineWidth = 8;
    c.beginPath(); c.arc(mid, mid, mid * 0.66, 0, TAU); c.stroke();
    c.fillStyle = '#2b160a';
    c.beginPath(); c.arc(mid, mid, mid * 0.45, 0, TAU); c.fill();
    marigold(c, mid, mid, size / 9);
  });
}
const flat = (tex) => noInk(new THREE.MeshBasicMaterial({ map: tex }));

const SPOTS = [['red', 'Red 2×'], ['black', 'Black 2×'], ['even', 'Even 2×'], ['odd', 'Odd 2×'], ['low', '1–18 2×'], ['high', '19–36 2×'],
  ['d1', '1st 12 3×'], ['d2', '2nd 12 3×'], ['d3', '3rd 12 3×'], ['c1', 'Col 1 3×'], ['c2', 'Col 2 3×'], ['c3', 'Col 3 3×']];

export const roulette = {
  id: 'roulette', name: 'Roulette', blurb: 'European, single zero', view: { pos: [0, 4.3, 2.8], look: [0, 0.9, 0] },
  how: [
    'Pick a chip value, then tap as many spots as you like. Each tap adds one chip there.',
    'Press Spin. Every spot that matches the winning number pays.',
    'Single numbers pay 36×, dozens and columns 3×, colours and halves 2× (stake included).',
    'Zero loses all outside bets.',
    'Rebet repeats your last layout.',
  ],
  setup(g) {
    table(g, 2.1, 2.1);
    const colors = R.WHEEL_ORDER.map((n) => (n === 0 ? '#2b8a3e' : R.REDS.has(n) ? '#c92a2a' : '#141414'));
    cyl(g, 1.55, 1.7, 0.18, mat(0x5b2c10), 0, 1.07, 0, 64);
    const wheel = group(g, 0, 1.17, 0);
    const face = add(wheel, new THREE.CircleGeometry(1.45, 74), flat(wheelTexture(R.WHEEL_ORDER.map(String), colors)));
    face.rotation.x = -Math.PI / 2;
    cyl(wheel, 0.1, 0.22, 0.3, GOLD(), 0, 0.15, 0);
    for (const a of [0, Math.PI / 2]) box(wheel, 0.8, 0.05, 0.06, GOLD(), 0, 0.28, 0).rotation.y = a;
    const marble = ball(g, 0.075, mat(0xffffff, { emissive: 0x555555 }), 0, 1.24, 1.3);
    return {
      panel(el, ctx) {
        const bets = new Map();
        let last = null, spinning = false;
        ctx.line(el, 'Tap spots to place chips.');
        const grid = el.appendChild(document.createElement('div'));
        grid.className = 'numgrid';
        const buttons = {};
        const place = (spot) => {
          const chip = ctx.stake();
          const total = [...bets.values()].reduce((a, b) => a + b, 0);
          if (total + chip > ctx.chips()) return ctx.say('Not enough chips for another bet there.', 'lose');
          bets.set(spot, (bets.get(spot) || 0) + chip);
          sfx('chip'); update();
        };
        const update = () => {
          for (const [spot, b] of Object.entries(buttons)) {
            const v = bets.get(spot);
            b.dataset.bet = v ? (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v) : '';
          }
          const total = [...bets.values()].reduce((a, b) => a + b, 0);
          spinBtn.textContent = total ? `Spin (${total})` : 'Spin';
        };
        for (let n = 0; n <= 36; n++) {
          const color = n === 0 ? 'green' : R.REDS.has(n) ? 'red' : 'black';
          buttons[n] = ctx.btn(grid, String(n), () => place(String(n)), `num ${color}`);
        }
        const outside = ctx.row(el, 'outside');
        for (const [spot, label] of SPOTS) buttons[spot] = ctx.btn(outside, label, () => place(spot));
        const row = ctx.row(el);
        const spinBtn = ctx.btn(row, 'Spin', async () => {
          if (spinning) return;
          const total = [...bets.values()].reduce((a, b) => a + b, 0);
          if (!total) return ctx.say('Place a bet first: tap a number or a colour.');
          if (!ctx.wagerExact(total)) return;
          spinning = true; spinBtn.disabled = true; ctx.busy(true); ctx.say('');
          const n = R.randInt(37);
          const idx = R.WHEEL_ORDER.indexOf(n);
          const from = wheel.rotation.y % TAU, to = from + TAU * 3 + R.rand() * TAU;
          // On the flat disc, texture angle θ (clockwise on canvas) sits at world angle θ from +x toward +z,
          // and rotation.y turns it backwards, so the pocket's final angle is θ − to.
          const pocket = ((idx + 0.5) / 37) * TAU - to;
          let lastTick = 0;
          await tween(4200, (k) => {
            const e = ease(k);
            wheel.rotation.y = from + (to - from) * e;
            const a = pocket - (1 - e) * TAU * 7;
            const rad = k < 0.7 ? 1.38 : 1.38 - ((k - 0.7) / 0.3) * 0.32 + Math.abs(Math.sin(k * 60)) * 0.04 * (1 - k);
            marble.position.set(Math.cos(a) * rad, 1.24, Math.sin(a) * rad);
            const t = Math.floor(a / 0.5);
            if (t !== lastTick) { lastTick = t; sfx('tick'); }
          });
          let paid = 0;
          for (const [spot, v] of bets) paid += v * R.roulettePayout(spot, n);
          const color = n === 0 ? 'Green' : R.REDS.has(n) ? 'Red' : 'Black';
          ctx.say(`${n} ${color}!`);
          ctx.settle(total, paid, bets.has(String(n)) ? ['straightup'] : []);
          last = new Map(bets);
          bets.clear(); update();
          spinning = false; spinBtn.disabled = false; ctx.busy(false);
        }, 'primary');
        ctx.btn(row, 'Rebet', () => { if (last && !spinning) { bets.clear(); last.forEach((v, k) => bets.set(k, v)); update(); } });
        ctx.btn(row, 'Clear', () => { if (!spinning) { bets.clear(); update(); } });
      },
    };
  },
};

export const wheel = {
  id: 'wheel', name: 'Money Wheel', blurb: 'One spin, up to 5×', view: { pos: [0, 2.4, 5.4], look: [0, 2.2, 0] },
  how: ['Bet, then spin the big wheel.', 'The wedge under the arrow multiplies your stake.', 'Wedges range from 0× to 5×.'],
  setup(g) {
    box(g, 1.6, 0.2, 0.8, mat(0x5a3a26), 0, 0.1, -0.2);
    box(g, 0.25, 2.2, 0.2, GOLD(), 0, 1.1, -0.35);
    const colors = R.FORTUNE.map((m, i) => (m === 0 ? (i % 4 ? '#2f3442' : '#4a4150') : { 1: '#2b5c8a', 1.5: '#1f6f69', 2: '#b8620f', 3: '#c1402a', 5: '#c98a12' }[m]));
    const spinner = group(g, 0, 2.3, -0.1);
    add(spinner, new THREE.CircleGeometry(1.6, 72), flat(wheelTexture(R.FORTUNE.map((m) => `${m}×`), colors)));
    add(spinner, new THREE.TorusGeometry(1.62, 0.07, 10, 72), GOLD());
    for (let i = 0; i < 24; i++) ball(spinner, 0.04, glow(0xffffff), Math.cos((i / 24) * TAU) * 1.62, Math.sin((i / 24) * TAU) * 1.62, 0.08);
    const arrow = add(g, new THREE.ConeGeometry(0.16, 0.45, 4), glow(0xc1402a, 0.3), 0, 4.0, 0.05);
    arrow.rotation.z = Math.PI;
    return {
      panel(el, ctx) {
        ctx.line(el, 'Spin the wheel!');
        const row = ctx.row(el);
        const go = ctx.btn(row, 'Spin', async () => {
          const stake = ctx.wager();
          if (!stake) return;
          go.disabled = true; ctx.busy(true); ctx.say('');
          const i = R.randInt(R.FORTUNE.length);
          // Canvas angles are clockwise; the arrow is at 12 o'clock (90° counter-clockwise from +x).
          let to = Math.PI / 2 + ((i + 0.5) / 24) * TAU;
          const from = spinner.rotation.z % TAU;
          while (to < from + TAU * 4) to += TAU;
          let last = 0;
          await tween(4000, (k) => {
            spinner.rotation.z = from + (to - from) * ease(k);
            const t = Math.floor(spinner.rotation.z / (TAU / 24));
            if (t !== last) { last = t; sfx('tick'); }
          });
          ctx.say(`${R.FORTUNE[i]}×`);
          ctx.settle(stake, stake * R.FORTUNE[i]);
          go.disabled = false; ctx.busy(false);
        }, 'primary');
      },
    };
  },
};
