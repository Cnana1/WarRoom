// =====================================================================
// WAR ROOM - game data (tunable numbers live here, logic lives in war_room.js)
// Loaded BEFORE war_room.js.
// =====================================================================

// ---------------------------------------------------------------------
// BASE STATS - what an "average" fighter has before character mods and perks.
// ---------------------------------------------------------------------
var BASE_STATS = {
  speed: 5,            // px per tick walking
  strength: 1,         // multiplies melee + bullet damage
  bladeCd: 16,         // ticks between sword swings
  pistolCd: 5,         // ticks between shots
  reloadTicks: 24,
  magSize: 12,
  reserveCap: 60,
  maxHealth: 100,
  startArmor: 0,
  stamina: 100,
  staminaRegen: 1.0,
  regenDelay: 24,
  magnet: 60,          // px radius that pulls XP orbs in
  xpGain: 1
};

// ---------------------------------------------------------------------
// CHARACTERS
// mods: multipliers (1 = average) except hp / armor which are added.
//   speed, strength, meleeSpeed, fireRate, reload (reload SPEED), mag, reserve,
//   stamina, magnet, xp   |   hp, armor
// Every fighter is a trade: gains in one area are paid for in another.
// tools/balance check: the weighted score of each fighter stays within a
// narrow band (see the BALANCE_WEIGHTS table + test_step4.js).
// fx / bullet drive the per-character attack visuals.
// ---------------------------------------------------------------------
var CHARACTERS = [
  { id: "soldier", name: "Soldier", role: "All-rounder",
    blurb: "Standard-issue. Dependable, a little extra XP and spare ammo.",
    blade: "Combat Blade", gun: "M9 Sidearm",
    mods: { xp: 1.05, reserve: 1.1 },
    fx: { scale: 1.10, sweep: 0.80, ghosts: 1 },
    bullet: { w: 16, h: 6, trail: "rgba(255,190,80,0.35)", flash: "#ffd070", spark: "#ffcf66" } },

  { id: "ranger", name: "Ranger", role: "Fast gunner",
    blurb: "Hooded scout. Quick on her feet and with the trigger, but fragile.",
    blade: "Hunter's Knife", gun: "Longshot",
    mods: { speed: 1.12, fireRate: 1.15, reserve: 1.2, hp: -15, strength: 0.92, reload: 0.9 },
    fx: { scale: 0.95, sweep: 0.55, ghosts: 0 },
    bullet: { w: 22, h: 5, trail: "rgba(255,150,60,0.40)", flash: "#ffb060", spark: "#ff9a40" } },

  { id: "phantom", name: "Phantom", role: "Blade dancer",
    blurb: "Silent operative. Blindingly fast with a blade, hits like a whisper.",
    blade: "Shadow Edge", gun: "Pulse Pistol",
    mods: { meleeSpeed: 1.3, stamina: 1.3, speed: 1.06, strength: 0.85, hp: -10, mag: 0.75 },
    fx: { scale: 1.25, sweep: 1.25, ghosts: 3 },
    bullet: { w: 20, h: 8, trail: "rgba(90,230,255,0.45)", flash: "#7ae8ff", spark: "#8af0ff" } },

  { id: "crimson", name: "Crimson", role: "Heavy hitter",
    blurb: "Horned shock trooper. Every blow lands hard; nothing about him is quick.",
    blade: "Cleaver", gun: "Hand Cannon",
    mods: { strength: 1.25, hp: 20, speed: 0.9, meleeSpeed: 0.8, reload: 0.85, fireRate: 0.9 },
    fx: { scale: 1.35, sweep: 0.95, ghosts: 1 },
    bullet: { w: 14, h: 10, trail: "rgba(255,90,40,0.45)", flash: "#ff7a3a", spark: "#ff6030" } },

  { id: "arctic", name: "Arctic", role: "Tank",
    blurb: "Cold-weather specialist. Starts with armor and a thick hide; slow to act.",
    blade: "Ice Saber", gun: "Frost Rifle",
    mods: { armor: 30, hp: 15, reload: 1.15, speed: 0.92, meleeSpeed: 0.85, fireRate: 0.9 },
    fx: { scale: 1.12, sweep: 0.80, ghosts: 1 },
    bullet: { w: 20, h: 8, trail: "rgba(140,210,255,0.45)", flash: "#bfe8ff", spark: "#d8f4ff" } },

  { id: "engineer", name: "Engineer", role: "Supply master",
    blurb: "Fixes what he breaks. Huge magazines, a strong XP magnet; clumsy in melee.",
    blade: "Pipe Cutter", gun: "Rivet Gun",
    mods: { mag: 1.4, reserve: 1.3, reload: 0.9, magnet: 1.4, strength: 0.95, speed: 0.97, meleeSpeed: 0.9, hp: -5 },
    fx: { scale: 1.05, sweep: 0.70, ghosts: 0 },
    bullet: { w: 13, h: 9, trail: "rgba(255,226,90,0.35)", flash: "#ffe45c", spark: "#ffe45c" } }
];

// score per +10% (or per +10 hp / armor).  A fighter's sum should land in
// roughly +0.2 .. +0.9 so nobody is strictly better or worse than another.
var BALANCE_WEIGHTS = {
  speed: 1.0, strength: 1.2, meleeSpeed: 0.8, fireRate: 0.8, reload: 0.4,
  mag: 0.4, reserve: 0.3, stamina: 0.3, magnet: 0.15, xp: 0.5, hp: 0.7, armor: 0.5
};

