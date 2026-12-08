// =====================================================================
// WAR ROOM - STEP 59: RUN FIXES
//   * a new campaign starts WITHOUT a pet: Kestrel offers one after Level 4
//     every run (pets keep their levels and upgrades in your profile).
//     Survival still brings your pet.
//   * pop-up messages (toasts) disappear after a few seconds of real time,
//     even if the game is paused or running slowly; the pet's level-up no
//     longer leaves a toast behind
//   * "Decide later" on a pet upgrade isn't asked again until the next level
//   * R reloads your pistol even while you hold the blade or a gadget (a
//     holster reload), in fights and between them - e.g. after a level is
//     won, before you walk through the exit door
//   * Level 8 trap room: the Ashen Dragon itself comes down as the final
//     wave (with a boss bar).  Beat it there and the run goes straight to
//     the ending; the war-room path still meets it on the Throne of Ash
// =====================================================================

// ---------------------------------------------------------------------
// pets belong to the run
// ---------------------------------------------------------------------
var _s59_petActiveId = petActiveId;
petActiveId = function () {
  var id = _s59_petActiveId.apply(this, arguments);
  if (id && gameMode === "campaign" && typeof run30 !== "undefined" && !(run30.flags && run30.flags.petJoined)) return null;
  return id;
};
var _s59_adoptPet = adoptPet;
adoptPet = function (id) { if (run30 && run30.flags) run30.flags.petJoined = 1; return _s59_adoptPet.apply(this, arguments); };
// the Locker's "Bring" still picks which pet Kestrel's companion is, but it only joins a campaign after Kestrel

// ---------------------------------------------------------------------
// toasts: real-time expiry
// ---------------------------------------------------------------------
var TOAST_MS = 3500;
var _s59_netToast = netToast;
netToast = function (text) {
  if (/reached level \d+ - pick an upgrade/.test(String(text))) return;        // the pet's float text says it already
  _s59_netToast.apply(this, arguments);
  var t = net.toasts[net.toasts.length - 1]; if (t) t.born = Date.now();
};
POST_FRAME.push(function () {
  if (!net.toasts.length) return;
  var now = Date.now();
  net.toasts = net.toasts.filter(function (t) { if (!t.born) t.born = now; return now - t.born < TOAST_MS; });
});

// ---------------------------------------------------------------------
// pet upgrades: "Decide later" waits a level
// ---------------------------------------------------------------------
var _s59_petDeclined = -1, _s59_prevState = null;
PRE_FRAME.push(function () {
  if (_s59_prevState === "petPick" && gameState !== "petPick" && pet && petPicksReady(pet.id) > 0) _s59_petDeclined = level;
  _s59_prevState = gameState;
});
var _s59_openPetPick = openPetPick;
openPetPick = function (back) {
  if (back === "doors" && _s59_petDeclined === level) return false;
  return _s59_openPetPick.apply(this, arguments);
};

// ---------------------------------------------------------------------
// holster reload
// ---------------------------------------------------------------------
var _s59_startReload = startReload;
startReload = function () {
  var w = activeWeapon();
  if (!(w.melee || w.gadget)) return _s59_startReload.apply(this, arguments);
  if (!RELOAD_STATES[gameState] || playerDead || reloadTimer > 0) return;
  var a = ammo.pistol;
  if (a.mag >= stats.magSize || a.reserve <= 0) return;
  reloadTimer = stats.reloadTicks;
  floatText(playerCenterX(), PlayerY - 18, "Reloading pistol", "#56ccf2", 10);
  playSfx("reload", { vol: 0.7 });
};
var _s59_switchWeapon = switchWeapon;
switchWeapon = function (slot) {
  var r = reloadTimer;
  _s59_switchWeapon.apply(this, arguments);
  if (r > 0 && reloadTimer === 0 && !playerDead) reloadTimer = r;             // switching doesn't cancel a reload any more
};

// ---------------------------------------------------------------------
// Level 8 trap room: the dragon is the final wave
// ---------------------------------------------------------------------
function l8TrapBoss() { return gameMode === "campaign" && level >= LEVELS_TOTAL && encounterType === "trap" && !(typeof throneActive === "function" && throneActive()); }
var _s59_buildWaveQueue = buildWaveQueue;
buildWaveQueue = function (i) {
  var q = _s59_buildWaveQueue.apply(this, arguments);
  if (!l8TrapBoss() || i < TRAP_WAVES.length - 1) return q;
  if (typeof showTitleCard === "function") showTitleCard("FINAL WAVE", "THE ASHEN CROWN DESCENDS", themeId());
  playSfx("roar_dragon", { vol: 0.9 });
  return ["dragon", "cultist", "cultist"];
};
var _s59_makeEnemy = makeEnemy;
makeEnemy = function (typeId, x, y) {
  var e = _s59_makeEnemy.apply(this, arguments);
  if (e && typeId === "dragon" && l8TrapBoss()) { e.y = Math.max(200, Math.min(300, e.y)); e.x = Math.max(160, Math.min(480, e.x)); e.trapBoss = true; }
  return e;
};
var _s59_killEnemy = killEnemy;
killEnemy = function (e, noDrop) {
  var was = e && !e.dead;
  var r = _s59_killEnemy.apply(this, arguments);
  if (was && e.trapBoss && run30 && run30.flags) { run30.flags.throne = 1; run30.flags.throneDone = 1; awardIf("throne"); if (typeof awardTrophy === "function") {} }
  return r;
};
var _s59_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () {
  var r = _s59_drawPlayerHUD.apply(this, arguments);
  if (gameState === "encounter" && encounterType === "trap" && enemies.some(function (e) { return e.boss && !e.dead; }) && typeof drawBossBar === "function") drawBossBar();
  return r;
};
// the pet is with you at the door screen too (so its upgrade can be offered there)
PRE_FRAME.unshift(function () { if (gameState === "doors" && !pet && typeof petActiveId === "function" && petActiveId() && petModeOn()) spawnPet(); });
