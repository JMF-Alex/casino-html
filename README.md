# Port Marigold

A little cartoon town that runs in the browser. Walk the streets, play 13 games in their own buildings, run parcels for
the Post Office, talk to the locals and fill your stamp book. **Play chips only**: nothing can be bought, sold or cashed out.

No build step, no server, no tracking. Plain HTML, CSS and JavaScript with local copies of Three.js and two fonts.

## Run it

ES modules do not load from `file://`, so serve the folder:

```sh
npx serve .
```

Then open the printed URL. Run the tests with `node --test` (Node 20+).

## Publish on GitHub Pages

See [docs/DEPLOY.md](docs/DEPLOY.md). In short: push this folder to a repository and enable Pages from the `main` branch, root folder.

## What’s in town

| Building | Game | Building | Game |
| --- | --- | --- | --- |
| The Paramount | Slots | The Brass Lantern | Blackjack |
| Pennywhistle Fair | Money Wheel | The Velvet Room | Baccarat |
| Hotel Belvedere | Roulette | Jade Teahouse | Sic Bo |
| Kite Hill Balloons | Balloon (crash) | Corner Bodega | Keno |
| Dockside Raceway | Derby | Tinker's Workshop | Peg Drop (plinko) |
| Rosie's Diner | Video Poker | Quarry & Co. | Quarry Dig (mines) |
| | | Gumball Arcade | Claw Machine |

Also: a Post Office with timed delivery jobs, a gift shop, a soda fountain, a museum, five townsfolk to chat with, a
day/night cycle and weather, traffic, a minimap, a guided tour, XP and levels, daily errands, stamps, 10 hidden gold
tokens, plushies, a ledger of your play, and save export/import.

## Controls

| Action | Mouse / touch | Keyboard |
| --- | --- | --- |
| Walk (routes around buildings) | Click or tap | WASD / arrows, Shift to run |
| Turn camera / zoom | Drag / scroll | |
| Enter a building, talk | Click it | E when close |
| Leave a table | Leave | Esc |
| Town map / Journal | Buttons, minimap | M / J |

## Docs

- [docs/GAMES.md](docs/GAMES.md): rules, paytables, house edge
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the code fits together
- [DESIGN.md](DESIGN.md): visual and game design
- [CLAUDE.md](CLAUDE.md) / [AGENTS.md](AGENTS.md): guidance for AI coding agents

## Credits

[Three.js](https://threejs.org) (MIT, `vendor/THREE-LICENSE.txt`). Fonts: Alfa Slab One and Karla (SIL OFL, `vendor/FONTS-LICENSE.txt`).
The buildings, characters and symbols are drawn in code and the sound is synthesised.
