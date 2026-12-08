// =====================================================================
// WAR ROOM - DATA 4 (Steps 30-33): story intro, expressions, the people
// you meet between levels and their side quests, reactive voice lines,
// emotes + dances, pets, minigames, new trophies.
// Loaded after war_room_data3.js.  Voice lines here are rendered by
// tools/audio/make_voices_cb.py (Chatterbox) like every other line.
// =====================================================================

// ---------------------------------------------------------------------
// INTRO (plays once, after the title screen, before the first menu)
// ---------------------------------------------------------------------
CUTSCENES.intro = { title: "The Ashen Crown", panels: [
  { bg: "city", who: "", text: "The Ashen Crown took the capital in a single night. By dawn, its banners hung from every gate." },
  { bg: "waste", who: "", text: "Then it turned on the free villages beyond the walls. One by one, they burned." },
  { bg: "lab", who: "", text: "From the ashes it built a power grid that runs the whole length of the border. At its heart: the Dreadnought." },
  { bg: "warroom", who: "", text: "Every order, every patrol, every fire starts in one fortress on the border. They call it the War Room." },
  { bg: "dark", who: "", text: "A handful of survivors are going in. Three doors at a time, until there are no doors left." }
] };
STORY_ORDER.unshift("intro");

// expressions for the fighters' own panels (portraits: calm, angry, hurt, happy)
(function () {
  var E = {
    origin_soldier: ["hurt", "angry", "calm"], origin_ranger: ["hurt", "angry", "happy"], origin_phantom: ["calm", "happy", "angry"],
    origin_crimson: ["angry", "hurt", "angry"], origin_arctic: ["calm", "angry", "calm"], origin_engineer: ["hurt", "happy", "angry"],
    origin_corsair: ["calm", "angry", "happy"], origin_dragoon: ["calm", "angry", "calm"]
  };
  for (var id in E) if (CUTSCENES[id]) for (var i = 0; i < CUTSCENES[id].panels.length && i < E[id].length; i++) CUTSCENES[id].panels[i].e = E[id][i];
})();

// ---------------------------------------------------------------------
// THE PEOPLE BETWEEN LEVELS (neutral characters)
//   who = speaker name, portrait = assets/sprites/portraits/<id>_<e>.png
// ---------------------------------------------------------------------
var NPCS = {
  mags:    { name: "Mags",        title: "Scavenger",      voice: "mags",    col: "#e0905a",
             bio: "Picks over whatever the Crown leaves behind and sells it back to the people fighting it. Knows every back road on the border." },
  wren:    { name: "Sister Wren", title: "Field Medic",    voice: "wren",    col: "#ff8a8a",
             bio: "Runs a hidden clinic for villagers who escaped the burnings. Never out of courage, often out of medicine." },
  tobin:   { name: "Tobin",       title: "Crown Deserter", voice: "tobin",   col: "#9aa4b8",
             bio: "Wore the Crown's grey until he saw what it was for. Walked away with a keycard and a guilty conscience." },
  kestrel: { name: "Kestrel",     title: "Beast-Keeper",   voice: "kestrel", col: "#9be564",
             bio: "Shelters the animals the war drove out of their dens. They trust her more than they trust anyone." }
};
VOICE_SPEAKERS["Mags"] = "mags"; VOICE_SPEAKERS["Sister Wren"] = "wren"; VOICE_SPEAKERS["Tobin"] = "tobin"; VOICE_SPEAKERS["Kestrel"] = "kestrel";
var NPC_BY_NAME = { "Mags": "mags", "Sister Wren": "wren", "Tobin": "tobin", "Kestrel": "kestrel" };

