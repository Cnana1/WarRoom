// =====================================================================
// WAR ROOM - STEP 13: MINIMAL HUD + LIVELY SCREENS
//   * HUD rebuilt minimalist: compact vitals top-left (rank ring, health
//     with damage trail, armor, stamina), one objective line top-centre,
//     thin boss bar, and a small ability dock bottom-centre (weapon slots,
//     ammo, ultimate ring, signature cooldown).  Elements fade out when
//     your fighter walks underneath them.  Level stars left the HUD (they
//     live on the main menu progress track now).
//   * damage numbers, hurt vignette, screen shake, themed wave banners
//   * level title cards ("LEVEL 3 - EMBER CAVERNS")
//   * door hallway: themed corridor, door art per level, your fighter walks
//     to the door you pick (click, or A/D + W), it swings open, you step in
//   * perk screen: your fighter aims at the card under the cursor and shoots
//     the one you choose - it bursts into shards
// =====================================================================

// ---------------------------------------------------------------------
// shared state
// ---------------------------------------------------------------------
var hudFx = { hpTrail: 100, hurt: 0, lastHp: 100, titleCard: null, titleKey: "", fade: { v: 1, o: 1, d: 1 } };
var dmgNums = [];

function hudAlphaFor(x, y, w, h) {
  if (gameState !== "encounter" && gameState !== "exitReady") return 1;
  var px = playerCenterX(), py = playerCenterY(), m = 34;
  return (px > x - m && px < x + w + m && py > y - m && py < y + h + m) ? 0.28 : 1;
}

function easeTo(obj, key, target, k) { obj[key] += (target - obj[key]) * (k || 0.2); return obj[key]; }

// ---------------------------------------------------------------------
// damage numbers + shake
// ---------------------------------------------------------------------
var _s13_damageEnemy = damageEnemy;
damageEnemy = function (e, amount, sx, sy, knock) {
  var before = e.hp, wasDead = e.dead;
  var r = _s13_damageEnemy(e, amount, sx, sy, knock);
  var dealt = before - e.hp;
  if (settings.dmgNumbers && !wasDead && dealt > 0.4) {
    dmgNums.push({ x: e.x + (Math.random() * 14 - 7), y: e.y - e.h / 2 - 4, v: Math.round(dealt), t: 0, big: dealt >= 18, col: e.boss ? "#ffd35a" : "#ffffff" });
    if (dmgNums.length > 40) dmgNums.shift();
  }
  if (e.dead && !wasDead && e.boss) addShake(6, 14);
  return r;
};

var _s13_damagePlayer = damagePlayer;
damagePlayer = function (amount) {
  var hp = playerHealth, ar = playerArmor;
  var r = _s13_damagePlayer(amount);
  if (r) {
    var lost = (hp - playerHealth) + (ar - playerArmor);
    hudFx.hurt = 10;
    if (lost >= 8) addShake(Math.min(5, 1.5 + lost / 8), 6);
    if (settings.dmgNumbers && lost > 0) dmgNums.push({ x: playerCenterX(), y: playerCenterY() - 26, v: -Math.round(lost), t: 0, big: lost >= 15, col: playerHealth < hp ? "#ff6b5b" : "#7fd0ff" });
  }
  return r;
};

function drawDmgNums() {
  for (var i = dmgNums.length - 1; i >= 0; i--) {
    var d = dmgNums[i];
    d.t++;
    if (d.t > 26) { dmgNums.splice(i, 1); continue; }
    var a = d.t < 18 ? 1 : 1 - (d.t - 18) / 8;
    var pop = d.t < 4 ? 1 + (4 - d.t) * 0.12 : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = ufont(Math.round((d.big ? 15 : 11) * pop), 700);
    ctx.textAlign = "center";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.85)";
    var y = d.y - d.t * 0.9;
    ctx.strokeText(String(d.v), d.x, y);
    ctx.fillStyle = d.col;
    ctx.fillText(String(d.v), d.x, y);
    ctx.restore();
  }
}

var _s13_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  var sx = 0, sy = 0;
  if (shakeT > 0 && shakeMag > 0) { sx = (Math.random() * 2 - 1) * shakeMag; sy = (Math.random() * 2 - 1) * shakeMag; }
  ctx.save();
  ctx.translate(sx, sy);
  _s13_drawEncounterScene();
  drawDmgNums();
  ctx.restore();
};

// explosions shake the screen a little
if (typeof spawnExplosion === "function") {
  var _s13_spawnExplosion = spawnExplosion;
  spawnExplosion = function (x, y, size) { _s13_spawnExplosion(x, y, size); addShake((size || 64) >= 100 ? 5 : 2.5, 8); };
}

// ---------------------------------------------------------------------
// objective line (top centre)
// ---------------------------------------------------------------------
var objectiveOverride = null;    // function -> string | null (tutorial / practice)

function bossOf() {
  for (var i = 0; i < enemies.length; i++) if (enemies[i].boss && !enemies[i].dead) return enemies[i];
  return null;
}

function objectiveText() {
  if (objectiveOverride) { var o = objectiveOverride(); if (o) return o; }
  if (gameState === "exitReady") return "EXIT OPEN  -  WALK THROUGH THE DOOR";
  var left = aliveEnemies();
  if (encounterType === "powerup") return "CLAIM ONE ALTAR BOON";
  if (encounterType === "trap") {
    left += wave.queue.length;
    var n = Math.max(1, Math.min(wave.index + 1, TRAP_WAVES.length));
    var total = (levelCfg() && levelCfg().waves) ? levelCfg().waves.length : TRAP_WAVES.length;
    if (typeof trapCleared !== "undefined" && trapCleared && roomKey && !roomKey.found) return "FIND THE HIDDEN KEY";
    var lead = (typeof isSpace === "function" && isSpace()) ? "DEFEND THE SATELLITE" : "SURVIVE";
    return lead + "  -  WAVE " + Math.min(n, total) + "/" + total + "  -  " + left + " LEFT";
  }
  if (encounterType === "warroom") { var b = bossOf(); return b ? "DEFEAT " + b.def.name.toUpperCase() : "WAR ROOM"; }
  if (encounterType === "survival") return "WAVE " + Math.max(1, survival.wave) + "  -  " + fmtTime(survival.ticks) + "  -  " + (left + survival.queue.length) + " LEFT";
  return "";
}

function drawObjective() {
  var txt = objectiveText();
  var y = 22, a = hudAlphaFor(170, 4, 300, 48);
  hudFx.fade.o += (a - hudFx.fade.o) * 0.2;
  ctx.save();
  ctx.globalAlpha = hudFx.fade.o;
  if (txt) {
    // keep clear of the vitals (left) and stay symmetric: shrink long lines to fit
    var fs = 14, maxW = CANVAS_W - 2 * 198;
    ctx.font = dfont(fs);
    while (fs > 9 && ctx.measureText(txt).width > maxW) { fs -= 0.5; ctx.font = dfont(fs); }
    ctx.textAlign = "center";
    ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,0.8)";
    ctx.strokeText(txt, CANVAS_W / 2, y);
    ctx.fillStyle = TH().accent;
    ctx.fillText(txt, CANVAS_W / 2, y);
  }
  // secondary line: key radar / satellite / boss
  var b = bossOf();
  if (b && b.state !== "spawn" && encounterType !== "trap") drawBossBarMini(b, 34);
  else if (typeof satellite !== "undefined" && satellite && gameState === "encounter") drawSatMini(34);
  else if (typeof roomKey !== "undefined" && roomKey && (encounterType === "trap" || encounterType === "sandbox") && gameState === "encounter") drawKeyMini(34);
  ctx.restore();
}

