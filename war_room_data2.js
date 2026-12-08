// =====================================================================
// WAR ROOM - game data, steps 5-10.  Loaded AFTER war_room_data.js:
// everything here extends or replaces the Step 4 tables, so the Step 4
// numbers stay the foundation.
// =====================================================================

// ---------------------------------------------------------------------
// LEVELS (replaces the Step 4 list; same names, now with their own
// arenas, trap waves, hazard and boss).  `space: true` = the starfighter level.
// ---------------------------------------------------------------------
var LEVELS = [
  { name: "Ruined Outpost", tint: null, boss: "rook", hazard: null,
    arenas: { powerup: "crate_yard", trap: "outpost_yard", warroom: "rook_arena" },
    waves: [["grunt", "grunt", "grunt"],
            ["grunt", "grunt", "grunt", "spitter"],
            ["grunt", "grunt", "grunt", "spitter", "spitter"]] },

  { name: "Toxic Sewers", tint: null, boss: "warden", hazard: "poison",
    arenas: { powerup: "sewer_yard", trap: "sewer_trap", warroom: "sewer_boss" },
    waves: [["crawler", "crawler", "crawler", "crawler", "grunt"],
            ["crawler", "crawler", "crawler", "bloater", "grunt", "grunt"],
            ["crawler", "crawler", "crawler", "bloater", "bloater", "mender", "grunt", "grunt"]] },

  { name: "Ember Caverns", tint: null, boss: "drake", hazard: "fire",
    arenas: { powerup: "ember_yard", trap: "ember_trap", warroom: "ember_boss" },
    waves: [["imp", "imp", "imp", "grunt", "grunt"],
            ["imp", "imp", "imp", "brute", "grunt", "grunt"],
            ["imp", "imp", "imp", "imp", "brute", "brute", "spitter", "spitter"]] },

  { name: "Frozen Citadel", tint: null, boss: "regent", hazard: "ice",
    arenas: { powerup: "frost_yard", trap: "frost_trap", warroom: "frost_boss" },
    waves: [["archer", "archer", "archer", "guard", "guard"],
            ["archer", "archer", "guard", "guard", "guard", "mender"],
            ["archer", "archer", "archer", "guard", "guard", "brute", "mender"]] },

  { name: "Orbital Station", tint: null, space: true, boss: "dreadnought", hazard: null,
    arenas: { powerup: "space_field", trap: "space_trap", warroom: "space_boss" },
    waves: [["drone", "drone", "drone", "drone", "gunship"],
            ["drone", "drone", "drone", "gunship", "gunship", "bomber"],
            ["drone", "drone", "drone", "drone", "gunship", "gunship", "bomber", "bomber"]] }
];
var LEVELS_TOTAL = LEVELS.length;

