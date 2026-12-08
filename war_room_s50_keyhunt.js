// =====================================================================
// WAR ROOM - STEP 50: THE TRAP KEY APPEARS ON THE FINAL WAVE
//   * the trap room's key is hidden until the final wave starts (wave 3,
//     or the last wave of a Creator map); it drops in with a flash and a
//     sound, and the find-it timer starts right then
//   * the timer keeps running through the final wave - grab the key while
//     you fight, or hunt for it after
//   * too slow: HUNTERS arrive every 10 s until you find it.  Hunters give
//     NO XP and drop nothing - pure penalty
//   * the tutorial keeps its own key lesson unchanged
// =====================================================================

var KEYHUNT2 = { base: 1800, perLevel: 60, min: 1200 };    // 30 s at Level 1 down to 20 s
function keyHuntTime2() { return Math.max(KEYHUNT2.min, KEYHUNT2.base - KEYHUNT2.perLevel * (clampLevel() - 1)); }
var keyStash = null;      // the hidden key (roomKey stays set so the locked door / Tobin's keycard still work)
function trapWaveTotal() {
  if (typeof crCustomPlan === "function" && crCustomPlan()) return crCustomPlan().length;
  var c = levelCfg(); return c && c.waves ? c.waves.length : TRAP_WAVES.length;
}
function keyHideApplies() { return encounterType === "trap" && gameMode !== "tutorial"; }
function keyHidden() { return !!(keyStash && roomKey === keyStash && !roomKey.found); }
// run fn as if there were no key in the room (no pick-up, no drawing)
function withoutKey(fn, self, args) {
  if (!keyHidden()) return fn.apply(self, args);
  var k = roomKey; roomKey = null;
  try { return fn.apply(self, args); } finally { if (roomKey === null) roomKey = k; }
}
var _s50_resetTrap = resetTrap;
resetTrap = function () {
  _s50_resetTrap.apply(this, arguments);
  keyStash = null;
  if (keyHideApplies() && roomKey && !roomKey.found) keyStash = roomKey;
};
function revealKey() {
  if (!keyStash) return;
  var k = keyStash; keyStash = null;
  if (roomKey !== k || k.found) return;                    // Tobin's keycard already opened it
  roomKey.revealT = 0;
  keyHunt = { t: keyHuntTime2(), waves: 0, max: keyHuntTime2() };
  addSparks(roomKey.x, roomKey.y, "#ffd75a", 26);
  if (typeof ringFx === "function") ringFx(roomKey.x, roomKey.y, 60, "#ffd75a", 16);
  floatText(roomKey.x, roomKey.y - 26, "THE KEY APPEARED!", "#ffd75a", 12);
  playSfx("radar_ping", { vol: 0.9 });
  if (typeof showTitleCard === "function") showTitleCard("FINAL WAVE", "FIND THE KEY  -  " + fmtTime(keyHunt.t), themeId());
}
PRE_FRAME.push(function () {
  if (!keyStash || gameState !== "encounter" || paused || !keyHideApplies()) return;
  if (wave.index >= trapWaveTotal() - 1) revealKey();
});
var _s50_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () { return withoutKey(_s50_drawPlayerHUD, this, arguments); };
// step 26 starts its timer when the waves are cleared - keep the one already running
var _s50_goExitReady = goExitReady;
goExitReady = function () {
  var kh = keyHunt;
  if (keyStash && keyHideApplies()) revealKey(), kh = keyHunt;        // safety: never leave a room without a key to find
  var r = _s50_goExitReady.apply(this, arguments);
  if (kh && roomKey && !roomKey.found && gameState === "encounter") keyHunt = kh;
  return r;
};
// the timer runs during the final wave too (step 26 only counted after it)
var _s50_updateTrap = updateTrap;
updateTrap = function () {
  var before = keyHunt ? keyHunt.t : null;
  withoutKey(_s50_updateTrap, this, arguments);
  if (keyHunt && gameState === "encounter" && !paused && !trapCleared && roomKey && !roomKey.found && keyHunt.t === before) {
    keyHunt.t--;
    if (keyHunt.t <= 0) spawnHunterWave();
  }
};
// hunters: no XP, no drops
var _s50_spawnHunterWave = spawnHunterWave;
spawnHunterWave = function () {
  var n0 = enemies.length;
  _s50_spawnHunterWave.apply(this, arguments);
  for (var i = n0; i < enemies.length; i++) enemies[i].noXp = true;
  if (typeof showTitleCard === "function") showTitleCard("TOO SLOW", "HUNTERS - NO XP", themeId());
  floatText(playerCenterX(), PlayerY - 30, "Hunters give no XP - find the key!", "#ff8a7a", 11);
};
var _s50_spawnOrbs = spawnOrbs;
spawnOrbs = function (e) { if (e && e.noXp) return; return _s50_spawnOrbs.apply(this, arguments); };
var _s50_dropFor = dropFor;
dropFor = function (e) { if (e && e.noXp) return; return _s50_dropFor.apply(this, arguments); };
// objective line
var _s50_objectiveText = objectiveText;
objectiveText = function () {
  var t = _s50_objectiveText.apply(this, arguments);
  if (gameState !== "encounter" || encounterType !== "trap") return t;
  if (keyHidden()) return t + "  -  KEY ON THE FINAL WAVE";
  if (keyHunt && roomKey && !roomKey.found && !trapCleared) return "FINAL WAVE  -  " + (aliveEnemies() + wave.queue.length) + " LEFT  -  FIND THE KEY " + fmtTime(Math.max(0, keyHunt.t));
  return t;
};
// a "no XP" tag over hunters
var _s50_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  withoutKey(_s50_drawEncounterScene, this, arguments);
  if (gameState !== "encounter" && gameState !== "exitReady") return;
  for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (e.noXp && !e.dead) labelText("NO XP", e.x, e.y - e.h / 2 - 14, 7.5, "#ff8a7a", "center", 900); }
  if (roomKey && roomKey.revealT !== undefined && roomKey.revealT < 40 && !roomKey.found) {
    roomKey.revealT++;
    ctx.save(); ctx.globalAlpha = 1 - roomKey.revealT / 40; ctx.strokeStyle = "#ffd75a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(roomKey.x, roomKey.y, 10 + roomKey.revealT * 2, 0, TWO_PI); ctx.stroke(); ctx.restore();
  }
};
