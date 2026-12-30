// Player profile: wallet, progression, persistence. UI listens through `on`.
import { shuffle } from './rules.js';

const KEY = 'lucky-comet-save-v1';
export const START_CHIPS = 2000;

const fresh = () => ({
  chips: START_CHIPS, escrow: 0, xp: 0,
  stats: {}, // gameId -> { rounds, wins, wagered, returned, best }
  achievements: [], claimed: [], // claimed career mission ids
  daily: { date: '', quests: [] }, bonus: { date: '', streak: 0 },
  owned: ['suit-crimson', 'theme-neon'], equipped: { suit: 'suit-crimson', hat: null, pet: null, theme: 'theme-neon' },
  plush: {}, comets: [], tutorial: false, seenHelp: [], drinks: 0, boostUntil: 0, bailouts: 0, deliveries: 0,
  settings: { sound: true, music: true, motion: true, quality: 'high', name: 'High Roller' },
});

// Keeps only values whose type matches the default, so a bad or hand-edited save cannot crash the game.
function sanitize(def, val) {
  if (Array.isArray(def)) return Array.isArray(val) ? val : def;
  if (def === null) return typeof val === 'string' ? val : null;
  if (typeof def === 'object') {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return def;
    if (!Object.keys(def).length) return val;
    return Object.fromEntries(Object.keys(def).map((k) => [k, sanitize(def[k], val[k])]));
  }
  if (typeof def === 'number') return Number.isFinite(val) && val >= 0 ? val : def;
  return typeof val === typeof def ? val : def;
}

function load() {
  let s = fresh();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) s = sanitize(fresh(), JSON.parse(raw));
  } catch (e) { console.warn('Save could not be read, starting fresh.', e); }
  // A round interrupted by a reload gives the stake back.
  s.chips += s.escrow;
  s.escrow = 0;
  return s;
}

export const S = load();
const listeners = [];
export const on = (fn) => listeners.push(fn);
const emit = (type, data) => listeners.forEach((fn) => fn(type, data));

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage full or blocked: keep playing */ }
}
export function commit() { checkAchievements(); save(); emit('change'); }

export const exportSave = () => btoa(unescape(encodeURIComponent(JSON.stringify(S))));
export function importSave(code) {
  const data = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); // throws on garbage
  if (typeof data?.chips !== 'number') throw new Error('Not a Lucky Comet save');
  localStorage.setItem(KEY, JSON.stringify(sanitize(fresh(), data)));
}
export function resetSave() { localStorage.removeItem(KEY); }

/* ---------- levels ---------- */
export const level = () => Math.floor(Math.sqrt(S.xp / 100)) + 1;
export const xpFor = (lvl) => (lvl - 1) ** 2 * 100;
const BET_CAPS = [100, 250, 500, 1000, 2500, 5000];
export const maxBet = () => BET_CAPS[Math.min(BET_CAPS.length - 1, Math.floor((level() - 1) / 2))];

export function addXp(n) {
  const before = level();
  S.xp += Math.round(n * (Date.now() < S.boostUntil ? 1.5 : 1));
  for (let l = before + 1; l <= level(); l++) {
    S.chips += l * 100;
    emit('toast', { text: `Level ${l}! +${l * 100} chips` });
  }
}

/* ---------- wagering ---------- */
export function wager(amount) {
  if (!Number.isInteger(amount) || amount <= 0 || amount > S.chips) return false;
  S.chips -= amount;
  S.escrow += amount;
  save(); emit('change');
  return true;
}
// Ends a round: `stake` leaves escrow, `payout` (stake included) enters the wallet.
export function settle(game, stake, payout, tags = []) {
  payout = Math.floor(payout);
  S.escrow = Math.max(0, S.escrow - stake);
  S.chips += payout;
  const st = (S.stats[game] ||= { rounds: 0, wins: 0, wagered: 0, returned: 0, best: 0 });
  const won = payout > stake || tags.includes('prize'); // a plush is a win even with no chips back
  st.rounds++; st.wagered += stake; st.returned += payout;
  if (won) { st.wins++; st.best = Math.max(st.best, payout - stake); }
  addXp(5 + stake / 10);
  progress({ game, stake, payout, won, tags });
  commit();
}

export const total = (key) => Object.values(S.stats).reduce((s, g) => s + (g?.[key] || 0), 0);
const gamesPlayed = () => Object.keys(S.stats).filter((k) => S.stats[k].rounds).length;

/* ---------- daily bonus ---------- */
const today = () => new Date().toLocaleDateString('sv'); // YYYY-MM-DD, local time
export const bonusReady = () => S.bonus.date !== today();
export function delivered(pay) {
  S.chips += pay;
  S.deliveries++;
  addXp(20);
  commit();
}
export function claimBonus() {
  if (!bonusReady()) return 0;
  const y = new Date(); y.setDate(y.getDate() - 1);
  S.bonus.streak = S.bonus.date === y.toLocaleDateString('sv') ? S.bonus.streak + 1 : 1;
  S.bonus.date = today();
  const amount = 300 + 200 * Math.min(S.bonus.streak, 7);
  S.chips += amount;
  commit();
  return amount;
}
export function bailout() {
  if (S.chips >= 10 || S.escrow) return false;
  S.chips += 500; S.bailouts++;
  commit();
  return true;
}

