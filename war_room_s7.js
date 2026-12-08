// =====================================================================
// WAR ROOM - STEP 7: Levels 2-4 (Toxic Sewers, Ember Caverns, Frozen Citadel)
//   * new enemies: Crawler/Brute (charges), Bloater (bursts into poison),
//     Mender (heals allies), Imp (fire bolts), Archer (arrows + slow),
//     Citadel Guard (frontal shield)
//   * bosses: Warden (regenerates, spawns goons, poison slam),
//     Ember Drake (breathes fire AND spits rocks at once, charges),
//     Frost Regent (ice-spike fans, frost lasers, summons guards)
//   * player statuses (poison / burn / slow), level hazards, richer projectiles
// =====================================================================

// ---------------------------------------------------------------------
// player statuses
// ---------------------------------------------------------------------
var poisonT = 0, burnT = 0;

function applyPoison(dur) { poisonT = Math.max(poisonT, dur); }
function applyBurn(dur) { burnT = Math.max(burnT, dur); }
function applySlow(dur) { slowTimer = Math.max(slowTimer, dur); }

function dotHit(n) {
  if (playerDead || gameState !== "encounter") return;
  levelDamageTaken = true;
  playerHealth = Math.max(0, playerHealth - n);
  playerHurtTimer = Math.max(playerHurtTimer, 2);
  if (playerHealth <= 0) startDeath();
}

function updatePlayerStatus() {
  if (poisonT > 0) { poisonT--; if (poisonT % 8 === 0) dotHit(1); if (animClock % 6 === 0) addSparks(playerCenterX(), playerCenterY() - 8, "#7adc50", 1); }
  if (burnT > 0) { burnT--; if (burnT % 6 === 0) dotHit(1); if (animClock % 4 === 0) addSparks(playerCenterX(), playerCenterY() - 8, "#ff9a3c", 1); }
}

function clearStatuses() { poisonT = 0; burnT = 0; slowTimer = 0; }

// ---------------------------------------------------------------------
// hazards (poison pools, fire eruptions, ice patches)
// ---------------------------------------------------------------------
var hazards = [];
var hzTimer = 0;

function addHazard(type, x, y, r, ttl, warn) {
  hazards.push({ type: type, x: x, y: y, r: r, ttl: ttl, warn: warn || 0, warnMax: warn || 0, hitT: 0 });
}

function freePoint(minFromPlayer, nearPlayer) {
  for (var tries = 0; tries < 30; tries++) {
    var x, y;
    if (nearPlayer) { var a = Math.random() * TWO_PI, rr = Math.random() * nearPlayer; x = playerCenterX() + Math.cos(a) * rr; y = playerCenterY() + Math.sin(a) * rr; }
    else { x = 50 + Math.random() * 540; y = 160 + Math.random() * 290; }
    if (x < 40 || x > 600 || y < 150 || y > 450) continue;
    if (pointBlocked(x, y)) continue;
    var dx = x - playerCenterX(), dy = y - playerCenterY();
    if (Math.sqrt(dx * dx + dy * dy) < minFromPlayer) continue;
    return [x, y];
  }
  return [320, 300];
}

function updateHazards() {
  var pcx = playerCenterX(), pcy = playerCenterY(), lm = levelDmgMult();
  for (var i = hazards.length - 1; i >= 0; i--) {
    var h = hazards[i];
    if (h.warn > 0) {
      h.warn--;
      if (h.warn === 0 && h.type === "fire") {            // eruption
        var dx0 = pcx - h.x, dy0 = pcy - h.y;
        if (dx0 * dx0 + dy0 * dy0 < (h.r * 1.15) * (h.r * 1.15)) { if (damagePlayer(9 * lm)) applyBurn(50); }
        addSparks(h.x, h.y, "#ff9a3c", 14);
        spawnExplosion(h.x, h.y, 56);
      }
      continue;
    }
    h.ttl--;
    if (h.ttl <= 0) { hazards.splice(i, 1); continue; }
    if (playerDead) continue;
    var dx = pcx - h.x, dy = pcy - h.y, inside = dx * dx + dy * dy < h.r * h.r;
    if (!inside) continue;
    if (h.type === "poison") applyPoison(24);
    else if (h.type === "ice") applySlow(8);
    else if (h.type === "fire") { h.hitT--; applyBurn(20); if (h.hitT <= 0) { h.hitT = 14; damagePlayer(3 * lm); } }
  }
}

function hazardRule() { var c = levelCfg(); return (c && (encounterType === "trap" || encounterType === "warroom")) ? c.hazard : null; }

function updateHazardSpawner() {
  var rule = hazardRule();
  if (!rule || rule === "ice") return;
  hzTimer--;
  if (hzTimer > 0 || hazards.length >= 4) return;
  hzTimer = 100 + Math.floor(Math.random() * 70);
  if (rule === "poison") { var p = freePoint(50, 0); addHazard("poison", p[0], p[1], 34, 240, 30); }
  else if (rule === "fire") { var q = freePoint(0, 110); addHazard("fire", q[0], q[1], 32, 90, 34); }
}

var _hazardImgs = {};
function hazardImg(t) { if (!_hazardImgs[t]) _hazardImgs[t] = loadImg("fx2/hazard_" + t + ".png"); return _hazardImgs[t]; }

function drawHazards() {
  for (var i = 0; i < hazards.length; i++) {
    var h = hazards[i], im = hazardImg(h.type), s = h.r * 2.1;
    ctx.save();
    if (h.warn > 0) {
      var k = 1 - h.warn / h.warnMax;
      ctx.globalAlpha = 0.18 + 0.3 * k;
      if (imgReady(im)) ctx.drawImage(im, h.x - s / 2, h.y - s / 2 + 2, s, s);
      ctx.globalAlpha = 0.5 + 0.4 * k;
      ctx.strokeStyle = h.type === "fire" ? "#ff8a3c" : "#8be85c"; ctx.lineWidth = 2; ctx.setLineDash && ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r * (0.5 + 0.5 * k), 0, TWO_PI); ctx.stroke();
      ctx.setLineDash && ctx.setLineDash([]);
    } else {
      var fade = h.ttl < 40 ? h.ttl / 40 : 1;
      ctx.globalAlpha = (h.type === "ice" ? 0.8 : 0.9) * fade * (0.9 + 0.1 * Math.sin(animClock * 0.2 + i));
      if (imgReady(im)) ctx.drawImage(im, h.x - s / 2, h.y - s / 2 + 2, s, s);
    }
    ctx.restore();
  }
}

