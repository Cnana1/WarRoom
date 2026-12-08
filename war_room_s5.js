// =====================================================================
// WAR ROOM - STEP 5: power-up altars (pick 1 of 3) + trap-room key
//            + per-level arenas / trap waves.
// Loaded after war_room.js. Every function below wraps or replaces the
// Step 4 version, so Steps 1-4 behaviour stays the base.
// =====================================================================

function levelCfg() {
  if (gameMode === "survival") return null;
  return LEVELS[Math.min(level, LEVELS_TOTAL) - 1] || null;
}

// cheap hook so Step 10 can count things without Step 5 depending on it
function bumpStat(k, n) { if (typeof profileBump === "function") profileBump(k, n === undefined ? 1 : n); }
function awardIf(id) { if (typeof awardTrophy === "function") awardTrophy(id); }

// --- each level has its own arenas ------------------------------------
var _s5_startEncounter = startEncounter;
startEncounter = function (type) {
  var cfg = levelCfg();
  if (cfg && cfg.arenas) {
    LEVEL_ARENAS.powerup = cfg.arenas.powerup;
    LEVEL_ARENAS.trap = cfg.arenas.trap;
    LEVEL_ARENAS.warroom = cfg.arenas.warroom;
  }
  altars = []; roomKey = null; trapCleared = false;
  _s5_startEncounter(type);
};

// --- each level has its own trap waves --------------------------------
buildWaveQueue = function (i) {
  var cfg = levelCfg();
  var W = (cfg && cfg.waves) ? cfg.waves : TRAP_WAVES;
  return shuffleArray(W[Math.min(i, W.length - 1)].slice());
};

// The key hunt takes longer than the old 3 waves: widen the speed-bonus par.
TALLY.speed.parTrap = 2400;

// ---------------------------------------------------------------------
// ALTARS
// ---------------------------------------------------------------------
var altars = [];
var altarClaimed = null;

function weightedPick(list) {
  var tot = 0, i;
  for (i = 0; i < list.length; i++) tot += list[i].w || 1;
  var r = Math.random() * tot;
  for (i = 0; i < list.length; i++) { r -= list[i].w || 1; if (r <= 0) return list[i]; }
  return list[list.length - 1];
}

function rollAltarChoices() {
  var out = [], i;
  var perkPool = [];
  for (i = 0; i < PERKS.length; i++) if (perkRank(PERKS[i].id) < PERK_MAX_RANK) perkPool.push(PERKS[i]);
  if (perkPool.length && Math.random() < ALTAR.perkChance) {
    var p = perkPool[Math.floor(Math.random() * perkPool.length)];
    out.push({ kind: "perk", id: p.id, name: p.name + " +1", desc: p.per + " (permanent)", color: "#f2c94c" });
  }
  var boons = ALTAR.boons.slice();
  while (out.length < ALTAR.choices && boons.length) {
    var b = weightedPick(boons);
    boons.splice(boons.indexOf(b), 1);
    out.push({ kind: "boon", id: b.id, name: b.name, desc: b.desc, color: b.color });
  }
  return shuffleArray(out);
}

function altarSpots() {
  var spots = (currentArena && currentArena.itemSpots && currentArena.itemSpots.length >= 3)
    ? currentArena.itemSpots.slice() : [[140, 300], [320, 260], [500, 300]];
  spots.sort(function (a, b) { return a[0] - b[0]; });
  var n = spots.length;
  return [spots[0], spots[Math.floor(n / 2)], spots[n - 1]];
}

resetPowerup = function () {
  pickups = [];
  var spots = altarSpots(), ch = rollAltarChoices();
  altars = [];
  for (var i = 0; i < ch.length && i < spots.length; i++) altars.push({ x: spots[i][0], y: spots[i][1], c: ch[i], taken: false });
  altarClaimed = null;
  placePlayerAtStart();
};

function claimAltar(a) {
  if (a.taken) return;
  a.taken = true;
  altarClaimed = a;
  var c = a.c;
  if (c.kind === "perk") {
    perkRanks[c.id] = perkRank(c.id) + 1;
    recomputeStats();
  } else if (c.id === "heal") playerHealth = Math.min(maxHealth, playerHealth + Math.ceil(maxHealth * 0.4));
  else if (c.id === "armor") playerArmor += 30;
  else if (c.id === "ammo") { ammo.pistol.mag = stats.magSize; addAmmo("pistol", 24); }
  else if (c.id === "charge") { if (typeof addUltCharge === "function") addUltCharge(50); }
  else if (c.id === "xp") levelXp += 40;
  addSparks(a.x, a.y, c.color, 18);
  bumpStat("altars", 1);
  goExitReady();
}

