# Emberfall — Survive the Night

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/orangesummertime/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/orangesummertime/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A 2D canvas survival game, written in vanilla JavaScript — no libraries, no
network requests, just static files under `game/`.

You are dropped in the Emberfall wilds with only an axe. By day, gather wood
from pines, stone from boulders and emberberries from bushes. Before dark,
build a campfire — wolves will not step inside its warm ring — and a shelter
to heal through the night. Wolves hunt after dark: fight them off with the
axe, cook the meat they drop over your fire, and eat to keep hunger from
eating you. **Survive 3 nights to see the dawn.**

## How to play

- **WASD / arrows** — move
- **E** — gather (chop wood, mine stone, pick berries)
- **Space / click** — swing the axe
- **Q** — eat a berry · **F** — cook meat at a campfire
- **B** — build a campfire (3 wood + 2 stone) · **N** — build a shelter (6 wood + 4 stone)
- **C** — craft panel

Health, hunger, the day counter and your inventory are on the HUD; the
sun/moon dial shows how much daylight is left. Hunger drains over time and
an empty belly costs health, so every trip out is a trade: wood for the fire,
or berries for the belly.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/index.html` — the page; `game/src/main.js` — bootstrap and loop
- `game/src/sim.js` — game state, day/night clock, win/lose rules
- `game/src/world.js` — tile world generation and structures
- `game/src/player.js` — movement, gathering, fighting, eating, building
- `game/src/wolves.js` — wolf spawning and AI
- `game/src/render.js` — canvas drawing, night lighting
- `game/src/hud.js` — HUD, craft panel, title and end screens
- `game/src/input.js`, `game/src/audio.js`, `game/src/shots.js` — input, synth sounds, screenshot scenes
- `main.ts` — the make.fun entry program (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)
