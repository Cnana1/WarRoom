// =====================================================================
// WAR ROOM - STEP 55: CREATOR - PLACE vs MOVE, ENEMY TYPES, PLAY-TEST FLOW
//   Place vs Move
//     * PLACE only ever places.  Clicking on an object no longer picks it
//       up (that grabbed things you meant to put next to them); it tells
//       you to switch to Move instead.  The ghost is always shown - green
//       where it fits, red with the reason where it doesn't.
//     * MOVE only ever moves: the thing under the cursor is outlined before
//       you press; markers (you, key, exit, enemies) win over objects so a
//       marker on a rug can still be grabbed; empty clicks do nothing.
//     * both tools snap the same way, and a drop on a bad spot snaps back
//   Enemy types
//     * "Enemy types" opens a picker: tick the kinds of enemies you want.
//       Random markers then only become those kinds (none ticked = the
//       difficulty's usual mix).  The palette still places a specific kind.
//   Play-testing
//     * an END TEST button (and Esc > End test) during every play test
//     * dying in a play test opens TEST OVER: Retry, Back to the editor,
//       Save the map, or Exit to the main menu
//     * Exit in the editor goes to the main menu
// =====================================================================

// ---------------------------------------------------------------------
// Place vs Move
// ---------------------------------------------------------------------
var _s55_edPointer = edPointer;
edPointer = function (type, x, y, button) {
  if (!ed) return;
  if (ed.poolOpen) { if (type === "down" && y >= 118) { ed.poolOpen = false; playSfx("ui_back"); } return; }
  if (type !== "down" || y < 118 || button === 2) return _s55_edPointer.apply(this, arguments);
  var M = ed.map;
  if (ed.tool === "place") {
    ed.down = true;
    var p = crProp(ed.sel); if (!p) return;
    if (M.props.length >= CR.maxProps) { edSay(CR.maxProps + " objects is the limit."); playSfx("ui_error"); return; }
    var pos = crPropPos(p.id, x, y), bad = crPlaceProblem(M, p.id, pos[0], pos[1], -1);
    if (bad) {
      var hit = edPropAt(x, y);
      edSay(hit >= 0 ? "Something is already there - use Move (2) to move it, or Erase (3)." : bad);
      playSfx("ui_error");
      ed.paint = { k: p.id };
      return;
    }
    edPush(); M.props.push({ k: p.id, x: pos[0], y: pos[1] }); edChanged(); playSfx("ui_click", { vol: 0.5 });
    ed.paint = { k: p.id };
    return;
  }
  if (ed.tool === "move") {
    ed.down = true;
    var mk = edMarkerAt(x, y);
    if (mk) { edPush(); ed.drag = { marker: mk, orig: mk.kind === "enemy" ? M.enemies[mk.i].slice() : null }; return; }
    var i = edPropAt(x, y);
    if (i >= 0) { edStartPropDrag(i, x, y); return; }
    return;
  }
  return _s55_edPointer.apply(this, arguments);
};
function edHoverTarget(x, y) {
  if (!ed || y < 118) return null;
  var mk = edMarkerAt(x, y); if (mk) return { marker: mk };
  var i = edPropAt(x, y); if (i >= 0) return { prop: i };
  return null;
}
var _s55_creatorHandler = STATE_HANDLERS.creator;
STATE_HANDLERS.creator = function () {
  if (!ed) return _s55_creatorHandler.apply(this, arguments);
  // place: always show the ghost (green / red), never "pick it up"
  var realAt = edPropAt;
  if (ed.tool === "place" || ed.poolOpen) edPropAt = function () { return -1; };
  try { _s55_creatorHandler.apply(this, arguments); } finally { edPropAt = realAt; }
  // move: outline what would be grabbed
  if (ed.tool === "move" && !ed.drag && mouseActive && !ed.poolOpen) {
    var h = edHoverTarget(mouseX, mouseY);
    if (h) {
      ctx.save(); ctx.strokeStyle = "#ffd35a"; ctx.lineWidth = 2; ctx.setLineDash([5, 3]);
      if (h.prop !== undefined) { var o = ed.map.props[h.prop], p = crProp(o.k); ctx.strokeRect(o.x + p.ox, o.y + p.oy, p.w, p.h); }
      else { var m = h.marker, c = m.kind === "spawn" ? ed.map.spawn : m.kind === "key" ? ed.map.key : m.kind === "exit" ? [ed.map.exitX, 135] : ed.map.enemies[m.i]; ctx.beginPath(); ctx.arc(c[0], c[1], 16, 0, TWO_PI); ctx.stroke(); }
      ctx.restore();
      labelText("drag to move", mouseX, Math.max(130, mouseY - 22), 9, "#ffe08a", "center", 800);
    }
  }
  if (ed.poolOpen) drawEnemyPool();
};

