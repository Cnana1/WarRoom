// =====================================================================
// WAR ROOM - game data for steps 18-25 ("Act II").  Loaded after
// war_room_data2.js and before war_room.js.  Everything here EXTENDS the
// earlier tables (LEVELS, ENEMY_TYPES, CHARACTERS, PERKS, TROPHIES,
// CUTSCENES ...) so steps 1-17 keep working unchanged.
// =====================================================================

// ---------------------------------------------------------------------
// LEVELS 6-8 (Act II).  The campaign is now 8 levels; Survival follows.
// hazard: "jungle" (quicksand + thorns), "sea" (rogue waves), "storm"
// (lightning + wind).  `slowZones` in the arena data = permanent quicksand.
// ---------------------------------------------------------------------
LEVELS.push(
  { name: "Verdant Ruins", tint: null, boss: "golem", hazard: "jungle", act: 2,
    arenas: { powerup: "jungle_clearing", trap: "jungle_ruins", warroom: "golem_temple" },
    waves: [["stalker", "zombie", "zombie", "zombie"],
            ["stalker", "stalker", "zombie", "zombie", "hunter"],
            ["stalker", "stalker", "zombie", "zombie", "hunter", "hunter", "mossgolem"]] },
  { name: "Drowned Fleet", tint: null, boss: "leviathan", hazard: "sea", act: 2,
    arenas: { powerup: "fleet_dock", trap: "sub_hold", warroom: "flagship_deck" },
    waves: [["sailor", "sailor", "sailor", "harpooner"],
            ["sailor", "sailor", "sailor", "diver", "harpooner"],
            ["sailor", "sailor", "sailor", "sailor", "diver", "harpooner", "harpooner"]] },
  { name: "Dragon Spire", tint: null, boss: "dragon", hazard: "storm", act: 2,
    arenas: { powerup: "spire_bridge", trap: "spire_ruins", warroom: "dragon_roost" },
    waves: [["wyrmling", "wyrmling", "cultist", "sentinel"],
            ["wyrmling", "wyrmling", "wyrmling", "cultist", "cultist", "sentinel"],
            ["wyrmling", "wyrmling", "wyrmling", "cultist", "cultist", "sentinel", "sentinel"]] }
);
LEVELS_TOTAL = LEVELS.length;

// ---------------------------------------------------------------------
// NEW ENEMIES (ai = behaviour in war_room_s18_world.js)
// ---------------------------------------------------------------------
ENEMY_TYPES.stalker = {
  name: "Jungle Stalker", weapon: "blade", sprint: true, ai: "pouncer", scale: 1.15,
  hp: 26, speed: 2.6, w: 24, h: 24,
  atkRange: 34, strikeRange: 44, windup: 8, cooldown: 26, recover: 8, dmg: 7,
  pounceRange: 210, pounceWind: 12, pounceTicks: 11, pounceSpeed: 10, pounceDmg: 12, pounceCd: 80, hideAfter: 1,
  xp: 7, orbs: 2, drops: [{ type: "health", chance: 0.14 }, { type: "ammo", chance: 0.2 }]
};
ENEMY_TYPES.zombie = {
  name: "Spore Zombie", weapon: "blade", ai: "zombie", scale: 1.2,
  hp: 34, speed: 1.15, w: 26, h: 26,
  atkRange: 32, strikeRange: 42, windup: 14, cooldown: 34, recover: 12, dmg: 9, lunge: 1.8,
  cloudR: 46, cloudTtl: 200, poison: { dur: 70 },
  xp: 6, orbs: 2, drops: [{ type: "ammo", chance: 0.2 }, { type: "health", chance: 0.1 }]
};
ENEMY_TYPES.hunter = {
  name: "Dart Hunter", weapon: "gun", ai: "shooter", scale: 1.15,
  hp: 22, speed: 2.0, w: 24, h: 24,
  prefMin: 190, prefMax: 290, burst: 3, burstGap: 4, shotSpeed: 8.5, dmg: 4, windup: 16, shotMin: 60, shotMax: 95,
  proj: "dart", poison: { dur: 50 },
  xp: 8, orbs: 2, drops: [{ type: "ammo", chance: 0.3 }, { type: "health", chance: 0.1 }]
};
ENEMY_TYPES.mossgolem = {
  name: "Moss Golem", weapon: "blade", ai: "slammer", scale: 1.6,
  hp: 90, speed: 1.05, w: 34, h: 34,
  atkRange: 50, strikeRange: 60, windup: 18, cooldown: 44, recover: 16, dmg: 14,
  slamWind: 24, slamR: 96, slamDmg: 12, slamCd: 140, armorFront: 0,
  xp: 15, orbs: 3, drops: [{ type: "armor", chance: 0.3 }, { type: "health", chance: 0.2 }]
};
ENEMY_TYPES.sailor = {
  name: "Drowned Sailor", weapon: "blade", ai: "drowned", scale: 1.15,
  hp: 30, speed: 1.7, w: 24, h: 24,
  atkRange: 34, strikeRange: 46, windup: 11, cooldown: 30, recover: 10, dmg: 9,
  submerge: 60, slow: { dur: 30 },
  xp: 6, orbs: 2, drops: [{ type: "ammo", chance: 0.22 }, { type: "health", chance: 0.12 }]
};
ENEMY_TYPES.harpooner = {
  name: "Harpooner", weapon: "gun", ai: "harpooner", scale: 1.2,
  hp: 30, speed: 1.6, w: 26, h: 26,
  prefMin: 160, prefMax: 260, windup: 24, shotMin: 80, shotMax: 120, shotSpeed: 9, dmg: 8, pull: 120,
  xp: 9, orbs: 2, drops: [{ type: "ammo", chance: 0.3 }, { type: "health", chance: 0.15 }]
};
ENEMY_TYPES.diver = {
  name: "Deep Diver", weapon: "blade", ai: "diver", scale: 1.5,
  hp: 110, speed: 1.0, w: 32, h: 32,
  atkRange: 54, strikeRange: 64, windup: 20, cooldown: 46, recover: 18, dmg: 16,
  sweepHalf: 1.6, frontReduce: 0.5,
  xp: 16, orbs: 3, drops: [{ type: "armor", chance: 0.35 }, { type: "health", chance: 0.2 }]
};
ENEMY_TYPES.wyrmling = {
  name: "Wyrmling", weapon: "gun", ai: "wyrmling", scale: 1.0, flier: true,
  hp: 24, speed: 2.4, w: 26, h: 26,
  prefMin: 120, prefMax: 210, windup: 12, shotMin: 55, shotMax: 85, shotSpeed: 6, dmg: 7,
  proj: "fire", burn: { dur: 40 }, swoopCd: 150, swoopWind: 14, swoopTicks: 14, swoopSpeed: 9, swoopDmg: 10,
  xp: 8, orbs: 2, drops: [{ type: "ammo", chance: 0.25 }, { type: "health", chance: 0.12 }]
};
ENEMY_TYPES.cultist = {
  name: "Ash Cultist", weapon: "gun", ai: "cultist", scale: 1.15,
  hp: 28, speed: 1.6, w: 24, h: 24,
  prefMin: 180, prefMax: 280, castCd: 110, castWind: 26, circleR: 40, circles: 3, circleDmg: 10, blinkCd: 160,
  burn: { dur: 50 },
  xp: 10, orbs: 2, drops: [{ type: "health", chance: 0.2 }, { type: "ammo", chance: 0.2 }]
};
ENEMY_TYPES.sentinel = {
  name: "Obsidian Sentinel", weapon: "blade", ai: "slammer", scale: 1.65,
  hp: 120, speed: 0.95, w: 34, h: 34,
  atkRange: 50, strikeRange: 62, windup: 18, cooldown: 44, recover: 16, dmg: 16,
  slamWind: 22, slamR: 110, slamDmg: 14, slamCd: 120, burn: { dur: 50 }, armorFront: 0.5,
  xp: 18, orbs: 4, drops: [{ type: "armor", chance: 0.35 }, { type: "health", chance: 0.2 }]
};
ENEMY_TYPES.mimic = {
  name: "Mimic", title: "It was never a door", weapon: "blade", ai: "mimic", scale: 1.5, miniBoss: true,
  hp: 140, speed: 2.2, w: 34, h: 34,
  hopWind: 10, hopTicks: 12, hopSpeed: 8, chompRange: 56, chompWind: 12, chompDmg: 14, tongueCd: 120, tongueLen: 240, tongueDmg: 8,
  xp: 70, orbs: 10, drops: [{ type: "gadget", chance: 1 }]
};

