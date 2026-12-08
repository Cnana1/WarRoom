// =====================================================================
// WAR ROOM - STEP 43: ENEMIES NEVER SPAWN STUCK
//   Some arena spawn points sit inside (or half inside) crates, pools and
//   walls - 168 enemy/spawn combinations across the arenas - and an enemy
//   whose body overlaps an obstacle can't move in any direction.  Others
//   could appear in a pocket walled off from the player.
//   * every new enemy is checked: if its body overlaps an obstacle or the
//     spot can't be walked to from the player's side of the room, it is
//     moved to the nearest spot that is free AND reachable
//   * enemies are re-checked twice a second during fights (knockback,
//     the solid chest, creator maps...), with the same fix
//   * bosses, fliers and ships keep their scripted positions
// =====================================================================

var UNSTICK = { cell: 8, every: 30, maxR: 48 };
var _s43_flood = {};
function s43Box(w, h, cx, cy) { return [cx - w / 2 + 2, cy - h / 2 + 2, w - 4, h - 4]; }
function s43Free(w, h, cx, cy) {
  var b = s43Box(w, h, cx, cy);
  if (cx - w / 2 < 12 || cx + w / 2 > CANVAS_W - 12 || cy - h / 2 < WALL_BOTTOM || cy + h / 2 > CANVAS_H) return false;
  return !rectBlocked(b[0], b[1], b[2], b[3]);
}
// which cells an enemy of this size can stand on and reach from the player's start
function s43Reach(w, h) {
  if (!currentArena) return null;
  var obs = arenaObstacles(), key = currentArena.id + "|" + w + "x" + h + "|" + obs.length + "|" + (obs.length ? obs[obs.length - 1].join(",") : "");
  if (_s43_flood[key]) return _s43_flood[key];
  var G = UNSTICK.cell, cols = Math.ceil(CANVAS_W / G), rows = Math.ceil(CANVAS_H / G), seen = new Uint8Array(cols * rows);
  var s = currentArena.playerStart || [320, 436], c0 = Math.floor(s[0] / G), r0 = Math.floor(s[1] / G), start = -1;
  // nearest free cell to the player's start
  for (var rad = 0; rad < 30 && start < 0; rad++) for (var dy = -rad; dy <= rad && start < 0; dy++) for (var dx = -rad; dx <= rad; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
    var c = c0 + dx, r = r0 + dy;
    if (c >= 0 && r >= 0 && c < cols && r < rows && s43Free(w, h, c * G + G / 2, r * G + G / 2)) { start = r * cols + c; break; }
  }
  if (start >= 0) {
    var q = [start]; seen[start] = 1;
    while (q.length) {
      var k = q.pop(), kc = k % cols, kr = (k / cols) | 0, nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var i = 0; i < 4; i++) {
        var nc = kc + nb[i][0], nr = kr + nb[i][1], n = nr * cols + nc;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || seen[n]) continue;
        if (!s43Free(w, h, nc * G + G / 2, nr * G + G / 2)) continue;
        seen[n] = 1; q.push(n);
      }
    }
  }
  var out = { seen: seen, cols: cols, rows: rows, ok: start >= 0 };
  var n2 = 0; for (var kk in _s43_flood) n2++;
  if (n2 > 60) _s43_flood = {};
  _s43_flood[key] = out;
  return out;
}
function s43Applies(e) { return e && !e.dead && e.def && !e.def.boss && !e.def.ship && !e.def.flier && !e.boss && e.state !== "dying"; }
function s43Fine(e) {
  if (!s43Free(e.w, e.h, e.x, e.y)) return false;
  var R = s43Reach(e.w, e.h);
  if (!R || !R.ok) return true;
  var G = UNSTICK.cell, c = Math.floor(e.x / G), r = Math.floor(e.y / G);
  // the centre cell or a neighbour counts (grid rounding)
  for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var cc = c + dx, rr = r + dy; if (cc >= 0 && rr >= 0 && cc < R.cols && rr < R.rows && R.seen[rr * R.cols + cc]) return true; }
  return false;
}
function s43Relocate(e) {
  var R = s43Reach(e.w, e.h), G = UNSTICK.cell, c0 = Math.floor(e.x / G), r0 = Math.floor(e.y / G);
  for (var rad = 1; rad <= UNSTICK.maxR; rad++) for (var dy = -rad; dy <= rad; dy++) for (var dx = -rad; dx <= rad; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
    var c = c0 + dx, r = r0 + dy;
    if (c < 0 || r < 0 || (R && (c >= R.cols || r >= R.rows))) continue;
    if (R && R.ok && !R.seen[r * R.cols + c]) continue;
    var x = c * G + G / 2, y = r * G + G / 2;
    if (s43Free(e.w, e.h, x, y)) { e.x = x; e.y = y; e.stuck = 0; e.unstuck = (e.unstuck || 0) + 1; return true; }
  }
  return false;
}
function s43Check(e) { if (s43Applies(e) && !s43Fine(e)) s43Relocate(e); }

var _s43_makeEnemy = makeEnemy;
makeEnemy = function (typeId, x, y) {
  var e = _s43_makeEnemy.apply(this, arguments);
  try { s43Check(e); } catch (x2) {}
  return e;
};
var _s43_tick = 0;
var _s43_updateEnemies = updateEnemies;
updateEnemies = function () {
  var r = _s43_updateEnemies.apply(this, arguments);
  if (++_s43_tick % UNSTICK.every === 0) for (var i = 0; i < enemies.length; i++) { try { s43Check(enemies[i]); } catch (x) {} }
  return r;
};
