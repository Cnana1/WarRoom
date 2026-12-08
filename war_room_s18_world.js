// =====================================================================
// WAR ROOM - STEP 18: ACT II WORLD (Levels 6-8)
//   * Verdant Ruins (jungle), Drowned Fleet (dock / submarine / deck),
//     Dragon Spire (storm-swept castle): themes, fonts, music, story
//   * new enemy behaviours: pouncing stalkers, spore zombies, slam golems,
//     drowned sailors that rise from the water, harpoon pulls, brass divers,
//     flying wyrmlings, fire-circle cultists and the Mimic mini-boss
//   * three bosses: the Ruin Golem (stone plates + gapped shockwave rings),
//     the Leviathan (surfaces at the rails, rogue waves) and the Ashen Dragon
//     (breath, tail, meteor rain, flight + dive)
//   * level hazards: quicksand + thorns, rogue waves, lightning + wind
//   * Level 1 fix: power-up altars never sit on the spawn point
// =====================================================================

// ---------------------------------------------------------------------
// themes, fonts, music, trophies
// ---------------------------------------------------------------------
THEMES.l6 = { font: "Caesar Dressing", w: "", s: 1.0, accent: "#b6e36a", accent2: "#5fbf3a", glow: "rgba(170,240,100,0.5)", hall: "l6", door: "vine", ink: "#efffd8" };
THEMES.l7 = { font: "Pirata One", w: "", s: 1.12, accent: "#6fd6e8", accent2: "#e2b45c", glow: "rgba(110,220,240,0.5)", hall: "l7", door: "port", ink: "#e8fbff" };
THEMES.l8 = { font: "Grenze Gotisch", w: "700 ", s: 1.0, accent: "#ff8a4c", accent2: "#ff4a2a", glow: "rgba(255,120,60,0.55)", hall: "l8", door: "dragon", ink: "#ffe8dc" };
if (typeof FONT_FACES !== "undefined") FONT_FACES.push('"Caesar Dressing"', '"Pirata One"', '"Grenze Gotisch"');
CUTSCENE_MUSIC.boss_golem = "level6"; CUTSCENE_MUSIC.boss_leviathan = "level7"; CUTSCENE_MUSIC.boss_dragon = "level8";
CUTSCENE_MUSIC.act2 = "level6"; CUTSCENE_MUSIC.origin_corsair = "menu"; CUTSCENE_MUSIC.origin_dragoon = "menu";
BOSS_TROPHY.golem = "boss_golem"; BOSS_TROPHY.leviathan = "boss_leviathan"; BOSS_TROPHY.dragon = "boss_dragon";
KIND_IMG.dart = "fx3/dart.png"; KIND_SIZE.dart = [22, 6];
KIND_IMG.harpoon = "fx3/harpoon.png"; KIND_SIZE.harpoon = [44, 10];
KIND_IMG.water = "fx3/water.png"; KIND_SIZE.water = [24, 24];
KIND_IMG.boulder = "fx2/proj_rock.png"; KIND_SIZE.boulder = [30, 30];

// difficulty curve: Act II grows gently; Survival keeps its old base (it used LEVELS_TOTAL)
levelHpMult = function () {
  if (gameMode === "survival") return (1 + 0.35 * 4) * (1 + SURVIVAL.hpPerWave * Math.max(0, survival.wave - 1));
  var l = Math.max(1, level);
  return l <= 5 ? 1 + 0.35 * (l - 1) : 2.4 + 0.2 * (l - 5);
};
levelDmgMult = function () {
  var l = gameMode === "survival" ? 5 : Math.min(level, LEVELS_TOTAL);
  return 1 + 0.15 * (Math.max(1, l) - 1);
};
levelXpMult = function () {
  var l = gameMode === "survival" ? 5 : Math.min(level, LEVELS_TOTAL);
  return 1 + XP_LEVEL_SCALE * (Math.max(1, l) - 1);
};

// ---------------------------------------------------------------------
// Level 1 fix: altars keep their distance from where you appear
// ---------------------------------------------------------------------
altarSpots = function () {
  var start = (currentArena && currentArena.playerStart) || [320, 436];
  var all = (currentArena && currentArena.itemSpots) ? currentArena.itemSpots.slice() : [];
  var far = all.filter(function (p) { return Math.hypot(p[0] - start[0], p[1] - start[1]) >= 130; });
  if (far.length < 3) far = [[170, 290], [320, 250], [470, 290]];
  far.sort(function (a, b) { return a[0] - b[0]; });
  var n = far.length;
  return [far[0], far[Math.floor(n / 2)], far[n - 1]];
};

// ---------------------------------------------------------------------
// Act II interlude after Level 5
// ---------------------------------------------------------------------
var _s18_afterLevel = afterLevel;
afterLevel = function () {
  if (gameMode === "campaign" && level === 5 && LEVELS_TOTAL > 5 && typeof shouldAutoPlay === "function" && shouldAutoPlay("act2")) {
    startCutscene("act2", function () { _s18_afterLevel(); });
    return;
  }
  _s18_afterLevel();
};

// ---------------------------------------------------------------------
// forces on the player: harpoon pull, wind, quicksand
// ---------------------------------------------------------------------
var playerPull = null;       // { vx, vy, t }
var windGust = null;         // { dir, t, max }
function pushPlayer(dx, dy) {
  var res = moveWithObstacles(PlayerX, PlayerY, PlayerWidth, PlayerHeight, dx, dy,
    { minX: 0, maxX: CANVAS_W - PlayerWidth, minY: 130, maxY: CANVAS_H - PlayerHeight }, PLAYER_FEET);
  PlayerX = res.x; PlayerY = res.y;
}
function inEllipse(x, y, z) { var dx = (x - z[0]) / z[2], dy = (y - z[1]) / z[3]; return dx * dx + dy * dy <= 1; }
function inSlowZone(x, y) {
  var zs = currentArena && currentArena.slowZones;
  if (!zs) return false;
  for (var i = 0; i < zs.length; i++) if (inEllipse(x, y, zs[i])) return true;
  return false;
}

var _s18_movePlayer = movePlayer;
movePlayer = function () {
  if (gameState === "encounter" && inSlowZone(playerCenterX(), playerCenterY() + 8)) slowTimer = Math.max(slowTimer, 2);
  var r = _s18_movePlayer();
  if (playerPull && playerPull.t > 0 && !playerDead) {
    pushPlayer(playerPull.vx, playerPull.vy);
    playerPull.t--;
    if (playerPull.t <= 0) playerPull = null;
  }
  if (windGust && gameState === "encounter" && !playerDead) pushPlayer(windGust.dir * 1.25, 0);
  return r;
};

// ---------------------------------------------------------------------
// shared world effects: strikes (lightning / meteors / dives), rings, waves
// ---------------------------------------------------------------------
var strikes = [];   // { x, y, r, t, warn, dmg, kind, burn }
var rings = [];     // { x, y, r, speed, gap, gapHalf, dmg, max, hit }
var seaWaves = [];  // { dir, x, gapY, gapH, speed, dmg, warn, hit }
var ripples = [];   // cosmetic water rings

function addStrike(x, y, r, warn, dmg, kind, extra) {
  var s = { x: x, y: y, r: r, t: 0, warn: warn, dmg: dmg, kind: kind || "lightning" };
  if (extra) for (var k in extra) s[k] = extra[k];
  strikes.push(s);
  return s;
}