// ----- bosses
ENEMY_TYPES.golem = {
  name: "The Ruin Golem", title: "Guardian of the Verdant Ruins", boss: true, weapon: "blade", sprint: true, ai: "golemBoss", scale: 2.1,
  hp: 380, speed: 1.15, w: 44, h: 44,
  swingRange: 74, swingWindup: 16, swingDmg: 15, swingCd: 50,
  slamWind: 26, ringSpeed: 4.2, ringDmg: 13, boulderWind: 22, boulderSpeed: 5.5, boulderDmg: 14,
  plates: 4, plateHp: 40, plateReduce: 0.6, summonAt: [0.5], summonType: "mossgolem",
  attackCd: 50,
  xp: 170, orbs: 16, drops: []
};
ENEMY_TYPES.leviathan = {
  name: "The Leviathan", title: "Hunger of the Drowned Fleet", boss: true, weapon: "blade", ai: "leviathan", scale: 1.0,
  hp: 460, speed: 0, w: 70, h: 60, custom: true, storyImg: "story/leviathan", storyK: 2.2,
  biteWind: 26, biteDmg: 18, spoutWind: 20, spoutCount: 6, spoutSpeed: 6, spoutDmg: 9,
  waveWind: 34, waveDmg: 12, tailWind: 24, tailDmg: 14, submergeT: 60, summonEvery: 3, summonType: "sailor",
  attackCd: 40,
  xp: 200, orbs: 18, drops: []
};
ENEMY_TYPES.dragon = {
  name: "The Ashen Dragon", title: "The Ashen Crown itself", boss: true, weapon: "blade", ai: "dragonBoss", scale: 1.0, flier: true,
  hp: 560, speed: 1.4, w: 90, h: 70, custom: true, storyImg: "story/dragon", storyK: 2.1,
  breathWind: 22, breathTicks: 46, breathRange: 260, breathHalf: 0.38, breathDps: 1.2,
  diveWind: 30, diveDmg: 22, diveR: 70, meteorCount: 7, meteorWind: 30, meteorDmg: 14, meteorR: 38,
  tailWind: 18, tailDmg: 16, tailR: 90, summonType: "wyrmling", flyAt: [0.66, 0.33],
  attackCd: 44, burn: { dur: 60 },
  xp: 260, orbs: 22, drops: []
};

