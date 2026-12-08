// =====================================================================
// WAR ROOM - STEP 64: FIXES + DIFFICULTY PASS
//   * minigame pieces (the challenge pedestal and each game's pieces on
//     the floor) are drawn UNDER you, and once the pedestal is gone you can
//     walk through the spot where it stood
//   * no emotes on the door screen
//   * pets: when a room is won (exit open, key hunt over), in power-up and
//     treasure rooms, a pet does nothing but follow you - no healing, no
//     attacks, no fetching, no shot blocking
//   * a perk at its maximum is never offered again (rank-ups, Survival,
//     altars, multi-picks) and can't go over its maximum
//   * a room ending while you shoot no longer freezes your fighter in the
//     firing pose with a muzzle flash; the attack you were holding is let go
//   * DIFFICULTY: Levels 1-5 now climb steadily toward Level 8's
//     difficulty (enemy health about x1.18 and damage about x1.09 per
//     level); Level 3 was the weak spot and gets the biggest raise.  On top,
//     enemies get tougher when you are ahead of the usual rank for the
//     level (up to +30% health, +15% damage; bosses a little more)
//   * Level 3's Ember Drake: +25% health and it attacks faster
//   * enemies sometimes burst forward at high speed with no warning - rare
//     on Level 1, common by Level 8 (and Survival's later waves)
//   * Level 7's Leviathan: faster attack rhythm, calls 3 sailors every
//     second surfacing (plus a Harpooner below half health), its fleet
//     bursts more often and faster
// =====================================================================

// ---------------------------------------------------------------------
// minigame pieces under the player
// ---------------------------------------------------------------------
var _s64_under = false;
var _s64_drawPedestal = drawPedestal;
drawPedestal = function () {
  if (_s64_under) {                                       // the body, under the actors
    var dwp = drawWorldPrompt; drawWorldPrompt = function () {};
    try { return _s64_drawPedestal.apply(this, arguments); } finally { drawWorldPrompt = dwp; }
  }
  if (pedestalNear()) drawWorldPrompt(challenge.x, challenge.y - 76, "[" + interactKeyLabel() + "]  Play " + MINIGAMES[challenge.game].name, "#ffd35a");
};
for (var _g64 in MG_GAMES) (function (G) {
  if (!G.drawWorld) return;
  var dw = G.drawWorld;
  G.drawWorld = function () { if (_s64_under) return dw.apply(this, arguments); };
})(MG_GAMES[_g64]);
var _s64_drawActors = drawActors;
drawActors = function () {
  if ((gameState === "encounter" || gameState === "exitReady") && typeof challenge !== "undefined") {
    _s64_under = true;
    try {
      if (challenge && challenge.state !== "done") drawPedestal();
      if (mg && MG_GAMES[mg.game].drawWorld) MG_GAMES[mg.game].drawWorld(mg);
    } finally { _s64_under = false; }
  }
  return _s64_drawActors.apply(this, arguments);
};
// the pedestal is only solid while it is there
powerupSolids = function () {
  var out = [];
  if (!(gameState === "encounter" || gameState === "exitReady") || encounterType !== "powerup") return out;
  if (typeof altars !== "undefined") for (var i = 0; i < altars.length; i++) { var a = altars[i]; out.push([a.x + ALTAR_BOX.ox, a.y + ALTAR_BOX.oy, ALTAR_BOX.w, ALTAR_BOX.h]); }
  if (typeof challenge !== "undefined" && challenge && challenge.state !== "done") out.push([challenge.x + PEDESTAL_BOX.ox, challenge.y + PEDESTAL_BOX.oy, PEDESTAL_BOX.w, PEDESTAL_BOX.h]);
  return out;
};

// ---------------------------------------------------------------------
// no emotes on the door screen
// ---------------------------------------------------------------------
var _s64_emoteAllowed = emoteAllowed;
emoteAllowed = function () { if (gameState === "doors" || gameState === "revealing" || gameState === "hall") return false; return _s64_emoteAllowed.apply(this, arguments); };
PRE_FRAME.push(function () {
  if (gameState === "doors" || gameState === "revealing") {
    if (typeof wheel !== "undefined" && wheel.open) wheel.open = false;
    if (typeof dance !== "undefined" && dance) dance = null;
    if (typeof emoteFx !== "undefined" && emoteFx) emoteFx = null;
  }
});