var _s7_drawPickups = drawPickups;
drawPickups = function () { drawHazards(); _s7_drawPickups(); };

// ---------------------------------------------------------------------
// explosions (sprite sheet, 5 frames)
// ---------------------------------------------------------------------
var explosions = [];
function spawnExplosion(x, y, size) { explosions.push({ x: x, y: y, t: 0, size: size || 64 }); }
var _explImg = null;
function drawExplosions() {
  if (!_explImg) _explImg = loadImg("fx2/explosion.png");
  for (var i = explosions.length - 1; i >= 0; i--) {
    var ex = explosions[i], f = Math.floor(ex.t / 3);
    if (f >= 5) { explosions.splice(i, 1); continue; }
    if (imgReady(_explImg)) ctx.drawImage(_explImg, f * 64, 0, 64, 64, ex.x - ex.size / 2, ex.y - ex.size / 2, ex.size, ex.size);
    ex.t++;
  }
}

// ---------------------------------------------------------------------
// projectiles: kinds, statuses, homing, hooks
// ---------------------------------------------------------------------
var shotHooks = [];
function shotTarget(s) { return { x: playerCenterX(), y: playerCenterY() }; }   // Step 8 re-aims satellite missiles       // fn(shot) -> true to consume the shot (satellite hit, etc.)

function fireShot(x, y, ang, speed, dmg, kind, extra) {
  var s = { x: x, y: y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, ang: ang, dmg: dmg, life: 150, kind: kind || "orb" };
  if (extra) for (var k in extra) if (extra.hasOwnProperty(k)) s[k] = extra[k];
  enemyShots.push(s);
  return s;
}

function applyShotStatus(s) {
  if (s.poison) applyPoison(s.poison);
  if (s.burn) applyBurn(s.burn);
  if (s.slow) applySlow(s.slow);
}

updateEnemyShots = function () {
  for (var i = enemyShots.length - 1; i >= 0; i--) {
    var s = enemyShots[i];
    if (s.homing && !playerDead) {
      var tg = shotTarget(s);
      var want = Math.atan2(tg.y - s.y, tg.x - s.x), da = angleDiff(want, s.ang);
      s.ang += Math.max(-s.turn, Math.min(s.turn, da));
      var sp = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
      s.vx = Math.cos(s.ang) * sp; s.vy = Math.sin(s.ang) * sp;
    }
    s.x += s.vx; s.y += s.vy; s.life--;
    var r = s.r || 5;
    var dead = s.life <= 0 || s.x < -6 || s.x > CANVAS_W + 6 || s.y < 96 || s.y > CANVAS_H + 6 || (!s.ghost && pointBlocked(s.x, s.y));
    if (!dead && rectsOverlap(PlayerX + 2, PlayerY + 2, PlayerWidth - 4, PlayerHeight - 4, s.x - r, s.y - r, r * 2, r * 2)) {
      if (damagePlayer(s.dmg)) applyShotStatus(s);
      dead = true;
    }
    if (!dead) for (var h = 0; h < shotHooks.length; h++) if (shotHooks[h](s)) { dead = true; break; }
    if (dead) {
      if (s.explode) { spawnExplosion(s.x, s.y, 44); if (rectsOverlap(PlayerX, PlayerY, PlayerWidth, PlayerHeight, s.x - 22, s.y - 22, 44, 44)) { if (damagePlayer(s.dmg)) applyShotStatus(s); } }
      enemyShots.splice(i, 1);
    }
  }
};

var KIND_IMG = { rock: "fx2/proj_rock.png", fire: "fx2/proj_fire.png", arrow: "fx2/proj_arrow.png", ice: "fx2/proj_ice.png",
                 poison: "fx2/proj_poison.png", laser: "space/laser_enemy.png", missile: "space/missile_enemy.png" };
var KIND_SIZE = { rock: [20, 20], fire: [24, 24], arrow: [28, 8], ice: [22, 14], poison: [16, 16], laser: [24, 8], missile: [16, 16] };

drawEnemyShots = function () {
  for (var i = 0; i < enemyShots.length; i++) {
    var s = enemyShots[i], kind = s.kind;
    var src = KIND_IMG[kind];
    if (!src) {
      if (imgReady(imgSpit)) ctx.drawImage(imgSpit, s.x - 8, s.y - 8, 16, 16);
      else { ctx.fillStyle = "#78dc50"; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, TWO_PI); ctx.fill(); }
      continue;
    }
    var im = imgCached(src), sz = KIND_SIZE[kind];
    ctx.save();
    ctx.translate(s.x, s.y);
    if (kind !== "rock" && kind !== "poison") ctx.rotate(s.ang !== undefined ? s.ang : Math.atan2(s.vy, s.vx));
    else ctx.rotate(animClock * 0.3);
    if (imgReady(im)) ctx.drawImage(im, -sz[0] / 2, -sz[1] / 2, sz[0], sz[1]);
    else { ctx.fillStyle = "#ffb060"; ctx.fillRect(-4, -2, 8, 4); }
    ctx.restore();
  }
  drawExplosions();
};

// ---------------------------------------------------------------------
// shield (Citadel Guard), regen bookkeeping, kill hooks
// ---------------------------------------------------------------------
var _s7_damageEnemy = damageEnemy;
damageEnemy = function (e, amount, sx, sy, knock) {
  if (!e.dead && e.def.shield && sx !== null && sx !== undefined) {
    var toAtk = Math.atan2(sy - e.y, sx - e.x);
    if (Math.abs(angleDiff(toAtk, e.face)) < e.def.shield.arc) {
      amount *= (1 - e.def.shield.reduce);
      knock = 0;
      addSparks(e.x + Math.cos(toAtk) * 16, e.y + Math.sin(toAtk) * 16, "#cfeaff", 4);
    }
  }
  if (!e.dead && e.state === "crecover") amount *= 1.3;       // a winded charger is easy prey
  var hit = _s7_damageEnemy(e, amount, sx, sy, knock);
  if (hit) e.lastHit = animClock;
  return hit;
};