// ---------------------------------------------------------------------
// UNLOCKABLE FIGHTERS (earned with trophies - see `unlock`)
// gunMode: "scatter" = 3-pellet blunderbuss, "flame" = bullets ignite.
// ---------------------------------------------------------------------
CHARACTERS.push(
  { id: "corsair", name: "Corsair", role: "Brawler",
    blurb: "Blockade runner with a grudge. Blunderbuss spreads three pellets at close range.",
    blade: "Cutlass", gun: "Blunderbuss", gunMode: "scatter",
    mods: { strength: 1.1, hp: 10, fireRate: 0.8, mag: 0.75, reload: 0.9, speed: 1.0 },
    fx: { scale: 1.15, sweep: 0.9, ghosts: 1 },
    bullet: { w: 10, h: 8, trail: "rgba(255,190,90,0.4)", flash: "#ffcc70", spark: "#ffcc70" },
    unlock: { trophies: 8, text: "Earn 8 trophies" } },
  { id: "dragoon", name: "Dragoon", role: "Lancer",
    blurb: "Last knight of the spire. Longest blade reach; her Flame Lance sets targets alight.",
    blade: "Glaive", gun: "Flame Lance", gunMode: "flame", reach: 1.15,
    mods: { meleeSpeed: 0.9, strength: 1.05, armor: 10, speed: 0.97, fireRate: 0.9 },
    fx: { scale: 1.3, sweep: 1.0, ghosts: 1 },
    bullet: { w: 16, h: 9, trail: "rgba(255,120,40,0.5)", flash: "#ff8a3c", spark: "#ff8a3c" },
    unlock: { trophies: 16, text: "Earn 16 trophies" } }
);
SIGS.corsair = { name: "Broadside", cd: 300, desc: "Cannonballs blast a line toward your aim. (Brute Force makes them hit harder.)" };
SIGS.dragoon = { name: "Dragon Dive", cd: 260, desc: "Leap to your aim and land in a ring of fire. (Fleet Foot leaps further.)" };

// ---------------------------------------------------------------------
// PERKS v3: rarity, per-perk max rank, weapon infusions and patterns.
// rarity: common / rare / epic.  max: highest rank.  slot: "blade" | "gun"
// (infusions use the weapon's element slots).  Existing perks are common.
// ---------------------------------------------------------------------
for (var _pi = 0; _pi < PERKS.length; _pi++) { if (!PERKS[_pi].rarity) PERKS[_pi].rarity = "common"; }
PERKS.push(
  { id: "frostEdge",  name: "Frost Edge",       per: "blade hits slow; rank 3: 3 quick hits freeze", rarity: "rare", max: 3, slot: "blade", elem: "frost" },
  { id: "emberEdge",  name: "Ember Edge",       per: "blade hits set enemies burning",             rarity: "rare", max: 3, slot: "blade", elem: "burn" },
  { id: "venomEdge",  name: "Venom Edge",       per: "blade hits stack poison; rank 3: it spreads", rarity: "rare", max: 3, slot: "blade", elem: "poison" },
  { id: "cryoRounds", name: "Cryo Rounds",      per: "bullets slow; rank 3: 3 quick hits freeze",  rarity: "rare", max: 3, slot: "gun", elem: "frost" },
  { id: "fireRounds", name: "Incendiary Rounds", per: "bullets set enemies burning",               rarity: "rare", max: 3, slot: "gun", elem: "burn" },
  { id: "toxicRounds", name: "Toxic Rounds",    per: "bullets stack poison; rank 3: it spreads",   rarity: "rare", max: 3, slot: "gun", elem: "poison" },
  { id: "twinStrike", name: "Twin Strike",      per: "a second slash follows each swing",          rarity: "rare", max: 3 },
  { id: "wideArc",    name: "Wide Arc",         per: "+20% swing arc, +8% reach",                  rarity: "rare", max: 3 },
  { id: "splitShot",  name: "Split Shot",       per: "fire 2 (then 3) bullets in a spread",        rarity: "rare", max: 2 },
  { id: "doubleTap",  name: "Double Tap",       per: "each shot fires twice (1 ammo)",             rarity: "rare", max: 3 },
  { id: "piercing",   name: "Piercing",         per: "bullets pass through 1 (then 2) enemies",    rarity: "rare", max: 2 },
  { id: "ricochet",   name: "Ricochet",         per: "bullets bounce off cover 1 (then 2) times",  rarity: "rare", max: 2 },
  { id: "demolitions", name: "Demolitions",     per: "+20% blast radius, +15% blast damage, +1 gadget", rarity: "rare", max: 3 },
  { id: "mastery",    name: "Elemental Mastery", per: "+35% effect strength, combos +50%",         rarity: "epic", max: 2 },
  { id: "socket",     name: "Infusion Socket",  per: "a second infusion slot on both weapons",     rarity: "epic", max: 1 }
);
var PERK_RARITY = {
  common: { w: 64, color: "#c8ccd4", label: "COMMON" },
  rare:   { w: 30, color: "#56ccf2", label: "RARE" },
  epic:   { w: 6,  color: "#b07dff", label: "EPIC" }
};

// element tuning (per rank 1/2/3; bosses resist)
var ELEMENTS = {
  frost:  { color: "#8fd0ff", blade: [40, 60, 80], gun: [25, 35, 45], freezeAt: 3, freezeT: 30, chain: 40 },
  burn:   { color: "#ff9a3c", blade: [50, 70, 90], gun: [30, 40, 50], dps: [0.25, 0.35, 0.45] },
  poison: { color: "#8be85c", stacks: [3, 4, 5], gunChance: [0.5, 0.75, 1.0], perStack: 0.08, dur: 100, spreadR: 90 },
  bossSlow: 0.5, bossStacks: 3, socketRank: 6
};
var COMBOS = {
  thermal: { name: "THERMAL SHOCK", color: "#ffd35a", dmg: 18, cd: 60, desc: "Burn + slow/freeze: a burst of bonus damage." },
  blaze:   { name: "TOXIC BLAZE",   color: "#c6ff5c", desc: "Poison + burn: poison ticks twice as fast." },
  numb:    { name: "NUMBING",       color: "#a6e8ff", reduce: 0.6, desc: "Slow + poison: the enemy deals 60% less damage." }
};

// ---------------------------------------------------------------------
// MELEE + WEAPON TUNING
// ---------------------------------------------------------------------
var ARSENAL = {
  meleeRange: 94,        // was 78 (Step 3) - bigger blade radius
  meleeHalfArc: 1.38,    // was 1.25
  scatter: { pellets: 3, spread: 0.2, dmg: 0.55, range: 270 },
  flame: { burn: 20, dps: 0.2 }
};

