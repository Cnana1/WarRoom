// =====================================================================
// WAR ROOM - STEP 6: ultimates (Freeze / Incinerate) + signature moves
//   * ULT meter charges from damage dealt and XP collected (+ "Surge" perk).
//   * Rank 3 unlocks your first ultimate (you choose), Rank 6 the other.
//   * Q fires the selected ultimate, Tab swaps, E = your fighter's signature
//     move (cooldown), which scales with your perks.
// =====================================================================

var ultCharge = 0;
var ultUnlocked = [];      // ["freeze", "incinerate"] in unlock order
var ultSelected = null;
var ultBusy = false;       // true while the ultimate itself deals damage (no self-charging)
var sigCd = 0;
var rallyTimer = 0;
var slowTimer = 0;         // player slow (Step 7 sets it)
var ultFx = null;          // {type, t, x, y}
var ultFlash = 0;
var sigFx = [];            // expanding rings {x,y,r,max,color,t}
var ultPick = null;

function ultImg(id) { return imgCached("ui/ult_" + id + ".png"); }
function sigImg(cid) { return imgCached("ui/sig_" + cid + ".png"); }
var _imgCache2 = {};
function imgCached(name) { if (!_imgCache2[name]) _imgCache2[name] = loadImg(name); return _imgCache2[name]; }

function ultReady() { return !!ultSelected && ultCharge >= ULT.needed; }

function addUltCharge(n) {
  if (!ultUnlocked.length || n <= 0) return;
  ultCharge = Math.min(ULT.needed, ultCharge + n * (stats.ultGain || 1));
}

// ---------------------------------------------------------------------
// stats / perk text
// ---------------------------------------------------------------------
var _s6_recompute = recomputeStats;
recomputeStats = function () {
  _s6_recompute();
  stats.ultGain = 1 + 0.15 * perkRank("ultCharge");
};
recomputeStats();

var _s6_perkBonusText = perkBonusText;
perkBonusText = function (id, rank) {
  if (id === "ultCharge") return "+" + 15 * rank + "% ult charge rate";
  return _s6_perkBonusText(id, rank);
};

// ---------------------------------------------------------------------
// charging
// ---------------------------------------------------------------------
var _s6_damageEnemy = damageEnemy;
damageEnemy = function (e, amount, sx, sy, knock) {
  if (!e.dead && e.frozen > 0 && !ultBusy) amount *= ULT.types.freeze.brittle;
  var before = e.hp;
  var hit = _s6_damageEnemy(e, amount, sx, sy, knock);
  if (hit && !ultBusy) addUltCharge(Math.max(0, Math.min(amount, before)) * ULT.dmgCharge);
  return hit;
};

var _s6_updateOrbs = updateOrbs;
updateOrbs = function () {
  var before = levelXp;
  _s6_updateOrbs();
  if (levelXp > before) addUltCharge((levelXp - before) * ULT.xpCharge);
};

// ---------------------------------------------------------------------
// frozen / burning / slowed enemies
// ---------------------------------------------------------------------
var _s6_updateEnemies = updateEnemies;
updateEnemies = function () {
  var held = [], i, e;
  for (i = 0; i < enemies.length; i++) {
    e = enemies[i];
    if (e.dead) continue;
    if (e.burn > 0) {
      e.burn--;
      ultBusy = true; damageEnemy(e, e.burnDps || 1, null, null, 0); ultBusy = false;
      if (animClock % 4 === 0) addSparks(e.x, e.y - 6, "#ff9a3c", 2);
    }
    if (e.dead) continue;
    if (e.frozen > 0) { e.frozen--; held.push(e); }
    else if (e.slowT > 0) { e.slowT--; if (animClock % 2 === 0) held.push(e); }
  }
  if (held.length) {
    enemies = enemies.filter(function (x) { return held.indexOf(x) < 0; });
    _s6_updateEnemies();
    enemies = enemies.concat(held);
  } else {
    _s6_updateEnemies();
  }
};

var _s6_drawEnemy = drawEnemy;
drawEnemy = function (e) {
  _s6_drawEnemy(e);
  if (e.dead) return;
  if (e.frozen > 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = "#9fdcff";
    ctx.beginPath(); ctx.ellipse(e.x, e.y + 2, e.w * 0.75, e.h * 0.85, 0, 0, TWO_PI); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = "#e6f7ff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(e.x, e.y + 2, e.w * 0.75, e.h * 0.85, 0, 0, TWO_PI); ctx.stroke();
    ctx.restore();
  } else if (e.burn > 0) {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(animClock);
    ctx.fillStyle = "#ff8a3c";
    ctx.beginPath(); ctx.ellipse(e.x, e.y, e.w * 0.6, e.h * 0.7, 0, 0, TWO_PI); ctx.fill();
    ctx.restore();
  } else if (e.slowT > 0) {
    ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = "#8fd0ff";
    ctx.beginPath(); ctx.ellipse(e.x, e.y + 8, e.w * 0.6, 6, 0, 0, TWO_PI); ctx.fill(); ctx.restore();
  }
};

