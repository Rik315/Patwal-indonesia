# PATWAL INDONESIA - Architecture & Feature Plan

## Principles
- Simulation is pure JavaScript (no DOM, no WebGL) so it runs and is tested in Node.
- Rendering, audio and UI only read simulation state and listen to events.
- One build step inlines everything into a single `dist/index.html`.

## Modules (load order)
| File | Responsibility |
|---|---|
| src/core.js | math, seeded RNG, event bus, content data (lines, vehicles, VIPs, missions) |
| src/world.js | road grid, left-hand lanes, turn curves, routing, signals |
| src/vehicles.js | civilian / emergency AI, yielding, priority |
| src/police.js | traffic officer state machine |
| src/dialogue.js | dialogue event manager (cooldowns, personalities, distance) |
| src/game.js | roles, player physics, missions, convoy, radio, sirens, loudspeaker |
| src/audio.js | synthesized 3D audio with replaceable samples |
| src/render.js | Three.js scene, cameras, cockpit, officers, pedestrians |
| src/ui.js | menus, HUD, minimap, keyboard and touch |

## Event contract (PW.bus)
`radio`, `speech` (NPC line), `announce` (loudspeaker), `sound` (one-shot), `officer`, `penalty`, `mission_end`.

## Integration loop (fixed 30 Hz)
player input -> siren/loudspeaker sources -> officers (read sources) -> traffic AI (reads officers + sources)
-> convoy -> collisions -> dialogue triggers -> mission rules.

## Priority (UU 22/2009 art. 134, simplified)
fire truck (1) > ambulance (2) > official escort convoy (4) > civilians.

## Roadmap
1. World, driving, traffic AI, signals
2. Roles, missions, radio, HUD, mobile controls
3. Audio, sirens, loudspeaker
4. NPC dialogue, traffic police, emergency response
5. Tests and documentation
6. Later (not in this build): networked multiplayer, weather/day-night, recorded voice acting, real city maps, gamepad