// ---------------------------------------------------------------------
// SLOT 3: GADGETS.  One gadget type at a time, with charges.
// Throw with the attack button while slot 3 is selected, or G anytime
// (controller: B).  Friendly blasts never hurt you.
// ---------------------------------------------------------------------
var GADGETS = {
  rocket: { name: "Rocket Launcher", short: "Rockets", kind: "rocket", dmg: 42, radius: 70, speed: 7.5, max: 6, pickup: 3, cd: 26, color: "#ffb35a",
            desc: "Fires a rocket in a straight line; explodes on impact." },
  frag:   { name: "Frag Grenade", short: "Frags", kind: "throw", dmg: 34, radius: 68, fuse: 22, max: 4, pickup: 2, cd: 14, color: "#d8d0b0",
            desc: "Lobbed to your aim; bursts after a short fuse." },
  stun:   { name: "Stun Grenade", short: "Stuns", kind: "throw", dmg: 4, radius: 92, fuse: 16, stun: 70, max: 4, pickup: 2, cd: 14, color: "#ffe45c",
            desc: "Stuns everything nearby for 3.5 s (bosses: 1 s)." },
  cryo:   { name: "Cryo Grenade", short: "Cryos", kind: "throw", dmg: 8, radius: 82, fuse: 16, freeze: 50, max: 3, pickup: 2, cd: 14, color: "#9fdcff",
            desc: "Freezes enemies in the blast (bosses are chilled)." },
  fire:   { name: "Firebomb", short: "Firebombs", kind: "throw", dmg: 10, radius: 62, fuse: 14, pool: 150, max: 3, pickup: 2, cd: 14, color: "#ff8a3c",
            desc: "Leaves a burning patch that only hurts enemies." },
  gas:    { name: "Gas Grenade", short: "Gas", kind: "throw", dmg: 0, radius: 74, fuse: 14, cloud: 170, max: 3, pickup: 2, cd: 14, color: "#8be85c",
            desc: "A poison cloud that stacks poison on enemies." }
};
var GADGET_ORDER = ["frag", "stun", "cryo", "fire", "gas", "rocket"];
var START_GADGET = { type: "frag", charges: 2 };

// ---------------------------------------------------------------------
// ELITES
// ---------------------------------------------------------------------
var ELITE = {
  base: 0.04, perLevel: 0.015, perWave: 0.012, max: 0.3, hp: 1.6, xp: 2.5,
  mods: {
    shielded: { name: "Shielded", color: "#7fd0ff", desc: "A bubble soaks the first 45% of its health." },
    swift:    { name: "Swift",    color: "#ffe45c", desc: "45% faster, leaves afterimages." },
    splitter: { name: "Splitter", color: "#8be85c", desc: "Splits into two smaller copies when it dies." },
    volatile: { name: "Volatile", color: "#ff7a5a", desc: "Explodes shortly after it dies - step away!" }
  }
};

// ---------------------------------------------------------------------
// XP v3
// ---------------------------------------------------------------------
var XP3 = {
  campaignMult: 1.15,                       // slight buff in the campaign
  catchUp: 0.25,                            // +25% while below the expected rank
  expectRank: [1, 2, 3, 4, 6, 8, 9, 11],    // expected rank at the START of each level
  survivalStep: 18,                         // rank cost grows +18 per rank in Survival (campaign: +30)
  survivalPerWave: 0.10,                    // Survival XP +10% per wave
  cursedMult: 2.0
};

// ---------------------------------------------------------------------
// DOOR EVENTS: clues, mimics, treasure rooms, cursed rooms
// ---------------------------------------------------------------------
var DOOR_EVENTS = {
  clueHonesty: 0.75,
  clues: {
    powerup: ["Warm golden light spills from under it.", "A soft hum, like a choir far away."],
    trap:    ["Something scratches at the other side.", "A steady ticking. Then a click."],
    warroom: ["A low growl shakes the frame.", "The handle is warm. Something big is breathing."]
  },
  mimicChance: 0.09, mimicFromLevel: 2,
  treasureChance: 0.16, treasureFromLevel: 2, treasureTime: 600,
  cursedChance: 0.2,
  curses: {
    frenzy:  { name: "Frenzy",  desc: "Enemies move 30% faster." },
    famine:  { name: "Famine",  desc: "No health drops." },
    brittle: { name: "Brittle", desc: "You take 25% more damage." },
    horde:   { name: "Horde",   desc: "Two extra enemies every wave." }
  }
};

// ---------------------------------------------------------------------
// TROPHIES v3
// ---------------------------------------------------------------------
TROPHIES.push(
  { id: "lvl6", name: "Ruin Raider",     desc: "Clear Level 6: Verdant Ruins." },
  { id: "lvl7", name: "Storm Rider",     desc: "Clear Level 7: Drowned Fleet." },
  { id: "lvl8", name: "Dragonbane",      desc: "Clear Level 8: Dragon Spire." },
  { id: "boss_golem",     name: "Stone Breaker",   desc: "Defeat the Ruin Golem." },
  { id: "boss_leviathan", name: "Tide Turner",     desc: "Defeat the Leviathan." },
  { id: "boss_dragon",    name: "Ash and Ember",   desc: "Defeat the Ashen Dragon." },
  { id: "elite25",   name: "Elite Hunter",    desc: "Defeat 25 elite enemies.", stat: "elites", goal: 25 },
  { id: "mimic",     name: "Not a Door",      desc: "Defeat a mimic." },
  { id: "treasure3", name: "Treasure Hunter", desc: "Open 3 treasure chests.", stat: "chests", goal: 3 },
  { id: "lockpick",  name: "Light Touch",     desc: "Pick a lock without a single miss." },
  { id: "cursed",    name: "Curse Breaker",   desc: "Clear a cursed room." },
  { id: "combo",     name: "Elementalist",    desc: "Trigger all three elemental combos." },
  { id: "infused",   name: "Fully Infused",   desc: "Take an infusion to its max rank." },
  { id: "gadget50",  name: "Demolitionist",   desc: "Defeat 50 enemies with gadgets.", stat: "gadgetKills", goal: 50 },
  { id: "survive15", name: "Last One Standing", desc: "Reach Survival wave 15." },
  { id: "daily",     name: "Daily Duty",      desc: "Finish a Daily Challenge." },
  { id: "bestiary",  name: "Field Researcher", desc: "Meet every enemy type." },
  { id: "range",     name: "Sharpshooter",    desc: "Score 300+ in the Target Range." }
);

