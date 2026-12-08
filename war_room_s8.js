// =====================================================================
// WAR ROOM - STEP 8: Level 5, Orbital Station (space)
//   * you fly your fighter's starship: sword = slash, gun = lasers
//     (same controls, perks, ultimates, signature moves as on foot)
//   * Trap room becomes "Defend the satellite": drones ram it, gunships
//     shoot it, bombers launch missiles at it - you must keep it alive
//   * War room: the Dreadnought (turrets, sweeping laser, missile salvos,
//     hangar launching drones, core ring in phase 2)
// =====================================================================

function isSpace() { var c = levelCfg(); return !!(c && c.space); }

var satellite = null;
var satelliteLost = false;
var SAT_RECT = { hw: 30, hh: 26 };

function damageSatellite(n) {
  if (!satellite || satellite.hp <= 0) return;
  satellite.hp = Math.max(0, satellite.hp - n);
  satellite.flash = 6;
  spawnExplosion(satellite.x + (Math.random() - 0.5) * 40, satellite.y + (Math.random() - 0.5) * 30, 30);
  if (satellite.hp <= 0 && gameState === "encounter" && !playerDead) {
    satelliteLost = true;
    for (var i = 0; i < 6; i++) spawnExplosion(satellite.x + (Math.random() - 0.5) * 70, satellite.y + (Math.random() - 0.5) * 50, 50);
    playerHealth = 0;
    startDeath();
  }
}

// ---------------------------------------------------------------------
// the player's starship
// ---------------------------------------------------------------------
var _s8_drawPlayerSprite = drawPlayerSprite;
drawPlayerSprite = function (cx, cy, sheetOverride, dirOverride, charId, scale) {
  if (!isSpace() || charId) { _s8_drawPlayerSprite(cx, cy, sheetOverride, dirOverride, charId, scale); return; }
  if (playerDead) {
    var f = Math.min(4, Math.floor((DEATH_TICKS - deathTimer) / 6));
    var ex = imgCached("fx2/explosion.png");
    if (imgReady(ex)) ctx.drawImage(ex, f * 64, 0, 64, 64, cx - 40, cy - 40, 80, 80);
    return;
  }
  var im = imgCached("ships/" + settings.character + ".png");
  var dir = (dirOverride !== undefined && dirOverride !== null) ? dirOverride : angleToDir(aimAngle);
  var alpha = (playerInvuln > 0 && Math.floor(animClock / 2) % 2 === 0) ? 0.45 : 1;
  var fr = Math.floor(animClock / (playerSprinting ? 2 : 4)) % 2;
  drawFrameRaw(im, fr, dir, cx, cy, (scale && scale < 3 ? scale : SPACE.playerScale), playerHurtTimer > 0 ? 0.6 : 0, alpha);
};

var _s8_movePlayer = movePlayer;
movePlayer = function () {
  var save = { ox: PLAYER_FEET.ox, oy: PLAYER_FEET.oy, w: PLAYER_FEET.w, h: PLAYER_FEET.h }, space = isSpace();
  if (space) { var s = SPACE.shipHit; PLAYER_FEET.ox = s.ox; PLAYER_FEET.oy = s.oy; PLAYER_FEET.w = s.w; PLAYER_FEET.h = s.h; }
  var r = _s8_movePlayer();
  PLAYER_FEET.ox = save.ox; PLAYER_FEET.oy = save.oy; PLAYER_FEET.w = save.w; PLAYER_FEET.h = save.h;
  if (space && gameState === "encounter") keepOutOfBodies();
  return r;
};

