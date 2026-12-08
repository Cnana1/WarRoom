// =====================================================================
// WAR ROOM - STEP 36: CREATOR MODE
//   * build your own Trap room on an empty floor (9 biomes) with the same
//     props the campaign uses (crates, sandbags, pillars, pools, trees...)
//   * tools: Place, Move, Erase, Spawn, Key, Exit, Enemy spawns; 10 px grid;
//     right-click erases; Ctrl+Z undo; G toggles the grid
//   * a live reachability check: from your spawn you must be able to walk
//     to the key, the exit and every enemy spawn
//   * Play test it (difficulty 1-8) as a trap room: waves, key, exit
//   * save to your account (share code) or to this browser; browse shared
//     maps and filter them by map name or by creator
// =====================================================================

var CR = { grid: 10, maxProps: 80, maxEnemies: 9 };
var crImgs = {};
function crImg(path) { if (!crImgs[path]) { var im = new Image(); im.src = path; crImgs[path] = im; } return crImgs[path]; }
function crFloor(id) { for (var i = 0; i < CREATOR_FLOORS.length; i++) if (CREATOR_FLOORS[i].id === id) return CREATOR_FLOORS[i]; return CREATOR_FLOORS[0]; }
function crProp(id) { for (var i = 0; i < CREATOR_PROPS.length; i++) if (CREATOR_PROPS[i].id === id) return CREATOR_PROPS[i]; return null; }
function crFloorImg(id) { return crImg("assets/arenas/" + crFloor(id).img); }
function crPropImg(p) { return crImg("assets/creator/" + p.img); }
var THEME_PROPS = {
  outpost: ["crate", "crate_dark", "crate_small", "sandbags", "barrel", "block", "pillar", "pallet"],
  sewer: ["toxic_pool", "toxic_barrel", "grate", "block", "barrel", "crate_dark"],
  ember: ["lava_pool", "rocks", "crystal_fire", "block", "pillar"],
  frost: ["iceblock", "ice_pillar", "snow", "crystal_ice", "pillar"],
  jungle: ["tree", "ruin", "fern", "statue", "rocks"], temple: ["ruin", "statue", "tree", "fern", "pillar"],
  deck: ["cannon", "mast", "crate", "barrel", "crate_small"], metal: ["console", "torpedo_rack", "block", "barrel"],
  spire: ["brazier", "bones", "statue", "rocks", "ruin", "lava_pool"]
};

function newMap(floor) {
  return { v: 1, floor: floor || "outpost", props: [], spawn: [320, 430], key: [320, 260], exitX: 320, enemies: [[60, 170], [580, 170], [60, 440], [580, 440], [320, 160]], level: 3 };
}
function crSolids(map) {
  var out = [];
  for (var i = 0; i < map.props.length; i++) {
    var p = crProp(map.props[i].k);
    if (!p) continue;
    for (var k = 0; k < p.solid.length; k++) { var s = p.solid[k]; out.push([map.props[i].x + s[0], map.props[i].y + s[1], s[2], s[3]]); }
  }
  return out;
}
function rectHitsList(x, y, w, h, list) { for (var i = 0; i < list.length; i++) { var o = list[i]; if (x < o[0] + o[2] && x + w > o[0] && y < o[1] + o[3] && y + h > o[1]) return true; } return false; }

