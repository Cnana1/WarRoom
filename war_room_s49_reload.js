// =====================================================================
// WAR ROOM - STEP 49: RELOAD ANY TIME
//   Reloading only worked while a fight was running.  Once a room was
//   cleared (exit open), on the door screen and between rooms, R did
//   nothing, and a reload you started just before the last kill froze
//   half-way.  Now R (or X on a controller) reloads in fights, power-up
//   and treasure rooms, cleared rooms, the door screen and the reveal, and
//   the reload always finishes.
// =====================================================================

var RELOAD_STATES = { encounter: 1, exitReady: 1, doors: 1, revealing: 1 };
var _s49_startReload = startReload;
startReload = function () {
  if (!RELOAD_STATES[gameState] || gameState === "encounter") return _s49_startReload.apply(this, arguments);
  var gs = gameState; gameState = "encounter";
  try { return _s49_startReload.apply(this, arguments); } finally { gameState = gs; }
};
// outside a running fight the weapon update doesn't run: finish reloads here
PRE_FRAME.push(function () {
  if (paused || gameState === "encounter" || !RELOAD_STATES[gameState]) return;
  if (reloadTimer > 0) { reloadTimer--; if (reloadTimer === 0) { finishReload(); playSfx("reload_done", { vol: 0.6 }); } }
});
document.addEventListener("DOMContentLoaded", function () {
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (!paused && (gameState === "exitReady" || gameState === "doors" || gameState === "revealing") && !(event.target && event.target.tagName === "INPUT") &&
        typeof keyFor === "function" && event.code === keyFor("reload") && !event.repeat) { startReload(); return; }
    return prev(event);
  };
});
PRE_FRAME.push(function () {
  if (paused || !(gameState === "exitReady" || gameState === "doors" || gameState === "revealing") || typeof readPad !== "function") return;
  var g = readPad(); if (!g) return;
  var x = btnDown(g, 2);
  if (x && !_s49_padX) startReload();
  _s49_padX = x;
});
var _s49_padX = false;
