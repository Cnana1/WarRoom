// =====================================================================
// WAR ROOM - STEP 56: KEY AFTER ALL WAVES, 10-SECOND HUNT, HUNTERS GIVE NOTHING
//   (changes step 50)
//   * the trap key stays hidden and can't be picked up until ALL waves are
//     cleared; then it appears and a 10-second timer starts
//   * miss it and Hunters arrive every 10 s until you find it.  Hunters
//     give nothing: no XP, no drops, no ultimate charge, no kill rewards,
//     no healing from damage dealt, no Cinders/Carnage refunds
// =====================================================================

KEYHUNT2.base = 600; KEYHUNT2.perLevel = 0; KEYHUNT2.min = 600;      // 10 s
KEYHUNT.again = 600;
trapWaveTotal = function () { return 1e9; };                          // step 50's "final wave" reveal never fires
revealKey = (function (old) {
  return function () {
    if (!keyStash) return;
    var k = keyStash;
    if (roomKey === null) roomKey = k;          // waves end inside the "no key" update: put it back before revealing
    old.apply(this, arguments);
    if (roomKey === k && !k.found && typeof showTitleCard === "function") showTitleCard("ALL WAVES CLEARED", "FIND THE KEY  -  0:10", themeId());
  };
})(revealKey);
var _s56_objectiveText = objectiveText;
objectiveText = function () {
  var t = _s56_objectiveText.apply(this, arguments);
  if (gameState === "encounter" && encounterType === "trap" && typeof t === "string") t = t.replace("KEY ON THE FINAL WAVE", "KEY APPEARS WHEN THE WAVES ARE CLEARED");
  return t;
};
// hunters: nothing helpful at all
var _s56_killEnemy = killEnemy;
killEnemy = function (e, noDrop) {
  if (!e || !e.noXp) return _s56_killEnemy.apply(this, arguments);
  var w = typeof ultWin !== "undefined" ? ultWin : 0;
  if (typeof ultWin !== "undefined") ultWin = 0;
  try { return _s56_killEnemy.call(this, e, true); } finally { if (typeof ultWin !== "undefined") ultWin = w; }
};
var _s56_damageEnemy = damageEnemy;
damageEnemy = function (e) {
  if (!e || !e.noXp || ultBusy) return _s56_damageEnemy.apply(this, arguments);
  ultBusy = true;                                                     // no ultimate charge / lifesteal from hunters
  try { return _s56_damageEnemy.apply(this, arguments); } finally { ultBusy = false; }
};