// ---------------------------------------------------------------------
// reachability (8 px grid over the player's foot box)
// ---------------------------------------------------------------------
function crValidate(map) {
  var sol = crSolids(map), F = PLAYER_FEET, G = 8;
  var free = function (cx, cy) { var x = cx - 14, y = cy - 14; return x >= 0 && x <= CANVAS_W - 28 && y >= 130 && y <= CANVAS_H - 28 && !rectHitsList(x + F.ox, y + F.oy, F.w, F.h, sol); };
  var res = { ok: false, msg: "", spawn: true, key: false, exit: false, enemies: [] };
  if (!free(map.spawn[0], map.spawn[1])) { res.spawn = false; res.msg = "Your spawn is inside an object."; return res; }
  var cols = Math.ceil(CANVAS_W / G), rows = Math.ceil(CANVAS_H / G), seen = new Uint8Array(cols * rows), q = [];
  var c0 = Math.round(map.spawn[0] / G), r0 = Math.round(map.spawn[1] / G);
  seen[r0 * cols + c0] = 1; q.push(c0, r0);
  while (q.length) {
    var r = q.pop(), c = q.pop();
    var nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var i = 0; i < 4; i++) {
      var nc = c + nb[i][0], nr = r + nb[i][1];
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || seen[nr * cols + nc]) continue;
      if (!free(nc * G, nr * G)) continue;
      seen[nr * cols + nc] = 1; q.push(nc, nr);
    }
  }
  var reach = function (x, y, rad) {
    for (var dy = -rad; dy <= rad; dy += G) for (var dx = -rad; dx <= rad; dx += G) {
      var cc = Math.round((x + dx) / G), rr = Math.round((y + dy) / G);
      if (cc >= 0 && rr >= 0 && cc < cols && rr < rows && seen[rr * cols + cc]) return true;
    }
    return false;
  };
  res.key = reach(map.key[0], map.key[1], 16);
  var exitBlocked = rectHitsList(map.exitX - 20, 130, 40, 34, sol);
  res.exit = !exitBlocked && reach(map.exitX, 146, 16);
  for (var e = 0; e < map.enemies.length; e++) res.enemies.push(reach(map.enemies[e][0], map.enemies[e][1], 16));
  var badE = res.enemies.filter(function (x) { return !x; }).length;
  if (!res.key) res.msg = "The key can't be reached from your spawn.";
  else if (exitBlocked) res.msg = "Something blocks the exit door.";
  else if (!res.exit) res.msg = "The exit can't be reached from your spawn.";
  else if (map.enemies.length < 2) res.msg = "Place at least 2 enemy spawns.";
  else if (badE) res.msg = badE + " enemy spawn(s) can't reach you.";
  else { res.ok = true; res.msg = "Everything is reachable."; }
  return res;
}

// ---------------------------------------------------------------------
// the editor
// ---------------------------------------------------------------------
var ed = null;
var CR_TOOLS = [["place", "Place"], ["move", "Move"], ["erase", "Erase"], ["spawn", "Spawn"], ["key", "Key"], ["exit", "Exit"], ["enemy", "Enemies"]];
function openEditor(map, meta) {
  ed = { map: map, tool: "place", sel: (THEME_PROPS[map.floor] || ["crate"])[0], drag: null, undo: [], name: meta && meta.name || "", code: meta && meta.code || null,
         local: meta && meta.local || false, dirty: false, grid: true, pal: 0, val: crValidate(map), msg: null, msgT: 0, down: false };
  crFloorImg(map.floor);
  gameState = "creator"; paused = false; clearPointerInput();
}
function edSnap(v) { return Math.round(v / CR.grid) * CR.grid; }
function edPush() { ed.undo.push(JSON.stringify(ed.map)); if (ed.undo.length > 60) ed.undo.shift(); ed.dirty = true; }
function edChanged() { ed.val = crValidate(ed.map); }
function edSay(t) { ed.msg = t; ed.msgT = 90; }
function edPropAt(x, y) {
  for (var i = ed.map.props.length - 1; i >= 0; i--) {
    var o = ed.map.props[i], p = crProp(o.k);
    if (p && x >= o.x + p.ox && x <= o.x + p.ox + p.w && y >= o.y + p.oy && y <= o.y + p.oy + p.h) return i;
  }
  return -1;
}
function edPalette() {
  var first = THEME_PROPS[ed.map.floor] || [];
  var rest = CREATOR_PROPS.map(function (p) { return p.id; }).filter(function (id) { return first.indexOf(id) < 0; });
  return first.concat(rest);
}
function edPointer(type, x, y, button) {
  if (!ed) return;
  if (y < 118) return;                                    // the toolbar lives on the back wall
  var M = ed.map, gx = edSnap(x), gy = edSnap(y);
  if (type === "down") {
    ed.down = true;
    if (button === 2) { var j = edPropAt(x, y); if (j >= 0) { edPush(); M.props.splice(j, 1); edChanged(); } return; }
    if (ed.tool === "place") {
      if (M.props.length >= CR.maxProps) { edSay("80 objects is the limit."); return; }
      var p = crProp(ed.sel);
      if (!p) return;
      edPush(); M.props.push({ k: p.id, x: edSnap(x - p.w / 2 - p.ox), y: edSnap(y - p.h / 2 - p.oy) }); edChanged(); playSfx("ui_click", { vol: 0.5 });
    } else if (ed.tool === "move") {
      var i = edPropAt(x, y);
      if (i >= 0) { edPush(); var o = M.props[i]; ed.drag = { i: i, dx: o.x - x, dy: o.y - y }; }
      else {
        var mk = edMarkerAt(x, y);
        if (mk) { edPush(); ed.drag = { marker: mk }; }
      }
    } else if (ed.tool === "erase") {
      var k = edPropAt(x, y);
      if (k >= 0) { edPush(); M.props.splice(k, 1); edChanged(); playSfx("ui_back", { vol: 0.5 }); }
      else { var e = edEnemyAt(x, y); if (e >= 0) { edPush(); M.enemies.splice(e, 1); edChanged(); } }
    } else if (ed.tool === "spawn") { edPush(); M.spawn = [Math.max(20, Math.min(620, gx)), Math.max(150, Math.min(460, gy))]; edChanged(); }
    else if (ed.tool === "key") { edPush(); M.key = [Math.max(20, Math.min(620, gx)), Math.max(150, Math.min(460, gy))]; edChanged(); }
    else if (ed.tool === "exit") { edPush(); M.exitX = Math.max(60, Math.min(580, gx)); edChanged(); }
    else if (ed.tool === "enemy") {
      var ex = edEnemyAt(x, y);
      if (ex >= 0) { edPush(); M.enemies.splice(ex, 1); }
      else if (M.enemies.length >= CR.maxEnemies) { edSay("9 enemy spawns is the limit."); return; }
      else { edPush(); M.enemies.push([Math.max(20, Math.min(620, gx)), Math.max(150, Math.min(460, gy))]); }
      edChanged();
    }
  } else if (type === "move" && ed.down && ed.drag) {
    if (ed.drag.marker) {
      var m = ed.drag.marker;
      if (m.kind === "spawn") M.spawn = [gx, Math.max(150, gy)];
      else if (m.kind === "key") M.key = [gx, Math.max(150, gy)];
      else if (m.kind === "exit") M.exitX = Math.max(60, Math.min(580, gx));
      else if (m.kind === "enemy") M.enemies[m.i] = [gx, Math.max(150, gy)];
    } else { var d = M.props[ed.drag.i]; if (d) { d.x = edSnap(x + ed.drag.dx); d.y = Math.max(118, edSnap(y + ed.drag.dy)); } }
    edChanged();
  } else if (type === "up") { ed.down = false; ed.drag = null; }
}
function edMarkerAt(x, y) {
  var M = ed.map;
  if (Math.hypot(x - M.spawn[0], y - M.spawn[1]) < 16) return { kind: "spawn" };
  if (Math.hypot(x - M.key[0], y - M.key[1]) < 16) return { kind: "key" };
  if (Math.abs(x - M.exitX) < 22 && y < 160) return { kind: "exit" };
  var e = edEnemyAt(x, y);
  if (e >= 0) return { kind: "enemy", i: e };
  return null;
}
function edEnemyAt(x, y) { for (var i = 0; i < ed.map.enemies.length; i++) if (Math.hypot(x - ed.map.enemies[i][0], y - ed.map.enemies[i][1]) < 14) return i; return -1; }