// the satellite and the Dreadnought's hull are solid for the player
function pushOut(rx, ry, rw, rh) {
  if (!rectsOverlap(PlayerX, PlayerY, PlayerWidth, PlayerHeight, rx, ry, rw, rh)) return;
  var l = PlayerX + PlayerWidth - rx, r = rx + rw - PlayerX, t = PlayerY + PlayerHeight - ry, b = ry + rh - PlayerY;
  var m = Math.min(l, r, t, b);
  if (m === l) PlayerX -= l; else if (m === r) PlayerX += r; else if (m === t) PlayerY -= t; else PlayerY += b;
  PlayerX = Math.max(0, Math.min(CANVAS_W - PlayerWidth, PlayerX));
  PlayerY = Math.max(130, Math.min(CANVAS_H - PlayerHeight, PlayerY));
}

function keepOutOfBodies() {
  if (satellite && satellite.hp > 0) pushOut(satellite.x - SAT_RECT.hw, satellite.y - SAT_RECT.hh, SAT_RECT.hw * 2, SAT_RECT.hh * 2);
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.def.ai === "dread") {            // the hull is a ceiling: you can only ever be pushed down, below it
      var rx = e.x - e.w / 2 + 8, ry = e.y - e.h / 2, rw = e.w - 16, rh = e.h + 4;
      if (rectsOverlap(PlayerX, PlayerY, PlayerWidth, PlayerHeight, rx, ry, rw, rh)) PlayerY = ry + rh;
    }
  }
}

// lasers instead of bullets
var _s8_drawBullets = drawBullets;
drawBullets = function () {
  if (!isSpace()) { _s8_drawBullets(); return; }
  var im = imgCached("fx2/laser_" + settings.character + ".png");
  for (var i = 0; i < bullets.length; i++) {
    var b = bullets[i];
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle);
    if (imgReady(im)) ctx.drawImage(im, -15, -4, 30, 8);
    else { ctx.fillStyle = "#9fe"; ctx.fillRect(-12, -2, 24, 4); }
    ctx.restore();
  }
};

// the sword is a big slash: stop it from reaching across the whole screen at the Dreadnought
var _s8_swingBlade = swingBlade;
swingBlade = function () {
  var shrunk = [];
  for (var i = 0; i < enemies.length; i++) if (enemies[i].def.ai === "dread") { shrunk.push([enemies[i], enemies[i].w]); enemies[i].w = 60; }
  _s8_swingBlade();
  for (var j = 0; j < shrunk.length; j++) shrunk[j][0].w = shrunk[j][1];
};

// ---------------------------------------------------------------------
// enemies in space
// ---------------------------------------------------------------------
var _s8_makeEnemy = makeEnemy;
makeEnemy = function (typeId, x, y) {
  var e = _s8_makeEnemy(typeId, x, y);
  if (e.def.ship) {
    e.tgtSat = !!(satellite && satellite.hp > 0 && Math.random() < ({ drone: 0.75, gunship: 0.5, bomber: 0.95 }[typeId] || 0));
    e.shotTimer = 30 + Math.floor(Math.random() * 40);
  }
  return e;
};

function targetOf(e) {
  if (e.tgtSat && satellite && satellite.hp > 0) return { x: satellite.x, y: satellite.y, sat: true };
  return { x: playerCenterX(), y: playerCenterY(), sat: false };
}

AIS.drone = function (e, dx, dy, dist) {
  var d = e.def, t = targetOf(e), tx = t.x - e.x, ty = t.y - e.y, td = Math.sqrt(tx * tx + ty * ty) || 1;
  e.moving = true;
  if (e.state === "spawn") { e.timer--; if (e.timer <= 0) e.state = "chase"; return; }
  var wob = Math.sin(animClock * 0.25 + e.x) * 0.5;
  chaseMove(e, tx + (-ty / td) * wob * 40, ty + (tx / td) * wob * 40, d.speed);
  if (t.sat) {
    if (Math.abs(e.x - satellite.x) < SAT_RECT.hw + 8 && Math.abs(e.y - satellite.y) < SAT_RECT.hh + 8) {
      damageSatellite(d.satDmg); spawnExplosion(e.x, e.y, 36); killEnemy(e, true);
    }
  } else if (rectsOverlap(PlayerX, PlayerY, PlayerWidth, PlayerHeight, e.x - 10, e.y - 10, 20, 20)) {
    damagePlayer(d.ramDmg * e.dmgMult); spawnExplosion(e.x, e.y, 36); killEnemy(e, true);
  }
};