function updateWorldFx() {
  var pcx = playerCenterX(), pcy = playerCenterY(), lm = levelDmgMult();
  for (var i = strikes.length - 1; i >= 0; i--) {
    var s = strikes[i];
    s.t++;
    if (s.t === s.warn) {
      var d = Math.hypot(pcx - s.x, pcy - s.y);
      if (d < s.r + 8 && damagePlayer(s.dmg * lm)) {
        if (s.burn) applyBurn(s.burn);
        if (s.knock) { var a = Math.atan2(pcy - s.y, pcx - s.x); playerPull = { vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, t: 5 }; }
      }
      if (s.kind === "lightning") { playSfx("lightning", { x: s.x, vol: 0.8 }); addSparks(s.x, s.y, "#fff6c8", 16); }
      else { spawnExplosion(s.x, s.y, s.r * 1.6); playSfx(s.kind === "meteor" ? "explosion_small" : "explosion", { x: s.x }); }
      if (s.onHit) s.onHit(s);
      addShakeSafe(s.kind === "dive" ? 7 : 3, 8);
    }
    if (s.t > s.warn + 12) strikes.splice(i, 1);
  }
  for (var j = rings.length - 1; j >= 0; j--) {
    var g = rings[j];
    g.r += g.speed;
    if (!g.hit && !playerDead) {
      var dd = Math.hypot(pcx - g.x, pcy - g.y);
      if (Math.abs(dd - g.r) < 9) {
        var ang = Math.atan2(pcy - g.y, pcx - g.x);
        if (Math.abs(angleDiff(ang, g.gap)) > g.gapHalf) { if (damagePlayer(g.dmg * lm)) g.hit = true; }
      }
    }
    if (g.r > g.max) rings.splice(j, 1);
  }
  for (var w = seaWaves.length - 1; w >= 0; w--) {
    var v = seaWaves[w];
    if (v.warn > 0) { v.warn--; if (v.warn === 0) playSfx("wave_crash", { vol: 0.8 }); continue; }
    v.x += v.dir * v.speed;
    var px = pcx;
    if (!v.hit && !playerDead && Math.abs(px - v.x) < 18 && !(pcy > v.gapY && pcy < v.gapY + v.gapH)) {
      if (damagePlayer(v.dmg * lm)) { v.hit = true; playerPull = { vx: v.dir * 6, vy: 0, t: 6 }; }
    }
    for (var e2 = 0; e2 < enemies.length; e2++) {
      var en = enemies[e2];
      if (en.dead || en.boss || en.def.flier || Math.abs(en.x - v.x) > 18) continue;
      if (en.y > v.gapY && en.y < v.gapY + v.gapH) continue;
      en.kbx += v.dir * 3;
    }
    if (v.x < -30 || v.x > CANVAS_W + 30) seaWaves.splice(w, 1);
  }
  for (var r = ripples.length - 1; r >= 0; r--) { ripples[r].t++; if (ripples[r].t > ripples[r].max) ripples.splice(r, 1); }
  if (windGust) { windGust.t--; if (windGust.t <= 0) windGust = null; }
}

function addShakeSafe(m, t) { if (typeof addShake === "function") addShake(m, t); }

function drawWorldFxUnder() {
  // sea lane shimmer + ripples (under everything that stands on the deck)
  var lanes = currentArena && currentArena.seaLanes;
  if (lanes) {
    ctx.save(); ctx.strokeStyle = "rgba(180,225,255,0.25)"; ctx.lineWidth = 1;
    for (var i = 0; i < lanes.length; i++) {
      for (var k = 0; k < 6; k++) {
        var y = WALL_BOTTOM + ((animClock * 0.6 + k * 61) % (CANVAS_H - WALL_BOTTOM));
        ctx.beginPath(); ctx.moveTo(lanes[i][0] + 4, y); ctx.lineTo(lanes[i][1] - 6, y + Math.sin(animClock * 0.05 + k) * 3); ctx.stroke();
      }
    }
    ctx.restore();
  }
  for (var r = 0; r < ripples.length; r++) {
    var rp = ripples[r], k2 = rp.t / rp.max;
    ctx.save(); ctx.globalAlpha = 0.6 * (1 - k2); ctx.strokeStyle = rp.col || "#bfe8ff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(rp.x, rp.y, 6 + 26 * k2, (6 + 26 * k2) * 0.45, 0, 0, TWO_PI); ctx.stroke(); ctx.restore();
  }
  // strike warnings
  for (var s = 0; s < strikes.length; s++) {
    var st = strikes[s];
    if (st.t >= st.warn) continue;
    var a = st.t / st.warn;
    ctx.save();
    var col = st.kind === "cannon" ? "255,214,90" : st.kind === "lightning" ? "255,240,160" : st.kind === "meteor" ? "255,120,60" : "255,80,60";
    ctx.fillStyle = "rgba(" + col + "," + (0.08 + 0.25 * a) + ")";
    ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = "rgba(" + col + ",0.9)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, TWO_PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(st.x, st.y, st.r * a, 0, TWO_PI); ctx.stroke();
    ctx.restore();
  }
}

function drawWorldFxOver() {
  for (var s = 0; s < strikes.length; s++) {
    var st = strikes[s];
    if (st.t < st.warn) {
      if (st.kind === "meteor") {          // falling rock
        var k = st.t / st.warn, my = st.y - 300 * (1 - k), mx = st.x + 120 * (1 - k);
        ctx.save(); ctx.fillStyle = "#ffb060"; ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(mx, my, 6 + 6 * k, 0, TWO_PI); ctx.fill();
        ctx.strokeStyle = "rgba(255,150,60,0.6)"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 30, my - 60); ctx.stroke(); ctx.restore();
      }
      continue;
    }
    if (st.kind === "lightning" && st.t < st.warn + 6) {
      ctx.save(); ctx.strokeStyle = "rgba(255,255,230,0.95)"; ctx.lineWidth = 3;
      ctx.beginPath(); var x = st.x, y = 0; ctx.moveTo(x, y);
      while (y < st.y) { x += (Math.random() * 2 - 1) * 14; y += 26; ctx.lineTo(x, Math.min(y, st.y)); }
      ctx.stroke(); ctx.restore();
      ctx.save(); ctx.globalAlpha = 0.18 * (1 - (st.t - st.warn) / 6); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); ctx.restore();
    }
  }
  for (var i = 0; i < rings.length; i++) {
    var g = rings[i];
    ctx.save();
    ctx.strokeStyle = g.col || "rgba(150,255,230,0.85)"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r, g.gap + g.gapHalf, g.gap - g.gapHalf + TWO_PI); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r, g.gap + g.gapHalf, g.gap - g.gapHalf + TWO_PI); ctx.stroke();
    ctx.restore();
  }
  for (var w = 0; w < seaWaves.length; w++) {
    var v = seaWaves[w];
    ctx.save();
    if (v.warn > 0) {
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(animClock * 0.4);
      ctx.fillStyle = "rgba(120,200,255,0.25)"; ctx.fillRect(0, WALL_BOTTOM, CANVAS_W, CANVAS_H - WALL_BOTTOM);
      ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(0, v.gapY, CANVAS_W, v.gapH);
      ctx.globalAlpha = 1; ctx.fillStyle = "#e8fbff"; ctx.font = ufont(13, 700); ctx.textAlign = "center";
      ctx.fillText(v.dir > 0 ? ">>>" : "<<<", v.dir > 0 ? 90 : CANVAS_W - 90, v.gapY - 6);
    } else {
      var g2 = ctx.createLinearGradient(v.x - 24, 0, v.x + 24, 0);
      g2.addColorStop(0, "rgba(60,140,200,0)"); g2.addColorStop(0.5, "rgba(200,240,255,0.9)"); g2.addColorStop(1, "rgba(60,140,200,0)");
      ctx.fillStyle = g2;
      ctx.fillRect(v.x - 24, WALL_BOTTOM, 48, v.gapY - WALL_BOTTOM);
      ctx.fillRect(v.x - 24, v.gapY + v.gapH, 48, CANVAS_H - v.gapY - v.gapH);
    }
    ctx.restore();
  }
  if (windGust) {
    ctx.save(); ctx.strokeStyle = "rgba(220,220,240,0.35)"; ctx.lineWidth = 1.5;
    for (var k3 = 0; k3 < 14; k3++) {
      var yy = WALL_BOTTOM + ((k3 * 37 + animClock * 3) % (CANVAS_H - WALL_BOTTOM));
      var xx = ((k3 * 113 + animClock * 14 * windGust.dir) % (CANVAS_W + 80) + CANVAS_W + 80) % (CANVAS_W + 80) - 40;
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 40 * windGust.dir, yy); ctx.stroke();
    }
    ctx.restore();
  }
}