function drawMapScene(map, opts) {
  var fl = crFloorImg(map.floor);
  if (imgReady(fl)) ctx.drawImage(fl, 0, 0, CANVAS_W, CANVAS_H); else { ctx.fillStyle = "#30333c"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); }
  var list = map.props.slice().sort(function (a, b) { return a.y - b.y; });
  for (var i = 0; i < list.length; i++) {
    var o = list[i], p = crProp(o.k);
    if (!p) continue;
    var im = crPropImg(p);
    if (imgReady(im)) ctx.drawImage(im, o.x + p.ox, o.y + p.oy, p.w, p.h);
  }
}
STATE_HANDLERS.creator = function () {
  if (!ed) { gameState = "menu"; menuPage = "creator"; return; }
  var M = ed.map;
  if (ed.msgT > 0) ed.msgT--;
  drawMapScene(M);
  if (ed.grid) {
    ctx.save(); ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.lineWidth = 1;
    for (var gx = 0; gx <= CANVAS_W; gx += 20) { ctx.beginPath(); ctx.moveTo(gx, 118); ctx.lineTo(gx, CANVAS_H); ctx.stroke(); }
    for (var gy = 120; gy <= CANVAS_H; gy += 20) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(CANVAS_W, gy); ctx.stroke(); }
    ctx.restore();
  }
  // solid boxes (faint) so you can see what blocks movement
  var sol = crSolids(M);
  ctx.save(); ctx.strokeStyle = "rgba(255,90,70,0.35)"; ctx.setLineDash([3, 3]);
  for (var s = 0; s < sol.length; s++) ctx.strokeRect(sol[s][0], sol[s][1], sol[s][2], sol[s][3]);
  ctx.restore();
  // markers
  var V = ed.val;
  edMarker(M.spawn[0], M.spawn[1], "#6fcf97", "YOU", V.spawn);
  edMarker(M.key[0], M.key[1], "#ffd35a", "KEY", V.key);
  ctx.save(); ctx.fillStyle = V.exit ? "rgba(111,207,151,0.85)" : "rgba(235,87,87,0.85)"; roundRect(ctx, M.exitX - 20, 120, 40, 30, 5); ctx.fill(); ctx.restore();
  labelText("EXIT", M.exitX, 139, 9, "#10120f", "center", 900);
  for (var e = 0; e < M.enemies.length; e++) edMarker(M.enemies[e][0], M.enemies[e][1], "#ff8a7a", "E" + (e + 1), V.enemies[e]);
  // ghost of the prop you are about to place
  if (ed.tool === "place" && mouseActive && mouseY > 118) {
    var p = crProp(ed.sel), im = p ? crPropImg(p) : null;
    if (p && imgReady(im)) { ctx.save(); ctx.globalAlpha = 0.55; ctx.drawImage(im, edSnap(mouseX - p.w / 2 - p.ox) + p.ox, edSnap(mouseY - p.h / 2 - p.oy) + p.oy, p.w, p.h); ctx.restore(); }
  }
  drawEditorToolbar();
};
function edMarker(x, y, col, txt, ok) {
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.arc(x, y, 12, 0, TWO_PI); ctx.fill();
  ctx.strokeStyle = ok === false ? "#eb5757" : col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 11, 0, TWO_PI); ctx.stroke();
  ctx.restore();
  labelText(txt, x, y + 3.5, 8, ok === false ? "#ff8a7a" : col, "center", 900);
}
function drawEditorToolbar() {
  ctx.save(); ctx.fillStyle = "rgba(8,10,14,0.9)"; ctx.fillRect(0, 0, CANVAS_W, 116); ctx.restore();
  for (var i = 0; i < CR_TOOLS.length; i++) (function (i) {
    var t = CR_TOOLS[i], on = ed.tool === t[0];
    drawMenuButton((i + 1) + " " + t[1], 6 + i * 66, 6, 62, 22, function () { ed.tool = t[0]; playSfx("ui_click"); }, on ? "rgba(60,48,18,0.98)" : "rgba(30,34,46,0.95)", on ? "#ffd35a" : "#9aa0ac");
  })(i);
  var V = ed.val;
  drawMenuButton("Floor: " + crFloor(ed.map.floor).name, 472, 6, 162, 22, function () {
    var ids = CREATOR_FLOORS.map(function (f) { return f.id; }), k = ids.indexOf(ed.map.floor);
    edPush(); ed.map.floor = ids[(k + 1) % ids.length]; crFloorImg(ed.map.floor); ed.pal = 0; edChanged();
  }, "rgba(30,34,46,0.95)", "#c8ccd4");
  // palette strip
  var pal = edPalette(), per = 9, start = ed.pal * per;
  drawMenuButton("◀", 6, 34, 20, 54, function () { ed.pal = Math.max(0, ed.pal - 1); }, "rgba(30,34,46,0.95)", "#9aa0ac");
  for (var j = 0; j < per && start + j < pal.length; j++) (function (j) {
    var p = crProp(pal[start + j]), x = 30 + j * 56, on = ed.sel === p.id && ed.tool === "place";
    drawMenuButton("", x, 34, 52, 54, function () { ed.sel = p.id; ed.tool = "place"; playSfx("ui_hover"); }, on ? "rgba(60,48,18,0.98)" : "rgba(20,22,30,0.96)", on ? "#ffd35a" : "rgba(255,255,255,0.18)");
    var im = crPropImg(p);
    if (imgReady(im)) { var sc = Math.min(44 / p.w, 36 / p.h); ctx.drawImage(im, x + 26 - p.w * sc / 2, y0p(p, sc), p.w * sc, p.h * sc); }
    labelText(p.name.replace(/ \(walkable\)/, ""), x + 26, 85, 7, p.solid.length ? "#c8ccd4" : "#8ae0b0", "center", 700);
  })(j);
  drawMenuButton("▶", 30 + per * 56, 34, 20, 54, function () { ed.pal = Math.min(Math.ceil(pal.length / per) - 1, ed.pal + 1); }, "rgba(30,34,46,0.95)", "#9aa0ac");
  // status + actions
  labelText((V.ok ? "✔ " : "✖ ") + V.msg, 6, 104, 10, V.ok ? "#8ae0b0" : "#ff8a7a", "left", 800);
  labelText(ed.map.props.length + " / " + CR.maxProps + " objects  •  right-click erases  •  Ctrl+Z undo  •  G grid", 6, 114, 8, "#8a909c", "left", 600);
  drawMenuButton("Difficulty " + ed.map.level, 556, 32, 78, 18, function () { ed.map.level = ed.map.level % 8 + 1; ed.dirty = true; }, "rgba(30,34,46,0.95)", "#c8ccd4");
  drawMenuButton("Play test", 556, 52, 78, 18, function () { if (!ed.val.ok) { edSay(ed.val.msg); playSfx("ui_error"); return; } playCustomMap(ed.map, { back: "editor" }); }, ed.val.ok ? "rgba(46,110,70,0.95)" : "rgba(40,44,56,0.95)", ed.val.ok ? "#8ae0b0" : "#6b7280");
  drawMenuButton("Save", 556, 72, 38, 18, edSave, "rgba(36,60,90,0.95)", "#56ccf2");
  drawMenuButton("Exit", 596, 72, 38, 18, function () { edExit(); }, "rgba(60,30,30,0.95)", "#ff8a7a");
  labelText(ed.code ? "Code " + ed.code : (ed.name ? ed.name : "unsaved"), 595, 104, 9, ed.code ? "#ffd35a" : "#9aa0ac", "center", 800);
  if (ed.msgT > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, ed.msgT / 10); ctx.font = ufont(12, 800);
    var w = ctx.measureText(ed.msg).width + 24;
    ctx.fillStyle = "rgba(8,10,14,0.92)"; roundRect(ctx, CANVAS_W / 2 - w / 2, 440, w, 26, 13); ctx.fill();
    ctx.fillStyle = "#ffe08a"; ctx.textAlign = "center"; ctx.fillText(ed.msg, CANVAS_W / 2, 458); ctx.restore();
  }
}
function y0p(p, sc) { return 34 + 4 + (36 - p.h * sc) / 2; }
function edExit() {
  var go = function () { ed = null; gameState = "menu"; menuPage = "creator"; };
  if (ed.dirty && typeof dialog === "function" && document.body) dialog("Leave without saving?", [], { text: "Leave", danger: true }, function (v, done) { done(); go(); }, "Your changes since the last save will be lost.");
  else go();
}
function localMaps() { try { return JSON.parse(localStorage.getItem("warroom_maps_local") || "[]"); } catch (e) { return []; } }
function storeLocalMaps(l) { try { localStorage.setItem("warroom_maps_local", JSON.stringify(l)); } catch (e) {} }
function edSave() {
  dialog("Save map", [{ label: "Map name (3-28 characters)", value: ed.name || "" }], { text: "Save" }, function (v, done) {
    var name = (v[0] || "").trim();
    if (name.length < 3 || name.length > 28) { done("Map names are 3-28 characters."); return; }
    ed.name = name;
    if (typeof acct !== "undefined" && acct.mode === "server" && acct.token && currentAccount) {
      apiCall("map_save", { token: acct.token, name: name, code: ed.code && !ed.local ? ed.code : "", data: JSON.stringify(ed.map) }, function (err, j) {
        if (err || !j || !j.ok) { done((j && j.message) || "Could not save - try again."); return; }
        ed.code = j.code; ed.local = false; ed.dirty = false; done(); edSay("Saved to your account. Share code: " + j.code);
        try { navigator.clipboard.writeText(j.code); } catch (e) {}
      });
    } else {
      var L = localMaps(), code = ed.local && ed.code ? ed.code : "L" + Date.now().toString(36).toUpperCase();
      L = L.filter(function (m) { return m.code !== code; });
      L.unshift({ code: code, name: name, data: ed.map, updated: Date.now() });
      storeLocalMaps(L.slice(0, 30));
      ed.code = code; ed.local = true; ed.dirty = false; done(); edSay("Saved in this browser. Sign in to share it with a code.");
    }
  }, ed.code && !ed.local ? "Saving again keeps the share code " + ed.code + "." : null);
}
// input
document.addEventListener("DOMContentLoaded", function () {
  if (window.addEventListener) {
    window.addEventListener("mousedown", function (evt) {
      if (gameState !== "creator" || !ed || (typeof dialogOpen === "function" && dialogOpen())) return;
      var p = canvasPoint(evt);
      if (p.x < 0 || p.y < 0 || p.x > CANVAS_W || p.y > CANVAS_H) return;
      for (var i = 0; i < menuButtons.length; i++) { var b = menuButtons[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { evt.stopPropagation(); if (evt.button === 0) b.onClick(); return; } }
      evt.stopPropagation();
      edPointer("down", p.x, p.y, evt.button);
    }, true);
    window.addEventListener("mousemove", function (evt) { if (gameState === "creator" && ed && ed.down) { var p = canvasPoint(evt); edPointer("move", p.x, p.y); } });
    window.addEventListener("mouseup", function (evt) { if (gameState === "creator" && ed) edPointer("up", 0, 0); });
  }
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (gameState === "creator" && ed && !(event.target && event.target.tagName === "INPUT") && !(typeof dialogOpen === "function" && dialogOpen())) {
      var c = event.code;
      if (/^Digit[1-7]$/.test(c)) { ed.tool = CR_TOOLS[+c.slice(5) - 1][0]; return; }
      if (c === "KeyZ" && (event.ctrlKey || event.metaKey)) { var u = ed.undo.pop(); if (u) { ed.map = JSON.parse(u); edChanged(); } return; }
      if (c === "KeyG") { ed.grid = !ed.grid; return; }
      if (c === "Delete" || c === "Backspace") { var j = edPropAt(mouseX, mouseY); if (j >= 0) { edPush(); ed.map.props.splice(j, 1); edChanged(); } return; }
      if (c === "Escape") { edExit(); return; }
      return;
    }
    prev(event);
  };
});