// ---------------------------------------------------------------------
// enemy types picker
// ---------------------------------------------------------------------
function mapPool(M) { return (M && Array.isArray(M.pool) ? M.pool : []).filter(function (t) { return CR_ENEMIES.indexOf(t) >= 0; }); }
function drawEnemyPool() {
  var M = ed.map, pool = mapPool(M), x = 40, y = 128, w = 560, h = 300;
  ctx.save(); ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 118, CANVAS_W, CANVAS_H - 118);
  ctx.fillStyle = "rgba(10,12,18,0.97)"; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = "#ff8a7a"; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, h, 12); ctx.stroke(); ctx.restore();
  labelText("ENEMY TYPES FOR THIS MAP", x + 16, y + 22, 13, "#ff8a7a", "left", 900);
  labelText(pool.length ? "Random enemies (?) will be one of the " + pool.length + " ticked kinds." : "Nothing ticked: random enemies use the difficulty's usual mix.", x + 16, y + 40, 10, "#c8ccd4", "left", 600);
  var cols = 5, cw = 104, ch = 44;
  for (var i = 0; i < CR_ENEMIES.length; i++) (function (t, i) {
    var on = pool.indexOf(t) >= 0, bx = x + 16 + (i % cols) * (cw + 4), by = y + 52 + Math.floor(i / cols) * (ch + 4);
    drawMenuButton("", bx, by, cw, ch, function () {
      edPush(); var P = mapPool(ed.map), k = P.indexOf(t);
      if (k >= 0) P.splice(k, 1); else P.push(t);
      ed.map.pool = P; ed.dirty = true; playSfx("ui_toggle");
    }, on ? "rgba(70,30,26,0.98)" : "rgba(20,22,30,0.96)", on ? "#ff8a7a" : "rgba(255,255,255,0.18)");
    ctx.save(); ctx.beginPath(); ctx.rect(bx + 2, by + 2, 40, ch - 4); ctx.clip(); if (typeof drawEnemyIcon === "function") drawEnemyIcon(t, bx + 22, by + 30, 36, 2); ctx.restore();
    labelText(crEnemyName(t), bx + 70, by + 20, 9, on ? "#ffd0c8" : "#c8ccd4", "center", 800);
    labelText(on ? "✔ in" : "off", bx + 70, by + 34, 8.5, on ? "#8ae0b0" : "#6b7280", "center", 800);
  })(CR_ENEMIES[i], i);
  drawMenuButton("Tick all", x + 16, y + h - 34, 90, 24, function () { edPush(); ed.map.pool = CR_ENEMIES.slice(); ed.dirty = true; }, "rgba(30,34,46,0.95)", "#c8ccd4");
  drawMenuButton("Clear (usual mix)", x + 112, y + h - 34, 130, 24, function () { edPush(); ed.map.pool = []; ed.dirty = true; }, "rgba(30,34,46,0.95)", "#c8ccd4");
  drawMenuButton("Done", x + w - 106, y + h - 34, 90, 24, function () { ed.poolOpen = false; playSfx("ui_click"); }, "rgba(46,110,70,0.95)", "#8ae0b0");
}
// a toolbar button for it (Enemies tool)
var _s55_drawEditorToolbar = drawEditorToolbar;
drawEditorToolbar = function () {
  _s55_drawEditorToolbar.apply(this, arguments);
  if (ed.tool !== "enemy") return;
  var n = mapPool(ed.map).length;
  drawMenuButton(n ? "Enemy types: " + n : "Enemy types...", 306, 91, 120, 15, function () { ed.poolOpen = !ed.poolOpen; playSfx("ui_click"); }, "rgba(60,30,30,0.95)", "#ff8a7a");
};
// random markers draw from the pool
var _s55_crPlan = crPlan;
crPlan = function (map, lv) {
  var pool = mapPool(map);
  if (!pool.length || !map || map.v !== 2) return _s55_crPlan.apply(this, arguments);
  var copy = JSON.parse(JSON.stringify(map));
  copy.enemies = copy.enemies.map(function (e) { return e[2] ? e : [e[0], e[1], pool[Math.floor(Math.random() * pool.length)]]; });
  return _s55_crPlan.call(this, copy, lv);
};
// "?" markers say what they may become
var _s55_edEnemyMarker = edEnemyMarker;
edEnemyMarker = function (e, ok, n) {
  _s55_edEnemyMarker.apply(this, arguments);
  if (!e[2] && ed && mapPool(ed.map).length && mouseActive && Math.hypot(mouseX - e[0], mouseY - e[1]) < 16)
    labelText("random: " + mapPool(ed.map).map(crEnemyName).slice(0, 4).join(", ") + (mapPool(ed.map).length > 4 ? "..." : ""), e[0], e[1] - 20, 8.5, "#ffd0c8", "center", 800);
};

