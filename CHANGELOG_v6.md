# War Room v6: steps 38-52

Each step is a new `war_room_sNN_*.js` file, loaded in order after step 37. Each one builds on the code before it.

| Step | File | What it does |
|---|---|---|
| 38 | `war_room_s38_onboarding.js` | Guests and new accounts are offered the tutorial at launch. A **Choose your controls** screen lists every control for Keyboard + mouse, Click to move, Keyboard only, Controller (detected and named) and Touch. The tutorial text follows the chosen scheme and any remapped keys. |
| 39 | `war_room_s39_voicechat.js` | Opt-in voice chat for online Duel and Co-op. It is peer-to-peer WebRTC: the server only relays the handshake (`rtc` messages, 12 KB cap, 120 per 10 s). Push-to-talk (V / LB, remappable) or open mic, mic volume and partner volume, mute self or partner, mic picker with a test meter, speaking icons. |
| 40 | `war_room_s40_creator2.js` | Creator placement: no overlaps, solids can't cover the spawn, key, enemies or exit, objects stay inside the room, clicking an object picks it up, drag paints a row, correct depth order, touch support, Undo button. **Enemy picker:** typed enemies or Random, up to 30, arriving in waves or all at once. |
| 41 | `war_room_s41_chest.js` | The treasure chest is solid. |
| 42 | `war_room_s42_input_fixes.js` | Floating text ages every frame. Click to move: a single click walks you to the spot, holding follows the cursor, and it works after the exit opens and recovers after room changes. Duel and Co-op follow the scheme. |
| 43 | `war_room_s43_enemy_unstick.js` | Enemies that spawn inside or behind obstacles, or end up there, are moved to the nearest free spot the player can reach. 168 bad spawn/enemy combinations across the arenas were found. |
| 44 | `war_room_s44_float_cleanup.js` | Combat text always clears: Duel round over, tally, doors, plus a 2.5 s hard limit. |
| 45 | `war_room_s45_fullscreen.js` | Fullscreen fits exactly. The help bar was pushing the canvas about 7 px off screen. |
| 46 | `war_room_s46_pathing.js` | Enemies path around cover using per-size flow fields. Shooters reposition to find a line of fire. |
| 47 | `war_room_s47_pets2.js` | Pets attack from level 1 (bite, zap or thorn), go up to level 8, and every level is a chosen upgrade from 11 options. The choice is offered at the doors or in the Locker. Level-7 waves no longer push enemies. |
| 48 | `war_room_s48_ult_tree.js` | One ultimate per campaign run. Rank 2 picks it (the fighter's affinity ultimate is always offered and charges 10% faster). Ranks 4, 7 and 10 pick a path, then upgrades on that path: 18 paths and 90 upgrades. |
| 49 | `war_room_s49_reload.js` | Reload works in cleared rooms, power-up rooms, the doors screen and the reveal, and reloads always finish. |
| 50 | `war_room_s50_keyhunt.js` | The trap key appears when the final wave starts and the timer starts with it. Too slow and Hunters arrive, worth no XP and no drops. |
| 51 | `war_room_s51_difficulty.js` | From Level 5, enemy HP is x1.10 to x1.55 and damage x1.05 to x1.28, with +1 or +2 enemies per wave and more elites. Runs ahead on perks face up to +25% enemy HP. Bosses get half of the HP increase. |
| 52 | `war_room_s52_throne.js` | **Throne of Ash finale:** Level 8's war room is the Obsidian Champion, then the Ashen Dragon is always the final fight, in 3 phases with adds. Dying retries the throne. Adds the "Ash to Ash" trophy. Also fixes the dragon and Leviathan cutscene art and lays out the Book's Story list to fit. |

## Server
- `server/ws.js`: `rtc` relay, ICE list in `welcome` (env `STUN_URLS`, `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`).
- `server/maps.js`: v2 maps keep typed enemies (up to 30) and the `arrive` setting. Old maps are unchanged.

## Tests
- Headless: `sh test/run_all.sh` runs 34 suites plus the server and WebSocket tests. New suites: s38-s52, plus RTC relay tests in `server_ws`.
- Browser: `BASE=http://localhost:8080 sh test/e2e/run_e2e.sh` runs onboarding, Creator (mouse and touch), the online duel and real WebRTC voice with fake microphones.
