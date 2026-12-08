// =====================================================================
// WAR ROOM - STEP 40: CREATOR FIXES + ENEMY PICKER
//   placing objects
//     * objects can't be dropped on top of each other (solid boxes can't
//       overlap, and decorations can't be stacked in the same spot)
//     * solid objects can't cover your spawn, the key, an enemy or block
//       the exit door - the ghost turns red and says why
//     * objects stay fully inside the room (no more half off the edge or
//       hidden under the toolbar)
//     * clicking an object with Place picks it up instead of stacking a
//       copy; a drop on a bad spot snaps back
//     * hold and drag with Place to paint a row (sandbag walls, crates)
//     * correct depth order (tall props no longer draw over things in front)
//     * touch: tap to place, drag to move, works on phones / tablets
//     * an Undo button (Ctrl+Z still works)
//   enemies
//     * the Enemies tool has its own palette: pick an enemy type (or
//       "Random" - a mix that fits the difficulty) and click to place it.
//       Every marker is one enemy of that type; up to 30 per map
//     * choose how they arrive: in waves (placement order) or all at once
//     * old maps open with their spawn markers turned into random enemies
// =====================================================================

CR.maxEnemies = 30;
var CR_ENEMIES = Object.keys(ENEMY_TYPES).filter(function (id) { var d = ENEMY_TYPES[id]; return !d.boss && !d.ship && !d.custom && id !== "mimic"; });
function crEnemyName(t) { return t && ENEMY_TYPES[t] ? ENEMY_TYPES[t].name.replace(/^(The|Jungle|Spore|Dart|Drowned|Deep|Ash|Obsidian|Citadel|Frost) /, "") : "Random"; }

// ---------------------------------------------------------------------
// geometry helpers
// ---------------------------------------------------------------------
function crPropSolids(k, x, y) { var p = crProp(k); return p ? p.solid.map(function (s) { return [x + s[0], y + s[1], s[2], s[3]]; }) : []; }
function crFoot(k, x, y) { var p = crProp(k); return p ? [x + p.ox, y + p.oy, p.w, p.h] : [x, y, 0, 0]; }
function crOverlapArea(a, b) { var w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]); return w > 0 && h > 0 ? w * h : 0; }
function crClampProp(k, x, y) {
  var p = crProp(k); if (!p) return [x, y];
  return [Math.max(-p.ox, Math.min(CANVAS_W - p.ox - p.w, x)), Math.max(112 - p.oy, Math.min(CANVAS_H - p.oy - p.h, y))];
}
function crPropPos(k, cx, cy) {           // cursor -> snapped, clamped anchor (object centred on the cursor)
  var p = crProp(k);
  return crClampProp(k, edSnap(cx - p.w / 2 - p.ox), edSnap(cy - p.h / 2 - p.oy));
}
// why an object can't go here (null = fine).  skip = index of the object being moved
function crPlaceProblem(map, k, x, y, skip) {
  var p = crProp(k); if (!p) return "Unknown object.";
  var mine = crPropSolids(k, x, y), foot = crFoot(k, x, y), fa = foot[2] * foot[3];
  for (var j = 0; j < map.props.length; j++) {
    if (j === skip) continue;
    var o = map.props[j], q = crProp(o.k); if (!q) continue;
    var other = crPropSolids(o.k, o.x, o.y);
    for (var a = 0; a < mine.length; a++) for (var b = 0; b < other.length; b++) if (crOverlapArea(mine[a], other[b]) > 0) return "That overlaps the " + q.name.replace(/ \(walkable\)/, "").toLowerCase() + ".";
    var of = crFoot(o.k, o.x, o.y), ov = crOverlapArea(foot, of);
    if (ov > 0.55 * Math.min(fa, of[2] * of[3])) return "That's on top of the " + q.name.replace(/ \(walkable\)/, "").toLowerCase() + ".";
  }
  if (!mine.length) return null;
  var near = function (pt) { return rectHitsList(pt[0] - 12, pt[1] - 12, 24, 24, mine); };
  if (near(map.spawn)) return "That would cover your spawn.";
  if (near(map.key)) return "That would cover the key.";
  for (var e = 0; e < map.enemies.length; e++) if (near(map.enemies[e])) return "That would cover an enemy.";
  if (rectHitsList(map.exitX - 20, 130, 40, 34, mine)) return "That would block the exit door.";
  return null;
}
function crPointInSolid(map, x, y, skipProp) {
  var sol = []; for (var j = 0; j < map.props.length; j++) if (j !== skipProp) sol = sol.concat(crPropSolids(map.props[j].k, map.props[j].x, map.props[j].y));
  return rectHitsList(x - 6, y - 6, 12, 12, sol);
}
function crMarkerPos(x, y) { return [Math.max(20, Math.min(620, edSnap(x))), Math.max(150, Math.min(460, edSnap(y)))]; }

