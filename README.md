# Patwal Indonesia (prototype)
Open `dist/index.html` in a modern browser (PC or phone). No server or internet needed.

## Build and test
    npm install && node build.js
    node --test test/sim.test.js      # simulation
    python3 test/browser.py           # UI, controls, audio (needs Playwright + Chrome)

## Controls
WASD / arrows drive, Space brake, C camera, R radio, H horn, Esc pause.
Patwal: 1 siren (wail > yelp > hi-lo > off), 2 tot-tot, 3 air horn (hold), 4 loudspeaker, L lights.
VIP: Q / E indicators, X hazards. Touch buttons cover the same actions.

## Implemented
Two roles with separate vehicles, cameras, objectives, radio and HUD; 3 missions; free roam; garage; settings;
left-hand traffic; signals; yielding; 3 traffic officers (stop, go, turn, whistle, walk, idle);
ambulance and fire truck with priority over the convoy; NPC dialogue with cooldowns and 6 personas;
synthesized positional audio with cabin muffling.

## Test coverage (your 11 items)
| # | Item | How it was checked |
|---|---|---|
| 1 | Both roles | sim + browser; all 3 missions completed in each role by a scripted driver (traffic off) |
| 2 | Role vehicles and controls | sim + browser |
| 3 | Civilian reactions | sim (yield); dialogue observed in browser |
| 4 | Dialogue cooldown | sim |
| 5 | 3D audio | offline render: distance, left/right, cabin muffling |
| 6 | Siren controls | browser |
| 7 | Loudspeaker | sim + browser + offline render |
| 8 | Police animations | sim states and poses; screenshots |
| 9 | AI obeys officer | sim |
| 10 | Emergency priority | sim |
| 11 | PC and mobile | Chrome at 1280x720, 960x540, emulated 390x844 and 844x390 |

## Known limits
- Not tested on a physical phone, in Safari or Firefox; frame rate on low-end phones is unmeasured.
- Nobody has listened to the audio by ear; tests measure the signal only. All sounds are synthesized placeholders.
- Spoken words use the browser's Indonesian voice if one exists (not positional or muffled); otherwise a murmur plus subtitles.
- Convoy vehicles follow the leader's trail and do not steer around obstacles. Collisions are simplified.
- Art is low-poly; the city is a 5x5 grid.

## Replacing sounds
`engine.setSample(name, audioBuffer)` in `src/audio.js`: wail, yelp, hilo, tot, airhorn, horn, whistle, radio, toa, speech.
Use only recordings you have the right to use.