// ---------------------------------------------------------------------
// playing a custom map (a practice-style trap room)
// ---------------------------------------------------------------------
var customArena = null, customPlay = null;
function buildCustomArena(map) {
  var cv = document.createElement("canvas");
  cv.width = 1280; cv.height = 960;
  var c2 = cv.getContext("2d");
  var real = ctx;
  ctx = c2; c2.setTransform(2, 0, 0, 2, 0, 0);
  try { drawMapScene(map); } finally { ctx = real; }
  var img = new Image();
  try { img.src = cv.toDataURL("image/jpeg", 0.9); } catch (e) {}
  ARENA_DATA.custom = { id: "custom", img: "", obstacles: crSolids(map), keySpots: [map.key.slice()], itemSpots: [map.key.slice()],
                        spawns: map.enemies.map(function (e) { return e.slice(); }), playerStart: map.spawn.slice(), exitX: map.exitX };
  arenaImgs.custom = img;
}
function crEnsureLoaded(map, cb, tries) {
  var imgs = [crFloorImg(map.floor)];
  for (var i = 0; i < map.props.length; i++) { var p = crProp(map.props[i].k); if (p) imgs.push(crPropImg(p)); }
  var ready = imgs.every(function (im) { return imgReady(im); });
  if (ready || (tries || 0) > 60 || typeof setTimeout === "undefined") { cb(); return; }
  setTimeout(function () { crEnsureLoaded(map, cb, (tries || 0) + 1); }, 50);
}
function playCustomMap(map, opts) {
  crEnsureLoaded(map, function () { playCustomMapNow(map, opts); });
}
function playCustomMapNow(map, opts) {
  buildCustomArena(map);
  customArena = "custom";
  customPlay = { back: opts.back || "creator", map: map, meta: opts.meta || null };
  var cfg = { kind: "trap", level: map.level || 3 };
  startPractice(cfg);
  if (typeof showTitleCard === "function") setTimeout(function () { showTitleCard("CREATOR MAP", (opts.name || (ed && ed.name) || "PLAY TEST").toUpperCase(), "training"); }, 400);
}
var _s36_setArena = setArena;
setArena = function (id) { if (customArena && gameMode === "practice") id = customArena; return _s36_setArena(id); };
var _s36_findExitSpot = findExitSpot;
findExitSpot = function () {
  if (currentArena && currentArena.exitX && !rectBlocked(currentArena.exitX - 20, 130, 40, 34)) return { x: currentArena.exitX, y: 132, portal: false };
  return _s36_findExitSpot();
};
var _s36_endTraining = endTraining;
endTraining = function (page) {
  var cp = customPlay;
  _s36_endTraining(page);
  if (cp) {
    customPlay = null; customArena = null;
    if (cp.back === "editor" && ed) { gameState = "creator"; }
    else { gameState = "menu"; menuPage = "creator"; }
  }
};
// the practice panel's level tabs change the difficulty of the same map
var _s36_beginPractice = beginPractice;
beginPractice = function (cfg) { if (customPlay) cfg.kind = "trap"; return _s36_beginPractice(cfg); };