AIS.gunship = function (e, dx, dy, dist) {
  var d = e.def, t = targetOf(e), tx = t.x - e.x, ty = t.y - e.y, td = Math.sqrt(tx * tx + ty * ty) || 1;
  e.moving = false;
  if (e.state === "spawn") { e.timer--; if (e.timer <= 0) e.state = "move"; return; }
  var ang = Math.atan2(ty, tx);
  if (e.state === "aim") {
    e.face = ang; e.timer--;
    e.tele = { k: "aim", ang: ang, a: 1 - e.timer / e.atkTotal, len: 120 };
    if (e.timer <= 0) {
      fireShot(e.x + Math.cos(ang) * 16, e.y + Math.sin(ang) * 16, ang, d.shotSpeed, (t.sat ? d.satDmg : d.dmg * e.dmgMult), "laser", { toSat: t.sat, r: 4 });
      e.state = "move"; e.shotTimer = d.shotMin + Math.floor(Math.random() * (d.shotMax - d.shotMin));
    }
    return;
  }
  bandMove(e, tx, ty, td, d.prefMin, d.prefMax, d.speed);
  e.moving = true;
  e.shotTimer--;
  if (e.shotTimer <= 0) { e.state = "aim"; e.timer = d.windup; e.atkTotal = d.windup; }
};

AIS.bomber = function (e, dx, dy, dist) {
  var d = e.def, t = targetOf(e), tx = t.x - e.x, ty = t.y - e.y, td = Math.sqrt(tx * tx + ty * ty) || 1;
  e.moving = false;
  if (e.state === "spawn") { e.timer--; if (e.timer <= 0) { e.state = "move"; e.dropT = 40; } return; }
  e.face = Math.atan2(ty, tx);
  if (td > 170) { chaseMove(e, tx, ty, d.speed); e.moving = true; }
  e.dropT = (e.dropT || 0) - 1;
  if (e.dropT <= 0) {
    e.dropT = d.dropCd;
    fireShot(e.x, e.y + 8, Math.atan2(ty, tx), d.missileSpeed, t.sat ? d.satDmg : d.missileDmg * e.dmgMult, "missile",
             { homing: true, turn: 0.05, r: 8, explode: true, life: d.missileLife, toSat: t.sat });
  }
};

// ----- the Dreadnought ---------------------------------------------------
function spawnDreadnought() { return makeEnemy("dreadnought", 320, 175); }