var _s18_drawPickups = drawPickups;
drawPickups = function () { drawWorldFxUnder(); _s18_drawPickups(); };

var _s18_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () { _s18_drawEncounterScene(); if (gameState === "encounter" || gameState === "exitReady") drawWorldFxOver(); };

// ---------------------------------------------------------------------
// hazards per level (jungle / sea / storm)
// ---------------------------------------------------------------------
var _s18_updateHazardSpawner = updateHazardSpawner;
updateHazardSpawner = function () {
  var rule = hazardRule();
  if (rule !== "jungle" && rule !== "sea" && rule !== "storm") { _s18_updateHazardSpawner(); return; }
  hzTimer--;
  if (hzTimer > 0) return;
  if (rule === "jungle") {
    hzTimer = 150 + Math.floor(Math.random() * 90);
    if (hazards.length < 3) { var p = freePoint(70, 0); addHazard("thorns", p[0], p[1], 34, 260, 34); }
  } else if (rule === "sea") {
    hzTimer = 260 + Math.floor(Math.random() * 140);
    if (encounterType === "trap" && !seaWaves.length) {
      var gy = 170 + Math.random() * 230;
      seaWaves.push({ dir: Math.random() < 0.5 ? 1 : -1, x: 0, gapY: gy, gapH: 70, speed: 7, dmg: 6, warn: 40, hit: false });
      seaWaves[seaWaves.length - 1].x = seaWaves[seaWaves.length - 1].dir > 0 ? -20 : CANVAS_W + 20;
    }
  } else if (rule === "storm") {
    hzTimer = 70 + Math.floor(Math.random() * 60);
    var n = encounterType === "warroom" ? 1 : 2;
    for (var i = 0; i < n; i++) { var q = freePoint(0, 130); addStrike(q[0], q[1], 34, 34, 12, "lightning"); }
    if (!windGust && Math.random() < 0.22) { windGust = { dir: Math.random() < 0.5 ? 1 : -1, t: 90, max: 90 }; playSfx("wind_gust", { vol: 0.7 }); }
  }
};

var _s18_updateHazards = updateHazards;
updateHazards = function () {
  _s18_updateHazards();
  if (playerDead) return;
  var pcx = playerCenterX(), pcy = playerCenterY();
  for (var i = 0; i < hazards.length; i++) {
    var h = hazards[i];
    if (h.type !== "thorns" || h.warn > 0) continue;
    if (Math.hypot(pcx - h.x, pcy - h.y) < h.r) { applySlow(6); h.hitT--; if (h.hitT <= 0) { h.hitT = 16; damagePlayer(3 * levelDmgMult()); } }
  }
};

var _s18_updateEncounterRoom = updateEncounterRoom;
updateEncounterRoom = function () {
  _s18_updateEncounterRoom();
  if (gameState === "encounter") updateWorldFx();
};

function resetWorldFx() { strikes = []; rings = []; seaWaves = []; ripples = []; windGust = null; playerPull = null; }
var _s18_startEncounter = startEncounter;
startEncounter = function (type) { resetWorldFx(); _s18_startEncounter(type); };
var _s18_goExitReady = goExitReady;
goExitReady = function () { resetWorldFx(); _s18_goExitReady(); };
var _s18_startDeath = startDeath;
startDeath = function () { resetWorldFx(); _s18_startDeath(); };

// slow zones and fliers in the enemy loop
var _s18_updateEnemies = updateEnemies;
updateEnemies = function () {
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (!e.dead && !e.def.flier && !e.boss && inSlowZone(e.x, e.y + e.h / 3)) e.slowT = Math.max(e.slowT || 0, 2);
  }
  _s18_updateEnemies();
};

// ---------------------------------------------------------------------
// helpers for the new AIs
// ---------------------------------------------------------------------
function flyMove(e, dx, dy) {
  var b = enemyBounds(e);
  e.x = Math.max(b.minX + e.w / 2, Math.min(b.maxX + e.w / 2, e.x + dx));
  e.y = Math.max(b.minY + e.h / 2, Math.min(b.maxY + e.h / 2, e.y + dy));
  return Math.hypot(dx, dy);
}
function flyBand(e, dx, dy, dist, pMin, pMax, sp) {
  var a = Math.atan2(dy, dx);
  e.face = a;
  e.orbitA = (e.orbitA || 0) + 0.02 * e.orbit;
  var want = dist > pMax ? 1 : dist < pMin ? -1 : 0;
  var tx = Math.cos(a) * want + Math.cos(a + Math.PI / 2) * 0.7 * e.orbit;
  var ty = Math.sin(a) * want + Math.sin(a + Math.PI / 2) * 0.7 * e.orbit;
  var l = Math.hypot(tx, ty) || 1;
  flyMove(e, tx / l * sp, ty / l * sp);
  e.moving = true;
}
function shotExtra(d) { return { burn: d.burn ? d.burn.dur : 0, slow: d.slow ? d.slow.dur : 0, poison: d.poison ? d.poison.dur : 0 }; }
function meleeWindup(e, d, ang, dist, after) {
  e.timer--;
  if (e.timer > d.windup * 0.5) e.face = ang;
  e.animOv = { a: "slash", f: slashFrame(e) };
  if (e.timer <= 0) {
    if (dist <= d.strikeRange && damagePlayer(d.dmg * e.dmgMult)) {
      if (d.poison) applyPoison(d.poison.dur);
      if (d.slow) applySlow(d.slow.dur);
      if (d.burn) applyBurn(d.burn.dur);
    }
    e.state = "recover"; e.timer = d.recover;
    if (after) after();
  }
}
function bark(e, id) { if (typeof sayLine === "function") sayLine(id, e); }

