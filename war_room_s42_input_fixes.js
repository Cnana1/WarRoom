// =====================================================================
// WAR ROOM - STEP 42: FLOATING TEXT + CLICK-TO-MOVE FIXES
//   * floating labels ("No fighting here", "Empty - press R", damage
//     numbers...) only aged while enemies were being updated, so in rooms
//     without enemies (power-up / treasure rooms) they never faded, piled up
//     and new ones were pushed off the top of the screen.  They now age every
//     gameplay frame, everywhere, exactly once.
//   * click to move is a real click-to-move: one click walks you to that
//     spot (a ring marks it); hold to keep following the cursor.  Keys,
//     getting stuck, or reaching the spot end the walk.
//   * it keeps working for the whole run: it now also works after a room is
//     cleared (exit open), resumes if you are still holding the button after
//     a room change / pause, and never gets stuck "held" if the release
//     happened outside the window
//   * online / same-device Duel and Co-op follow the Click to move scheme too
//     (left click walks, right click attacks)
// =====================================================================

// ---------------------------------------------------------------------
// floating text ages every frame
// ---------------------------------------------------------------------
var _s42_ftAgedAt = -1;
var _s42_updateEnemies = updateEnemies;
updateEnemies = function () { var r = _s42_updateEnemies.apply(this, arguments); _s42_ftAgedAt = animClock; return r; };
function s42PlayState() { return (gameState === "encounter" || gameState === "exitReady") && !paused; }
POST_FRAME.push(function () {
  if (typeof floatTexts === "undefined") return;
  if (_s42_ftAgedAt === animClock) return;                 // already aged by the enemy update this frame
  if (paused) return;                                      // every other state ages them (round over, tally, doors...)
  for (var f = floatTexts.length - 1; f >= 0; f--) { floatTexts[f].t++; if (floatTexts[f].t > floatTexts[f].max) floatTexts.splice(f, 1); }
});

// ---------------------------------------------------------------------
// click to move
// ---------------------------------------------------------------------
var moveDest = null;              // { x, y, stuck } where a click told you to walk
function moveButtonMask() { return settings.leftClickAttacks ? 2 : 1; }   // MouseEvent.buttons bit of the "walk" button
var _s42_clearPointerInput = clearPointerInput;
clearPointerInput = function () { moveDest = null; return _s42_clearPointerInput.apply(this, arguments); };

document.addEventListener("DOMContentLoaded", function () {
  if (!canvas || !canvas.addEventListener) return;
  canvas.addEventListener("mousedown", function (evt) {
    if (!s42PlayState() || playerDead) return;
    if (evt.button !== 0 && evt.button !== 2) return;
    if (isAttackButton(evt.button)) return;
    var p = canvasPoint(evt);
    mouseX = p.x; mouseY = p.y; mouseActive = true;
    mouseHeld = true;                                        // (the base game only did this before the exit opened)
    moveDest = { x: p.x, y: p.y, stuck: 0 };
  });
  canvas.addEventListener("mousemove", function (evt) {
    if (!s42PlayState()) return;
    var held = typeof evt.buttons === "number" ? (evt.buttons & moveButtonMask()) !== 0 : mouseHeld;
    if (held && !mouseHeld && !playerDead) mouseHeld = true;   // still holding after a room change / pause
    else if (!held && mouseHeld) mouseHeld = false;            // the release happened outside the window
    if (mouseHeld) moveDest = { x: mouseX, y: mouseY, stuck: 0 };
  });
});
var _s42_movePlayer = movePlayer;
movePlayer = function () {
  var keys = playerKeys.left || playerKeys.right || playerKeys.up || playerKeys.down;
  if (keys || playerDead) moveDest = null;
  if (!moveDest || mouseHeld) {
    var r0 = _s42_movePlayer.apply(this, arguments);
    if (moveDest && mouseHeld) { moveDest.x = mouseX; moveDest.y = mouseY; }
    return r0;
  }
  // walk to the clicked spot with the button already released
  var mx = mouseX, my = mouseY, act = mouseActive;
  mouseX = moveDest.x; mouseY = moveDest.y; mouseHeld = true;
  var r;
  try { r = _s42_movePlayer.apply(this, arguments); }
  finally { mouseHeld = false; mouseX = mx; mouseY = my; mouseActive = act; }
  if (mouseActive) aimAngle = Math.atan2(mouseY - playerCenterY(), mouseX - playerCenterX());
  var d = Math.hypot(moveDest.x - playerCenterX(), moveDest.y - playerCenterY());
  if (d <= 7) moveDest = null;
  else if (!playerMoving) { if (++moveDest.stuck > 14) moveDest = null; }
  else moveDest.stuck = 0;
  return r;
};
var _s42_drawMoveTarget = drawMoveTarget;
drawMoveTarget = function () {
  if (mouseHeld || !moveDest) return _s42_drawMoveTarget();
  var pulse = 0.5 + 0.5 * Math.sin(animClock * 0.5);
  ctx.save();
  ctx.globalAlpha = 0.35 + 0.35 * pulse; ctx.strokeStyle = "#6fcf97"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(moveDest.x, moveDest.y, 9 + 3 * pulse, 0, TWO_PI); ctx.stroke();
  ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(moveDest.x, moveDest.y, 2.5, 0, TWO_PI); ctx.fillStyle = "#6fcf97"; ctx.fill();
  ctx.restore();
};

// ---------------------------------------------------------------------
// versus (kbm source) honours the scheme
// ---------------------------------------------------------------------
var vsBtn = { left: false, right: false };
if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("mousedown", function (e) { if (gameState !== "versus") return; if (e.button === 0) vsBtn.left = true; if (e.button === 2) vsBtn.right = true; });
  window.addEventListener("mouseup", function (e) { if (e.button === 0) vsBtn.left = false; if (e.button === 2) vsBtn.right = false; });
  window.addEventListener("blur", function () { vsBtn.left = vsBtn.right = false; });
}
var _s42_readInput = readInput;
readInput = function (p) {
  var o = _s42_readInput(p);
  if (p.src !== "kbm" || settings.leftClickAttacks !== false) return o;
  // Click to move: left walks toward the cursor, right (or Space) attacks
  o.atk = vsBtn.right || spaceHeld;
  if (!o.mx && !o.my && vsBtn.left && mouseActive) {
    var dx = mouseX - p.x, dy = mouseY - p.y, d = Math.hypot(dx, dy);
    if (d > 8) { o.mx = dx / d; o.my = dy / d; }
  }
  return o;
};
