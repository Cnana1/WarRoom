// =====================================================================
// WAR ROOM - STEP 17: CONTROLLER SUPPORT + MENU NAVIGATION
//   Any standard gamepad (Xbox / PlayStation / Switch Pro via USB or
//   Bluetooth) through the browser Gamepad API:
//     left stick / d-pad  move           right stick  aim
//     RT  attack (hold = auto fire)      LT  sprint
//     A   confirm / open door            B   back / skip
//     X   reload    Y  switch weapon     LB signature   RB ultimate
//     Back/Select  swap ultimate (in a room) or open the Book (menus)
//     Start  pause / resume
//   Menus can also be driven with the arrow keys + Enter (focus ring).
//   This file also installs the final per-frame wrapper (pre/post hooks).
// =====================================================================

var pad = { idx: -1, prev: [], axes: [0, 0, 0, 0], aim: false, aimAngle: 0, navT: 0, attack: false, msg: null, connectedOnce: false };

function padConnected() { return pad.idx >= 0; }

function readPad() {
  if (typeof navigator === "undefined" || !navigator.getGamepads) return null;
  var list = navigator.getGamepads() || [];
  if (pad.idx >= 0 && list[pad.idx] && list[pad.idx].connected) return list[pad.idx];
  for (var i = 0; i < list.length; i++) if (list[i] && list[i].connected) { pad.idx = i; return list[i]; }
  pad.idx = -1;
  return null;
}

function btnDown(g, i) { var b = g.buttons[i]; return !!b && (b.pressed || b.value > 0.4); }

var MENU_STATES = { menu: 1, upgrade: 1, tally: 1, ultPick: 1, auth: 0 };
function inMenuNav() { return !!MENU_STATES[gameState] && !(gameState === "menu" && menuPage === "book" && typeof bookTab !== "undefined" && bookTab === "trophies"); }

// ---------------------------------------------------------------------
// spatial focus navigation over menuButtons
// ---------------------------------------------------------------------
function moveFocus(dx, dy) {
  if (!menuButtons.length) return;
  if (!focusActive || focusIndex < 0 || focusIndex >= menuButtons.length) {
    focusActive = true; focusIndex = 0; playSfx("ui_hover"); return;
  }
  var cur = menuButtons[focusIndex], cx = cur.x + cur.w / 2, cy = cur.y + cur.h / 2;
  var best = -1, bestScore = 1e9;
  for (var i = 0; i < menuButtons.length; i++) {
    if (i === focusIndex) continue;
    var b = menuButtons[i], bx = b.x + b.w / 2, by = b.y + b.h / 2;
    var vx = bx - cx, vy = by - cy;
    var along = vx * dx + vy * dy;
    if (along <= 4) continue;
    var across = Math.abs(vx * dy - vy * dx);
    var score = along + across * 2.2;
    if (score < bestScore) { bestScore = score; best = i; }
  }
  if (best >= 0) { focusIndex = best; playSfx("ui_hover"); }
}

function activateFocus() {
  if (!focusActive || focusIndex < 0 || focusIndex >= menuButtons.length) return false;
  var b = menuButtons[focusIndex];
  b.onClick();
  return true;
}

function drawFocusRing() {
  if (!focusActive || !inMenuNav()) return;
  if (focusIndex >= menuButtons.length) focusIndex = menuButtons.length - 1;
  var b = menuButtons[focusIndex];
  if (!b) return;
  var t = TH(), pulse = 2 + Math.sin(animClock * 0.4) * 1.5, c = 8;
  ctx.save();
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.strokeStyle = t.accent; ctx.lineWidth = 2; ctx.shadowColor = t.accent; ctx.shadowBlur = 10;
  var x = b.x - pulse, y = b.y - pulse, w = b.w + pulse * 2, h = b.h + pulse * 2;
  ctx.beginPath();
  ctx.moveTo(x, y + c); ctx.lineTo(x, y); ctx.lineTo(x + c, y);
  ctx.moveTo(x + w - c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + c);
  ctx.moveTo(x + w, y + h - c); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - c, y + h);
  ctx.moveTo(x + c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - c);
  ctx.stroke();
  ctx.restore();
}
POST_FRAME.push(drawFocusRing);