// ---------------------------------------------------------------------
// FIRING THE ULTIMATE
// ---------------------------------------------------------------------
function useUltimate() {
  if (gameState !== "encounter" || playerDead || !ultReady()) return false;
  var t = ULT.types[ultSelected], px = playerCenterX(), py = playerCenterY();
  ultBusy = true;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead || e.state === "spawn") continue;
    var frac = e.boss ? t.bossFrac : 1;
    if (ultSelected === "freeze") {
      e.frozen = Math.round(t.dur * frac);
      e.flash = 4;
    } else {
      damageEnemy(e, t.dmg * stats.strength * frac, px, py, e.boss ? 0 : 14);
      e.burn = Math.round(t.burnTicks * frac); e.burnDps = t.burnDps;
    }
  }
  ultBusy = false;
  ultFx = { type: ultSelected, t: 0, x: px, y: py };
  ultFlash = 10;
  addSparks(px, py, t.color, 30);
  ultCharge = 0;
  bumpStat("ultUses", 1);
  awardIf(ultSelected === "freeze" ? "ult_freeze" : "ult_burn");
  return true;
}

function swapUltimate() {
  if (ultUnlocked.length < 2) return;
  ultSelected = ultSelected === ultUnlocked[0] ? ultUnlocked[1] : ultUnlocked[0];
}

function drawUltFx() {
  if (ultFlash > 0) {
    var col = ultFx && ultFx.type === "freeze" ? "150,215,255" : "255,140,60";
    ctx.save(); ctx.fillStyle = "rgba(" + col + "," + (ultFlash / 10 * 0.35) + ")";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); ctx.restore();
  }
  if (ultFx) {
    var img = imgCached(ultFx.type === "freeze" ? "fx2/wave_freeze.png" : "fx2/wave_fire.png");
    var f = ultFx.t / 22, size = 40 + f * 900;
    if (f <= 1 && imgReady(img)) {
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - f);
      ctx.drawImage(img, ultFx.x - size / 2, ultFx.y - size / 2, size, size);
      ctx.restore();
    }
  }
  for (var i = 0; i < sigFx.length; i++) {
    var s = sigFx[i], k = s.t / s.dur;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 0.75 * (1 - k));
    ctx.strokeStyle = s.color; ctx.lineWidth = 5 * (1 - k) + 1;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.max * k, s.max * k * 0.8, 0, 0, TWO_PI); ctx.stroke();
    ctx.globalAlpha *= 0.4; ctx.fillStyle = s.color; ctx.fill();
    ctx.restore();
  }
}

function tickUltFx() {
  if (ultFlash > 0) ultFlash--;
  if (ultFx) { ultFx.t++; if (ultFx.t > 24) ultFx = null; }
  for (var i = sigFx.length - 1; i >= 0; i--) { sigFx[i].t++; if (sigFx[i].t > sigFx[i].dur) sigFx.splice(i, 1); }
}

// ---------------------------------------------------------------------
// SIGNATURE MOVES (key E)
// ---------------------------------------------------------------------
function sigCooldown() {
  var id = settings.character, cd = SIGS[id].cd;
  if (id === "phantom") cd = cd / (1 + 0.07 * perkRank("meleeCd"));
  return Math.round(cd);
}

function ringFx(x, y, max, color, dur) { sigFx.push({ x: x, y: y, max: max, color: color, t: 0, dur: dur || 14 }); }