var BOSS_TROPHY = { rook: "boss_rook", warden: "boss_warden", drake: "boss_drake", regent: "boss_regent", dreadnought: "boss_dread" };

var _s7_killEnemy = killEnemy;
killEnemy = function (e, noDrop) {
  var wasAlive = !e.dead;
  if (wasAlive && e.def.ai === "bloater" && !e.exploded) explodeBloater(e, false);
  _s7_killEnemy(e, noDrop);
  if (wasAlive && !noDrop) {
    bumpStat("kills", 1);
    if (e.boss && BOSS_TROPHY[e.type]) awardIf(BOSS_TROPHY[e.type]);
  }
};

var _s7_preloadEnemy = preloadEnemy;
preloadEnemy = function (typeId) {
  var d = ENEMY_TYPES[typeId];
  if (d.ship) return;
  _s7_preloadEnemy(typeId);
  if (d.sprint) sheetImg("enemies", typeId, d.weapon, "sprint");
};

// ---------------------------------------------------------------------
// AI helpers
// ---------------------------------------------------------------------
function clockFrameOf(meta) { return Math.floor(animClock / meta.tpf) % meta.frames; }
function slashFrame(e) { return Math.min(2, Math.floor((1 - e.timer / Math.max(1, e.atkTotal)) * 3)); }

function bandMove(e, dx, dy, dist, pMin, pMax, speed) {
  var ang = Math.atan2(dy, dx), mx, my;
  e.face = ang;
  if (dist < pMin) { mx = -Math.cos(ang); my = -Math.sin(ang); }
  else if (dist > pMax) { mx = Math.cos(ang); my = Math.sin(ang); }
  else { mx = -Math.sin(ang) * e.orbit; my = Math.cos(ang) * e.orbit; }
  var moved = moveEnemy(e, mx * speed, my * speed);
  e.moving = moved > 0.3;
  if (moved < speed * 0.3) { e.stuck++; if (e.stuck > 6) { e.orbit *= -1; e.stuck = 0; } } else e.stuck = 0;
}

function countAliveNonBoss() {
  var n = 0;
  for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead && !enemies[i].boss) n++;
  return n;
}

function dashHitsPlayer(e) {
  return rectsOverlap(PlayerX, PlayerY, PlayerWidth, PlayerHeight, e.x - e.w / 2, e.y - e.h / 2, e.w, e.h);
}

// point-to-ray test used by beams: is (px,py) within halfW of the ray from (ox,oy) at angle a, length len?
function inBeam(ox, oy, a, len, halfW, px, py) {
  var dx = px - ox, dy = py - oy, c = Math.cos(a), s = Math.sin(a);
  var t = dx * c + dy * s, perp = Math.abs(-dx * s + dy * c);
  return t > 0 && t < len && perp < halfW;
}

var AIS = {};

// ----- charger: Crawler (poison, fast) / Brute (slow, heavy) -----------
AIS.charger = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx);
  e.chargeCd = e.chargeCd || 0;
  if (e.atkCd > 0) e.atkCd--;
  if (e.chargeCd > 0) e.chargeCd--;
  e.moving = false;
  switch (e.state) {
    case "spawn":
      e.timer--;
      if (e.timer <= 0) { e.state = "chase"; e.chargeCd = 30 + Math.floor(Math.random() * 40); }
      return;
    case "windup":
      e.timer--;
      if (e.timer > d.windup * 0.5) e.face = ang;
      e.animOv = { a: "slash", f: slashFrame(e) };
      if (e.timer <= 0) {
        if (dist <= d.strikeRange && damagePlayer(d.dmg * e.dmgMult) && d.poison) applyPoison(d.poison.dur);
        e.state = "recover"; e.timer = d.recover;
      }
      return;
    case "recover":
      e.animOv = { a: "slash", f: 2 };
      e.timer--; if (e.timer <= 0) e.state = "chase";
      return;
    case "cwind":
      if (e.timer > d.chargeWind * 0.5) e.dashAng = ang;
      e.face = e.dashAng;
      e.tele = { k: "line", ang: e.dashAng, len: 220, w: 22, a: 1 - e.timer / d.chargeWind };
      e.animOv = { a: "slash", f: 0 };
      e.timer--;
      if (e.timer <= 0) { e.state = "cdash"; e.timer = d.chargeTicks; e.hitDone = false; }
      return;
    case "cdash": {
      var m = moveEnemy(e, Math.cos(e.dashAng) * d.chargeSpeed, Math.sin(e.dashAng) * d.chargeSpeed);
      e.moving = true; e.face = e.dashAng;
      if (d.sprint) e.animOv = { a: "sprint", f: clockFrameOf(ANIM_META.sprint) };
      if (!e.hitDone && dashHitsPlayer(e)) {
        if (damagePlayer(d.chargeDmg * e.dmgMult) && d.poison) applyPoison(d.poison.dur);
        e.hitDone = true;
      }
      e.timer--;
      if (e.timer <= 0 || m < 2) { e.state = "crecover"; e.timer = d.chargeRecover; e.chargeCd = d.chargeCd; }
      return;
    }
    case "crecover":
      e.animOv = { a: "slash", f: 2 };
      e.timer--; if (e.timer <= 0) e.state = "chase";
      return;
  }
  if (dist > d.atkRange * 0.8) chaseMove(e, dx, dy, d.speed);
  else e.face = ang;
  if (dist <= d.atkRange && e.atkCd <= 0) {
    e.state = "windup"; e.timer = d.windup; e.atkTotal = d.windup; e.atkCd = d.cooldown;
  } else if (d.chargeSpeed && e.chargeCd <= 0 && dist <= d.chargeRange && dist > d.atkRange + 30) {
    e.state = "cwind"; e.timer = d.chargeWind; e.dashAng = ang;
  }
};