AIS.dread = function (e, dx, dy, dist) {
  var d = e.def, p2 = e.hp <= e.maxHp * 0.5, px = playerCenterX(), py = playerCenterY();
  e.moving = false; e.face = Math.PI / 2;
  e.dt = (e.dt || 0) + 1;
  if (e.state === "spawn") { e.timer--; if (e.timer <= 0) { e.state = "intro"; e.timer = ROOK_INTRO_TICKS; } return; }
  if (e.state === "intro") {
    e.timer--;
    if (e.timer <= 0) { e.state = "fight"; e.turretT = 40; e.beamT = 110; e.salvoT = 190; e.hangT = 90; e.ringT = 200; }
    return;
  }
  e.x += (320 + Math.sin(e.dt * 0.012) * 80 - e.x) * 0.05;
  e.y = 175;
  var ox = e.x, oy = e.y + 50;
  if (e.state === "beamwind") {
    if (e.timer > d.beamWind * 0.5) e.beamAng = Math.atan2(py - oy, px - ox);
    e.tele = { k: "beam", ang: e.beamAng, len: 520, hw: d.beamHalfW, a: 1 - e.timer / d.beamWind, active: false, oy: 50 };
    e.timer--;
    if (e.timer <= 0) { e.state = "beam"; e.timer = d.beamTicks; e.sweepDir = Math.random() < 0.5 ? 1 : -1; e.beamBase = e.beamAng; e.hitT = 0; }
    return;
  }
  if (e.state === "beam") {
    var prog = 1 - e.timer / d.beamTicks;
    e.beamAng = e.beamBase + e.sweepDir * (-0.7 + 1.4 * prog) * (p2 ? 1.2 : 1);
    e.tele = { k: "beam", ang: e.beamAng, len: 520, hw: d.beamHalfW, a: 1, active: true, oy: 50 };
    e.hitT--;
    if (e.hitT <= 0 && inBeam(ox, oy, e.beamAng, 520, d.beamHalfW + 6, px, py)) { e.hitT = 5; damagePlayer(d.beamDmg * e.dmgMult); }
    if (animClock % 2 === 0) { var rr = 30 + Math.random() * 480; addSparks(ox + Math.cos(e.beamAng) * rr, oy + Math.sin(e.beamAng) * rr, "#ff8aa0", 1); }
    e.timer--;
    if (e.timer <= 0) { e.state = "fight"; e.beamT = Math.round(d.beamCd * (p2 ? 0.7 : 1)); }
    return;
  }
  // fight: independent weapon timers
  e.turretT--; e.beamT--; e.salvoT--; e.hangT--; if (p2) e.ringT--;
  if (e.turretT <= 0) {
    e.turretT = Math.round(d.turretCd * (p2 ? 0.7 : 1));
    e.side = -(e.side || 1);
    var pts = [[e.x + e.side * 100, e.y + 45], [e.x + e.side * 50, e.y + 58]];
    for (var i = 0; i < pts.length; i++) {
      var a = Math.atan2(py - pts[i][1], px - pts[i][0]) + (Math.random() - 0.5) * 0.12;
      fireShot(pts[i][0], pts[i][1], a, d.turretSpeed, d.turretDmg * e.dmgMult, "laser", { r: 4 });
    }
  }
  if (e.beamT <= 0) { e.state = "beamwind"; e.timer = d.beamWind; e.beamAng = Math.atan2(py - oy, px - ox); return; }
  if (e.salvoT <= 0) {
    e.salvoT = Math.round(d.salvoCd * (p2 ? 0.7 : 1));
    for (var m = 0; m < d.missiles; m++) {
      var mx = e.x + (m - (d.missiles - 1) / 2) * 56;
      fireShot(mx, e.y + 56, Math.PI / 2 + (m - (d.missiles - 1) / 2) * 0.22, 3.2, d.missileDmg * e.dmgMult, "missile",
               { homing: true, turn: 0.045, r: 8, explode: true, life: 190 });
    }
  }
  if (e.hangT <= 0) {
    e.hangT = Math.round(d.hangarCd * (p2 ? 0.7 : 1));
    var alive = 0;
    for (var k = 0; k < enemies.length; k++) if (!enemies[k].dead && enemies[k].type === "drone") alive++;
    if (alive < d.hangarMax) for (var j = -1; j <= 1; j++) { var dr = makeEnemy("drone", e.x + j * 60, e.y + 80); dr.tgtSat = false; }
  }
  if (p2 && e.ringT <= 0) {
    e.ringT = 210;
    for (var r = 0; r < 12; r++) { var ra = r / 12 * TWO_PI + e.dt * 0.01; fireShot(e.x, e.y + 40, ra, 4, d.turretDmg * e.dmgMult, "laser", { r: 4 }); }
    ringFx(e.x, e.y + 40, 70, "#ff8aa0", 14);
  }
};