function useSignature() {
  if (gameState !== "encounter" || playerDead || sigCd > 0) return false;
  var id = settings.character, px = playerCenterX(), py = playerCenterY(), i, e;
  ultBusy = false;
  if (id === "soldier") {
    playerHealth = Math.min(maxHealth, playerHealth + 20 + 4 * perkRank("vitality"));
    rallyTimer = 80 + 10 * perkRank("speed");
    ringFx(px, py, 70, "#8ae0b0");
  } else if (id === "ranger") {
    var n = 5 + Math.floor(perkRank("fireRate") / 2), w = WEAPONS.pistol;
    for (i = 0; i < n; i++) {
      var a = aimAngle + (n === 1 ? 0 : (i / (n - 1) - 0.5) * 0.7), m = muzzlePoint();
      bullets.push({ x: m.x, y: m.y, angle: a, vx: Math.cos(a) * w.bulletSpeed, vy: Math.sin(a) * w.bulletSpeed,
                     dist: 0, damage: w.damage * stats.strength * 0.8 });
    }
    shootAnimTimer = SHOOT_ANIM_TICKS;
  } else if (id === "phantom") {
    var dmg = 24 * stats.strength, hitList = [];
    for (var s = 0; s < 10; s++) {
      var r = moveWithObstacles(PlayerX, PlayerY, PlayerWidth, PlayerHeight, Math.cos(aimAngle) * 15, Math.sin(aimAngle) * 15,
        { minX: 0, maxX: CANVAS_W - PlayerWidth, minY: 130, maxY: CANVAS_H - PlayerHeight }, PLAYER_FEET);
      PlayerX = r.x; PlayerY = r.y;
      for (i = 0; i < enemies.length; i++) {
        e = enemies[i];
        if (e.dead || e.state === "spawn" || hitList.indexOf(e) >= 0) continue;
        var dx = e.x - playerCenterX(), dy = e.y - playerCenterY();
        if (dx * dx + dy * dy < (e.w / 2 + 26) * (e.w / 2 + 26)) { hitList.push(e); damageEnemy(e, dmg, px, py, 10); addSparks(e.x, e.y, "#8af0ff", 8); }
      }
    }
    playerInvuln = 14;
    ringFx(px, py, 50, "#8af0ff", 10);
    attackAnimTimer = ATTACK_ANIM_TICKS; swingAim = aimAngle;
  } else if (id === "crimson") {
    var d2 = 26 * stats.strength;
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i];
      if (e.dead || e.state === "spawn") continue;
      var ex = e.x - px, ey = e.y - py;
      if (ex * ex + ey * ey < 130 * 130) damageEnemy(e, d2, px, py, 34);
    }
    ringFx(px, py, 130, "#ff7a3a", 16);
    addSparks(px, py, "#ff7a3a", 26);
  } else if (id === "arctic") {
    playerArmor += 35 + 5 * perkRank("vitality");
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i];
      if (e.dead || e.state === "spawn") continue;
      var fx = e.x - px, fy = e.y - py;
      if (fx * fx + fy * fy < 130 * 130) { e.slowT = 90; }
    }
    ringFx(px, py, 130, "#9fdcff", 16);
  } else if (id === "engineer") {
    var extra = Math.floor(perkRank("magnet") / 2);
    pickups.push({ x: px - 26, y: py + 18, type: "health", ttl: 400, special: false, value: PICKUP_VALUES.health });
    pickups.push({ x: px + 26, y: py + 18, type: "ammo", ttl: 400, special: false, value: PICKUP_VALUES.ammo });
    for (i = 0; i < extra; i++) pickups.push({ x: px + (i % 2 ? 40 : -40), y: py - 24 + i * 6, type: "armor", ttl: 400, special: false, value: PICKUP_VALUES.armor });
    ammo.pistol.mag = stats.magSize;
    ringFx(px, py, 60, "#ffe45c");
  }
  sigCd = sigCooldown();
  bumpStat("sigUses", 1);
  return true;
}

// per-tick bookkeeping while a room is live
var _s6_updateEncounterRoom = updateEncounterRoom;
updateEncounterRoom = function () {
  if (sigCd > 0) sigCd--;
  if (rallyTimer > 0) rallyTimer--;
  _s6_updateEncounterRoom();
};

var _s6_movePlayer = movePlayer;
movePlayer = function () {
  var base = stats.speed, m = (rallyTimer > 0 ? 1.35 : 1) * (slowTimer > 0 ? 0.6 : 1);
  if (slowTimer > 0) slowTimer--;
  stats.speed = base * m;
  var r = _s6_movePlayer();
  stats.speed = base;
  return r;
};

var _s6_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  _s6_drawEncounterScene();
  drawUltFx();
};

