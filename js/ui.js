// All DOM: HUD, minimap, game panel, journal, toasts, tutorial.
import * as St from './state.js';
import { S } from './state.js';
import { sfx } from './audio.js';
import { GAMES, PLACES, TOKEN_SPOTS } from './world.js';
import { VENUES, BOUNDS, ROADS, AVENUES, drawFacade } from './city.js';
import { PLUSHIES } from './games/arcade.js';

const $ = (s) => document.querySelector(s);
const fmt = (n) => Math.floor(n).toLocaleString('en-US');

// Element builder. Strings become text nodes, so saved data is never parsed as HTML.
export function h(tag, props = {}, ...kids) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids.flat().filter((k) => k != null && k !== false));
  return el;
}
export function button(label, onclick, className = '') {
  return h('button', { type: 'button', className, onclick: (e) => { sfx('click'); onclick(e); } }, label);
}

let world = null;
export const setWorld = (w) => (world = w);

/* ---------- effects ---------- */
export function toast({ text }) {
  const t = h('div', { className: 'toast' }, text);
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 4200);
}
export function confetti(count = 70) {
  if (!S.settings.motion) return;
  const colors = ['#d9482b', '#e9a825', '#1f7a73', '#2b5c8a', '#f4ead5'];
  for (let i = 0; i < count; i++) {
    const c = h('i', { className: 'confetti' });
    c.style.background = colors[i % colors.length];
    c.style.left = `${Math.random() * 100}vw`;
    document.body.append(c);
    c.animate([{ transform: 'translateY(-20px) rotate(0)' }, { transform: `translate(${(Math.random() - 0.5) * 240}px, 105vh) rotate(${Math.random() * 900}deg)` }],
      { duration: 1400 + Math.random() * 1400, easing: 'cubic-bezier(.25,.5,.6,1)' }).onfinish = () => c.remove();
  }
}
function floatText(text, cls) {
  const f = h('div', { className: `floater ${cls}` }, text);
  $('#hud').append(f);
  setTimeout(() => f.remove(), 1300);
}

/* ---------- HUD ---------- */
let shown = S.chips;
export function tickHud(dt) {
  if (shown !== S.chips) {
    shown = Math.abs(S.chips - shown) < 1 ? S.chips : shown + (S.chips - shown) * Math.min(1, dt * 8);
    $('#chips').textContent = fmt(shown);
  }
}
export function refreshHud() {
  const lvl = St.level();
  $('#chips').textContent = fmt(shown);
  $('#level').textContent = `Level ${lvl}`;
  $('#xpfill').style.width = `${((S.xp - St.xpFor(lvl)) / (St.xpFor(lvl + 1) - St.xpFor(lvl))) * 100}%`;
  $('#pname').textContent = S.settings.name;
  $('#mute').textContent = S.settings.sound || S.settings.music ? 'Sound on' : 'Muted';
  const claimable = St.bonusReady() || St.CAREER.some((c) => !S.claimed.includes(c.id) && c.n() >= c.goal);
  $('#questBtn').classList.toggle('alert', claimable);
  $('#bailout').hidden = !(S.chips < 10 && !S.escrow);
}

export function showJob(job, me, yaw) {
  const el = $('#job');
  el.hidden = !job;
  if (!job) return;
  const angle = Math.atan2(job.to.x - me.x, -(job.to.z - me.z)) + yaw;
  $('#jobArrow').style.transform = `rotate(${angle}rad)`;
  $('#jobText').textContent = `Parcel for ${job.to.venue}: ${Math.ceil(job.left)}s, pays ${job.pay}`;
}