function drawBossBarMini(b, y) {
  var w = 250, x = CANVAS_W / 2 - w / 2, f = Math.max(0, b.hp / b.maxHp);
  b._trail = b._trail === undefined ? f : b._trail + (f - b._trail) * 0.06;
  if (b._trail < f) b._trail = f;
  ctx.fillStyle = "rgba(0,0,0,0.55)"; roundRect(ctx, x - 2, y - 2, w + 4, 9, 4); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(x, y, w * b._trail, 5);
  var g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, "#ff5a4a"); g.addColorStop(1, f < 0.5 ? "#ff9a3c" : "#ff3a4a");
  ctx.fillStyle = b.regenning ? "#6fdc6f" : g; ctx.fillRect(x, y, w * f, 5);
  ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.fillRect(x + w / 2 - 0.5, y - 1, 1, 7);
  ctx.font = ufont(10, 700); ctx.textAlign = "center"; ctx.fillStyle = b.regenning ? "#8af08a" : "#f0f0f0";
  ctx.fillText(b.regenning ? "REGENERATING" : Math.ceil(b.hp) + " / " + Math.ceil(b.maxHp), CANVAS_W / 2, y + 17);
}

function drawSatMini(y) {
  var w = 150, x = CANVAS_W / 2 - w / 2, f = satellite.hp / satellite.maxHp;
  ctx.fillStyle = "rgba(0,0,0,0.55)"; roundRect(ctx, x - 2, y - 2, w + 4, 8, 4); ctx.fill();
  ctx.fillStyle = f > 0.5 ? "#56ccf2" : f > 0.25 ? "#e8b84a" : "#eb5757"; ctx.fillRect(x, y, w * f, 4);
  ctx.font = ufont(10, 700); ctx.textAlign = "center"; ctx.fillStyle = "#d8f4ff";
  ctx.fillText("SATELLITE " + Math.ceil(satellite.hp), CANVAS_W / 2, y + 16);
}

function drawKeyMini(y) {
  var im = keyImg(), cx = CANVAS_W / 2;
  if (roomKey.found) {
    if (imgReady(im)) ctx.drawImage(im, cx - 46, y - 6, 16, 16);
    ctx.font = ufont(11, 700); ctx.textAlign = "left"; ctx.fillStyle = "#ffd75a";
    ctx.fillText("KEY IN HAND", cx - 26, y + 6);
    return;
  }
  var w = keyWarmth(), bw = 80;
  if (imgReady(im)) ctx.drawImage(im, cx - 62, y - 6, 16, 16);
  ctx.fillStyle = "rgba(0,0,0,0.55)"; roundRect(ctx, cx - 42, y, bw + 2, 6, 3); ctx.fill();
  var r = Math.round(60 + 195 * w), bl = Math.round(255 - 205 * w);
  ctx.fillStyle = "rgb(" + r + "," + Math.round(120 - 60 * w) + "," + bl + ")"; ctx.fillRect(cx - 41, y + 1, bw * w, 4);
  ctx.font = ufont(10, 700); ctx.textAlign = "left"; ctx.fillStyle = "#e0e0e0";
  ctx.fillText(warmthLabel(w).toUpperCase(), cx + 46, y + 6);
}

// ---------------------------------------------------------------------
// vitals (top-left)
// ---------------------------------------------------------------------
function drawVitals() {
  var x = 8, y = 8, a = hudAlphaFor(x, y, 170, 44);
  hudFx.fade.v += (a - hudFx.fade.v) * 0.2;
  var hpF = Math.max(0, playerHealth / maxHealth);
  if (playerHealth < hudFx.lastHp) hudFx.hpTrail = Math.max(hudFx.hpTrail, hudFx.lastHp / maxHealth);
  hudFx.lastHp = playerHealth;
  hudFx.hpTrail += (hpF - hudFx.hpTrail) * 0.05;
  if (hudFx.hpTrail < hpF) hudFx.hpTrail = hpF;
  ctx.save();
  ctx.globalAlpha = hudFx.fade.v;
  // rank ring
  var ri = rankInfo(xp + levelXp), rx = x + 15, ry = y + 15, t = TH();
  ctx.fillStyle = "rgba(6,8,12,0.7)";
  ctx.beginPath(); ctx.arc(rx, ry, 14, 0, TWO_PI); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.15)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(rx, ry, 12, 0, TWO_PI); ctx.stroke();
  ctx.strokeStyle = "#a78bfa"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(rx, ry, 12, -Math.PI / 2, -Math.PI / 2 + TWO_PI * Math.max(0.02, ri.into / ri.need)); ctx.stroke();
  ctx.font = ufont(13, 700); ctx.textAlign = "center"; ctx.fillStyle = "#ffffff";
  ctx.fillText(String(ri.rank), rx, ry + 4.5);
  // health
  var bx = x + 34, bw = 118;
  ctx.fillStyle = "rgba(6,8,12,0.7)"; roundRect(ctx, bx - 2, y + 3, bw + 4, 12, 4); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fillRect(bx, y + 5, bw * hudFx.hpTrail, 8);
  var hc = hpF > 0.55 ? "#4fd18b" : hpF > 0.28 ? "#f2c94c" : "#ff5a4a";
  var hg = ctx.createLinearGradient(0, y + 5, 0, y + 13);
  hg.addColorStop(0, hc); hg.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = hc; ctx.fillRect(bx, y + 5, bw * hpF, 8);
  ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(bx, y + 5, bw * hpF, 3);
  // armor (thin, under health)
  if (playerArmor > 0) { ctx.fillStyle = "#56ccf2"; ctx.fillRect(bx, y + 16, bw * Math.min(1, playerArmor / 100), 3); }
  // stamina
  ctx.fillStyle = "rgba(255,255,255,0.1)"; ctx.fillRect(bx, y + 21, bw, 2);
  ctx.fillStyle = sprintExhausted ? "#d65050" : "#e8b84a"; ctx.fillRect(bx, y + 21, bw * stamina / maxStamina, 2);
  ctx.font = ufont(12, 700); ctx.textAlign = "left"; ctx.fillStyle = "#ffffff";
  ctx.fillText(String(Math.ceil(playerHealth)), bx + bw + 6, y + 13);
  if (playerArmor > 0) { ctx.fillStyle = "#8fdcff"; ctx.font = ufont(10, 700); ctx.fillText("+" + playerArmor, bx + bw + 6, y + 24); }
  // statuses
  var sx = bx, sy = y + 34;
  function chip(col, letter, tLeft, tMax) {
    ctx.fillStyle = "rgba(6,8,12,0.7)"; ctx.beginPath(); ctx.arc(sx + 6, sy, 7, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx + 6, sy, 6, -Math.PI / 2, -Math.PI / 2 + TWO_PI * Math.min(1, tLeft / tMax)); ctx.stroke();
    ctx.fillStyle = col; ctx.font = ufont(9, 700); ctx.textAlign = "center"; ctx.fillText(letter, sx + 6, sy + 3);
    sx += 17;
  }
  if (typeof poisonT !== "undefined") {
    if (poisonT > 0) chip("#8be85c", "P", poisonT, 120);
    if (burnT > 0) chip("#ff9a3c", "B", burnT, 80);
    if (slowTimer > 0) chip("#8fd0ff", "S", slowTimer, 60);
    if (typeof rallyTimer !== "undefined" && rallyTimer > 0) chip("#8ae0b0", "R", rallyTimer, 120);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------
// ability dock (bottom centre)
// ---------------------------------------------------------------------
function ring(x, y, r, frac, col, width) {
  ctx.strokeStyle = col; ctx.lineWidth = width || 2.5;
  ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TWO_PI * Math.max(0, Math.min(1, frac))); ctx.stroke();
}