function drawPadMsg() {
  if (!pad.msg) return;
  pad.msg.t++;
  if (pad.msg.t > 70) { pad.msg = null; return; }
  ctx.save();
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.globalAlpha = Math.min(1, (70 - pad.msg.t) / 12);
  ctx.fillStyle = "rgba(6,8,12,0.8)"; roundRect(ctx, CANVAS_W / 2 - 110, CANVAS_H - 78, 220, 24, 12); ctx.fill();
  labelText(pad.msg.text, CANVAS_W / 2, CANVAS_H - 61, 12, "#8ae0b0");
  ctx.restore();
}
POST_FRAME.push(drawPadMsg);

// ---------------------------------------------------------------------
// per-tick polling
// ---------------------------------------------------------------------
var padKeys = { left: false, right: false, up: false, down: false };

function pollPad() {
  var g = readPad();
  if (!g) {
    if (pad.aim || pad.attack) { pad.aim = false; if (pad.attack) { pad.attack = false; spaceHeld = false; } }
    return;
  }
  if (!pad.connectedOnce) { pad.connectedOnce = true; pad.msg = { text: "Controller connected", t: 0 }; }
  var pressed = function (i) { return btnDown(g, i) && !pad.prev[i]; };
  var ax = g.axes[0] || 0, ay = g.axes[1] || 0, rx = g.axes[2] || 0, ry = g.axes[3] || 0;
  var dz = 0.35;
  var L = btnDown(g, 14) || ax < -dz, R = btnDown(g, 15) || ax > dz, U = btnDown(g, 12) || ay < -dz, D = btnDown(g, 13) || ay > dz;
  var gs = gameState;

  if (gs === "loading") { for (var b0 = 0; b0 < 16; b0++) if (pressed(b0)) { leaveLoading(); break; } }
  else if (gs === "cutscene") {
    if (pressed(0)) cutsceneAdvance();
    if (pressed(1) && cutscene) { cutscene.i = cutscene.def.panels.length - 1; finishCutscene(); }
  } else if (gs === "menu" && menuPage === "book") {
    var bdx = (R ? 1 : 0) - (L ? 1 : 0), bdy = (D ? 1 : 0) - (U ? 1 : 0);
    if ((bdx || bdy) && pad.navT <= 0) {
      if (bookTab === "trophies") bookSel = Math.max(0, Math.min(TROPHIES.length - 1, bookSel + bdx + bdy * BOOK_COLS));
      pad.navT = 6;
    } else if (!bdx && !bdy) pad.navT = 0; else pad.navT--;
    if (pressed(1)) { menuPage = "main"; playSfx("ui_back"); }
    if (pressed(4) || pressed(5)) bookTab = bookTab === "trophies" ? "story" : "trophies";
  } else if (inMenuNav()) {
    var dirx = (R ? 1 : 0) - (L ? 1 : 0), diry = (D ? 1 : 0) - (U ? 1 : 0);
    if (dirx || diry) {
      if (pad.navT <= 0) { moveFocus(dirx, diry); pad.navT = pad.navHeld ? 4 : 9; pad.navHeld = true; }
      else pad.navT--;
    } else { pad.navT = 0; pad.navHeld = false; }
    if (pressed(0)) { if (!activateFocus()) moveFocus(0, 1); }
    if (pressed(1)) {
      if (gs === "menu" && menuPage !== "main") { menuPage = (menuPage.indexOf("practice_") === 0) ? "training" : "main"; playSfx("ui_back"); focusIndex = 0; }
      else if (gs === "menu" && paused) resumeFromPause();
    }
    if (pressed(9) && gs === "menu" && paused) resumeFromPause();
    if (pressed(8) && gs === "menu" && typeof openBook === "function" && menuPage === "main" && !paused) openBook();
    if (gs === "tally" && pressed(0)) tallyContinue();
  } else {
    // gameplay-style states: move with the stick
    padKeys.left = L; padKeys.right = R; padKeys.up = U; padKeys.down = D;
    if (gs === "encounter" || gs === "exitReady") {
      var mag = Math.sqrt(rx * rx + ry * ry);
      if (mag > 0.35) { pad.aim = true; pad.aimAngle = Math.atan2(ry, rx); mouseActive = false; }
      else if (pad.aim && mag < 0.2) pad.aim = false;
      var atk = btnDown(g, 7);
      if (atk && !pad.attack) { pad.attack = true; spaceHeld = true; useWeapon(); }
      else if (!atk && pad.attack) { pad.attack = false; spaceHeld = false; }
      var spr = btnDown(g, 6);
      if (spr) { shiftHeld = true; pad.sprint = true; }
      else if (pad.sprint) { shiftHeld = false; pad.sprint = false; }
      if (pressed(2)) startReload();
      if (pressed(3)) cycleWeapon(1);
      if (pressed(4) && typeof useSignature === "function") useSignature();
      if (pressed(5) && typeof useUltimate === "function") useUltimate();
      if (pressed(8) && typeof swapUltimate === "function") swapUltimate();
    }
    if (gs === "doors" && pressed(0) && typeof hallChoose === "function" && doorsInteractive && !hall.walk) {
      var best = -1, bd = 70;
      for (var j = 0; j < doorSlots.length; j++) { var dd = Math.abs(hallDoorCX(j) - hall.x); if (dd < bd) { bd = dd; best = j; } }
      if (best >= 0) hallChoose(best);
    }
    if (pressed(9) && isPausable()) pauseToMenu();
  }
  for (var k = 0; k < g.buttons.length; k++) pad.prev[k] = btnDown(g, k);
}

