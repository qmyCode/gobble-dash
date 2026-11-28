# GOBBLE DASH — The Great Turkey Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/qmyCode/gobble-dash/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/qmyCode/gobble-dash/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

A 3D endless runner for **turkey-run-game-01** on make.fun. You are the turkey.
Thanksgiving is coming, the farmer has his carving knife out, and the only way
off the menu is through the **Freedom Gate at 1,000 m**.

Built with [Three.js](https://threejs.org) (vendored under `game/vendor/`, no
network needed — the game runs fully offline from its own files). All models
are built from Three.js primitives; all music and sound effects are
synthesized live with WebAudio. No assets were copied from anywhere.

## The run

- **3 lanes**, smooth lane changes, real jump physics and slides.
- **Three stages** with their own scenery and hazards:
  - **0–350 m — The Farmyard:** hay bales, fences, low branches, corn fields.
  - **350–700 m — The Farmhouse Porch:** crates, tables to slide under.
  - **700–1,000 m — The Kitchen:** glowing ovens block whole lanes, knife
    racks hang low, and the farmer recovers his breath slower here — wait,
    no: *you* recover slower here.
- **The chase:** stumbling shrinks the farmer's gap fast; clean running
  restores it slowly. Gap hits zero — or three stumbles while he's close —
  and you're caught. The FARMER bar in the HUD shows how close he is.
- **Scoring:** 1 point per metre, corn +25, pumpkin +15, golden corn +100,
  near-miss +10 ("Close one!"), +500 for escaping through the gate.
- **Feel:** speed ramps 14 → 30 m/s with FOV stretch, camera shake, hitstop,
  squash-and-stretch, dust puffs and falling autumn leaves.

## Controls

| Input | Action |
| --- | --- |
| ◀ ▶ or A / D (or click screen sides) | Switch lane |
| ▲ / W / Space (or click centre) | Jump |
| ▼ / S | Slide (slam down mid-air) |
| P / Esc | Pause |
| M | Mute |
| Enter | Start / restart |

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` (root resolved from
  `import.meta.url`, never the working directory).
- `game/index.html` — page + all DOM overlays (title, HUD, pause, end screens).
- `game/js/` — `main.js` (state machine, physics, chase AI), `world.js`
  (recycled track segments, stage theming, leaves, gate), `turkey.js`,
  `farmer.js`, `obstacles.js` (pooled pattern spawner), `input.js`,
  `ui.js`, `audio.js` (WebAudio synth).
- `game/vendor/three.min.js` — Three.js r152 UMD build, vendored for offline play.
- `screenshots/` — four real renders of the game (title, farmyard, kitchen, caught).

## Play locally

Serve the folder with any static server, e.g. `node serve.ts` from the kit
starter pattern, or `python3 -m http.server -d game 8080`, then open
`http://localhost:8080`.