updatePowerup = function () {
  movePlayer();
  var pcx = playerCenterX(), pcy = playerCenterY();
  for (var i = 0; i < altars.length; i++) {
    var a = altars[i];
    if (a.taken) continue;
    var dx = pcx - a.x, dy = pcy - a.y;
    if (dx * dx + dy * dy < 26 * 26) { claimAltar(a); return; }
  }
};

function boonImage(c) {
  if (c.kind === "perk") return perkImg(c.id);
  if (c.id === "heal") return imgPickup.health;
  if (c.id === "armor") return imgPickup.armor;
  if (c.id === "ammo") return imgPickup.ammo;
  if (c.id === "charge") return perkImg("ultCharge");
  return imgHud.xp;
}

var _s5_drawPickups = drawPickups;
drawPickups = function () {
  _s5_drawPickups();
  drawAltars();
  drawRoomKey();
};

function drawAltars() {
  var pcx = playerCenterX(), pcy = playerCenterY(), near = null;
  for (var i = 0; i < altars.length; i++) {
    var a = altars[i];
    var img = altarImg();
    var bob = Math.sin(animClock * 0.15 + i * 2) * 3;
    if (imgReady(img)) ctx.drawImage(img, a.x - 28, a.y - 26, 56, 56);
    if (!a.taken) {
      ctx.save();
      ctx.globalAlpha = 0.22 + 0.15 * Math.sin(animClock * 0.25 + i);
      ctx.fillStyle = a.c.color;
      ctx.beginPath(); ctx.arc(a.x, a.y - 14 + bob, 22, 0, TWO_PI); ctx.fill();
      ctx.restore();
      var ic = boonImage(a.c);
      if (imgReady(ic)) ctx.drawImage(ic, a.x - 15, a.y - 29 + bob, 30, 30);
      var dx = pcx - a.x, dy = pcy - a.y;
      if (dx * dx + dy * dy < 90 * 90) near = a;
    }
  }
  if (near) {   // tooltip for the altar you are standing near
    var w = 220, h = 54, x = Math.max(6, Math.min(CANVAS_W - w - 6, near.x - w / 2)), y = Math.max(130, near.y - 98);
    drawPanel(x, y, w, h, 8);
    ctx.textAlign = "center"; ctx.fillStyle = near.c.color; ctx.font = "bold 13px Arial";
    ctx.fillText(near.c.name, x + w / 2, y + 20);
    ctx.fillStyle = "#c8ccd4"; ctx.font = "11px Arial";
    wrapText(near.c.desc, x + w / 2, y + 36, w - 16, 13);
  }
}

var _altarImg = null;
function altarImg() { if (!_altarImg) _altarImg = loadImg("fx2/altar.png"); return _altarImg; }

// ---------------------------------------------------------------------
// TRAP-ROOM KEY: hidden at one of the arena's key spots; survive the waves
// AND find it. A radar shows how warm you are.
// ---------------------------------------------------------------------
var roomKey = null;
var trapCleared = false;
var _keyImg = null;
function keyImg() { if (!_keyImg) _keyImg = loadImg("fx2/key.png"); return _keyImg; }

var _s5_resetTrap = resetTrap;
resetTrap = function () {
  _s5_resetTrap();
  trapCleared = false;
  var spots = (currentArena && currentArena.keySpots && currentArena.keySpots.length) ? currentArena.keySpots : null;
  roomKey = null;
  if (!spots) return;
  var far = [], pcx = playerCenterX(), pcy = playerCenterY();
  for (var i = 0; i < spots.length; i++) {
    var dx = spots[i][0] - pcx, dy = spots[i][1] - pcy;
    if (Math.sqrt(dx * dx + dy * dy) > 150) far.push(spots[i]);
  }
  var list = far.length ? far : spots;
  var s = list[Math.floor(Math.random() * list.length)];
  roomKey = { x: s[0], y: s[1], found: false, spin: 0 };
};

// Clearing the last wave only opens the exit once the key is in hand.
var _s5_goExitReady = goExitReady;
goExitReady = function () {
  if (encounterType === "trap" && roomKey && !roomKey.found) { trapCleared = true; return; }
  _s5_goExitReady();
};

