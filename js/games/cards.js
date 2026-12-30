// Card tables: Blackjack, Video Poker, Baccarat.
import * as R from '../rules.js';
import { THREE, box, mat, glow, group, table, chipStack, canvasTex, screen, text, dealCard, setCard, sign, tween } from '../engine.js';
import { sfx } from '../audio.js';

function shoe(g) {
  box(g, 0.5, 0.25, 0.35, mat(0x111111), 1.6, 1.12, -0.8);
  chipStack(g, -1.6, 1.02, -0.6, 0xe03131, 7);
  chipStack(g, -1.35, 1.02, -0.75, 0x1c7ed6, 5);
  chipStack(g, -1.1, 1.02, -0.85, 0x2b8a3e, 9);
}
const clear = (g) => { for (const c of [...g.children]) g.remove(c); };
async function deal(layer, card, x, z) {
  sfx('card');
  const c = dealCard(layer, card, x, z);
  await c.done;
  return c.mesh;
}

export const blackjack = {
  id: 'blackjack', name: 'Blackjack', blurb: 'Beat the dealer to 21',
  how: [
    'Get closer to 21 than the dealer without going over.',
    'Number cards count their number, J/Q/K count 10, Aces count 1 or 11.',
    'Hit takes a card. Stand keeps your hand. Double doubles the stake for exactly one more card.',
    'Dealer stands on 17. A natural blackjack pays 3:2.',
    'New here? Press Hint and the pit boss tells you the best-odds move.',
  ],
  setup(g) {
    table(g, 2.3, 1.5);
    shoe(g);
    const layer = group(g);
    let deck = [], player = [], dealer = [], hole = null, stake = 0;
    return {
      panel(el, ctx) {
        const info = ctx.line(el, 'Place your bet and press Deal.');
        const row = ctx.row(el);
        const draw = () => deck.pop();
        const x = (i, n = 0) => -0.6 + i * 0.34 + n;
        const show = () => { info.textContent = `You: ${R.handValue(player).total}   Dealer: ${hole ? '?' : R.handValue(dealer).total}`; };
        const give = async (hand, z) => {
          const c = draw();
          hand.push(c);
          await deal(layer, c, x(hand.length - 1), z);
        };
        const finish = async () => {
          enable(false);
          setCard(hole, dealer[1]); hole = null; sfx('card');
          if (R.handValue(player).total <= 21 && !R.isBlackjack(player)) {
            while (R.dealerHits(dealer)) await give(dealer, -0.45);
          }
          show();
          const mult = R.blackjackPayout(player, dealer);
          ctx.settle(stake, stake * mult, R.isBlackjack(player) ? ['blackjack'] : []);
          ctx.busy(false);
          dealBtn.disabled = false;
        };
        const act = async (fn) => { enable(false); await fn(); };
        const dealBtn = ctx.btn(row, 'Deal', async () => {
          const s = ctx.wager();
          if (!s) return;
          stake = s;
          dealBtn.disabled = true; ctx.busy(true); ctx.say('');
          clear(layer);
          deck = R.makeDeck(4); player = []; dealer = [];
          await give(player, 0.55);
          await give(dealer, -0.45);
          await give(player, 0.55);
          const c = draw(); dealer.push(c);
          hole = await deal(layer, null, x(1), -0.45);
          show();
          if (R.isBlackjack(player) || R.isBlackjack(dealer)) return finish();
          enable(true);
        }, 'primary');
        const hit = ctx.btn(row, 'Hit', () => act(async () => {
          await give(player, 0.55); show();
          if (R.handValue(player).total >= 21) await finish(); else enable(true);
        }));
        const stand = ctx.btn(row, 'Stand', () => act(finish));
        const dbl = ctx.btn(row, 'Double', () => act(async () => {
          if (!ctx.wagerExact(stake)) return enable(true);
          stake *= 2;
          await give(player, 0.55); show();
          await finish();
        }));
        const hint = ctx.btn(row, 'Hint', () => {
          ctx.say(`Basic strategy says: ${R.blackjackHint(player, dealer[0], player.length === 2 && ctx.chips() >= stake)}`);
        });
        const enable = (on) => {
          hit.disabled = stand.disabled = hint.disabled = !on;
          dbl.disabled = !on || player.length !== 2 || ctx.chips() < stake;
        };
        enable(false);
      },
    };
  },
};