// ---------------------------------------------------------------------
// drawing: enemy ships, the Dreadnought, the satellite
// ---------------------------------------------------------------------
var _s8_drawEnemy = drawEnemy;
drawEnemy = function (e) {
  if (!e.def.ship) { _s8_drawEnemy(e); return; }
  var flash = e.flash > 0 ? e.flash / 4 : 0;
  if (e.def.ai === "dread") {
    var im = imgCached("space/dreadnought.png"), fr = Math.floor(animClock / 6) % 2;
    var w = 320 * e.def.scale, h = 160 * e.def.scale;
    ctx.save();
    if (e.state === "spawn") ctx.globalAlpha = 1 - e.timer / SPAWN_TICKS;
    if (e.dead) ctx.globalAlpha = Math.max(0, 1 - e.deathTimer / 70);
    if (imgReady(im)) ctx.drawImage(im, fr * 320, 0, 320, 160, e.x - w / 2, e.y - h / 2 - 6, w, h);
    ctx.restore();
    if (flash > 0) {
      ctx.save(); ctx.globalAlpha = 0.35 * flash; ctx.fillStyle = "#ffffff";
      ctx.fillRect(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h); ctx.restore();
    }
    return;
  }
  if (e.dead) return;
  var img = imgCached("space/" + e.type + ".png");
  var alpha = e.state === "spawn" ? 1 - e.timer / SPAWN_TICKS : 1;
  drawFrameRaw(img, Math.floor(animClock / 4) % 2, angleToDir(e.face), e.x, e.y, e.def.scale, flash, alpha);
  if (e.hp < e.maxHp && e.state !== "spawn") {
    var bw = 30;
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(e.x - bw / 2, e.y - e.h / 2 - 12, bw, 4);
    ctx.fillStyle = "#eb5757"; ctx.fillRect(e.x - bw / 2, e.y - e.h / 2 - 12, bw * Math.max(0, e.hp) / e.maxHp, 4);
  }
};

var _s8_killEnemy = killEnemy;
killEnemy = function (e, noDrop) {
  var was = !e.dead;
  _s8_killEnemy(e, noDrop);
  if (was && e.def.ship && !e.boss) { spawnExplosion(e.x, e.y, e.w * 2); e.deathTimer = CORPSE_TICKS; }
};

function drawSatellite() {
  if (!satellite) return;
  var im = imgCached("space/satellite.png"), f = satellite.hp > satellite.maxHp * 0.6 ? 0 : satellite.hp > satellite.maxHp * 0.3 ? 1 : 2;
  var bob = Math.sin(animClock * 0.06) * 2;
  ctx.save();
  ctx.globalAlpha = 0.3; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(satellite.x + 6, satellite.y + 34, 40, 8, 0, 0, TWO_PI); ctx.fill();
  ctx.globalAlpha = satellite.hp <= 0 ? 0.25 : 1;
  if (imgReady(im)) ctx.drawImage(im, f * 96, 0, 96, 96, satellite.x - 48, satellite.y - 52 + bob, 96, 96);
  if (satellite.flash > 0) { ctx.globalAlpha = satellite.flash / 6 * 0.5; ctx.fillStyle = "#fff"; ctx.fillRect(satellite.x - 34, satellite.y - 30, 68, 56); }
  ctx.restore();
}

var _s8_drawPickups = drawPickups;
drawPickups = function () { _s8_drawPickups(); drawSatellite(); };

var _s8_drawTrapOverlay = drawTrapOverlay;
drawTrapOverlay = function () {
  _s8_drawTrapOverlay();
  if (!satellite) return;
  var x = CANVAS_W / 2 - 110, y = 154, w = 220, h = 26;
  drawPanel(x, y, w, h, 8);
  var f = satellite.hp / satellite.maxHp;
  ctx.textAlign = "left"; ctx.fillStyle = "#e0e0e0"; ctx.font = "bold 10px Arial";
  ctx.fillText("SATELLITE  " + Math.ceil(satellite.hp) + " / " + satellite.maxHp, x + 10, y + 11);
  ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(x + 10, y + 14, w - 20, 6);
  ctx.fillStyle = f > 0.5 ? "#56ccf2" : f > 0.25 ? "#e8b84a" : "#eb5757"; ctx.fillRect(x + 10, y + 14, (w - 20) * f, 6);
};