// merge stick directions into the keyboard movement flags each tick
var _padApplied = { left: false, right: false, up: false, down: false };
function applyPadKeys() {
  ["left", "right", "up", "down"].forEach(function (k) {
    if (padKeys[k] && !_padApplied[k]) { playerKeys[k] = true; _padApplied[k] = true; }
    else if (!padKeys[k] && _padApplied[k]) { playerKeys[k] = false; _padApplied[k] = false; }
  });
  if (inMenuNav()) { padKeys.left = padKeys.right = padKeys.up = padKeys.down = false; }
}

var _s17_movePlayer = movePlayer;
movePlayer = function () {
  var r = _s17_movePlayer();
  if (pad.aim) aimAngle = pad.aimAngle;
  return r;
};

PRE_FRAME.push(function () { pollPad(); applyPadKeys(); });

if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("gamepadconnected", function (e) { pad.idx = e.gamepad.index; pad.msg = { text: "Controller connected", t: 0 }; pad.connectedOnce = true; });
  window.addEventListener("gamepaddisconnected", function (e) { if (pad.idx === e.gamepad.index) { pad.idx = -1; pad.msg = { text: "Controller disconnected", t: 0 }; } });
}

// ---------------------------------------------------------------------
// keyboard focus navigation in menus (arrows + Enter)
// ---------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && (event.target.tagName === "INPUT" || event.target.tagName === "BUTTON")) return;
    var c = event.code;
    if (inMenuNav() && !transitioning()) {
      var map = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
      if (map[c] && gameState !== "upgrade") { event.preventDefault && event.preventDefault(); moveFocus(map[c][0], map[c][1]); return; }
      if ((c === "Enter" || c === "NumpadEnter") && focusActive && !event.repeat) { if (activateFocus()) return; }
    }
    prevDown(event);
  };
  canvas.addEventListener("mousemove", function () { if (focusActive) focusActive = false; });
});

// ---------------------------------------------------------------------
// FINAL FRAME WRAPPER (must stay the last Tick wrapper)
// ---------------------------------------------------------------------
var _s17_Tick = Tick;
Tick = function () {
  runPreFrame();
  _s17_Tick();
  runPostFrame();
};