export function drawMinimap(me, facing, job) {
  const c = $('#minimap').getContext('2d');
  const K = 2, px = (x) => (x - BOUNDS.x0) * K, pz = (z) => (z - BOUNDS.z0) * K;
  c.fillStyle = '#8fae6b'; c.fillRect(0, 0, 188, 152);
  c.fillStyle = '#4a4a55';
  for (const z of ROADS) c.fillRect(0, pz(z) - 5, 188, 10);
  for (const x of AVENUES) c.fillRect(px(x) - 4, 0, 8, 152);
  for (const s of world.stations) {
    c.fillStyle = s.color; c.fillRect(px(s.x) - 9, pz(s.z) - 11, 18, 10);
    c.strokeStyle = '#22202a'; c.lineWidth = 1; c.strokeRect(px(s.x) - 9, pz(s.z) - 11, 18, 10);
  }
  c.fillStyle = '#ffd23f';
  TOKEN_SPOTS.forEach(([x, z], i) => { if (!S.comets.includes(i) && Math.hypot(x - me.x, z - me.z) < 14) c.fillRect(px(x) - 2, pz(z) - 2, 4, 4); });
  if (job) { c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.beginPath(); c.arc(px(job.to.x), pz(job.to.z + 2.8), 5 + (performance.now() / 120) % 4, 0, 7); c.stroke(); }
  c.save(); c.translate(px(me.x), pz(me.z)); c.rotate(-facing);
  c.fillStyle = '#d9482b'; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(0, 7); c.lineTo(-5, -5); c.lineTo(5, -5); c.closePath(); c.fill(); c.stroke();
  c.restore();
}

/* ---------- game panel ---------- */
const CHIPS = [10, 50, 100, 250, 500, 1000, 2500, 5000];
let chosen = 10;
export let activeGame = null;
let busy = false;

export function openPanel(game, api, onClose) {
  activeGame = game;
  const panel = $('#panel');
  const msg = h('p', { className: 'msg', role: 'status' });
  const body = h('div', { className: 'body' });
  const chipBar = h('div', { className: 'chips', role: 'group', ariaLabel: 'Chip value' });
  const leave = button('Leave', () => { if (!busy) onClose(); }, 'leave');
  const paintChips = () => {
    if (chosen > St.maxBet()) chosen = St.maxBet();
    chipBar.replaceChildren(...CHIPS.filter((v) => v <= St.maxBet()).map((v) => {
      const b = button(v >= 1000 ? `${v / 1000}k` : String(v), () => { chosen = v; sfx('chip'); paintChips(); }, `chip c${v}`);
      b.setAttribute('aria-pressed', v === chosen);
      return b;
    }));
  };
  const say = (text, cls = '') => {
    msg.textContent = text;
    msg.className = 'msg';
    void msg.offsetWidth; // restart the pop animation
    msg.className = `msg pop ${cls}`;
  };
  const wagerExact = (n) => {
    if (!St.wager(n)) { say('Not enough chips. Try a smaller chip.', 'lose'); sfx('lose'); return false; }
    sfx('chip');
    return true;
  };
  const ctx = {
    say,
    chips: () => S.chips,
    stake: () => chosen,
    wagerExact,
    wager: () => (wagerExact(chosen) ? chosen : 0),
    settle(stake, payout, tags = []) {
      const net = Math.floor(payout) - stake;
      const level = St.level();
      St.settle(game.id, stake, payout, tags);
      if (tags.includes('prize') && net <= 0) {
        msg.className = 'msg pop win';
        sfx('bigwin');
        confetti(160);
      } else if (net > 0) {
        const big = net >= stake * 5;
        say(`${msg.textContent}  +${fmt(net)}`, 'win');
        floatText(`+${fmt(net)}`, 'win');
        sfx(big ? 'bigwin' : 'win');
        confetti(big ? 160 : 40);
      } else if (net < 0) {
        say(`${msg.textContent}  −${fmt(-net)}`, 'lose');
        sfx('lose');
      } else say(`${msg.textContent}  Stake returned.`);
      if (St.level() > level) { confetti(120); paintChips(); }
    },
    busy(v) { busy = v; leave.disabled = v; },
    line: (el, text) => el.appendChild(h('p', { className: 'info' }, text)),
    row: (el, cls = '') => el.appendChild(h('div', { className: `row ${cls}` })),
    btn: (el, label, fn, cls) => el.appendChild(button(label, fn, cls)),
  };
  panel.replaceChildren(
    h('header', {}, h('div', { className: 'title' }, h('h2', {}, VENUES[game.id].name), h('small', {}, game.name)),
      button('Rules', () => showHelp(game)), leave),
    game.fixedStake ? '' : chipBar, msg, body,
  );
  paintChips();
  api.panel(body, ctx);
  panel.hidden = false;
  if (!S.seenHelp.includes(game.id)) {
    S.seenHelp.push(game.id);
    St.save();
    showHelp(game);
  }
}
export function closePanel() {
  activeGame = null;
  busy = false;
  $('#panel').hidden = true;
}
export const panelBusy = () => busy;

