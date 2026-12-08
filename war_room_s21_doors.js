// =====================================================================
// WAR ROOM - STEP 21: DOOR EVENTS + MINIGAMES
//   * CLUES: every door whispers what is behind it (hover or stand at it).
//     Honest three times out of four.
//   * MIMIC: sometimes the Power-Up door is alive.  It "breathes" if you
//     watch closely.  Beat it for double XP and a free perk card.
//   * TREASURE ROOM: a golden door with a locked chest and a timer.  Walk
//     up to the chest and attack to start LOCKPICKING (stop the pick in
//     the bright zone, three pins).  Misses cost time.
//   * CURSED DOOR: purple runes - a modifier for that room, double XP.
//   * TARGET RANGE (Training): 45 seconds, wooden targets, gold targets,
//     don't hit the bombs.  Best score is saved; 300+ earns a trophy.
// =====================================================================

DOOR_TYPE_COL.treasure = "#ffd35a"; DOOR_TYPE_NAME.treasure = "TREASURE"; DOOR_TYPE_DESC.treasure = "Pick the chest's lock before time runs out.";

var doorEvent = null;          // "mimic" | "treasure" | null (for the current room)
var chosenDoor = null;
var chest = null;              // { x, y, state, t, misses }
var lockpick = null;           // { pin, pos, dir, zone, zoneW, speed, shake, done }
var mimicDone = false;

function eventsAllowed() { return (gameMode === "campaign" || gameMode === "daily") && roomStage === 1; }

// ---------------------------------------------------------------------
// door generation: clues + events
// ---------------------------------------------------------------------
function makeClue(d) {
  var real = d.treasure ? "treasure" : d.type;
  var honest = Math.random() < DOOR_EVENTS.clueHonesty;
  var pool = ["powerup", "trap", "warroom"];
  var src = real;
  if (!honest) { var others = pool.filter(function (t) { return t !== real; }); src = others[Math.floor(Math.random() * others.length)]; }
  var lines = src === "treasure" ? ["Something glitters through the keyhole.", "You hear coins shift on the other side."] : DOOR_EVENTS.clues[src];
  return { text: lines[Math.floor(Math.random() * lines.length)], honest: honest };
}

var _s21_setupDoors = setupDoors;
setupDoors = function (typesPool, doShuffle) {
  _s21_setupDoors(typesPool, doShuffle);
  var allCursed = typeof dailyMut === "function" && dailyMut("cursed");
  for (var i = 0; i < doorSlots.length; i++) {
    var d = doorSlots[i];
    d.treasure = false; d.mimic = false; d.cursed = null;
    if (d.type === "powerup" && eventsAllowed() && level >= DOOR_EVENTS.treasureFromLevel && Math.random() < DOOR_EVENTS.treasureChance) d.treasure = true;
    else if (d.type === "powerup" && eventsAllowed() && level >= DOOR_EVENTS.mimicFromLevel && Math.random() < DOOR_EVENTS.mimicChance) d.mimic = true;
    if ((d.type === "trap" || d.type === "warroom") && (gameMode === "campaign" || gameMode === "daily") &&
        (allCursed || Math.random() < DOOR_EVENTS.cursedChance)) {
      var keys = Object.keys(DOOR_EVENTS.curses).filter(function (k) { return k !== "horde" || d.type === "trap"; });
      d.cursed = keys[Math.floor(Math.random() * keys.length)];
    }
    d.clue = (gameMode === "campaign" || gameMode === "daily") ? makeClue(d) : null;
  }
};

var _s21_revealDoor = revealDoor;
revealDoor = function (i) {
  chosenDoor = doorSlots[i];
  _s21_revealDoor(i);
  if (chosenDoor && chosenDoor.cursed) playSfx("curse", { vol: 0.8 });
};