// ---------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------
var _s6_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () {
  _s6_drawPlayerHUD();
  var x = CANVAS_W - 208, y = 122, w = 200, h = 46;
  drawPanel(x, y, w, h, 10);
  var ch = settings.character;
  // ultimate
  var ready = ultReady();
  ctx.save();
  if (ready) { ctx.globalAlpha = 0.25 + 0.2 * Math.sin(animClock * 0.4); ctx.fillStyle = "#ffe08a"; roundRect(ctx, x + 4, y + 4, 96, 38, 8); ctx.fill(); }
  ctx.restore();
  var ui = ultSelected ? ultImg(ultSelected) : null;
  ctx.save();
  ctx.globalAlpha = ultSelected ? 1 : 0.35;
  if (ui && imgReady(ui)) ctx.drawImage(ui, x + 8, y + 7, 32, 32);
  else { ctx.fillStyle = "#3a3f4d"; ctx.beginPath(); ctx.arc(x + 24, y + 23, 14, 0, TWO_PI); ctx.fill(); }
  ctx.restore();
  ctx.textAlign = "left"; ctx.font = "bold 10px Arial";
  ctx.fillStyle = ready ? "#ffe08a" : "#9aa0ac";
  ctx.fillText(ultSelected ? (ready ? "ULT READY [Q]" : ULT.types[ultSelected].name) : "ULT: Rank " + ULT.unlockRanks[0], x + 46, y + 18);
  ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(x + 46, y + 26, 50, 7);
  ctx.fillStyle = ready ? "#ffe08a" : (ultSelected ? ULT.types[ultSelected].color : "#555a66");
  ctx.fillRect(x + 46, y + 26, 50 * ultCharge / ULT.needed, 7);
  // signature
  var si = sigImg(ch);
  ctx.save();
  ctx.globalAlpha = sigCd > 0 ? 0.45 : 1;
  if (imgReady(si)) ctx.drawImage(si, x + 108, y + 7, 32, 32);
  ctx.restore();
  ctx.fillStyle = sigCd > 0 ? "#9aa0ac" : "#8ae0b0"; ctx.font = "bold 10px Arial";
  ctx.fillText(SIGS[ch].name, x + 144, y + 18);
  ctx.fillStyle = "#9aa0ac"; ctx.font = "10px Arial";
  ctx.fillText(sigCd > 0 ? Math.ceil(sigCd / 20) + "s" : "[E] ready", x + 144, y + 33);
  if (sigCd > 0) {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(x + 108, y + 7, 32, 32 * sigCd / sigCooldown());
  }
};

// ---------------------------------------------------------------------
// UNLOCKING (after the perk pick of a level)
// ---------------------------------------------------------------------
function ultPickDue() {
  var rank = rankInfo(xp).rank;
  if (ultUnlocked.length === 0 && rank >= ULT.unlockRanks[0]) return "choose";
  if (ultUnlocked.length === 1 && rank >= ULT.unlockRanks[1]) return "second";
  return null;
}

var _s6_afterLevel = afterLevel;
afterLevel = function () {
  var due = ultPickDue();
  if (due === "second") {
    ultUnlocked.push(ultUnlocked[0] === "freeze" ? "incinerate" : "freeze");
    ultPick = { mode: "second", choices: [ultUnlocked[1]], onDone: _s6_afterLevel, lock: 10 };
    gameState = "ultPick"; clearPointerInput();
    return;
  }
  if (due === "choose") {
    ultPick = { mode: "choose", choices: ["freeze", "incinerate"], onDone: _s6_afterLevel, lock: 10 };
    gameState = "ultPick"; clearPointerInput();
    return;
  }
  _s6_afterLevel();
};

function chooseUlt(i) {
  if (gameState !== "ultPick" || !ultPick || ultPick.lock > 0) return;
  if (ultPick.mode === "choose") {
    if (i < 0 || i >= ultPick.choices.length) return;
    ultUnlocked = [ultPick.choices[i]];
    ultSelected = ultUnlocked[0];
  }
  var done = ultPick.onDone;
  ultPick = null;
  ultCharge = 0;
  done();
}

