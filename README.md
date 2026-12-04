# Dust of the Titans — Astro-Archaeologist

[![Bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/rank/slothanabot/space-game-b.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/reward/slothanabot/space-game-b.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A space exploration game built for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## The game

Command the **Scarab-IV Automated Rover** across three alien dig sites — VESKAR (Rust Wastes), THALEA (Glass Ice Fields), ORROK (The Violet Canyons). Traverse procedurally generated terrain, deploy the seismic scanner to locate buried anomalies, drill into colossal Titan monoliths, and recover all **4 Titan Relics** before your battery dies in a dust storm.

- **Drive** with W/S (forward/reverse) and steer with A/D — the rover tilts with the slope and kicks up dust.
- **Scan** with E (or click): the seismic scanner pings the nearest buried anomaly with distance, direction and burial depth.
- **Drill** with E when close to a site — the parking brake locks the treads while the bit bites.
- **Map** with M: the surface navigation map shows craters (storm shelter), storm fronts and anomaly waypoints.
- **Survive**: battery drains with driving and drilling, solar panels recharge by day, and dust storms force you into crater shadows.

## Play it

Serve `game/` with any static server and open `game/index.html` — no network requests, no build step.

## Files

- `game/index.html` — page shell loading the scripts below
- `game/src/constants.js` — planets, rover specs, resource tables
- `game/src/gamestate.js` — mission state, inventory, clock, log
- `game/src/terrain.js` — procedural hills, craters, monoliths, dig sites
- `game/src/rover.js` — tread physics, suspension, drill arm, dust
- `game/src/sfx.js` — synthesised Web Audio: engine hum, drill, radar ping
- `game/src/ui.js` — sky, HUD, mission log, map, scanner, title/end screens
- `game/src/main.js` — game loop, input, camera, storm/daylight clocks
- `main.ts` — hand-in program: copies `game/` + `screenshots/` and writes `dossier.json`

MIT licensed. All art, names and sounds are original.