// drawing: treasure skin, cursed runes, breathing mimic, clue whisper
var _s21_drawHallDoor = drawHallDoor;
drawHallDoor = function (i) {
  var d = doorSlots[i], t0 = d.type;
  if (d.treasure) d.type = "treasure";
  var cx = d.x + DOOR_W / 2, bottom = DOOR_Y + DOOR_H;
  var near = gameState === "doors" && doorsInteractive && (Math.abs(hall.x - cx) < 60 || (mouseActive && mouseX >= d.x && mouseX <= d.x + DOOR_W && mouseY >= DOOR_Y - 20 && mouseY <= bottom + 20));
  ctx.save();
  if (d.mimic && near && !d.revealed) {                 // it breathes...
    var s = 1 + 0.018 * Math.sin(animClock * 0.18);
    ctx.translate(cx, bottom); ctx.scale(s, 1 / s + 0.01); ctx.translate(-cx, -bottom);
  }
  _s21_drawHallDoor(i);
  ctx.restore();
  d.type = t0;
  // floor hint under the door
  ctx.save();
  var hy = bottom + 4;
  if (d.treasure) { for (var k = 0; k < 3; k++) { var a = animClock * 0.1 + k * 2.1; ctx.fillStyle = "rgba(255,226,120," + (0.4 + 0.3 * Math.sin(a * 2)) + ")"; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 40, hy - 6 + Math.sin(a) * 4, 2, 0, TWO_PI); ctx.fill(); } }
  if (d.cursed) {
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(animClock * 0.12);
    ctx.strokeStyle = "#b07dff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, hy, 70, 12, 0, 0, TWO_PI); ctx.stroke();
    for (var r = 0; r < 5; r++) { var ra = animClock * 0.02 + r * TWO_PI / 5; ctx.fillStyle = "#d4b0ff"; ctx.beginPath(); ctx.arc(cx + Math.cos(ra) * 70, hy + Math.sin(ra) * 12, 2.4, 0, TWO_PI); ctx.fill(); }
  }
  ctx.restore();
  if (d.cursed && d.revealed && d.open > 0.5) labelText("CURSED: " + DOOR_EVENTS.curses[d.cursed].name.toUpperCase(), cx, bottom + 20, 11, "#d4b0ff");
  if (d.clue && near && !d.revealed && !hall.walk) {
    ctx.save(); ctx.font = "italic 600 11px " + UI_FONT;
    var w = Math.min(DOOR_W + 50, ctx.measureText(d.clue.text).width + 16);
    ctx.restore();
    var fy = bottom - 264;
    ctx.save(); ctx.fillStyle = "rgba(6,8,12,0.75)"; roundRect(ctx, cx - w / 2, fy - 52, w, 18, 6); ctx.fill(); ctx.restore();
    ctx.save(); ctx.font = "italic 600 11px " + UI_FONT; ctx.fillStyle = "#e8e2cf"; ctx.textAlign = "center";
    ctx.fillText(d.clue.text, cx, fy - 39); ctx.restore();
  }
};

// ---------------------------------------------------------------------
// entering: hand the door's flags to the room
// ---------------------------------------------------------------------
var _s21_startEncounter = startEncounter;
startEncounter = function (type) {
  var d = chosenDoor;
  chosenDoor = null;
  doorEvent = null; roomCurse = null; chest = null; lockpick = null; mimicDone = false;
  if (d && type === d.type) {
    if (d.treasure) doorEvent = "treasure";
    else if (d.mimic) doorEvent = "mimic";
    if (d.cursed) roomCurse = d.cursed;
  }
  _s21_startEncounter(type);
  if (roomCurse && typeof showTitleCard === "function") showTitleCard("CURSED ROOM", DOOR_EVENTS.curses[roomCurse].name.toUpperCase() + " - 2X XP", themeId());
};

var _s21_resetPowerup = resetPowerup;
resetPowerup = function () {
  _s21_resetPowerup();
  if (doorEvent === "treasure") {
    altars = [];
    var spots = altarSpots();
    var s = spots[Math.floor(Math.random() * spots.length)];
    chest = { x: s[0], y: s[1], state: "locked", t: DOOR_EVENTS.treasureTime, misses: 0, end: 0 };
    if (typeof showTitleCard === "function") showTitleCard("TREASURE ROOM", "PICK THE LOCK", themeId());
  } else if (doorEvent === "mimic") {
    altars = [];
    eliteSpawnSuppressed = true;
    var m = makeEnemy("mimic", 320, 250);
    eliteSpawnSuppressed = false;
    m.timer = 26;
    if (typeof showTitleCard === "function") showTitleCard("IT WAS NEVER A DOOR", "MIMIC", themeId());
  }
};