// ---------------------------------------------------------------------
// PERKS (max rank 5). Offered on the upgrade screen after each level; later
// steps add power-up-door perks and character-linked special moves that
// combine with these.
// ---------------------------------------------------------------------
var PERK_MAX_RANK = 5;
var PERKS = [
  { id: "speed",    name: "Fleet Foot",   per: "+6% move speed" },
  { id: "strength", name: "Brute Force",  per: "+8% damage" },
  { id: "meleeCd",  name: "Quick Hands",  per: "+7% blade swing speed" },
  { id: "fireRate", name: "Hair Trigger", per: "+7% fire rate" },
  { id: "reload",   name: "Fast Mags",    per: "+10% reload speed" },
  { id: "ammo",     name: "Deep Pockets", per: "+2 magazine, +8 reserve cap" },
  { id: "sprint",   name: "Second Wind",  per: "sprint recovers faster" },
  { id: "vitality", name: "Vitality",     per: "+10 max health" },
  { id: "magnet",   name: "Magnetism",    per: "+25% XP pickup radius" },
  { id: "scholar",  name: "Scholar",      per: "+10% XP gained" }
];

// ---------------------------------------------------------------------
// XP / RANKS
// ---------------------------------------------------------------------
var XP_BASE = 50, XP_STEP = 30;   // XP to go from rank r to r+1 = XP_BASE + XP_STEP * r
var XP_LEVEL_SCALE = 0.10;        // orb value +10% per campaign level above 1

var TALLY = {
  clear:   { base: 30, perLevel: 10 },
  flawless:{ base: 25, perLevel: 5 },
  speed:   { base: 20, perLevel: 5, parTrap: 1700, parWarroom: 1300 }   // ticks (20 / s)
};

// Survival (after the last campaign level, no doors)
var SURVIVAL = {
  arena: "outpost_yard",
  upgradeEvery: 3,        // waves
  hpPerWave: 0.07,
  startGrunts: 3, gruntsPerWave: 0.8,
  spitterFrom: 2, spitterEvery: 2, spitterCap: 7,
  wavePause: 50
};

// ---------------------------------------------------------------------
// LEVELS
// Add more entries here to grow the campaign; when the last level is
// cleared the game rolls straight into endless Survival (no doors).
// ---------------------------------------------------------------------
var LEVELS = [
  { name: "Ruined Outpost",  tint: null },
  { name: "Toxic Sewers",    tint: "rgba(60,150,80,0.20)" },
  { name: "Ember Caverns",   tint: "rgba(220,90,30,0.22)" },
  { name: "Frozen Citadel",  tint: "rgba(90,150,230,0.22)" },
  { name: "Orbital Station", tint: "rgba(10,10,50,0.40)" }
];
var LEVELS_TOTAL = LEVELS.length;

// Which arena each room type uses (levels reuse Level 1 art until steps 7-8).
var LEVEL_ARENAS = {
  powerup: "crate_yard",
  trap: "outpost_yard",
  warroom: "rook_arena"
};

// Enemy stats. All speeds are px per tick (20 ticks = 1 s); times are ticks.
// xp = total XP dropped, orbs = how many orbs it is split into.
var ENEMY_TYPES = {
  grunt: {
    name: "Grunt", weapon: "blade", scale: 1.2,
    hp: 24, speed: 2.3, w: 26, h: 26,
    atkRange: 36,        // starts a swing inside this distance
    strikeRange: 46,     // the swing connects if the player is still inside this
    windup: 9, cooldown: 28, recover: 8, dmg: 8,
    xp: 4, orbs: 1,
    drops: [{ type: "ammo", chance: 0.22 }, { type: "health", chance: 0.12 }]
  },
  spitter: {
    name: "Spitter", weapon: "gun", scale: 1.15,
    hp: 18, speed: 1.9, w: 24, h: 24,
    prefMin: 150, prefMax: 240,   // keeps this distance band from the player
    windup: 14, shotMin: 55, shotMax: 95, shotSpeed: 5.5, dmg: 8,
    xp: 6, orbs: 2,
    drops: [{ type: "ammo", chance: 0.30 }, { type: "health", chance: 0.20 }]
  },
  rook: {
    name: "Captain Rook", title: "Warlord of the Outpost", boss: true, weapon: "blade", scale: 1.75,
    hp: 170, speed: 2.3, w: 34, h: 34,
    orbitR: 150,
    circleTime: 70, circleTime2: 44,           // how long he circles before the next dash
    dashWindup: 16, dashTicks: 15, dashSpeed: 11, dashDmg: 16, recover: 26,
    swingRange: 70, swingWindup: 10, swingDmg: 12, swingCd: 44,
    xp: 60, orbs: 8,
    drops: []
  }
};

// Trap room: three short waves (counts get +1 grunt per level above 1).
var TRAP_WAVES = [
  ["grunt", "grunt", "grunt"],
  ["grunt", "grunt", "grunt", "spitter"],
  ["grunt", "grunt", "grunt", "spitter", "spitter"]
];

// Pickup values
var PICKUP_VALUES = { health: 20, ammo: 12, armor: 20 };
var POWERUP_VALUES = { health: 25, ammo: 18, armor: 25 };