// ---------------------------------------------------------------------
// AIs
// ---------------------------------------------------------------------
AIS.pouncer = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx);
  e.moving = false;
  if (e.atkCd > 0) e.atkCd--;
  e.pounceCd = (e.pounceCd === undefined ? 40 + Math.random() * 40 : e.pounceCd) - 1;
  switch (e.state) {
    case "spawn": e.timer--; if (e.timer <= 0) e.state = "chase"; return;
    case "windup": meleeWindup(e, d, ang, dist); return;
    case "recover": e.animOv = { a: "slash", f: 2 }; e.timer--; if (e.timer <= 0) e.state = "chase"; return;
    case "crouch":
      if (e.timer > d.pounceWind * 0.4) e.dashAng = ang;
      e.face = e.dashAng;
      e.tele = { k: "line", ang: e.dashAng, len: d.pounceRange, w: 22, a: 1 - e.timer / d.pounceWind };
      e.animOv = { a: "slash", f: 0 };
      e.timer--;
      if (e.timer <= 0) { e.state = "pounce"; e.timer = d.pounceTicks; e.hitDone = false; playSfx("pounce_hiss", { x: e.x, vol: 0.6 }); }
      return;
    case "pounce": {
      var m = moveEnemy(e, Math.cos(e.dashAng) * d.pounceSpeed, Math.sin(e.dashAng) * d.pounceSpeed);
      e.moving = true; e.face = e.dashAng; e.animOv = { a: "sprint", f: clockFrameOf(ANIM_META.sprint) };
      if (!e.hitDone && dashHitsPlayer(e)) { damagePlayer(d.pounceDmg * e.dmgMult); e.hitDone = true; }
      e.timer--;
      if (e.timer <= 0 || m < 2) { e.state = "retreat"; e.timer = 22; e.pounceCd = d.pounceCd; }
      return;
    }
    case "retreat":
      moveEnemy(e, -Math.cos(ang) * d.speed * 1.2, -Math.sin(ang) * d.speed * 1.2);
      e.moving = true; e.face = ang; e.timer--;
      if (e.timer <= 0) e.state = "chase";
      return;
  }
  if (dist > d.atkRange * 0.8) chaseMove(e, dx, dy, d.speed); else e.face = ang;
  if (dist <= d.atkRange && e.atkCd <= 0) { e.state = "windup"; e.timer = d.windup; e.atkTotal = d.windup; e.atkCd = d.cooldown; }
  else if (e.pounceCd <= 0 && dist < d.pounceRange && dist > 70) { e.state = "crouch"; e.timer = d.pounceWind; e.dashAng = ang; }
};

AIS.zombie = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx);
  e.moving = false;
  if (e.atkCd > 0) e.atkCd--;
  if (Math.random() < 0.004) playSfx("zombie_groan", { x: e.x, vol: 0.35, vary: 0.15, gap: 900 });
  switch (e.state) {
    case "spawn": e.timer--; if (e.timer <= 0) e.state = "chase"; return;
    case "windup":
      e.timer--;
      if (e.timer > d.windup * 0.5) e.face = ang;
      e.animOv = { a: "slash", f: slashFrame(e) };
      if (e.timer < 5) moveEnemy(e, Math.cos(e.face) * d.lunge * 2, Math.sin(e.face) * d.lunge * 2);
      if (e.timer <= 0) {
        if (dist <= d.strikeRange && damagePlayer(d.dmg * e.dmgMult) && d.poison) applyPoison(d.poison.dur * 0.5);
        e.state = "recover"; e.timer = d.recover;
      }
      return;
    case "recover": e.animOv = { a: "slash", f: 2 }; e.timer--; if (e.timer <= 0) e.state = "chase"; return;
  }
  chaseMove(e, dx, dy, d.speed);
  if (dist <= d.atkRange + 10 && e.atkCd <= 0) { e.state = "windup"; e.timer = d.windup; e.atkTotal = d.windup; e.atkCd = d.cooldown; }
};

function slamAt(e, r, dmg, burn) {
  var dd = Math.hypot(playerCenterX() - e.x, playerCenterY() - e.y);
  if (dd < r && damagePlayer(dmg * e.dmgMult)) {
    if (burn) applyBurn(burn);
    var a = Math.atan2(playerCenterY() - e.y, playerCenterX() - e.x);
    playerPull = { vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, t: 6 };
  }
  spawnExplosion(e.x, e.y + 8, r * 0.9);
  playSfx("golem_stomp", { x: e.x });
  addShakeSafe(4, 8);
}

AIS.slammer = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx);
  e.moving = false;
  if (e.atkCd > 0) e.atkCd--;
  e.slamCd = (e.slamCd === undefined ? 60 : e.slamCd) - 1;
  switch (e.state) {
    case "spawn": e.timer--; if (e.timer <= 0) e.state = "chase"; return;
    case "windup": meleeWindup(e, d, ang, dist); return;
    case "recover": e.animOv = { a: "slash", f: 2 }; e.timer--; if (e.timer <= 0) e.state = "chase"; return;
    case "slam":
      e.tele = { k: "circle", r: d.slamR, a: 1 - e.timer / d.slamWind };
      e.animOv = { a: "slash", f: e.timer > d.slamWind * 0.3 ? 0 : 1 };
      e.timer--;
      if (e.timer <= 0) { slamAt(e, d.slamR, d.slamDmg, d.burn ? d.burn.dur : 0); e.state = "recover"; e.timer = d.recover + 8; e.slamCd = d.slamCd; }
      return;
  }
  if (dist > d.atkRange * 0.8) chaseMove(e, dx, dy, d.speed); else e.face = ang;
  if (e.slamCd <= 0 && dist < d.slamR * 0.9) { e.state = "slam"; e.timer = d.slamWind; }
  else if (dist <= d.atkRange && e.atkCd <= 0) { e.state = "windup"; e.timer = d.windup; e.atkTotal = d.windup; e.atkCd = d.cooldown; }
};

AIS.drowned = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx);
  if (e.state === "spawn" && !e.rose) {          // rising from the water
    e.submergedT = e.submergedT === undefined ? d.submerge : e.submergedT - 1;
    if (e.submergedT % 12 === 0) ripples.push({ x: e.x, y: e.y + 10, t: 0, max: 22 });
    if (e.submergedT <= 0) { e.rose = true; e.timer = 6; playSfx("splash", { x: e.x, vol: 0.6 }); if (Math.random() < 0.35) bark(e, "bark_sailor1"); }
    return;
  }
  AIS.charger(e, dx, dy, dist);
};

AIS.harpooner = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx);
  e.moving = false;
  if (e.fireFlash > 0) e.fireFlash--;
  if (e.state === "spawn") { e.timer--; if (e.timer <= 0) e.state = "move"; return; }
  if (e.state === "aim") {
    e.face = ang; e.timer--;
    e.animOv = { a: "shoot", f: 1 };
    e.tele = { k: "aim", ang: ang, a: 1 - e.timer / d.windup, len: 260 };
    if (e.timer <= 0) {
      fireShot(e.x + Math.cos(ang) * 16, e.y + Math.sin(ang) * 16, ang, d.shotSpeed, d.dmg * e.dmgMult, "harpoon",
               { r: 6, harpoonFrom: e, life: 60 });
      playSfx("harpoon_fire", { x: e.x });
      if (Math.random() < 0.3) bark(e, "bark_harpooner1");
      e.fireFlash = 4; e.state = "move"; e.shotTimer = d.shotMin + Math.floor(Math.random() * (d.shotMax - d.shotMin));
    }
    return;
  }
  bandMove(e, dx, dy, dist, d.prefMin, d.prefMax, d.speed);
  e.shotTimer--;
  if (e.shotTimer <= 0 && dist < 300) { e.state = "aim"; e.timer = d.windup; e.atkTotal = d.windup; }
};
// a harpoon that lands drags you toward its thrower
(function () {
  var prevUpdate = updateEnemyShots;
  updateEnemyShots = function () {
    var list = enemyShots.filter(function (s) { return s.kind === "harpoon"; });
    prevUpdate();
    for (var k = 0; k < list.length; k++) {
      var s = list[k];
      if (enemyShots.indexOf(s) >= 0) continue;              // still flying
      var hit = Math.hypot(s.x - playerCenterX(), s.y - playerCenterY()) < 26;
      if (hit && s.harpoonFrom && !s.harpoonFrom.dead) {
        var a = Math.atan2(s.harpoonFrom.y - playerCenterY(), s.harpoonFrom.x - playerCenterX());
        var pull = Math.min(s.harpoonFrom.def.pull || 120, Math.hypot(s.harpoonFrom.x - playerCenterX(), s.harpoonFrom.y - playerCenterY()) - 40);
        if (pull > 0) { playerPull = { vx: Math.cos(a) * pull / 8, vy: Math.sin(a) * pull / 8, t: 8 }; playSfx("harpoon_pull"); }
      }
    }
  };
})();