// curses: frenzy (speed), famine (no health drops), brittle (+25% damage taken), horde (+2 per wave)
var _s21_makeEnemy = makeEnemy;
makeEnemy = function (typeId, x, y) {
  var e = _s21_makeEnemy(typeId, x, y);
  var swift = roomCurse === "frenzy" || (typeof dailyMut === "function" && dailyMut("swift"));
  if (swift && !e.def.boss && !e.def.ship) {
    var d = Object.create(e.def), k = roomCurse === "frenzy" ? 1.3 : 1.25;
    ["speed", "chargeSpeed", "pounceSpeed", "hopSpeed", "swoopSpeed"].forEach(function (p) { if (e.def[p]) d[p] = e.def[p] * k; });
    e.def = d;
  }
  return e;
};
var _s21_dropFor = dropFor;
dropFor = function (e) {
  var famine = roomCurse === "famine" || (typeof dailyMut === "function" && dailyMut("vampire"));
  if (!famine) { _s21_dropFor(e); return; }
  var n = pickups.length;
  _s21_dropFor(e);
  for (var i = pickups.length - 1; i >= n; i--) if (pickups[i].type === "health") pickups.splice(i, 1);
};
var _s21_damagePlayer = damagePlayer;
damagePlayer = function (amount) {
  if (roomCurse === "brittle") amount *= 1.25;
  return _s21_damagePlayer(amount);
};
var _s21_buildWaveQueue = buildWaveQueue;
buildWaveQueue = function (i) {
  var q = _s21_buildWaveQueue(i);
  if (roomCurse === "horde" && q.length) { q.push(q[0]); q.push(q[q.length - 2] || q[0]); }
  return q;
};
var _s21_goExitReady = goExitReady;
goExitReady = function () {
  if (roomCurse && (encounterType === "trap" || encounterType === "warroom") && gameState === "encounter") awardIf("cursed");
  _s21_goExitReady();
};