function drawDock() {
  var w = 226, h = 32, x = CANVAS_W / 2 - w / 2, y = CANVAS_H - h - 6;
  var a = hudAlphaFor(x, y, w, h);
  hudFx.fade.d += (a - hudFx.fade.d) * 0.2;
  ctx.save();
  ctx.globalAlpha = hudFx.fade.d;
  ctx.fillStyle = "rgba(6,8,12,0.5)"; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.lineWidth = 1; roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  var t = TH();
  // weapon slots
  for (var i = 0; i < inventory.length; i++) {
    var sx = x + 8 + i * 27, sy = y + 4, sel = i === currentSlot;
    ctx.fillStyle = sel ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.03)";
    roundRect(ctx, sx, sy, 24, 24, 6); ctx.fill();
    ctx.strokeStyle = sel ? t.accent : "rgba(255,255,255,0.12)"; ctx.lineWidth = sel ? 1.6 : 1;
    roundRect(ctx, sx, sy, 24, 24, 6); ctx.stroke();
    var ic = weaponIcon(inventory[i]);
    ctx.globalAlpha = hudFx.fade.d * (sel ? 1 : 0.55);
    if (imgReady(ic)) ctx.drawImage(ic, sx + 2, sy + 2, 20, 20);
    ctx.globalAlpha = hudFx.fade.d;
    var wdef = WEAPONS[inventory[i]];
    if (wdef && wdef.melee && sel && playerAtkCooldown > 0) {
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      var f = Math.max(0, playerAtkCooldown) / stats.bladeCd;
      ctx.fillRect(sx, sy + 24 * (1 - f), 24, 24 * f);
    }
    if (wdef && !wdef.melee && reloadTimer > 0) ring(sx + 12, sy + 12, 13, 1 - reloadTimer / stats.reloadTicks, "#56ccf2", 2);
  }
  // ammo
  var ax = x + 66;
  var aw = activeWeapon();
  ctx.textAlign = "left";
  if (aw.melee) {
    ctx.font = ufont(11, 700); ctx.fillStyle = playerAtkCooldown <= 0 ? "#8ae0b0" : "#9aa0ac";
    ctx.fillText(playerAtkCooldown <= 0 ? "READY" : "...", ax, y + 21);
  } else {
    var am = ammo.pistol;
    ctx.font = ufont(17, 700); ctx.fillStyle = am.mag === 0 ? "#ff5a4a" : "#ffffff";
    ctx.fillText(String(am.mag), ax, y + 22);
    var mw = ctx.measureText(String(am.mag)).width;
    ctx.font = ufont(11, 700); ctx.fillStyle = am.reserve === 0 ? "#ff5a4a" : "#9aa0ac";
    ctx.fillText("/" + am.reserve, ax + mw + 2, y + 22);
    if (am.mag === 0 && am.reserve === 0 && Math.floor(animClock / 8) % 2 === 0) {
      ctx.font = ufont(10, 700); ctx.fillStyle = "#ff8a7a"; ctx.textAlign = "center";
      ctx.fillText("NO AMMO - SWITCH [1]", CANVAS_W / 2, y - 6);
    }
  }
  // ultimate
  if (typeof ultReady === "function") {
    var ux = x + 150, uy = y + 16;
    var ready = ultReady();
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.arc(ux, uy, 13, 0, TWO_PI); ctx.fill();
    if (ready) {
      ctx.save(); ctx.shadowColor = "#ffe08a"; ctx.shadowBlur = 10 + 6 * Math.sin(animClock * 0.4);
      ring(ux, uy, 12, 1, "#ffe08a", 2.5); ctx.restore();
    } else ring(ux, uy, 12, ultSelected ? ultCharge / ULT.needed : 0, ultSelected ? ULT.types[ultSelected].color : "#555a66", 2.5);
    var ui = ultSelected ? ultImg(ultSelected) : null;
    ctx.globalAlpha = hudFx.fade.d * (ultSelected ? 1 : 0.3);
    if (ui && imgReady(ui)) ctx.drawImage(ui, ux - 9, uy - 9, 18, 18);
    ctx.globalAlpha = hudFx.fade.d;
    ctx.font = ufont(9, 700); ctx.fillStyle = ready ? "#ffe08a" : "#9aa0ac"; ctx.textAlign = "center";
    if (ultSelected) ctx.fillText("Q", ux + 12, uy + 14);
    else {
      // locked: small padlock + the rank that unlocks it
      ctx.fillStyle = "#8a909c"; ctx.strokeStyle = "#8a909c"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(ux, uy - 2, 3.2, Math.PI, 0); ctx.stroke();
      ctx.fillRect(ux - 4.5, uy - 2, 9, 7);
      ctx.font = ufont(8, 700); ctx.fillStyle = "#9aa0ac";
      ctx.fillText("RANK " + ULT.unlockRanks[0], ux, uy + 23);
    }
    // signature
    var gx = x + 186, gy = y + 16, ch = settings.character, cdF = sigCd > 0 ? sigCd / sigCooldown() : 0;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.arc(gx, gy, 12, 0, TWO_PI); ctx.fill();
    var si = sigImg(ch);
    ctx.globalAlpha = hudFx.fade.d * (cdF > 0 ? 0.45 : 1);
    if (imgReady(si)) ctx.drawImage(si, gx - 9, gy - 9, 18, 18);
    ctx.globalAlpha = hudFx.fade.d;
    if (cdF > 0) {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.arc(gx, gy, 11, -Math.PI / 2, -Math.PI / 2 + TWO_PI * cdF); ctx.closePath(); ctx.fill();
      ctx.font = ufont(10, 700); ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
      ctx.fillText(String(Math.ceil(sigCd / 20)), gx, gy + 4);
    } else ring(gx, gy, 11, 1, "#8ae0b0", 1.5);
    ctx.font = ufont(9, 700); ctx.fillStyle = cdF > 0 ? "#9aa0ac" : "#8ae0b0"; ctx.textAlign = "center";
    ctx.fillText("E", gx + 11, gy + 14);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------
// screen effects: hurt vignette, low-health pulse
// ---------------------------------------------------------------------
function drawHurtVignette() {
  var low = playerHealth > 0 && playerHealth < maxHealth * 0.3 && gameState === "encounter";
  var a = 0;
  if (hudFx.hurt > 0) { a = hudFx.hurt / 10 * 0.45; hudFx.hurt--; }
  if (low) a = Math.max(a, 0.18 + 0.12 * Math.sin(animClock * 0.3));
  if (a <= 0.01) return;
  ctx.save();
  var g = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.35, CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.8);
  g.addColorStop(0, "rgba(160,0,0,0)"); g.addColorStop(1, "rgba(170,10,10," + a + ")");
  ctx.fillStyle = g; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.restore();
}

// ---------------------------------------------------------------------
// HUD entry point (replaces the Step 4-8 panels)
// ---------------------------------------------------------------------
drawPlayerHUD = function () {
  if (gameState === "doors" || gameState === "revealing") { drawHallHUD(); return; }
  drawHurtVignette();
  drawVitals();
  drawObjective();
  drawDock();
};

function drawHallHUD() {
  var ri = rankInfo(xp + levelXp);
  ctx.save();
  ctx.fillStyle = "rgba(6,8,12,0.6)"; roundRect(ctx, 8, 8, 132, 24, 12); ctx.fill();
  ctx.font = ufont(12, 700); ctx.textAlign = "left"; ctx.fillStyle = "#c8b4ff";
  ctx.fillText("RANK " + ri.rank, 18, 24.5);
  ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(70, 18, 60, 4);
  ctx.fillStyle = "#a78bfa"; ctx.fillRect(70, 18, 60 * ri.into / ri.need, 4);
  ctx.restore();
}

// the old banners are now part of the objective line / HUD
headlineText = function () {};
drawBossBar = function () {};
drawKeyRadar = function () {};

function waveBanner(label, timer) {
  if (timer <= 0) return;
  var a = Math.min(1, timer / 12), k = Math.min(1, (44 - timer) / 6);
  ctx.save();
  ctx.globalAlpha = a;
  var sc = 1.25 - 0.25 * k;
  ctx.translate(CANVAS_W / 2, 214); ctx.scale(sc, sc);
  titleText(label, 0, 0, 40, { blur: 22 });
  ctx.restore();
}