// ---------------------------------------------------------------------
// NEW ENEMIES.  `ai` picks the behaviour in war_room_s7.js / s8.js.
// Speeds are px per tick (20 ticks = 1 s); times are ticks.
// ---------------------------------------------------------------------
ENEMY_TYPES.crawler = {
  name: "Crawler", weapon: "blade", sprint: true, ai: "charger", scale: 1.1,
  hp: 18, speed: 2.9, w: 24, h: 24,
  atkRange: 34, strikeRange: 44, windup: 8, cooldown: 26, recover: 8, dmg: 6,
  chargeRange: 170, chargeWind: 8, chargeTicks: 9, chargeSpeed: 8.5, chargeDmg: 8, chargeCd: 90, chargeRecover: 16,
  poison: { dur: 80, dps: 1 },
  xp: 5, orbs: 1, drops: [{ type: "ammo", chance: 0.2 }, { type: "health", chance: 0.12 }]
};
ENEMY_TYPES.bloater = {
  name: "Bloater", weapon: "blade", ai: "bloater", scale: 1.5,
  hp: 36, speed: 1.35, w: 32, h: 32,
  fuseRange: 46, fuse: 16, blastR: 72, blastDmg: 14, poolR: 38, poolTtl: 220,
  xp: 8, orbs: 2, drops: [{ type: "health", chance: 0.2 }]
};
ENEMY_TYPES.mender = {
  name: "Mender", weapon: "gun", ai: "mender", scale: 1.15,
  hp: 28, speed: 1.8, w: 24, h: 24,
  prefMin: 170, prefMax: 260, healRange: 240, healFrac: 0.16, healCd: 60,
  windup: 16, shotMin: 80, shotMax: 120, shotSpeed: 4.5, dmg: 6, proj: "poison", poison: { dur: 60 },
  xp: 9, orbs: 2, drops: [{ type: "health", chance: 0.3 }]
};
ENEMY_TYPES.imp = {
  name: "Imp", weapon: "gun", ai: "shooter", scale: 1.1,
  hp: 20, speed: 2.7, w: 22, h: 22,
  prefMin: 110, prefMax: 200, burst: 2, burstGap: 5, shotSpeed: 6.5, dmg: 6, windup: 10, shotMin: 40, shotMax: 70,
  proj: "fire", burn: { dur: 50, dps: 1 },
  xp: 7, orbs: 2, drops: [{ type: "ammo", chance: 0.25 }, { type: "health", chance: 0.1 }]
};
ENEMY_TYPES.archer = {
  name: "Frost Archer", weapon: "gun", ai: "shooter", scale: 1.15,
  hp: 24, speed: 1.9, w: 24, h: 24,
  prefMin: 200, prefMax: 300, burst: 1, burstGap: 0, shotSpeed: 9, dmg: 9, windup: 20, shotMin: 60, shotMax: 100,
  proj: "arrow", slow: { dur: 50 }, volleyEvery: 3, volleySpread: 0.22,
  xp: 8, orbs: 2, drops: [{ type: "ammo", chance: 0.3 }, { type: "health", chance: 0.1 }]
};
ENEMY_TYPES.brute = {
  name: "Brute", weapon: "blade", ai: "charger", scale: 1.6,
  hp: 70, speed: 1.5, w: 34, h: 34,
  atkRange: 46, strikeRange: 58, windup: 14, cooldown: 40, recover: 14, dmg: 16,
  chargeRange: 260, chargeWind: 18, chargeTicks: 16, chargeSpeed: 7.5, chargeDmg: 20, chargeCd: 130, chargeRecover: 34,
  xp: 14, orbs: 3, drops: [{ type: "armor", chance: 0.25 }, { type: "health", chance: 0.2 }]
};
ENEMY_TYPES.guard = {
  name: "Citadel Guard", weapon: "blade", ai: "guard", scale: 1.35,
  hp: 54, speed: 1.7, w: 30, h: 30,
  atkRange: 40, strikeRange: 52, windup: 16, cooldown: 40, recover: 12, dmg: 12,
  shield: { arc: 1.0, reduce: 0.75 },
  xp: 11, orbs: 3, drops: [{ type: "armor", chance: 0.3 }]
};

// ----- bosses
ENEMY_TYPES.warden = {
  name: "The Warden", title: "Keeper of the Underworks", boss: true, weapon: "blade", sprint: true, ai: "warden", scale: 1.9,
  hp: 230, speed: 2.0, w: 36, h: 36,
  orbitR: 80, swingRange: 66, swingWindup: 10, swingDmg: 12, swingCd: 40,
  slamWind: 22, slamR: 120, slamDmg: 13, slamCd: 120, poison: { dur: 80, dps: 1 },
  summonCd: 260, summonMax: 4, regen: 0.0011, regenDelay: 50,
  xp: 90, orbs: 10, drops: []
};
ENEMY_TYPES.drake = {
  name: "The Ember Drake", title: "Wyrm of the Ember Caverns", boss: true, weapon: "gun", sprint: true, ai: "drake", scale: 2.0,
  hp: 250, speed: 1.9, w: 40, h: 40,
  prefMin: 150, prefMax: 230,
  breathWind: 18, breathTicks: 38, breathRange: 200, breathHalf: 0.42, breathDps: 1.1,
  rockSpeed: 5.5, rockDmg: 10, rockGap: 12,
  chargeWind: 16, chargeTicks: 17, chargeSpeed: 11, chargeDmg: 18, recover: 24, attackCd: 46,
  burn: { dur: 50, dps: 1 },
  xp: 120, orbs: 12, drops: []
};
ENEMY_TYPES.regent = {
  name: "The Frost Regent", title: "Regent of the Frozen Citadel", boss: true, weapon: "blade", sprint: true, ai: "regent", scale: 1.9,
  hp: 290, speed: 2.1, w: 36, h: 36,
  orbitR: 150, spikeFan: 5, spikeSpeed: 6, spikeDmg: 9,
  beamWind: 26, beamTicks: 16, beamLen: 420, beamHalfW: 14, beamDmg: 15, sweep: 0.9,
  swingRange: 66, swingWindup: 10, swingDmg: 13, swingCd: 44,
  summonAt: [0.6, 0.3], attackCd: 54, slow: { dur: 60 },
  xp: 150, orbs: 14, drops: []
};