// ---------------------------------------------------------------------
// maps: version 2 = every enemy marker is one enemy ([x, y, type?])
// ---------------------------------------------------------------------
newMap = function (floor) {
  return { v: 2, floor: floor || "outpost", props: [], spawn: [320, 430], key: [320, 260], exitX: 320,
           enemies: [[60, 170], [580, 170], [60, 440], [580, 440], [320, 170]], level: 3, arrive: "waves" };
};
var _s40_openEditor = openEditor;
openEditor = function (map, meta) {
  var old = map && map.v !== 2 && map.enemies && map.enemies.length;
  if (map && map.v !== 2) { map.v = 2; map.arrive = map.arrive || "waves"; }
  _s40_openEditor(map, meta);
  ed.esel = "random"; ed.epal = 0; ed.paint = null;
  ed.map.enemies.forEach(function (e) { if (e[2] && typeof preloadEnemy === "function" && ENEMY_TYPES[e[2]]) preloadEnemy(e[2]); });
  if (old) edSay("Enemy markers are now single enemies - pick their types with the Enemies tool (7).");
};
var _s40_crValidate = crValidate;
crValidate = function (map) {
  var r = _s40_crValidate(map);
  if (r.msg === "Place at least 2 enemy spawns.") {
    var bad = r.enemies.filter(function (x) { return !x; }).length;
    if (!map.enemies.length) r.msg = "Place at least 1 enemy (Enemies tool).";
    else if (bad) r.msg = bad + " enemy(s) can't reach you.";
    else { r.ok = true; r.msg = "Everything is reachable."; }
  }
  if (r.ok) for (var e = 0; e < map.enemies.length; e++) if (crPointInSolid(map, map.enemies[e][0], map.enemies[e][1])) { r.ok = false; r.enemies[e] = false; r.msg = "An enemy is standing inside an object."; break; }
  return r;
};