// ---------------------------------------------------------------------
// STORY v3 (Act II + new fighters).  The old ending now plays after Level 8;
// after Level 5 the Act II interlude plays instead.
// ---------------------------------------------------------------------
CUTSCENES.origin_corsair = { title: "Origin: Corsair", panels: [
  { bg: "sea", a: { k: "player", id: "corsair", dir: 0 }, who: "Corsair",
    text: "I ran guns past the Crown's blockade for ten years. Then they burned my ship with my crew still aboard." },
  { bg: "sea", a: { k: "player", id: "corsair", dir: 1 }, who: "Corsair",
    text: "Now I sail for one port only. Wherever the Crown is hiding, that is where I drop anchor." },
  { bg: "dark", a: { k: "player", id: "corsair", dir: 2 }, who: "Corsair",
    text: "Cutlass sharp, powder dry. Let's take back what's ours." } ] };
CUTSCENES.origin_dragoon = { title: "Origin: Dragoon", panels: [
  { bg: "spire", a: { k: "player", id: "dragoon", dir: 0 }, who: "Dragoon",
    text: "My order guarded the Dragon Spire for three hundred years, until the Crown came up the mountain." },
  { bg: "throne", a: { k: "player", id: "dragoon", dir: 1 }, who: "Dragoon",
    text: "They broke my lance and left me in the snow. They should have finished the job." },
  { bg: "dark", a: { k: "player", id: "dragoon", dir: 2 }, who: "Dragoon",
    text: "Steel and flame. I have come to set the sky free." } ] };
CUTSCENES.act2 = { title: "Act II: The Escape Pod", panels: [
  { bg: "space", a: { k: "ship", dir: 0 }, who: "Command",
    text: "Something broke away from the Dreadnought before the blast. An escape pod, burning down toward the southern jungle." },
  { bg: "crash", a: { k: "player", dir: 0 }, who: "",
    text: "If the Crown was aboard that pod, this war is not over. Not yet." },
  { bg: "jungle", a: { k: "player", dir: 1 }, who: "Command",
    text: "Three strongholds left: the ruins, the drowned fleet, and the Dragon Spire. Go end it." } ] };
CUTSCENES.boss_golem = { title: "The Ruin Golem", panels: [
  { bg: "jungle", b: { k: "enemy", id: "golem", dir: 4 }, who: "The Ruin Golem",
    text: "TRESPASSER. THESE RUINS SLEPT FOR A THOUSAND YEARS." },
  { bg: "jungle", a: { k: "player", dir: 0 }, b: { k: "enemy", id: "golem", dir: 4 }, who: "The Ruin Golem",
    text: "THE CROWN WOKE ME. I WILL GRIND YOU INTO THE ROOTS." } ] };
CUTSCENES.boss_leviathan = { title: "The Leviathan", panels: [
  { bg: "sea", b: { k: "enemy", id: "leviathan", dir: 4 }, who: "The Leviathan",
    text: "The fleet belongs to the deep now. So will you." },
  { bg: "sea", a: { k: "player", dir: 0 }, b: { k: "enemy", id: "leviathan", dir: 4 }, who: "The Leviathan",
    text: "Every ship that sinks here feeds me. Come closer to the rail." } ] };
CUTSCENES.boss_dragon = { title: "The Ashen Dragon", panels: [
  { bg: "spire", b: { k: "enemy", id: "dragon", dir: 4 }, who: "The Ashen Dragon",
    text: "So. The little soldier climbs my spire." },
  { bg: "spire", a: { k: "player", dir: 0 }, b: { k: "enemy", id: "dragon", dir: 4 }, who: "The Ashen Dragon",
    text: "I am the Ashen Crown. Every war, every fire, was mine. Now burn." } ] };
CUTSCENES.ending = { title: "War Over", panels: [
  { bg: "spire", a: { k: "player", dir: 0 }, who: "",
    text: "The Ashen Dragon falls. For the first time in a hundred years, the storm over the spire breaks." },
  { bg: "city", a: { k: "player", dir: 1 }, who: "Command",
    text: "Every stronghold is dark. The Crown is finished. Come home, soldier." },
  { bg: "dark", a: { k: "player", dir: 2 }, who: "",
    text: "But somewhere, embers still glow. From here it is survival, until the last of them falls." } ] };
STORY_ORDER = ["origin_soldier", "origin_ranger", "origin_phantom", "origin_crimson", "origin_arctic", "origin_engineer",
               "origin_corsair", "origin_dragoon",
               "boss_rook", "boss_warden", "boss_drake", "boss_regent", "boss_dread",
               "act2", "boss_golem", "boss_leviathan", "boss_dragon", "ending"];