// Intermissions: played after the tally of level N (campaign + hardcore); every matching entry plays.
// The last panel may carry a `choice` (2 or 3 options); `need` / `unless`
// test the run's story flags.
CUTSCENES.im_mags1 = { title: "Between Levels: The Scavenger", intermission: true, panels: [
  { bg: "outpost", b: { k: "npc", id: "mags", dir: 3 }, who: "Mags", e: "calm", text: "Easy, easy. I'm not Crown. Name's Mags. I pick over whatever the Crown leaves lying around." },
  { bg: "outpost", a: { k: "player", dir: 0 }, b: { k: "npc", id: "mags", dir: 3 }, who: "Mags", e: "happy", text: "You took down Captain Rook? Ha! Then you've earned a pick from my cart. Choose quick, the patrols come by on the hour." },
  { bg: "outpost", a: { k: "player", dir: 0 }, b: { k: "npc", id: "mags", dir: 3 }, who: "Mags", e: "calm", text: "A medkit that'll keep you breathing, or an old map that knows which doors lie. Your call.",
    choice: [ { id: "medkit", label: "Field Medkit", desc: "+25 max health for the rest of this run." },
              { id: "map", label: "Old Map", desc: "In the next door hall, every clue tells the truth." } ] }
] };
CUTSCENES.im_wren1 = { title: "Between Levels: The Medic", intermission: true, panels: [
  { bg: "sewer", b: { k: "npc", id: "wren", dir: 3 }, who: "Sister Wren", e: "hurt", text: "Over here, quickly! I run a clinic for the villagers who got out. We are out of nearly everything." },
  { bg: "sewer", a: { k: "player", dir: 0 }, b: { k: "npc", id: "wren", dir: 3 }, who: "Sister Wren", e: "calm", text: "The Crown hauls medicine through the caverns ahead. If you find one of their supply crates, bring it back to me." },
  { bg: "sewer", a: { k: "player", dir: 0 }, b: { k: "npc", id: "wren", dir: 3 }, who: "Sister Wren", e: "happy", text: "Do that, and I will patch you up properly. I might even find you a second chance.",
    choice: [ { id: "quest", label: "I'll find it", desc: "Side quest: a medicine crate is hidden in your next Trap or War Room. Bring it back for a free retry token and a full heal." },
              { id: "bandages", label: "No time", desc: "Wren gives you two bandages anyway: heal 40 now." } ] }
] };
CUTSCENES.im_wren_done = { title: "Between Levels: The Medic", intermission: true, panels: [
  { bg: "ember", a: { k: "player", dir: 0 }, b: { k: "npc", id: "wren", dir: 3 }, who: "Sister Wren", e: "happy", text: "You found it! Do you know how many people this will save? Hold still, this will sting." },
  { bg: "ember", a: { k: "player", dir: 0 }, b: { k: "npc", id: "wren", dir: 3 }, who: "Sister Wren", e: "calm", text: "There. Good as new, and I've tucked a little extra luck in your pack. Come back alive, you hear me?" }
] };
CUTSCENES.im_wren_miss = { title: "Between Levels: The Medic", intermission: true, panels: [
  { bg: "ember", a: { k: "player", dir: 0 }, b: { k: "npc", id: "wren", dir: 3 }, who: "Sister Wren", e: "hurt", text: "No crate? It's all right. You came back, that is what matters. We will manage. We always do." }
] };
CUTSCENES.im_tobin1 = { title: "Between Levels: The Deserter", intermission: true, panels: [
  { bg: "ember", b: { k: "npc", id: "tobin", dir: 3 }, who: "Tobin", e: "hurt", text: "Don't shoot! Please! I wore the Crown's grey, but I walked away. They'll hang me if they find me." },
  { bg: "ember", a: { k: "player", dir: 0 }, b: { k: "npc", id: "tobin", dir: 3 }, who: "Tobin", e: "calm", text: "I still have my keycard. Let me come along, and I can open the next Trap room's lock before the fighting even starts." },
  { bg: "ember", a: { k: "player", dir: 0 }, b: { k: "npc", id: "tobin", dir: 3 }, who: "Tobin", e: "hurt", text: "Or hand me over to the villagers. I wouldn't blame you. I wouldn't trust me either.",
    choice: [ { id: "trust", label: "Let him come", desc: "Your next Trap room's key is waiting at the entrance. Tobin may repay the favour later." },
              { id: "turn", label: "Hand him over", desc: "The villagers pay you in XP (rank up faster). Tobin will remember." } ] }
] };
CUTSCENES.im_kestrel = { title: "Between Levels: The Beast-Keeper", intermission: true, panels: [
  { bg: "citadel", b: { k: "npc", id: "kestrel", dir: 3 }, who: "Kestrel", e: "calm", text: "Steady. They're scared of the Regent's frost, not of you. These three lost their dens when the Citadel froze." },
  { bg: "citadel", a: { k: "player", dir: 0 }, b: { k: "npc", id: "kestrel", dir: 3 }, who: "Kestrel", e: "happy", text: "They have been watching you fight. I think they have chosen you. Well, one of them has." },
  { bg: "citadel", a: { k: "player", dir: 0 }, b: { k: "npc", id: "kestrel", dir: 3 }, who: "Kestrel", e: "calm", text: "Take one with you. It will grow as you do: fetch, fight, distract, and one day pull you back from the brink.",
    choice: [ { id: "fox", label: "Frost-Fox Kit", desc: "Fetcher. Quick, curious, pulls XP orbs and pickups from far away." },
              { id: "wisp", label: "Scrap Wisp", desc: "Striker. A little drone that zaps enemies harder and faster." },
              { id: "moss", label: "Mossling", desc: "Mender. Its revive heals more, and it heals you slowly." } ] }
] };
CUTSCENES.im_mags2 = { title: "Between Levels: The Scavenger", intermission: true, panels: [
  { bg: "jungle", b: { k: "npc", id: "mags", dir: 3 }, who: "Mags", e: "happy", text: "Well, look who crashed and lived! I followed the smoke from your pod. Business has never been better." },
  { bg: "jungle", a: { k: "player", dir: 0 }, b: { k: "npc", id: "mags", dir: 3 }, who: "Mags", e: "calm", text: "Found two treasures in the wreck. A Crown rocket launcher, still warm. Or a crate of spare lock picks. Pick one.",
    choice: [ { id: "rocket", label: "Rocket Launcher", desc: "Start the next level with a rocket launcher (6 rockets)." },
              { id: "picks", label: "Lock Picks", desc: "Your remaining treasure chests open without a minigame, and Power-Up doors hide treasure more often." } ] }
] };
CUTSCENES.im_tobin_back = { title: "Between Levels: The Deserter", intermission: true, panels: [
  { bg: "sea", a: { k: "player", dir: 0 }, b: { k: "npc", id: "tobin", dir: 3 }, who: "Tobin", e: "happy", text: "You're alive! I hoped you would be. I owe you, and I always pay my debts." },
  { bg: "sea", a: { k: "player", dir: 0 }, b: { k: "npc", id: "tobin", dir: 3 }, who: "Tobin", e: "calm", text: "I served on the Leviathan's tender. Its hide is thinnest at the old harpoon scars. Your next boss starts weaker." }
] };
CUTSCENES.im_tobin_turned = { title: "Between Levels: The Scavenger", intermission: true, panels: [
  { bg: "sea", a: { k: "player", dir: 0 }, b: { k: "npc", id: "mags", dir: 3 }, who: "Mags", e: "hurt", text: "Heard about that deserter you handed over. Slipped his ropes the very same night. Ran straight back to the Crown." },
  { bg: "sea", a: { k: "player", dir: 0 }, b: { k: "npc", id: "mags", dir: 3 }, who: "Mags", e: "angry", text: "And he told them you were coming. Watch yourself in there. They'll be ready." }
] };
CUTSCENES.im_kestrel2 = { title: "Between Levels: The Beast-Keeper", intermission: true, panels: [
  { bg: "spire", a: { k: "player", dir: 0 }, b: { k: "npc", id: "kestrel", dir: 3 }, who: "Kestrel", e: "happy", text: "Your little one has grown! Here, a treat from the den. It has earned it." },
  { bg: "spire", a: { k: "player", dir: 0 }, b: { k: "npc", id: "kestrel", dir: 3 }, who: "Kestrel", e: "calm", text: "And one more of the den wants to meet you. Whenever you need a different friend, visit the Locker." }
] };