// ----- bloater: walks up, swells, bursts into poison --------------------
function explodeBloater(e, fused) {
  if (e.exploded) return;
  e.exploded = true;
  var d = e.def, r = fused ? d.blastR : d.blastR * 0.8;
  spawnExplosion(e.x, e.y, r * 1.5);
  var dx = playerCenterX() - e.x, dy = playerCenterY() - e.y;
  if (dx * dx + dy * dy < r * r) { if (damagePlayer(d.blastDmg * (fused ? 1 : 0.7) * e.dmgMult)) applyPoison(70); }
  addHazard("poison", e.x, e.y, d.poolR, d.poolTtl, 0);
  addSparks(e.x, e.y, "#8be85c", 16);
}

AIS.bloater = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx);
  e.moving = false;
  if (e.state === "spawn") { e.timer--; if (e.timer <= 0) e.state = "chase"; return; }
  if (e.state === "fuse") {
    e.face = ang;
    e.flash = (e.timer % 4 < 2) ? 0.9 : 0;
    e.tele = { k: "circle", r: d.blastR, a: 1 - e.timer / d.fuse };
    e.timer--;
    if (e.timer <= 0) { explodeBloater(e, true); killEnemy(e, false); }
    return;
  }
  chaseMove(e, dx, dy, d.speed);
  if (dist < d.fuseRange) { e.state = "fuse"; e.timer = d.fuse; }
};

// ----- shooter: Imp (fire bolts) / Archer (arrows, slows) / Mender gun --
AIS.shooter = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx), kind = d.proj || "poison";
  e.moving = false;
  if (e.fireFlash > 0) e.fireFlash--;
  if (e.state === "spawn") { e.timer--; if (e.timer <= 0) e.state = "move"; return; }
  function shoot(a) {
    var ex = { burn: d.burn ? d.burn.dur : 0, slow: d.slow ? d.slow.dur : 0, poison: d.poison ? d.poison.dur : 0 };
    fireShot(e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, a, d.shotSpeed, d.dmg * e.dmgMult, kind, ex);
  }
  if (e.state === "aim") {
    e.face = ang;
    e.timer--;
    e.animOv = { a: "shoot", f: 1 };
    e.tele = { k: "aim", ang: ang, a: 1 - e.timer / e.atkTotal, len: kind === "arrow" ? 160 : 80 };
    if (e.timer <= 0) {
      e.shotCount = (e.shotCount || 0) + 1;
      if (d.volleyEvery && e.shotCount % d.volleyEvery === 0) { shoot(ang - d.volleySpread); shoot(ang); shoot(ang + d.volleySpread); }
      else shoot(ang);
      e.fireFlash = 4;
      if (d.burst > 1) { e.burstLeft = d.burst - 1; e.burstT = d.burstGap; e.state = "burst"; }
      else { e.state = "move"; e.shotTimer = d.shotMin + Math.floor(Math.random() * (d.shotMax - d.shotMin)); }
    }
    return;
  }
  if (e.state === "burst") {
    e.face = ang; e.animOv = { a: "shoot", f: 0 };
    e.burstT--;
    if (e.burstT <= 0) {
      shoot(ang); e.fireFlash = 4; e.burstLeft--; e.burstT = d.burstGap;
      if (e.burstLeft <= 0) { e.state = "move"; e.shotTimer = d.shotMin + Math.floor(Math.random() * (d.shotMax - d.shotMin)); }
    }
    return;
  }
  if (e.fireFlash > 0) e.animOv = { a: "shoot", f: 0 };
  bandMove(e, dx, dy, dist, d.prefMin, d.prefMax, d.speed);
  e.shotTimer--;
  if (e.shotTimer <= 0) { e.state = "aim"; e.timer = d.windup; e.atkTotal = d.windup; }
};

// ----- mender: heals the wounded, otherwise lobs poison ------------------
AIS.mender = function (e, dx, dy, dist) {
  var d = e.def;
  if (e.state === "cast") {
    e.moving = false; e.face = Math.atan2(dy, dx);
    e.animOv = { a: "shoot", f: 1 };
    var t = e.healTarget;
    if (t && !t.dead) e.beam = { x: t.x, y: t.y };
    e.timer--;
    if (e.timer <= 0) {
      if (t && !t.dead) {
        t.hp = Math.min(t.maxHp, t.hp + t.maxHp * d.healFrac);
        addSparks(t.x, t.y - 8, "#6fe08a", 10); addSparks(e.x, e.y - 8, "#6fe08a", 4);
      }
      e.beam = null; e.state = "move"; e.fireFlash = 4;
    }
    return;
  }
  e.beam = null;
  if (e.state !== "spawn" && e.state !== "aim" && e.state !== "burst") {
    e.healT = (e.healT === undefined ? 30 : e.healT) - 1;
    if (e.healT <= 0) {
      var best = null, bd = d.healRange;
      for (var i = 0; i < enemies.length; i++) {
        var o = enemies[i];
        if (o === e || o.dead || o.state === "spawn" || o.hp > o.maxHp * 0.88) continue;
        var ox = o.x - e.x, oy = o.y - e.y, od = Math.sqrt(ox * ox + oy * oy);
        if (od < bd) { bd = od; best = o; }
      }
      if (best) { e.state = "cast"; e.timer = d.windup; e.healTarget = best; e.healT = d.healCd; return; }
      e.healT = 24;
    }
  }
  AIS.shooter(e, dx, dy, dist);
};

// ----- guard: grunt melee behind a shield ------------------------------
AIS.guard = function (e, dx, dy, dist) {
  updateGrunt(e, dx, dy, dist);
  if (e.state === "windup" || e.state === "recover") {
    e.animOv = { a: "slash", f: e.state === "recover" ? 2 : Math.min(2, Math.floor((1 - e.timer / e.atkTotal) * 3)) };
  }
  if (e.state === "windup") e.tele = { k: "ring", r: e.def.strikeRange * (1 - e.timer / e.atkTotal * 0.5) };
};

// ----- BOSS: the Warden ---------------------------------------------------
function wardenSlam(e) {
  var d = e.def;
  ringFx(e.x, e.y, d.slamR, "#78dc50", 16);
  addSparks(e.x, e.y, "#78dc50", 20);
  var dx = playerCenterX() - e.x, dy = playerCenterY() - e.y;
  if (dx * dx + dy * dy < d.slamR * d.slamR) { if (damagePlayer(d.slamDmg * e.dmgMult)) applyPoison(d.poison.dur); }
  if (e.hp <= e.maxHp * 0.5) {
    for (var k = 0; k < 4; k++) {
      var a = k * Math.PI / 2 + Math.PI / 4, px = e.x + Math.cos(a) * 85, py = e.y + Math.sin(a) * 85;
      if (px > 40 && px < 600 && py > 150 && py < 450 && !pointBlocked(px, py)) addHazard("poison", px, py, 32, 200, 18);
    }
  }
}

