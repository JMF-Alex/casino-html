// Pure game rules: no DOM, no Three.js, so `node --test` can check them.
// Every payout here is the TOTAL returned (stake included): 2 means "even money".

export function rand() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}
export const randInt = (n, r = rand) => Math.floor(r() * n);
export const pick = (a, r = rand) => a[randInt(a.length, r)];
export function shuffle(a, r = rand) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function weighted(weights, r = rand) {
  let x = r() * weights.reduce((s, w) => s + w, 0);
  return weights.findIndex((w) => (x -= w) < 0);
}

/* ---------- cards ---------- */
export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const makeDeck = (decks = 1) => {
  const d = [];
  for (let n = 0; n < decks; n++) for (const s of SUITS) for (let r = 0; r < 13; r++) d.push({ r, s });
  return shuffle(d);
};
export const cardName = (c) => RANKS[c.r] + c.s;

/* ---------- blackjack ---------- */
export function handValue(cards) {
  let total = 0, aces = 0;
  for (const c of cards) {
    if (c.r === 12) { aces++; total += 11; } else total += Math.min(c.r + 2, 10);
  }
  while (total > 21 && aces) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}
export const isBlackjack = (h) => h.length === 2 && handValue(h).total === 21;
export const dealerHits = (h) => handValue(h).total < 17; // stands on all 17s
export function blackjackPayout(player, dealer) {
  const p = handValue(player).total, d = handValue(dealer).total;
  if (p > 21) return 0;
  if (isBlackjack(player)) return isBlackjack(dealer) ? 1 : 2.5;
  if (isBlackjack(dealer)) return 0;
  if (d > 21 || p > d) return 2;
  return p === d ? 1 : 0;
}
// Basic strategy without splits (hit / stand / double).
export function blackjackHint(player, dealerUp, canDouble) {
  const { total, soft } = handValue(player);
  const up = dealerUp.r === 12 ? 11 : Math.min(dealerUp.r + 2, 10);
  const dbl = (other) => (canDouble ? 'Double' : other);
  if (soft) {
    if (total >= 19) return 'Stand';
    if (total === 18) return up >= 9 ? 'Hit' : up >= 3 && up <= 6 ? dbl('Stand') : 'Stand';
    return up >= 5 && up <= 6 ? dbl('Hit') : 'Hit';
  }
  if (total >= 17) return 'Stand';
  if (total >= 13) return up <= 6 ? 'Stand' : 'Hit';
  if (total === 12) return up >= 4 && up <= 6 ? 'Stand' : 'Hit';
  if (total === 11) return dbl('Hit');
  if (total === 10) return up <= 9 ? dbl('Hit') : 'Hit';
  if (total === 9) return up >= 3 && up <= 6 ? dbl('Hit') : 'Hit';
  return 'Hit';
}

/* ---------- video poker (9/6 Jacks or Better) ---------- */
export const POKER_PAYS = [
  ['Royal Flush', 800], ['Straight Flush', 50], ['Four of a Kind', 25], ['Full House', 9],
  ['Flush', 6], ['Straight', 4], ['Three of a Kind', 3], ['Two Pair', 2], ['Jacks or Better', 1],
];
export function pokerHand(h) {
  const counts = {};
  for (const c of h) counts[c.r] = (counts[c.r] || 0) + 1;
  const groups = Object.values(counts).sort((a, b) => b - a);
  const rs = h.map((c) => c.r).sort((a, b) => a - b);
  const flush = h.every((c) => c.s === h[0].s);
  const wheel = rs.join() === '0,1,2,3,12';
  const straight = groups.length === 5 && (rs[4] - rs[0] === 4 || wheel);
  let name = null;
  if (straight && flush) name = rs[0] === 8 ? 'Royal Flush' : 'Straight Flush';
  else if (groups[0] === 4) name = 'Four of a Kind';
  else if (groups[0] === 3 && groups[1] === 2) name = 'Full House';
  else if (flush) name = 'Flush';
  else if (straight) name = 'Straight';
  else if (groups[0] === 3) name = 'Three of a Kind';
  else if (groups[0] === 2 && groups[1] === 2) name = 'Two Pair';
  else if (Object.keys(counts).some((r) => counts[r] === 2 && +r >= 9)) name = 'Jacks or Better';
  return { name, pay: name ? POKER_PAYS.find((p) => p[0] === name)[1] : 0 };
}

/* ---------- baccarat ---------- */
const bacValue = (c) => (c.r === 12 ? 1 : c.r >= 8 ? 0 : c.r + 2);
export const bacTotal = (h) => h.reduce((s, c) => s + bacValue(c), 0) % 10;
export function baccaratDeal(draw) {
  const player = [draw()], banker = [draw()];
  player.push(draw()); banker.push(draw());
  if (bacTotal(player) < 8 && bacTotal(banker) < 8) {
    let third = null;
    if (bacTotal(player) <= 5) { third = draw(); player.push(third); }
    const b = bacTotal(banker);
    if (third === null) { if (b <= 5) banker.push(draw()); }
    else {
      const t = bacValue(third);
      if (b <= 2 || (b === 3 && t !== 8) || (b === 4 && t >= 2 && t <= 7) ||
          (b === 5 && t >= 4 && t <= 7) || (b === 6 && (t === 6 || t === 7))) banker.push(draw());
    }
  }
  const p = bacTotal(player), b = bacTotal(banker);
  return { player, banker, winner: p > b ? 'player' : b > p ? 'banker' : 'tie' };
}
export function baccaratPayout(bet, winner) {
  if (winner === 'tie') return bet === 'tie' ? 9 : 1;
  if (bet !== winner) return 0;
  return bet === 'banker' ? 1.95 : 2;
}