drawTrapOverlay = function () {
  if (wave.bannerTimer > 0 && wave.index >= 0) {
    var total = (levelCfg() && levelCfg().waves) ? levelCfg().waves.length : TRAP_WAVES.length;
    waveBanner(wave.index === total - 1 ? "FINAL WAVE" : "WAVE " + (wave.index + 1), wave.bannerTimer);
  }
  if (typeof trapCleared !== "undefined" && trapCleared && roomKey && !roomKey.found) {
    var pulse = 0.6 + 0.4 * Math.sin(animClock * 0.2);
    ctx.save(); ctx.globalAlpha = pulse;
    labelText("Waves cleared - follow the radar to the hidden key", CANVAS_W / 2, 64, 13, "#ffd75a");
    ctx.restore();
  }
};

drawWarroomOverlay = function () {};

drawSurvivalOverlay = function () {
  if (survival.bannerTimer > 0 && survival.wave > 0) waveBanner("WAVE " + survival.wave, survival.bannerTimer);
};

// ---------------------------------------------------------------------
// LEVEL TITLE CARDS
// ---------------------------------------------------------------------
function showTitleCard(small, big, theme) {
  hudFx.titleCard = { small: small, big: big, theme: theme || themeId(), t: 0 };
  playSfx("title_hit");
}

function drawTitleCard() {
  var c = hudFx.titleCard;
  if (!c || gameState === "menu" || gameState === "cutscene") return;   // hold it behind pause / scenes
  c.t++;
  var dur = 78;
  if (c.t > dur) { hudFx.titleCard = null; return; }
  var inK = Math.min(1, c.t / 10), outK = c.t > dur - 14 ? (dur - c.t) / 14 : 1, a = Math.min(inK, outK);
  var th = THEMES[c.theme] || TH();
  ctx.save();
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.globalAlpha = a * 0.55;
  var g = ctx.createLinearGradient(0, 0, CANVAS_W, 0);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.5, "rgba(0,0,0,0.9)"); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 170, CANVAS_W, 108);
  ctx.globalAlpha = a;
  var slide = (1 - inK) * 60;
  ctx.strokeStyle = th.accent; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(120 - slide, 184); ctx.lineTo(520 - slide, 184); ctx.moveTo(120 + slide, 266); ctx.lineTo(520 + slide, 266); ctx.stroke();
  spacedText(c.small, CANVAS_W / 2 + slide * 0.5, 206, 13, th.ink, 5);
  titleText(c.big, CANVAS_W / 2 - slide * 0.5, 250, 40, { theme: c.theme, blur: 24 });
  ctx.restore();
}
POST_FRAME.push(drawTitleCard);

// ---------------------------------------------------------------------
// TROPHY TOASTS (restyled): bottom-right, clear of titles and the HUD
// ---------------------------------------------------------------------
drawToasts = function () {
  if (!toasts.length) return;
  var t = toasts[0], d = trophyDef(t.id);
  if (!d) return;
  var k = t.t < 12 ? t.t / 12 : (t.t > TOAST_TICKS - 12 ? (TOAST_TICKS - t.t) / 12 : 1);
  k = Math.max(0, Math.min(1, k));
  var ease = 1 - Math.pow(1 - k, 3);
  var w = 196, h = 54, x = CANVAS_W - w - 8 + (1 - ease) * (w + 24), y = CANVAS_H - h - 8;
  ctx.save();
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.shadowColor = "rgba(242,201,76,0.45)"; ctx.shadowBlur = 16;
  ctx.fillStyle = "rgba(14,16,22,0.94)"; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#f2c94c"; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  // shine sweep
  ctx.save(); roundRect(ctx, x, y, w, h, 10); ctx.clip();
  var sx = x - 60 + ((t.t * 7) % (w + 160));
  var g = ctx.createLinearGradient(sx, 0, sx + 50, 0);
  g.addColorStop(0, "rgba(255,240,190,0)"); g.addColorStop(0.5, "rgba(255,240,190,0.16)"); g.addColorStop(1, "rgba(255,240,190,0)");
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
  // icon pops in
  var pop = t.t < 18 ? 0.6 + 0.4 * Math.sin(Math.min(1, t.t / 18) * Math.PI * 0.75) / Math.sin(Math.PI * 0.75) : 1;
  var img = imgCached("ui/trophy_" + t.id + ".png"), isz = 40 * pop;
  if (imgReady(img)) ctx.drawImage(img, x + 7 + (40 - isz) / 2, y + 7 + (40 - isz) / 2, isz, isz);
  ctx.textAlign = "left";
  ctx.font = ufont(9, 700); ctx.fillStyle = "#f2c94c"; ctx.fillText("TROPHY UNLOCKED", x + 54, y + 15);
  ctx.font = dfont(14); ctx.fillStyle = "#ffffff"; ctx.fillText(d.name, x + 54, y + 32);
  ctx.font = ufont(10, 600); ctx.fillStyle = "#a8aeba";
  ctx.fillText(d.desc.length > 32 ? d.desc.substring(0, 30) + "…" : d.desc, x + 54, y + 46);
  if (toasts.length > 1) { ctx.font = ufont(9, 700); ctx.fillStyle = "#f2c94c"; ctx.textAlign = "right"; ctx.fillText("+" + (toasts.length - 1), x + w - 8, y + 14); }
  ctx.restore();
};

// ---------------------------------------------------------------------
// DOOR HALLWAY
// ---------------------------------------------------------------------
REVEAL_TICKS = 26;
var hall = { x: 320, walk: null, entering: null, lastIdle: 0, key: "", hoverIdx: -1 };
var DOOR_TYPE_COL = { powerup: "#f2c94c", trap: "#ff5a4a", warroom: "#56ccf2" };
var DOOR_TYPE_NAME = { powerup: "POWER-UP", trap: "TRAP", warroom: "WAR ROOM" };
var DOOR_TYPE_DESC = { powerup: "Claim one boon. Then a bonus door.", trap: "Survive the waves. Find the key.", warroom: "Face the boss." };

function hallDoorCX(i) { return doorSlots[i].x + DOOR_W / 2; }

var _s13_setupDoors = setupDoors;
setupDoors = function (typesPool, doShuffle) {
  _s13_setupDoors(typesPool, doShuffle);
  hall.walk = null; hall.entering = null;
  if (doShuffle || hall.x < 0 || hall.x > CANVAS_W) hall.x = CANVAS_W / 2;
  for (var i = 0; i < doorSlots.length; i++) doorSlots[i].open = 0;
  var k = gameMode + "|" + level;
  if (roomStage === 1 && hall.key !== k && gameMode === "campaign") {
    hall.key = k;
    showTitleCard("LEVEL " + clampLevel(), levelName().toUpperCase(), "l" + clampLevel());
    if (typeof preloadMusicFor === "function") preloadMusicFor(clampLevel());
  }
};

handleDoorClick = function (mx, my) {
  if (gameState !== "doors" || !doorsInteractive || hall.walk || transitioning()) return;
  for (var i = 0; i < doorSlots.length; i++) {
    var d = doorSlots[i];
    if (mx >= d.x && mx <= d.x + DOOR_W && my >= DOOR_Y - 20 && my <= DOOR_Y + DOOR_H + 20) { hallChoose(i); return; }
  }
};

function hallChoose(i) {
  if (!doorsInteractive || hall.walk) return;
  hall.walk = { i: i };
  playSfx("ui_click");
}

function updateHall() {
  if (gameState === "doors" && doorsInteractive) {
    if (hall.walk) {
      var tx = hallDoorCX(hall.walk.i), dx = tx - hall.x;
      if (Math.abs(dx) <= 4.5) { hall.x = tx; var i = hall.walk.i; hall.walk = null; revealDoor(i); playSfx("door_open"); }
      else hall.x += dx > 0 ? 4.5 : -4.5;
    } else {
      var kx = (playerKeys.right ? 1 : 0) - (playerKeys.left ? 1 : 0);
      if (kx) hall.x = Math.max(40, Math.min(CANVAS_W - 40, hall.x + kx * 4.5));
      if (playerKeys.up) {
        var best = -1, bd = 70;
        for (var j = 0; j < doorSlots.length; j++) { var dd = Math.abs(hallDoorCX(j) - hall.x); if (dd < bd) { bd = dd; best = j; } }
        if (best >= 0) hallChoose(best);
      }
    }
  }
  for (var k = 0; k < doorSlots.length; k++) {
    var d = doorSlots[k];
    d.open = d.open || 0;
    if (d.revealed) d.open = Math.min(1, d.open + 0.12);
  }
}

