// =====================================================================
// WAR ROOM - STEP 62: POLISH FROM TESTING
//   * a minigame's clock stays at 0:00 until you press Start (step 54
//     paused the game itself; now its timer is frozen too)
//   * TEST OVER no longer shows an old editor message (e.g. "30 enemies is
//     the limit.") left over from before the play test
//   * Wren's medicine meter moves down when the key radar or a boss bar is
//     on screen, so the two meters never overlap
//   * the Creator loads every enemy picture when it opens, so the Enemy
//     types picker never shows empty cards
// =====================================================================

for (var _g62 in MG_GAMES) (function (G) {
  var up = G.update;
  G.update = function (m) { if (m && m.waiting) m.t = 0; return up.apply(this, arguments); };
})(MG_GAMES[_g62]);

var _s62_startGhostSequence = startGhostSequence;
startGhostSequence = function () {
  if (typeof ed !== "undefined" && ed) ed.msgT = 0;
  return _s62_startGhostSequence.apply(this, arguments);
};

var _s62_openEditor = openEditor;
openEditor = function () {
  var r = _s62_openEditor.apply(this, arguments);
  if (typeof CR_ENEMIES !== "undefined" && typeof enemyIdleImg === "function") for (var i = 0; i < CR_ENEMIES.length; i++) enemyIdleImg(CR_ENEMIES[i]);
  return r;
};

// medicine meter below the key radar / boss bar
medMeterY = function () {
  if (encounterType === "warroom") return 86;
  var keyOut = typeof roomKey !== "undefined" && roomKey && !roomKey.found && !(typeof keyStash !== "undefined" && keyStash);
  var boss = enemies.some(function (e) { return e.boss && !e.dead; });
  return keyOut || boss ? 92 : 52;
};