// ----- space enemies (ai handled in war_room_s8.js; sheets are ships/ pngs)
ENEMY_TYPES.drone = {
  name: "Drone", ship: true, ai: "drone", hp: 12, speed: 3.6, w: 22, h: 22, scale: 1.0,
  ramDmg: 6, satDmg: 5, xp: 3, orbs: 1, drops: [{ type: "ammo", chance: 0.18 }]
};
ENEMY_TYPES.gunship = {
  name: "Gunship", ship: true, ai: "gunship", hp: 34, speed: 1.9, w: 30, h: 30, scale: 1.1,
  prefMin: 150, prefMax: 240, windup: 12, shotMin: 40, shotMax: 70, shotSpeed: 7.5, dmg: 7, satDmg: 5,
  xp: 8, orbs: 2, drops: [{ type: "ammo", chance: 0.3 }, { type: "health", chance: 0.15 }]
};
ENEMY_TYPES.bomber = {
  name: "Bomber", ship: true, ai: "bomber", hp: 52, speed: 1.4, w: 36, h: 36, scale: 1.2,
  dropCd: 70, missileSpeed: 3.2, missileDmg: 12, satDmg: 12, missileLife: 150,
  xp: 12, orbs: 3, drops: [{ type: "armor", chance: 0.3 }, { type: "health", chance: 0.2 }]
};
ENEMY_TYPES.dreadnought = {
  name: "The Dreadnought", title: "Flagship of the Ashen Crown", boss: true, ship: true, ai: "dread", scale: 0.9,
  hp: 420, speed: 0, w: 280, h: 110,
  turretCd: 30, turretSpeed: 6.5, turretDmg: 8,
  beamWind: 30, beamTicks: 60, beamDmg: 12, beamHalfW: 16, beamCd: 150,
  salvoCd: 220, missiles: 5, missileDmg: 12, hangarCd: 300, hangarMax: 5,
  xp: 220, orbs: 18, drops: []
};

// ---------------------------------------------------------------------
// SPACE LEVEL (Level 5)
// ---------------------------------------------------------------------
var SPACE = {
  satelliteHp: 220,
  satelliteScale: 1.0,
  playerScale: 1.15,
  shipHit: { ox: 6, oy: 6, w: 16, h: 16 }
};

// ---------------------------------------------------------------------
// STEP 5: altars + keys
// ---------------------------------------------------------------------
var ALTAR = {
  choices: 3,
  perkChance: 0.55,
  boons: [
    { id: "heal",   name: "Field Medic",   desc: "Restore 40% of your max health.",  color: "#4fbf7f", w: 3 },
    { id: "armor",  name: "Plating",       desc: "+30 armor.",                       color: "#4aa8e0", w: 3 },
    { id: "ammo",   name: "Ammo Cache",    desc: "Refill magazine, +24 reserve.",    color: "#f2c94c", w: 3 },
    { id: "charge", name: "Surge Cell",    desc: "Ultimate meter +50.",              color: "#c8a2ff", w: 2 },
    { id: "xp",     name: "Veteran's Tome",desc: "+40 XP banked on this level.",     color: "#8a6be0", w: 2 }
  ]
};
var KEYROOM = { radarRange: 340, revealRange: 96, pickRange: 20 };