// end of the reveal: fade into the room instead of a hard cut
updateReveal = function () {
  if (revealTimer > 0) revealTimer--;
  if (revealTimer <= 0 && !hall.entering) {
    hall.entering = true;
    var type = doorSlots[selectedDoorIndex].type;
    transition(function () { hall.entering = null; startEncounter(type); }, { out: 8, hold: 2, inT: 12 });
  }
};

function drawHallDoor(i) {
  var d = doorSlots[i], cx = d.x + DOOR_W / 2, bottom = DOOR_Y + DOOR_H;
  var st = TH().door, fr = doorImg(st, "frame"), lf = doorImg(st, "leaf");
  var fw = 192, fh = 264, fx = cx - fw / 2, fy = bottom - fh;
  var ox = fx + 24, oy = fy + 19, ow = 144, oh = fh - 19;
  var hover = gameState === "doors" && doorsInteractive && !hall.walk && hotspot(d.x, DOOR_Y - 20, DOOR_W, DOOR_H + 40, "door|" + i, "card_hover");
  var near = gameState === "doors" && doorsInteractive && Math.abs(hall.x - cx) < 60;
  var hi = hover || near || (hall.walk && hall.walk.i === i);
  var open = d.open || 0, col = DOOR_TYPE_COL[d.type] || "#ffffff";
  ctx.save();
  // floor light
  if (hi || open > 0) {
    var lg = ctx.createRadialGradient(cx, bottom + 6, 4, cx, bottom + 6, 110);
    lg.addColorStop(0, open > 0 ? hexA(col, 0.45 * Math.max(open, 0.4)) : "rgba(255,240,200,0.28)");
    lg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(cx, bottom + 8, 120, 28, 0, 0, TWO_PI); ctx.fill();
  }
  // interior
  ctx.fillStyle = "#050507"; ctx.fillRect(ox, oy, ow, oh);
  if (open > 0) {
    var ig = ctx.createRadialGradient(cx, oy + oh * 0.45, 4, cx, oy + oh * 0.45, oh * 0.7);
    ig.addColorStop(0, hexA(col, 0.95 * open)); ig.addColorStop(1, hexA(col, 0.1 * open));
    ctx.fillStyle = ig; ctx.fillRect(ox, oy, ow, oh);
    var em = emblemImg(d.type);
    var bob = Math.sin(animClock * 0.15) * 3;
    ctx.globalAlpha = open;
    if (imgReady(em)) ctx.drawImage(em, cx - 36, oy + oh * 0.3 + bob, 72, 72);
    ctx.globalAlpha = 1;
  }
  // leaf (swings open on its left hinge)
  if (imgReady(lf)) {
    var lw = ow * (1 - 0.86 * open);
    ctx.drawImage(lf, ox, oy, lw, oh);
    if (open > 0) { ctx.fillStyle = "rgba(0,0,0," + 0.35 * open + ")"; ctx.fillRect(ox, oy, lw, oh); }
  } else { ctx.fillStyle = "#3a3f4d"; ctx.fillRect(ox, oy, ow * (1 - 0.86 * open), oh); }
  if (hi && !open) { ctx.shadowColor = TH().accent; ctx.shadowBlur = 22 + 6 * Math.sin(animClock * 0.25); }
  if (imgReady(fr)) ctx.drawImage(fr, fx, fy, fw, fh);
  ctx.shadowBlur = 0;
  // plaque / label
  if (d.revealed) {
    var pop = Math.min(1, open * 1.4);
    ctx.save(); ctx.translate(cx, fy - 10); ctx.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
    titleText(DOOR_TYPE_NAME[d.type], 0, 0, 24, { glowCol: col, c2: col, c3: col, blur: 16 });
    ctx.restore();
  } else {
    ctx.fillStyle = "rgba(6,8,12,0.8)"; roundRect(ctx, cx - 16, fy - 26, 32, 22, 6); ctx.fill();
    ctx.strokeStyle = hi ? TH().accent : "rgba(255,255,255,0.25)"; ctx.lineWidth = 1.5; roundRect(ctx, cx - 16, fy - 26, 32, 22, 6); ctx.stroke();
    ctx.font = dfont(16); ctx.textAlign = "center"; ctx.fillStyle = hi ? TH().accent : "#c8ccd4";
    ctx.fillText("?", cx, fy - 9);
  }
  ctx.restore();
}

function hexA(hex, a) {
  var h = hex.replace("#", "");
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  var n = parseInt(h, 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + Math.max(0, Math.min(1, a)) + ")";
}

function drawHallAvatar() {
  var ch = settings.character, y = 432, scale = 1.75, alpha = 1, anim = "idle", dir = 2, weapon = "blade";
  if (hall.walk) { anim = "walk"; dir = hallDoorCX(hall.walk.i) > hall.x ? 0 : 4; }
  else if (gameState === "doors" && doorsInteractive && (playerKeys.left || playerKeys.right)) { anim = "walk"; dir = playerKeys.right ? 0 : 4; }
  if (gameState === "revealing") {
    var k = 1 - Math.max(0, revealTimer) / REVEAL_TICKS;
    var walkIn = Math.max(0, (k - 0.35) / 0.65);
    y -= walkIn * 46; scale -= walkIn * 0.5; alpha = 1 - Math.max(0, walkIn - 0.6) / 0.4;
    anim = walkIn > 0 ? "walk" : "idle"; dir = 6;
  } else if (gameState === "doors" && !hall.walk && mouseActive && !(playerKeys.left || playerKeys.right)) {
    dir = angleToDir(Math.atan2(mouseY - (y - 30), mouseX - hall.x));
  }
  platformGlow(hall.x, y + 40, 46, "rgba(0,0,0,0)");
  ctx.save(); ctx.globalAlpha = 0.45 * alpha; ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.ellipse(hall.x, y + 36, 24, 7, 0, 0, TWO_PI); ctx.fill(); ctx.restore();
  drawHero(ch, weapon, anim === "walk" ? "walk" : "idle", dir, hall.x, y, scale, 0, alpha);
}

drawDoorsScreen = function () {
  var th = TH();
  if (!drawCover(hallImg(th.hall), 1.0)) { ctx.fillStyle = "#14161c"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); }
  ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  var headline = roomStage === 2 ? (doorsInteractive ? "BONUS DOOR" : "PREPARING...")
                                 : (doorsInteractive ? "CHOOSE A DOOR" : "SHUFFLING...");
  var inPause = gameState === "menu";            // drawn behind the pause panel
  if (gameState === "revealing" || inPause) headline = "";
  if (headline) titleText(headline, CANVAS_W / 2, 58, 30, { blur: 16 });
  var sub = roomStage === 2 ? "Trap or War Room - the level ends behind it" : (gameMode === "campaign" ? "LEVEL " + clampLevel() + "  -  " + levelName().toUpperCase() : "");
  if (sub && gameState !== "revealing" && !inPause) labelText(sub, CANVAS_W / 2, 78, 12, th.ink);
  for (var i = 0; i < doorSlots.length; i++) drawHallDoor(i);
  vignetteFx(0.55);
  drawHallAvatar();
  if (gameState === "doors" && doorsInteractive && !hall.walk) {
    ctx.save(); ctx.globalAlpha = 0.65 + 0.35 * Math.sin(animClock * 0.12);
    labelText("Click a door  -  or walk with A / D and press W", CANVAS_W / 2, 470, 11, "#e8e8ee");
    ctx.restore();
  }
  if (gameState === "revealing" && selectedDoorIndex >= 0) {
    var d = doorSlots[selectedDoorIndex];
    labelText(DOOR_TYPE_DESC[d.type] || "", CANVAS_W / 2, 470, 12, DOOR_TYPE_COL[d.type]);
  }
};

