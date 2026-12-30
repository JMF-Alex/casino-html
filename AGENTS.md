# Agent guide

Port Marigold: a static, cartoon 3D town with play-money casino games, for GitHub Pages.

## Commands

- Serve: `npx serve .` (ES modules need HTTP, not `file://`)
- Test: `node --test`
- Syntax check: `node --check js/<file>.js`

There is no build, bundler or package.json. Keep it that way.

## Rules

- **Play money only.** No purchases, payments, accounts, ads or cash-out language.
- **Relative paths only** (`./`, `../`). Pages serves from `/<repo>/`.
- **No CDNs or new dependencies.** Three.js is vendored in `vendor/`; `index.html` maps the bare name `three` to it.
- Odds, hands and payouts live in `js/rules.js` (no DOM). Payouts are the **total returned**, stake included.
  Any paytable change must keep the RTP tests in `tests/rules.test.mjs` passing (return below 100%).
- Chips move only through `ctx.wager` / `ctx.wagerExact` and `ctx.settle`, so escrow, stats, XP and quests stay correct.
- While a round is running call `ctx.busy(true)`; it blocks leaving the table. Always end with `ctx.busy(false)`.
- Never put saved or typed text into `innerHTML`; use `h()` from `js/ui.js`.
- Save data: add new fields to `fresh()` in `js/state.js`. Keep the key `lucky-comet-save-v1`; renaming it wipes players.
- Respect `S.settings.motion`, keep buttons keyboard-reachable, and check a 390px-wide screen.
- All art is original. Do not add copyrighted characters, music or brand names.
- No emoji in the UI or on textures: draw it, or write the word.

## Add a game

1. Put its rules in `js/rules.js` and add a test.
2. In a file under `js/games/`, export:

```js
export const mygame = {
  id: 'mygame', name: 'My Game', blurb: 'Short tagline', how: ['Rule line', '...'],
  view: { pos: [0, 3.6, 4.2], look: [0, 1.1, 0] }, // optional camera, relative to the station
  setup(group) {                 // build the 3D model once
    return {
      panel(el, ctx) {},         // build controls each time the table opens
      pick(object3d) {},         // optional: click on the 3D model
      key(arrowKey) {},          // optional
      update(dtMs) {},           // optional per-frame hook
    };
  },
};
```

3. Add its building to `VENUES` in `js/city.js` and `[mygame, x, z]` to `LAYOUT` in `js/world.js`, clear of roads.
4. Update the game counts in `js/state.js` (`c8`, `tourist`), the README and `docs/GAMES.md`.