// ---------------------------------------------------------------------
// pointer (mouse + touch)
// ---------------------------------------------------------------------
edPointer = function (type, x, y, button) {
  if (!ed) return;
  var M = ed.map;
  if (type === "up") {
    if (ed.drag && ed.drag.i !== undefined && ed.drag.bad) {
      var d = M.props[ed.drag.i]; if (d) { d.x = ed.drag.ox; d.y = ed.drag.oy; }
      edSay("Can't put it there - " + ed.drag.bad.charAt(0).toLowerCase() + ed.drag.bad.slice(1)); playSfx("ui_error");
      ed.undo.pop();
    } else if (ed.drag && ed.drag.marker && ed.drag.marker.kind === "enemy" && ed.drag.bad) {
      M.enemies[ed.drag.marker.i] = ed.drag.orig; edSay("Enemies can't stand inside objects."); playSfx("ui_error"); ed.undo.pop();
    }
    ed.down = false; ed.drag = null; ed.paint = null; edChanged();
    return;
  }
  if (type === "down" && y < 118) return;                // the toolbar lives on the back wall
  if (type === "down") {
    ed.down = true;
    if (button === 2) { edEraseAt(x, y); return; }
    if (ed.tool === "place") {
      var hit = edPropAt(x, y);
      if (hit >= 0) { edStartPropDrag(hit, x, y); return; }   // pick it up instead of stacking a copy
      edTryPlace(x, y, true);
      ed.paint = { k: ed.sel };
    } else if (ed.tool === "move") {
      var i = edPropAt(x, y);
      if (i >= 0) edStartPropDrag(i, x, y);
      else { var mk = edMarkerAt(x, y); if (mk) { edPush(); ed.drag = { marker: mk, orig: mk.kind === "enemy" ? M.enemies[mk.i].slice() : null }; } }
    } else if (ed.tool === "erase") edEraseAt(x, y);
    else if (ed.tool === "spawn") { edPush(); M.spawn = crMarkerPos(x, y); edChanged(); }
    else if (ed.tool === "key") { edPush(); M.key = crMarkerPos(x, y); edChanged(); }
    else if (ed.tool === "exit") { edPush(); M.exitX = Math.max(60, Math.min(580, edSnap(x))); edChanged(); }
    else if (ed.tool === "enemy") {
      var ex = edEnemyAt(x, y);
      if (ex >= 0) { edPush(); ed.drag = { marker: { kind: "enemy", i: ex }, orig: M.enemies[ex].slice() }; return; }
      if (M.enemies.length >= CR.maxEnemies) { edSay(CR.maxEnemies + " enemies is the limit."); playSfx("ui_error"); return; }
      var pt = crMarkerPos(x, y);
      if (crPointInSolid(M, pt[0], pt[1])) { edSay("Enemies can't stand inside objects."); playSfx("ui_error"); return; }
      edPush(); M.enemies.push(ed.esel && ed.esel !== "random" ? [pt[0], pt[1], ed.esel] : pt); edChanged(); playSfx("ui_click", { vol: 0.5 });
    }
    return;
  }
  if (type !== "move" || !ed.down) return;
  if (ed.drag && ed.drag.marker) {
    var m = ed.drag.marker, q = crMarkerPos(x, y);
    if (m.kind === "spawn") M.spawn = q;
    else if (m.kind === "key") M.key = q;
    else if (m.kind === "exit") M.exitX = Math.max(60, Math.min(580, edSnap(x)));
    else if (m.kind === "enemy") { var t = M.enemies[m.i][2]; M.enemies[m.i] = t ? [q[0], q[1], t] : q; ed.drag.bad = crPointInSolid(M, q[0], q[1]); }
    edChanged();
  } else if (ed.drag && ed.drag.i !== undefined) {
    var o = M.props[ed.drag.i];
    if (o) { var np = crClampProp(o.k, edSnap(x + ed.drag.dx), edSnap(y + ed.drag.dy)); o.x = np[0]; o.y = np[1]; ed.drag.bad = crPlaceProblem(M, o.k, o.x, o.y, ed.drag.i); }
    edChanged();
  } else if (ed.paint && ed.tool === "place") edTryPlace(x, y, false);
};
function edStartPropDrag(i, x, y) {
  edPush(); var o = ed.map.props[i];
  ed.drag = { i: i, dx: o.x - x, dy: o.y - y, ox: o.x, oy: o.y, bad: null };
}
function edTryPlace(x, y, loud) {
  var M = ed.map, p = crProp(ed.sel);
  if (!p) return false;
  if (M.props.length >= CR.maxProps) { if (loud) { edSay(CR.maxProps + " objects is the limit."); playSfx("ui_error"); } return false; }
  var pos = crPropPos(p.id, x, y), bad = crPlaceProblem(M, p.id, pos[0], pos[1], -1);
  if (bad) { if (loud) { edSay(bad); playSfx("ui_error"); } return false; }
  edPush(); M.props.push({ k: p.id, x: pos[0], y: pos[1] }); edChanged(); playSfx("ui_click", { vol: 0.5 });
  return true;
}
function edEraseAt(x, y) {
  var M = ed.map, k = edPropAt(x, y);
  if (k >= 0) { edPush(); M.props.splice(k, 1); edChanged(); playSfx("ui_back", { vol: 0.5 }); return true; }
  var e = edEnemyAt(x, y);
  if (e >= 0) { edPush(); M.enemies.splice(e, 1); edChanged(); playSfx("ui_back", { vol: 0.5 }); return true; }
  return false;
}
function edUndo() { var u = ed.undo.pop(); if (u) { ed.map = JSON.parse(u); ed.drag = null; edChanged(); playSfx("ui_back", { vol: 0.5 }); } else edSay("Nothing to undo."); }
// topmost object = the one drawn last (front-most)
edPropAt = function (x, y) {
  var M = ed.map, order = crDrawOrder(M);
  for (var n = order.length - 1; n >= 0; n--) {
    var i = order[n], o = M.props[i], p = crProp(o.k);
    if (p && x >= o.x + p.ox && x <= o.x + p.ox + p.w && y >= o.y + p.oy && y <= o.y + p.oy + p.h) return i;
  }
  return -1;
};
// pressing on the canvas never selects page text / starts a native drag
document.addEventListener("DOMContentLoaded", function () {
  if (window.addEventListener) window.addEventListener("mousedown", function (evt) { if (gameState === "creator" && ed && !(typeof dialogOpen === "function" && dialogOpen()) && evt.target === canvas && evt.preventDefault) evt.preventDefault(); }, true);
  if (!canvas || !canvas.addEventListener) return;
  var opts = { passive: false };
  var pt = function (t) { return typeof touchPoint === "function" ? touchPoint(t) : canvasPoint(t); };
  canvas.addEventListener("touchstart", function (e) {
    if (gameState !== "creator" || !ed || (typeof dialogOpen === "function" && dialogOpen())) return;
    e.preventDefault();                                  // no emulated mouse clicks (they would place twice)
    var t = e.changedTouches[0], p = pt(t);
    mouseX = p.x; mouseY = p.y; mouseActive = false;
    for (var i = 0; i < menuButtons.length; i++) { var b = menuButtons[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.onClick(); return; } }
    edPointer("down", p.x, p.y, 0);
  }, opts);
  canvas.addEventListener("touchmove", function (e) {
    if (gameState !== "creator" || !ed) return;
    e.preventDefault();
    var p = pt(e.changedTouches[0]); mouseX = p.x; mouseY = p.y;
    edPointer("move", p.x, p.y);
  }, opts);
  var end = function () { if (gameState === "creator" && ed) edPointer("up", 0, 0); };
  canvas.addEventListener("touchend", end); canvas.addEventListener("touchcancel", end);
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (gameState === "creator" && ed && !(event.target && event.target.tagName === "INPUT") && !(typeof dialogOpen === "function" && dialogOpen())) {
      if (event.code === "KeyZ" && (event.ctrlKey || event.metaKey)) { edUndo(); return; }
      if ((event.code === "Delete" || event.code === "Backspace") && !edEraseAt(mouseX, mouseY)) return;
      if (event.code === "Delete" || event.code === "Backspace") return;
    }
    return prev(event);
  };
});