// which intermissions play after level N.  need / unless = run story flags.
var INTERMISSIONS = [
  { after: 1, id: "im_mags1" },
  { after: 2, id: "im_wren1" },
  { after: 3, id: "im_wren_done", need: "medicine" },          // every matching entry plays, in order
  { after: 3, id: "im_wren_miss", need: "wrenQuest", unless: "medicine" },
  { after: 3, id: "im_tobin1" },
  { after: 4, id: "im_kestrel" },
  { after: 6, id: "im_mags2" },
  { after: 7, id: "im_tobin_back", need: "tobinTrust" },
  { after: 7, id: "im_tobin_turned", need: "tobinTurned" },
  { after: 7, id: "im_kestrel2", need: "pet" }
];

// ---------------------------------------------------------------------
// REACTIVE + EMOTIONAL VOICE LINES
//   near (near miss), revenge (boss that beat you before), idle, scream
//   (big hit), cry (run lost), cheer (rank up / trophy), meet (first pet)
// ---------------------------------------------------------------------
(function () {
  var R = {
    soldier:  { near: ["Too close!", "That one nearly had my name on it."], revenge: ["You again. I've been waiting for this.", "Round two. This time you stay down."],
                idle: ["Waiting's the worst part of any war.", "Come on. The Crown won't beat itself."], scream: ["Aargh! Medic!"], cry: ["I'm sorry. I couldn't hold it."],
                cheer: ["Yes! That's how it's done!", "Hoo-rah! Keep it coming!"], meet: ["Welcome to the squad, little one. Stay low and stay close."] },
    ranger:   { near: ["Whoa! Felt the wind off that one!", "Missed me by a hair!"], revenge: ["I know your tracks now. You won't get the jump on me twice.", "I came back for you. Hold still."],
                idle: ["The trail's going cold while we stand here.", "Every minute we wait, another village burns."], scream: ["Aah! Get it off me!"], cry: ["Seventeen villages, and I couldn't save one more."],
                cheer: ["Bullseye! Did you see that?!", "Ha! I knew I could do it!"], meet: ["Hey there. Quiet feet, sharp eyes. You'll make a fine scout."] },
    phantom:  { near: ["Close. Careless of me.", "A whisper away."], revenge: ["You killed me once. Ghosts don't stay dead.", "I remember your face. That was your mistake."],
                idle: ["Standing still is how you get found.", "The shadows grow impatient."], scream: ["Argh! You'll pay for that!"], cry: ["Even a ghost can be buried."],
                cheer: ["Perfect. Not a sound.", "Ha. They never saw it coming."], meet: ["You found me in the dark. Few can. Stay, then."] },
    crimson:  { near: ["Ha! Too slow!", "That almost stung!"], revenge: ["Remember me?! I've got something to return!", "You put me down once. Never again!"],
                idle: ["I'm getting bored. Somebody hit something!", "Let's go! My fists are getting cold!"], scream: ["Raaagh! That hurt!"], cry: ["They broke the line. They broke me."],
                cheer: ["Yeah! Who's next?!", "Ha ha! I love this part!"], meet: ["Ha! Tiny but fierce. I like you already."] },
    arctic:   { near: ["Hm. That was close.", "Steady. Steady."], revenge: ["We meet again. I have had nine winters to grow patient.", "This time, the cold will be yours."],
                idle: ["The snow taught me to wait. You are testing that.", "Onward, when you are ready."], scream: ["Gah! My armor!"], cry: ["Too cold. Too tired."],
                cheer: ["Ha! The old bear still has teeth!", "Splendid. Truly splendid."], meet: ["A little one, out in the cold. Come. You can share my fire."] },
    engineer: { near: ["Yikes! That almost voided my warranty!", "Whoa, whoa, too close!"], revenge: ["I took notes last time. Lots of notes.", "Version two point oh. Let's see how you handle it."],
                idle: ["I could be rewiring something right now.", "Tick tock. Nothing's getting fixed out here."], scream: ["Ow, ow, ow! That's coming out of my hide!"], cry: ["I built this. I built all of this."],
                cheer: ["It works! It actually works!", "Woo-hoo! Somebody write that down!"], meet: ["Oh, aren't you clever! Want to help me fix things?"] },
    corsair:  { near: ["Ha! Missed by a fathom!", "Close shave, that one!"], revenge: ["You sent me to the locker once. I swam back.", "Hoist the colours. We've a score to settle."],
                idle: ["A ship that sits in port rots, mate.", "Are we sailing or not?"], scream: ["Argh! Blast your eyes!"], cry: ["My crew. I'm coming, lads."],
                cheer: ["Ha ha! A fine haul!", "Yo ho! Now that's plunder!"], meet: ["A new hand aboard! Welcome to the crew, matey."] },
    dragoon:  { near: ["A near thing!", "My scales held. Barely."], revenge: ["You bested me once. My honour demands a second duel.", "I have returned. Face me."],
                idle: ["The spire will not climb itself.", "My flame grows restless."], scream: ["Aaah! I will not fall!"], cry: ["Forgive me. I have failed my oath."],
                cheer: ["Glory! Glory to the flame!", "Ha! Did you see that dive?"], meet: ["Little one, you have a brave heart. Ride with me."] }
  };
  for (var c in R) for (var k in R[c]) for (var i = 0; i < R[c][k].length; i++) VOICE_LINES[c + "_" + k + (i + 1)] = [c, R[c][k][i]];
  var AGAIN = { rook: "Back for another beating?", warden: "Back in the Underworks? Breathe deep.", drake: "You return to the fire. Foolish.",
                regent: "You thawed? How tiresome.", dread: "Target re-acquired.", golem: "YOU. AGAIN.", leviathan: "The deep remembers you.", dragon: "You crawl back to the ash?" };
  for (var b in AGAIN) VOICE_LINES[b + "_again"] = [b, AGAIN[b]];
})();