export const videopoker = {
  id: 'videopoker', name: 'Video Poker', blurb: 'Jacks or Better',
  how: [
    'You get 5 cards. Tap cards (or their buttons) to HOLD the ones you want to keep.',
    'Press Draw to replace the rest once.',
    'A pair of Jacks or higher gets your money back; better hands pay more.',
    ...R.POKER_PAYS.map(([n, p]) => `${n}: ${p}×`),
  ],
  setup(g) {
    box(g, 3.4, 1, 1.4, mat(0x4a2f22), 0, 0.5, 0);
    box(g, 3.2, 0.06, 1.2, mat(0x1f6f69), 0, 1.01, 0);
    const layer = group(g, 0, 0.05, 0); // sits on the cabinet top, which is higher than a felt table
    const chart = canvasTex(512, 320, (c) => {
      c.fillStyle = '#2f3442'; c.fillRect(0, 0, 512, 320);
      R.POKER_PAYS.forEach(([n, p], i) => text(c, `${n} ··· ${p}×`, 256, 22 + i * 34, 26, i ? '#fff' : '#ffd43b'));
    });
    screen(g, 2.4, 1.5, chart, 0, 2.05, -0.7);
    let deck, hand = [], meshes = [], held = [], stake = 0, holding = false, toggle = null;
    const x = (i) => -1.0 + i * 0.5;
    return {
      pick(obj) { const i = meshes.indexOf(obj); if (i >= 0) toggle?.(i); },
      panel(el, ctx) {
        ctx.line(el, 'Deal, hold your keepers, then draw.');
        const holds = ctx.row(el, 'holds');
        const row = ctx.row(el);
        const holdBtns = [0, 1, 2, 3, 4].map((i) => ctx.btn(holds, '—', () => toggle(i)));
        toggle = (i) => {
          if (!holding) return;
          held[i] = !held[i];
          meshes[i].position.z = held[i] ? 0.02 : 0.2;
          holdBtns[i].setAttribute('aria-pressed', held[i]);
          sfx('click');
        };
        const label = (i) => { holdBtns[i].textContent = R.cardName(hand[i]); holdBtns[i].disabled = !holding; };
        const main = ctx.btn(row, 'Deal', async () => {
          main.disabled = true;
          if (!holding) {
            stake = ctx.wager();
            if (!stake) { main.disabled = false; return; }
            ctx.busy(true); ctx.say('');
            clear(layer);
            deck = R.makeDeck(); hand = []; meshes = []; held = [];
            for (let i = 0; i < 5; i++) {
              hand[i] = deck.pop();
              meshes[i] = await deal(layer, hand[i], x(i), 0.2);
              meshes[i].scale.setScalar(1.1);
            }
            holding = true;
            holdBtns.forEach((b, i) => { b.setAttribute('aria-pressed', false); label(i); });
            main.textContent = 'Draw';
          } else {
            holding = false;
            for (let i = 0; i < 5; i++) {
              label(i);
              if (held[i]) continue;
              hand[i] = deck.pop(); sfx('card');
              await tween(180, (k) => { meshes[i].scale.x = 1.1 * Math.abs(1 - 2 * k); if (k > 0.5) setCard(meshes[i], hand[i]); });
              label(i);
            }
            const r = R.pokerHand(hand);
            ctx.say(r.name ? `${r.name}!` : 'No winning hand.', r.pay ? 'win' : 'lose');
            ctx.settle(stake, stake * r.pay, r.name === 'Royal Flush' ? ['royal'] : []);
            ctx.busy(false);
            main.textContent = 'Deal';
          }
          main.disabled = false;
        }, 'primary');
        const hint = ctx.btn(row, 'Hint', () => {
          ctx.say('Tip: keep any paying hand, else 4 to a flush or straight, else a low pair, else your high cards (J–A).');
        });
        hint.title = 'Simple strategy';
        holdBtns.forEach((b) => (b.disabled = true));
      },
    };
  },
};

export const baccarat = {
  id: 'baccarat', name: 'Baccarat', blurb: 'Player, Banker or Tie',
  how: [
    'Bet on which side ends closer to 9: Player or Banker. You can also bet on a Tie.',
    'Tens and face cards count 0, Aces 1. Only the last digit of the total counts.',
    'Cards are drawn automatically by fixed rules, so just pick a side.',
    'Player pays 1:1, Banker 0.95:1, Tie 8:1. A tie returns Player and Banker bets.',
  ],
  setup(g) {
    table(g, 2.3, 1.4, 0x7a1231);
    shoe(g);
    sign(g, 'PLAYER   •   BANKER', '#ffd43b', 0, 2.8, -1.4, 3.2);
    const layer = group(g);
    return {
      panel(el, ctx) {
        const info = ctx.line(el, 'Choose a side to deal.');
        const row = ctx.row(el);
        const btns = [['player', 'Player 1:1'], ['banker', 'Banker 0.95:1'], ['tie', 'Tie 8:1']].map(([side, label]) =>
          ctx.btn(row, label, async () => {
            const stake = ctx.wager();
            if (!stake) return;
            btns.forEach((b) => (b.disabled = true)); ctx.busy(true); ctx.say('');
            clear(layer);
            const deck = R.makeDeck(6);
            const r = R.baccaratDeal(() => deck.pop());
            for (let i = 0; i < 3; i++) {
              if (r.player[i]) await deal(layer, r.player[i], -1.45 + i * 0.45, 0.25);
              if (r.banker[i]) await deal(layer, r.banker[i], 0.55 + i * 0.45, 0.25);
            }
            info.textContent = `Player ${R.bacTotal(r.player)}  —  Banker ${R.bacTotal(r.banker)}`;
            const mult = R.baccaratPayout(side, r.winner);
            ctx.say(r.winner === 'tie' ? 'Tie!' : `${r.winner === 'player' ? 'Player' : 'Banker'} wins.`);
            ctx.settle(stake, stake * mult);
            ctx.busy(false);
            btns.forEach((b) => (b.disabled = false));
          }, 'primary'));
      },
    };
  },
};