// ---------------------------------------------------------------------
// room logic: mimic + treasure chest + lockpicking
// ---------------------------------------------------------------------
var _s21_updateEncounterRoom = updateEncounterRoom;
updateEncounterRoom = function () {
  if (lockpick && gameState === "encounter") { updateLockpick(); if (chest) chest.t--; if (chest && chest.t <= 0) chestTimeout(); return; }
  _s21_updateEncounterRoom();
  if (gameState !== "encounter") return;
  if (doorEvent === "mimic" && !mimicDone) {
    var alive = enemies.some(function (e) { return e.type === "mimic" && !e.dead; });
    if (!alive && roomTicks > 40) {
      mimicDone = true;
      awardIf("mimic");
      vacuumOrbs();
      openUpgrade(1, function () { gameState = "encounter"; clearPointerInput(); goExitReady(); });
    }
  }
  if (chest) {
    if (chest.state === "locked") {
      chest.t--;
      if (chest.t <= 0) chestTimeout();
    } else if (chest.state === "open" && ++chest.end === 40) goExitReady();
  }
};
function chestNear() { return chest && chest.state === "locked" && Math.hypot(playerCenterX() - chest.x, playerCenterY() - chest.y) < 46; }
function chestTimeout() {
  lockpick = null;
  chest.state = "jammed";
  floatText(chest.x, chest.y - 30, "TOO SLOW - THE LOCK JAMS", "#ff8a7a", 12);
  playSfx("lock_fail");
  chest.end = 0;
  goExitReady();
}
function startLockpick() {
  lockpick = { pin: 0, pos: 0, dir: 1, speed: 0.022, zone: 0.25 + Math.random() * 0.5, zoneW: 0.14, shake: 0, flash: 0 };
  playSfx("lock_tick");
}
function updateLockpick() {
  var L = lockpick;
  L.pos += L.dir * L.speed;
  if (L.pos >= 1) { L.pos = 1; L.dir = -1; playSfx("lock_tick", { vol: 0.3, gap: 60 }); }
  if (L.pos <= 0) { L.pos = 0; L.dir = 1; playSfx("lock_tick", { vol: 0.3, gap: 60 }); }
  if (L.shake > 0) L.shake--;
  if (L.flash > 0) L.flash--;
}
function lockpickPress() {
  var L = lockpick;
  if (!L) return;
  if (Math.abs(L.pos - L.zone) <= L.zoneW / 2) {
    L.pin++; L.flash = 10; playSfx("lock_set");
    if (L.pin >= 3) { openChest(); return; }
    L.zone = 0.15 + Math.random() * 0.7; L.zoneW = Math.max(0.08, L.zoneW - 0.025); L.speed += 0.006;
  } else {
    L.shake = 10; chest.misses++; chest.t = Math.max(1, chest.t - 30); playSfx("lock_fail");
  }
}
function openChest() {
  lockpick = null;
  chest.state = "open"; chest.end = 0;
  playSfx("chest_open");
  bumpStat("chests", 1);
  if (chest.misses === 0) awardIf("lockpick");
  var xpTotal = (60 + 25 * level) * levelXpMult();
  for (var i = 0; i < 12; i++) {
    var a = Math.random() * TWO_PI, sp = 2 + Math.random() * 3;
    orbs.push({ x: chest.x, y: chest.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, val: xpTotal / 12 * xpMultNow(), ttl: 400, age: 0, vac: false });
  }
  pickups.push({ x: chest.x - 30, y: chest.y + 26, type: "gadget", ttl: 0, special: false, value: 0 });
  pickups.push({ x: chest.x + 30, y: chest.y + 26, type: "ammo", ttl: 0, special: false, value: PICKUP_VALUES.ammo });
  pickups.push({ x: chest.x, y: chest.y + 40, type: "armor", ttl: 0, special: false, value: PICKUP_VALUES.armor });
  for (var c = 0; c < 6; c++) setTimeout(function () { playSfx("coin", { vol: 0.5, gap: 0 }); }, c * 70);
  addSparks(chest.x, chest.y, "#ffe08a", 24);
}

// attack next to the chest picks the lock instead of swinging
var _s21_useWeapon = useWeapon;
useWeapon = function () {
  if (lockpick) { lockpickPress(); return; }
  if (chestNear()) { startLockpick(); return; }
  _s21_useWeapon();
};

var chestImgs = {};
function drawChestRoom() {
  if (!chest) return;
  var im = gadgetImg(chest.state === "open" ? "fx3/chest_open.png" : "fx3/chest_closed.png");
  ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(chest.x, chest.y + 16, 22, 6, 0, 0, TWO_PI); ctx.fill(); ctx.restore();
  if (chest.state === "locked") {
    ctx.save(); ctx.globalAlpha = 0.25 + 0.2 * Math.sin(animClock * 0.2); ctx.fillStyle = "#ffd35a";
    ctx.beginPath(); ctx.arc(chest.x, chest.y, 30, 0, TWO_PI); ctx.fill(); ctx.restore();
  }
  if (imgReady(im)) ctx.drawImage(im, chest.x - 22, chest.y - 20, 44, 40);
  if (chestNear() && !lockpick) labelText("ATTACK TO PICK THE LOCK", chest.x, chest.y - 30, 10, "#ffe08a");
}
function drawLockpick() {
  if (!lockpick) return;
  var L = lockpick, w = 300, h = 96, x = CANVAS_W / 2 - w / 2 + (L.shake ? (Math.random() - 0.5) * 8 : 0), y = 170;
  ctx.save();
  ctx.fillStyle = "rgba(6,8,12,0.9)"; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = "#ffd35a"; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  labelText("LOCKPICK  -  PIN " + Math.min(3, L.pin + 1) + " / 3", x + 14, y + 20, 12, "#ffd35a", "left");
  labelText(fmtTime(Math.max(0, chest.t)), x + w - 14, y + 20, 12, chest.t < 120 ? "#ff8a7a" : "#c8ccd4", "right");
  var bx = x + 20, by = y + 40, bw = w - 40, bh = 16;
  ctx.fillStyle = "rgba(255,255,255,0.08)"; roundRect(ctx, bx, by, bw, bh, 8); ctx.fill();
  ctx.fillStyle = L.flash ? "rgba(140,255,170,0.85)" : "rgba(255,211,90,0.75)";
  roundRect(ctx, bx + bw * (L.zone - L.zoneW / 2), by, bw * L.zoneW, bh, 6); ctx.fill();
  var px = bx + bw * L.pos;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(px - 2, by - 5, 4, bh + 10);
  for (var p = 0; p < 3; p++) {
    ctx.fillStyle = p < L.pin ? "#8ae0b0" : "rgba(255,255,255,0.2)";
    ctx.beginPath(); ctx.arc(x + w / 2 + (p - 1) * 18, y + 76, 5, 0, TWO_PI); ctx.fill();
  }
  labelText("Attack when the pick is in the bright zone", x + w / 2, y + h + 14, 11, "#c8ccd4");
  ctx.restore();
}