var _s8_headline = headlineText;
headlineText = function (text, color) {
  if (isSpace() && text.indexOf("Trap Door - survive!") === 0) text = text.replace("Trap Door - survive!", "Defend the satellite!");
  _s8_headline(text, color);
};

var _s8_drawGameOver = drawGameOverScreen;
drawGameOverScreen = function () {
  _s8_drawGameOver();
  if (satelliteLost) {
    ctx.textAlign = "center"; ctx.fillStyle = "#ffb0b0"; ctx.font = "bold 16px Arial";
    ctx.fillText("The satellite was destroyed.", CANVAS_W / 2, 280);
  }
};

// ---------------------------------------------------------------------
// room wiring
// ---------------------------------------------------------------------
var _s8_resetTrap = resetTrap;
resetTrap = function () {
  _s8_resetTrap();
  if (isSpace() && currentArena && currentArena.satellite) {
    roomKey = null;
    satellite = { x: currentArena.satellite[0], y: currentArena.satellite[1], hp: SPACE.satelliteHp, maxHp: SPACE.satelliteHp, flash: 0 };
  }
};

var _s8_startEncounter = startEncounter;
startEncounter = function (type) {
  satellite = null; satelliteLost = false;
  _s8_startEncounter(type);
};

var _s8_shotTarget = shotTarget;
shotTarget = function (s) {
  if (s.toSat && satellite && satellite.hp > 0) return { x: satellite.x, y: satellite.y };
  return _s8_shotTarget(s);
};

// enemy lasers/missiles that were aimed at the satellite damage it
shotHooks.push(function (s) {
  if (!s.toSat || !satellite || satellite.hp <= 0) return false;
  if (Math.abs(s.x - satellite.x) < SAT_RECT.hw + 4 && Math.abs(s.y - satellite.y) < SAT_RECT.hh + 4) {
    damageSatellite(s.dmg);
    if (s.explode) spawnExplosion(s.x, s.y, 40);
    return true;
  }
  return false;
});

var _s8_updateEncounterRoom = updateEncounterRoom;
updateEncounterRoom = function () {
  _s8_updateEncounterRoom();
  if (!isSpace()) return;
  if (satellite && satellite.flash > 0) satellite.flash--;
  if (satellite && satellite.hp > 0 && satellite.hp < satellite.maxHp * 0.5 && animClock % 8 === 0) addSparks(satellite.x + (Math.random() - 0.5) * 30, satellite.y - 10, "#555a66", 2);
  // your lasers can shoot down missiles
  for (var i = bullets.length - 1; i >= 0; i--) {
    var b = bullets[i], hitM = false;
    for (var j = enemyShots.length - 1; j >= 0; j--) {
      var s = enemyShots[j];
      if (s.kind !== "missile") continue;
      if (Math.abs(b.x - s.x) < 10 && Math.abs(b.y - s.y) < 10) { spawnExplosion(s.x, s.y, 36); enemyShots.splice(j, 1); hitM = true; break; }
    }
    if (hitM) bullets.splice(i, 1);
  }
  // a sunk Dreadnought goes down in a chain of explosions
  for (var k = 0; k < enemies.length; k++) {
    var e = enemies[k];
    if (e.dead && e.def.ai === "dread" && e.deathTimer < 60 && e.deathTimer % 3 === 0) {
      spawnExplosion(e.x + (Math.random() - 0.5) * e.w, e.y + (Math.random() - 0.5) * e.h, 60);
    }
  }
};

// the level's ending: after the Dreadnought the campaign is done
var _s8_startSurvival = startSurvival;
startSurvival = function (fresh) { satellite = null; satelliteLost = false; _s8_startSurvival(fresh); };