AIS.diver = function (e, dx, dy, dist) { AIS.charger(e, dx, dy, dist); };

AIS.wyrmling = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx);
  e.moving = true;
  if (e.fireFlash > 0) e.fireFlash--;
  e.swoopCd = (e.swoopCd === undefined ? 90 + Math.random() * 60 : e.swoopCd) - 1;
  if (Math.random() < 0.01) playSfx("wing_beat", { x: e.x, vol: 0.25, gap: 600 });
  switch (e.state) {
    case "spawn": e.timer--; if (e.timer <= 0) e.state = "move"; return;
    case "aim":
      e.face = ang; e.timer--; e.animOv = { a: "shoot", f: 0 };
      e.tele = { k: "aim", ang: ang, a: 1 - e.timer / d.windup, len: 90 };
      if (e.timer <= 0) {
        fireShot(e.x + Math.cos(ang) * 14, e.y + Math.sin(ang) * 14, ang, d.shotSpeed, d.dmg * e.dmgMult, "fire", shotExtra(d));
        e.fireFlash = 4; e.state = "move"; e.shotTimer = d.shotMin + Math.floor(Math.random() * (d.shotMax - d.shotMin));
      }
      return;
    case "swind":
      if (e.timer > d.swoopWind * 0.4) e.dashAng = ang;
      e.face = e.dashAng;
      e.tele = { k: "line", ang: e.dashAng, len: d.swoopSpeed * d.swoopTicks, w: 26, a: 1 - e.timer / d.swoopWind };
      e.timer--;
      if (e.timer <= 0) { e.state = "swoop"; e.timer = d.swoopTicks; e.hitDone = false; }
      return;
    case "swoop":
      flyMove(e, Math.cos(e.dashAng) * d.swoopSpeed, Math.sin(e.dashAng) * d.swoopSpeed);
      e.face = e.dashAng;
      if (!e.hitDone && dashHitsPlayer(e)) { if (damagePlayer(d.swoopDmg * e.dmgMult)) applyBurn(30); e.hitDone = true; }
      e.timer--;
      if (e.timer <= 0) { e.state = "move"; e.swoopCd = d.swoopCd; }
      return;
  }
  flyBand(e, dx, dy, dist, d.prefMin, d.prefMax, d.speed);
  e.shotTimer--;
  if (e.swoopCd <= 0 && dist < 240) { e.state = "swind"; e.timer = d.swoopWind; e.dashAng = ang; }
  else if (e.shotTimer <= 0) { e.state = "aim"; e.timer = d.windup; e.atkTotal = d.windup; }
};

AIS.cultist = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx);
  e.moving = false;
  e.castCd = (e.castCd === undefined ? 50 + Math.random() * 50 : e.castCd) - 1;
  e.blinkCd = (e.blinkCd || 0) - 1;
  if (e.state === "spawn") { e.timer--; if (e.timer <= 0) e.state = "move"; return; }
  if (e.state === "cast") {
    e.face = ang; e.timer--;
    e.animOv = { a: "shoot", f: 1 };
    e.tele = { k: "ring", r: 16 + 10 * Math.sin(animClock * 0.5) };
    if (e.timer <= 0) {
      for (var i = 0; i < d.circles; i++) {
        var aa = Math.random() * TWO_PI, rr = i === 0 ? 0 : 40 + Math.random() * 50;
        var x = playerCenterX() + Math.cos(aa) * rr, y = playerCenterY() + Math.sin(aa) * rr;
        addStrike(Math.max(40, Math.min(600, x)), Math.max(150, Math.min(450, y)), d.circleR, 26, d.circleDmg, "fire", { burn: d.burn.dur });
      }
      playSfx("fire_whoosh", { x: e.x, vol: 0.6 });
      if (Math.random() < 0.25) bark(e, "bark_cultist1");
      e.state = "move"; e.castCd = d.castCd;
    }
    return;
  }
  if (e.flash > 0 && e.blinkCd <= 0 && Math.random() < 0.3) {       // blink away when hit
    var p = freePoint(170, 0);
    addSparks(e.x, e.y, "#ff9a3c", 10);
    e.x = p[0]; e.y = p[1]; e.blinkCd = d.blinkCd;
    addSparks(e.x, e.y, "#ff9a3c", 10);
  }
  bandMove(e, dx, dy, dist, d.prefMin, d.prefMax, d.speed);
  if (e.castCd <= 0 && dist < 360) { e.state = "cast"; e.timer = d.castWind; }
};

AIS.mimic = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx);
  e.moving = false;
  e.tongueCd = (e.tongueCd === undefined ? 80 : e.tongueCd) - 1;
  e.atkCd = Math.max(0, (e.atkCd || 0) - 1);
  switch (e.state) {
    case "spawn": e.timer--; if (e.timer <= 0) { e.state = "chase"; playSfx("mimic_reveal"); bark(e, "mimic_taunt"); } return;
    case "hopwind":
      e.timer--; e.face = ang; e.animOv = { a: "idle", f: 1 };
      e.tele = { k: "line", ang: e.dashAng, len: d.hopSpeed * d.hopTicks, w: 30, a: 1 - e.timer / d.hopWind };
      if (e.timer <= 0) { e.state = "hop"; e.timer = d.hopTicks; e.hitDone = false; }
      return;
    case "hop":
      moveEnemy(e, Math.cos(e.dashAng) * d.hopSpeed, Math.sin(e.dashAng) * d.hopSpeed);
      e.moving = true; e.animOv = { a: "walk", f: Math.min(5, Math.floor((1 - e.timer / d.hopTicks) * 6)) };
      if (!e.hitDone && dashHitsPlayer(e)) { damagePlayer(d.chompDmg * 0.7 * e.dmgMult); e.hitDone = true; }
      e.timer--;
      if (e.timer <= 0) { e.state = "rest"; e.timer = 18; playSfx("golem_stomp", { x: e.x, vol: 0.4 }); }
      return;
    case "rest": e.timer--; if (e.timer <= 0) e.state = "chase"; return;
    case "chomp":
      e.timer--; e.face = ang;
      e.animOv = { a: "slash", f: e.timer > d.chompWind * 0.4 ? 0 : 1 };
      e.tele = { k: "circle", r: d.chompRange, a: 1 - e.timer / d.chompWind };
      if (e.timer <= 0) { if (dist < d.chompRange + 10) damagePlayer(d.chompDmg * e.dmgMult); playSfx("mimic_chomp", { x: e.x }); e.state = "rest"; e.timer = 20; e.atkCd = 30; }
      return;
    case "tongue":
      e.timer--; e.face = e.dashAng; e.animOv = { a: "slash", f: 2 };
      e.tele = { k: "beam", ang: e.dashAng, len: d.tongueLen, hw: 8, a: 1 - e.timer / 18, active: e.timer < 4 };
      if (e.timer === 3 && inBeam(e.x, e.y, e.dashAng, d.tongueLen, 10, playerCenterX(), playerCenterY())) {
        if (damagePlayer(d.tongueDmg * e.dmgMult)) playerPull = { vx: -Math.cos(e.dashAng) * 7, vy: -Math.sin(e.dashAng) * 7, t: 7 };
      }
      if (e.timer <= 0) { e.state = "rest"; e.timer = 14; e.tongueCd = d.tongueCd; }
      return;
  }
  if (dist < d.chompRange && e.atkCd <= 0) { e.state = "chomp"; e.timer = d.chompWind; }
  else if (e.tongueCd <= 0 && dist < d.tongueLen && dist > 80) { e.state = "tongue"; e.timer = 18; e.dashAng = ang; }
  else { e.state = "hopwind"; e.timer = d.hopWind; e.dashAng = ang; }
};