/* ---------- daily quests ---------- */
const QUESTS = {
  rounds: { text: 'Play 20 rounds', goal: 20, reward: 400, inc: () => 1 },
  wins: { text: 'Win 8 rounds', goal: 8, reward: 500, inc: (e) => +e.won },
  variety: { text: 'Play 4 different games', goal: 4, reward: 600, inc: () => 0 },
  wager: { text: 'Wager 2,000 chips in total', goal: 2000, reward: 500, inc: (e) => e.stake },
  big: { text: 'Win 500+ chips in one round', goal: 1, reward: 600, inc: (e) => +(e.payout - e.stake >= 500) },
  cards: { text: 'Play 10 card-table rounds', goal: 10, reward: 400, inc: (e) => +['blackjack', 'videopoker', 'baccarat'].includes(e.game) },
  slots: { text: 'Spin the slots 25 times', goal: 25, reward: 350, inc: (e) => +(e.game === 'slots') },
  crash: { text: 'Cash out a balloon at 2.00× or more, 3 times', goal: 3, reward: 550, inc: (e) => +e.tags.includes('crash2') },
};
export function dailyQuests() {
  if (S.daily.date !== today()) {
    S.daily = { date: today(), games: [], quests: shuffle(Object.keys(QUESTS)).slice(0, 3).map((id) => ({ id, n: 0, done: false })) };
    save();
  }
  return S.daily.quests.filter((q) => QUESTS[q.id]).map((q) => ({ ...QUESTS[q.id], ...q }));
}
function progress(e) {
  dailyQuests();
  S.daily.games = [...new Set([...(S.daily.games || []), e.game])];
  for (const q of S.daily.quests) {
    const def = QUESTS[q.id];
    if (!def || q.done) continue;
    q.n = q.id === 'variety' ? S.daily.games.length : q.n + def.inc(e);
    if (q.n >= def.goal) {
      q.done = true;
      S.chips += def.reward;
      addXp(50);
      emit('toast', { text: `Quest done: ${def.text}. +${def.reward}` });
    }
  }
  if (e.tags.includes('jackpot')) unlock('jackpot');
  if (e.tags.includes('blackjack')) unlock('natural');
  if (e.tags.includes('royal')) unlock('royal');
  if (e.tags.includes('straightup')) unlock('straightup');
  if (e.tags.includes('crash10')) unlock('moonshot');
  if (e.tags.includes('mines10')) unlock('sapper');
  if (e.tags.includes('triple')) unlock('triple');
  if (e.tags.includes('longshot')) unlock('longshot');
  if (e.payout - e.stake >= 5000) unlock('whale');
}

/* ---------- career: the guided path through the casino ---------- */
const rounds = (g) => S.stats[g]?.rounds || 0;
export const CAREER = [
  { id: 'c1', text: 'Play your first round', reward: 200, n: () => total('rounds'), goal: 1 },
  { id: 'c11', text: 'Make 3 deliveries for the Post Office', reward: 250, n: () => S.deliveries, goal: 3 },
  { id: 'c2', text: 'Spin the slots 10 times', reward: 300, n: () => rounds('slots'), goal: 10 },
  { id: 'c3', text: 'Play 5 hands of Blackjack', reward: 300, n: () => rounds('blackjack'), goal: 5 },
  { id: 'c4', text: 'Try 5 different games', reward: 500, n: gamesPlayed, goal: 5 },
  { id: 'c5', text: 'Reach level 4', reward: 800, n: level, goal: 4 },
  { id: 'c6', text: 'Find 5 hidden gold tokens', reward: 800, n: () => S.comets.length, goal: 5 },
  { id: 'c7', text: 'Win a plushie from the claw machine', reward: 500, n: () => Object.keys(S.plush).length, goal: 1 },
  { id: 'c8', text: 'Try every game in the house', reward: 2000, n: gamesPlayed, goal: 13 },
  { id: 'c9', text: 'Reach level 10', reward: 3000, n: level, goal: 10 },
  { id: 'c10', text: 'Hold 25,000 chips', reward: 5000, n: () => S.chips, goal: 25000 },
];
export function claimCareer(id) {
  const c = CAREER.find((x) => x.id === id);
  if (!c || S.claimed.includes(id) || c.n() < c.goal) return false;
  S.claimed.push(id);
  S.chips += c.reward;
  addXp(100);
  commit();
  return true;
}