// ---------------------------------------------------------------------
// STEP 6: ultimates + signature moves + the new perk
// ---------------------------------------------------------------------
PERKS.push({ id: "ultCharge", name: "Surge", per: "+15% ultimate charge rate" });

var ULT = {
  needed: 100, dmgCharge: 0.28, xpCharge: 0.35, unlockRanks: [2, 4],
  types: {
    freeze:     { name: "Absolute Zero", desc: "Freezes every enemy for 5 s. Frozen foes take +30% damage.",
                  dur: 100, bossFrac: 0.4, brittle: 1.3, color: "#82d2ff" },
    incinerate: { name: "Inferno", desc: "Blasts every enemy and sets them ablaze.",
                  dmg: 34, burnTicks: 60, burnDps: 1.4, bossFrac: 0.6, color: "#ff8a3c" }
  }
};

var SIGS = {
  soldier:  { name: "Rally",        cd: 280, desc: "Heal 20 and surge forward: +speed for 4 s. (Vitality heals more, Fleet Foot lasts longer.)" },
  ranger:   { name: "Volley",       cd: 240, desc: "Fan of 5 bullets. (Hair Trigger adds a bullet every 2 ranks.)" },
  phantom:  { name: "Blink Strike", cd: 220, desc: "Dash through enemies, cutting them. (Quick Hands shortens the cooldown.)" },
  crimson:  { name: "Ground Slam",  cd: 300, desc: "Shockwave that hurls enemies back. (Brute Force makes it hit harder.)" },
  arctic:   { name: "Bulwark",      cd: 320, desc: "+35 armor and a frost nova that slows enemies. (Vitality adds armor.)" },
  engineer: { name: "Supply Drop",  cd: 300, desc: "Drops health + ammo and refills your magazine. (Magnetism drops more.)" }
};

// ---------------------------------------------------------------------
// STEP 10: TROPHIES (stat = counter key in profile.stats, goal = target)
// ---------------------------------------------------------------------
var TROPHIES = [
  { id: "lvl1", name: "Outpost Cleared",   desc: "Clear Level 1: Ruined Outpost." },
  { id: "lvl2", name: "Sewer Survivor",    desc: "Clear Level 2: Toxic Sewers." },
  { id: "lvl3", name: "Ember Walker",      desc: "Clear Level 3: Ember Caverns." },
  { id: "lvl4", name: "Frost Breaker",     desc: "Clear Level 4: Frozen Citadel." },
  { id: "lvl5", name: "Star Defender",     desc: "Clear Level 5: Orbital Station." },
  { id: "boss_rook",   name: "Rook Down",         desc: "Defeat Captain Rook." },
  { id: "boss_warden", name: "Warden Felled",     desc: "Defeat the Warden." },
  { id: "boss_drake",  name: "Drake Slayer",      desc: "Defeat the Ember Drake." },
  { id: "boss_regent", name: "Regent Dethroned",  desc: "Defeat the Frost Regent." },
  { id: "boss_dread",  name: "Dreadnought Down",  desc: "Destroy the Dreadnought." },
  { id: "flawless",    name: "Untouchable",       desc: "Clear a level without taking damage." },
  { id: "speedrun",    name: "Speed Demon",       desc: "Earn a Speed bonus." },
  { id: "altar5",      name: "Altar Devotee",     desc: "Claim 5 altar boons.", stat: "altars", goal: 5 },
  { id: "keys3",       name: "Keymaster",         desc: "Find 3 trap-room keys.", stat: "keys", goal: 3 },
  { id: "ult_freeze",  name: "Cold Snap",         desc: "Unleash Absolute Zero." },
  { id: "ult_burn",    name: "Fire Starter",      desc: "Unleash Inferno." },
  { id: "rank5",       name: "Veteran",           desc: "Reach Rank 5." },
  { id: "rank10",      name: "Commander",         desc: "Reach Rank 10." },
  { id: "maxperk",     name: "Maxed Out",         desc: "Take any perk to rank 5." },
  { id: "survive5",    name: "Holdout",           desc: "Reach Survival wave 5." },
  { id: "survive10",   name: "Unbreakable",       desc: "Reach Survival wave 10." },
  { id: "kills100",    name: "Centurion",         desc: "Defeat 100 enemies.", stat: "kills", goal: 100 },
  { id: "kills1000",   name: "Warlord",           desc: "Defeat 1000 enemies.", stat: "kills", goal: 1000 },
  { id: "campaign",    name: "War Over",          desc: "Complete the campaign." },
  { id: "signature",   name: "Special Delivery",  desc: "Use your signature move 10 times.", stat: "sigUses", goal: 10 },
  { id: "chronicler",  name: "Chronicler",        desc: "Watch 5 story scenes.", stat: "scenes", goal: 5 }
];