// ---------------------------------------------------------------------
// drawing
// ---------------------------------------------------------------------
function crDrawOrder(map) {
  var idx = map.props.map(function (o, i) { return i; });
  var bottom = function (i) { var o = map.props[i], p = crProp(o.k); if (!p) return o.y; var s = p.solid.length ? p.solid[0][1] + p.solid[0][3] : p.oy + p.h; return o.y + s + (p.solid.length ? 0 : -1000); };
  return idx.sort(function (a, b) { return bottom(a) - bottom(b) || a - b; });   // flat walkable decor first, then by foot line
}
drawMapScene = function (map) {
  var fl = crFloorImg(map.floor);
  if (imgReady(fl)) ctx.drawImage(fl, 0, 0, CANVAS_W, CANVAS_H); else { ctx.fillStyle = "#30333c"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); }
  var order = crDrawOrder(map);
  for (var n = 0; n < order.length; n++) {
    var o = map.props[order[n]], p = crProp(o.k);
    if (!p || (ed && ed.drag && ed.drag.i === order[n] && ed.drag.bad && ed.map === map)) { if (p) { ctx.save(); ctx.globalAlpha = 0.5; var im0 = crPropImg(p); if (imgReady(im0)) ctx.drawImage(im0, o.x + p.ox, o.y + p.oy, p.w, p.h); ctx.restore(); } continue; }
    var im = crPropImg(p);
    if (imgReady(im)) ctx.drawImage(im, o.x + p.ox, o.y + p.oy, p.w, p.h);
  }
};
function edEnemyMarker(e, ok, n) {
  var x = e[0], y = e[1], t = e[2];
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.beginPath(); ctx.arc(x, y, 13, 0, TWO_PI); ctx.fill();
  ctx.strokeStyle = ok === false ? "#eb5757" : "#ff8a7a"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(x, y, 12.5, 0, TWO_PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 11.5, 0, TWO_PI); ctx.clip();
  if (t && typeof drawEnemyIcon === "function") drawEnemyIcon(t, x, y + 3, 30, 2);
  ctx.restore();
  if (!t) labelText("?", x, y + 4.5, 12, ok === false ? "#ff8a7a" : "#ffd35a", "center", 900);
  labelText(String(n), x + 11, y - 8, 7, "#ffffff", "center", 900);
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
  var sol = crSolids(M);
  ctx.save(); ctx.strokeStyle = "rgba(255,90,70,0.45)"; ctx.setLineDash([3, 3]);
  for (var s = 0; s < sol.length; s++) ctx.strokeRect(sol[s][0], sol[s][1], sol[s][2], sol[s][3]);
  ctx.restore();
  var V = ed.val;
  edMarker(M.spawn[0], M.spawn[1], "#6fcf97", "YOU", V.spawn);
  edMarker(M.key[0], M.key[1], "#ffd35a", "KEY", V.key);
  ctx.save(); ctx.fillStyle = V.exit ? "rgba(111,207,151,0.85)" : "rgba(235,87,87,0.85)"; roundRect(ctx, M.exitX - 20, 120, 40, 30, 5); ctx.fill(); ctx.restore();
  labelText("EXIT", M.exitX, 139, 9, "#10120f", "center", 900);
  for (var e = 0; e < M.enemies.length; e++) edEnemyMarker(M.enemies[e], V.enemies[e], e + 1);
  // a dragged object that can't stay there
  if (ed.drag && ed.drag.i !== undefined && ed.drag.bad) {
    var dd = M.props[ed.drag.i];
    if (dd) { var bx = crPropSolids(dd.k, dd.x, dd.y); ctx.save(); ctx.fillStyle = "rgba(235,87,87,0.35)"; for (var b = 0; b < bx.length; b++) ctx.fillRect(bx[b][0], bx[b][1], bx[b][2], bx[b][3]); ctx.restore(); }
    labelText(ed.drag.bad, mouseX, Math.max(130, mouseY - 34), 10, "#ff8a7a", "center", 800);
  }
  // ghost of what you are about to place
  if (mouseActive && mouseY > 118 && !ed.drag) {
    if (ed.tool === "place" && edPropAt(mouseX, mouseY) < 0) {
      var p = crProp(ed.sel), im = p ? crPropImg(p) : null;
      if (p && imgReady(im)) {
        var pos = crPropPos(p.id, mouseX, mouseY), bad = M.props.length >= CR.maxProps ? CR.maxProps + " objects is the limit." : crPlaceProblem(M, p.id, pos[0], pos[1], -1);
        ctx.save(); ctx.globalAlpha = 0.55; ctx.drawImage(im, pos[0] + p.ox, pos[1] + p.oy, p.w, p.h); ctx.restore();
        var gs = crPropSolids(p.id, pos[0], pos[1]);
        ctx.save(); ctx.fillStyle = bad ? "rgba(235,87,87,0.4)" : "rgba(111,207,151,0.25)"; for (var g = 0; g < gs.length; g++) ctx.fillRect(gs[g][0], gs[g][1], gs[g][2], gs[g][3]); ctx.restore();
        if (bad) labelText(bad, mouseX, Math.max(130, pos[1] + p.oy - 6), 10, "#ff8a7a", "center", 800);
      }
    } else if (ed.tool === "place") labelText("click to pick it up", mouseX, Math.max(130, mouseY - 20), 9, "#ffe08a", "center", 800);
    else if (ed.tool === "enemy" && edEnemyAt(mouseX, mouseY) < 0) {
      var q = crMarkerPos(mouseX, mouseY), full = M.enemies.length >= CR.maxEnemies, inside = crPointInSolid(M, q[0], q[1]);
      ctx.save(); ctx.globalAlpha = 0.6; edEnemyMarker([q[0], q[1], ed.esel !== "random" ? ed.esel : null], !(full || inside), M.enemies.length + 1); ctx.restore();
      if (full || inside) labelText(full ? CR.maxEnemies + " enemies is the limit." : "Not inside objects.", q[0], Math.max(130, q[1] - 20), 10, "#ff8a7a", "center", 800);
    }
  }
  drawEditorToolbar();
};
drawEditorToolbar = function () {
  ctx.save(); ctx.fillStyle = "rgba(8,10,14,0.9)"; ctx.fillRect(0, 0, CANVAS_W, 116); ctx.restore();
  for (var i = 0; i < CR_TOOLS.length; i++) (function (i) {
    var t = CR_TOOLS[i], on = ed.tool === t[0];
    drawMenuButton((i + 1) + " " + t[1], 6 + i * 66, 6, 62, 22, function () { ed.tool = t[0]; playSfx("ui_click"); }, on ? "rgba(60,48,18,0.98)" : "rgba(30,34,46,0.95)", on ? "#ffd35a" : "#9aa0ac");
  })(i);
  drawMenuButton("↶ Undo", 472, 6, 50, 22, function () { edUndo(); }, "rgba(30,34,46,0.95)", ed.undo.length ? "#c8ccd4" : "rgba(120,120,130,0.5)");
  drawMenuButton("Floor: " + crFloor(ed.map.floor).name.replace(/^(Outpost|Toxic|Ember|Frozen|Jungle|Temple|Ship|Steel|Dragon) /, ""), 526, 6, 108, 22, function () {
    var ids = CREATOR_FLOORS.map(function (f) { return f.id; }), k = ids.indexOf(ed.map.floor);
    edPush(); ed.map.floor = ids[(k + 1) % ids.length]; crFloorImg(ed.map.floor); ed.pal = 0; edChanged();
  }, "rgba(30,34,46,0.95)", "#c8ccd4");
  var V = ed.val, per = 9;
  if (ed.tool === "enemy") {
    if (!ed.preloaded) { ed.preloaded = true; CR_ENEMIES.forEach(function (t) { if (typeof preloadEnemy === "function") preloadEnemy(t); }); }
    // enemy palette
    var list = ["random"].concat(CR_ENEMIES), pages = Math.ceil(list.length / per), st = Math.min(ed.epal, pages - 1) * per;
    drawMenuButton("◀", 6, 34, 20, 54, function () { ed.epal = Math.max(0, ed.epal - 1); }, "rgba(30,34,46,0.95)", ed.epal > 0 ? "#9aa0ac" : "rgba(120,120,130,0.4)");
    for (var j = 0; j < per && st + j < list.length; j++) (function (j) {
      var id = list[st + j], x = 30 + j * 56, on = ed.esel === id;
      drawMenuButton("", x, 34, 52, 54, function () { ed.esel = id; playSfx("ui_hover"); }, on ? "rgba(70,30,26,0.98)" : "rgba(20,22,30,0.96)", on ? "#ff8a7a" : "rgba(255,255,255,0.18)");
      if (id === "random") labelText("?", x + 26, 70, 26, "#ffd35a", "center", 900);
      else { ctx.save(); ctx.beginPath(); ctx.rect(x + 2, 36, 48, 40); ctx.clip(); drawEnemyIcon(id, x + 26, 62, 44, 2); ctx.restore(); }
      labelText(crEnemyName(id === "random" ? null : id), x + 26, 85, 7, on ? "#ffd0c8" : "#c8ccd4", "center", 700);
    })(j);
    drawMenuButton("▶", 30 + per * 56, 34, 20, 54, function () { ed.epal = Math.min(pages - 1, ed.epal + 1); }, "rgba(30,34,46,0.95)", ed.epal < pages - 1 ? "#9aa0ac" : "rgba(120,120,130,0.4)");
    var A = ed.map.arrive === "all";
    drawMenuButton(A ? "Arrive: all at once" : "Arrive: in waves", 430, 91, 120, 15, function () { edPush(); ed.map.arrive = A ? "waves" : "all"; edChanged(); playSfx("ui_toggle"); }, "rgba(60,30,30,0.95)", "#ff8a7a");
    labelText((V.ok ? "✔ " : "✖ ") + V.msg, 6, 104, 10, V.ok ? "#8ae0b0" : "#ff8a7a", "left", 800);
    labelText(ed.map.enemies.length + " / " + CR.maxEnemies + " enemies  •  click places " + (ed.esel === "random" ? "a random enemy" : "a " + crEnemyName(ed.esel)) + "  •  drag moves  •  right-click removes", 6, 114, 8, "#8a909c", "left", 600);
  } else {
    var pal = edPalette(), start = ed.pal * per;
    drawMenuButton("◀", 6, 34, 20, 54, function () { ed.pal = Math.max(0, ed.pal - 1); }, "rgba(30,34,46,0.95)", "#9aa0ac");
    for (var j2 = 0; j2 < per && start + j2 < pal.length; j2++) (function (j) {
      var p = crProp(pal[start + j]), x = 30 + j * 56, on = ed.sel === p.id && ed.tool === "place";
      drawMenuButton("", x, 34, 52, 54, function () { ed.sel = p.id; ed.tool = "place"; playSfx("ui_hover"); }, on ? "rgba(60,48,18,0.98)" : "rgba(20,22,30,0.96)", on ? "#ffd35a" : "rgba(255,255,255,0.18)");
      var im = crPropImg(p);
      if (imgReady(im)) { var sc = Math.min(44 / p.w, 36 / p.h); ctx.drawImage(im, x + 26 - p.w * sc / 2, y0p(p, sc), p.w * sc, p.h * sc); }
      labelText(p.name.replace(/ \(walkable\)/, ""), x + 26, 85, 7, p.solid.length ? "#c8ccd4" : "#8ae0b0", "center", 700);
    })(j2);
    drawMenuButton("▶", 30 + per * 56, 34, 20, 54, function () { ed.pal = Math.min(Math.ceil(pal.length / per) - 1, ed.pal + 1); }, "rgba(30,34,46,0.95)", "#9aa0ac");
    labelText((V.ok ? "✔ " : "✖ ") + V.msg, 6, 104, 10, V.ok ? "#8ae0b0" : "#ff8a7a", "left", 800);
    labelText(ed.map.props.length + " / " + CR.maxProps + " objects  •  click an object to move it  •  drag to paint a row  •  right-click erases  •  G grid", 6, 114, 8, "#8a909c", "left", 600);
  }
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
};