// ----- THE RUIN GOLEM ---------------------------------------------------
AIS.golemBoss = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx), p2 = e.hp < e.maxHp * 0.5;
  e.moving = false;
  if (e.plates === undefined) { e.plates = d.plates; e.plateHp = d.plateHp; e.atk = 60; }
  if (e.state === "spawn") { e.face = ang; e.timer--; if (e.timer <= 0) { e.state = "intro"; e.timer = ROOK_INTRO_TICKS; playSfx("roar_golem"); } return; }
  if (e.state === "intro") { e.face = ang; e.timer--; if (e.timer <= 0) e.state = "chase"; return; }
  e.atk--;
  if (!e.summoned && p2) {
    e.summoned = true;
    for (var s = 0; s < 2; s++) { var sp = freePoint(140, 0); makeEnemy(d.summonType, sp[0], sp[1]); }
    playSfx("roar_golem"); bark(e, "golem_rage"); addShakeSafe(6, 16);
  }
  switch (e.state) {
    case "swing":
      e.timer--; e.face = ang;
      e.animOv = { a: "slash", f: Math.min(2, Math.floor((1 - e.timer / d.swingWindup) * 3)) };
      e.tele = { k: "circle", r: d.swingRange, a: 1 - e.timer / d.swingWindup };
      if (e.timer <= 0) { if (dist < d.swingRange + 8) damagePlayer(d.swingDmg * e.dmgMult); e.state = "chase"; e.atk = d.attackCd; }
      return;
    case "slam":
      e.timer--; e.animOv = { a: "slash", f: e.timer > 8 ? 0 : 1 };
      e.tele = { k: "circle", r: 60, a: 1 - e.timer / d.slamWind };
      if (e.timer <= 0) {
        var n = p2 ? 2 : 1;
        for (var k = 0; k < n; k++) rings.push({ x: e.x, y: e.y + 10, r: 30 - k * 60, speed: d.ringSpeed, gap: Math.random() * TWO_PI, gapHalf: 0.42, dmg: d.ringDmg, max: 520, hit: false });
        playSfx("golem_stomp", { x: e.x }); playSfx("golem_rumble", { vol: 0.6 }); addShakeSafe(5, 10);
        e.state = "chase"; e.atk = d.attackCd + 10;
      }
      return;
    case "throw":
      e.timer--; e.face = ang; e.animOv = { a: "slash", f: 0 };
      e.tele = { k: "aim", ang: ang, a: 1 - e.timer / d.boulderWind, len: 140 };
      if (e.timer <= 0) {
        var cnt = p2 ? 3 : 1;
        for (var b = 0; b < cnt; b++) fireShot(e.x, e.y - 10, ang + (b - (cnt - 1) / 2) * 0.28, d.boulderSpeed, d.boulderDmg * e.dmgMult, "boulder", { r: 12, explode: true, life: 120 });
        e.state = "chase"; e.atk = d.attackCd;
      }
      return;
  }
  if (dist > 60) chaseMove(e, dx, dy, d.speed * (p2 ? 1.25 : 1)); else e.face = ang;
  if (e.atk <= 0) {
    if (dist < d.swingRange + 10) { e.state = "swing"; e.timer = d.swingWindup; }
    else if (Math.random() < 0.5) { e.state = "slam"; e.timer = d.slamWind; }
    else { e.state = "throw"; e.timer = d.boulderWind; }
  }
};

// ----- THE LEVIATHAN ----------------------------------------------------
function leviathanSpot(e) {
  var lanes = (currentArena && currentArena.seaLanes) || [[0, 58], [582, 640]];
  var side = Math.random() < 0.5 ? 0 : 1;
  if (e.lastSide !== undefined && Math.random() < 0.6) side = 1 - e.lastSide;
  e.lastSide = side;
  var x = side === 0 ? lanes[0][1] + 14 : lanes[lanes.length - 1][0] - 14;
  return [x, 170 + Math.random() * 250];
}

AIS.leviathan = function (e, dx, dy, dist) {
  var d = e.def, p2 = e.hp < e.maxHp * 0.5;
  e.moving = false;
  e.face = Math.atan2(dy, dx);
  if (e.state === "spawn") {
    if (e.phaseT === undefined) { e.surfaces = 0; var s0 = leviathanSpot(e); e.x = s0[0]; e.y = s0[1]; e.phaseT = 0; }
    e.timer--; if (e.timer <= 0) { e.state = "intro"; e.timer = ROOK_INTRO_TICKS; e.headOpen = 1; playSfx("roar_leviathan"); }
    return;
  }
  if (e.state === "intro") { e.timer--; if (e.timer <= 0) { e.state = "sink"; e.phaseT = 24; } return; }
  e.phaseT--;
  switch (e.state) {
    case "under":
      if (e.phaseT % 10 === 0) ripples.push({ x: e.x, y: e.y, t: 0, max: 24, col: "#9fe0ff" });
      if (e.phaseT <= 0) { e.state = "rise"; e.phaseT = 18; playSfx("splash", { x: e.x }); }
      return;
    case "rise":
      if (e.phaseT <= 0) {
        e.surfaces++;
        e.state = "up"; e.phaseT = 30;
        if (!e.rageSaid && p2) { e.rageSaid = true; bark(e, "leviathan_rage"); playSfx("roar_leviathan"); }
        if (e.surfaces % d.summonEvery === 0) {
          for (var k = 0; k < 2; k++) { var sp = leviathanSpot({}); var en = makeEnemy(d.summonType, sp[0] < 320 ? 90 : 550, sp[1]); en.submergedT = 30; }
        }
      }
      return;
    case "up": {
      var pick = Math.random();
      if (e.phaseT > 0) return;
      if (dist < 280 && pick < 0.45) { e.state = "bite"; e.phaseT = d.biteWind; e.dashAng = Math.atan2(dy, dx); }
      else if (pick < 0.75) { e.state = "spout"; e.phaseT = d.spoutWind; }
      else { e.state = "wave"; e.phaseT = d.waveWind; }
      return;
    }
    case "bite":
      e.tele = { k: "line", ang: e.dashAng, len: 300, w: 64, a: 1 - e.phaseT / d.biteWind };
      e.headOpen = 1 - e.phaseT / d.biteWind;
      if (e.phaseT <= 0) {
        if (inBeam(e.x, e.y, e.dashAng, 300, 34, playerCenterX(), playerCenterY())) damagePlayer(d.biteDmg * e.dmgMult);
        e.lunge = 10; playSfx("mimic_chomp", { x: e.x, rate: 0.6 });
        e.state = "sink"; e.phaseT = 26;
      }
      return;
    case "spout":
      e.headOpen = 0.6;
      e.tele = { k: "fan", ang: Math.atan2(dy, dx), n: d.spoutCount, spread: 0.16, len: 140, a: 1 - e.phaseT / d.spoutWind };
      if (e.phaseT <= 0) {
        var base = Math.atan2(dy, dx), n = d.spoutCount + (p2 ? 2 : 0);
        for (var i = 0; i < n; i++) fireShot(e.x, e.y, base + (i - (n - 1) / 2) * 0.16, d.spoutSpeed, d.spoutDmg * e.dmgMult, "water", { r: 7, slow: 30 });
        playSfx("splash", { x: e.x });
        e.state = "sink"; e.phaseT = 30;
      }
      return;
    case "wave":
      e.headOpen = 0.9;
      if (e.phaseT === d.waveWind - 1) {
        var dir = e.x < 320 ? 1 : -1, gy = 160 + Math.random() * 220;
        seaWaves.push({ dir: dir, x: dir > 0 ? 40 : 600, gapY: gy, gapH: 74, speed: 8, dmg: d.waveDmg * (p2 ? 1.2 : 1), warn: d.waveWind, hit: false });
        playSfx("roar_leviathan", { vol: 0.7 });
      }
      if (e.phaseT <= 0) { e.state = "sink"; e.phaseT = 30; }
      return;
    case "sink":
      e.headOpen = Math.max(0, (e.headOpen || 0) - 0.08);
      if (e.lunge > 0) e.lunge--;
      if (e.phaseT <= 0) {
        e.state = "under"; e.phaseT = d.submergeT - (p2 ? 20 : 0);
        playSfx("submerge", { x: e.x, vol: 0.6 });
        var s = leviathanSpot(e); e.x = s[0]; e.y = s[1];
      }
      return;
  }
};

