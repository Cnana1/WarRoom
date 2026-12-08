// =====================================================================
// WAR ROOM - STEP 51: LATE-GAME DIFFICULTY
//   By Level 5 a run has many perk ranks, altar boons, arsenal upgrades, a
//   built-up ultimate and a pet, but enemy health only grew +0.2x a level
//   after Level 5 and wave sizes stayed the same, so the back half got
//   easier.  Campaign + Daily now ramp up from Level 5:
//              enemy HP   enemy damage   extra enemies   elite chance
//     Level 5   x1.10       x1.05          +1 a wave        +5%
//     Level 6   x1.25       x1.12          +1 a wave        +10%
//     Level 7   x1.40       x1.20          +2 a wave        +15%
//     Level 8   x1.55       x1.28          +2 a wave        +20%
//   * on top (Levels 5-8), enemies get +2% HP for every perk rank you are ahead of the
//     usual pace (1.25 ranks per level), up to +25%, so strong runs still
//     get a fight and weaker runs are not punished
//   * bosses get half of the HP increase (their fights are long already)
//   * Levels 1-4, Survival, Practice and Creator maps are unchanged
// =====================================================================

var LATE_TUNE = { 5: { hp: 1.10, dmg: 1.05, extra: 1, elite: 0.05 }, 6: { hp: 1.25, dmg: 1.12, extra: 1, elite: 0.10 },
                  7: { hp: 1.40, dmg: 1.20, extra: 2, elite: 0.15 }, 8: { hp: 1.55, dmg: 1.28, extra: 2, elite: 0.20 } };
var POWER_TUNE = { perRank: 0.02, pace: 1.25, cap: 0.25 };
function lateOn() { return (gameMode === "campaign" || gameMode === "daily") && !(typeof customPlay !== "undefined" && customPlay); }
function lateTune() { return lateOn() ? LATE_TUNE[clampLevel()] || null : null; }
function perkRankTotal() { var n = 0; for (var k in perkRanks) n += perkRanks[k] || 0; return n; }
function powerBonus() {
  if (!lateOn() || clampLevel() < 5) return 0;
  var ahead = perkRankTotal() - POWER_TUNE.pace * clampLevel();
  return Math.max(0, Math.min(POWER_TUNE.cap, ahead * POWER_TUNE.perRank));
}
var _s51_levelHpMult = levelHpMult;
levelHpMult = function () { var m = _s51_levelHpMult.apply(this, arguments), t = lateTune(); if (t) m *= t.hp; return m * (1 + powerBonus()); };
var _s51_levelDmgMult = levelDmgMult;
levelDmgMult = function () { var m = _s51_levelDmgMult.apply(this, arguments), t = lateTune(); if (t) m *= t.dmg; return m; };
var _s51_eliteChance = eliteChance;
eliteChance = function () { var c = _s51_eliteChance.apply(this, arguments), t = lateTune(); return t && c > 0 ? Math.min(0.6, c + t.elite) : c; };
// bosses: half of the extra HP
var _s51_makeEnemy = makeEnemy;
makeEnemy = function (typeId, x, y) {
  var e = _s51_makeEnemy.apply(this, arguments);
  var d = ENEMY_TYPES[typeId];
  if (e && d && d.boss) {
    var t = lateTune(), full = (t ? t.hp : 1) * (1 + powerBonus());
    if (full > 1) { var k = (1 + (full - 1) * 0.5) / full; e.hp = Math.round(e.hp * k); e.maxHp = Math.round(e.maxHp * k); }
  }
  return e;
};
// bigger waves
var _s51_buildWaveQueue = buildWaveQueue;
buildWaveQueue = function (i) {
  var q = _s51_buildWaveQueue.apply(this, arguments), t = lateTune();
  if (!t || !t.extra || !q || !q.length || encounterType !== "trap") return q;
  var pool = q.filter(function (id) { var d = ENEMY_TYPES[id]; return d && !d.boss && !d.miniBoss; });
  if (!pool.length) return q;
  for (var n = 0; n < t.extra; n++) q.push(pool[Math.floor(Math.random() * pool.length)]);
  return q;
};
