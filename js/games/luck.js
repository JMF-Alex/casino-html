// Dice and balls: Sic Bo, Plinko, Keno.
import * as R from '../rules.js';
import { box, cyl, ball, mat, glow, GOLD, group, table, canvasTex, screen, sign, text, tween, ease, makeDie, dieRotation } from '../engine.js';
import { sfx } from '../audio.js';

export const sicbo = {
  id: 'sicbo', name: 'Sic Bo Dice', blurb: 'Three dice, many bets', view: { pos: [0, 3.8, 3], look: [0, 1, 0] },
  how: [
    'Choose a bet; three dice roll immediately.',
    'Small (4–10) and Big (11–17) pay 2×, but any triple loses them.',
    'A number (1–6) pays 2×, 3× or 4× if it shows on one, two or three dice.',
    'Any Triple pays 31×. A specific triple pays 151×.',
  ],
  setup(g) {
    table(g, 2.1, 1.4, 0x14532d);
    sign(g, 'SIC BO', '#1f7a5c', 0, 2.8, -1.4, 2.4);
    const dice = [-0.6, 0, 0.6].map((x, i) => {
      const d = makeDie(g);
      d.position.set(x, 1.2, 0);
      d.rotation.set(...dieRotation(i + 1));
      return d;
    });
    return {
      panel(el, ctx) {
        const info = ctx.line(el, 'Tap a bet to roll.');
        let rolling = false;
        const roll = async (spot) => {
          if (rolling) return;
          const stake = ctx.wager();
          if (!stake) return;
          rolling = true; ctx.busy(true); ctx.say('');
          const values = [0, 1, 2].map(() => 1 + R.randInt(6));
          await Promise.all(dice.map((d, i) => {
            const [rx, ry, rz] = dieRotation(values[i]);
            const x = -0.6 + i * 0.6 + (R.rand() - 0.5) * 0.2, z = (R.rand() - 0.5) * 0.6;
            return tween(1200 + i * 180, (k) => {
              const s = 1 - ease(k);
              d.position.set(x, 1.2 + Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) * 1.2, z);
              d.rotation.set(rx + s * 14, ry + s * 9 * (i - 1), rz + s * 11);
              if (k === 1) sfx('stop');
            });
          }));
          info.textContent = `${values.join(' · ')}  =  ${values[0] + values[1] + values[2]}`;
          const mult = R.sicboPayout(spot, values);
          ctx.settle(stake, stake * mult, mult > 30 ? ['triple'] : []);
          rolling = false; ctx.busy(false);
        };
        const main = ctx.row(el);
        ctx.btn(main, 'Small 2×', () => roll('small'), 'primary');
        ctx.btn(main, 'Big 2×', () => roll('big'), 'primary');
        ctx.btn(main, 'Any Triple 31×', () => roll('anytriple'));
        const nums = ctx.row(el, 'six');
        for (let n = 1; n <= 6; n++) ctx.btn(nums, `${n}`, () => roll(`n${n}`));
        const trips = ctx.row(el, 'six');
        for (let n = 1; n <= 6; n++) ctx.btn(trips, `${n}${n}${n}`, () => roll(`t${n}`));
      },
    };
  },
};

export const plinko = {
  id: 'plinko', name: 'Peg Drop', blurb: 'Drop balls through pegs', view: { pos: [0, 2.3, 5.4], look: [0, 2.15, 0] },
  how: [
    'Press Drop: a ball bounces down 12 rows of pegs.',
    'The slot it lands in multiplies your stake. Edges are rare and pay 25×.',
    'You can drop many balls at once.',
  ],
  setup(g) {
    box(g, 4, 3.9, 0.15, mat(0x2d3a55), 0, 2.15, -0.25);
    box(g, 4.2, 0.2, 0.7, GOLD(), 0, 0.1, -0.1);
    const DX = 0.29, DY = 0.23, TOP = 3.85;
    for (let row = 0; row < 12; row++) {
      for (let i = 0; i <= row; i++) ball(g, 0.035, glow(0xf4ead5, 0.4), (i - row / 2) * DX, TOP - row * DY, -0.12);
    }
    const slots = R.PLINKO_MULT.map((m, i) => {
      const tex = canvasTex(64, 64, (c) => {
        c.fillStyle = m >= 8 ? '#e03131' : m >= 1.5 ? '#e8590c' : m >= 1 ? '#f59f00' : '#2b5c8a';
        c.fillRect(2, 2, 60, 60);
        text(c, `${m}×`, 32, 32, 24);
      });
      return screen(g, 0.27, 0.27, tex, (i - 6) * DX, 0.85, -0.05);
    });
    return {
      panel(el, ctx) {
        ctx.line(el, 'Drop a ball!');
        const row = ctx.row(el);
        let flying = 0;
        const drop = async () => {
          if (flying >= 10) return;
          const stake = ctx.wager();
          if (!stake) return;
          flying++; ctx.busy(true);
          const path = R.plinkoPath();
          const b = ball(g, 0.085, glow(0xffd43b, 0.7), 0, TOP + 0.3, -0.05);
          let x = 0, y = TOP + 0.3;
          for (let r = 0; r <= 12; r++) {
            const nx = r === 0 ? 0 : x + (path[r - 1] ? DX / 2 : -DX / 2);
            const ny = r === 12 ? 0.88 : TOP - r * DY + 0.1;
            const sx = x, sy = y;
            await tween(130, (k) => b.position.set(sx + (nx - sx) * k, sy + (ny - sy) * k * k + Math.sin(k * Math.PI) * 0.08, -0.05));
            x = nx; y = ny; sfx('tick');
          }
          const idx = path.reduce((a, c) => a + c, 0);
          const slot = slots[idx];
          tween(250, (k) => (slot.position.y = 0.85 - Math.sin(k * Math.PI) * 0.1));
          g.remove(b); b.geometry.dispose();
          ctx.say(`${R.PLINKO_MULT[idx]}×`);
          ctx.settle(stake, stake * R.PLINKO_MULT[idx]);
          if (!--flying) ctx.busy(false);
        };
        ctx.btn(row, 'Drop', drop, 'primary');
        ctx.btn(row, 'Drop 5', async () => { for (let i = 0; i < 5; i++) { drop(); await tween(220); } });
      },
    };
  },
};