AIS.warden = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx), p2 = e.hp <= e.maxHp * 0.5, spd = d.speed * (p2 ? 1.2 : 1);
  e.slamT = e.slamT || 0; e.sumT = e.sumT || 0;
  if (e.atkCd > 0) e.atkCd--;
  if (e.slamT > 0) e.slamT--;
  if (e.sumT > 0) e.sumT--;
  e.moving = false;
  e.regenning = false;
  if (e.state !== "spawn" && e.state !== "intro" && e.hp < e.maxHp && animClock - (e.lastHit || 0) > d.regenDelay) {
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * d.regen * (p2 ? 1.5 : 1));
    e.regenning = true;
    if (animClock % 5 === 0) addSparks(e.x + (Math.random() - 0.5) * 20, e.y - 4, "#6fdc6f", 2);
  }
  switch (e.state) {
    case "spawn":
      e.face = ang; e.timer--;
      if (e.timer <= 0) { e.state = "intro"; e.timer = ROOK_INTRO_TICKS; e.slamT = 80; e.sumT = 110; }
      return;
    case "intro":
      e.face = ang; e.timer--;
      if (e.timer <= 0) e.state = "chase";
      return;
    case "slamwind":
      e.face = ang; e.timer--;
      e.animOv = { a: "slash", f: 0 };
      e.tele = { k: "circle", r: d.slamR, a: 1 - e.timer / e.atkTotal };
      if (e.timer <= 0) { wardenSlam(e); e.state = "slamrec"; e.timer = 22; }
      return;
    case "slamrec":
      e.animOv = { a: "slash", f: 2 };
      e.timer--; if (e.timer <= 0) e.state = "chase";
      return;
    case "swing":
      e.face = ang; e.timer--;
      e.animOv = { a: "slash", f: slashFrame(e) };
      if (e.timer <= 0) {
        if (dist < d.swingRange + 14 && damagePlayer(d.swingDmg * e.dmgMult)) applyPoison(40);
        e.state = "chase";
      }
      return;
    case "summon":
      e.face = ang; e.flash = (e.timer % 6 < 3) ? 0.6 : 0;
      if (e.timer === 17) {
        makeEnemy("crawler", Math.max(30, e.x - 46), e.y + 14);
        makeEnemy(p2 ? "bloater" : "crawler", Math.min(CANVAS_W - 30, e.x + 46), e.y + 14);
      }
      e.timer--; if (e.timer <= 0) e.state = "chase";
      return;
  }
  chaseMove(e, dx, dy, spd);
  if (p2 && e.moving) e.animOv = { a: "sprint", f: clockFrameOf(ANIM_META.sprint) };
  if (dist < d.swingRange && e.atkCd <= 0) { e.state = "swing"; e.timer = d.swingWindup; e.atkTotal = d.swingWindup; e.atkCd = d.swingCd; }
  else if (e.slamT <= 0 && dist < 220) { e.state = "slamwind"; e.timer = d.slamWind; e.atkTotal = d.slamWind; e.slamT = Math.round(d.slamCd * (p2 ? 0.7 : 1)); }
  else if (e.sumT <= 0 && countAliveNonBoss() < d.summonMax) { e.state = "summon"; e.timer = 34; e.sumT = Math.round(d.summonCd * (p2 ? 0.7 : 1)); }
};