drawRevealingScreen = function () { drawDoorsScreen(); };

// ---------------------------------------------------------------------
// PERK SCREEN: aim at a card, shoot it
// ---------------------------------------------------------------------
var perkFx = { shot: null, shards: [], hover: -1, cardH: [0, 0, 0] };

var _s13_choosePerk = choosePerk;
choosePerk = function (i) {
  if (gameState !== "upgrade" || !upgrade || upgrade.lock > 0 || i < 0 || i >= upgrade.choices.length) return;
  if (perkFx.shot) return;
  perkFx.shot = { i: i, t: 0 };
  playSfx("gun_" + settings.character, { vol: 0.9 });
};

function perkCardRect(i, n) {
  var cw = 176, ch = 226, gap = 18;
  var sx = (CANVAS_W - (n * cw + (n - 1) * gap)) / 2;
  return { x: sx + i * (cw + gap), y: 92, w: cw, h: ch };
}

function heroMuzzle(hx, hy, a) { return { x: hx + Math.cos(a) * 30, y: hy - 6 + Math.sin(a) * 30 }; }

function tickPerkShot(n) {
  var s = perkFx.shot;
  if (!s) return;
  s.t++;
  if (s.t === 4) {
    var r = perkCardRect(s.i, n);
    for (var k = 0; k < 26; k++) {
      perkFx.shards.push({ x: r.x + Math.random() * r.w, y: r.y + Math.random() * r.h, vx: (Math.random() * 2 - 1) * 6, vy: -2 - Math.random() * 5,
                           r: Math.random() * TWO_PI, vr: (Math.random() * 2 - 1) * 0.4, w: 8 + Math.random() * 18, h: 6 + Math.random() * 14, t: 0 });
    }
    playSfx("card_pick"); playSfx("card_burst");
    addShake(3, 6);
  }
  if (s.t >= 20) {
    var i = s.i;
    perkFx.shot = null; perkFx.shards = [];
    _s13_choosePerk(i);
  }
}

drawUpgradeScreen = function () {
  drawBackdrop();
  if (!upgrade) return;
  var n = upgrade.choices.length, t = TH();
  tickPerkShot(n);
  if (gameState !== "upgrade" || !upgrade) return;    // the pick just finished
  n = upgrade.choices.length;
  titleText("CHOOSE A PERK", CANVAS_W / 2, 46, 30, { blur: 16 });
  var left = upgrade.picks, tot = upgrade.total;
  labelText(tot > 1 ? "PICK " + (tot - left + 1) + " OF " + tot + "  -  RANK UP BONUS" : "AIM AND CLICK A CARD  -  OR PRESS 1 / 2 / 3", CANVAS_W / 2, 66, 12, t.ink);
  var owned = [];
  for (var k = 0; k < PERKS.length; k++) if (perkRank(PERKS[k].id) > 0) owned.push(PERKS[k].name + " " + perkRank(PERKS[k].id));
  labelText(owned.length ? owned.join("  -  ") : "no perks yet", CANVAS_W / 2, 82, 10, "#8a909c", "center", 600);

  var hx = CANVAS_W / 2, hy = 420, hoverIdx = -1;
  var shot = perkFx.shot;
  for (var i = 0; i < n; i++) {
    var r = perkCardRect(i, n);
    if (!shot && upgrade.lock <= 0 && hotspot(r.x, r.y, r.w, r.h, "perk|" + i + "|" + upgrade.choices[i].id, "card_hover")) hoverIdx = i;
  }
  perkFx.hover = hoverIdx;
  for (var j = 0; j < n; j++) {
    var rr = perkCardRect(j, n), perk = upgrade.choices[j];
    perkFx.cardH[j] += ((hoverIdx === j ? 1 : 0) - perkFx.cardH[j]) * 0.3;
    var hv = perkFx.cardH[j];
    if (shot && shot.i === j && shot.t >= 4) continue;           // shattered
    var away = shot && shot.t >= 4 ? Math.min(1, (shot.t - 4) / 12) : 0;
    ctx.save();
    ctx.globalAlpha = 1 - away;
    var cx = rr.x + rr.w / 2, cy = rr.y + rr.h / 2;
    var tilt = hoverIdx === j && mouseActive ? (mouseX - cx) / rr.w * 0.06 : 0;
    ctx.translate(cx, cy + away * 60 - hv * 8);
    ctx.rotate(tilt);
    ctx.scale(1 + hv * 0.04, 1 + hv * 0.04);
    ctx.translate(-cx, -cy);
    drawPerkCard(rr, perk, hv, j);
    ctx.restore();
    if (!shot && upgrade.lock <= 0) (function (idx, R) { menuButtons.push({ x: R.x, y: R.y, w: R.w, h: R.h, key: "perk|" + idx + "|" + upgrade.choices[idx].id, onClick: function () { choosePerk(idx); } }); })(j, rr);
  }
  // shards
  for (var s = perkFx.shards.length - 1; s >= 0; s--) {
    var p = perkFx.shards[s];
    p.t++; p.x += p.vx; p.y += p.vy; p.vy += 0.45; p.r += p.vr;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.t / 18);
    ctx.translate(p.x, p.y); ctx.rotate(p.r);
    ctx.fillStyle = "rgba(40,46,64,0.95)"; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.strokeStyle = t.accent; ctx.lineWidth = 1.5; ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
  // hero aiming
  var target = null;
  if (shot) { var sr = perkCardRect(shot.i, n); target = { x: sr.x + sr.w / 2, y: sr.y + sr.h / 2 }; }
  else if (hoverIdx >= 0) { var hr = perkCardRect(hoverIdx, n); target = { x: hr.x + hr.w / 2, y: hr.y + hr.h / 2 }; }
  else if (mouseActive) target = { x: mouseX, y: Math.min(mouseY, hy - 40) };
  var a = target ? Math.atan2(target.y - (hy - 6), target.x - hx) : -Math.PI / 2;
  var dir = angleToDir(a);
  platformGlow(hx, hy + 38, 60, hexA(t.accent, 0.3));
  if (target && (hoverIdx >= 0 || shot)) {
    var mz = heroMuzzle(hx, hy, a);
    ctx.save();
    ctx.strokeStyle = "rgba(255,70,60," + (0.45 + 0.25 * Math.sin(animClock * 0.5)) + ")";
    ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(mz.x, mz.y); ctx.lineTo(target.x, target.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(255,80,60,0.9)"; ctx.beginPath(); ctx.arc(target.x, target.y, 3, 0, TWO_PI); ctx.fill();
    ctx.restore();
  }
  if (shot && shot.t < 4) {
    var m2 = heroMuzzle(hx, hy, a), k2 = shot.t / 4;
    ctx.save();
    ctx.strokeStyle = currentCharacter().bullet.flash; ctx.lineWidth = 3; ctx.shadowColor = currentCharacter().bullet.flash; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(m2.x + (target.x - m2.x) * Math.max(0, k2 - 0.3), m2.y + (target.y - m2.y) * Math.max(0, k2 - 0.3));
    ctx.lineTo(m2.x + (target.x - m2.x) * k2, m2.y + (target.y - m2.y) * k2); ctx.stroke();
    ctx.fillStyle = "#fff6c0"; ctx.beginPath(); ctx.arc(m2.x, m2.y, 7 - shot.t, 0, TWO_PI); ctx.fill();
    ctx.restore();
  }
  if (shot && shot.t < 6) drawHero(settings.character, "gun", "shoot", dir, hx, hy, 1.9, animClock - shot.t);
  else drawHero(settings.character, "gun", "idle", dir, hx, hy, 1.9, 0);
  var ri = rankInfo(xp);
  labelText("RANK " + ri.rank + (gameMode === "campaign" ? "  -  LEVEL " + clampLevel() + " OF " + LEVELS_TOTAL : (gameMode === "survival" ? "  -  SURVIVAL WAVE " + survival.wave : "")), CANVAS_W / 2, 472, 10, "#8a909c");
};

function drawPerkCard(r, perk, hv, idx) {
  var t = TH(), x = r.x, y = r.y, cw = r.w, ch = r.h, rank = perkRank(perk.id);
  ctx.shadowColor = t.accent; ctx.shadowBlur = 8 + 18 * hv;
  var g = ctx.createLinearGradient(0, y, 0, y + ch);
  g.addColorStop(0, "rgba(44,50,70,0.97)"); g.addColorStop(1, "rgba(12,14,20,0.97)");
  ctx.fillStyle = g; roundRect(ctx, x, y, cw, ch, 12); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = hv > 0.5 ? t.accent : "rgba(255,255,255,0.18)"; ctx.lineWidth = 1.5 + hv * 1.5;
  roundRect(ctx, x, y, cw, ch, 12); ctx.stroke();
  // icon with halo
  var hg = ctx.createRadialGradient(x + cw / 2, y + 56, 4, x + cw / 2, y + 56, 52);
  hg.addColorStop(0, hexA(t.accent, 0.35 + 0.25 * hv)); hg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = hg; ctx.fillRect(x, y + 4, cw, 104);
  var ic = perkImg(perk.id), bob = Math.sin(animClock * 0.15 + idx) * 2 * hv;
  if (imgReady(ic)) ctx.drawImage(ic, x + cw / 2 - 32, y + 24 + bob, 64, 64);
  ctx.font = dfont(17); ctx.textAlign = "center"; ctx.fillStyle = "#ffffff";
  ctx.fillText(perk.name.toUpperCase(), x + cw / 2, y + 114);
  for (var p = 0; p < PERK_MAX_RANK; p++) {
    ctx.fillStyle = p < rank ? "#a78bfa" : p === rank ? t.accent : "rgba(255,255,255,0.15)";
    ctx.beginPath(); ctx.arc(x + cw / 2 + (p - 2) * 14, y + 130, 4.5, 0, TWO_PI); ctx.fill();
  }
  labelText(rank === 0 ? "NEW" : "RANK " + rank + "  >  " + (rank + 1), x + cw / 2, y + 152, 11, "#9aa0ac");
  labelText(perk.per, x + cw / 2, y + 176, 13, "#8ae0b0");
  labelText("Total: " + perkBonusText(perk.id, rank + 1), x + cw / 2, y + 196, 11, "#c8ccd4", "center", 600);
  labelText("[ " + (idx + 1) + " ]", x + cw / 2, y + ch - 10, 11, hv > 0.5 ? t.accent : "#6b7280");
}

// ---------------------------------------------------------------------
// TALLY: continue button + themed backdrop (draw is otherwise Step 4's)
// ---------------------------------------------------------------------
var _s13_drawTallyScreen = drawTallyScreen;
drawTallyScreen = function () {
  _s13_drawTallyScreen();
  ctx.fillStyle = "rgba(6,8,12,0.95)"; ctx.fillRect(0, 446, CANVAS_W, 34);
  drawMenuButton(tallyDone() ? "CHOOSE YOUR PERK" : "SKIP", CANVAS_W / 2 - 110, 444, 220, 30, tallyContinue,
                 tallyDone() ? "rgba(46,110,70,0.95)" : "rgba(50,54,66,0.95)", tallyDone() ? "#8ae0b0" : "#9aa0ac");
};

// ---------------------------------------------------------------------
// loop
// ---------------------------------------------------------------------
var _s13_Tick = Tick;
Tick = function () {
  if (gameState === "doors" || gameState === "revealing") updateHall();
  _s13_Tick();
};

document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && event.target.tagName === "INPUT") return;
    var c = event.code;
    if (gameState === "doors" && doorsInteractive && !hall.walk && !event.repeat && (c === "Enter" || c === "NumpadEnter" || c === "Space")) {
      var best = -1, bd = 70;
      for (var j = 0; j < doorSlots.length; j++) { var dd = Math.abs(hallDoorCX(j) - hall.x); if (dd < bd) { bd = dd; best = j; } }
      if (best >= 0) hallChoose(best);
      if (c === "Space" && event.preventDefault) event.preventDefault();
      return;
    }
    prevDown(event);
  };
});

