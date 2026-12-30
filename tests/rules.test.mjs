// Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';

const RANK = { J: 9, Q: 10, K: 11, A: 12 };
const cards = (s) => s.split(' ').map((t) => ({ r: RANK[t.slice(0, -1)] ?? +t.slice(0, -1) - 2, s: t.at(-1) }));
const between = (x, lo, hi, name) => assert.ok(x > lo && x < hi, `${name} RTP ${x}`);

test('blackjack values and payouts', () => {
  assert.deepEqual(R.handValue(cards('As Ks')), { total: 21, soft: true });
  assert.equal(R.handValue(cards('As Ad 9s')).total, 21);
  assert.equal(R.blackjackPayout(cards('As Ks'), cards('10s 9s')), 2.5);
  assert.equal(R.blackjackPayout(cards('10s 9d 5s'), cards('10s 9s')), 0);
  assert.equal(R.blackjackPayout(cards('10s 9d'), cards('10s 9s')), 1);
  assert.equal(R.blackjackPayout(cards('7s 7d 7c'), cards('As Ks')), 0);
});

test('poker hands', () => {
  const name = (s) => R.pokerHand(cards(s)).name;
  assert.equal(name('10s Js Qs Ks As'), 'Royal Flush');
  assert.equal(name('As 2s 3s 4s 5s'), 'Straight Flush');
  assert.equal(name('2s 2d 2c 3s 3d'), 'Full House');
  assert.equal(name('Js Jd 2c 3s 4d'), 'Jacks or Better');
  assert.equal(name('10s 10d 2c 3s 4d'), null);
});

test('baccarat third-card rule and payouts', () => {
  const deck = cards('2s 3d 3c 4s 8h'); // player 5, banker 7; player draws, banker stands on 7
  let i = 0;
  const r = R.baccaratDeal(() => deck[i++]);
  assert.equal(r.player.length, 3);
  assert.equal(r.banker.length, 2);
  assert.equal(R.baccaratPayout('banker', 'banker'), 1.95);
  assert.equal(R.baccaratPayout('player', 'tie'), 1);
});

test('roulette and sic bo spots', () => {
  assert.equal(R.roulettePayout('17', 17), 36);
  assert.equal(R.roulettePayout('red', 0), 0);
  assert.equal(R.roulettePayout('d2', 13), 3);
  assert.equal(R.roulettePayout('c3', 36), 3);
  assert.equal(R.sicboPayout('small', [2, 2, 2]), 0);
  assert.equal(R.sicboPayout('t2', [2, 2, 2]), 151);
  assert.equal(R.sicboPayout('n5', [5, 5, 1]), 3);
});

// The house must keep a small edge: every game returns less than 100%, but not absurdly little.
test('slots RTP', () => {
  const W = R.SLOT_SYMBOLS.reduce((s, x) => s + x.w, 0);
  let rtp = 0;
  for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) for (let c = 0; c < 6; c++) {
    rtp += (R.SLOT_SYMBOLS[a].w * R.SLOT_SYMBOLS[b].w * R.SLOT_SYMBOLS[c].w / W ** 3) * R.slotPayout([a, b, c]);
  }
  between(rtp, 0.88, 0.98, 'slots');
});

const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };

test('plinko, wheel, keno, derby, mines RTP', () => {
  between(R.PLINKO_MULT.reduce((s, m, k) => s + (choose(12, k) / 4096) * m, 0), 0.9, 0.99, 'plinko');
  between(R.FORTUNE.reduce((s, m) => s + m, 0) / R.FORTUNE.length, 0.9, 0.99, 'wheel');
  for (const [p, table] of Object.entries(R.KENO_PAYS)) {
    const rtp = Object.entries(table).reduce((s, [h, m]) => s + (choose(10, +h) * choose(30, p - h) / choose(40, +p)) * m, 0);
    between(rtp, 0.88, 0.99, `keno ${p}`);
  }
  R.RACERS.forEach((x, i) => between((x.w / 100) * R.derbyOdds(i), 0.85, 0.99, x.name));
  for (const m of [1, 3, 10, 24]) between((choose(25 - m, 1) / 25) * R.minesMultiplier(m, 1), 0.9, 0.99, `mines ${m}`);
});

test('crash point bounds', () => {
  assert.equal(R.crashPoint(() => 0), 1);
  assert.equal(R.crashPoint(() => 0.5), 1.94);
});