// ---------------------------------------------------------------------
// THE BOOK: codex for every enemy, fighter and piece of terrain.
// demo = the animated "visual explanation" played in the Book.
// ---------------------------------------------------------------------
var CODEX = {
  grunt:    { lvl: 1, role: "Melee", desc: "Outpost conscript with a short blade.", how: "Walks straight at you and swings when close. Short wind-up.", beat: "Step back as it winds up, then hit it during the recovery.", demo: "melee" },
  spitter:  { lvl: 1, role: "Ranged", desc: "Gas-masked rifleman.", how: "Keeps its distance and fires slow shots.", beat: "Strafe sideways - the shots are slow. Close in or out-shoot it.", demo: "ranged" },
  rook:     { lvl: 1, role: "Boss", desc: "Captain Rook, warlord of the Outpost.", how: "Circles you, then dashes along a telegraphed line. Swings when close.", beat: "Sidestep the red dash line; punish him while he recovers.", demo: "charge" },
  crawler:  { lvl: 2, role: "Rusher", desc: "Sewer mutant that scuttles fast.", how: "Charges in a straight line from range; bites poison.", beat: "Sidestep the charge line. Poison fades if you avoid more bites.", demo: "charge" },
  bloater:  { lvl: 2, role: "Exploder", desc: "Swollen hazmat worker.", how: "Waddles close, swells up and bursts into a poison pool.", beat: "Kill it at range, or run when it starts to swell.", demo: "explode" },
  mender:   { lvl: 2, role: "Healer", desc: "Field medic of the Underworks.", how: "Heals the most wounded ally with a beam; lobs poison otherwise.", beat: "Kill it first - every second it lives undoes your damage.", demo: "heal" },
  warden:   { lvl: 2, role: "Boss", desc: "The Warden, keeper of the Underworks.", how: "Regenerates when not hit, slams the ground into poison, summons crawlers.", beat: "Keep constant pressure so he never regenerates. Leave the slam ring.", demo: "slam" },
  imp:      { lvl: 3, role: "Ranged", desc: "Fire imp with a flame pistol.", how: "Fires short bursts of burning shots.", beat: "Burst fire has gaps - weave between them and close in.", demo: "burst" },
  brute:    { lvl: 3, role: "Heavy", desc: "Horned bruiser with a cleaver.", how: "Slow, hits hard and charges from long range.", beat: "Sidestep the charge; he is wide open afterwards.", demo: "charge" },
  drake:    { lvl: 3, role: "Boss", desc: "The Ember Drake, a fire-breathing beast that nests in the lava caverns.", how: "Fire breath cone, rock fans, charges. Phase 2 combines breath and rocks.", beat: "Get behind or beside the breath cone; dodge rocks through the gaps.", demo: "breath" },
  archer:   { lvl: 4, role: "Sniper", desc: "Frost archer of the Citadel.", how: "Long-range arrows that slow; every third shot is a volley.", beat: "Break line of sight with cover, close in between shots.", demo: "volley" },
  guard:    { lvl: 4, role: "Shield", desc: "Citadel guard with a tower shield.", how: "Blocks most damage from the front.", beat: "Circle around - side and back hits land fully.", demo: "shield" },
  regent:   { lvl: 4, role: "Boss", desc: "The Frost Regent, ice-crowned ruler of the Frozen Citadel.", how: "Ice spike fans, a sweeping frost beam, summons guards at 60% and 30%.", beat: "Stand between the spikes; run with the beam's sweep, not against it.", demo: "beam" },
  drone:    { lvl: 5, role: "Kamikaze", desc: "Small, fast Crown attack drone.", how: "Rams you or the satellite.", beat: "Shoot it before it arrives - it dies in a few hits.", demo: "ram" },
  gunship:  { lvl: 5, role: "Ranged", desc: "Armed Crown gunship with twin lasers.", how: "Lasers you or the satellite from mid range.", beat: "Prioritise gunships near the satellite.", demo: "ranged" },
  bomber:   { lvl: 5, role: "Bomber", desc: "Slow, heavily armoured Crown bomber.", how: "Drops homing missiles at the satellite.", beat: "Shoot the missiles down, then the bomber.", demo: "missile" },
  dreadnought: { lvl: 5, role: "Boss", desc: "The Dreadnought, flagship of the Crown.", how: "Turrets, a sweeping beam, missile salvos and drone hangars.", beat: "Stay below the hull, keep moving and clear drones fast.", demo: "beam" },
  stalker:  { lvl: 6, role: "Ambusher", desc: "Jungle stalker - half beast.", how: "Crouches, then pounces along a telegraphed line from long range.", beat: "Watch for the crouch and sidestep the pounce line.", demo: "pounce" },
  zombie:   { lvl: 6, role: "Shambler", desc: "Spore zombie overgrown with fungus.", how: "Slow, lunges when close, bursts into a spore cloud when it dies.", beat: "Kill it at range or step out of the cloud after it falls.", demo: "deathcloud" },
  hunter:   { lvl: 6, role: "Ranged", desc: "Poacher with a dart rifle.", how: "Fires three-dart bursts that poison.", beat: "Dodge the burst sideways; use trees as cover.", demo: "burst" },
  mossgolem:{ lvl: 6, role: "Heavy", desc: "Moss-covered stone golem.", how: "Slow, huge reach and a ground slam ring.", beat: "Bait the slam, step out of the ring, punish the recovery.", demo: "slam" },
  golem:    { lvl: 6, role: "Boss", desc: "The Ruin Golem, a temple guardian of carved stone armour plates.", how: "Stone plates halve damage until broken. Shockwave rings, thrown boulders, summons moss golems at half health.", beat: "Break the glowing plates first; jump the gaps in each ring.", demo: "ring" },
  sailor:   { lvl: 7, role: "Melee", desc: "Drowned sailor risen from the deep.", how: "Rises from the water, swings a rusty cutlass that slows.", beat: "Watch the deck edges - kill it as it surfaces.", demo: "emerge" },
  harpooner:{ lvl: 7, role: "Puller", desc: "Harpooner with a chain gun.", how: "Fires a harpoon that drags you toward it.", beat: "Sidestep the long aim line; pulled? Swing as you land.", demo: "harpoon" },
  diver:    { lvl: 7, role: "Tank", desc: "Deep diver in a brass suit.", how: "Blocks half of frontal damage; huge anchor sweep.", beat: "Attack its back; stay outside the sweep arc.", demo: "sweep" },
  leviathan:{ lvl: 7, role: "Boss", desc: "The Leviathan, a sea serpent that hunts the Crown fleet from below.", how: "Surfaces at the rails to bite, spits water volleys, sends rogue waves across the deck and summons drowned sailors.", beat: "Stay mid-deck, read the ripples, jump the wave through its gap.", demo: "tidal" },
  wyrmling: { lvl: 8, role: "Flier", desc: "Young dragon of the spire.", how: "Flies, spits fire and swoops through you.", beat: "Sidestep the swoop line; flying means cover won't stop it.", demo: "swoop" },
  cultist:  { lvl: 8, role: "Caster", desc: "Ash cultist of the Crown.", how: "Drops burning circles on you and blinks away.", beat: "Keep moving; the circles take a moment to ignite.", demo: "firecircle" },
  sentinel: { lvl: 8, role: "Heavy", desc: "Obsidian sentinel with lava cracks.", how: "Armoured front, ground slam that burns.", beat: "Flank it and bait the slam.", demo: "slam" },
  dragon:   { lvl: 8, role: "Final boss", desc: "The Ashen Dragon - the Ashen Crown itself.", how: "Fire breath sweeps, tail swipes, meteor rain, and it takes to the sky to dive-bomb you.", beat: "Stay at its side, scatter from meteors, run from the dive shadow.", demo: "dive" },
  mimic:    { lvl: 0, role: "Mini-boss", desc: "A door that was never a door.", how: "Hops toward you, chomps up close and lashes its tongue.", beat: "Keep distance, punish after the hop. Worth double XP.", demo: "chomp" }
};
var TERRAIN_CODEX = [
  { id: "cover", name: "Cover", icon: "cover", where: "Every level", text: "Crates, walls, pillars and rails block movement and almost every shot - yours and theirs. Duck behind cover to break a shooter's line of sight, then step out to return fire." },
  { id: "poison", name: "Poison pool", icon: "poison", where: "Level 2: Toxic Sewers (and burst Bloaters)", text: "Green sludge. Standing in it poisons you: damage over time that keeps ticking for a moment after you step out. Walk around the edge." },
  { id: "fire", name: "Fire vent", icon: "fire", where: "Level 3: Ember Caverns", text: "A glowing ring appears on the floor, then erupts in flame a moment later. Step out of the ring as soon as it starts to glow - it burns anything inside." },
  { id: "ice", name: "Ice patch", icon: "ice", where: "Level 4: Frozen Citadel", text: "Frozen floor. You move slower while standing on it, which makes dodging harder. Fight from the bare stone between patches." },
  { id: "quicksand", name: "Quicksand", icon: "quicksand", where: "Level 6: Verdant Ruins", text: "Sinking sand slows you AND most enemies to a crawl. Lure melee enemies into it, then shoot them while they wade." },
  { id: "thorns", name: "Thorn bramble", icon: "thorns", where: "Level 6: Verdant Ruins", text: "Vines creep in after a short warning and scratch anyone standing inside. They wither after a while - wait them out or go around." },
  { id: "wave", name: "Rogue wave", icon: "wave", where: "Level 7: Drowned Fleet (and the Leviathan)", text: "A wall of water sweeps across the deck. The dashed band shows the gap - stand in the gap as it passes or take a hit and get shoved." },
  { id: "lightning", name: "Lightning strike", icon: "lightning", where: "Level 8: Dragon Spire", text: "A yellow circle marks where the bolt will land and fills up as it charges. Leave the circle before it fills completely." },
  { id: "wind", name: "Wind gust", icon: "wind", where: "Level 8: Dragon Spire", text: "Streaks across the screen mean a gust: everything is pushed sideways for a few seconds. Lean against it and keep away from the hazards it could push you into." },
  { id: "key", name: "Key + locked door", icon: "key", where: "Trap rooms", text: "Survive every wave, then a key drops somewhere in the room. Follow the radar arrow to it, grab it, and the locked door opens." },
  { id: "exit", name: "Exit door", icon: "exit", where: "Every room", text: "Appears once a room is cleared. Walk through it to move on to the next set of doors." },
  { id: "altar", name: "Altars", icon: "altar", where: "Power-up rooms", text: "Each altar holds a boon or a perk. You may claim only ONE per room - read them all before you step on one." },
  { id: "clue", name: "Door clues", icon: "clue", where: "Door halls", text: "A whisper above each door hints at what is behind it. Clues tell the truth three times out of four, so do not trust them blindly." },
  { id: "cursed", name: "Cursed door", icon: "cursed", where: "Door halls (level 2+)", text: "Purple runes mean a curse for that room - faster enemies, no healing, extra damage taken or a bigger horde - but every XP orb is worth double." },
  { id: "treasure", name: "Treasure room", icon: "treasure", where: "Power-up doors (sometimes)", text: "A locked chest instead of altars. Attack next to it to start the lockpick: press when the pick is in the green zone on each pin. A mimic may be waiting instead." },
  { id: "elite", name: "Elites", icon: "elite", where: "Levels 2-8 and Survival", text: "Crowned enemies with a gold aura and a modifier (shielded, splitting, volatile, swift...). Tougher, but worth 2.5x XP and always drop something." },
  { id: "satellite", name: "Satellite", icon: "satellite", where: "Level 5: Orbital Station", text: "Enemy ships attack the satellite as well as you. Its health bar is at the top - if it is destroyed, the defence fails. Shoot missiles down before they reach it." }
];