var _s5_updateTrap = updateTrap;
updateTrap = function () {
  _s5_updateTrap();
  if (gameState !== "encounter" || !roomKey) return;
  roomKey.spin++;
  if (!roomKey.found) {
    var dx = playerCenterX() - roomKey.x, dy = playerCenterY() - roomKey.y;
    if (dx * dx + dy * dy < KEYROOM.pickRange * KEYROOM.pickRange + 200) {
      roomKey.found = true;
      addSparks(roomKey.x, roomKey.y, "#ffd75a", 16);
      bumpStat("keys", 1);
    }
  }
  if (roomKey.found && trapCleared) _s5_goExitReady();
};

function keyWarmth() {
  if (!roomKey || roomKey.found) return 1;
  var dx = playerCenterX() - roomKey.x, dy = playerCenterY() - roomKey.y;
  return Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / KEYROOM.radarRange);
}

function warmthLabel(w) {
  return w > 0.85 ? "BURNING!" : w > 0.65 ? "Hot" : w > 0.45 ? "Warm" : w > 0.25 ? "Cool" : "Freezing";
}

function drawRoomKey() {
  if (!roomKey || roomKey.found) return;
  var dx = playerCenterX() - roomKey.x, dy = playerCenterY() - roomKey.y;
  var d = Math.sqrt(dx * dx + dy * dy);
  if (d > KEYROOM.revealRange) {                 // hidden: only a faint shimmer when you are close-ish
    if (d < KEYROOM.revealRange * 1.7 && Math.floor(animClock / 5) % 3 === 0) {
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = "#ffd75a";
      ctx.beginPath(); ctx.arc(roomKey.x, roomKey.y, 3, 0, TWO_PI); ctx.fill(); ctx.restore();
    }
    return;
  }
  var a = 1 - d / KEYROOM.revealRange * 0.6, bob = Math.sin(animClock * 0.2) * 2;
  ctx.save();
  ctx.globalAlpha = 0.3 * a;
  ctx.fillStyle = "#ffd75a";
  ctx.beginPath(); ctx.arc(roomKey.x, roomKey.y + bob, 18, 0, TWO_PI); ctx.fill();
  ctx.globalAlpha = Math.min(1, a + 0.2);
  var im = keyImg();
  if (imgReady(im)) ctx.drawImage(im, roomKey.x - 14, roomKey.y - 14 + bob, 28, 28);
  ctx.restore();
}

function drawKeyRadar() {
  if (!roomKey) return;
  var x = CANVAS_W / 2 - 110, y = 154, w = 220, h = 26;
  drawPanel(x, y, w, h, 8);
  var im = keyImg();
  if (imgReady(im)) ctx.drawImage(im, x + 6, y + 1, 24, 24);
  if (roomKey.found) {
    ctx.textAlign = "left"; ctx.fillStyle = "#ffd75a"; ctx.font = "bold 12px Arial";
    ctx.fillText(trapCleared ? "Key in hand - exit unlocked!" : "Key found! Survive the waves.", x + 36, y + 17);
    return;
  }
  var wm = keyWarmth();
  var r = Math.round(60 + 195 * wm), b = Math.round(255 - 205 * wm);
  ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(x + 36, y + 14, w - 46, 6);
  ctx.fillStyle = "rgb(" + r + "," + Math.round(120 - 60 * wm) + "," + b + ")"; ctx.fillRect(x + 36, y + 14, (w - 46) * wm, 6);
  ctx.textAlign = "left"; ctx.fillStyle = "#e0e0e0"; ctx.font = "bold 10px Arial";
  ctx.fillText("KEY RADAR  " + warmthLabel(wm), x + 36, y + 11);
}

var _s5_drawTrapOverlay = drawTrapOverlay;
drawTrapOverlay = function () {
  _s5_drawTrapOverlay();
  drawKeyRadar();
  if (trapCleared && roomKey && !roomKey.found) {
    ctx.save();
    ctx.textAlign = "center"; ctx.font = "bold 20px Arial";
    ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, 196, CANVAS_W, 34);
    ctx.fillStyle = "#ffd75a";
    ctx.fillText("Waves cleared! Find the hidden key to unlock the exit.", CANVAS_W / 2, 220);
    ctx.restore();
  }
};

// small text patch for the power-up headline
var _s5_headlineText = headlineText;
headlineText = function (text, color) {
  if (text.indexOf("Power-Up Door") === 0) text = "Power-Up Door - claim ONE altar boon (walk onto it)";
  _s5_headlineText(text, color);
};