// ---------------------------------------------------------------------
// pets rest when there's nothing to fight
// ---------------------------------------------------------------------
function petResting() {
  if (gameState !== "encounter") return true;
  var alive = enemies.some(function (e) { return !e.dead; });
  if (encounterType === "powerup" && !alive) return true;                  // power-up + treasure rooms
  if (encounterType === "trap" && trapCleared && !alive) return true;      // waves over (key hunt)
  return false;
}
var _s64_updatePet = updatePet;
updatePet = function () {
  if (!pet || !petResting()) return _s64_updatePet.apply(this, arguments);
  var o = orbs, pu = pickups, rt = pet.regenT, es = enemyShots;
  orbs = []; pickups = []; enemyShots = []; pet.fetch = null; pet.regenT = -1e9;
  try { return _s64_updatePet.apply(this, arguments); }
  finally { orbs = o; pickups = pu; enemyShots = es; if (pet) pet.regenT = rt; }
};

// ---------------------------------------------------------------------
// maxed perks are never offered
// ---------------------------------------------------------------------
function clampPerks() { for (var i = 0; i < PERKS.length; i++) { var p = PERKS[i], mx = perkMax(p); if (perkRanks[p.id] > mx) perkRanks[p.id] = mx; } }
var _s64_rollAltarChoices = rollAltarChoices;
rollAltarChoices = function () {
  var out = _s64_rollAltarChoices.apply(this, arguments);
  return out.filter(function (c) { return c.kind !== "perk" || perkAvailable(perkDef(c.id) || { id: c.id }); });
};
var _s64_choosePerk = choosePerk;
choosePerk = function (i) {
  if (upgrade && upgrade.choices && upgrade.choices[i] && !perkAvailable(upgrade.choices[i])) { upgrade.choices = rollPerkChoices(); upgrade.lock = 4; return; }
  var r = _s64_choosePerk.apply(this, arguments); clampPerks(); return r;
};
var _s64_survPickChoose = survPickChoose;
survPickChoose = function (i) {
  if (survPick && survPick.choices[i] && !perkAvailable(survPick.choices[i])) { survPick.choices = rollPerkChoices(); return; }
  var r = _s64_survPickChoose.apply(this, arguments); clampPerks(); return r;
};
PRE_FRAME.push(function () {
  if (gameState === "upgrade" && upgrade && upgrade.choices && upgrade.choices.some(function (p) { return !perkAvailable(p); })) {
    var c = rollPerkChoices(); if (c.length) upgrade.choices = c; else { var d = upgrade.onDone; upgrade = null; d(); }
  }
  if (typeof survPick !== "undefined" && survPick && survPick.choices.some(function (p) { return !perkAvailable(p); })) {
    var s = rollPerkChoices(); if (s.length) survPick.choices = s; else { survPick = null; survPicksQueued = 0; }
  }
  if (typeof altars !== "undefined" && gameState === "encounter") for (var k = 0; k < altars.length; k++) { var a = altars[k]; if (!a.taken && a.c.kind === "perk" && !perkAvailable(perkDef(a.c.id) || { id: a.c.id })) { var b = ALTAR.boons[0]; a.c = { kind: "boon", id: b.id, name: b.name, desc: b.desc, color: b.color }; } }
});
var _s64_claimAltar = claimAltar;
claimAltar = function () { var r = _s64_claimAltar.apply(this, arguments); clampPerks(); recomputeStats(); return r; };

// ---------------------------------------------------------------------
// a room ending mid-shot
// ---------------------------------------------------------------------
var _s64_prevGs = null;
PRE_FRAME.push(function () {
  var inFight = gameState === "encounter";
  if (_s64_prevGs === "encounter" && !inFight) { mouseAttackHeld = false; if (typeof playerKeys !== "undefined" && playerKeys) playerKeys.attack = false; }
  if (!inFight && !paused && gameState !== "cutscene") {
    if (shootAnimTimer > 0) shootAnimTimer--;
    if (attackAnimTimer > 0) attackAnimTimer--;
    if (fireCooldown > 0) fireCooldown--;
    if (gameState !== "exitReady") bullets.length = 0;
  }
  _s64_prevGs = gameState;
});

// ---------------------------------------------------------------------
// difficulty: a steady climb toward Level 8, plus "you're ahead" scaling
// ---------------------------------------------------------------------
var CLIMB = { hp: { 1: 1.20, 2: 1.20, 3: 1.38, 4: 1.20, 5: 1.15, 6: 1.0, 7: 1.0, 8: 1.0 },
              dmg: { 1: 1.05, 2: 1.10, 3: 1.30, 4: 1.12, 5: 1.12, 6: 1.03, 7: 1.05, 8: 1.0 },
              rankPerLevel: 2, perRank: 0.04, cap: 0.30 };
