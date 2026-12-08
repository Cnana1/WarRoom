// =====================================================================
// WAR ROOM - STEP 54: MINIGAMES WAIT FOR YOU
//   Minigames (Minigame mode, challenge rooms, the Target Range) used to
//   start running under the title card.  Now each one opens on a START card:
//   the game's name, how to play (in your control scheme) and a Start
//   button.  Nothing moves and no timer runs until the title has cleared
//   and you click Start (or press Space / Enter / F, or A / RT on a
//   controller, or tap the button).
// =====================================================================

var MG_HOW_EXTRA = {
  shells: "You need 2 finds before 2 misses.", runes: "Each round adds one rune.", quickdraw: "Win 3 rounds. Too early = round lost.",
  orbrush: "Move to collect - you have 20 seconds.", lockpick: "Three pins. One miss snaps the pick.", range: "Shoot targets, gold ones score more, never hit the bombs. 45 seconds."
};
function mgReadyToStart() { return !(typeof hudFx !== "undefined" && hudFx.titleCard) && !(typeof transitioning === "function" && transitioning()); }
function mgStartKeys() {
  var s = typeof activeScheme === "function" ? activeScheme() : "kbm";
  return s === "pad" ? "Press A to start" : s === "touch" ? "Tap Start" : "Click Start or press Space";
}
var _s54_startMinigame = startMinigame;
startMinigame = function (game, arcade) {
  var r = _s54_startMinigame.apply(this, arguments);
  if (mg) { mg.waiting = true; mg.waitT = 0; }
  return r;
};
function mgBegin() {
  if (mg && mg.waiting) { if (!mgReadyToStart()) return false; mg.waiting = false; mg.t = 0; playSfx("card_pick"); clearPointerInput(); return true; }
  if (typeof rangeRun !== "undefined" && rangeRun && rangeRun.waiting) { if (!mgReadyToStart()) return false; rangeRun.waiting = false; playSfx("card_pick"); clearPointerInput(); return true; }
  return false;
}
function mgWaiting() { return (mg && mg.waiting) || (typeof rangeRun !== "undefined" && rangeRun && rangeRun.waiting); }
// nothing runs while waiting
for (var _g in MG_GAMES) (function (G) {
  var up = G.update;
  G.update = function (m) { if (m && m.waiting) { m.waitT = (m.waitT || 0) + 1; return; } return up.apply(this, arguments); };
})(MG_GAMES[_g]);
var _s54_updateRange = updateRange;
updateRange = function () { if (rangeRun && rangeRun.waiting) return; return _s54_updateRange.apply(this, arguments); };
PRE_FRAME.push(function () { if (typeof rangeRun !== "undefined" && rangeRun && rangeRun.waiting === undefined && gameMode === "range") rangeRun.waiting = true; });
// input while waiting = start (when allowed); never attack / move
var _s54_useWeapon = useWeapon;
useWeapon = function () { if (mgWaiting() && gameState === "encounter") { mgBegin(); return; } return _s54_useWeapon.apply(this, arguments); };
var _s54_mgConfirm = mgConfirm;
mgConfirm = function () { if (mg && mg.waiting) { mgBegin(); return; } return _s54_mgConfirm.apply(this, arguments); };
var _s54_mgDir = mgDir;
mgDir = function (d) { if (mg && mg.waiting) return; return _s54_mgDir.apply(this, arguments); };
var _s54_movePlayer = movePlayer;
movePlayer = function () { if (mgWaiting() && gameState === "encounter") { playerMoving = false; return; } return _s54_movePlayer.apply(this, arguments); };
var _s54_interact = interact;
interact = function () { if (mgWaiting() && gameState === "encounter") { mgBegin(); return true; } return _s54_interact.apply(this, arguments); };
document.addEventListener("DOMContentLoaded", function () {
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (mgWaiting() && gameState === "encounter" && !paused && !(event.target && event.target.tagName === "INPUT")) {
      var c = event.code;
      if (c === "Space" || c === "Enter" || c === "NumpadEnter" || c === "KeyF") { if (event.preventDefault) event.preventDefault(); if (!event.repeat) mgBegin(); return; }
      if (c === "Escape" || c === "KeyP") return prev(event);
      if (/^(Arrow|Key[WASD]|Digit)/.test(c)) return;                // no moving / picking before the start
    }
    return prev(event);
  };
  if (window.addEventListener) window.addEventListener("mousedown", function (evt) {
    if (!mgWaiting() || gameState !== "encounter" || paused) return;
    var p = canvasPoint(evt);
    if (p.x < 0 || p.y < 0 || p.x > CANVAS_W || p.y > CANVAS_H) return;
    evt.stopPropagation(); if (evt.preventDefault) evt.preventDefault();
    if (evt.button === 0) mgBegin();
  }, true);
});
// the card
var _s54_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () {
  var r = _s54_drawPlayerHUD.apply(this, arguments);
  if (!mgWaiting() || !(gameState === "encounter")) return r;
  var id = mg && mg.waiting ? mg.game : "range", M = (typeof MINIGAMES !== "undefined" && MINIGAMES[id]) || { name: "Target Range", how: "Shoot as many targets as you can." };
  var x = CANVAS_W / 2 - 200, y = 128, w = 400, h = 244, ready = mgReadyToStart();
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = "rgba(10,12,18,0.97)"; roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = "#ffd35a"; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.restore();
  var icon = { shells: "cup", runes: "rune_2", quickdraw: "target", orbrush: "gem", lockpick: "lockpick", range: "target" }[id], im = icon && typeof mgImg === "function" ? mgImg(icon) : null;
  if (im && imgReady(im)) ctx.drawImage(im, CANVAS_W / 2 - 22, y + 14, 44, 44);
  titleText(M.name.toUpperCase(), CANVAS_W / 2, y + 84, 22, { blur: 10 });
  ctx.save(); ctx.font = ufont(12.5, 600); ctx.fillStyle = "#e0e4ec"; ctx.textAlign = "center";
  wrapText(M.how, CANVAS_W / 2, y + 112, w - 50, 17);
  ctx.restore();
  if (MG_HOW_EXTRA[id]) labelText(MG_HOW_EXTRA[id], CANVAS_W / 2, y + 164, 11, "#ffd35a", "center", 700);
  drawMenuButton(ready ? "Start" : "Get ready...", CANVAS_W / 2 - 80, y + 180, 160, 34, function () { mgBegin(); },
    ready ? "rgba(46,110,70,0.95)" : "rgba(40,44,56,0.95)", ready ? "#8ae0b0" : "#6b7280");
  labelText(ready ? mgStartKeys() : "", CANVAS_W / 2, y + 232, 10, "#9aa0ac", "center", 700);
  return r;
};