function drawUltPickScreen() {
  drawBackdrop();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f2c94c"; ctx.font = "bold 30px Arial";
  var second = ultPick.mode === "second";
  ctx.fillText(second ? "SECOND ULTIMATE UNLOCKED" : "ULTIMATE UNLOCKED", CANVAS_W / 2, 56);
  ctx.fillStyle = "#9aa0ac"; ctx.font = "13px Arial";
  ctx.fillText(second ? "Rank " + ULT.unlockRanks[1] + " reached. Q fires the selected ultimate, Tab swaps."
                      : "Rank " + ULT.unlockRanks[0] + " reached. Choose one: it charges from damage dealt and XP. Q fires it.", CANVAS_W / 2, 78);
  var n = ultPick.choices.length, cw = 230, ch = 270, gap = 24;
  var sx = (CANVAS_W - (n * cw + (n - 1) * gap)) / 2;
  for (var i = 0; i < n; i++) {
    var id = ultPick.choices[i], t = ULT.types[id], x = sx + i * (cw + gap), y = 100;
    var hover = overRect(x, y, cw, ch) && ultPick.lock <= 0 && !second;
    var g = ctx.createLinearGradient(0, y, 0, y + ch);
    g.addColorStop(0, hover ? "rgba(60,66,90,0.95)" : "rgba(32,36,50,0.95)"); g.addColorStop(1, "rgba(14,16,22,0.95)");
    ctx.fillStyle = g; roundRect(ctx, x, y, cw, ch, 12); ctx.fill();
    ctx.strokeStyle = hover ? "#f2c94c" : t.color; ctx.lineWidth = hover ? 3 : 2;
    roundRect(ctx, x, y, cw, ch, 12); ctx.stroke();
    var im = ultImg(id);
    if (imgReady(im)) ctx.drawImage(im, x + cw / 2 - 40, y + 20, 80, 80);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 22px Arial"; ctx.textAlign = "center";
    ctx.fillText(t.name, x + cw / 2, y + 130);
    ctx.fillStyle = "#c8ccd4"; ctx.font = "13px Arial";
    wrapText(t.desc, x + cw / 2, y + 160, cw - 36, 18);
    ctx.fillStyle = t.color; ctx.font = "bold 14px Arial";
    ctx.fillText(second ? "[ ENTER ] continue" : "[ " + (i + 1) + " ]", x + cw / 2, y + ch - 18);
    if (!second) (function (idx) { menuButtons.push({ x: x, y: y, w: cw, h: ch, onClick: function () { chooseUlt(idx); } }); })(i);
  }
  if (second) menuButtons.push({ x: 0, y: 0, w: CANVAS_W, h: CANVAS_H, onClick: function () { chooseUlt(0); } });
  ctx.fillStyle = "#6b7280"; ctx.font = "11px Arial"; ctx.textAlign = "center";
  ctx.fillText("Signature move [E]: " + SIGS[settings.character].name + " - " + SIGS[settings.character].desc, CANVAS_W / 2, 400);
}

// ---------------------------------------------------------------------
// run lifecycle
// ---------------------------------------------------------------------
function resetUltState(full) {
  ultCharge = 0; sigCd = 0; rallyTimer = 0; slowTimer = 0; ultFx = null; ultFlash = 0; sigFx = [];
  if (full) { ultUnlocked = []; ultSelected = null; }
}

var _s6_restartGame = restartGame;
restartGame = function () { _s6_restartGame(); resetUltState(true); };

var _s6_retryLevel = retryLevel;
retryLevel = function () { resetUltState(false); _s6_retryLevel(); };

var _s6_startSurvival = startSurvival;
startSurvival = function (fresh) {
  if (fresh) { resetUltState(true); ultUnlocked = ["freeze", "incinerate"]; ultSelected = "freeze"; }
  _s6_startSurvival(fresh);
  if (!ultUnlocked.length) { /* campaign leftovers: none unlocked is fine */ }
  ultCharge = 0; sigCd = 0;
};

var _s6_startEncounter = startEncounter;
startEncounter = function (type) {
  rallyTimer = 0; slowTimer = 0; ultFx = null; ultFlash = 0; sigFx = [];
  sigCd = Math.min(sigCd, 60);
  _s6_startEncounter(type);
};

// ---------------------------------------------------------------------
// loop + input for the new screen
// ---------------------------------------------------------------------
var _s6_Tick = Tick;
Tick = function () {
  tickUltFx();
  if (gameState === "ultPick") {
    animClock++;
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    if (ultPick && ultPick.lock > 0) ultPick.lock--;
    menuButtons = [];
    drawUltPickScreen();
    return;
  }
  _s6_Tick();
};

document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && event.target.tagName === "INPUT") return;
    var code = event.code;
    if (gameState === "ultPick") {
      if (event.repeat) return;
      if (code === "Digit1" || code === "Numpad1") chooseUlt(0);
      else if (code === "Digit2" || code === "Numpad2") chooseUlt(1);
      else if (code === "Enter" || code === "NumpadEnter") chooseUlt(ultPick && ultPick.mode === "second" ? 0 : -1);
      return;
    }
    if (gameState === "encounter") {
      if (code === "KeyQ") { if (!event.repeat) useUltimate(); return; }
      if (code === "KeyE") { if (!event.repeat) useSignature(); return; }
      if (code === "Tab") { event.preventDefault(); if (!event.repeat) swapUltimate(); return; }
    }
    prevDown(event);
  };
  canvas.addEventListener("click", function (evt) {
    if (evt.button !== 0 || gameState !== "ultPick") return;
    var p = canvasPoint(evt);
    handleMenuClick(p.x, p.y);
  });
});
