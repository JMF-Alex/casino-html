# Design

## Pillars

1. **A town, not a lobby.** Every game is a place with a name, a building and a neighbour. Things happen between tables: walking, parcels, chat.
2. **Hand-made look.** Cel shading, ink lines, painted signs, brick courses, paper UI. No emoji, neon gradients or generic icon sets.
3. **Never lost.** Guided tour, rules on first visit, minimap, town map with a picture of every building.
4. **Honest fun.** Pretend chips, a visible house edge, a free refill when broke, and a way to earn without betting.

## Visual tokens (`css/style.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--ink` | `#22202a` | rules, shadows, text |
| `--paper` / `--paper-2` | `#f4ead5` / `#e8d9b8` | surfaces |
| `--tomato` | `#c1402a` | primary action, losses |
| `--mustard` | `#e9a825` | selection, delivery tracker |
| `--teal` / `--green` | `#1f6f69` / `#2f6b34` | focus and progress / wins |

Display type is Alfa Slab One, body is Karla. Borders are 2px ink with a solid offset shadow, never a blur.
Wins and losses always carry a + or − sign. Building paint lives in `VENUES` in `js/city.js`; each has its own roofline.

## Motion

Walk cycles with squash and stretch, drivers who stop for you, swaying trees, a fountain, buildings that sink when they block the
view, cards, dice and reels that arc and ease, confetti on wins. The **Animations** setting and `prefers-reduced-motion` cut decoration.

## Town layout

Three east-west streets with four avenues. North row: Paramount, Pennywhistle, Belvedere, Kite Hill, Raceway. Middle: Rosie's,
Brass Lantern, plaza, Velvet Room, Jade. South: Bodega, Tinker, Post Office, Quarry, Gumball. Bottom: shop, soda fountain, museum.
Every door faces south so one camera angle works everywhere. A town day lasts 7 minutes.

## Progression

- Delivery pay is `40 + 2 × distance`, rounded to 5, with `distance / 4 + 9` seconds on the clock.
- XP per round = `5 + stake / 10`. Level = `floor(sqrt(xp / 100)) + 1`; each level-up pays `level × 100`.
- Max bet by level: 100, 250, 500, 1,000, 2,500, 5,000 (one step every two levels).
- Daily allowance 500 to 1,700 by streak. Three daily errands. Bailout of 500 below 10 chips.
- Shop items are cosmetic only; nothing changes the odds.

## Audio

Synthesised in `js/audio.js`: short blips for actions, arpeggios for wins, a slow four-chord loop. Sound and music toggle separately.

## Voice

Short, friendly, second person. Say what happened and what to do next.