export const keno = {
  id: 'keno', name: 'Keno', blurb: 'Pick numbers, catch balls', view: { pos: [0, 2.3, 5], look: [0, 2.1, 0] },
  how: [
    'Pick 1 to 6 numbers from 40 (or press Quick Pick).',
    'Press Draw: 10 balls are drawn.',
    'The more of your numbers come out, the more you win. The panel shows the paytable for your pick count.',
  ],
  setup(g) {
    let picks = [], drawn = [];
    const draw = (c) => {
      c.fillStyle = '#2f3442'; c.fillRect(0, 0, 1024, 640);
      for (let n = 1; n <= 40; n++) {
        const x = ((n - 1) % 8) * 128 + 64, y = Math.floor((n - 1) / 8) * 128 + 64;
        const p = picks.includes(n), d = drawn.includes(n);
        c.fillStyle = p && d ? '#ffd43b' : d ? '#c1402a' : p ? '#2b5c8a' : '#4a5368';
        c.beginPath(); c.arc(x, y, 54, 0, 7); c.fill();
        text(c, String(n), x, y, 50, p && d ? '#111' : '#fff');
      }
    };
    const tex = canvasTex(1024, 640, draw);
    box(g, 3.8, 2.5, 0.2, GOLD(), 0, 2.25, -0.5);
    screen(g, 3.6, 2.25, tex, 0, 2.25, -0.38);
    const drum = group(g, 0, 0.55, 0.1);
    ball(drum, 0.45, mat(0xaad8ff, { transparent: true, opacity: 0.25 }), 0, 0, 0);
    const inner = Array.from({ length: 14 }, (_, i) => ball(drum, 0.08, mat([0xffd43b, 0xd6336c, 0x1c7ed6][i % 3]), Math.cos(i) * 0.25, -0.2 + (i % 4) * 0.08, Math.sin(i * 2) * 0.2));
    return {
      panel(el, ctx) {
        let busy = false;
        const info = ctx.line(el, '');
        const grid = el.appendChild(document.createElement('div'));
        grid.className = 'numgrid keno';
        const update = () => {
          btns.forEach((b, i) => { b.setAttribute('aria-pressed', picks.includes(i + 1)); b.classList.toggle('hit', drawn.includes(i + 1)); });
          const table = R.KENO_PAYS[picks.length];
          info.textContent = table
            ? `Pick ${picks.length}: ` + Object.entries(table).map(([h, m]) => `${h} hits ${m}×`).join(' · ')
            : 'Pick 1–6 numbers.';
          tex.redraw();
        };
        const btns = Array.from({ length: 40 }, (_, i) => ctx.btn(grid, String(i + 1), () => {
          if (busy) return;
          const n = i + 1;
          drawn = [];
          if (picks.includes(n)) picks = picks.filter((p) => p !== n);
          else if (picks.length < 6) picks.push(n);
          else ctx.say('Six numbers is the maximum.');
          update();
        }, 'num'));
        const row = ctx.row(el);
        ctx.btn(row, 'Draw', async () => {
          if (busy) return;
          if (!picks.length) return ctx.say('Pick at least one number.');
          const stake = ctx.wager();
          if (!stake) return;
          busy = true; ctx.busy(true); ctx.say(''); drawn = []; update();
          for (const n of R.kenoDraw()) {
            await tween(220, (k) => inner.forEach((b, i) => (b.position.y = Math.sin(k * 9 + i) * 0.25)));
            drawn.push(n); sfx(picks.includes(n) ? 'coin' : 'tick'); update();
          }
          const hits = picks.filter((p) => drawn.includes(p)).length;
          const mult = R.kenoPayout(picks, drawn);
          ctx.say(`${hits} hit${hits === 1 ? '' : 's'}.`);
          ctx.settle(stake, stake * mult);
          busy = false; ctx.busy(false);
        }, 'primary');
        ctx.btn(row, 'Quick Pick', () => {
          if (busy) return;
          const n = picks.length || 4;
          picks = R.kenoDraw().slice(0, n); drawn = []; update();
        });
        ctx.btn(row, 'Clear', () => { if (!busy) { picks = []; drawn = []; update(); } });
        update();
      },
    };
  },
};