var _s21_objectiveText = objectiveText;
objectiveText = function () {
  if (gameState === "encounter" && chest && chest.state === "locked") return "TREASURE ROOM  -  " + fmtTime(Math.max(0, chest.t));
  if (gameState === "encounter" && doorEvent === "mimic" && !mimicDone) return "MIMIC!  DEFEAT IT";
  if (gameState === "encounter" && rangeRun) return "TARGET RANGE  -  " + fmtTime(Math.max(0, rangeRun.t)) + "  -  SCORE " + rangeRun.score;
  return _s21_objectiveText();
};

var _s21_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  _s21_drawEncounterScene();
  if (gameState === "encounter" || gameState === "exitReady") { drawChestRoom(); drawRangeTargets(); }
  drawLockpick();
};

// ---------------------------------------------------------------------
// TARGET RANGE
// ---------------------------------------------------------------------
var rangeRun = null;      // { t, score, targets, spawnT, hits, done }
function startRange() {
  transition(function () {
    if (typeof freshRun === "function") freshRun();
    gameMode = "range";
    level = 1;
    playerHealth = maxHealth; resetPlayerStatus(); resetWeapons();
    rangeRun = { t: RANGE.time, score: 0, targets: [], spawnT: 10, hits: 0, done: false };
    startSandboxEncounter(LEVELS[0].arenas.powerup);
    ammo.pistol.reserve = 999;
    if (typeof showTitleCard === "function") showTitleCard("TRAINING GROUND", "TARGET RANGE", "training");
    playSfx("daily_start");
  });
}
function rangeSpawn() {
  var r = Math.random(), kind = r < 0.14 ? "gold" : r < 0.3 ? "bomb" : "wood";
  var p = freePoint(90, 0);
  rangeRun.targets.push({ x: p[0], y: p[1], kind: kind, t: 0, life: kind === "gold" ? 48 : kind === "bomb" ? 110 : 90, r: kind === "gold" ? 11 : 15, hit: false });
  playSfx("target_pop", { x: p[0], vol: 0.5 });
}
function rangeHit(tg) {
  if (tg.hit) return;
  tg.hit = true; tg.t = tg.life - 10;
  if (tg.kind === "bomb") { rangeRun.score = Math.max(0, rangeRun.score + RANGE.bomb); spawnExplosion(tg.x, tg.y, 50); playSfx("bomb_hit", { x: tg.x }); floatText(tg.x, tg.y - 20, String(RANGE.bomb), "#ff6b5b", 13); }
  else { var v = tg.kind === "gold" ? RANGE.gold : RANGE.target; rangeRun.score += v; rangeRun.hits++; playSfx("target_hit", { x: tg.x, rate: tg.kind === "gold" ? 1.3 : 1 }); floatText(tg.x, tg.y - 20, "+" + v, tg.kind === "gold" ? "#ffd35a" : "#ffffff", 13); addSparks(tg.x, tg.y, tg.kind === "gold" ? "#ffd35a" : "#e8d0a0", 8); }
}
function updateRange() {
  var R = rangeRun;
  if (!R || R.done) return;
  R.t--;
  if (--R.spawnT <= 0 && R.targets.length < 6) { rangeSpawn(); R.spawnT = 14 + Math.floor(Math.random() * 16); }
  for (var i = R.targets.length - 1; i >= 0; i--) {
    var tg = R.targets[i];
    tg.t++;
    if (!tg.hit) {
      for (var b = bullets.length - 1; b >= 0; b--) {
        if (Math.hypot(bullets[b].x - tg.x, bullets[b].y - (tg.y - 14)) < tg.r + 3) { bullets.splice(b, 1); rangeHit(tg); break; }
      }
    }
    if (tg.t > tg.life) R.targets.splice(i, 1);
  }
  if (R.t <= 0) {
    R.done = true;
    var best = Math.max(profile.stats.rangeBest || 0, R.score);
    var newBest = R.score > (profile.stats.rangeBest || 0);
    profile.stats.rangeBest = best;
    if (typeof profileChanged === "function") profileChanged();
    if (R.score >= RANGE.goal) awardIf("range");
    floatText(320, 240, (newBest ? "NEW BEST! " : "") + "SCORE " + R.score, "#ffd35a", 18);
    R.targets = [];
    goExitReady();
  }
}
// blade swings hit targets too
var _s21_performSwing = performSwing;
performSwing = function (mult, mirrored) {
  _s21_performSwing(mult, mirrored);
  if (!rangeRun || rangeRun.done) return;
  var px = playerCenterX(), py = playerCenterY();
  for (var i = 0; i < rangeRun.targets.length; i++) {
    var tg = rangeRun.targets[i], dx = tg.x - px, dy = tg.y - 14 - py, d = Math.hypot(dx, dy);
    if (d < bladeReach() + tg.r && Math.abs(angleDiff(Math.atan2(dy, dx), aimAngle)) <= bladeArc()) rangeHit(tg);
  }
};
function drawRangeTargets() {
  if (!rangeRun) return;
  for (var i = 0; i < rangeRun.targets.length; i++) {
    var tg = rangeRun.targets[i], pop = Math.min(1, tg.t / 6), fade = tg.t > tg.life - 10 ? (tg.life - tg.t) / 10 : 1;
    ctx.save(); ctx.globalAlpha = Math.max(0, fade);
    ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(tg.x, tg.y + 4, 10, 4, 0, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = "#5a4630"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tg.x, tg.y + 2); ctx.lineTo(tg.x, tg.y - 10 * pop); ctx.stroke();
    var cy = tg.y - 14 * pop, r = tg.r * pop;
    if (tg.kind === "bomb") {
      ctx.fillStyle = "#b8352c"; ctx.beginPath(); ctx.arc(tg.x, cy, r, 0, TWO_PI); ctx.fill();
      ctx.fillStyle = "#1b1b1b"; ctx.font = ufont(Math.max(6, r), 800); ctx.textAlign = "center"; ctx.fillText("X", tg.x, cy + r * 0.35);
    } else {
      var cols = tg.kind === "gold" ? ["#ffd35a", "#b8860b", "#fff3b0"] : ["#f2efe6", "#c0392b", "#f2efe6"];
      for (var k = 0; k < 3; k++) { ctx.fillStyle = cols[k]; ctx.beginPath(); ctx.arc(tg.x, cy, r * (1 - k * 0.33), 0, TWO_PI); ctx.fill(); }
    }
    ctx.restore();
  }
}
var _s21_updateEncounterRoom2 = updateEncounterRoom;
updateEncounterRoom = function () {
  _s21_updateEncounterRoom2();
  if (gameMode === "range" && gameState === "encounter") updateRange();
};
var _s21_advanceRoom = advanceRoom;
advanceRoom = function () {
  if (gameMode === "range") { rangeRun = null; if (typeof endTraining === "function") endTraining("training"); return; }
  _s21_advanceRoom();
};

// controller: A also picks locks (attack is RT; A is natural in a minigame)
var _gpLock = false;
PRE_FRAME.push(function () {
  if (!lockpick || typeof readPad !== "function") return;
  var g = readPad(); if (!g) return;
  var a = btnDown(g, 0);
  if (a && !_gpLock) lockpickPress();
  _gpLock = a;
});
