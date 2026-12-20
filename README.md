# Aurora Fjord Rescue — 12 sorties, 4 airframes, 18 refits, 3 storm fronts

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/jajanb923-netizen/best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/jajanb923-netizen/best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

Entry for the make.fun bounty: https://make.fun/bounty/best-flight-game-20261220-1200

Fly a rescue ski-plane over the aurora-lit Nordlys fjord: **12 sorties**
(checkride rings, skier and fishing-boat flare rescues, medicine and lodge
crate drops, a night medevac, a 13 m/s crosswind landing, a low-fuel ferry,
**3 storm fronts** with push-through-or-divert radio calls, a whiteout return
and the 10-ring Aurora Grand Rescue), **4 airframes** (Fjell Cub, Fjord Otter,
Aurora Beaver, Lynx STOL), **18 refits** (turbocharger, weather radar, de-ice
boots, rescue winch…), ring gates with beacon pillars, crosswind crab and
gusts, storm icing, fuel burn, five-subsystem damage (engine/wing/skis/
avionics/hull), stall buffet, flaps, PAPI graded ice landings (S/A/B/C/D),
a lit **8-gauge cockpit** with attitude ball and MFD moving map, chase and
cockpit cameras, procedural engine/wind/chime/radio audio, 8 medals and a
persistent career log.

## Play

Serve `game/` with any static server and open `index.html` in desktop Chrome —
no network, no build step, no dependencies.

- ENTER fly · ↑↓ choose sortie · 1–4 airframe · B refit hangar
- A/D or ←/→ bank · ↑/↓ pitch · mouse steers
- W/S throttle · SPACE drop rescue sled/crate · F flaps
- Y/N storm-front decision · C cockpit/chase · P pause · R restart · M mute · ESC hangar

## Layout

- `game/src/world-fjord.js` — fjord heightfield, villages, ice runways, ring courses, flare sites
- `game/src/flight-physics.js` — lift/stall/wind/icing/fuel/damage, PAPI landing judge
- `game/src/missions-career.js` — 12 sorties, 4 airframes, 18 refits, medals, career log
- `game/src/render-sky-aurora.js` — aurora ribbons, stars, moon, storm deck, precipitation
- `game/src/render-terrain-water.js` — projected fjord mesh, water glitter, runways, rings, flares
- `game/src/render-aircraft-cockpit.js` — rescue ski-plane and lit eight-gauge panel
- `game/src/hud-instruments.js` — ALT/SPD/HDG tapes, compass, MFD map, hangar, score card
- `game/src/input-controls.js`, `game/src/audio-procedural.js`
- `main.ts` hands `game/` + `screenshots/` in and writes the dossier.