// ----- THE ASHEN DRAGON -------------------------------------------------
AIS.dragonBoss = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx);
  e.moving = false;
  if (e.atk === undefined) { e.atk = 70; e.flights = 0; e.alt = 0; }
  if (e.state === "spawn") { e.face = ang; e.timer--; if (e.timer <= 0) { e.state = "intro"; e.timer = ROOK_INTRO_TICKS; playSfx("roar_dragon"); } return; }
  if (e.state === "intro") { e.face = ang; e.timer--; if (e.timer <= 0) e.state = "hover"; return; }
  if (e.wingT === undefined) e.wingT = 0;
  e.wingT++;
  if (e.wingT % 24 === 0) playSfx("wing_beat", { x: e.x, vol: 0.4 });
  var hpF = e.hp / e.maxHp;
  if (e.flights < d.flyAt.length && hpF < d.flyAt[e.flights] && e.state !== "fly" && e.state !== "dive") {
    e.flights++; e.state = "fly"; e.timer = 110; e.alt = 0;
    playSfx("roar_dragon"); bark(e, e.flights === 1 ? "dragon_rage" : "dragon_taunt");
    for (var s = 0; s < 2; s++) { var sp = freePoint(120, 0); makeEnemy(d.summonType, sp[0], sp[1]); }
  }
  e.atk--;
  switch (e.state) {
    case "breath":
      e.timer--;
      var bt = d.breathWind + d.breathTicks;
      if (e.timer > d.breathTicks) { e.face = ang; e.tele = { k: "cone", ang: e.face, range: d.breathRange, half: d.breathHalf, a: 1 - (e.timer - d.breathTicks) / d.breathWind }; }
      else {
        e.face += angleDiff(ang, e.face) * 0.03;                  // slow sweep toward you
        e.tele = { k: "cone", ang: e.face, range: d.breathRange, half: d.breathHalf, a: 1, active: true };
        var pa = Math.atan2(playerCenterY() - e.y, playerCenterX() - e.x);
        if (dist < d.breathRange && Math.abs(angleDiff(pa, e.face)) < d.breathHalf && animClock % 4 === 0) { if (damagePlayer(d.breathDps * 4 * e.dmgMult)) applyBurn(d.burn.dur); }
        if (animClock % 6 === 0) playSfx("fire_whoosh", { x: e.x, vol: 0.4, gap: 200 });
      }
      if (e.timer <= 0) { e.state = "hover"; e.atk = d.attackCd; }
      return;
    case "tail":
      e.timer--;
      e.tele = { k: "circle", r: d.tailR, a: 1 - e.timer / d.tailWind };
      if (e.timer <= 0) { slamAt(e, d.tailR, d.tailDmg, 0); e.state = "hover"; e.atk = d.attackCd - 10; }
      return;
    case "meteors":
      e.timer--;
      if (e.timer === d.meteorWind) {
        for (var m = 0; m < d.meteorCount + (e.flights ? 3 : 0); m++) {
          var q = m === 0 ? [playerCenterX(), playerCenterY()] : freePoint(0, 170);
          addStrike(q[0], q[1], d.meteorR, d.meteorWind + m * 4, d.meteorDmg, "meteor", { burn: 30 });
        }
        playSfx("meteor", { vol: 0.6 });
      }
      if (e.timer <= 0) { e.state = "hover"; e.atk = d.attackCd; }
      return;
    case "fly":                                                 // airborne: untouchable, shadow follows you
      e.timer--;
      e.alt = Math.min(1, e.alt + 0.05);
      e.x += (playerCenterX() - e.x) * 0.04; e.y += (playerCenterY() - e.y) * 0.04;
      if (e.timer <= 0) { e.state = "dive"; e.timer = d.diveWind; e.diveX = playerCenterX(); e.diveY = playerCenterY(); addStrike(e.diveX, e.diveY, d.diveR, d.diveWind, d.diveDmg, "dive", { knock: true }); }
      return;
    case "dive":
      e.timer--;
      e.x += (e.diveX - e.x) * 0.2; e.y += (e.diveY - e.y) * 0.2;
      if (e.timer <= 0) { e.alt = 0; e.state = "hover"; e.atk = 50; playSfx("roar_dragon", { vol: 0.5 }); }
      else if (e.timer < 10) e.alt = Math.max(0, e.alt - 0.12);
      return;
  }
  // hover around the player at mid range
  flyBand(e, dx, dy, dist, 150, 230, d.speed);
  if (e.atk <= 0) {
    var r = Math.random();
    if (dist < d.tailR + 20 && r < 0.6) { e.state = "tail"; e.timer = d.tailWind; }
    else if (r < 0.55) { e.state = "breath"; e.timer = d.breathWind + d.breathTicks; }
    else { e.state = "meteors"; e.timer = d.meteorWind + 30; }
  }
};

// ---------------------------------------------------------------------
// damage rules: frontal armour, golem plates, leviathan under water,
// the dragon in the sky
// ---------------------------------------------------------------------
var _s18_damageEnemy = damageEnemy;
damageEnemy = function (e, amount, sx, sy, knock) {
  if (e.dead) return false;
  if (e.type === "leviathan" && e.state !== "up" && e.state !== "bite" && e.state !== "spout" && e.state !== "wave" && e.state !== "sink") return false;
  if (e.type === "dragon" && (e.state === "fly" || (e.state === "dive" && e.alt > 0.3))) return false;
  if (e.def.ai === "drowned" && e.state === "spawn" && !e.rose) return false;
  var d = e.def;
  var front = d.armorFront || d.frontReduce || 0;
  if (front && sx !== null && sx !== undefined) {
    var toSrc = Math.atan2(sy - e.y, sx - e.x);
    if (Math.abs(angleDiff(toSrc, e.face)) < 1.0) { amount *= (1 - front); if (Math.random() < 0.3) addSparks(e.x + Math.cos(e.face) * 12, e.y + Math.sin(e.face) * 12, "#ffd9a0", 3); }
  }
  if (e.type === "golem" && e.plates > 0) {
    e.plateHp -= amount;
    amount *= (1 - d.plateReduce);
    if (e.plateHp <= 0) {
      e.plates--; e.plateHp = d.plateHp;
      playSfx("plate_break", { x: e.x }); addSparks(e.x, e.y - 10, "#7fffe0", 14);
      if (e.plates === 0) bark(e, "golem_taunt");
    }
  }
  return _s18_damageEnemy(e, amount, sx, sy, knock);
};

