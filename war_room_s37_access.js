// =====================================================================
// WAR ROOM - STEP 37: CONTROLS + ACCESSIBILITY
//   * KEY REMAPPING: every gameplay key can be moved (Options > Controls &
//     accessibility).  Arrow keys always move, Esc always pauses.
//   * COLOUR ASSIST: corrects the picture for protanopia, deuteranopia or
//     tritanopia (daltonize colour matrix on the game canvas)
//   * TOUCH CONTROLS: phones / tablets get a move stick, an aim stick that
//     fires while you drag, and buttons for reload, interact, grenade,
//     signature, ultimate, weapon swap, sprint, emotes and pause
// =====================================================================

var KEY_ACTIONS = [
  ["up", "Move up", "KeyW"], ["down", "Move down", "KeyS"], ["left", "Move left", "KeyA"], ["right", "Move right", "KeyD"],
  ["attack", "Attack", "Space"], ["sprint", "Sprint", "ShiftLeft"], ["reload", "Reload", "KeyR"], ["interact", "Interact", "KeyF"],
  ["throw", "Throw gadget", "KeyG"], ["ultimate", "Ultimate", "KeyQ"], ["signature", "Signature", "KeyE"], ["swapult", "Swap ultimate", "Tab"],
  ["emote", "Emote wheel", "KeyT"], ["book", "Book", "KeyB"]
];
var keyBinds = {};
(function () {
  try { var o = JSON.parse(localStorage.getItem("warroom_keys") || "{}"); if (o && typeof o === "object") keyBinds = o; } catch (e) {}
})();
function keyDefault(a) { for (var i = 0; i < KEY_ACTIONS.length; i++) if (KEY_ACTIONS[i][0] === a) return KEY_ACTIONS[i][2]; return null; }
function keyFor(a) { return keyBinds[a] || keyDefault(a); }
function saveKeys() { try { localStorage.setItem("warroom_keys", JSON.stringify(keyBinds)); } catch (e) {} }
function keyName(code) {
  if (!code) return "-";
  return code.replace(/^Key/, "").replace(/^Digit/, "").replace(/^Numpad/, "Num ").replace("ShiftLeft", "Shift").replace("ShiftRight", "R-Shift")
             .replace("ControlLeft", "Ctrl").replace("ControlRight", "R-Ctrl").replace("AltLeft", "Alt").replace("Space", "Space").replace("Arrow", "");
}
// physical key -> the default key the game understands
function translateCode(code) {
  if (/^Arrow/.test(code) || code === "Escape" || code === "Enter" || code === "NumpadEnter" || code === "F11" || code === "KeyP") return code;
  var dflt = null, owner = null;
  for (var i = 0; i < KEY_ACTIONS.length; i++) {
    var a = KEY_ACTIONS[i];
    if (keyFor(a[0]) === code) { dflt = a[2]; break; }
    if (code === "ShiftRight" && a[0] === "sprint" && keyFor("sprint") === "ShiftLeft") return code;
  }
  if (dflt) return dflt;
  for (var j = 0; j < KEY_ACTIONS.length; j++) if (KEY_ACTIONS[j][2] === code && keyFor(KEY_ACTIONS[j][0]) !== code) owner = KEY_ACTIONS[j][0];
  return owner ? null : code;             // a default key whose action moved elsewhere does nothing
}
var keyCapture = null;     // action waiting for a key
document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown, prevUp = document.onkeyup;
  var wrap = function (event, fn) {
    event = event || window.event;
    if (event.target && event.target.tagName === "INPUT") return fn(event);
    var c = translateCode(event.code);
    if (c === null) return;
    if (c === event.code) return fn(event);
    var ev = { code: c, key: event.key, repeat: event.repeat, target: event.target, ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey,
               preventDefault: function () { if (event.preventDefault) event.preventDefault(); }, stopPropagation: function () {} };
    return fn(ev);
  };
  document.onkeydown = function (event) {
    event = event || window.event;
    if (keyCapture) {
      if (event.preventDefault) event.preventDefault();
      if (event.code !== "Escape") {
        var a = keyCapture, old = keyFor(a);
        for (var i = 0; i < KEY_ACTIONS.length; i++) if (KEY_ACTIONS[i][0] !== a && keyFor(KEY_ACTIONS[i][0]) === event.code) keyBinds[KEY_ACTIONS[i][0]] = old;   // swap on conflict
        keyBinds[a] = event.code;
        for (var k in keyBinds) if (keyBinds[k] === keyDefault(k)) delete keyBinds[k];
        saveKeys(); playSfx("card_pick");
      }
      keyCapture = null;
      return;
    }
    return wrap(event, prevDown);
  };
  document.onkeyup = function (event) { return wrap(event, prevUp || function () {}); };
});

