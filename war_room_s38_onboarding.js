// =====================================================================
// WAR ROOM - STEP 38: FIRST LAUNCH + CONTROL SCHEMES
//   * guests and first-time players are offered the tutorial at launch
//     (after the intro); it keeps asking until the tutorial is finished or
//     the player picks "Don't ask again"
//   * before the tutorial: CHOOSE YOUR CONTROLS - every control for each
//     scheme on one screen:
//        Keyboard + mouse   (WASD, mouse aims, left click attacks)
//        Click to move      (left click walks, right click attacks)
//        Keyboard only      (you face the way you move, Space attacks)
//        Controller         (detected automatically; press any button)
//        Touch              (phones / tablets)
//     with a reminder that everything can be changed in Options
//   * the tutorial's instructions are written for the chosen scheme and
//     for your remapped keys; its first step recaps your controls
// =====================================================================

var SCHEMES = ["kbm", "click", "keyboard", "pad", "touch"];
var SCHEME_NAMES = { kbm: "Keyboard + mouse", click: "Click to move", keyboard: "Keyboard only", pad: "Controller", touch: "Touch" };
settings.scheme = null;
(function () { try { var o = JSON.parse(localStorage.getItem("warroom_access") || "{}"); if (o.scheme && SCHEMES.indexOf(o.scheme) >= 0) settings.scheme = o.scheme; } catch (e) {} })();
var _s38_saveAccess = saveAccess;
saveAccess = function () {
  try { var o = JSON.parse(localStorage.getItem("warroom_access") || "{}"); o.colorAssist = settings.colorAssist; o.touch = settings.touch; o.scheme = settings.scheme; localStorage.setItem("warroom_access", JSON.stringify(o)); } catch (e) { _s38_saveAccess(); }
};
function activeScheme() {
  if (settings.scheme) return settings.scheme;
  if (typeof padConnected === "function" && padConnected() && !mouseActive) return "pad";
  if (typeof touchOn === "function" && touchOn()) return "touch";
  return settings.leftClickAttacks === false ? "click" : "kbm";
}
function setScheme(s) {
  settings.scheme = s;
  if (s === "click") settings.leftClickAttacks = false;
  if (s === "kbm" || s === "keyboard") settings.leftClickAttacks = true;
  if (s === "touch") settings.touch = "on"; else if (settings.touch === "on") settings.touch = "auto";
  if (typeof saveSettings === "function") saveSettings();
  saveAccess();
}
// keyboard only: the mouse never takes over aiming
PRE_FRAME.push(function () { if (settings.scheme === "keyboard" && (gameState === "encounter" || gameState === "exitReady" || gameState === "versus")) mouseActive = false; });

// ---------------------------------------------------------------------
// labels for every action in the current scheme
// ---------------------------------------------------------------------
function kn(a) { return typeof keyName === "function" ? keyName(keyFor(a)) : a; }
function moveKeys() { return [kn("up"), kn("left"), kn("down"), kn("right")].join(" "); }
function ctl(action, scheme) {
  var s = scheme || activeScheme();
  var PAD = { move: "the left stick", aim: "the right stick", attack: "RT", sprint: "hold LT", gun: "Y", reload: "X", interact: "A", throw: "B",
              grenade: "B", signature: "LB", ultimate: "RB", swapult: "Back", book: "Back (in menus)", pause: "Start", emote: "hold D-pad up", confirm: "A" };
  var TOUCH = { move: "the left stick", aim: "the right stick", attack: "drag the right stick past its ring", sprint: "the » button", gun: "the ⇄ button",
                reload: "the R button", interact: "the F button", throw: "the G button", grenade: "the G button", signature: "the E button", ultimate: "the Q button",
                swapult: "Tab (keyboard)", book: "the Book button in the menu", pause: "the II button", emote: "the ☺ button", confirm: "Continue" };
  if (s === "pad") return PAD[action] || action;
  if (s === "touch") return TOUCH[action] || action;
  var K = { move: moveKeys() + " (or the arrow keys)", aim: s === "keyboard" ? "the way you move" : "the mouse", sprint: "hold " + kn("sprint"),
            attack: s === "click" ? "right click (or " + kn("attack") + ")" : s === "keyboard" ? kn("attack") : "left click (or " + kn("attack") + ")",
            gun: s === "keyboard" ? "2" : "2 (or roll the mouse wheel)", reload: kn("reload"), interact: kn("interact"), throw: kn("throw"),
            grenade: "3 then " + (s === "click" ? "right click" : s === "keyboard" ? kn("attack") : "click") + ", or tap " + kn("throw"),
            signature: kn("signature"), ultimate: kn("ultimate"), swapult: kn("swapult"), book: kn("book"), pause: "Esc", emote: "hold " + kn("emote"), confirm: "Enter" };
  if (s === "click") K.move = "left click where you want to go (or " + moveKeys() + ")";
  return K[action] || action;
}
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
var CONTROL_ROWS = [["move", "Move"], ["aim", "Aim"], ["attack", "Attack"], ["sprint", "Sprint"], ["gun", "Gun"], ["reload", "Reload"], ["interact", "Interact"],
                    ["grenade", "Grenade"], ["signature", "Signature"], ["ultimate", "Ultimate"], ["swapult", "Swap ultimate"], ["emote", "Emotes"], ["book", "Book"], ["pause", "Pause"]];

