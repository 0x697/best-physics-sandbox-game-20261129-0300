# Tumbleworks — best-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/0x697/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/0x697/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleworks is an original 2D physics sandbox that runs offline in a desktop browser from
static files — no network requests, no libraries, no build step. A custom verlet engine
(particles + distance constraints) makes every structure a real structure: beams carry
load, turn red as they strain, and snap; ropes only pull; springs bounce; wheels roll;
balloons lift; thrusters burn; boom barrels blow the whole thing apart.

## Play it

```sh
node serve.ts
# then open http://localhost:8080/
```

## What you build with

13 tools across the top toolbar: Move, Wood beam, Steel beam, Rope, Spring, Boulder,
Crate, Wheel, Balloon, Thruster, Anchor pin, Boom barrel, Eraser. Drag between two points
to place a beam, rope or spring — ends snap to nearby joints. Click to drop boulders,
crates, motor wheels, balloons and thrusters. Anchor pins a joint in place; right-click
erases. `A` / `D` (or arrow keys) drive motor wheels, `Space` pauses, `G` toggles
zero-gravity, `W` gusts wind, `B` detonates every barrel, `Z` undoes, `C` clears,
`R` rebuilds the demo scene, `H` shows help.

## Goals

Three goals pay +50 each: **Sky Tower** (build above the sky line and hold it 3 s),
**Canyon Bridge** (get a boulder across the canyon river), **Road Runner** (drive a
wheel past the finish flag). Breaking joints scores too — demolition is a feature.

## How it works

- `game/src/physics.js` — verlet particles, distance constraints, circle collision,
  break-by-strain, explosions, motors, wind and gravity.
- `game/src/builder.js` — every build action: snapping joints, beams, crates, wheels,
  balloons, thrusters, anchors, bombs, erase and undo.
- `game/src/materials.js` — what each material takes before it snaps.
- `game/src/goals.js` — the three goals, judged from the physics state alone.
- `game/src/render.js` — canvas drawing: sky, canyon river, toolbar, goals panel,
  stress-coloured beams, wheels, balloons, debris.
- `game/src/input.js` — mouse and keyboard in playfield coordinates.
- `game/src/audio.js` — sounds synthesized with WebAudio at run time, no audio files.
- `game/src/shots.js` — the four staged screenshot scenes (`?shot=tower|bridge|vehicle|blast`),
  built with the same builder and stepped through the same physics.
- `game/src/config.js`, `game/src/random.js`, `game/src/vec.js` — tuning, seeded RNG,
  vector helpers.

Screenshots in `screenshots/` are real renders of the game's own code (see `shots.json`
for the exact scene each one stages). `main.ts` hands the game in: it copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the vendored
`vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=swjweg7v&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