// ---------------------------------------------------------------------
// STEP 9: CUTSCENES.  Panels: bg = scenes/scene_<bg>.png; a / b = actors
// {k:"player"|"enemy"|"ship"|"shipEnemy", id, dir (0..7)}; who = speaker.
// ---------------------------------------------------------------------
var CUTSCENES = {
  origin_soldier: { title: "Origin: Soldier", panels: [
    { bg: "city", a: { k: "player", id: "soldier", dir: 0 }, who: "Soldier",
      text: "The Ashen Crown took the capital in a single night. I was a rifleman on the wall. By dawn there was no wall." },
    { bg: "city", a: { k: "player", id: "soldier", dir: 1 }, who: "Soldier",
      text: "Orders stopped coming. So I made my own: reach the War Room at the Crown's border outpost and end this from the inside." },
    { bg: "dark", a: { k: "player", id: "soldier", dir: 2 }, who: "Soldier",
      text: "Standard issue. Dependable. Let's move." } ] },
  origin_ranger: { title: "Origin: Ranger", panels: [
    { bg: "waste", a: { k: "player", id: "ranger", dir: 0 }, who: "Ranger",
      text: "I scouted the wastes for the free villages. The Crown burned them one by one. I counted the smoke." },
    { bg: "waste", a: { k: "player", id: "ranger", dir: 4 }, who: "Ranger",
      text: "Seventeen columns of smoke, all pointing back to one outpost. Everyone else saw ruins. I saw an address." },
    { bg: "dark", a: { k: "player", id: "ranger", dir: 2 }, who: "Ranger",
      text: "Light on my feet, quick on the trigger. Try to keep up." } ] },
  origin_phantom: { title: "Origin: Phantom", panels: [
    { bg: "dark", a: { k: "player", id: "phantom", dir: 2 }, who: "Phantom",
      text: "They trained me to be a rumor: a blade nobody saw. The Crown hired me for one job, then tried to erase the witness." },
    { bg: "dark", a: { k: "player", id: "phantom", dir: 0 }, who: "Phantom",
      text: "I let them think it worked. Dead men get to walk through any door they like." },
    { bg: "throne", a: { k: "player", id: "phantom", dir: 2 }, who: "Phantom",
      text: "Every door in their fortress. One by one." } ] },
  origin_crimson: { title: "Origin: Crimson", panels: [
    { bg: "city", a: { k: "player", id: "crimson", dir: 4 }, who: "Crimson",
      text: "I was a shock trooper for the Crown. Hold the line, they said. I held it. Then they bombed the line." },
    { bg: "city", a: { k: "player", id: "crimson", dir: 0 }, who: "Crimson",
      text: "My horns are scars from their bridge collapsing on me. I wear them on purpose." },
    { bg: "dark", a: { k: "player", id: "crimson", dir: 2 }, who: "Crimson",
      text: "I hit hard because I have a lot to return." } ] },
  origin_arctic: { title: "Origin: Arctic", panels: [
    { bg: "waste", a: { k: "player", id: "arctic", dir: 0 }, who: "Arctic",
      text: "My unit guarded the northern pass for nine winters. The Crown never got through. Then it simply went around." },
    { bg: "dark", a: { k: "player", id: "arctic", dir: 2 }, who: "Arctic",
      text: "I came south in my cold-weather armor to find whoever gave that order. It is slow going. I do not mind." },
    { bg: "dark", a: { k: "player", id: "arctic", dir: 1 }, who: "Arctic",
      text: "Patience is a weapon too." } ] },
  origin_engineer: { title: "Origin: Engineer", panels: [
    { bg: "lab", a: { k: "player", id: "engineer", dir: 0 }, who: "Engineer",
      text: "I built the Crown's power grid before I knew what it would run. Turns out: the Dreadnought." },
    { bg: "lab", a: { k: "player", id: "engineer", dir: 4 }, who: "Engineer",
      text: "I know where every bolt is. I also know how many magazines a rivet gun can hold if you rebuild the feed." },
    { bg: "dark", a: { k: "player", id: "engineer", dir: 2 }, who: "Engineer",
      text: "I fix what I break. Starting with them." } ] },

  boss_rook: { title: "Captain Rook", panels: [
    { bg: "outpost", b: { k: "enemy", id: "rook", dir: 4 }, who: "Captain Rook",
      text: "Another one through the gate. They keep sending you in ones and twos." },
    { bg: "outpost", a: { k: "player", dir: 0 }, b: { k: "enemy", id: "rook", dir: 4 }, who: "Captain Rook",
      text: "This outpost is the Crown's fist. Come and find out how it closes." } ] },
  boss_warden: { title: "The Warden", panels: [
    { bg: "sewer", b: { k: "enemy", id: "warden", dir: 4 }, who: "The Warden",
      text: "Nothing leaves the Underworks. Not water, not rats, not people." },
    { bg: "sewer", a: { k: "player", dir: 0 }, b: { k: "enemy", id: "warden", dir: 4 }, who: "The Warden",
      text: "I mend faster than you can cut. Bring a bigger blade." } ] },
  boss_drake: { title: "The Ember Drake", panels: [
    { bg: "ember", b: { k: "enemy", id: "drake", dir: 4 }, who: "The Ember Drake",
      text: "The caverns feed the Crown's forges. I feed on the caverns." },
    { bg: "ember", a: { k: "player", dir: 0 }, b: { k: "enemy", id: "drake", dir: 4 }, who: "The Ember Drake",
      text: "Fire and stone, together. Let us see how long you can dodge both." } ] },
  boss_regent: { title: "The Frost Regent", panels: [
    { bg: "citadel", b: { k: "enemy", id: "regent", dir: 4 }, who: "The Frost Regent",
      text: "The Citadel has stood for four hundred winters. It will not fall to a trespasser." },
    { bg: "citadel", a: { k: "player", dir: 0 }, b: { k: "enemy", id: "regent", dir: 4 }, who: "The Frost Regent",
      text: "Kneel, and I will let you freeze quickly." } ] },
  boss_dread: { title: "The Dreadnought", panels: [
    { bg: "space", a: { k: "ship", dir: 0 }, who: "Command",
      text: "Dreadnought on the scope. The Crown's flagship is the last thing between us and the network." },
    { bg: "space", a: { k: "ship", dir: 0 }, who: "Command",
      text: "Guns, lasers, hangar full of drones. Keep the satellite alive and take it down." } ] },

  ending: { title: "War Over", panels: [
    { bg: "space", a: { k: "ship", dir: 0 }, who: "Command",
      text: "The Dreadnought is gone. The Crown's network is dark. Do you hear that? Nothing. Not one order." },
    { bg: "waste", a: { k: "player", dir: 0 }, who: "",
      text: "The border is quiet. The smoke has stopped rising." },
    { bg: "dark", a: { k: "player", dir: 2 }, who: "",
      text: "But the Crown's remnants are still out there. From here it is survival, until the last of them falls." } ] }
};

// every cutscene id that unlocks the Story tab of the Book
var STORY_ORDER = ["origin_soldier", "origin_ranger", "origin_phantom", "origin_crimson", "origin_arctic", "origin_engineer",
                   "boss_rook", "boss_warden", "boss_drake", "boss_regent", "boss_dread", "ending"];
