// =====================================================================
// WAR ROOM - STEP 60: BALANCE - LEVEL 6, THE LEVIATHAN, SURVIVAL
//   Level 6 (Verdant Ruins) was too easy (Levels 7 and 8 are raised to
//   stay above it: HP x1.58 and x1.72)
//     * enemy HP x1.45 (was x1.25), damage x1.22, +2 enemies a wave, more
//       elites; Moss Golems and Dart Hunters join the earlier waves
//     * the Ruin Golem has 30% more health and calls Jungle Stalkers
//   Level 7 war room: the Leviathan was too easy
//     * 30% more health
//     * new attacks: TENTACLE SLAM (circles erupt around you and knock you
//       back), WHIRLPOOL (a spinning pool that drags and slows you),
//       and below half health it can chain a second attack straight away
//     * it calls the drowned fleet: sailors plus Harpooners every time it
//       summons, and a Deep Diver at 60% and 30% health
//   Survival scales to YOU: enemy health and damage grow with your rank
//   and perk ranks as well as the wave, and waves get extra enemies as you
//   rank up - a strong build now meets a real fight
// =====================================================================

// ---------------------------------------------------------------------
// Level 6
// ---------------------------------------------------------------------
LATE_TUNE[6] = { hp: 1.45, dmg: 1.22, extra: 2, elite: 0.14 };
LATE_TUNE[7].hp = 1.58; LATE_TUNE[8].hp = 1.72;          // keep the climb steady after Level 6
(function () {
  var L = LEVELS[5]; if (!L || !L.waves) return;
  L.waves[0].push("hunter");
  L.waves[1].push("mossgolem", "hunter");
  L.waves[2].push("mossgolem", "stalker");
})();
var _s60_makeEnemyL6 = makeEnemy;
makeEnemy = function (typeId, x, y) {
  var e = _s60_makeEnemyL6.apply(this, arguments);
  if (e && (typeId === "golem" || typeId === "leviathan") && (gameMode === "campaign" || gameMode === "daily")) { e.hp = Math.round(e.hp * 1.3); e.maxHp = Math.round(e.maxHp * 1.3); }
  return e;
};
var GOLEM_CALL = { every: 540, type: "stalker", n: 2 };
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused || encounterType !== "warroom") return;
  for (var i = 0; i < enemies.length; i++) {
    var g = enemies[i];
    if (g.type !== "golem" || g.dead || g.state === "spawn" || g.state === "intro") continue;
    if (g.callT === undefined) g.callT = GOLEM_CALL.every;
    if (--g.callT <= 0) {
      g.callT = GOLEM_CALL.every;
      for (var k = 0; k < GOLEM_CALL.n; k++) { var p = spawnPointFor(GOLEM_CALL.type); makeEnemy(GOLEM_CALL.type, p[0], p[1]); }
      floatText(g.x, g.y - 50, "THE RUINS ANSWER", "#9be564", 11);
    }
  }
});