function climbOn() { return (gameMode === "campaign" || gameMode === "daily") && !(typeof customPlay !== "undefined" && customPlay); }
function expectedRank() { return 1 + CLIMB.rankPerLevel * (clampLevel() - 1); }
function aheadBonus() {
  if (!climbOn()) return 0;
  var r = rankInfo(xp + levelXp).rank;
  return Math.max(0, Math.min(CLIMB.cap, (r - expectedRank()) * CLIMB.perRank));
}
var _s64_levelHpMult = levelHpMult;
levelHpMult = function () { var m = _s64_levelHpMult.apply(this, arguments); if (climbOn()) m *= (CLIMB.hp[clampLevel()] || 1) * (1 + aheadBonus()); return m; };
var _s64_levelDmgMult = levelDmgMult;
levelDmgMult = function () { var m = _s64_levelDmgMult.apply(this, arguments); if (climbOn()) m *= (CLIMB.dmg[clampLevel()] || 1) * (1 + aheadBonus() * 0.5); return m; };
var BOSS_TUNE = { drake: { hp: 1.25, haste: 0.3 }, leviathan: { hp: 1.0, haste: 0.25 } };
var _s64_makeEnemy = makeEnemy;
makeEnemy = function (typeId, x, y) {
  var e = _s64_makeEnemy.apply(this, arguments);
  if (e && e.boss && climbOn()) {
    var t = BOSS_TUNE[typeId] || {}, k = (t.hp || 1) * (1 + aheadBonus() * 0.5);
    e.hp = Math.round(e.hp * k); e.maxHp = Math.round(e.maxHp * k);
    e.haste = (t.haste || 0) + aheadBonus() * 0.5;
  }
  return e;
};
// boss haste: an extra AI step every so often (attacks come sooner)
var _s64_updateEnemies = updateEnemies;
updateEnemies = function () {
  var r = _s64_updateEnemies.apply(this, arguments);
  if (gameState !== "encounter" || paused) return r;
  var pcx = playerCenterX(), pcy = playerCenterY();
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (!e.haste || e.dead || e.state === "spawn" || e.state === "intro" || e.stunT > 0 || e.frozen > 0) continue;
    e._hz = (e._hz || 0) + e.haste;
    if (e._hz < 1) continue;
    e._hz -= 1;
    var dx = pcx - e.x, dy = pcy - e.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
    if (typeof extraEnemyAI === "function") extraEnemyAI(e, dx, dy, dist);
  }
  return r;
};

// ---------------------------------------------------------------------
// bursts of speed, no warning
// ---------------------------------------------------------------------
var BURST = { perSecPerLevel: 0.015, minT: 24, maxT: 48, base: 1.6, perLevel: 0.06 };
function burstLevel() {
  if (gameMode === "survival") return Math.min(8, 1 + Math.floor(((typeof survival !== "undefined" && survival.wave) || 1) / 3));
  return climbOn() ? clampLevel() : 0;
}
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused) return;
  var L = burstLevel(); if (!L) return;
  var p = BURST.perSecPerLevel * L / 60 * (L === 7 ? 1.5 : 1);
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead || e.boss || e.def.speed === 0 || e.state === "spawn") continue;
    if (e.burstT > 0) { e.burstT--; continue; }
    if (Math.random() < p) { e.burstT = BURST.minT + Math.floor(Math.random() * (BURST.maxT - BURST.minT)); e.burstK = BURST.base + BURST.perLevel * L + (L === 7 ? 0.2 : 0); }
  }
});
var _s64_moveEnemy = moveEnemy;
moveEnemy = function (e, dx, dy) {
  if (e && e.burstT > 0 && !e.boss && !(dx === e.kbx && dy === e.kby)) { dx *= e.burstK; dy *= e.burstK; }
  return _s64_moveEnemy.call(this, e, dx, dy);
};

// ---------------------------------------------------------------------
// the Leviathan's fleet
// ---------------------------------------------------------------------
var _s64_levAI = AIS.leviathan;
AIS.leviathan = function (e) {
  var before = e.state, s0 = e.surfaces || 0;
  var r = _s64_levAI.apply(this, arguments);
  if (climbOn() && before === "rise" && e.state === "up" && (e.surfaces || 0) > s0 && e.surfaces % 2 === 0) {
    for (var k = 0; k < 3; k++) { var sp = leviathanSpot({}), en = makeEnemy("sailor", sp[0] < 320 ? 90 : 550, sp[1]); if (en) en.submergedT = 30; }
    if (e.hp < e.maxHp * 0.5) { var hp = leviathanSpot({}), h = makeEnemy("harpooner", hp[0] < 320 ? 110 : 530, hp[1]); if (h) h.submergedT = 30; }
    floatText(e.x, e.y - 50, "THE FLEET RISES", "#9fe0ff", 11);
  }
  return r;
};
