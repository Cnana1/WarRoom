WAR ROOM - how to run
=====================

1) Quick play (no install)
   Double-click war_room.html.  Everything works, but with no server the
   browser cannot write files, so accounts and Daily Challenge scores are
   kept in THIS browser only (the sign-in screen and the Daily page say so).

2) Real accounts + online leaderboards (recommended)
   Node 22.13 or newer:  open a terminal in this folder and run
             node server.js
             then browse to http://localhost:8080
   Everything is stored in one SQLite file, data/warroom.db (backed up
   daily to data/backups/).  To put it online, follow DEPLOY.md (Railway).
   Accounts: username + password (salted PBKDF2-SHA256 hashes), optional
   email for password reset, 8 recovery codes per account, optional
   "Sign in with Google", and account deletion from Options > Account.
   api.php (PHP hosting) is the older v3 backend and lacks these features.

What is in the game
   Campaign       PLAY > Campaign (3 retry tokens - each retry costs your
                  newest perk) or Hardcore (one life).  Your run saves at
                  the start of every level: PLAY > Continue.
                  8 levels in two acts.  Act I: Ruined Outpost, Toxic Sewers,
                  Ember Caverns, Frozen Citadel, Orbital Station.  Act II:
                  Verdant Ruins (jungle - Ruin Golem), Drowned Fleet (ship +
                  submarine - Leviathan), Dragon Spire (the Obsidian
                  Champion guards its war room - the toughest boss before
                  the finale, calling for help every 15 s).  War rooms drop
                  ammo: a pack (2 mags) each time a boss loses a fifth of its
                  health, plus a supply pack every 10 s while your gun is nearly
                  empty and no ammo is on the floor.  After Level 8 comes the
                  finale, the THRONE OF ASH: the Ashen Dragon in three
                  phases, whichever door you took.
                  Trap rooms: the key stays hidden until ALL waves are
                  cleared, then it appears (fully visible, with the radar
                  pointing at it) and a 10-second timer starts -
                  too slow and Hunters come every 10 s (they give no XP,
                  drops or ultimate charge).  On Level 8 the Ashen Dragon
                  itself is the trap room's final wave.
                  Difficulty climbs steadily from Level 1 to Level 8, and
                  enemies get tougher when you are ahead of the usual rank
                  for a level.  Enemies sometimes burst forward at high
                  speed with no warning (more often in later levels).
                  Levels 5-8 hit harder and bring bigger waves (Level 6 got
                  a big step up; the Leviathan has tentacle slams,
                  whirlpools and calls the drowned fleet); strong runs
                  (ahead on perks) face up to +25% enemy health.
                  R reloads any time - between fights, in power-up rooms,
                  after a level is won before the exit door, and even with
                  the blade out (a holster reload).
                  Ultimates: choose ONE at rank 2 (your fighter's affinity
                  is always offered and charges 10% faster), then ranks 4,
                  7 and 10 upgrade it - a path, then upgrades on that path
                  (6 ultimates, 18 paths, 90 upgrades).
                  Enemies path around cover; shooters come round it to
                  find a line of fire.
   Daily          Same run for everybody each UTC day: 3 levels, 2 mutators,
                  a fixed fighter, one life, score + leaderboard, past
                  winners.  A day can be hand-made (see DEPLOY.md).
   Survival       Endless waves; you pick a perk on the spot at every rank-up.
                  Enemy health, damage and wave size scale with your rank
                  and perks, so a strong build still meets a real fight.
   Training       Tutorial, Practice (Sandbox / Trap Rooms / War Rooms), the
                  Target Range and Minigames (Lockpick, Shell Game, Rune
                  Memory, Quick Draw, Orb Rush) for high scores.  Every
                  minigame opens on a start card (how to play, in your
                  control scheme) and waits for you to click Start.
   Together       PLAY > Together.  Duel (best of 1/3/5) or Co-op (endless
                  waves, a boss every 5th, revive each other).  Same device
                  needs two controllers or a controller + keyboard/mouse;
                  online needs an account (lobby codes, friends, invites,
                  preset lobby emotes, optional voice chat: push-to-talk V /
                  LB or open mic, mic + partner volume, mute either side -
                  Options > Voice chat and the lobby bar).
   Creator        Main menu > Creator.  Build a trap room from campaign props
                  on 9 floors.  1 Place puts new objects down (never grabs
                  an existing one; drag to paint a row), 2 Move drags
                  existing objects and markers, 3 Erase removes.  Pick
                  exactly which enemies you fight - up to 30, each placed
                  where it spawns, arriving in waves or all at once - and
                  "Enemy types..." chooses which kinds random (?) enemies
                  can be.  A live check makes sure the key, exit and
                  enemies can be reached.  Play-test it at difficulty 1-8:
                  "End test" (or Esc > End test) returns to the editor, and
                  if you die you can retry, go back to editing, save the
                  map or leave.  Exit leaves the Creator for the main menu.
                  Save to your account (share code) and browse other
                  players' maps.
   Locker         Emote wheel slots (8 emojis, 8 quick-chat lines, 9 dances -
                  4 unlock with trophies) and your pet.
   Story          The intro, origin stories, and people you meet between
                  campaign levels (Mags, Sister Wren, Tobin, Kestrel) with
                  choices that come back later.  Wren's side quest: her
                  medicine is hidden in a Level 3 room - a 25-second hunt
                  during the fight with a warmth meter; it only shows when
                  you're close, and it's gone if time runs out.
                  Each kind of room has its own people, met once a level:
                  Pell, a prisoner caged in trap rooms (free him or take his
                  rations); Captain Vey, a scout who briefs you before each
                  war-room boss (take her intel or send her squad); Mother
                  Sefa, keeper of the power-up altars (a blood offering, a
                  blessing or an old story).  Their arcs pay off late: Pell's
                  people weaken the dragon, Vey's squad joins the final
                  fight, Sefa's ward saves you from one killing blow.
                  Sefa's visits vary: an offering, a request for help in
                  your next fight (with a reward), or a memory of the
                  Crown's past.  You can talk to them after the room is won
                  too, in any order with the chest or altars.  Every line
                  is voiced.
                  After the last door, everyone you met gathers for one
                  last celebration (with its own victory music).
                  Every new campaign starts without a pet.
                  Kestrel offers a pet after Level 4: it fetches orbs and
                  fights from level 1 (bites, zaps or thorn darts); every
                  pet level (up to 8) is an upgrade you choose between rooms
                  or in the Locker - Fierce, Quick, Chain Strike, Distract,
                  Mend, Guardian (revive), Bodyguard and more.  Pets rest
                  (no healing or attacks) once a room is won and in
                  power-up / treasure rooms.
   The Book       Trophies, Story replays, Fighters, Bestiary (every enemy
                  with an animated demo of its attack) and Terrain.  Opens
                  from the menu, the pause menu, and with B inside practice.