// ----- BOSS: the Ember Drake ----------------------------------------------
AIS.drake = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx), p2 = e.hp <= e.maxHp * 0.5, spd = d.speed * (p2 ? 1.2 : 1);
  e.atkT = e.atkT || 0;
  if (e.atkT > 0) e.atkT--;
  e.moving = false;
  var px = playerCenterX(), py = playerCenterY();
  switch (e.state) {
    case "spawn":
      e.face = ang; e.timer--;
      if (e.timer <= 0) { e.state = "intro"; e.timer = ROOK_INTRO_TICKS; }
      return;
    case "intro":
      e.face = ang; e.timer--;
      if (e.timer <= 0) { e.state = "move"; e.atkT = 50; }
      return;
    case "bwind":
      if (e.timer > d.breathWind * 0.5) e.face = ang;
      e.animOv = { a: "shoot", f: 1 };
      e.tele = { k: "cone", ang: e.face, half: d.breathHalf, range: d.breathRange, a: 1 - e.timer / d.breathWind, active: false };
      e.timer--;
      if (e.timer <= 0) { e.state = "breath"; e.timer = d.breathTicks; e.hitT = 0; e.combo = p2 && Math.random() < 0.75; e.rockT = 6; }
      return;
    case "breath": {
      var da = angleDiff(ang, e.face);
      e.face += Math.max(-0.05, Math.min(0.05, da));
      e.animOv = { a: "shoot", f: 0 };
      e.tele = { k: "cone", ang: e.face, half: d.breathHalf, range: d.breathRange, a: 1, active: true };
      for (var k = 0; k < 3; k++) {
        var a2 = e.face + (Math.random() - 0.5) * d.breathHalf * 2, r2 = 30 + Math.random() * (d.breathRange - 30);
        addSparks(e.x + Math.cos(a2) * r2, e.y + Math.sin(a2) * r2, Math.random() < 0.5 ? "#ff8a3c" : "#ffd36a", 1);
      }
      e.hitT--;
      var pa = Math.atan2(py - e.y, px - e.x), pd = Math.sqrt((px - e.x) * (px - e.x) + (py - e.y) * (py - e.y));
      if (e.hitT <= 0 && pd < d.breathRange && Math.abs(angleDiff(pa, e.face)) < d.breathHalf) {
        e.hitT = 8;
        if (damagePlayer(d.breathDps * 8 * e.dmgMult)) applyBurn(d.burn.dur);
      }
      if (e.combo) {                                // fire AND rocks at the same time
        e.rockT--;
        if (e.rockT <= 0) { e.rockT = d.rockGap; fireShot(e.x + Math.cos(ang) * 20, e.y + Math.sin(ang) * 20, ang, d.rockSpeed, d.rockDmg * e.dmgMult, "rock"); }
      }
      e.timer--;
      if (e.timer <= 0) { e.state = "recover"; e.timer = d.recover; e.atkT = Math.round(d.attackCd * (p2 ? 0.6 : 1)); }
      return;
    }
    case "rwind":
      e.face = ang; e.timer--;
      e.animOv = { a: "shoot", f: 1 };
      e.tele = { k: "fan", ang: ang, n: p2 ? 5 : 3, spread: 0.28, len: 130, a: 1 - e.timer / e.atkTotal };
      if (e.timer <= 0) {
        var n = p2 ? 5 : 3;
        for (var i = 0; i < n; i++) {
          var aa = ang + (i - (n - 1) / 2) * 0.28;
          fireShot(e.x + Math.cos(aa) * 20, e.y + Math.sin(aa) * 20, aa, d.rockSpeed, d.rockDmg * e.dmgMult, "rock");
        }
        e.fireFlash = 4; e.state = "recover"; e.timer = d.recover; e.atkT = Math.round(d.attackCd * (p2 ? 0.6 : 1));
      }
      return;
    case "cwind":
      if (e.timer > d.chargeWind * 0.5) e.dashAng = ang;
      e.face = e.dashAng;
      e.animOv = { a: "shoot", f: 1 };
      e.tele = { k: "line", ang: e.dashAng, len: 320, w: 36, a: 1 - e.timer / d.chargeWind };
      e.timer--;
      if (e.timer <= 0) { e.state = "cdash"; e.timer = d.chargeTicks; e.hitDone = false; }
      return;
    case "cdash": {
      var m = moveEnemy(e, Math.cos(e.dashAng) * d.chargeSpeed, Math.sin(e.dashAng) * d.chargeSpeed);
      e.moving = true; e.face = e.dashAng;
      e.animOv = { a: "sprint", f: clockFrameOf(ANIM_META.sprint) };
      if (!e.hitDone && dashHitsPlayer(e)) { if (damagePlayer(d.chargeDmg * e.dmgMult)) applyBurn(30); e.hitDone = true; }
      if (animClock % 2 === 0) addHazardTrail(e);
      e.timer--;
      if (e.timer <= 0 || m < 2) { e.state = "recover"; e.timer = d.recover + 6; e.atkT = Math.round(d.attackCd * (p2 ? 0.6 : 1)); }
      return;
    }
    case "recover":
      e.timer--; if (e.timer <= 0) e.state = "move";
      return;
  }
  bandMove(e, dx, dy, dist, d.prefMin, d.prefMax, spd);
  if (e.moving && p2) e.animOv = { a: "sprint", f: clockFrameOf(ANIM_META.sprint) };
  if (e.atkT <= 0) {
    var r = Math.random();
    if (dist < d.breathRange + 30 && r < 0.42) { e.state = "bwind"; e.timer = d.breathWind; }
    else if (r < 0.72) { e.state = "rwind"; e.timer = 14; e.atkTotal = 14; }
    else { e.state = "cwind"; e.timer = d.chargeWind; e.dashAng = ang; }
  }
};

function addHazardTrail(e) {
  if (hazards.length < 6) addHazard("fire", e.x, e.y, 20, 60, 0);
}