// ---------------------------------------------------------------------
// STORY SCENES, HD: the Step 9 cutscene engine keeps its logic (panels,
// typewriter, ENTER / click / ESC); only the picture is rebuilt:
//   * 1920x1440 painted backdrops (slow camera drift, crossfade per panel)
//   * actors from 6x sheets (384 px frames, tools/make_story_portraits.py)
//     so nothing is upscaled; the speaker is lit, the listener dimmed
//   * themed title + nameplate per scene, ambient particles, letterbox
// ---------------------------------------------------------------------
var SCENE_THEME = { boss_rook: "l1", boss_warden: "l2", boss_drake: "l3", boss_regent: "l4", boss_dread: "l5", ending: "l5" };
var SCENE_MOTES = { l1: "#ffdca0", l2: "#9be564", l3: "#ff9a3c", l4: "#e6f6ff", l5: "#b8f4ff", story: "#ffe2a0" };
var _hd6Cache = {};
function hd6Img(key) { if (!_hd6Cache[key]) _hd6Cache[key] = loadImg("hd6/" + key + ".png"); return _hd6Cache[key]; }

function storyActorSrc(a) {
  if (!a) return null;
  // dens = pixels per model unit in the sheet, k = on-screen size per unit
  if (a.k === "player") return { key: "players/" + (a.id || settings.character) + "/blade_idle", dens: 6, k: 3.5, single: true };
  if (a.k === "enemy" && ENEMY_TYPES[a.id]) {
    if (ENEMY_TYPES[a.id].storyImg) return { key: ENEMY_TYPES[a.id].storyImg, dens: 4, k: ENEMY_TYPES[a.id].storyK || 3.4, single: true, beast: true };
    return { key: "enemies/" + a.id + "/" + ENEMY_TYPES[a.id].weapon + "_idle", dens: 6, k: ENEMY_TYPES[a.id].boss ? 3.45 : 3.4, single: true };
  }
  if (a.k === "ship") return { key: "ships/" + (a.id || settings.character), dens: 4, k: 3.9, ship: true };
  return null;
}

function storySpeaker(p) {
  if (!p.a) return "b";
  if (!p.b) return "a";
  var me = currentCharacter().name.toLowerCase();
  return (p.who || "").toLowerCase() === me ? "a" : "b";
}

function storyThemeId() { return (cutscene && SCENE_THEME[cutscene.id]) || "story"; }

function preloadStory(def) {
  for (var i = 0; i < def.panels.length; i++) {
    sceneImg(def.panels[i].bg);
    ["a", "b"].forEach(function (s) { var src = storyActorSrc(def.panels[i][s]); if (src) hd6Img(src.key); });
  }
}
var _s13_startCutscene = startCutscene;
startCutscene = function (id, onDone, opts) {
  if (CUTSCENES[id]) preloadStory(CUTSCENES[id]);
  _s13_startCutscene(id, onDone, opts);
  if (cutscene) { cutscene.age = 0; cutscene.prevBg = null; cutscene.bgFade = 1; cutscene.lastI = 0; }
};