// ---------------------------------------------------------------------
// playing: the placed enemies are exactly who you fight
// ---------------------------------------------------------------------
var customSpawnQ = null;
function crPlan(map, lv) {
  if (!map || map.v !== 2 || !map.enemies || !map.enemies.length) return null;
  var L = LEVELS[Math.max(1, Math.min(LEVELS.length, lv || 3)) - 1], pool = [];
  (L && L.waves || [["grunt"]]).forEach(function (w) { w.forEach(function (t) { var d = ENEMY_TYPES[t]; if (d && !d.boss && !d.ship) pool.push(t); }); });
  if (!pool.length) pool = ["grunt", "spitter"];
  var list = map.enemies.slice(0, CR.maxEnemies).map(function (e) {
    var t = e[2] && ENEMY_TYPES[e[2]] && CR_ENEMIES.indexOf(e[2]) >= 0 ? e[2] : pool[Math.floor(Math.random() * pool.length)];
    return { t: t, x: e[0], y: e[1] };
  });
  if (map.arrive === "all") return [list];
  var n = list.length, k = n <= 4 ? 1 : n <= 10 ? 2 : 3, size = Math.ceil(n / k), out = [];
  for (var i = 0; i < n; i += size) out.push(list.slice(i, i + size));
  return out;
}
var _s40_beginPractice = beginPractice;
beginPractice = function (cfg) {
  if (customPlay) { customPlay.plan = crPlan(customPlay.map, cfg.level); customPlay.cleared = false; }
  customSpawnQ = null;
  return _s40_beginPractice(cfg);
};
function crCustomPlan() { return customPlay && customPlay.plan && gameMode === "practice" && encounterType === "trap" ? customPlay.plan : null; }
var _s40_levelCfg = levelCfg;
levelCfg = function () {
  var c = _s40_levelCfg(), P = crCustomPlan();
  if (!P || !c) return c;
  var o = {}; for (var k in c) o[k] = c[k];
  o.waves = P.map(function (w) { return w.map(function (e) { return e.t; }); });
  return o;
};
var _s40_buildWaveQueue = buildWaveQueue;
buildWaveQueue = function (i) {
  var P = crCustomPlan();
  if (!P) return _s40_buildWaveQueue(i);
  var w = P[Math.min(i, P.length - 1)];
  customSpawnQ = {};
  for (var n = 0; n < w.length; n++) (customSpawnQ[w[n].t] = customSpawnQ[w[n].t] || []).push([w[n].x, w[n].y]);
  return w.map(function (e) { return e.t; });
};
var _s40_spawnPointFor = spawnPointFor;
spawnPointFor = function (t) {
  if (crCustomPlan() && customSpawnQ && customSpawnQ[t] && customSpawnQ[t].length) return customSpawnQ[t].shift();
  return _s40_spawnPointFor(t);
};
var _s40_updateTrap = updateTrap;
updateTrap = function () {
  _s40_updateTrap();
  var P = crCustomPlan();
  // fewer than three waves: the last one you placed ends the fight
  if (P && !customPlay.cleared && gameState === "encounter" && wave.index >= P.length - 1 && wave.queue.length === 0 && wave.pause > 0 && wave.pause <= 44 && aliveEnemies() === 0 && !playerDead) {
    customPlay.cleared = true; wave.pause = 1e9; goExitReady();
  }
};