// ---------------------------------------------------------------------
// tutorial texts follow the scheme (and remapped keys)
// ---------------------------------------------------------------------
var TUT_TEXT = {
  "MOVE": function () { var s = activeScheme(); return "Move with " + ctl("move") + "." + (s === "kbm" ? " Holding the right mouse button walks toward the cursor too." : "") + " Walk around the yard."; },
  "SPRINT": function () { return cap(ctl("sprint")) + " while moving to sprint. The thin amber bar under your health is stamina - it refills when you stop sprinting."; },
  "AIM AND STRIKE": function () { var s = activeScheme(); return (s === "keyboard" ? "You always face the way you move." : "Aim with " + ctl("aim") + ".") + " " + cap(ctl("attack")) + " swings your blade. Hit the training dummy 3 times."; },
  "GUN": function () { return "Press " + ctl("gun") + " for your gun, then shoot the dummy 3 times. Hold " + ctl("attack").replace(/^drag /, "") + " to keep firing."; },
  "RELOAD": function () { return "Your gun never reloads by itself. When it clicks empty, press " + ctl("reload") + ". Press it now."; },
  "GRENADES": function () { var s = activeScheme(); return "Your third slot holds a gadget. " + (s === "pad" ? "Press B to throw a grenade." : s === "touch" ? "Tap the G button to throw a grenade." : "Press " + ctl("grenade") + " to throw without switching.") + " Throw one now."; },
  "TERRAIN": function () { return "Hazards: green POISON hurts over time, orange FIRE burns, blue ICE slows you. Step onto the ice to feel it. (The Book, " + ctl("book") + ", explains every hazard.)"; },
  "ENEMY: BLOATER": function () { return "Bloaters explode when they get close. Switch to your gun (" + ctl("gun") + ") and shoot it from range."; },
  "SIGNATURE MOVE": function () { var g = SIGS[settings.character]; return "Every fighter has a signature move. Press " + ctl("signature") + " for " + g.name + ": " + g.desc; },
  "ULTIMATE": function () { return "Your ultimate charges from damage and XP. It is ready now - press " + ctl("ultimate") + " to unleash it on these three!"; },
  "INTERACT": function () { return "Press " + ctl("interact") + " to interact. Treasure rooms hold a locked chest: press " + ctl("interact") + " next to it to pick the lock - 20 seconds, three pins, and one miss snaps the pick. You cannot attack in power-up rooms."; },
  "ULTIMATES": function () { return "Ranks 2, 4, 7 and 10 each unlock an ultimate - pick one of three, from six in total. They charge from damage and XP; " + ctl("ultimate") + " fires the selected one and " + ctl("swapult") + " cycles between yours."; },
  "MORE TO PLAY": function () { return "Daily Challenge: one shared run a day with a leaderboard. Survival: endless waves. Together: duel or co-op with a friend. Creator: build your own rooms. The Book (" + ctl("book") + ") explains every enemy, hazard and trophy."; }
};
(function () {
  for (var i = 0; i < TUT_STEPS.length; i++) { var f = TUT_TEXT[TUT_STEPS[i].title]; if (f) TUT_STEPS[i].textFn = f; }
  // the first step recaps the chosen controls
  TUT_STEPS.unshift({ title: "YOUR CONTROLS", info: true,
    textFn: function () { var s = activeScheme(); return "You chose " + SCHEME_NAMES[s] + ". Move: " + ctl("move") + ". Aim: " + ctl("aim") + ". Attack: " + ctl("attack") + ". Change this any time in Options > Controls & accessibility, where every key can be remapped. Press " + ctl("confirm") + " to begin."; },
    setup: function (s) { s.go = false; tutInfoAck = false; }, check: function () { return tutInfoAck; } });
})();
// info steps: "Enter" in the prompt follows the scheme
var _s38_drawTutorialPanel = drawTutorialPanel;
drawTutorialPanel = function () {
  var o = drawMenuButton;
  drawMenuButton = function (label) { var a = Array.prototype.slice.call(arguments); if (label === "Continue  (Enter)") a[0] = "Continue  (" + ctl("confirm") + ")"; return o.apply(this, a); };
  var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
  ctx.fillText = function (t) { var a = Array.prototype.slice.call(arguments); if (t === "N skips this step  -  Esc pauses") a[0] = activeScheme() === "pad" ? "Start pauses" : activeScheme() === "touch" ? "II pauses" : "N skips this step  -  Esc pauses"; return f.apply(ctx, a); };
  try { _s38_drawTutorialPanel(); } finally { drawMenuButton = o; if (own) ctx.fillText = f; else delete ctx.fillText; }
};
var _s38_tutorialComplete = tutorialComplete;
tutorialComplete = function () { profile.stats.tutorialDone = 1; profileChanged(); return _s38_tutorialComplete.apply(this, arguments); };