function drawStoryActor(a, side, active, enterK) {
  var src = storyActorSrc(a);
  if (!src) return;
  var img = hd6Img(src.key);
  var baseX = side === "a" ? 168 : 472, feetY = 296;
  var slide = (1 - enterK) * (side === "a" ? -46 : 46);
  var breathe = 1 + 0.012 * Math.sin(animClock * 0.09 + (side === "a" ? 0 : 1.7));
  var F = src.single ? (img.naturalWidth || 576) : sheetFrame(img, src.dens);
  var size = (F / src.dens) * src.k * (active ? 1.04 : 0.96) * breathe;
  var bob = src.ship ? Math.sin(animClock * 0.07) * 7 : 0;
  var cx = baseX + slide, cy = feetY + bob - (src.ship ? 40 : 0);   // frames are centred on the feet shadow
  var dir = a.dir !== undefined ? a.dir : (side === "a" ? 0 : 4);
  var frame = src.single ? 0 : Math.floor(animClock / 4) % 2;
  if (src.single && img.naturalHeight && dir * F >= img.naturalHeight) dir = 0;
  ctx.save();
  ctx.globalAlpha = enterK;
  if (!src.ship) {
    // ground: soft light pool + contact shadow
    platformGlow(cx, feetY + 4, active ? 120 : 96, active ? THEMES[storyThemeId()].glow : "rgba(120,130,150,0.18)");
  } else {
    // engine streaks
    ctx.strokeStyle = "rgba(140,220,255,0.35)"; ctx.lineWidth = 2;
    for (var k = 0; k < 6; k++) {
      var ly = cy - 40 + k * 16, lx = cx - 110 - ((animClock * 9 + k * 37) % 160);
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 46, ly); ctx.stroke();
    }
  }
  if (!imgReady(img)) {           // HD sheet still loading: fall back to Step 9's actor
    ctx.restore();
    drawCutActor(a, side);
    return;
  }
  try { ctx.filter = active ? "none" : "brightness(0.55) saturate(0.8)"; } catch (e) {}
  if (active) { ctx.shadowColor = THEMES[storyThemeId()].glow; ctx.shadowBlur = 22; }
  ctx.imageSmoothingEnabled = true;
  try { ctx.imageSmoothingQuality = "high"; } catch (e) {}
  ctx.drawImage(img, frame * F, dir * F, F, F, cx - size / 2, cy - size / 2, size, size);
  ctx.restore();
  try { ctx.filter = "none"; } catch (e) {}
}

function storyBackdrop(name, alpha, zoom, panX) {
  var img = sceneImg(name);
  if (!imgReady(img)) return false;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = true;
  try { ctx.imageSmoothingQuality = "high"; } catch (e) {}
  var w = CANVAS_W * zoom, h = CANVAS_H * zoom;
  ctx.drawImage(img, (CANVAS_W - w) / 2 + panX, (CANVAS_H - h) / 2, w, h);
  ctx.restore();
  return true;
}

drawCutscene = function () {
  var cs = cutscene, p = cs.def.panels[cs.i], thId = storyThemeId(), th = THEMES[thId];
  cs.age = (cs.age || 0) + 1;
  if (cs.lastI !== cs.i) {             // new panel: remember the old backdrop for a crossfade
    var old = cs.def.panels[cs.lastI];
    cs.prevBg = old && old.bg !== p.bg ? old.bg : null;
    cs.bgFade = 0; cs.lastI = cs.i;
  }
  cs.bgFade = Math.min(1, (cs.bgFade || 0) + 0.06);
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  var drift = cs.age * 0.0006, zoom = 1.05 + Math.min(0.07, drift), panX = (cs.i % 2 ? -1 : 1) * Math.min(18, cs.age * 0.05);
  if (cs.prevBg && cs.bgFade < 1) storyBackdrop(cs.prevBg, 1, zoom, panX);
  storyBackdrop(p.bg, cs.prevBg ? cs.bgFade : Math.min(1, cs.age / 14), zoom, panX);
  // readability: darken toward the text box, vignette
  var g = ctx.createLinearGradient(0, CANVAS_H * 0.45, 0, CANVAS_H);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.75)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  vignetteFx(0.7);
  drawMotes(SCENE_MOTES[thId] || SCENE_MOTES.story, 36);
  // actors
  var spk = storySpeaker(p), enterK = Math.min(1, cs.t / 10);
  var prev = cs.def.panels[cs.i - 1];
  var aKeep = prev && prev.a && p.a && prev.a.k === p.a.k, bKeep = prev && prev.b && p.b && prev.b.id === p.b.id;
  drawStoryActor(p.a, "a", spk === "a", aKeep ? 1 : enterK);
  drawStoryActor(p.b, "b", spk === "b", bKeep ? 1 : enterK);
  // letterbox
  var bar = 34 * Math.min(1, cs.age / 12);
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, CANVAS_W, bar); ctx.fillRect(0, CANVAS_H - bar * 0.4, CANVAS_W, bar * 0.4);
  // scene title + progress dots
  ctx.save(); ctx.globalAlpha = Math.min(1, cs.age / 16);
  ctx.font = ufont(11, 700); ctx.fillStyle = th.accent; ctx.textAlign = "left";
  try { ctx.letterSpacing = "3px"; } catch (e) {}
  ctx.fillText(cs.def.title.toUpperCase(), 22, 22);
  try { ctx.letterSpacing = "0px"; } catch (e) {}
  for (var d = 0; d < cs.def.panels.length; d++) {
    ctx.fillStyle = d === cs.i ? th.accent : (d < cs.i ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.18)");
    ctx.beginPath(); ctx.arc(CANVAS_W - 22 - (cs.def.panels.length - 1 - d) * 13, 18, d === cs.i ? 3.6 : 2.6, 0, TWO_PI); ctx.fill();
  }
  ctx.restore();
  // dialogue box
  var bx = 30, bw = CANVAS_W - 60, bh = 92, by = CANVAS_H - bh - 18;
  var rise = (1 - Math.min(1, cs.age / 10)) * 20;
  by += rise;
  ctx.save();
  ctx.fillStyle = "rgba(8,9,13,0.86)"; roundRect(ctx, bx, by, bw, bh, 12); ctx.fill();
  ctx.strokeStyle = th.accent; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.2; roundRect(ctx, bx, by, bw, bh, 12); ctx.stroke();
  ctx.globalAlpha = 1;
  if (p.who) {                          // nameplate tab
    var enemyTalk = spk === "b" && p.b && p.b.k === "enemy";
    ctx.font = dfont(15, thId);
    var nw = ctx.measureText(p.who).width + 26, nx = spk === "b" && p.a ? bx + bw - nw - 18 : bx + 18;
    ctx.fillStyle = enemyTalk ? "rgba(90,24,24,0.95)" : "rgba(26,30,40,0.96)"; roundRect(ctx, nx, by - 15, nw, 26, 8); ctx.fill();
    ctx.strokeStyle = enemyTalk ? "#ff8a7a" : th.accent; ctx.lineWidth = 1.2; roundRect(ctx, nx, by - 15, nw, 26, 8); ctx.stroke();
    ctx.fillStyle = enemyTalk ? "#ffb4a8" : th.accent; ctx.textAlign = "left";
    ctx.fillText(p.who, nx + 13, by + 4);
  }
  ctx.font = '16px "' + (THEMES.story.body || "Special Elite") + '", "Courier New", monospace';
  ctx.fillStyle = "#eef0f4"; ctx.textAlign = "left";
  wrapText(p.text.substring(0, cutsceneTyped()), bx + 20, by + 36, bw - 40, 21);
  if (cutsceneTextDone() && Math.floor(animClock / 10) % 2 === 0) {      // "more" chevron
    ctx.fillStyle = th.accent; ctx.beginPath();
    ctx.moveTo(bx + bw - 22, by + bh - 20); ctx.lineTo(bx + bw - 12, by + bh - 20); ctx.lineTo(bx + bw - 17, by + bh - 14); ctx.closePath(); ctx.fill();
  }
  var last = cs.i + 1 >= cs.def.panels.length;
  ctx.font = ufont(10, 700); ctx.fillStyle = "rgba(200,204,212,0.6)"; ctx.textAlign = "right";
  ctx.fillText((cutsceneTextDone() ? (last ? "ENTER / CLICK  continue" : "ENTER / CLICK  next") : "ENTER / CLICK  show all") + "     ESC  skip", bx + bw - 32, by + bh - 10);
  ctx.restore();
};