// ---------------------------------------------------------------------
// the Leviathan
// ---------------------------------------------------------------------
var LEV = { slamWind: 34, slamDmg: 14, slamR: 34, whirlWind: 26, whirlT: 240, whirlR: 92, whirlPull: 1.4, chain: 0.4, diverAt: [0.6, 0.3] };
var whirlpools = [];
var _s60_levAI = AIS.leviathan;
AIS.leviathan = function (e, dx, dy, dist) {
  var d = e.def, p2 = e.hp < e.maxHp * 0.5;
  // divers at 60% / 30%
  if (!e.diversDone) e.diversDone = 0;
  if (e.diversDone < LEV.diverAt.length && e.hp < e.maxHp * LEV.diverAt[e.diversDone] && e.state !== "spawn") {
    e.diversDone++;
    var sp = leviathanSpot({}), dv = makeEnemy("diver", sp[0] < 320 ? 110 : 530, sp[1]);
    if (dv) dv.submergedT = 30;
    floatText(e.x, e.y - 50, "FROM THE DEEP!", "#9fe0ff", 12);
  }
  if (e.state === "slam") {
    e.phaseT--; e.headOpen = 0.7;
    if (e.phaseT === LEV.slamWind - 1) {
      var px = playerCenterX(), py = playerCenterY(), n = p2 ? 5 : 4;
      addStrike(px, py, LEV.slamR, LEV.slamWind, LEV.slamDmg * e.dmgMult / Math.max(0.01, levelDmgMult()), "tentacle", { knock: true });
      for (var i = 0; i < n - 1; i++) { var a = Math.random() * TWO_PI, r = 60 + Math.random() * 70; addStrike(Math.max(40, Math.min(600, px + Math.cos(a) * r)), Math.max(150, Math.min(450, py + Math.sin(a) * r)), LEV.slamR, LEV.slamWind + 6 * (i + 1), LEV.slamDmg * e.dmgMult / Math.max(0.01, levelDmgMult()), "tentacle", { knock: true }); }
      playSfx("roar_leviathan", { vol: 0.6 });
    }
    if (e.phaseT <= 0) { e.state = "sink"; e.phaseT = 30; }
    return;
  }
  if (e.state === "whirl") {
    e.phaseT--; e.headOpen = 0.5;
    if (e.phaseT === LEV.whirlWind - 1) { whirlpools.push({ x: playerCenterX(), y: playerCenterY() + 6, r: LEV.whirlR, t: 0, max: LEV.whirlT, warn: 40 }); playSfx("splash", { x: e.x }); }
    if (e.phaseT <= 0) { e.state = "sink"; e.phaseT = 30; }
    return;
  }
  // a new choice of attack
  if (e.state === "up" && e.phaseT <= 1 && !e._pick60) {
    e._pick60 = true;
    var roll = Math.random();
    if (roll < 0.22) { e.state = "slam"; e.phaseT = LEV.slamWind; return; }
    if (roll < 0.38 && !whirlpools.length) { e.state = "whirl"; e.phaseT = LEV.whirlWind; return; }
  }
  if (e.state !== "up") e._pick60 = false;
  var before = e.state;
  var r2 = _s60_levAI.apply(this, arguments);
  // below half health: sometimes chain straight into another attack
  if (p2 && e.state === "sink" && (before === "bite" || before === "spout" || before === "wave") && !e._chained && Math.random() < LEV.chain) { e._chained = true; e.state = "up"; e.phaseT = 6; e._pick60 = false; }
  else if (e.state === "under") e._chained = false;
  // summons: harpooners join the sailors
  if (before === "rise" && e.state === "up" && e.surfaces % d.summonEvery === 0) { var hp = leviathanSpot({}), h = makeEnemy("harpooner", hp[0] < 320 ? 90 : 550, hp[1]); if (h) h.submergedT = 30; }
  return r2;
};
var _s60_damageEnemy = damageEnemy;
damageEnemy = function (e) {
  if (e && e.type === "leviathan" && (e.state === "slam" || e.state === "whirl")) { var s = e.state; e.state = "up"; try { return _s60_damageEnemy.apply(this, arguments); } finally { if (e.state === "up") e.state = s; } }
  return _s60_damageEnemy.apply(this, arguments);
};
// whirlpools: drag + slow the player
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused) { if (gameState !== "encounter" && !paused) whirlpools = []; return; }
  var pcx = playerCenterX(), pcy = playerCenterY();
  for (var i = whirlpools.length - 1; i >= 0; i--) {
    var w = whirlpools[i]; w.t++;
    if (w.t > w.max) { whirlpools.splice(i, 1); continue; }
    if (w.t < w.warn || playerDead) continue;
    var dx = w.x - pcx, dy = w.y - pcy, d = Math.hypot(dx, dy);
    if (d < w.r) {
      var k = LEV.whirlPull * (1 - d / w.r * 0.5);
      playerPull = { vx: dx / Math.max(1, d) * k - dy / Math.max(1, d) * k * 0.6, vy: dy / Math.max(1, d) * k + dx / Math.max(1, d) * k * 0.6, t: 2 };
      slowTimer = Math.max(slowTimer, 2);
      if (d < 18 && w.t % 30 === 0) damagePlayer(5 * levelDmgMult());
    }
  }
});
var _s60_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  _s60_drawEncounterScene.apply(this, arguments);
  if (!whirlpools.length || !(gameState === "encounter" || gameState === "dying")) return;
  for (var i = 0; i < whirlpools.length; i++) {
    var w = whirlpools[i], warn = w.t < w.warn, fade = Math.min(1, (w.max - w.t) / 30);
    ctx.save(); ctx.translate(w.x, w.y);
    ctx.globalAlpha = (warn ? 0.25 + 0.25 * Math.sin(w.t * 0.5) : 0.5) * fade;
    ctx.fillStyle = "rgba(20,90,130,0.55)"; ctx.beginPath(); ctx.ellipse(0, 0, w.r, w.r * 0.6, 0, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = "#bfefff"; ctx.lineWidth = 2;
    for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(0, 0, w.r * (0.35 + k * 0.25), w.r * 0.6 * (0.35 + k * 0.25), w.t * 0.08 * (k % 2 ? -1 : 1), 0.3, 4.2); ctx.stroke(); }
    ctx.restore();
  }
};
var _s60_resetWorldFx = resetWorldFx;
resetWorldFx = function () { whirlpools = []; return _s60_resetWorldFx.apply(this, arguments); };

// ---------------------------------------------------------------------
// Survival scales with you
// ---------------------------------------------------------------------
var SURV_SCALE = { hpPerRank: 0.08, hpPerPerk: 0.02, dmgPerRank: 0.035, extraPerRanks: 3 };
function survRank() { return Math.max(1, rankInfo(xp).rank); }
function survPerks() { var n = 0; for (var k in perkRanks) n += perkRanks[k] || 0; return n; }
var _s60_levelHpMult = levelHpMult;
levelHpMult = function () { var m = _s60_levelHpMult.apply(this, arguments); if (gameMode === "survival") m *= 1 + SURV_SCALE.hpPerRank * (survRank() - 1) + SURV_SCALE.hpPerPerk * survPerks(); return m; };
var _s60_levelDmgMult = levelDmgMult;
levelDmgMult = function () { var m = _s60_levelDmgMult.apply(this, arguments); if (gameMode === "survival") m *= 1 + SURV_SCALE.dmgPerRank * (survRank() - 1); return m; };
var _s60_buildSurvivalQueue = buildSurvivalQueue;
buildSurvivalQueue = function (n) {
  var q = _s60_buildSurvivalQueue.apply(this, arguments);
  if (gameMode !== "survival" || !q || !q.length) return q;
  var extra = Math.floor((survRank() - 1) / SURV_SCALE.extraPerRanks), pool = q.filter(function (t) { var d = ENEMY_TYPES[t]; return d && !d.boss; });
  for (var i = 0; i < extra && pool.length; i++) q.push(pool[Math.floor(Math.random() * pool.length)]);
  return q;
};
