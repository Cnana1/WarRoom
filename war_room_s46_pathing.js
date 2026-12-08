// =====================================================================
// WAR ROOM - STEP 46: ENEMIES PATH AROUND COVER
//   Enemies used to walk straight at you and only side-step when they
//   bumped into something, so standing behind a crate or a wall made them
//   push against it forever.  Now:
//   * a walking map of the room (one per enemy size) is rebuilt as you move:
//     every reachable spot knows the shortest way to you
//   * when an enemy can't walk straight to you, it follows that map around
//     the obstacle, cutting corners as soon as it can see a straight line
//   * shooters that lose sight of you for about a second come round the
//     cover to find a firing line instead of waiting behind it
//   * bosses (scripted moves) and fliers (they go over cover) are unchanged
// =====================================================================

var PATH = { cell: 10, rebuild: 15, lookAhead: 10, losEvery: 4, seekAfter: 55 };
var _s46_free = {}, _s46_field = {}, _s46_tick = 0;
function s46Class(e) { var s = Math.max(e.w, e.h) - 4; return s <= 20 ? 20 : s <= 28 ? 28 : s <= 36 ? 36 : s <= 48 ? 48 : 66; }
function s46ObsKey() {
  var o = arenaObstacles(), k = (currentArena ? currentArena.id : "none") + ":" + o.length;
  if (o.length) { var a = o[0], b = o[o.length - 1]; k += ":" + a.join(",") + ":" + b.join(","); }
  return k;
}
// free cells for a body of size s
function s46FreeGrid(s) {
  var key = s46ObsKey() + "|" + s;
  if (_s46_free[key]) return _s46_free[key];
  var G = PATH.cell, cols = Math.ceil(CANVAS_W / G), rows = Math.ceil(CANVAS_H / G), free = new Uint8Array(cols * rows), h = s / 2;
  for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
    var x = c * G + G / 2, y = r * G + G / 2;
    if (x - h < 12 || x + h > CANVAS_W - 12 || y - h < WALL_BOTTOM || y + h > CANVAS_H) continue;
    if (!rectBlocked(x - h, y - h, s, s)) free[r * cols + c] = 1;
  }
  var n = 0; for (var kk in _s46_free) n++;
  if (n > 40) _s46_free = {};
  return (_s46_free[key] = { free: free, cols: cols, rows: rows, s: s });
}
// distance-to-player for every free cell (breadth first from the player)
function s46Field(s) {
  var F = s46FreeGrid(s), G = PATH.cell, pc = Math.floor(playerCenterX() / G), pr = Math.floor((playerCenterY() + 6) / G);
  var key = F.s + "|" + s46ObsKey(), cur = _s46_field[key];
  if (cur && cur.pc === pc && cur.pr === pr && _s46_tick - cur.at < PATH.rebuild * 4) return cur;
  if (cur && _s46_tick - cur.at < PATH.rebuild && Math.abs(cur.pc - pc) + Math.abs(cur.pr - pr) < 3) return cur;
  var cols = F.cols, rows = F.rows, dist = new Int16Array(cols * rows); dist.fill(-1);
  var q = new Int32Array(cols * rows), qh = 0, qt = 0;
  for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) {          // seed: free cells around the player
    var c = pc + dx, r = pr + dy;
    if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
    var k = r * cols + c;
    if (F.free[k] && dist[k] < 0) { dist[k] = Math.abs(dx) + Math.abs(dy); q[qt++] = k; }
  }
  while (qh < qt) {
    var k2 = q[qh++], kc = k2 % cols, kr = (k2 / cols) | 0, d = dist[k2] + 1;
    if (kc > 0 && F.free[k2 - 1] && dist[k2 - 1] < 0) { dist[k2 - 1] = d; q[qt++] = k2 - 1; }
    if (kc < cols - 1 && F.free[k2 + 1] && dist[k2 + 1] < 0) { dist[k2 + 1] = d; q[qt++] = k2 + 1; }
    if (kr > 0 && F.free[k2 - cols] && dist[k2 - cols] < 0) { dist[k2 - cols] = d; q[qt++] = k2 - cols; }
    if (kr < rows - 1 && F.free[k2 + cols] && dist[k2 + cols] < 0) { dist[k2 + cols] = d; q[qt++] = k2 + cols; }
  }
  return (_s46_field[key] = { dist: dist, free: F.free, cols: cols, rows: rows, s: F.s, pc: pc, pr: pr, at: _s46_tick });
}
// can a body of size s slide straight from a to b?
function s46Clear(ax, ay, bx, by, s) {
  var dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy), n = Math.max(1, Math.ceil(L / 6)), h = s / 2;
  for (var i = 1; i <= n; i++) { var x = ax + dx * i / n, y = ay + dy * i / n; if (rectBlocked(x - h, y - h, s, s)) return false; }
  return true;
}
function s46Applies(e) { return e && !e.dead && e.def && !e.boss && !e.def.boss && !e.def.flier && !e.def.ship && (gameState === "encounter" || gameState === "exitReady"); }
function s46Sees(e) {
  if (e._losAt !== undefined && _s46_tick - e._losAt < PATH.losEvery) return e._los;
  e._losAt = _s46_tick;
  e._los = s46Clear(e.x, e.y, playerCenterX(), playerCenterY(), s46Class(e));
  return e._los;
}
// the point to walk to next on the way to the player
function s46Waypoint(e) {
  if (e._wpAt !== undefined && _s46_tick - e._wpAt < 6 && e._wp) return e._wp;
  e._wpAt = _s46_tick; e._wp = null;
  var s = s46Class(e), F = s46Field(s), G = PATH.cell, c = Math.floor(e.x / G), r = Math.floor(e.y / G), cols = F.cols;
  var k = r * cols + c;
  if (c < 0 || r < 0 || c >= cols || r >= F.rows) return null;
  if (F.dist[k] < 0) {                                         // standing between cells: use the best neighbour
    var best = -1, bd = 1e9;
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var kk = (r + dy) * cols + c + dx; if (F.dist[kk] >= 0 && F.dist[kk] < bd) { bd = F.dist[kk]; best = kk; } }
    if (best < 0) return null;
    k = best;
  }
  // follow the slope down, keep the furthest cell still in a straight line
  var path = k, far = k;
  for (var step = 0; step < PATH.lookAhead; step++) {
    var pc2 = path % cols, pr2 = (path / cols) | 0, nxt = -1, nd = F.dist[path];
    for (var ddy = -1; ddy <= 1; ddy++) for (var ddx = -1; ddx <= 1; ddx++) {
      if (!ddx && !ddy) continue;
      var nc = pc2 + ddx, nr = pr2 + ddy; if (nc < 0 || nr < 0 || nc >= cols || nr >= F.rows) continue;
      var nk = nr * cols + nc;
      if (F.dist[nk] < 0 || F.dist[nk] >= nd) continue;
      if (ddx && ddy && (!F.free[pr2 * cols + nc] || !F.free[nr * cols + pc2])) continue;   // no squeezing past corners
      nd = F.dist[nk]; nxt = nk;
    }
    if (nxt < 0) break;
    path = nxt;
    var tx = (path % cols) * G + G / 2, ty = ((path / cols) | 0) * G + G / 2;
    if (s46Clear(e.x, e.y, tx, ty, s)) far = path; else if (step > 2) break;
    if (F.dist[path] === 0) break;
  }
  e._wp = [(far % cols) * G + G / 2, ((far / cols) | 0) * G + G / 2];
  if (Math.hypot(e._wp[0] - e.x, e._wp[1] - e.y) < 3) e._wp = [(path % cols) * G + G / 2, ((path / cols) | 0) * G + G / 2];
  return e._wp;
}
var _s46_moveEnemy = moveEnemy;
moveEnemy = function (e, dx, dy) {
  if (e) e._mvTick = _s46_tick;
  if (!s46Applies(e) || e._pathing) return _s46_moveEnemy.apply(this, arguments);
  var mag = Math.sqrt(dx * dx + dy * dy);
  if (mag < 0.01) return _s46_moveEnemy.apply(this, arguments);
  var px = playerCenterX() - e.x, py = playerCenterY() - e.y, pl = Math.sqrt(px * px + py * py) || 1;
  var toward = (dx * px + dy * py) / (mag * pl);
  var seeking = !!e._seek;
  if ((toward > 0.35 || seeking) && !s46Sees(e)) {
    var wp = s46Waypoint(e);
    if (wp) {
      var wx = wp[0] - e.x, wy = wp[1] - e.y, wl = Math.sqrt(wx * wx + wy * wy);
      if (wl > 0.5) { dx = wx / wl * mag; dy = wy / wl * mag; e.sideTimer = 0; e.pathing = true; }
    }
  } else e.pathing = false;
  return _s46_moveEnemy.call(this, e, dx, dy);
};
// shooters (and anything that keeps its distance) come looking when they can't see you
var _s46_updateEnemies = updateEnemies;
updateEnemies = function () {
  _s46_tick++;
  var r = _s46_updateEnemies.apply(this, arguments);
  if (gameState !== "encounter" && gameState !== "exitReady") return r;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (!s46Applies(e) || e.state === "spawn" || e.frozen > 0 || e.stunT > 0) continue;
    var sees = s46Sees(e);
    e._blindT = sees ? 0 : (e._blindT || 0) + 1;
    var ranged = !!(e.def.prefMin || e.def.weapon === "gun");
    e._seek = ranged && e._blindT > PATH.seekAfter;
    if (e._seek && e._mvTick !== _s46_tick) {           // its own AI didn't move it this tick (aiming / waiting)
      var wp = s46Waypoint(e);
      if (wp) {
        var sp = (e.def.speed || 2) * (e.slowT > 0 ? 0.5 : 1) * 0.9, wx = wp[0] - e.x, wy = wp[1] - e.y, wl = Math.sqrt(wx * wx + wy * wy) || 1;
        e._pathing = true;
        var moved = _s46_moveEnemy(e, wx / wl * sp, wy / wl * sp);
        e._pathing = false;
        e.moving = e.moving || moved > 0.3; e.face = Math.atan2(wy, wx);
      }
    }
  }
  return r;
};