// ---------------------------------------------------------------------
// colour assist (daltonize)
// ---------------------------------------------------------------------
settings.colorAssist = "off";
settings.touch = "auto";
(function () { try { var o = JSON.parse(localStorage.getItem("warroom_access") || "{}"); if (o.colorAssist) settings.colorAssist = o.colorAssist; if (o.touch) settings.touch = o.touch; } catch (e) {} })();
function saveAccess() { try { localStorage.setItem("warroom_access", JSON.stringify({ colorAssist: settings.colorAssist, touch: settings.touch })); } catch (e) {} }
var CB_SIM = {
  prot: [[0.567, 0.433, 0], [0.558, 0.442, 0], [0, 0.242, 0.758]],
  deut: [[0.625, 0.375, 0], [0.7, 0.3, 0], [0, 0.3, 0.7]],
  trit: [[0.95, 0.05, 0], [0, 0.433, 0.567], [0, 0.475, 0.525]]
};
var CB_NAMES = { off: "Off", prot: "Protanopia (red-weak)", deut: "Deuteranopia (green-weak)", trit: "Tritanopia (blue-weak)" };
function daltonMatrix(kind) {
  var S = CB_SIM[kind], E = [[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]], M = [];
  for (var r = 0; r < 3; r++) {
    M.push([]);
    for (var c = 0; c < 3; c++) {
      var v = r === c ? 1 : 0;
      for (var k = 0; k < 3; k++) v += E[r][k] * ((k === c ? 1 : 0) - S[k][c]);
      M[r].push(+v.toFixed(4));
    }
  }
  return M;
}
function applyColorAssist() {
  if (typeof document === "undefined" || !document.createElementNS || !canvas || !canvas.style) return;
  var kind = settings.colorAssist;
  if (!CB_SIM[kind]) { canvas.style.filter = ""; return; }
  var svg = document.getElementById("wrCbSvg");
  if (!svg) {
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("id", "wrCbSvg"); svg.setAttribute("width", "0"); svg.setAttribute("height", "0");
    svg.style.position = "absolute";
    document.body.appendChild(svg);
  }
  var M = daltonMatrix(kind), vals = [];
  for (var r = 0; r < 3; r++) vals.push(M[r][0], M[r][1], M[r][2], 0, 0);
  vals.push(0, 0, 0, 1, 0);
  svg.innerHTML = '<filter id="wrCb" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="' + vals.join(" ") + '"/></filter>';
  canvas.style.filter = "url(#wrCb)";
}
document.addEventListener("DOMContentLoaded", function () { setTimeout(applyColorAssist, 100); });