// ---------------------------------------------------------------------
// launch prompt
// ---------------------------------------------------------------------
var welcomeChecked = false;
function needsTutorial() { return !(profile.stats.tutorialDone || profile.stats.tutorialDismissed); }
PRE_FRAME.push(function () {
  if (welcomeChecked || !introChecked || gameState !== "menu" || menuPage !== "main" || paused) return;
  if (typeof transitionActive === "function" && transitionActive()) return;
  welcomeChecked = true;
  if (needsTutorial()) { menuPage = "welcome"; playSfx("toast"); }
});
// a fresh account / sign-in asks again if that profile has not done the tutorial
var _s38_finishLogin = finishLogin;
finishLogin = function () { var r = _s38_finishLogin.apply(this, arguments); welcomeChecked = false; return r; };

MENU_PAGES.welcome = function () {
  titleText("WELCOME, RECRUIT", CANVAS_W / 2, 92, 34, { theme: "menu", blur: 16 });
  drawPanel(110, 120, 420, 250, 14);
  labelText(currentAccount ? "First time in the War Room, " + currentAccount + "?" : "First time in the War Room?", CANVAS_W / 2, 150, 15, "#ffffff", "center", 800);
  ctx.save(); ctx.font = ufont(12, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "center";
  wrapText("The tutorial takes about five minutes: pick how you want to play, learn every control, meet four enemy types and find out how the doors, levels and saves work. You cannot die in it.", CANVAS_W / 2, 176, 360, 16);
  ctx.restore();
  var pad = typeof padConnected === "function" && padConnected();
  labelText(pad ? "Controller detected - you can use it right away." : "Plugging in a controller? Press any button on it.", CANVAS_W / 2, 252, 11, pad ? "#8ae0b0" : "#9aa0ac", "center", 700);
  drawMenuButton("Start the tutorial", 170, 270, 300, 40, function () { menuPage = "controlpick"; controlPick.after = "tutorial"; playSfx("card_pick"); }, "rgba(46,110,70,0.95)", "#8ae0b0");
  drawMenuButton("Skip for now", 170, 318, 145, 28, function () { menuPage = "main"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  drawMenuButton("Don't ask again", 325, 318, 145, 28, function () { profile.stats.tutorialDismissed = 1; profileChanged(); menuPage = "main"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  labelText("You can start it later from Training.", CANVAS_W / 2, 362, 10, "#8a909c", "center", 600);
};

// ---------------------------------------------------------------------
// CHOOSE YOUR CONTROLS
// ---------------------------------------------------------------------
var controlPick = { sel: null, after: null, prevBtn: false };
function schemesOffered() {
  var out = ["kbm", "click", "keyboard", "pad"];
  if (typeof touchCapable === "function" && touchCapable()) out.push("touch");
  return out;
}
PRE_FRAME.push(function () {
  if (!(gameState === "menu" && menuPage === "controlpick")) return;
  if (!controlPick.sel) controlPick.sel = settings.scheme || (typeof padConnected === "function" && padConnected() ? "pad" : (typeof touch !== "undefined" && touch.used ? "touch" : "kbm"));
  var g = typeof readPad === "function" ? readPad() : null;
  var any = false;
  if (g) for (var i = 0; i < g.buttons.length; i++) if (btnDown(g, i)) any = true;
  if (any && !controlPick.prevBtn && controlPick.sel !== "pad") { controlPick.sel = "pad"; playSfx("ui_hover"); }
  controlPick.prevBtn = any;
});
function padName() {
  var g = typeof readPad === "function" ? readPad() : null;
  if (!g) return null;
  var id = String(g.id || "");
  if (/xbox|xinput|045e/i.test(id)) return "Xbox controller";
  if (/054c|playstation|dualsense|dualshock/i.test(id)) return "PlayStation controller";
  if (/057e|switch|pro controller/i.test(id)) return "Switch Pro controller";
  return "Controller";
}
MENU_PAGES.controlpick = function () {
  var offered = schemesOffered(), pad = typeof padConnected === "function" && padConnected();
  titleText("CHOOSE YOUR CONTROLS", CANVAS_W / 2, 40, 28, { theme: "menu", blur: 14 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = controlPick.after === "tutorial" ? "welcome" : "controls"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  labelText(pad ? padName() + " detected." : "No controller found - plug one in and press any button to use it.", CANVAS_W / 2, 60, 11, pad ? "#8ae0b0" : "#9aa0ac", "center", 700);
  var n = offered.length, gap = 6, w = (608 - gap * (n - 1)) / n;
  for (var i = 0; i < n; i++) (function (s, x) {
    var on = controlPick.sel === s, dis = s === "pad" && !pad;
    drawMenuButton(SCHEME_NAMES[s], x, 70, w, 30, function () { controlPick.sel = s; playSfx("ui_click"); }, on ? "rgba(60,48,18,0.98)" : "rgba(30,34,46,0.95)", on ? "#ffd35a" : (dis ? "rgba(120,120,130,0.5)" : "#9aa0ac"));
  })(offered[i], 16 + i * (w + gap));
  var s = controlPick.sel || "kbm";
  drawPanel(16, 108, 608, 302, 12);
  labelText(SCHEME_NAMES[s].toUpperCase(), 32, 130, 14, "#ffd35a", "left", 900);
  var blurb = { kbm: "The classic: keys move, the mouse aims, left click attacks.", click: "Point and click: left click where you want to go, right click attacks.", keyboard: "No mouse needed: you face the way you move.",
                pad: pad ? "Sticks to move and aim, triggers to sprint and attack." : "Connect a controller (USB or Bluetooth) and press any button on it.", touch: "On-screen sticks and buttons for phones and tablets." }[s];
  labelText(blurb, 32, 146, 10.5, "#c8ccd4", "left", 600);
  for (var r = 0; r < CONTROL_ROWS.length; r++) {
    var col = r < 7 ? 0 : 1, row = r % 7, x = 32 + col * 300, y = 172 + row * 32;
    labelText(CONTROL_ROWS[r][1], x, y, 10, "#9aa0ac", "left", 800);
    labelText(cap(ctl(CONTROL_ROWS[r][0], s)), x, y + 14, 11.5, "#ffffff", "left", 700);
  }
  labelText("You can change your controls - and remap every key - any time in Options > Controls & accessibility.", CANVAS_W / 2, 426, 10.5, "#d6a8ff", "center", 700);
  var ready = s !== "pad" || pad;
  drawMenuButton(controlPick.after === "tutorial" ? (ready ? "Use these and start the tutorial" : "Waiting for a controller...") : (ready ? "Use these controls" : "Waiting for a controller..."), 170, 438, 300, 32, function () {
    if (!ready) { playSfx("ui_error"); return; }
    setScheme(s);
    var after = controlPick.after; controlPick.after = null;
    if (after === "tutorial") startTutorial(); else menuPage = "controls";
    playSfx("card_pick");
  }, ready ? "rgba(46,110,70,0.95)" : "rgba(40,44,56,0.95)", ready ? "#8ae0b0" : "#6b7280");
};
// Controls & accessibility page: a scheme button
var _s38_controlsPage = MENU_PAGES.controls;
MENU_PAGES.controls = function () {
  var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
  ctx.fillText = function (t) {
    if (t === "Arrows always move.") return;                     // the Scheme button sits there now
    var a = Array.prototype.slice.call(arguments);
    if (t === "click an action, then press the new key (Esc cancels)") a[0] = "click an action, then press a key (Esc cancels)  •  arrows always move";
    return f.apply(ctx, a);
  };
  try { _s38_controlsPage(); } finally { if (own) ctx.fillText = f; else delete ctx.fillText; }
  drawMenuButton("Scheme: " + SCHEME_NAMES[activeScheme()], 206, 438, 172, 24, function () { controlPick.sel = activeScheme(); controlPick.after = null; menuPage = "controlpick"; playSfx("ui_click"); }, "rgba(60,40,80,0.95)", "#d6a8ff");
};
// the Training page's tutorial button also lets you pick controls first
var _s38_startTutorial = startTutorial;
startTutorial = function () {
  if (gameState === "menu" && menuPage === "training" && !settings.scheme) { controlPick.after = "tutorial"; menuPage = "controlpick"; return; }
  return _s38_startTutorial.apply(this, arguments);
};
// touch: tapping on-canvas buttons (Continue, practice panel) works in rooms too
if (typeof touchStart === "function") {
  var _s38_touchStart = touchStart;
  touchStart = function (id, p) {
    for (var i = 0; i < menuButtons.length; i++) { var b = menuButtons[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.onClick(); touch.ids[id] = "btn"; return; } }
    return _s38_touchStart(id, p);
  };
}