// ---------------------------------------------------------------------
// EMOTES: hold T (or D-pad up) for the wheel.  8 slots, set in the Locker.
// ---------------------------------------------------------------------
var EMOJIS = {
  happy:    { name: "Happy",     col: "#ffd35a" }, sad:   { name: "Sad",      col: "#7fb2ff" },
  angry:    { name: "Angry",     col: "#ff6b5b" }, surprised: { name: "Surprised", col: "#ffb35a" },
  laughing: { name: "Laughing",  col: "#ffe07a" }, love:  { name: "Love",     col: "#ff7aa8" },
  cool:     { name: "Cool",      col: "#8ae0ff" }, thumbs: { name: "Thumbs up", col: "#9be564" }
};
var QUICK_TEXT = ["GG", "Thanks!", "Follow me", "Behind you!", "Nice shot!", "Help!", "Wait!", "Good luck!"];
// dances: sheets assets/sprites/players/<id>/dance_<id>.png (8 frames).  `trophy` locks it.
var DANCES = {
  groove:  { name: "Groove" }, wave: { name: "Big Wave" }, clap: { name: "Applause" }, salute: { name: "Salute" }, spin: { name: "Spin" },
  flex:    { name: "Flex",     trophy: "kills100", how: "Earn the Centurion trophy (defeat 100 enemies)." },
  robot:   { name: "Robot",    trophy: "chronicler", how: "Earn the Chronicler trophy (watch 5 story scenes)." },
  victory: { name: "Victory Hop", trophy: "campaign", how: "Earn the War Over trophy (finish the campaign)." },
  shuffle: { name: "Shuffle",  trophy: "hardcore", how: "Earn the Iron Will trophy (finish a Hardcore run)." }
};
var DANCE_ORDER = ["groove", "wave", "clap", "salute", "spin", "flex", "robot", "victory", "shuffle"];
// slot entries: "e:<emoji>", "t:<index>", "d:<dance>"
var DEFAULT_WHEEL = ["e:happy", "e:laughing", "t:0", "t:1", "d:groove", "e:angry", "t:2", "d:wave"];
var EMOTE = { cooldown: 30, bubbleTicks: 60, danceMax: 400 };

