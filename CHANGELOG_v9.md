# War Room v9: step 66 (fixes from a full playthrough)

I built a bot that plays the game with real keyboard and mouse input (`test/e2e/playbot.js`) and ran it through:
- the campaign 5 times, all 8 levels, both bossed and assisted
- Survival
- the Daily Challenge
- the 23-step tutorial

It logged page errors, missing files, stuck screens, text that overlaps or runs off screen, frame rate and memory, and saved a screenshot of every new screen. Everything below was found that way and fixed in `war_room_s66_playfixes.js`, built on the earlier steps.

## Bugs
| What you'd see | Cause | Fix |
|---|---|---|
| **Mimic rooms could never be finished**: "MIMIC! DEFEAT IT" with no visible Mimic | Power-up rooms never ran the enemy update, so the Mimic stayed in its hidden spawn pose forever. This bug predates v7. | Power-up rooms with live enemies now run them. The Mimic wakes up, fights and can be beaten. |
| A trap wave says "7 LEFT" but nobody is there, and the room never ends | The speed bursts added in step 64 reused a field name (`burstT`) that burst-fire shooters (Imps, Hunters) use for their shot rhythm. Their position became NaN and they vanished. | The dash uses its own fields, the colliding version is switched off, and any enemy that ever gets a broken position is put back on a spawn point. |
| Timers from v7/v8 ran 3x too long | The game runs 20 steps a second, but steps 50-64 counted as if it ran 60 | Key hunt is now really 10 s (was 30), Hunters every 10 s (was 30), Wren's medicine 25 s (was 75), Pell's tip +5 s (was +15), Sefa's quick request 1:30 (was 4:30), speed bursts as intended. The Leviathan's slam wind-up is 0.7 s (was 1.7) and the Ruin Golem's calls come every 9 s (were 27). |
| Holding the attack button with a blade did one swing and stopped | Only guns auto-repeated | Blades keep swinging while held |
| Captain Vey's name tab ran off the left edge | Nameplate offset assumed someone was standing on the left | Placed correctly |
| A cursed door's "CURSED: ..." label hid behind your fighter | Drawn on the floor where you stand | Drawn on the door |
| Some altars couldn't be claimed from some sides | Claim needed your middle within 36 px of the solid altar | Touching it from any side claims it |
| Missing files (404): trophy icons for Unchained and Ward of the Shrine, the Obsidian Champion's story close-up | Never generated | Generated (`tools/make_social_art.py --trophies`, `tools/make_story_portraits.py sentinel`) |

## Visual and UX
- After all waves the trap key is **fully visible**. It used to stay invisible until you were close, which with 10 s was mostly luck. The text now says "GRAB THE KEY".
- **Trophy toasts** wait until a story scene ends instead of covering the dialogue box and portrait.
- **"NEW FIGHTER UNLOCKED"** moved to the bottom-left. It covered the "LEVEL CLEARED" title and the perk cards.
- **Text that ran off screen or into other text:**
  - long objectives such as "CHALLENGE ROOM - ORB RUSH - PRESS F AT THE PEDESTAL" ran into the health readout
  - the owned-perks line on the perk screen ran off both edges; it now shrinks and ends with "+N more"
  - the Pell's-tip title card ran off both edges
  - "LOCKED - FIND THE KEY" sat on the key radar
  - the exit's "EXIT" word ran into the objective
  - Hunters showed a float text under their own title card
- **Orb Rush** start card said "20 seconds" for the 15-second challenge-room version.
- **Pell and Mother Sefa** no longer stand under the bottom weapon bar.
- **The idle "waiting" speech bubble** no longer pops up over an altar description or a prompt.

## Tests
- `test/s66.js` (new headless suite) and `test/e2e/v9_e2e.js` (new browser test, including a Mimic room fought with the real mouse).
- `test/e2e/playbot.js`: the playthrough bot (see README).
- Updated for the real timers: `s26`, `s50`, `s58`, `s61`, `s63`, `v7_e2e`.
- `sh test/run_all.sh`: 47 suites pass. `sh test/e2e/run_e2e.sh`: 7 browser runs pass.