/* ---------- roulette (European, single zero) ---------- */
export const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export function roulettePayout(spot, n) {
  if (/^\d+$/.test(spot)) return +spot === n ? 36 : 0;
  if (n === 0) return 0;
  const even = { red: REDS.has(n), black: !REDS.has(n), even: n % 2 === 0, odd: n % 2 === 1, low: n <= 18, high: n > 18 };
  if (spot in even) return even[spot] ? 2 : 0;
  if (spot[0] === 'd') return Math.ceil(n / 12) === +spot[1] ? 3 : 0; // dozen d1..d3
  if (spot[0] === 'c') return ((n - 1) % 3) + 1 === +spot[1] ? 3 : 0; // column c1..c3
  return 0;
}

/* ---------- sic bo ---------- */
export function sicboPayout(spot, dice) {
  const sum = dice[0] + dice[1] + dice[2];
  const triple = dice[0] === dice[1] && dice[1] === dice[2];
  if (spot === 'small') return !triple && sum <= 10 ? 2 : 0;
  if (spot === 'big') return !triple && sum >= 11 ? 2 : 0;
  if (spot === 'anytriple') return triple ? 31 : 0;
  if (spot[0] === 't') return triple && dice[0] === +spot[1] ? 151 : 0;
  const hits = dice.filter((d) => d === +spot[1]).length; // n1..n6
  return hits ? hits + 1 : 0;
}

/* ---------- slots ---------- */
export const SLOT_SYMBOLS = [
  { s: 'Cherry', w: 30, pay: 5 }, { s: 'Lemon', w: 24, pay: 10 }, { s: 'Bell', w: 18, pay: 20 },
  { s: 'Star', w: 13, pay: 45 }, { s: 'Gem', w: 10, pay: 100 }, { s: 'Seven', w: 5, pay: 400 },
];
const CHERRY_PAIR = 1.5;
export const slotSpin = (r = rand) => [0, 1, 2].map(() => weighted(SLOT_SYMBOLS.map((x) => x.w), r));
export function slotPayout([a, b, c]) {
  if (a === b && b === c) return SLOT_SYMBOLS[a].pay;
  return [a, b, c].filter((x) => x === 0).length === 2 ? CHERRY_PAIR : 0;
}

/* ---------- plinko ---------- */
export const PLINKO_MULT = [25, 8, 3, 1.5, 1.1, 0.7, 0.4, 0.7, 1.1, 1.5, 3, 8, 25];
export const plinkoPath = (r = rand) => Array.from({ length: 12 }, () => (r() < 0.5 ? 0 : 1));

/* ---------- fortune wheel ---------- */
export const FORTUNE = [0, 1.5, 0, 2, 0, 1, 0, 3, 0, 1.5, 0, 1, 0, 2, 0, 1, 0, 5, 0, 1.5, 0, 1, 0, 2];

/* ---------- crash ---------- */
// P(point >= x) = 0.97 / x, so every cash-out target returns 97% on average.
export const crashPoint = (r = rand) => Math.max(1, Math.floor((97 / (1 - r()))) / 100);

/* ---------- mines ---------- */
export function minesMultiplier(mines, safe) {
  let m = 0.97;
  for (let i = 0; i < safe; i++) m *= (25 - i) / (25 - mines - i);
  return safe ? Math.floor(m * 100) / 100 : 1;
}

/* ---------- derby ---------- */
export const RACERS = [
  { name: 'Biscuit', color: 0xc8793a, w: 30 }, { name: 'Night Mail', color: 0x2b5c8a, w: 24 },
  { name: 'Old Penny', color: 0x4f8a4b, w: 18 }, { name: 'Paper Tiger', color: 0xe9a825, w: 13 },
  { name: 'Sister Rosa', color: 0x9c4f6b, w: 9 }, { name: 'Longshot Lou', color: 0xe8e2d0, w: 6 },
];
export const derbyOdds = (i) => Math.floor((92 / RACERS[i].w) * 10) / 10;
export const derbyWinner = (r = rand) => weighted(RACERS.map((x) => x.w), r);

/* ---------- keno (40 balls, 10 drawn) ---------- */
export const KENO_PAYS = {
  1: { 1: 3.8 }, 2: { 1: 1, 2: 10 }, 3: { 2: 3.5, 3: 40 }, 4: { 2: 1.3, 3: 10, 4: 120 },
  5: { 3: 6, 4: 30, 5: 500 }, 6: { 3: 2, 4: 13, 5: 130, 6: 2200 },
};
export const kenoDraw = () => shuffle(Array.from({ length: 40 }, (_, i) => i + 1)).slice(0, 10);
export const kenoPayout = (picks, drawn) =>
  KENO_PAYS[picks.length]?.[picks.filter((p) => drawn.includes(p)).length] || 0;

/* ---------- claw ---------- */
// Grab chance falls off with distance from the plush; dead centre is 85%.
export const clawChance = (dist) => Math.max(0, 0.85 - dist * 1.6);