// ---------------------------------------------------------------------
// PETS (meet them after Level 4; level up from a share of your XP)
// ---------------------------------------------------------------------
var PETS = {
  fox:  { name: "Frost-Fox Kit", role: "Fetcher", col: "#bfe6ff",
          lore: "A frost-fox kit from the northern pass, born the winter the Crown went around it. Quick, curious, and drawn to anything that glitters.",
          perks: { reach: 1.8 } },
  wisp: { name: "Scrap Wisp", role: "Striker", col: "#ffd35a",
          lore: "Kestrel rebuilt it from a shot-down Crown scout drone. It hums when it is happy and crackles when it is not.",
          perks: { zap: 1.6 } },
  moss: { name: "Mossling", role: "Mender", col: "#9be564",
          lore: "A ruin sprite from the jungle temples. Flowers sprout wherever it naps, and wounds close a little faster near it.",
          perks: { revive: 0.6, regen: true } }
};
var PET_ORDER = ["fox", "wisp", "moss"];
// abilities unlock by pet level: 1 fetch orbs, 2 small attack, 3 distract, 4 one revive per level
var PET_LEVELS = [0, 250, 700, 1500];
var PET_ABILITIES = ["Fetches XP orbs and pickups", "Zaps nearby enemies", "Distracts enemies (they chase it for a while)", "Revives you once per level"];
var PET = { xpShare: 0.25, zapEvery: 50, zapDmg: 7, zapRange: 120, tauntEvery: 360, tauntTicks: 70, reviveHp: 0.35, fetchRange: 90, speed: 3.6 };