/* ---------- dialogs ---------- */
function showDialog(...content) {
  const d = $('#popup');
  d.replaceChildren(...content);
  if (!d.open) d.showModal();
}
const closer = (label) => button(label, () => $('#popup').close(), 'primary');
export function showHelp(game) {
  showDialog(
    h('h2', {}, `How to play ${game.name}`),
    h('ul', {}, game.how.map((l) => h('li', {}, l))),
    closer('Got it'),
  );
}
export function showTalk(local) {
  showDialog(h('h2', {}, local.name), h('p', { className: 'speech' }, local.lines[local.said++ % local.lines.length]), closer('See you around'));
}

let tab = 'map';
let travel = () => {};
export const onTravel = (fn) => (travel = fn);
const GOSSIP = [
  'Basic strategy gets Blackjack’s house edge under 1%. Use the Hint button.',
  'The house always has a small edge. Pick a limit and enjoy the walk.',
  'Ten gold tokens are lying around town. Check the corners.',
  'European roulette has one zero. Much kinder than two.',
  'A low auto cash out at Kite Hill wins more often, though the average is the same.',
];

const bar = (n, goal) => h('div', { className: 'bar' }, h('i', { style: `width:${Math.min(100, (n / goal) * 100)}%` }));
const card = (title, text, extra, cls = '') => h('div', { className: `card ${cls}` }, h('b', {}, title), h('small', {}, text), extra);
const thumbs = {};
function thumbnail(id) {
  if (!thumbs[id]) {
    const c = h('canvas', { width: 320, height: Math.round(VENUES[id].h * 32), className: 'thumb' });
    drawFacade(c.getContext('2d'), VENUES[id], c.width, c.height);
    thumbs[id] = c;
  }
  return thumbs[id];
}