// ----- BOSS: the Frost Regent ---------------------------------------------
AIS.regent = function (e, dx, dy, dist) {
  var d = e.def, ang = Math.atan2(dy, dx), p2 = e.hp <= e.maxHp * 0.5;
  e.atkT = e.atkT || 0;
  if (e.atkCd > 0) e.atkCd--;
  if (e.atkT > 0) e.atkT--;
  e.moving = false;
  var px = playerCenterX(), py = playerCenterY();
  e.sumDone = e.sumDone || [false, false];
  switch (e.state) {
    case "spawn":
      e.face = ang; e.timer--;
      if (e.timer <= 0) { e.state = "intro"; e.timer = ROOK_INTRO_TICKS; }
      return;
    case "intro":
      e.face = ang; e.timer--;
      if (e.timer <= 0) { e.state = "circle"; e.atkT = 50; }
      return;
    case "spikewind":
      e.face = ang; e.timer--;
      e.animOv = { a: "slash", f: 0 };
      e.tele = { k: "fan", ang: ang, n: d.spikeFan + (p2 ? 2 : 0), spread: 0.22, len: 150, a: 1 - e.timer / e.atkTotal };
      if (e.timer <= 0) { regentSpikes(e, ang); e.state = p2 ? "spike2" : "recover"; e.timer = p2 ? 12 : 26; }
      return;
    case "spike2":
      e.animOv = { a: "slash", f: 2 };
      e.timer--;
      if (e.timer <= 0) { regentSpikes(e, Math.atan2(py - e.y, px - e.x)); e.state = "recover"; e.timer = 26; }
      return;
    case "beamwind":
      if (e.timer > d.beamWind * 0.5) e.beamAng = ang;
      e.face = e.beamAng;
      e.animOv = { a: "slash", f: 0 };
      e.tele = { k: "beam", ang: e.beamAng, len: d.beamLen, hw: d.beamHalfW, a: 1 - e.timer / d.beamWind, active: false };
      e.timer--;
      if (e.timer <= 0) {
        e.state = "beam"; e.timer = d.beamTicks; e.hitT = 0;
        if (p2) { e.sweepDir = Math.random() < 0.5 ? 1 : -1; e.beamAng -= e.sweepDir * d.sweep / 2; }
      }
      return;
    case "beam":
      if (p2) e.beamAng += e.sweepDir * (d.sweep / d.beamTicks);
      e.face = e.beamAng;
      e.animOv = { a: "slash", f: 1 };
      e.tele = { k: "beam", ang: e.beamAng, len: d.beamLen, hw: d.beamHalfW, a: 1, active: true };
      e.hitT--;
      if (e.hitT <= 0 && inBeam(e.x, e.y, e.beamAng, d.beamLen, d.beamHalfW + 8, px, py)) {
        e.hitT = 4;
        if (damagePlayer(d.beamDmg * e.dmgMult)) applySlow(d.slow.dur);
      }
      if (animClock % 2 === 0) { var rr = 30 + Math.random() * (d.beamLen - 30); addSparks(e.x + Math.cos(e.beamAng) * rr, e.y + Math.sin(e.beamAng) * rr, "#bfe8ff", 1); }
      e.timer--;
      if (e.timer <= 0) { e.state = "recover"; e.timer = 28; }
      return;
    case "recover":
      e.timer--;
      if (e.timer <= 0) { e.state = "circle"; e.atkT = Math.round(d.attackCd * (p2 ? 0.65 : 1)); }
      return;
    case "swing":
      e.face = ang; e.timer--;
      e.animOv = { a: "slash", f: slashFrame(e) };
      if (e.timer <= 0) {
        if (dist < d.swingRange + 14 && damagePlayer(d.swingDmg * e.dmgMult)) applySlow(40);
        e.state = "circle";
      }
      return;
    case "summon":
      e.face = ang; e.flash = (e.timer % 6 < 3) ? 0.6 : 0;
      if (e.timer === 17) {
        makeEnemy("guard", Math.max(30, e.x - 50), e.y + 16);
        makeEnemy("guard", Math.min(CANVAS_W - 30, e.x + 50), e.y + 16);
      }
      e.timer--; if (e.timer <= 0) { e.state = "circle"; }
      return;
  }
  // circle: orbit the player at orbitR
  e.face = ang;
  var radial = Math.max(-1, Math.min(1, (dist - d.orbitR) / 50));
  var vx = Math.cos(ang) * radial - Math.sin(ang) * e.orbit, vy = Math.sin(ang) * radial + Math.cos(ang) * e.orbit;
  var vl = Math.sqrt(vx * vx + vy * vy) || 1, sp = d.speed * (p2 ? 1.15 : 1);
  var moved = moveEnemy(e, vx / vl * sp, vy / vl * sp);
  e.moving = moved > 0.3;
  if (moved < sp * 0.3) { e.stuck++; if (e.stuck > 8) { e.orbit *= -1; e.stuck = 0; } } else e.stuck = 0;
  for (var si = 0; si < d.summonAt.length; si++) {
    if (!e.sumDone[si] && e.hp <= e.maxHp * d.summonAt[si]) { e.sumDone[si] = true; e.state = "summon"; e.timer = 34; return; }
  }
  if (dist < d.swingRange && e.atkCd <= 0) { e.state = "swing"; e.timer = d.swingWindup; e.atkTotal = d.swingWindup; e.atkCd = d.swingCd; return; }
  if (e.atkT <= 0) {
    if (Math.random() < 0.5) { e.state = "spikewind"; e.timer = 16; e.atkTotal = 16; }
    else { e.state = "beamwind"; e.timer = d.beamWind; e.beamAng = ang; }
  }
};

function regentSpikes(e, ang) {
  var d = e.def, n = d.spikeFan + (e.hp <= e.maxHp * 0.5 ? 2 : 0);
  for (var i = 0; i < n; i++) {
    var a = ang + (i - (n - 1) / 2) * 0.22;
    fireShot(e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 20, a, d.spikeSpeed, d.spikeDmg * e.dmgMult, "ice", { slow: d.slow.dur });
  }
  e.fireFlash = 4;
}

// ---------------------------------------------------------------------
// dispatcher (called from the Step 4 enemy loop through the hook)
// ---------------------------------------------------------------------
extraEnemyAI = function (e, dx, dy, dist) {
  var ai = e.def.ai;
  if (!ai || !AIS[ai]) return false;
  e.animOv = null; e.tele = null;
  AIS[ai](e, dx, dy, dist);
  return true;
};

// ---------------------------------------------------------------------
// telegraphs
// ---------------------------------------------------------------------
var _s7_drawTelegraphs = drawTelegraphs;
drawTelegraphs = function () {
  _s7_drawTelegraphs();
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i], t = e.tele;
    if (e.dead || !t) { if (e.beam && !e.dead) drawHealBeam(e); continue; }
    ctx.save();
    ctx.translate(e.x, e.y);
    if (t.k === "line") {
      ctx.rotate(t.ang);
      ctx.fillStyle = "rgba(235,60,60," + (0.15 + 0.3 * t.a) + ")"; ctx.fillRect(0, -t.w / 2, t.len, t.w);
      ctx.strokeStyle = "rgba(255,120,120,0.9)"; ctx.lineWidth = 2; ctx.strokeRect(0, -t.w / 2, t.len, t.w);
    } else if (t.k === "cone") {
      ctx.rotate(t.ang);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, t.range, -t.half, t.half); ctx.closePath();
      ctx.fillStyle = t.active ? "rgba(255,140,40," + (0.28 + 0.12 * Math.sin(animClock)) + ")" : "rgba(255,90,40," + (0.1 + 0.2 * t.a) + ")";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,170,90,0.9)"; ctx.lineWidth = 2; ctx.stroke();
    } else if (t.k === "circle") {
      ctx.fillStyle = "rgba(120,220,80," + (0.08 + 0.22 * t.a) + ")";
      ctx.beginPath(); ctx.arc(0, 0, t.r, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = "rgba(160,255,110,0.85)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, t.r * (0.35 + 0.65 * t.a), 0, TWO_PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, t.r, 0, TWO_PI); ctx.stroke();
    } else if (t.k === "ring") {
      ctx.globalAlpha = 0.5; ctx.strokeStyle = "#ff6b6b"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, t.r, 0, TWO_PI); ctx.stroke();
    } else if (t.k === "aim") {
      ctx.globalAlpha = 0.25 + 0.5 * t.a; ctx.strokeStyle = "#ffb060"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 14 + 6 * (1 - t.a), 0, TWO_PI); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(t.ang) * t.len, Math.sin(t.ang) * t.len); ctx.stroke();
    } else if (t.k === "fan") {
      ctx.globalAlpha = 0.2 + 0.5 * t.a; ctx.strokeStyle = "#bfe8ff"; ctx.lineWidth = 2;
      for (var f = 0; f < t.n; f++) {
        var a = t.ang + (f - (t.n - 1) / 2) * t.spread;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * t.len, Math.sin(a) * t.len); ctx.stroke();
      }
    } else if (t.k === "beam") {
      ctx.translate(t.ox || 0, t.oy || 0);
      ctx.rotate(t.ang);
      if (t.active) {
        ctx.fillStyle = "rgba(190,235,255,0.55)"; ctx.fillRect(0, -t.hw, t.len, t.hw * 2);
        ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(0, -t.hw * 0.35, t.len, t.hw * 0.7);
      } else {
        ctx.fillStyle = "rgba(150,210,255," + (0.08 + 0.2 * t.a) + ")"; ctx.fillRect(0, -t.hw, t.len, t.hw * 2);
        ctx.strokeStyle = "rgba(200,235,255,0.8)"; ctx.lineWidth = 1.5; ctx.strokeRect(0, -t.hw, t.len, t.hw * 2);
      }
    }
    ctx.restore();
    if (e.beam) drawHealBeam(e);
  }
};