// ---------------------------------------------------------------------
// MINIGAMES: challenge rooms behind some Power-Up doors + Minigame mode
// ---------------------------------------------------------------------
var MINIGAMES = {
  lockpick:  { name: "Lockpick",     where: "Treasure rooms", how: "Stop the pick in the bright zone on each pin. One miss snaps it.", score: "pins" },
  range:     { name: "Target Range", where: "Training",       how: "45 seconds: shoot targets, gold is worth more, never hit the bombs.", score: "points" },
  shells:    { name: "Shell Game",   where: "Challenge rooms", how: "Watch the cup with the gem. Track it through the shuffle, then pick it.", score: "streak" },
  runes:     { name: "Rune Memory",  where: "Challenge rooms", how: "Watch the runes light up, then repeat the order (arrows / WASD / D-pad or click).", score: "length" },
  quickdraw: { name: "Quick Draw",   where: "Challenge rooms", how: "Wait for DRAW!, then attack as fast as you can. Too early and you lose the round.", score: "ms" },
  orbrush:   { name: "Orb Rush",     where: "Challenge rooms", how: "Collect the falling orbs before time runs out. Avoid the red sparks.", score: "orbs" }
};
var MINIGAME_ORDER = ["lockpick", "range", "shells", "runes", "quickdraw", "orbrush"];
var CHALLENGE = { chance: 0.32, fromLevel: 1, games: ["shells", "runes", "quickdraw", "orbrush"],
                  orbGoal: [12, 14, 16, 18, 18, 20, 20, 22], orbTime: 300, runesLen: [4, 4, 5, 5, 5, 6, 6, 6], shellRounds: 3, drawRounds: 3, drawWindow: 16 };

// ---------------------------------------------------------------------
// TROPHIES (Step 30-33)
// ---------------------------------------------------------------------
TROPHIES.push(
  { id: "adopt",      name: "New Companion",    desc: "Adopt your first pet." },
  { id: "petmax",     name: "Best Friends",     desc: "Raise a pet to level 4." },
  { id: "revived",    name: "Second Chance",    desc: "Get revived by your pet." },
  { id: "samaritan",  name: "Good Samaritan",   desc: "Bring Sister Wren her medicine." },
  { id: "crossroads", name: "Crossroads",       desc: "Make 10 choices between levels.", stat: "choices", goal: 10 },
  { id: "revenge",    name: "Taste of Revenge", desc: "Defeat a boss that defeated you before." },
  { id: "showtime",   name: "Showtime",         desc: "Use 25 emotes.", stat: "emotes", goal: 25 },
  { id: "dancefloor", name: "Dance Floor",      desc: "Perform 5 different dances." },
  { id: "gameon",     name: "Game On",          desc: "Win 10 minigame challenges.", stat: "mgWins", goal: 10 },
  { id: "arcade",     name: "Arcade Ace",       desc: "Win every kind of challenge-room minigame." }
);