/* ---------- achievements ---------- */
export const ACHIEVEMENTS = [
  ['first', 'First Steps', 'Play a round', () => total('rounds') >= 1],
  ['regular', 'Regular', 'Play 100 rounds', () => total('rounds') >= 100],
  ['veteran', 'Veteran', 'Play 1,000 rounds', () => total('rounds') >= 1000],
  ['winner', 'On the Board', 'Win 50 rounds', () => total('wins') >= 50],
  ['tourist', 'Grand Tour', 'Try all 13 games', () => gamesPlayed() >= 13],
  ['rich', 'Comfortable', 'Hold 10,000 chips', () => S.chips >= 10000],
  ['tycoon', 'Tycoon', 'Hold 100,000 chips', () => S.chips >= 100000],
  ['whale', 'Whale', 'Net 5,000 in one round'],
  ['jackpot', 'Lucky Sevens', 'Hit three 7s on the slots'],
  ['natural', 'Natural', 'Get a blackjack'],
  ['royal', 'Royalty', 'Draw a Royal Flush'],
  ['straightup', 'Straight Up', 'Win a single-number roulette bet'],
  ['moonshot', 'Moonshot', 'Cash out a balloon at 10×'],
  ['sapper', 'Sapper', 'Clear 10 safe tiles at the quarry'],
  ['triple', 'Triple Threat', 'Win a triple bet in Sic Bo'],
  ['longshot', 'Long Shot', 'Back Longshot Lou and win'],
  ['comets', 'Token Hunter', 'Find all 10 gold tokens', () => S.comets.length >= 10],
  ['plush', 'Plush Collector', 'Collect all 6 plushies', () => Object.keys(S.plush).length >= 6],
  ['fashion', 'Dressed to Win', 'Own 8 shop items', () => S.owned.length >= 8],
  ['loyal', 'Loyal Guest', 'Reach a 7-day bonus streak', () => S.bonus.streak >= 7],
  ['barfly', 'Barfly', 'Order 5 drinks', () => S.drinks >= 5],
  ['phoenix', 'Phoenix', 'Come back from an empty wallet', () => S.bailouts >= 1],
  ['courier', 'Town Courier', 'Make 10 deliveries', () => S.deliveries >= 10],
  ['level10', 'Star Guest', 'Reach level 10', () => level() >= 10],
].map(([id, name, desc, test]) => ({ id, name, desc, test }));

export function unlock(id) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a || S.achievements.includes(id)) return;
  S.achievements.push(id);
  S.chips += 250;
  emit('toast', { text: `Stamp collected: ${a.name} (+250)` });
}
function checkAchievements() {
  for (const a of ACHIEVEMENTS) if (a.test?.()) unlock(a.id);
}

/* ---------- shop (cosmetics only) ---------- */
export const SHOP = [
  { id: 'suit-crimson', slot: 'suit', name: 'Crimson Suit', price: 0, color: 0xd9482b },
  { id: 'suit-azure', slot: 'suit', name: 'Azure Suit', price: 800, color: 0x2b5c8a },
  { id: 'suit-emerald', slot: 'suit', name: 'Emerald Suit', price: 800, color: 0x4f8a4b },
  { id: 'suit-gold', slot: 'suit', name: 'Solid Gold Suit', price: 15000, color: 0xe9a825 },
  { id: 'hat-top', slot: 'hat', name: 'Top Hat', price: 1500 },
  { id: 'hat-party', slot: 'hat', name: 'Party Cone', price: 600 },
  { id: 'hat-halo', slot: 'hat', name: 'Halo', price: 6000 },
  { id: 'hat-crown', slot: 'hat', name: 'Crown', price: 25000 },
  { id: 'pet-comet', slot: 'pet', name: 'Blue Firefly', price: 4000, color: 0x5fb3c9 },
  { id: 'pet-ember', slot: 'pet', name: 'Ember Firefly', price: 9000, color: 0xe8722c },
  // Sky and weather. `at` freezes the time of day (0 to 1); without it the clock runs.
  { id: 'theme-neon', slot: 'theme', name: 'Town Clock', price: 0 },
  { id: 'theme-gold', slot: 'theme', name: 'Endless Sunset', price: 5000, at: 0.58 },
  { id: 'theme-ocean', slot: 'theme', name: 'Rainy Night', price: 5000, at: 0.75, weather: 'rain' },
  { id: 'theme-space', slot: 'theme', name: 'Snow Day', price: 12000, at: 0.3, weather: 'snow' },
];
export function buyOrEquip(id) {
  const item = SHOP.find((x) => x.id === id);
  if (!item) return false;
  if (!S.owned.includes(id)) {
    if (S.chips < item.price) return false;
    S.chips -= item.price;
    S.owned.push(id);
  }
  S.equipped[item.slot] = S.equipped[item.slot] === id && (item.slot === 'hat' || item.slot === 'pet') ? null : id;
  commit();
  emit('cosmetics');
  return true;
}
// Falls back to the free item so an edited save cannot leave the hall without a suit or theme.
export const equipped = (slot) => SHOP.find((x) => x.id === S.equipped[slot] && x.slot === slot) || SHOP.find((x) => x.slot === slot && x.price === 0);