// ---------------------------------------------------------------------
// the CREATOR menu page
// ---------------------------------------------------------------------
var creatorView = { tab: "mine", mine: null, results: null, by: "name", q: "", busy: false, pick: false };
function signedInServer() { return typeof acct !== "undefined" && acct.mode === "server" && acct.token && currentAccount; }
function crRefresh() {
  creatorView.mine = null;
  if (signedInServer()) apiCall("map_mine", { token: acct.token }, function (e, j) { creatorView.mine = j && j.ok ? j.maps : []; });
  else creatorView.mine = [];
}
function crSearch() {
  creatorView.busy = true;
  apiCall("map_search", { q: creatorView.q, by: creatorView.by }, function (e, j) { creatorView.busy = false; creatorView.results = j && j.ok ? j.maps : []; });
}
function crLoadCode(code, then) {
  apiCall("map_get", { code: code, play: then === "play" ? 1 : 0 }, function (e, j) {
    if (!j || !j.ok) { if (typeof netToast === "function") netToast((j && j.message) || "Could not load that map."); return; }
    if (then === "play") playCustomMap(j.data, { back: "creator", name: j.name + " by " + j.author });
    else openEditor(j.data, { name: j.author === currentAccount ? j.name : j.name + " (copy)", code: j.author === currentAccount ? j.code : null });
  });
}
MENU_PAGES.creator = function () {
  titleText("CREATOR", CANVAS_W / 2, 40, 30, { theme: "training", blur: 16 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "main"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  labelText("Build your own trap room from campaign props, test it, save it, share the code.", CANVAS_W / 2, 62, 11, "#9aa0ac");
  if (creatorView.pick) {
    labelText("PICK A FLOOR", CANVAS_W / 2, 86, 13, "#ffd35a", "center", 900);
    for (var i = 0; i < CREATOR_FLOORS.length; i++) (function (i) {
      var f = CREATOR_FLOORS[i], x = 20 + (i % 3) * 204, y = 96 + Math.floor(i / 3) * 122;
      drawMenuButton("", x, y, 196, 114, function () { creatorView.pick = false; openEditor(newMap(f.id), null); }, "rgba(20,22,30,0.96)", "rgba(255,255,255,0.25)");
      var im = crFloorImg(f.id);
      if (imgReady(im)) ctx.drawImage(im, x + 4, y + 4, 188, 88);
      labelText(f.name, x + 98, y + 106, 11, "#ffffff", "center", 800);
    })(i);
    drawMenuButton("Cancel", CANVAS_W / 2 - 60, 462, 120, 14, function () { creatorView.pick = false; }, "rgba(40,44,56,0.95)", "#9aa0ac");
    return;
  }
  if (creatorView.mine === null && !creatorView._asked) { creatorView._asked = true; crRefresh(); }
  var tabs = [["mine", "My maps"], ["browse", "Browse shared"]];
  for (var t = 0; t < tabs.length; t++) (function (t) {
    var on = creatorView.tab === tabs[t][0];
    drawMenuButton(tabs[t][1], 20 + t * 150, 76, 140, 26, function () { creatorView.tab = tabs[t][0]; if (tabs[t][0] === "browse" && !creatorView.results) crSearch(); playSfx("ui_click"); }, on ? "rgba(60,48,18,0.98)" : "rgba(30,34,46,0.95)", on ? "#ffd35a" : "#9aa0ac");
  })(t);
  drawMenuButton("+ New map", 470, 76, 150, 26, function () { creatorView.pick = true; playSfx("ui_click"); }, "rgba(46,110,70,0.95)", "#8ae0b0");
  drawMenuButton("Enter a code", 320, 76, 140, 26, function () {
    dialog("Play a shared map", [{ label: "Map code (like MABC123)" }], { text: "Play" }, function (v, done) {
      var c = (v[0] || "").trim().toUpperCase();
      if (!/^M[A-Z0-9]{6}$/.test(c)) { done("Map codes look like MABC123."); return; }
      done(); crLoadCode(c, "play");
    });
  }, "rgba(36,60,90,0.95)", "#56ccf2");
  drawPanel(16, 110, 608, 360, 12);
  var rows = [];
  if (creatorView.tab === "mine") {
    var loc = localMaps();
    for (var a = 0; a < loc.length; a++) rows.push({ name: loc[a].name, sub: "saved in this browser", local: loc[a] });
    if (creatorView.mine) for (var b = 0; b < creatorView.mine.length; b++) { var m = creatorView.mine[b]; rows.push({ name: m.name, sub: "code " + m.code + "  •  " + crFloor(m.floor).name + "  •  " + m.plays + " plays", code: m.code, mine: true }); }
    if (!signedInServer()) labelText("Sign in to save maps to your account and share them with a code.", 320, 462, 10, "#c8ccd4", "center", 600);
    if (!rows.length) labelText("No maps yet - press + New map.", 320, 200, 12, "#9aa0ac", "center", 700);
  } else {
    drawMenuButton("Search: " + (creatorView.q || "(top maps)"), 26, 118, 330, 24, function () {
      dialog("Search maps", [{ label: creatorView.by === "user" ? "Creator's username" : "Map name", value: creatorView.q }], { text: "Search" }, function (v, done) { creatorView.q = (v[0] || "").trim(); done(); crSearch(); });
    }, "rgba(30,34,46,0.95)", "#c8ccd4");
    ["name", "user"].forEach(function (k, i) {
      var on = creatorView.by === k;
      drawMenuButton(k === "name" ? "By map name" : "By creator", 366 + i * 124, 118, 118, 24, function () { creatorView.by = k; crSearch(); }, on ? "rgba(60,48,18,0.98)" : "rgba(30,34,46,0.95)", on ? "#ffd35a" : "#9aa0ac");
    });
    if (creatorView.busy) labelText("Searching...", 320, 200, 12, "#9aa0ac", "center", 700);
    else if (creatorView.results) {
      for (var r = 0; r < creatorView.results.length; r++) { var x = creatorView.results[r]; rows.push({ name: x.name, sub: "by " + x.author + "  •  " + crFloor(x.floor).name + "  •  " + x.plays + " plays  •  " + x.code, code: x.code, shared: true }); }
      if (!rows.length) labelText(acct && acct.mode === "server" ? "No maps found." : "Browsing needs the game server.", 320, 200, 12, "#9aa0ac", "center", 700);
    }
  }
  var y0 = creatorView.tab === "browse" ? 150 : 120;
  for (var k = 0; k < Math.min(rows.length, Math.floor((460 - y0) / 34)); k++) (function (row, y) {
    ctx.fillStyle = "rgba(255,255,255,0.04)"; roundRect(ctx, 24, y, 592, 30, 6); ctx.fill();
    labelText(row.name, 34, y + 13, 12, "#ffffff", "left", 800);
    labelText(row.sub, 34, y + 25, 8.5, "#9aa0ac", "left", 700);
    drawMenuButton("Play", 380, y + 4, 56, 22, function () { if (row.local) playCustomMap(row.local.data, { back: "creator", name: row.name }); else crLoadCode(row.code, "play"); }, "rgba(46,110,70,0.95)", "#8ae0b0");
    drawMenuButton(row.shared ? "Copy + edit" : "Edit", 442, y + 4, 80, 22, function () {
      if (row.local) openEditor(JSON.parse(JSON.stringify(row.local.data)), { name: row.name, code: row.local.code, local: true }); else crLoadCode(row.code, "edit");
    }, "rgba(36,60,90,0.95)", "#56ccf2");
    if (row.mine || row.local) drawMenuButton("Delete", 528, y + 4, 80, 22, function () {
      dialog("Delete " + row.name + "?", [], { text: "Delete", danger: true }, function (v, done) {
        done();
        if (row.local) storeLocalMaps(localMaps().filter(function (m) { return m.code !== row.local.code; }));
        else apiCall("map_delete", { token: acct.token, code: row.code }, function () { crRefresh(); });
      }, "This cannot be undone.");
    }, "rgba(60,30,30,0.95)", "#ff8a7a");
    else drawMenuButton("Copy code", 528, y + 4, 80, 22, function () { try { navigator.clipboard.writeText(row.code); } catch (e) {} if (typeof netToast === "function") netToast("Copied " + row.code); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  })(rows[k], y0 + k * 34);
};
// main menu: "Daily Challenge" shares its row with "Creator"
var _s36_drawMainPage = drawMainPage;
drawMainPage = function () {
  if (paused) return _s36_drawMainPage();
  var o = drawMenuButton;
  drawMenuButton = function (label, x, y, w, h, onClick, color, border, disabled) {
    if (label === "Daily Challenge") {
      o("Daily Challenge", x, y, w / 2 - 3, h, onClick, color, border, disabled);
      return o("Creator", x + w / 2 + 3, y, w / 2 - 3, h, function () { menuPage = "creator"; creatorView._asked = false; playSfx("ui_click"); }, "rgba(70,60,20,0.95)", "#ffd35a", disabled);
    }
    return o.apply(this, arguments);
  };
  try { _s36_drawMainPage(); } finally { drawMenuButton = o; }
};