// ---------------------------------------------------------------------
// VOICES (rendered with Kokoro TTS by tools/audio/make_voices.py into
// assets/audio/voice/<id>.mp3).  Speakers: fighters, bosses, Command,
// narrator, barks.  Cutscene panels are voiced as cs_<scene>_<panel>.
// ---------------------------------------------------------------------
var VOICE_LINES = {};
(function () {
  var F = {
    soldier:  { ult: ["Everybody down!", "Lighting it up!"], sig: ["On me! Push forward!", "Second wind!"], win: ["Room clear. Moving on.", "Sector secured."],
                lose: ["Tell them I held the line."], boss: ["Target down. That one was for the wall."], low: ["I'm hit! Need a patch!"], throw: ["Frag out!"], start: ["Weapons hot. Let's go."] },
    ranger:   { ult: ["Nowhere left to run!", "Eyes up, here it comes!"], sig: ["Volley!", "Fan the hammer!"], win: ["Clean shots. Next.", "The trail leads on."],
                lose: ["Lost the trail..."], boss: ["Seventeen smokes. That makes eighteen."], low: ["Bleeding. Keep moving!"], throw: ["Catch!"], start: ["Light on my feet. Let's hunt."] },
    phantom:  { ult: ["Silence.", "You never saw me."], sig: ["Blink.", "Behind you."], win: ["Another door. Another ghost.", "Clean."],
                lose: ["Even shadows fade."], boss: ["The witness stays buried. You don't."], low: ["Careless."], throw: ["A gift."], start: ["Every door. One by one."] },
    crimson:  { ult: ["Burn it all down!", "Feel that?!"], sig: ["Ground and pound!", "Out of my way!"], win: ["Next! Who's next?!", "Is that all you've got?"],
                lose: ["They bombed the line... again."], boss: ["I held the line. I broke yours."], low: ["Just a scratch!"], throw: ["Boom time!"], start: ["Let's break something."] },
    arctic:   { ult: ["Absolute zero.", "Winter is here."], sig: ["Bulwark up.", "Hold fast."], win: ["Cold work. Done.", "Steady. Onward."],
                lose: ["Colder than I thought."], boss: ["Frozen solid."], low: ["Armor cracking."], throw: ["Incoming."], start: ["Stay frosty."] },
    engineer: { ult: ["Overclocked! Full power!", "Maximum output!"], sig: ["Supply drop, coming in hot!", "Restock!"], win: ["Fixed it. By breaking them.", "Efficiency!"],
                lose: ["Should have rebuilt the feed..."], boss: ["Disassembled."], low: ["Need repairs. Me, not the gun."], throw: ["Fire in the hole!"], start: ["Tools ready. Let's tinker."] },
    corsair:  { ult: ["Hoist the colors!", "Every hand to the guns!"], sig: ["Broadside! Fire!", "Give them the cannons!"], win: ["The plunder is ours.", "Smooth sailing."],
                lose: ["Down to the locker..."], boss: ["Sunk without a trace."], low: ["Taking on water!"], throw: ["Powder keg!"], start: ["Weigh anchor. Let's go."] },
    dragoon:  { ult: ["Dragonfire!", "By scale and steel!"], sig: ["From above!", "Dive!"], win: ["Honor holds.", "Onward, to the spire."],
                lose: ["The flame goes out."], boss: ["Your reign ends."], low: ["My armor buckles!"], throw: ["Take this!"], start: ["Steel ready. Flame ready."] }
  };
  for (var c in F) for (var k in F[c]) for (var i = 0; i < F[c][k].length; i++) VOICE_LINES[c + "_" + k + (i + 1)] = [c, F[c][k][i]];
  var B = {
    rook:      { taunt: "You're slower than you look!", rage: "Now you've made me angry!", die: "The fist... opens..." },
    warden:    { taunt: "Breathe deep.", rage: "The Underworks feed me!", die: "The pipes... run dry..." },
    drake:     { taunt: "Burn!", rage: "Fire and stone, together!", die: "The forges... go cold..." },
    regent:    { taunt: "Kneel.", rage: "Winter takes all!", die: "Four hundred winters... ended." },
    dread:     { taunt: "Target acquired.", rage: "Hull breach. Engaging all weapons.", die: "Critical failure." },
    golem:     { taunt: "TRESPASSER.", rage: "THE RUINS... REMEMBER.", die: "Return... to stone..." },
    leviathan: { taunt: "Sink.", rage: "The deep hungers!", die: "The tide... recedes..." },
    dragon:    { taunt: "Kneel before the ash!", rage: "Feel the fury of the sky!", die: "My fire... my crown..." },
    mimic:     { taunt: "Surprise!", rage: "Knock knock!", die: "Should have... knocked..." }
  };
  for (var b in B) for (var t in B[b]) VOICE_LINES[b + "_" + t] = [b, B[b][t]];
  var BARK = { grunt: ["There!", "Get them!"], cultist: ["Burn for the Crown!"], harpooner: ["Reel them in!"], hunter: ["Fresh game."], sailor: ["Join us... below..."] };
  for (var k2 in BARK) for (var j = 0; j < BARK[k2].length; j++) VOICE_LINES["bark_" + k2 + (j + 1)] = ["bark_" + k2, BARK[k2][j]];
})();
// cutscene speaker names -> voice ids
var VOICE_SPEAKERS = {
  "Command": "command", "": "narrator",
  "Captain Rook": "rook", "The Warden": "warden", "The Ember Drake": "drake", "The Frost Regent": "regent",
  "The Ruin Golem": "golem", "The Leviathan": "leviathan", "The Ashen Dragon": "dragon"
};

