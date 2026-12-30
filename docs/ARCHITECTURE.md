# Architecture

```
index.html          shell, import map for Three.js
css/style.css       all styling
js/main.js          renderer, camera, input, frame loop
js/world.js         stations, townsfolk, tokens, delivery jobs
js/city.js          buildings, streets, props, traffic, day/night, weather
js/people.js        character and hat builder
js/nav.js           grid pathfinding (tested in Node)
js/engine.js        materials, meshes, textures, tweens, signs, cards, dice
js/games/*.js       one object per game: 3D model + controls
js/rules.js         pure odds and hand logic (tested in Node)
js/state.js         save, wallet, XP, quests, achievements, shop
js/ui.js            HUD, minimap, game panel, journal, toasts, tour
js/audio.js         synthesised sound and music
vendor/             Three.js, OutlineEffect, fonts
tests/              node --test
```

## Flow of a round

1. A control in the game panel calls `ctx.wager()`; chips move to `escrow` and are saved.
2. The game decides the result with `rules.js`, then animates it.
3. `ctx.settle(stake, payout, tags)` releases escrow, pays, records stats and XP, advances quests and achievements, and saves.

The result is always chosen before the animation, which only presents it.

## Getting around

Buildings, stations, people and the fountain are obstacles in `nav.js`. A click produces A* waypoints, then walking straight
between them where the line is clear. The front of each building is one painted canvas, reused for the town map thumbnails;
a second canvas of the same drawing drives the lit windows at night.

## Saving

One `localStorage` entry (`lucky-comet-save-v1`). On load it is checked field by field against the defaults, and any escrow is refunded.
Saves live in one browser; use Settings → Export to move them. Being client-side, they can be edited by the player, which is fine for play chips.

## Rendering

Toon materials with a three-step gradient, outlines from `OutlineEffect`. Canvas textures draw cards, wheels, signs and screens.
The Graphics setting lowers pixel ratio and turns off antialiasing.