const TABS = {
  map: ['Town map', () => [h('p', {}, 'Take a cab straight to any door. A cab ride drops any parcel you are carrying.'), h('div', { className: 'grid' },
    [...GAMES, ...PLACES].map((g) => {
      const played = S.stats[g.id]?.rounds;
      const b = button('', () => { $('#menu').close(); travel(g.id); }, 'card venue');
      b.append(thumbnail(g.id), h('b', {}, VENUES[g.id].name), h('small', {}, `${g.name}. ${g.blurb}`),
        GAMES.includes(g) ? h('small', {}, played ? `${played} rounds played` : 'Not visited yet') : '');
      return b;
    }))]],
  quests: ['Journal', () => {
    const claim = St.bonusReady()
      ? button('Collect today’s allowance', () => { const a = St.claimBonus(); toast({ text: `+${a} chips` }); sfx('coin'); confetti(); renderMenu(); }, 'primary wiggle')
      : h('p', {}, `Allowance collected. ${S.bonus.streak} day(s) in a row. Come back tomorrow.`);
    return [claim,
      h('h3', {}, 'Today’s errands'),
      h('div', { className: 'grid' }, St.dailyQuests().map((q) => card(q.text, `Reward ${q.reward} · ${Math.min(q.n, q.goal)}/${q.goal}`, bar(q.n, q.goal), q.done ? 'done' : ''))),
      h('h3', {}, 'Getting to know the town'),
      h('div', { className: 'grid' }, St.CAREER.map((c) => {
        const n = c.n(), claimed = S.claimed.includes(c.id);
        return card(c.text, claimed ? 'Completed' : `Reward ${c.reward} · ${fmt(Math.min(n, c.goal))}/${fmt(c.goal)}`,
          !claimed && n >= c.goal ? button('Claim', () => { St.claimCareer(c.id); sfx('coin'); confetti(); renderMenu(); }, 'primary') : bar(claimed ? 1 : n, claimed ? 1 : c.goal),
          claimed ? 'done' : '');
      }))];
  }],
  post: ['Post Office', () => [
    h('p', {}, '“Parcels don’t walk themselves. Get it to the door before the clock runs out.”'),
    h('p', {}, `Deliveries made: ${S.deliveries}. Farther doors pay more. Hold Shift to run.`),
    world.jobs.active
      ? button('Return the parcel', () => { world.jobs.cancel(); renderMenu(); })
      : button('Take a parcel', () => { const j = world.jobs.start(); $('#menu').close(); toast({ text: `Deliver to ${j.to.venue}. Follow the arrow.` }); }, 'primary'),
  ]],
  shop: ['Odds & Ends', () => [h('p', {}, 'Looks only, paid with play chips.'), h('div', { className: 'grid' }, St.SHOP.map((i) => {
    const owned = S.owned.includes(i.id), on = S.equipped[i.slot] === i.id;
    const label = on ? (i.slot === 'hat' || i.slot === 'pet' ? 'Take off' : 'In use') : owned ? 'Use' : `Buy ${fmt(i.price)}`;
    const b = button(label, () => { if (!St.buyOrEquip(i.id)) toast({ text: 'Not enough chips yet.' }); else sfx('coin'); renderMenu(); }, owned ? '' : 'primary');
    b.disabled = !owned && S.chips < i.price;
    return card(i.name, i.slot === 'theme' ? 'weather' : i.slot, b, on ? 'done' : '');
  }))]],
  trophies: ['Museum', () => [
    h('h3', {}, `Stamp book ${S.achievements.length}/${St.ACHIEVEMENTS.length}`),
    h('div', { className: 'grid' }, St.ACHIEVEMENTS.map((a) => card(a.name, a.desc, null, S.achievements.includes(a.id) ? 'done stamped' : 'locked'))),
    h('h3', {}, `Gold tokens ${S.comets.length}/10`), bar(S.comets.length, 10),
    h('h3', {}, 'Plushies'),
    h('div', { className: 'grid' }, PLUSHIES.map((p) => card(p.name, S.plush[p.id] ? `You have ${S.plush[p.id]}` : 'Win it at Gumball Arcade',
      h('i', { className: 'dot', style: `background:#${p.color.toString(16).padStart(6, '0')}` }), S.plush[p.id] ? 'done' : 'locked'))),
  ]],
  bar: ['Soda Fountain', () => [
    h('p', {}, `“Afternoon, ${S.settings.name}. What’ll it be?”`),
    button('Marigold soda (100): +50% XP for 5 minutes', () => {
      if (S.chips < 100) return toast({ text: 'Not enough chips.' });
      S.chips -= 100; S.drinks++; S.boostUntil = Date.now() + 300000;
      St.commit(); sfx('coin'); toast({ text: 'XP boost active.' }); renderMenu();
    }, 'primary'),
    h('p', { className: 'speech' }, GOSSIP[Math.floor(Math.random() * GOSSIP.length)]),
  ]],
  stats: ['Ledger', () => {
    const rows = GAMES.filter((g) => S.stats[g.id]?.rounds).map((g) => {
      const s = S.stats[g.id], net = s.returned - s.wagered;
      return h('tr', {}, [g.name, fmt(s.rounds), `${Math.round((s.wins / s.rounds) * 100)}%`, fmt(s.wagered), `${net >= 0 ? '+' : '−'}${fmt(Math.abs(net))}`, fmt(s.best)].map((v) => h('td', {}, v)));
    });
    return [h('p', {}, `Rounds ${fmt(St.total('rounds'))} · Wins ${fmt(St.total('wins'))} · Level ${St.level()} · Max bet ${fmt(St.maxBet())}`),
      rows.length ? h('div', { className: 'scroll' }, h('table', {}, h('tr', {}, ['Game', 'Rounds', 'Win rate', 'Wagered', 'Net', 'Best win'].map((v) => h('th', {}, v))), rows)) : h('p', {}, 'Nothing written here yet.')];
  }],
  settings: ['Settings', () => {
    const toggle = (key, label) => h('label', {}, h('input', { type: 'checkbox', checked: S.settings[key], onchange: (e) => { S.settings[key] = e.target.checked; St.commit(); document.body.classList.toggle('calm', !S.settings.motion); } }), ` ${label}`);
    const code = h('textarea', { rows: 3, placeholder: 'Save code', ariaLabel: 'Save code' });
    return [
      h('label', {}, 'Your name ', h('input', { type: 'text', maxLength: 20, value: S.settings.name, onchange: (e) => { S.settings.name = e.target.value.trim() || 'High Roller'; St.commit(); } })),
      toggle('sound', 'Sound effects'), toggle('music', 'Music'), toggle('motion', 'Animations'),
      h('label', {}, 'Graphics ', h('select', { onchange: (e) => { S.settings.quality = e.target.value; St.save(); location.reload(); } },
        ['high', 'low'].map((q) => new Option(q, q, false, S.settings.quality === q)))),
      h('h3', {}, 'Your save'), code,
      h('div', { className: 'row' },
        button('Export', () => { code.value = St.exportSave(); code.select(); navigator.clipboard?.writeText(code.value).catch(() => {}); }),
        button('Import', () => {
          if (!code.value.trim() || !confirm('Replace your current progress with this save?')) return;
          try { St.importSave(code.value); location.reload(); } catch { toast({ text: 'That save code is not valid.' }); }
        }),
        button('Replay tutorial', () => { $('#menu').close(); startTutorial(); }),
        button('Erase progress', () => { if (confirm('Erase all chips, items and stamps? This cannot be undone.')) { St.resetSave(); location.reload(); } }, 'danger')),
    ];
  }],
  help: ['Guide', () => [
    h('h3', {}, 'Getting around'), h('p', {}, 'Click or tap where you want to go, or use WASD / arrow keys. Hold Shift to run. Drag to turn the camera, scroll to zoom.'),
    h('h3', {}, 'Doing things'), h('p', {}, 'Click a door or a person, or walk up and press E. Esc leaves a table. M opens the map, J your journal.'),
    h('h3', {}, 'Getting on'), h('p', {}, 'Rounds and deliveries give XP. Levels pay chips and raise the maximum bet. Errands, tokens, plushies and stamps pay too. If you run out, a free refill appears.'),
    h('h3', {}, 'House rules'),
    h('div', { className: 'row' }, GAMES.map((g) => button(g.name, () => showHelp(g)))),
    h('p', { className: 'tip' }, 'Port Marigold uses pretend chips only. Nothing here can be bought, sold or cashed out.'),
  ]],
};