// ---------------------------------------------------------------------
// touch controls
// ---------------------------------------------------------------------
var touch = { used: false, move: null, aim: null, firing: false, ids: {}, sprint: false };
function touchCapable() { return typeof window !== "undefined" && (("ontouchstart" in window) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0)); }
function touchOn() { return settings.touch === "on" || (settings.touch === "auto" && touch.used && touchCapable()); }
var TOUCH_BTNS = [
  { id: "interact", x: 604, y: 312, r: 20, label: "F" }, { id: "reload", x: 604, y: 262, r: 17, label: "R" },
  { id: "throw", x: 562, y: 286, r: 17, label: "G" }, { id: "signature", x: 604, y: 214, r: 17, label: "E" },
  { id: "ultimate", x: 562, y: 238, r: 17, label: "Q" }, { id: "swap", x: 520, y: 268, r: 15, label: "⇄" },
  { id: "sprint", x: 36, y: 300, r: 17, label: "»" }, { id: "emote", x: 36, y: 252, r: 15, label: "☺" },
  { id: "pause", x: 616, y: 126, r: 14, label: "II" }
];
function touchPlayState() { return (gameState === "encounter" || gameState === "exitReady" || gameState === "doors" || gameState === "versus") && !paused && !(gameState === "versus" && vs && vs.phase === "lobby" && false); }
function touchButton(id) {
  if (gameState === "versus" && vs) {
    if (id === "reload") vsKeyEdges.reload++; else if (id === "throw") vsKeyEdges.nade++; else if (id === "swap") vsKeyEdges.swap++;
    else if (id === "emote") openWheel("touch"); else if (id === "pause") leaveVersus();
    return;
  }
  if (id === "interact") {
    if (gameState === "doors" && typeof hallChoose === "function" && doorsInteractive && !hall.walk) {
      var best = -1, bd = 70;
      for (var j = 0; j < doorSlots.length; j++) { var dd = Math.abs(hallDoorCX(j) - hall.x); if (dd < bd) { bd = dd; best = j; } }
      if (best >= 0) hallChoose(best);
    } else if (typeof interact === "function") interact();
  } else if (id === "reload") startReload();
  else if (id === "throw") useGadget();
  else if (id === "signature") useSignature();
  else if (id === "ultimate") useUltimate();
  else if (id === "swap") cycleWeapon(1);
  else if (id === "sprint") { touch.sprint = !touch.sprint; shiftHeld = touch.sprint; }
  else if (id === "emote") openWheel("touch");
  else if (id === "pause") { if (isPausable()) pauseToMenu(); }
}
function touchPoint(t) { var r = canvas.getBoundingClientRect(); return { x: (t.clientX - r.left) * (CANVAS_W / r.width), y: (t.clientY - r.top) * (CANVAS_H / r.height) }; }
function touchStart(id, p) {
  // the emote wheel takes the tap
  if (wheel.open && wheel.src === "touch") {
    var dx = p.x - wheel.cx, dy = p.y - wheel.cy;
    wheel.sel = dx * dx + dy * dy > 26 * 26 ? wheelPick(dx / 100, dy / 100) : -1;
    closeWheel(true); return;
  }
  for (var i = 0; i < TOUCH_BTNS.length; i++) { var b = TOUCH_BTNS[i]; if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 6) { touchButton(b.id); touch.ids[id] = "btn"; b.pressT = 6; return; } }
  if (p.x < CANVAS_W * 0.45 && !touch.move) { touch.move = { id: id, ox: p.x, oy: p.y, x: p.x, y: p.y }; touch.ids[id] = "move"; return; }
  if (p.x >= CANVAS_W * 0.45 && !touch.aim) { touch.aim = { id: id, ox: p.x, oy: p.y, x: p.x, y: p.y }; touch.ids[id] = "aim"; }
}
function touchMove(id, p) {
  if (touch.move && touch.move.id === id) { touch.move.x = p.x; touch.move.y = p.y; }
  if (touch.aim && touch.aim.id === id) { touch.aim.x = p.x; touch.aim.y = p.y; }
}
function touchEnd(id) {
  var k = touch.ids[id]; delete touch.ids[id];
  if (k === "move") { touch.move = null; playerKeys.left = playerKeys.right = playerKeys.up = playerKeys.down = false; }
  if (k === "aim") { touch.aim = null; if (touch.firing) { touch.firing = false; spaceHeld = false; } if (typeof pad !== "undefined") pad.aim = false; }
}
PRE_FRAME.push(function () {
  if (!touchOn() || !touchPlayState()) return;
  if (touch.move) {
    var dx = touch.move.x - touch.move.ox, dy = touch.move.y - touch.move.oy, d = Math.hypot(dx, dy);
    if (d > 40) { touch.move.ox = touch.move.x - dx / d * 40; touch.move.oy = touch.move.y - dy / d * 40; }
    var on = d > 8, a = Math.atan2(dy, dx);
    playerKeys.right = on && Math.cos(a) > 0.38; playerKeys.left = on && Math.cos(a) < -0.38;
    playerKeys.down = on && Math.sin(a) > 0.38; playerKeys.up = on && Math.sin(a) < -0.38;
  }
  if (touch.aim) {
    var ax = touch.aim.x - touch.aim.ox, ay = touch.aim.y - touch.aim.oy, ad = Math.hypot(ax, ay);
    if (ad > 6) { pad.aim = true; pad.aimAngle = Math.atan2(ay, ax); mouseActive = false; aimAngle = pad.aimAngle; }
    var fire = ad > 18;
    if (fire && !touch.firing) { touch.firing = true; spaceHeld = true; if (gameState === "encounter" || gameState === "exitReady") useWeapon(); }
    else if (!fire && touch.firing) { touch.firing = false; spaceHeld = false; }
  }
});
var _s37_readInput = readInput;
readInput = function (p) {
  var o = _s37_readInput(p);
  if ((p.src === "kbm" || p.src === "local") && touch.aim && touchOn()) {
    var ax = touch.aim.x - touch.aim.ox, ay = touch.aim.y - touch.aim.oy;
    if (Math.hypot(ax, ay) > 6) o.aim = Math.atan2(ay, ax);
    o.atk = o.atk || touch.firing;
    o.sprint = o.sprint || touch.sprint;
  }
  return o;
};
document.addEventListener("DOMContentLoaded", function () {
  if (!canvas || !canvas.addEventListener) return;
  var opts = { passive: false };
  canvas.addEventListener("touchstart", function (e) {
    touch.used = true;
    if (!touchOn() || !touchPlayState()) return;            // menus: let the tap become a click
    e.preventDefault();
    for (var i = 0; i < e.changedTouches.length; i++) touchStart(e.changedTouches[i].identifier, touchPoint(e.changedTouches[i]));
  }, opts);
  canvas.addEventListener("touchmove", function (e) {
    if (!touchOn() || !touchPlayState()) return;
    e.preventDefault();
    for (var i = 0; i < e.changedTouches.length; i++) touchMove(e.changedTouches[i].identifier, touchPoint(e.changedTouches[i]));
  }, opts);
  var end = function (e) { for (var i = 0; i < e.changedTouches.length; i++) touchEnd(e.changedTouches[i].identifier); };
  canvas.addEventListener("touchend", end); canvas.addEventListener("touchcancel", end);
  try { canvas.style.touchAction = "none"; } catch (x) {}
});
POST_FRAME.push(function () {
  if (!touchOn() || !touchPlayState()) return;
  ctx.save();
  for (var i = 0; i < TOUCH_BTNS.length; i++) {
    var b = TOUCH_BTNS[i];
    if (b.id === "pause" && gameState === "versus") continue;
    var hot = b.pressT > 0 || (b.id === "sprint" && touch.sprint);
    if (b.pressT > 0) b.pressT--;
    ctx.globalAlpha = hot ? 0.85 : 0.42;
    ctx.fillStyle = "rgba(10,12,18,0.9)"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = hot ? "#ffd35a" : "rgba(255,255,255,0.7)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TWO_PI); ctx.stroke();
    ctx.globalAlpha = hot ? 1 : 0.8; ctx.fillStyle = "#ffffff"; ctx.font = ufont(b.r > 16 ? 13 : 11, 800); ctx.textAlign = "center"; ctx.fillText(b.label, b.x, b.y + 4.5);
  }
  [touch.move, touch.aim].forEach(function (s, k) {
    if (!s) return;
    ctx.globalAlpha = 0.35; ctx.strokeStyle = k ? "#ff8a7a" : "#ffffff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.ox, s.oy, 40, 0, TWO_PI); ctx.stroke();
    ctx.globalAlpha = 0.6; ctx.fillStyle = k ? "#ff8a7a" : "#ffffff";
    var dx = s.x - s.ox, dy = s.y - s.oy, d = Math.min(40, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
    ctx.beginPath(); ctx.arc(s.ox + Math.cos(a) * d, s.oy + Math.sin(a) * d, 14, 0, TWO_PI); ctx.fill();
  });
  ctx.restore();
});

// ---------------------------------------------------------------------
// Options: link to the new page; the controls table names the real keys
// ---------------------------------------------------------------------
var _s37_drawOptionsPage = drawOptionsPage;
drawOptionsPage = function () {
  var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
  ctx.fillText = function (t) {
    var a = Array.prototype.slice.call(arguments);
    if (t === "F toggles fullscreen at any time.") return;
    if (t === "Doors") a[0] = "Interact / emotes";
    else if (t === "walk through them (W / click in the hallway)") a[0] = keyName(keyFor("interact")) + "  •  hold " + keyName(keyFor("emote"));
    else if (t === "A") a[0] = "A  •  hold D-pad up";
    else if (t === "G") a[0] = keyName(keyFor("throw"));
    return f.apply(ctx, a);
  };
  try { _s37_drawOptionsPage(); } finally { if (own) ctx.fillText = f; else delete ctx.fillText; }
  drawMenuButton("Remap keys  •  colour assist  •  touch controls", 150, 448, 340, 22, function () { menuPage = "controls"; playSfx("ui_click"); }, "rgba(60,40,80,0.95)", "#d6a8ff");
};
MENU_PAGES.controls = function () {
  titleText("CONTROLS & ACCESSIBILITY", CANVAS_W / 2, 40, 26, { theme: "menu", blur: 14 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { keyCapture = null; menuPage = "options"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  drawPanel(16, 64, 370, 406, 12);
  labelText("KEYBOARD", 30, 84, 12, "#ffd35a", "left", 900);
  labelText("click an action, then press the new key (Esc cancels)", 30, 98, 9, "#9aa0ac", "left", 600);
  for (var i = 0; i < KEY_ACTIONS.length; i++) (function (a, i) {
    var step = Math.min(46, 324 / Math.ceil(KEY_ACTIONS.length / 2)), bh = Math.min(24, Math.floor(step - 18));
    var col = i % 2, row = Math.floor(i / 2), x = 26 + col * 180, y = 108 + row * step;
    var cap = keyCapture === a[0], changed = !!keyBinds[a[0]];
    labelText(a[1], x + 4, y + 12, 10, "#c8ccd4", "left", 700);
    drawMenuButton(cap ? "press a key..." : keyName(keyFor(a[0])), x, y + 17, 168, bh, function () { keyCapture = a[0]; playSfx("ui_click"); },
      cap ? "rgba(60,48,18,0.98)" : "rgba(20,22,30,0.96)", cap ? "#ffd35a" : (changed ? "#d6a8ff" : "rgba(255,255,255,0.25)"));
  })(KEY_ACTIONS[i], i);
  drawMenuButton("Reset to defaults", 26, 438, 168, 24, function () { keyBinds = {}; saveKeys(); playSfx("ui_click"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  labelText("Arrows always move.", 206, 454, 9, "#8a909c", "left", 600);
  drawPanel(396, 64, 228, 406, 12);
  labelText("COLOUR ASSIST", 410, 84, 12, "#ffd35a", "left", 900);
  ["off", "prot", "deut", "trit"].forEach(function (k, j) {
    var on = settings.colorAssist === k;
    drawMenuButton(CB_NAMES[k], 408, 94 + j * 30, 204, 24, function () { settings.colorAssist = k; saveAccess(); applyColorAssist(); playSfx("ui_toggle"); }, on ? "rgba(60,48,18,0.98)" : "rgba(20,22,30,0.96)", on ? "#ffd35a" : "rgba(255,255,255,0.25)");
  });
  // swatches to judge the result
  var sw = ["#eb5757", "#6fcf97", "#56ccf2", "#ffd35a", "#c9b6ff", "#ff9a3c"];
  for (var s = 0; s < sw.length; s++) { ctx.fillStyle = sw[s]; roundRect(ctx, 410 + s * 34, 220, 28, 16, 4); ctx.fill(); }
  labelText("Hazards, health, doors and attack warnings", 410, 248, 8.5, "#9aa0ac", "left", 600);
  labelText("shift into colours you can tell apart.", 410, 260, 8.5, "#9aa0ac", "left", 600);
  labelText("TOUCH CONTROLS", 410, 282, 12, "#ffd35a", "left", 900);
  ["auto", "on", "off"].forEach(function (k, j) {
    var on = settings.touch === k;
    drawMenuButton(k === "auto" ? "Auto (when you touch)" : k === "on" ? "Always on" : "Off", 408, 292 + j * 30, 204, 24, function () { settings.touch = k; saveAccess(); playSfx("ui_toggle"); }, on ? "rgba(60,48,18,0.98)" : "rgba(20,22,30,0.96)", on ? "#ffd35a" : "rgba(255,255,255,0.25)");
  });
  labelText("left: move stick  •  right: aim stick", 410, 398, 8.5, "#9aa0ac", "left", 600);
  labelText("(drag further to fire)  •  buttons for", 410, 410, 8.5, "#9aa0ac", "left", 600);
  labelText("reload, interact, grenade, abilities,", 410, 422, 8.5, "#9aa0ac", "left", 600);
  labelText("swap, sprint, emotes and pause.", 410, 434, 8.5, "#9aa0ac", "left", 600);
};

// ---------------------------------------------------------------------
// Book: the trophy grid sizes itself so 75+ trophies and the detail panel fit
// ---------------------------------------------------------------------
bookTrophies = function () {
  var n = TROPHIES.length, g = 4, y0 = 82, avail = 470 - y0 - 112, cw = 52, cols, rows;
  for (; cw >= 30; cw -= 2) { cols = Math.floor((608 + g) / (cw + g)); rows = Math.ceil(n / cols); if (rows * (cw + g) <= avail) break; }
  var ch = cw, x0 = (CANVAS_W - (cols * cw + (cols - 1) * g)) / 2, ic = cw - 10;
  for (var i = 0; i < n; i++) {
    var t = TROPHIES[i], got = hasTrophy(t.id), x = x0 + (i % cols) * (cw + g), y = y0 + Math.floor(i / cols) * (ch + g);
    var hov = hotspot(x, y, cw, ch, "bt|" + i, "ui_hover");
    if (hov) book.sel = i;
    ctx.fillStyle = got ? "rgba(242,201,76,0.14)" : "rgba(255,255,255,0.04)"; roundRect(ctx, x, y, cw, ch, 7); ctx.fill();
    ctx.strokeStyle = i === book.sel ? "#ffffff" : got ? "#f2c94c" : "#3a3f4d"; ctx.lineWidth = i === book.sel ? 2.5 : 1.2; roundRect(ctx, x, y, cw, ch, 7); ctx.stroke();
    var img = imgCached("ui/trophy_" + t.id + (got ? "" : "_locked") + ".png");
    if (imgReady(img)) ctx.drawImage(img, x + 5, y + 5, ic, ic);
    (function (idx) { menuButtons.push({ x: x, y: y, w: cw, h: ch, key: "bt|" + idx, onClick: function () { book.sel = idx; } }); })(i);
  }
  var T = TROPHIES[Math.min(book.sel, n - 1)], got2 = hasTrophy(T.id);
  var py = y0 + Math.ceil(n / cols) * (ch + g) + 6;
  drawPanel(16, py, 608, 470 - py, 12);
  var big = imgCached("ui/trophy_" + T.id + (got2 ? "_big" : "_locked") + ".png"), bs = Math.min(84, 470 - py - 20);
  if (imgReady(big)) ctx.drawImage(big, 32, py + 10, bs, bs);
  titleText(T.name.toUpperCase(), 134, py + 34, 20, { theme: "menu", blur: 6, align: "left" });
  labelText(T.desc, 134, py + 58, 14, "#e0e0e0", "left", 600);
  var pr = trophyProgress(T);
  if (got2) labelText("ACHIEVED", 134, py + 82, 12, "#6fcf97", "left");
  else if (pr) {
    labelText("PROGRESS  " + pr.have + " / " + pr.goal, 134, py + 82, 12, "#9aa0ac", "left");
    ctx.fillStyle = "#2a2e3a"; ctx.fillRect(270, py + 74, 200, 8); ctx.fillStyle = "#56ccf2"; ctx.fillRect(270, py + 74, 200 * pr.have / pr.goal, 8);
  } else labelText("NOT YET ACHIEVED", 134, py + 82, 12, "#eb5757", "left");
};