// custom sprites never preload humanoid sheets
var _s18_preloadEnemy = preloadEnemy;
preloadEnemy = function (typeId) { if (ENEMY_TYPES[typeId] && ENEMY_TYPES[typeId].custom) return; _s18_preloadEnemy(typeId); };

// ---------------------------------------------------------------------
// drawing: emerging sailors, golem plates, the Leviathan, the Dragon
// ---------------------------------------------------------------------
var bossImgs = {};
function bossImg(n) { if (!bossImgs[n]) bossImgs[n] = loadImg("boss/" + n + ".png"); return bossImgs[n]; }

function drawLeviathan(e) {
  if (e.dead) {
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - e.deathTimer / 40);
    ctx.translate(e.x, e.y); ctx.rotate(e.face || 0);
    var hi = bossImg("leviathan_head"); if (imgReady(hi)) ctx.drawImage(hi, 0, 0, 256, 256, -64, -64, 128, 128);
    ctx.restore(); return;
  }
  var up = e.state === "spawn" ? 0 : e.state === "rise" ? 1 - e.phaseT / 18 : (e.state === "under" ? 0 : (e.state === "sink" ? Math.min(1, e.phaseT / 20) : 1));
  if (up <= 0.02) return;
  var side = e.x < 320 ? 1 : -1;
  var face = e.state === "bite" || e.state === "sink" && e.lunge ? e.dashAng : (e.face || 0);
  // body humps in the water behind the head
  var body = bossImg("leviathan_body");
  ctx.save(); ctx.globalAlpha = 0.85 * up;
  for (var k = 1; k <= 3; k++) {
    var bx = e.x - side * (30 + k * 6), by = e.y + (k % 2 ? -1 : 1) * 40 * k + Math.sin(animClock * 0.08 + k) * 6;
    if (imgReady(body)) ctx.drawImage(body, bx - 34, by - 30, 68, 60);
  }
  ctx.restore();
  // head
  var lunge = e.lunge ? e.lunge * 6 : 0;
  var hi2 = bossImg("leviathan_head");
  var fr = (e.headOpen || 0) > 0.66 ? 2 : (e.headOpen || 0) > 0.25 ? 1 : 0;
  ctx.save(); ctx.globalAlpha = up;
  ctx.translate(e.x + Math.cos(face) * lunge, e.y + Math.sin(face) * lunge);
  ctx.rotate(face);
  var sz = 140 * (0.7 + 0.3 * up);
  if (e.flash > 0) { ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 18; }
  if (imgReady(hi2)) ctx.drawImage(hi2, fr * 256, 0, 256, 256, -sz / 2, -sz / 2, sz, sz);
  ctx.restore();
  // foam
  ctx.save(); ctx.globalAlpha = 0.5 * up; ctx.strokeStyle = "#e8fbff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(e.x, e.y + 20, 46, 14, 0, 0, TWO_PI); ctx.stroke(); ctx.restore();
}

function drawDragon(e) {
  var img = bossImg("dragon");
  var alt = e.alt || 0, sc = 1 + alt * 0.5;
  var fr = Math.floor(animClock / 5) % 3;
  if (alt < 0.15) fr = Math.floor(animClock / 9) % 3;
  // shadow
  ctx.save(); ctx.globalAlpha = 0.35 - alt * 0.15; ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.ellipse(e.x, e.y + 24, 90 * (1 - alt * 0.3), 30 * (1 - alt * 0.3), 0, 0, TWO_PI); ctx.fill(); ctx.restore();
  if (e.dead) {
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - e.deathTimer / 60);
    ctx.translate(e.x, e.y); ctx.rotate(e.face || 0);
    if (imgReady(img)) ctx.drawImage(img, 0, 0, 384, 384, -110, -110, 220, 220);
    ctx.restore(); return;
  }
  ctx.save();
  ctx.translate(e.x, e.y - alt * 70);
  ctx.rotate(e.face || 0);
  ctx.globalAlpha = 1 - alt * 0.25;
  if (e.flash > 0) { ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 20; }
  var s = 230 * sc;
  if (imgReady(img)) ctx.drawImage(img, fr * 384, 0, 384, 384, -s / 2, -s / 2, s, s);
  ctx.restore();
}

function drawGolemPlates(e) {
  if (e.dead || !e.plates) return;
  for (var i = 0; i < e.plates; i++) {
    var a = animClock * 0.03 + i * TWO_PI / e.def.plates;
    var x = e.x + Math.cos(a) * 34, y = e.y - 6 + Math.sin(a) * 14;
    ctx.save();
    ctx.shadowColor = "#7fffe0"; ctx.shadowBlur = 10;
    ctx.fillStyle = "#3e6a64"; ctx.strokeStyle = "#7fffe0"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 7, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

var _s18_drawEnemy = drawEnemy;
drawEnemy = function (e) {
  if (e.type === "leviathan") { drawLeviathan(e); return; }
  if (e.type === "dragon") { drawDragon(e); return; }
  if (e.def.ai === "drowned" && e.state === "spawn" && !e.rose) return;      // still under the water
  _s18_drawEnemy(e);
  if (e.type === "golem") drawGolemPlates(e);
};

// ---------------------------------------------------------------------
// war room: custom boss spawns + Survival mix
// ---------------------------------------------------------------------
var _s18_resetWarroom = resetWarroom;
resetWarroom = function () {
  var cfg = levelCfg();
  _s18_resetWarroom();
  if (cfg && cfg.boss === "leviathan") { var b = bossOf(); if (b) { b.state = "under"; b.phaseT = 60; } }
  if (cfg && cfg.boss === "dragon") { var g = bossOf(); if (g) { g.y = 200; } }
};

// drowned sailors in trap rooms rise from the water / the puddles
var _s18_makeEnemy = makeEnemy;
makeEnemy = function (typeId, x, y) {
  var e = _s18_makeEnemy(typeId, x, y);
  if (ENEMY_TYPES[typeId] && ENEMY_TYPES[typeId].ai === "drowned") {
    var lanes = currentArena && currentArena.seaLanes;
    if (lanes && lanes.length) { var L = lanes[Math.floor(Math.random() * lanes.length)]; e.x = L[0] === 0 ? L[1] + 16 : L[0] - 16; }
  }
  if (ENEMY_TYPES[typeId] && ENEMY_TYPES[typeId].flier) e.y = Math.max(e.y, 170);
  if (typeId === "golem") { e.plates = e.def.plates; e.plateHp = e.def.plateHp; }
  return e;
};

var _s18_buildSurvivalQueue = buildSurvivalQueue;
buildSurvivalQueue = function (n) {
  var q = _s18_buildSurvivalQueue(n);
  function add(t, c) { for (var i = 0; i < c; i++) q.push(t); }
  if (n >= 6) add("stalker", Math.floor((n - 4) / 3));
  if (n >= 7) add("zombie", Math.floor((n - 5) / 3));
  if (n >= 8) add("hunter", Math.floor((n - 6) / 4));
  if (n >= 9) add("sailor", Math.floor((n - 7) / 3));
  if (n >= 10) add("harpooner", 1);
  if (n >= 11) add("diver", Math.floor((n - 9) / 5) + 1);
  if (n >= 12) add("wyrmling", Math.floor((n - 10) / 3));
  if (n >= 13) add("cultist", Math.floor((n - 11) / 4) + 1);
  if (n >= 14) add("sentinel", 1);
  if (n >= 12) add("mossgolem", Math.floor((n - 10) / 6));
  return shuffleArray(q);
};