export function renderMenu() {
  const menu = $('#menu');
  const scroll = menu.querySelector('.content')?.scrollTop || 0;
  const content = h('div', { className: 'content' }, TABS[tab][1]());
  menu.replaceChildren(
    h('nav', {}, Object.entries(TABS).map(([id, [label]]) => {
      const b = button(label, () => { tab = id; renderMenu(); });
      b.setAttribute('aria-current', id === tab);
      return b;
    }), button('Close', () => menu.close(), 'close')),
    content,
  );
  content.scrollTop = scroll;
}
export function openMenu(name) {
  tab = name;
  renderMenu();
  if (!$('#menu').open) $('#menu').showModal();
}

/* ---------- tutorial ---------- */
// Each step either waits for the player to do the thing (`done`) or for "Next".
let step = -1, probe = () => ({});
let base = {};
const STEPS = [
  { text: 'Welcome to Port Marigold. You’ve got play chips in your pocket and the whole town to walk. Quick tour?' },
  { text: 'Click or tap the ground to walk there (WASD or arrows work too).', done: (p) => p.moved > 4 },
  { text: 'Drag to look around, scroll to zoom. The little map bottom right shows where you are.' },
  { text: 'Go indoors, so to speak: click a building, or press M for a cab. The Paramount is a good start.', done: () => !!activeGame },
  { text: 'Pick a chip and play one round. “Rules” explains everything.', done: () => St.total('rounds') > base.rounds },
  { text: 'Open your Journal for today’s allowance and errands.', done: () => $('#menu').open && tab === 'quests' },
  { text: 'Last thing: the Post Office pays you to run parcels, townsfolk like to chat, and ten gold tokens are lying around. Enjoy!' },
];
export const setProbe = (fn) => (probe = fn);
export function startTutorial() { go(0); }
function go(i) {
  step = i;
  const coach = $('#coach');
  if (i >= STEPS.length || i < 0) {
    coach.hidden = true;
    step = -1;
    S.tutorial = true;
    St.save();
    return;
  }
  base = { rounds: St.total('rounds'), start: probe().pos };
  coach.hidden = false;
  coach.replaceChildren(
    h('b', {}, `Tour ${i + 1} of ${STEPS.length}`), h('p', {}, STEPS[i].text),
    h('div', { className: 'row' }, button('Skip tour', () => go(-1)), button(i === STEPS.length - 1 ? 'Finish' : 'Next', () => go(i + 1), 'primary')),
  );
}
export function tickTutorial() {
  if (step < 0 || !STEPS[step].done) return;
  const p = probe();
  const moved = base.start ? p.pos.distanceTo(base.start) : 0;
  if (STEPS[step].done({ moved })) { sfx('coin'); go(step + 1); }
}
