# War Room v10: step 67 (your answers to the v9 questions)

Built on the earlier steps in a new file, `war_room_s67_supply.js`.

| You said | What changed |
|---|---|
| 1. War rooms can drop ammo | Every boss drops an **ammo pack (two magazines) each time it loses another fifth of its health** (4 packs per fight). The pack lands on open floor between the boss and you, a little nearer you, and stays 30 s. If your gun is down to less than 1.5 magazines and no ammo is on the floor, a **supply pack (one and a half magazines) drops every 10 s**. At most 2 packs lie on the floor at once. This works in every war room, including the Obsidian Champion's and the Throne of Ash. Trap rooms and other rooms are unchanged. |
| 2. Keep the 10 s key timer | Unchanged. The tutorial's last step now mentions it. |
| 3. Shorter tutorial | **23 steps down to 15**, and info pages from 8 to 3. Sprint is now part of MOVE, reload is part of GUN, XP orbs are explained on the Grunt, the ultimate ranks on ULTIMATE, and the seven info pages are now two: **HOW A RUN WORKS** and **GOOD TO KNOW**. Every hands-on step is kept. |
| 4. Raise the Champion's health | **1.6x the health**: about 2,840 at Level 8, against about 2,160 for the Level 7 Leviathan. He also gets the same "you're ahead of the curve" bonus as the other bosses, and calls for help **every 15 s** instead of every 30 s. Retrying the level does not stack the boost. |

New tutorial order: Your controls, Move (and sprint), Aim and strike, Gun (and reload), Grenades, Terrain, Grunt, Spitter, Guard, Bloater, Signature move, Ultimate, How a run works, Good to know, Keys and doors.

## Tests
- `test/s67.js` (new, 57 checks): ammo at each fifth, open-floor placement, pickup refills the gun, the 10 s supply rule, no extra drops outside war rooms, Champion health vs Leviathan, 15 s calls, no stacking on retry, 15 tutorial steps, every step's text fits the coach box, MOVE needs sprinting, GUN needs a reload, skipping through still reaches the end.
- `test/e2e/v10_e2e.js` (new browser test): the boss is shot with the real mouse until a pack drops, you walk over it with the keyboard, an empty gun gets a supply pack after about 10 s, the Champion's health, and the tutorial's MOVE step and both info pages played with real keys.
- Updated for the new tutorial: `s27`, `s38`, `all2_full`, and the playthrough bot (`test/e2e/playbot.js`).

## Measured with real inputs
- **Tutorial:** the playthrough bot finished it 4 times in 5 minutes (about 75 s each) with no stalls. One earlier run stalled for 90 s on AIM AND STRIKE. That step did not change, weapon switching checked out fine, and the next five runs went through, so it looks like the bot's aiming.
- **Campaign:** a bot run with real inputs reached Level 7, playing war rooms on Levels 3, 5 and 6, with no game errors. The server process hit its time limit there; the Champion was then tested on his own (below).
- **Champion, worst case** (Level-1 loadout, no perks, gun only, never uses the blade): with one-magazine packs every 15 s the gun was empty 181 of 300 s. Packs were raised to two magazines (boss) and one and a half (supply, every 10 s), and that fell to 102 s. After 5 minutes he had 91 HP left (first run) and 172 HP left (second). A real Level-8 fighter has perks and the blade, so expect roughly 40 s to 2 minutes.
- Re-run after the change: `s67` and `v10_e2e` pass, and so does the full suite (48 headless suites, 8 browser runs).