// ---------------------------------------------------------------------
// DAILY CHALLENGE mutators (two are picked by the date's seed)
// ---------------------------------------------------------------------
var DAILY_MUTATORS = {
  glass:     { name: "Glass Cannon", desc: "You deal 50% more damage and take 50% more." },
  elites:    { name: "Elite Surge",  desc: "35% of enemies are elites." },
  scarce:    { name: "Scarce Ammo",  desc: "Half the ammo from pickups." },
  swift:     { name: "Swift Foes",   desc: "Enemies move 25% faster." },
  cursed:    { name: "Cursed Halls", desc: "Every trap and war room is cursed (double XP)." },
  vampire:   { name: "Bloodthirst",  desc: "No health drops; every kill heals 2." },
  arsenal:   { name: "Arsenal",      desc: "Start with a rocket launcher (6 rockets)." },
  elemental: { name: "Elemental",    desc: "Start with a random infusion on each weapon." }
};
var DAILY = { levels: 3, scoreKill: 10, scoreFlawless: 200, scoreTimePar: 1800, scoreTimeMul: 0.5 };

// ---------------------------------------------------------------------
// TARGET RANGE (Training minigame)
// ---------------------------------------------------------------------
var RANGE = { time: 900, target: 10, gold: 30, bomb: -25, goal: 300 };