// ---------------------------------------------------------------------
// play-test flow
// ---------------------------------------------------------------------
function ptActive() { return typeof customPlay !== "undefined" && customPlay && gameMode === "practice"; }
function endPlayTest() {
  var cp = customPlay;
  if (!cp) return;
  if (cp.back === "editor" && ed) { endTraining("creator"); return; }      // step 36 sends it back to the editor
  endTraining("creator");
}
var _s55_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () {
  var r = _s55_drawPlayerHUD.apply(this, arguments);
  if (ptActive() && (gameState === "encounter" || gameState === "exitReady"))
    drawMenuButton(customPlay.back === "editor" ? "End test" : "Leave map", CANVAS_W - 94, CANVAS_H - 30, 86, 22, function () { endPlayTest(); playSfx("ui_back"); }, "rgba(90,30,30,0.95)", "#ff8a7a");
  return r;
};
// pause menu: the quit button ends the test instead of throwing the map away
var _s55_quitToMainMenu = quitToMainMenu;
quitToMainMenu = function () { if (ptActive() && customPlay.back === "editor" && ed) { paused = false; pausedState = null; endPlayTest(); return; } return _s55_quitToMainMenu.apply(this, arguments); };
var _s55_drawMenuButton = drawMenuButton;
drawMenuButton = function (label) {
  if (label === "Quit to Main Menu" && paused && ptActive() && customPlay.back === "editor" && ed) { var a = Array.prototype.slice.call(arguments); a[0] = "End test - back to the editor"; return _s55_drawMenuButton.apply(this, a); }
  return _s55_drawMenuButton.apply(this, arguments);
};
// dying ends on TEST OVER
var _s55_startGhostSequence = startGhostSequence;
startGhostSequence = function (kind) {
  if (ptActive()) { gameState = "ptOver"; ptOverT = 0; playerDead = true; clearPointerInput(); return; }
  return _s55_startGhostSequence.apply(this, arguments);
};
var ptOverT = 0;
if (typeof MENU_STATES !== "undefined") MENU_STATES.ptOver = 1;
function ptRetry() { playerDead = false; practiceRetry(); }
STATE_HANDLERS.ptOver = function () {
  if (!customPlay) { gameState = "menu"; menuPage = "main"; return; }
  ptOverT++;
  drawEncounterScene();
  ctx.save(); ctx.globalAlpha = Math.min(0.7, ptOverT / 20); ctx.fillStyle = "#1a0000"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); ctx.restore();
  drawPanel(150, 120, 340, 250, 14);
  titleText("TEST OVER", CANVAS_W / 2, 162, 30, { blur: 14 });
  labelText("You fell in your own map.", CANVAS_W / 2, 186, 11, "#c8ccd4", "center", 700);
  var fromEd = customPlay.back === "editor" && !!ed;
  drawMenuButton("Retry the test  (Enter)", 190, 202, 260, 30, ptRetry, "rgba(46,110,70,0.95)", "#8ae0b0");
  if (fromEd) {
    drawMenuButton("Back to the editor  (Esc)", 190, 238, 260, 30, function () { endPlayTest(); playSfx("ui_back"); }, "rgba(36,60,90,0.95)", "#56ccf2");
    drawMenuButton("Save the map", 190, 274, 260, 30, function () { if (typeof edSave === "function") edSave(); }, "rgba(60,48,18,0.98)", "#ffd35a");
  } else drawMenuButton("Back to Creator  (Esc)", 190, 238, 260, 30, function () { endPlayTest(); }, "rgba(36,60,90,0.95)", "#56ccf2");
  drawMenuButton("Exit to the main menu", 190, fromEd ? 310 : 274, 260, 30, function () { customPlay = null; customArena = null; if (typeof endTraining === "function") endTraining("training"); gameState = "menu"; menuPage = "main"; }, "rgba(60,30,30,0.95)", "#ff8a7a");
  if (ed && ed.msgT > 0) { ed.msgT--; labelText(ed.msg, CANVAS_W / 2, 360, 10, "#ffe08a", "center", 800); }
};
document.addEventListener("DOMContentLoaded", function () {
  if (canvas && canvas.addEventListener) canvas.addEventListener("click", function (evt) {
    if (gameState !== "ptOver" || evt.button !== 0 || (typeof dialogOpen === "function" && dialogOpen())) return;
    var p = canvasPoint(evt);
    for (var i = 0; i < menuButtons.length; i++) { var b = menuButtons[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.onClick(); return; } }
  });
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (gameState === "ptOver" && !(event.target && event.target.tagName === "INPUT") && !(typeof dialogOpen === "function" && dialogOpen())) {
      if (event.code === "Enter" || event.code === "NumpadEnter") { ptRetry(); return; }
      if (event.code === "Escape") { endPlayTest(); return; }
      return;
    }
    return prev(event);
  };
});
// Exit in the editor -> main menu
edExit = function () {
  var go = function () { ed = null; gameState = "menu"; menuPage = "main"; };
  if (ed.dirty && typeof dialog === "function" && document.body) dialog("Leave without saving?", [], { text: "Leave", danger: true }, function (v, done) { done(); go(); }, "Your changes since the last save will be lost.");
  else go();
};