First launch
   Guests and new accounts are offered the tutorial after the intro (until
   it's finished or "Don't ask again").  First you choose your controls -
   Keyboard + mouse, Click to move, Keyboard only, Controller (detected and
   named when plugged in; press any button) or Touch - with every control
   listed; the tutorial's instructions then follow that scheme and your
   remapped keys.  Change it any time: Options > Controls & accessibility.
   The tutorial has 15 short steps (about 3 minutes); N skips a step.

Controls
   WASD / arrows move  -  mouse aims  -  click or Space attacks
   Shift sprint  -  1 / 2 / 3 or wheel switch weapon  -  R reload (manual)
   G quick-throw gadget  -  F interact (chests, pedestals, crates, people)
   E signature move  -  Q ultimate  -  Tab cycle ultimates (Survival)  -  T (hold)
   emote wheel  -  B the Book  -  Esc / P pause  -  F11 fullscreen
   H hide the practice panel.  Every key can be remapped: Options >
   Controls & accessibility (also colour assist and touch controls).
   Phones / tablets: on-screen move stick, aim stick (drag further to fire)
   and buttons.
   Holding attack keeps attacking - guns keep firing, blades keep swinging.
   Doors: walk through them (or click them in the hallway)
   Rooms where you can't fight (power-up rooms): the attack button walks
   you toward the cursor - click and hold to keep walking.
   Sign-in and reset pages: the eye button shows / hides your password.

Controller (Xbox / PlayStation / Switch Pro, USB or Bluetooth)
   Plug it in and press any button.  Left stick move, right stick aim,
   RT attack, LT sprint, A confirm / interact, B back / quick throw, X reload,
   Y switch weapon, LB signature, RB ultimate, Start pause, hold D-pad up
   for the emote wheel (right stick picks).  Versus: RB throws a grenade.
   In the Book: LB / RB change tab, stick moves the selection.

Sound + voices
   Every sound effect and music track is an original render made by the
   scripts in tools/audio/ (numpy synthesis, no recordings, no third-party
   audio).  Voices (fighters, bosses, enemies, every cutscene panel) are
   rendered offline with Chatterbox TTS (Resemble AI, MIT licence), which
   adds emotion (screams, crying, cheering) on top of each character's voice
   cloned from a Kokoro-82M reference clip (Apache-2.0), then per-character
   effects with ffmpeg - see tools/audio/make_voices_cb.py.
   To use your own, drop a file with the SAME name into assets/audio/sfx/,
   music/ or voice/ (mp3).
   Options: master / music / effects / voices sliders, on/off toggles and
   speech bubbles on/off.

Art + fonts
   All sprites, backdrops, arenas and UI art are procedural renders from
   tools/*.py (Pillow).  Fonts are bundled from Google Fonts under the SIL
   Open Font License (see assets/fonts/licenses).

Tests (for developers)
   The headless test suites live in test/ (Node, no browser needed):
   sh test/run_all.sh
   Browser end-to-end tests (two real browsers, incl. voice chat with fake
   microphones): see DEPLOY.md, "Running locally".
   Playthrough bot (plays the whole game with real keyboard + mouse input
   and reports errors, missing files, stuck screens and overlapping text,
   with a screenshot of every new screen):
   BASE=http://localhost:8080 node test/e2e/playbot.js out_dir --god
   (--mode=survival / --mode=daily / --tutorial; leave out --god to see
   how hard it is - the report counts how often it needed a health refill)