function drawHealBeam(e) {
  ctx.save();
  ctx.strokeStyle = "rgba(110,240,150,0.85)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(e.x, e.y - 6); ctx.lineTo(e.beam.x, e.beam.y - 6); ctx.stroke();
  ctx.restore();
}

// guard shield + regen glow + status look
var _s7_drawEnemy = drawEnemy;
drawEnemy = function (e) {
  _s7_drawEnemy(e);
  if (e.dead) return;
  if (e.def.shield) {
    var im = imgCached("fx2/shield_arc.png");
    if (imgReady(im)) {
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.face + Math.PI / 2);
      ctx.globalAlpha = 0.9; ctx.drawImage(im, -26, -34, 52, 52);
      ctx.restore();
    }
  }
  if (e.regenning) {
    ctx.save(); ctx.globalAlpha = 0.25 + 0.15 * Math.sin(animClock * 0.4); ctx.fillStyle = "#6fdc6f";
    ctx.beginPath(); ctx.ellipse(e.x, e.y, e.w * 0.8, e.h * 0.9, 0, 0, TWO_PI); ctx.fill(); ctx.restore();
  }
};

// boss bar: green while the Warden regenerates
var _s7_drawBossBar = drawBossBar;
drawBossBar = function () {
  _s7_drawBossBar();
  for (var i = 0; i < enemies.length; i++) {
    var b = enemies[i];
    if (b.boss && !b.dead && b.regenning && b.state !== "spawn") {
      ctx.fillStyle = "#6fdc6f"; ctx.font = "bold 9px Arial"; ctx.textAlign = "center";
      ctx.fillText("REGENERATING", 320, 188);
    }
  }
};

// ---------------------------------------------------------------------
// war room: the level's own boss
// ---------------------------------------------------------------------
resetWarroom = function () {
  var cfg = levelCfg(), id = cfg ? cfg.boss : "rook";
  if (id === "dreadnought" && typeof spawnDreadnought === "function") { spawnDreadnought(); placePlayerAtStart(); return; }
  var b = currentArena.bossSpawn || [320, 210];
  makeEnemy(id, b[0], b[1]);
  placePlayerAtStart();
};

drawWarroomOverlay = function () {
  var nm = "the boss";
  for (var i = 0; i < enemies.length; i++) if (enemies[i].boss) nm = enemies[i].def.name;
  headlineText("War Room - defeat " + nm, "#56ccf2");
  drawBossBar();
};

// ---------------------------------------------------------------------
// lifecycle: statuses, hazards, survival mix
// ---------------------------------------------------------------------
var _s7_startEncounter = startEncounter;
startEncounter = function (type) {
  clearStatuses(); hazards = []; explosions = []; hzTimer = 90;
  _s7_startEncounter(type);
  if (hazardRule() === "ice") {
    for (var i = 0; i < 3; i++) { var p = freePoint(90, 0); addHazard("ice", p[0], p[1], 46, 99999, 0); }
  }
};

var _s7_updateEncounterRoom = updateEncounterRoom;
updateEncounterRoom = function () {
  _s7_updateEncounterRoom();
  if (gameState === "encounter") { updatePlayerStatus(); updateHazardSpawner(); updateHazards(); }
};

var _s7_startDeath = startDeath;
startDeath = function () { clearStatuses(); _s7_startDeath(); };

var _s7_retryLevel = retryLevel;
retryLevel = function () { clearStatuses(); hazards = []; _s7_retryLevel(); };

var _s7_goExitReady = goExitReady;
goExitReady = function () { clearStatuses(); hazards = []; _s7_goExitReady(); };

var _s7_buildSurvivalQueue = buildSurvivalQueue;
buildSurvivalQueue = function (n) {
  var q = _s7_buildSurvivalQueue(n);
  function add(t, c) { for (var i = 0; i < c; i++) q.push(t); }
  if (n >= 3) add("crawler", Math.floor(n / 3));
  if (n >= 4) add("imp", Math.floor((n - 2) / 3));
  if (n >= 5) add("guard", Math.floor((n - 3) / 4));
  if (n >= 6) add("bloater", Math.floor((n - 4) / 4));
  if (n >= 7) add("archer", Math.floor((n - 5) / 3));
  if (n >= 8) add("mender", 1);
  if (n >= 9) add("brute", Math.floor((n - 7) / 3));
  return shuffleArray(q);
};

// status chips next to the HUD
var _s7_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () {
  _s7_drawPlayerHUD();
  var x = 8, y = 116;
  function chip(label, col) {
    ctx.font = "bold 10px Arial";
    var w = ctx.measureText(label).width + 14;
    ctx.fillStyle = "rgba(0,0,0,0.6)"; roundRect(ctx, x, y, w, 16, 6); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, 16, 6); ctx.stroke();
    ctx.fillStyle = col; ctx.textAlign = "left"; ctx.fillText(label, x + 7, y + 12);
    x += w + 6;
  }
  if (poisonT > 0) chip("POISONED", "#8be85c");
  if (burnT > 0) chip("BURNING", "#ff9a3c");
  if (slowTimer > 0) chip("SLOWED", "#8fd0ff");
  if (rallyTimer > 0) chip("RALLY", "#8ae0b0");
};
