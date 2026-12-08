// =====================================================================
// WAR ROOM - STEP 57: POWER-UP ROOMS - SOLID ALTARS, HOLD TO MOVE, QUIET HINT
//   * altars and the challenge-room pedestal are solid (like the chest):
//     walk up to an altar and touch it to claim it; press F at the pedestal
//   * in rooms where you can't fight (power-up rooms with no enemies) your
//     attack button becomes a move button: click and hold to walk toward
//     the cursor (click once to walk to a spot) - no more "No fighting
//     here" every time you click
//   * the "No fighting here" hint shows at most once per room (for Space /
//     the controller trigger) and fades normally
// =====================================================================

var ALTAR_BOX = { ox: -20, oy: -4, w: 40, h: 22 }, PEDESTAL_BOX = { ox: -22, oy: -12, w: 44, h: 26 };
function powerupSolids() {
  var out = [];
  if (!(gameState === "encounter" || gameState === "exitReady") || encounterType !== "powerup") return out;
  if (typeof altars !== "undefined") for (var i = 0; i < altars.length; i++) { var a = altars[i]; out.push([a.x + ALTAR_BOX.ox, a.y + ALTAR_BOX.oy, ALTAR_BOX.w, ALTAR_BOX.h]); }
  if (typeof challenge !== "undefined" && challenge) out.push([challenge.x + PEDESTAL_BOX.ox, challenge.y + PEDESTAL_BOX.oy, PEDESTAL_BOX.w, PEDESTAL_BOX.h]);
  return out;
}
var _s57_arenaObstacles = arenaObstacles;
arenaObstacles = function () {
  var base = _s57_arenaObstacles.apply(this, arguments), extra = powerupSolids();
  if (!extra.length) return base;
  var fx = PlayerX + PLAYER_FEET.ox, fy = PlayerY + PLAYER_FEET.oy;
  extra = extra.filter(function (r) { return !rectsOverlap(fx, fy, PLAYER_FEET.w, PLAYER_FEET.h, r[0], r[1], r[2], r[3]); });   // never trap you
  return base.concat(extra);
};
// touching an altar claims it (you can't stand on it any more)
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused || encounterType !== "powerup" || typeof altars === "undefined") return;
  var pcx = playerCenterX(), pcy = playerCenterY();
  for (var i = 0; i < altars.length; i++) {
    var a = altars[i];
    if (a.taken) continue;
    if (Math.hypot(pcx - a.x, pcy - (a.y + 6)) < 36) { claimAltar(a); return; }
  }
});

// ---------------------------------------------------------------------
// the attack button walks where you can't fight
// ---------------------------------------------------------------------
var _s57_convertedBtn = -1;
document.addEventListener("DOMContentLoaded", function () {
  if (!canvas || !canvas.addEventListener) return;
  // window capture: runs before the game's own mouse handler, so no blocked attack (and no hint) happens
  window.addEventListener("mousedown", function (evt) {
    if (gameState !== "encounter" || paused || playerDead || evt.target !== canvas) return;
    if ((evt.button !== 0 && evt.button !== 2) || !isAttackButton(evt.button) || !attacksBlocked()) return;
    if (typeof mg !== "undefined" && mg) return;
    var p = canvasPoint(evt);
    for (var i = 0; i < menuButtons.length; i++) { var b = menuButtons[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return; }
    evt.stopPropagation(); if (evt.preventDefault) evt.preventDefault();
    if (canvas.focus) canvas.focus();
    mouseAttackHeld = false;
    mouseX = p.x; mouseY = p.y; mouseActive = true;
    mouseHeld = true; _s57_convertedBtn = evt.button;
    if (typeof moveDest !== "undefined") moveDest = { x: p.x, y: p.y, stuck: 0 };
  }, true);
  canvas.addEventListener("mousemove", function (evt) {
    if (_s57_convertedBtn < 0 || gameState !== "encounter") return;
    var bit = _s57_convertedBtn === 0 ? 1 : 2;
    if (typeof evt.buttons === "number" && !(evt.buttons & bit)) { mouseHeld = false; _s57_convertedBtn = -1; return; }
    mouseHeld = true;
    if (typeof moveDest !== "undefined") moveDest = { x: mouseX, y: mouseY, stuck: 0 };
  });
  window.addEventListener("mouseup", function (evt) { if (evt.button === _s57_convertedBtn) { mouseHeld = false; _s57_convertedBtn = -1; } });
});
// a held attack that started before the room went quiet shouldn't spam the hint
PRE_FRAME.push(function () { if (gameState === "encounter" && attacksBlocked() && mouseAttackHeld) { mouseAttackHeld = false; } });
// once per room
var _s57_hintShown = false;
var _s57_blockedHint = blockedHint;
blockedHint = function () {
  if (_s57_hintShown) return;
  _s57_hintShown = true;
  return _s57_blockedHint.apply(this, arguments);
};
var _s57_startEncounter = startEncounter;
startEncounter = function () { _s57_hintShown = false; return _s57_startEncounter.apply(this, arguments); };
