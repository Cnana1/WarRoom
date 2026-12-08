// =====================================================================
// WAR ROOM - STEP 26: FIXES + CHANGES (Phase 1)
//   Bugs:  key-hunt exit loop (voice spam, per-frame cleanup, early trophy),
//          Target Range targets leaking into other modes, door-hall clue
//          covering the level line, crash when a strike kills you.
//   Changes: harder early game, Rook double-dash, half heal between levels,
//          armor cap, fewer late health drops, earlier elites; 20 s lockpick
//          with no mistakes; manual reload + dry-fire click; grenade throw
//          animation; F (A) interact and no attacks in power-up rooms
//          (fullscreen moves to F11); hardcore mode; 3 retry tokens per run
//          (a retry costs your latest perk rank); key-hunt timer with hunter
//          waves; cursed doors hidden until you walk in; 6 ultimates; text
//          clean-up (pause line, redundant banners), button labels that fit,
//          infinite grenades + clear level highlight in practice.
// =====================================================================

// ---------------------------------------------------------------------
// TEXT: replacements / redundant lines removed (one place for all of it)
// ---------------------------------------------------------------------
var TEXT_SWAP = { "Esc / P resumes": "Press Esc or P to resume" };
function textHidden(t) {
  if (typeof t !== "string") return false;
  // the tally already pops a trophy toast
  if (t.indexOf("  •  trophy earned") > 0) return false;
  // the door-hall headline + level line repeat the title card while it is up
  if ((gameState === "doors" || gameState === "revealing") && hudFx && hudFx.titleCard &&
      (t === "CHOOSE A DOOR" || t === "SHUFFLING..." || /^LEVEL \d+  -  /.test(t) || /^DAILY \d\/\d  -  LEVEL/.test(t))) return true;
  // main-menu controls line duplicates the help bar under the game
  if (t.indexOf("WASD move  •  mouse aim") === 0 && gameState === "menu") {
    var bar = typeof document !== "undefined" && document.getElementById && document.getElementById("bar");
    if (bar && bar.style && bar.style.display !== "none") return true;
  }
  return false;
}
function installTextFilter() {
  if (!ctx || ctx._s26Text) return;
  ctx._s26Text = true;
  ctx.fillText = function (t, x, y, mw) {
    if (textHidden(t)) return;
    if (typeof t === "string") {
      if (TEXT_SWAP[t]) t = TEXT_SWAP[t];
      else if (t.indexOf("  •  trophy earned") > 0) t = t.replace("  •  trophy earned", "");
    }
    var P = (typeof CanvasRenderingContext2D !== "undefined") ? CanvasRenderingContext2D.prototype.fillText : null;
    var f = P || ctx.__proto__.fillText;
    return mw === undefined ? f.call(this, t, x, y) : f.call(this, t, x, y, mw);
  };
}
PRE_FRAME.push(installTextFilter);
// the wave banner repeated the objective bar ("WAVE 1/3") - removed
waveBanner = function () {};

// button labels always fit their button
var _s26_drawMenuButton = drawMenuButton;
drawMenuButton = function (label, x, y, w, h, onClick, color, border, disabled) {
  if (typeof label === "string" && label.indexOf("Restart Level") === 0 && gameMode === "campaign") {
    if (run26.hardcore || run26.tokens <= 0) return;               // no retries left
    label = "Restart Level " + clampLevel() + "  (1 token)";
  }
  var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
  ctx.fillText = function (t, tx, ty, mw) { return f.call(ctx, t, tx, ty, mw === undefined ? Math.max(10, w - 12) : Math.min(mw, w - 12)); };
  try { return _s26_drawMenuButton(label, x, y, w, h, onClick, color, border, disabled); }
  finally { if (own) ctx.fillText = f; else delete ctx.fillText; }
};

// ---------------------------------------------------------------------
// BUG: key hunt - the room-cleared step ran every frame
// ---------------------------------------------------------------------
var KEYHUNT = { first: 900, again: 600 };          // ticks: first timer, then each hunter wave
var keyHunt = null;
function keyHuntTime() { return Math.max(500, KEYHUNT.first - 40 * (clampLevel() - 1)); }
var _s26_goExitReady = goExitReady;
goExitReady = function () {
  if (encounterType === "trap" && typeof roomKey !== "undefined" && roomKey && !roomKey.found && gameState === "encounter") {
    if (!trapCleared) { trapCleared = true; if (gameMode !== "tutorial") keyHunt = { t: keyHuntTime(), waves: 0, max: keyHuntTime() }; }
    return;                                                     // nothing else until the key is in hand
  }
  keyHunt = null;
  _s26_goExitReady();
};
var _s26_updateTrap = updateTrap;
updateTrap = function () {
  // pick the key up here so the WHOLE exit chain runs (door, audio, effects)
  if (gameState === "encounter" && roomKey && !roomKey.found && trapCleared) {
    var dx = playerCenterX() - roomKey.x, dy = playerCenterY() - roomKey.y;
    if (dx * dx + dy * dy < KEYROOM.pickRange * KEYROOM.pickRange + 200) {
      roomKey.found = true;
      addSparks(roomKey.x, roomKey.y, "#ffd75a", 16);
      bumpStat("keys", 1);
      if (keyHunt && keyHunt.waves === 0 && gameMode !== "practice") awardIf("clock");
      goExitReady();
      return;
    }
  }
  _s26_updateTrap();
  if (keyHunt && gameState === "encounter" && !paused) {
    keyHunt.t--;
    if (keyHunt.t <= 0) spawnHunterWave();
  }
};
function spawnHunterWave() {
  keyHunt.waves++;
  keyHunt.t = KEYHUNT.again; keyHunt.max = KEYHUNT.again;
  var L = LEVELS[clampLevel() - 1], pool = (L.waves && L.waves[L.waves.length - 1]) || ["grunt"];
  if (isSpace && isSpace()) pool = ["drone", "gunship"];
  var n = 2 + Math.floor(clampLevel() / 2);
  for (var i = 0; i < n; i++) {
    var t = pool[Math.floor(Math.random() * pool.length)];
    if (ENEMY_TYPES[t] && ENEMY_TYPES[t].boss) t = pool[0];
    var p = spawnPointFor(t), e = makeEnemy(t, p[0], p[1]);
    if (i === 0 && typeof makeElite === "function" && !e.elite) makeElite(e, ELITE_KEYS[Math.floor(Math.random() * ELITE_KEYS.length)]);
  }
  playSfx("alarm");
  if (typeof showTitleCard === "function") showTitleCard("TOO SLOW", "HUNTERS INBOUND", themeId());
}
var _s26_objectiveText = objectiveText;
objectiveText = function () {
  var t = _s26_objectiveText();
  if (keyHunt && gameState === "encounter" && t && t.indexOf("KEY") >= 0) t += "  -  " + fmtTime(Math.max(0, keyHunt.t));
  return t;
};
var _s26_startEncounter = startEncounter;
startEncounter = function (type) { keyHunt = null; _s26_startEncounter(type); };

// ---------------------------------------------------------------------
// BUG: range targets followed you into other modes
// ---------------------------------------------------------------------
PRE_FRAME.push(function () { if (typeof rangeRun !== "undefined" && rangeRun && gameMode !== "range") rangeRun = null; });

// ---------------------------------------------------------------------
// BUG: a strike that killed you cleared the list mid-loop (frame error)
// ---------------------------------------------------------------------
var _s26_inWorldFx = false, _s26_resetPending = false;
var _s26_resetWorldFx = resetWorldFx;
resetWorldFx = function () { if (_s26_inWorldFx) { _s26_resetPending = true; return; } _s26_resetWorldFx(); };
var _s26_updateWorldFx = updateWorldFx;
updateWorldFx = function () {
  _s26_inWorldFx = true;
  try { _s26_updateWorldFx(); }
  finally { _s26_inWorldFx = false; if (_s26_resetPending) { _s26_resetPending = false; _s26_resetWorldFx(); } }
};

// ---------------------------------------------------------------------
// DIFFICULTY
// ---------------------------------------------------------------------
var EARLY_TUNE = { 1: [1.3, 1.35], 2: [1.15, 1.2], 3: [0.92, 0.9], 4: [1.05, 1.1] };   // [hp, dmg]
var _s26_levelHpMult = levelHpMult;
levelHpMult = function () {
  var m = _s26_levelHpMult();
  if (gameMode === "campaign" || gameMode === "daily") { var k = EARLY_TUNE[clampLevel()]; if (k) m *= k[0]; }
  return m;
};
var _s26_levelDmgMult = levelDmgMult;
levelDmgMult = function () {
  var m = _s26_levelDmgMult();
  if (gameMode === "campaign" || gameMode === "daily") { var k = EARLY_TUNE[clampLevel()]; if (k) m *= k[1]; }
  return m;
};
LEVELS[0].waves[1].push("grunt");
LEVELS[0].waves[2].push("spitter", "grunt");
ENEMY_TYPES.rook.hp = 240;
ELITE.base = 0.06; ELITE.perLevel = 0.02;
// Rook phase 2: two dashes back to back
var _s26_updateRook = updateRook;
updateRook = function (e, dx, dy, dist) {
  var was = e.state;
  _s26_updateRook(e, dx, dy, dist);
  if (e.hp <= e.maxHp * 0.5 && was === "dash" && e.state === "recover" && !e.doubleDash) { e.doubleDash = true; e.state = "telegraph"; e.timer = 9; }
  else if (e.state === "circle") e.doubleDash = false;
};
// half heal between levels instead of a full one
var _s26_healCarry = null;
var _s26_beginTally = beginTally;
beginTally = function () { _s26_healCarry = playerHealth; _s26_beginTally(); };
PRE_FRAME.push(function () {
  if (_s26_healCarry !== null && gameState === "doors" && roomStage === 1 && (gameMode === "campaign" || gameMode === "daily")) {
    playerHealth = Math.min(maxHealth, Math.max(1, _s26_healCarry) + maxHealth * 0.5);
    _s26_healCarry = null;
  }
  if (gameState === "menu" && !paused) _s26_healCarry = null;
  var cap = 60 + (stats.startArmor || 0);
  if (playerArmor > cap) playerArmor = cap;
});
// fewer health drops in later levels
var _s26_dropFor = dropFor;
dropFor = function (e) {
  var n = pickups.length;
  _s26_dropFor(e);
  var cut = Math.min(0.45, 0.1 * (clampLevel() - 2));
  if (cut > 0 && pickups.length > n && pickups[pickups.length - 1].type === "health" && Math.random() < cut) pickups.pop();
};

// ---------------------------------------------------------------------
// LOCKPICK: 20 seconds, one miss and the pick snaps
// ---------------------------------------------------------------------
DOOR_EVENTS.treasureTime = 400;
lockpickPress = function () {
  var L = lockpick;
  if (!L) return;
  if (Math.abs(L.pos - L.zone) <= L.zoneW / 2) {
    L.pin++; L.flash = 10; playSfx("lock_set");
    if (L.pin >= 3) { openChest(); return; }
    L.zone = 0.15 + Math.random() * 0.7; L.zoneW = Math.max(0.08, L.zoneW - 0.025); L.speed += 0.006;
  } else {
    chest.misses++;
    lockpick = null;
    chest.state = "jammed"; chest.end = 0;
    floatText(chest.x, chest.y - 34, "THE PICK SNAPS", "#ff8a7a", 13);
    playSfx("lock_fail");
    goExitReady();
  }
};
// the chest prompt sits above everything and fades out
drawChestRoom = function () {
  if (!chest) return;
  var im = gadgetImg(chest.state === "open" ? "fx3/chest_open.png" : "fx3/chest_closed.png");
  ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(chest.x, chest.y + 16, 22, 6, 0, 0, TWO_PI); ctx.fill(); ctx.restore();
  if (chest.state === "locked") {
    ctx.save(); ctx.globalAlpha = 0.25 + 0.2 * Math.sin(animClock * 0.2); ctx.fillStyle = "#ffd35a";
    ctx.beginPath(); ctx.arc(chest.x, chest.y, 30, 0, TWO_PI); ctx.fill(); ctx.restore();
  }
  if (imgReady(im)) ctx.drawImage(im, chest.x - 22, chest.y - 20, 44, 40);
};
DOOR_EVENTS.lockpickHelp = "Press F (A) when the pick is in the bright zone - one miss and it snaps";

// ---------------------------------------------------------------------
// RELOAD: manual only; an empty gun clicks
// ---------------------------------------------------------------------
var dryHintAt = -9999;
fireBullet = function () {
  var a = ammo.pistol;
  a.mag--;
  fireCooldown += stats.pistolCd;
  shootAnimTimer = SHOOT_ANIM_TICKS;
  fireVolley(1);
  var dt = perkRank("doubleTap");
  if (dt > 0) echoShots.push({ t: 3, mult: [0.5, 0.75, 1.0][dt - 1] });
};
function gunSlotActive() { return inventory[currentSlot] === "pistol"; }

// ---------------------------------------------------------------------
// ATTACK RULES: power-up rooms are for claiming, not fighting
// ---------------------------------------------------------------------
function attacksBlocked() {
  if (gameState !== "encounter" || encounterType !== "powerup") return false;
  if (gameMode === "range" || gameMode === "practice") return false;
  if (typeof lockpick !== "undefined" && lockpick) return false;
  for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) return false;   // mimic fights are allowed
  return true;
}
var blockHintAt = -9999;
function blockedHint() {
  if (animClock - blockHintAt < 60) return;
  blockHintAt = animClock;
  floatText(playerCenterX(), PlayerY - 18, "No fighting here", "#c8ccd4", 11);
}
var _s26_useWeapon = useWeapon;
useWeapon = function () {
  if (attacksBlocked()) { blockedHint(); return; }
  if (typeof lockpick !== "undefined" && lockpick) { lockpickPress(); return; }
  if (gameState === "encounter" && !playerDead && gunSlotActive() && ammo.pistol.mag <= 0 && reloadTimer <= 0) {
    playSfx("dry_fire", { gap: 220 });
    if (animClock - dryHintAt > 70) { dryHintAt = animClock; floatText(playerCenterX(), PlayerY - 18, ammo.pistol.reserve > 0 ? "Empty - press R" : "Out of ammo", "#ff8a7a", 11); }
    return;
  }
  // the chest is opened with Interact now, not by attacking next to it
  if (typeof chestNear === "function" && chestNear()) return;
  _s26_useWeapon();
};
var _s26_useGadget = useGadget;
useGadget = function () {
  if (attacksBlocked()) { blockedHint(); return false; }
  var t = gadget.type, ok = _s26_useGadget();
  if (ok && t && GADGETS[t].kind !== "rocket") { throwAnimT = 8; shootAnimTimer = 0; }
  return ok;
};

// ---------------------------------------------------------------------
// INTERACT (F / controller A)
// ---------------------------------------------------------------------
function interactTarget() {
  if (gameState !== "encounter") return null;
  if (typeof lockpick !== "undefined" && lockpick) return { label: "Set the pin", act: lockpickPress };
  if (typeof chestNear === "function" && chestNear()) return { label: "Pick the lock", act: startLockpick, x: chest.x, y: chest.y - 34 };
  return null;
}
function interact() { var t = interactTarget(); if (t) { t.act(); return true; } return false; }
function interactKeyLabel() { return (typeof padConnected === "function" && padConnected() && !mouseActive) ? "A" : "F"; }
var chestHintT = 0, promptRect26 = null;
if (typeof bubbleObstacles === "function") {
  var _s26_bubbleObstacles = bubbleObstacles;
  bubbleObstacles = function () { var o = _s26_bubbleObstacles(); if (promptRect26) o.push({ x: promptRect26.x - 4, y: promptRect26.y - 4, w: promptRect26.w + 8, h: promptRect26.h + 8 });
    if (typeof lockpick !== "undefined" && lockpick) o.push({ x: CANVAS_W / 2 - 160, y: 160, w: 320, h: 140 });   // lockpick panel + help line
    return o; };
}
function drawInteractPrompts() {
  promptRect26 = null;
  if (!(gameState === "encounter" || gameState === "exitReady")) return;
  // treasure-room hint: above the chest, on top of everything, fades after ~6 s
  if (chest && chest.state === "locked" && !lockpick) {
    var near = chestNear();
    chestHintT++;
    var a = near ? 1 : Math.max(0, 1 - Math.max(0, chestHintT - 100) / 20);
    if (a > 0) {
      var txt = near ? "[" + interactKeyLabel() + "]  Pick the lock" : "Treasure! Walk to the chest and press " + interactKeyLabel();
      ctx.save(); ctx.globalAlpha = a; ctx.font = ufont(11, 700);
      var w = ctx.measureText(txt).width + 18, x = Math.max(8, Math.min(CANVAS_W - 8 - w, chest.x - w / 2)), y = Math.max(100, chest.y - 62);
      ctx.fillStyle = "rgba(8,10,14,0.85)"; roundRect(ctx, x, y, w, 20, 10); ctx.fill();
      ctx.strokeStyle = "#ffd35a"; ctx.lineWidth = 1; roundRect(ctx, x, y, w, 20, 10); ctx.stroke();
      ctx.fillStyle = "#ffe08a"; ctx.textAlign = "center"; ctx.fillText(txt, x + w / 2, y + 14);
      ctx.restore();
      promptRect26 = { x: x, y: y, w: w, h: 20 };
    }
  } else chestHintT = 0;
}
var _s26_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () { drawInteractPrompts(); return _s26_drawPlayerHUD.apply(this, arguments); };
// lockpick help text names the right key
var _s26_drawLockpick = drawLockpick;
drawLockpick = function () {
  var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
  ctx.fillText = function (t) {
    var args = Array.prototype.slice.call(arguments);
    if (t === "Attack when the pick is in the bright zone") args[0] = "Press " + interactKeyLabel() + " in the bright zone - one miss and the pick snaps";
    return f.apply(ctx, args);
  };
  try { _s26_drawLockpick(); } finally { if (own) ctx.fillText = f; else delete ctx.fillText; }
};

// keyboard: F interacts, F11 toggles fullscreen
document.addEventListener("DOMContentLoaded", function () {
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && (event.target.tagName === "INPUT" || event.target.tagName === "BUTTON")) return prev(event);
    var c = event.code;
    if (c === "F11") { if (event.preventDefault) event.preventDefault(); if (!event.repeat) toggleFullscreen(); return; }
    if (c === "KeyF") { if (!event.repeat) interact(); return; }
    prev(event);
  };
});
// controller: A interacts inside a room
var _s26_padPrevA = false;
var _s26_pollPad = pollPad;
pollPad = function () {
  _s26_pollPad();
  var g = typeof readPad === "function" ? readPad() : null;
  if (!g) return;
  var a = btnDown(g, 0);
  if (a && !_s26_padPrevA && gameState === "encounter") interact();
  _s26_padPrevA = a;
};

// ---------------------------------------------------------------------
// GRENADE THROW ANIMATION (new throw_* sheets)
// ---------------------------------------------------------------------
var throwAnimT = 0;
ANIM_META.throw = { frames: 3, tpf: 2 };
PLAYER_ANIMS.throw = ["idle", "walk", "sprint", "throw"];
PRE_FRAME.push(function () { if (throwAnimT > 0 && !paused) throwAnimT--; });
function gadgetSlotActive() { return inventory[currentSlot] === "gadget"; }
var _s26_currentPlayerSheet = currentPlayerSheet;
currentPlayerSheet = function () {
  var s = _s26_currentPlayerSheet();
  if (!gadgetSlotActive() || !gadget.type || GADGETS[gadget.type].kind === "rocket") {
    if (throwAnimT > 0 && !playerDead) return "throw_throw";        // last grenade just left the hand
    return s;
  }
  if (playerDead || playerHurtTimer > 0) return s;
  if (throwAnimT > 0) return "throw_throw";
  if (playerSprinting) return "throw_sprint";
  if (playerMoving) return "throw_walk";
  return "throw_idle";
};
var _s26_drawPlayerSprite = drawPlayerSprite;
drawPlayerSprite = function (cx, cy, sheetOverride, dirOverride, charId, scale) {
  var sheet = sheetOverride || currentPlayerSheet();
  if (sheet.indexOf("throw_") !== 0) return _s26_drawPlayerSprite(cx, cy, sheetOverride, dirOverride, charId, scale);
  var dir = (dirOverride !== undefined && dirOverride !== null) ? dirOverride : angleToDir(aimAngle);
  var anim = sheet.substring(6), meta = ANIM_META[anim];
  var img = sheetImg("players", charId || settings.character, "throw", anim);
  if (!imgReady(img)) return _s26_drawPlayerSprite(cx, cy, "gun_" + (anim === "throw" ? "shoot" : anim), dirOverride, charId, scale);
  var start = 0, alpha = 1;
  if (!sheetOverride) {
    if (sheet !== playerAnimName) { playerAnimName = sheet; playerAnimStart = animClock; }
    start = anim === "throw" ? animClock - (8 - throwAnimT) : playerAnimStart;
    if (playerInvuln > 0 && !playerDead && Math.floor(animClock / 2) % 2 === 0) alpha = 0.45;
  }
  drawFrameRaw(img, frameFor(meta, start), dir, cx, cy, scale || SPRITE_SCALE, 0, alpha);
};

// ---------------------------------------------------------------------
// PRACTICE: infinite grenades, clear level highlight
// ---------------------------------------------------------------------
PRE_FRAME.push(function () {
  if (gameMode === "practice" && practice.ammo && gameState === "encounter") {
    if (!gadget.type) { gadget.type = "frag"; }
    gadget.charges = Math.max(gadget.charges, 3);
    syncGadgetSlot();
  }
});

// ---------------------------------------------------------------------
// RUN RULES: hardcore + retry tokens
// ---------------------------------------------------------------------
var run26 = { hardcore: false, tokens: 3, pendingHardcore: false };
var perkHistory = [], _perkSnap = {};
function snapPerks() { _perkSnap = {}; for (var k in perkRanks) _perkSnap[k] = perkRanks[k]; }
PRE_FRAME.push(function () {
  for (var k in perkRanks) if ((perkRanks[k] || 0) > (_perkSnap[k] || 0)) { for (var n = _perkSnap[k] || 0; n < perkRanks[k]; n++) perkHistory.push(k); }
  snapPerks();
});
var _s26_restartGame = restartGame;
restartGame = function () { _s26_restartGame(); perkHistory = []; snapPerks(); run26.tokens = 3; run26.hardcore = false; };
var _s26_startNewCampaign = startNewCampaign;
startNewCampaign = function () {
  var hc = run26.pendingHardcore;
  _s26_startNewCampaign();
  run26.hardcore = hc; run26.pendingHardcore = false; run26.tokens = hc ? 0 : 3;
  if (hc && typeof showTitleCard === "function") showTitleCard("HARDCORE", "ONE LIFE - NO RETRIES", "survival");
};
function startHardcore() { run26.pendingHardcore = true; menuPage = "main"; startMenuIntro(); }
function loseLatestPerk() {
  var id = perkHistory.pop();
  if (!id) return null;
  perkRanks[id] = Math.max(0, (perkRanks[id] || 0) - 1);
  if (!perkRanks[id]) delete perkRanks[id];
  snapPerks(); recomputeStats();
  var p = typeof perkDef === "function" ? perkDef(id) : null;
  return p ? p.name : id;
}
var _s26_retryLevel = retryLevel;
retryLevel = function () {
  if (gameMode === "campaign") {
    if (run26.hardcore || run26.tokens <= 0) { goMainMenuFromRun(); return; }
    run26.tokens--;
    var lost = loseLatestPerk();
    _s26_retryLevel();
    if (typeof showTitleCard === "function") showTitleCard("RETRY  -  " + run26.tokens + " TOKEN" + (run26.tokens === 1 ? "" : "S") + " LEFT", lost ? "LOST: " + lost.toUpperCase() : "LEVEL " + clampLevel(), "l" + clampLevel());
    return;
  }
  _s26_retryLevel();
};
var _s26_enterGhostRealm = enterGhostRealm;
enterGhostRealm = function (kind) {
  if (kind !== "campaign" || gameMode !== "campaign") return _s26_enterGhostRealm(kind);
  var doors, lines;
  if (run26.hardcore || run26.tokens <= 0) {
    var hc = run26.hardcore;
    doors = [{ x: 200, label: hc ? "NEW HARDCORE RUN" : "NEW RUN", sub: "start from Level 1", emblem: "retry", action: function () { run26.pendingHardcore = hc; startNewCampaign(); } },
             { x: 440, label: "MAIN MENU", sub: "", emblem: "menu", action: goMainMenuFromRun }];
    lines = [hc ? "Hardcore: one life, and it is spent." : "No retry tokens left. This run is over.",
             "You reached Level " + clampLevel() + ": " + levelName() + ".", "Walk through a door."];
    if (hc) bumpStat("hardcoreDeaths", 1);
  } else {
    var last = perkHistory.length ? (typeof perkDef === "function" && perkDef(perkHistory[perkHistory.length - 1]) ? perkDef(perkHistory[perkHistory.length - 1]).name : perkHistory[perkHistory.length - 1]) : null;
    doors = [{ x: 200, label: "RETRY LEVEL " + clampLevel(), sub: "costs 1 of " + run26.tokens + " tokens", emblem: "retry", action: function () { retryLevel(); } },
             { x: 440, label: "MAIN MENU", sub: "your progress is saved", emblem: "menu", action: goMainMenuFromRun }];
    lines = ["You fell in the " + levelName() + ".",
             "A retry costs 1 token" + (last ? " and your latest perk (" + last + ")." : ".") + "  Tokens: " + run26.tokens,
             "Walk through a door, soldier."];
  }
  makeDoorRoom("ghost", doors, lines, "ghost");
  gameState = "ghost";
  playSfx("ghost_whoosh");
  playSting("sting_ghost", 0.3, 3);
};
// hardcore campaign clear
var _s26_afterLevelHC = afterLevel;
afterLevel = function () {
  if (gameMode === "campaign" && run26.hardcore && level + 1 > LEVELS_TOTAL) awardIf("hardcore");
  _s26_afterLevelHC();
};

// PLAY opens a choice: Campaign or Hardcore
MENU_PAGES.play = function () {
  titleText("PLAY", CANVAS_W / 2, 44, 32, { theme: "menu", blur: 16 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "main"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  var cw = 280, gap = 20, x0 = (CANVAS_W - 2 * cw - gap) / 2, y = 80, h = 360;
  trainingCard(x0, y, cw, h, "CAMPAIGN",
    ["Eight levels, three doors at a time.", "Die and you can retry the level: you have 3 retry tokens per run, and each retry also costs your most recent perk."],
    [["Start Campaign", function () { menuPage = "main"; startMenuIntro(); }, "rgba(46,110,70,0.95)", "#8ae0b0"]], "#8ae0b0");
  trainingCard(x0 + cw + gap, y, cw, h, "HARDCORE",
    ["One life. No retries, no restarts.", "Curses stay hidden until you walk in. Clear all eight levels for the Hardcore trophy."],
    [["Start Hardcore", startHardcore, "rgba(110,40,36,0.95)", "#ff8a7a"]], "#ff8a7a");
};
var _s26_startMenuIntroBtn = null;
// the main page's PLAY button now opens this page
var _s26_drawMainPage = drawMainPage;
drawMainPage = function () {
  var own = Object.prototype.hasOwnProperty.call(window, "__s26menu");
  var orig = startMenuIntro;
  startMenuIntro = function () { if (menuHero.intro) return; menuPage = "play"; playSfx("ui_click"); };
  try { _s26_drawMainPage(); } finally { startMenuIntro = orig; }
};

// ---------------------------------------------------------------------
// CURSED DOORS: hidden until you walk in (the clue may still hint)
// ---------------------------------------------------------------------
var CURSE_HINTS = ["A cold whisper says: turn back.", "The handle is wet, though nothing drips.", "Something on the other side is waiting for you.", "The runes on the frame were scratched off. Recently."];
var _s26_setupDoors = setupDoors;
setupDoors = function (typesPool, doShuffle) {
  _s26_setupDoors(typesPool, doShuffle);
  for (var i = 0; i < doorSlots.length; i++) {
    var d = doorSlots[i];
    // reuse the clue's own (seeded) honesty roll so Daily halls stay identical for everyone
    if (d.cursed && d.clue && d.clue.honest) d.clue = { text: CURSE_HINTS[(i + level + roomStage) % CURSE_HINTS.length], honest: true, curse: true };
  }
};
var _s26_drawHallDoor = drawHallDoor;
drawHallDoor = function (i) {
  var d = doorSlots[i], cur = d.cursed, clue = d.clue;
  if (cur && !(d.revealed && d.open > 0.5)) d.cursed = null;      // no runes until it opens
  d.clue = null;                                                 // drawn below, clear of the level line
  try { _s26_drawHallDoor(i); } finally { d.cursed = cur; d.clue = clue; }
  var cx = d.x + DOOR_W / 2, bottom = DOOR_Y + DOOR_H;
  var near = gameState === "doors" && doorsInteractive && (Math.abs(hall.x - cx) < 60 || (mouseActive && mouseX >= d.x && mouseX <= d.x + DOOR_W && mouseY >= DOOR_Y - 20 && mouseY <= bottom + 20));
  if (clue && near && !d.revealed && !hall.walk) {
    ctx.save(); ctx.font = "italic 600 11px " + UI_FONT;
    var w = Math.min(DOOR_W + 50, ctx.measureText(clue.text).width + 16);
    var y = bottom - 264 + 6;                                    // on the door itself: clear of the level line and the "?" plaque
    ctx.fillStyle = "rgba(6,8,12,0.8)"; roundRect(ctx, cx - w / 2, y, w, 18, 6); ctx.fill();
    ctx.fillStyle = clue.curse ? "#d4b0ff" : "#e8e2cf"; ctx.textAlign = "center";
    ctx.fillText(clue.text, cx, y + 13, w - 8);
    ctx.restore();
  }
};
if (typeof LOADING_TIPS !== "undefined") LOADING_TIPS.push(
  "Cursed doors look normal. A curse makes the room harder but every XP orb counts double.",
  "Door clues tell the truth three times out of four - including warnings about curses.",
  "Trap room cleared but no key? Find it fast, or hunters come for you.",
  "Press F (A on a controller) to interact: chests, and later people you meet.");
for (var ti = 0; ti < TERRAIN_CODEX.length; ti++) if (TERRAIN_CODEX[ti].id === "cursed")
  TERRAIN_CODEX[ti].text = "A curse is invisible from the hallway - the door looks normal. You find out as you walk in: the room is harder (faster foes, no healing, more damage or a bigger horde) but every XP orb is worth double. Clues sometimes warn you.";
for (var tj = 0; tj < TERRAIN_CODEX.length; tj++) if (TERRAIN_CODEX[tj].id === "key")
  TERRAIN_CODEX[tj].text = "Survive every wave, then follow the radar to the key. A timer starts when the last wave falls - run out and hunters arrive (one of them elite). Grab the key and the locked door opens.";
for (var tk = 0; tk < TERRAIN_CODEX.length; tk++) if (TERRAIN_CODEX[tk].id === "treasure")
  TERRAIN_CODEX[tk].text = "A locked chest instead of altars. Press F (A) next to it to pick the lock: 20 seconds, three pins, and one miss snaps the pick. A mimic may be waiting instead.";

// ---------------------------------------------------------------------
// ULTIMATES: six, unlocked at ranks 2 / 4 / 7 / 10 (Tab cycles)
// ---------------------------------------------------------------------
ULT.unlockRanks = [2, 4, 7, 10];
ULT.types.storm = { name: "Storm Call", desc: "Chain lightning jumps between up to 8 enemies and stuns them for 1.5 s.", dmg: 30, jumps: 8, stun: 30, bossFrac: 0.5, color: "#fff27a" };
ULT.types.bulwark = { name: "Bulwark", desc: "A dome shields you for 5 s: no damage, and enemy shots that touch it burst.", dur: 100, radius: 64, color: "#7fd0ff" };
ULT.types.timeslip = { name: "Time Slip", desc: "Enemies and their shots crawl at a third of their speed for 7 s.", dur: 140, color: "#c9b6ff" };
ULT.types.overdrive = { name: "Overdrive", desc: "For 6 s: endless magazine, double fire rate and +25% damage.", dur: 120, dmg: 1.25, color: "#ff6b5b" };
var ULT_ALL = ["freeze", "incinerate", "storm", "bulwark", "timeslip", "overdrive"];
var ult26 = { bulwark: 0, slip: 0, over: 0, bolts: [] };
ultPickDue = function () { return null; };                      // handled below for all four unlocks
function ultUnlockDue() {
  if (gameMode !== "campaign") return false;
  var n = ultUnlocked.length;
  return n < ULT.unlockRanks.length && rankInfo(xp).rank >= ULT.unlockRanks[n];
}
var _s26_afterLevelUlt = afterLevel;
afterLevel = function () {
  if (ultUnlockDue()) {
    var left = ULT_ALL.filter(function (u) { return ultUnlocked.indexOf(u) < 0; });
    for (var i = left.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = left[i]; left[i] = left[j]; left[j] = t; }
    ultPick = { mode: "choose", choices: left.slice(0, 3), onDone: _s26_afterLevelUlt, lock: 10 };
    gameState = "ultPick"; clearPointerInput();
    return;
  }
  _s26_afterLevelUlt();
};
chooseUlt = function (i) {
  if (gameState !== "ultPick" || !ultPick || ultPick.lock > 0) return;
  if (i < 0 || i >= ultPick.choices.length) return;
  var id = ultPick.choices[i];
  if (ultUnlocked.indexOf(id) < 0) ultUnlocked.push(id);
  ultSelected = id;
  if (ultUnlocked.length >= 4) awardIf("ults4");
  var done = ultPick.onDone;
  ultPick = null; ultCharge = 0;
  done();
};
swapUltimate = function () {
  if (ultUnlocked.length < 2) return;
  var k = ultUnlocked.indexOf(ultSelected);
  ultSelected = ultUnlocked[(k + 1) % ultUnlocked.length];
  floatText(playerCenterX(), PlayerY - 18, ULT.types[ultSelected].name, ULT.types[ultSelected].color, 11);
};
drawUltPickScreen = function () {
  drawBackdrop();
  var n = ultPick.choices.length, cw = n >= 3 ? 190 : 230, ch = 270, gap = n >= 3 ? 14 : 24;
  titleText("ULTIMATE UNLOCKED", CANVAS_W / 2, 52, 28, { blur: 14 });
  labelText("Rank " + rankInfo(xp).rank + " - choose one (" + (ultUnlocked.length + 1) + " of 4).  Q fires it, Tab cycles your ultimates.", CANVAS_W / 2, 74, 12, "#9aa0ac");
  var sx = (CANVAS_W - (n * cw + (n - 1) * gap)) / 2;
  for (var i = 0; i < n; i++) {
    var id = ultPick.choices[i], t = ULT.types[id], x = sx + i * (cw + gap), y = 96;
    var hover = overRect(x, y, cw, ch) && ultPick.lock <= 0;
    ctx.save();
    var g = ctx.createLinearGradient(0, y, 0, y + ch);
    g.addColorStop(0, hover ? "rgba(60,66,90,0.95)" : "rgba(32,36,50,0.95)"); g.addColorStop(1, "rgba(14,16,22,0.95)");
    ctx.fillStyle = g; roundRect(ctx, x, y, cw, ch, 12); ctx.fill();
    ctx.strokeStyle = hover ? "#f2c94c" : t.color; ctx.lineWidth = hover ? 3 : 2; roundRect(ctx, x, y, cw, ch, 12); ctx.stroke();
    ctx.restore();
    var im = ultImg(id);
    if (imgReady(im)) ctx.drawImage(im, x + cw / 2 - 36, y + 18, 72, 72);
    titleText(t.name.toUpperCase(), x + cw / 2, y + 120, 17, { blur: 6, c2: t.color, c3: t.color });
    ctx.save(); ctx.font = ufont(12, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "center";
    wrapText(t.desc, x + cw / 2, y + 150, cw - 28, 16);
    ctx.restore();
    labelText("[ " + (i + 1) + " ]", x + cw / 2, y + ch - 16, 13, t.color, "center", 700);
    (function (idx) { menuButtons.push({ x: x, y: y, w: cw, h: ch, onClick: function () { chooseUlt(idx); } }); })(i);
  }
  if (ultUnlocked.length) labelText("Already yours: " + ultUnlocked.map(function (u) { return ULT.types[u].name; }).join(", "), CANVAS_W / 2, 392, 11, "#8a909c");
};
document.addEventListener("DOMContentLoaded", function () {
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (gameState === "ultPick" && event.code === "Digit3" && !event.repeat) { chooseUlt(2); return; }
    prev(event);
  };
});
// survival + practice: every ultimate available
var _s26_startSurvival = startSurvival;
startSurvival = function (fresh) { _s26_startSurvival(fresh); if (fresh) { ultUnlocked = ULT_ALL.slice(); ultSelected = "freeze"; } };
var _s26_beginPractice = beginPractice;
beginPractice = function (cfg) { _s26_beginPractice(cfg); ultUnlocked = ULT_ALL.slice(); if (!ultSelected) ultSelected = "freeze"; };
// firing the new ones
var _s26_useUltimate = useUltimate;
useUltimate = function () {
  var id = ultSelected;
  if (!(id === "storm" || id === "bulwark" || id === "timeslip" || id === "overdrive")) return _s26_useUltimate.apply(this, arguments);
  if (gameState !== "encounter" || playerDead || !ultReady()) return false;
  var t = ULT.types[id], px = playerCenterX(), py = playerCenterY();
  if (id === "storm") {
    var live = enemies.filter(function (e) { return !e.dead && e.state !== "spawn"; });
    live.sort(function (a, b) { return Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py); });
    var from = [px, py];
    ultBusy = true;
    for (var i = 0; i < Math.min(t.jumps, live.length); i++) {
      var e = live[i], f = e.boss ? t.bossFrac : 1;
      ult26.bolts.push({ x1: from[0], y1: from[1], x2: e.x, y2: e.y, t: 0, d: i * 2 });
      damageEnemy(e, t.dmg * stats.strength * f, px, py, 0);
      if (!e.dead) e.stunT = Math.max(e.stunT || 0, Math.round(t.stun * f));
      from = [e.x, e.y];
    }
    ultBusy = false;
    playSfx("lightning", { vol: 0.9 });
  } else if (id === "bulwark") { ult26.bulwark = t.dur; playSfx("enemy_hit_shield"); }
  else if (id === "timeslip") { ult26.slip = t.dur; playSfx("ult_freeze"); }
  else if (id === "overdrive") { ult26.over = t.dur; playSfx("rank_up"); }
  ultFx = null; ultFlash = 8; ult26.flashCol = t.color;
  addSparks(px, py, t.color, 30);
  ultCharge = 0;
  bumpStat("ultUses", 1);
  return true;
};
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused) { if (gameState === "menu" && !paused) { ult26.bulwark = ult26.slip = ult26.over = 0; } return; }
  if (ult26.bulwark > 0) {
    ult26.bulwark--;
    var px = playerCenterX(), py = playerCenterY(), R = ULT.types.bulwark.radius;
    for (var i = enemyShots.length - 1; i >= 0; i--) { var s = enemyShots[i]; if (Math.hypot(s.x - px, s.y - py) < R) { addSparks(s.x, s.y, "#bfe8ff", 4); enemyShots.splice(i, 1); } }
  }
  if (ult26.slip > 0) ult26.slip--;
  if (ult26.over > 0) {
    ult26.over--;
    ammo.pistol.mag = Math.max(ammo.pistol.mag, stats.magSize || ammo.pistol.mag || 1);
    if (fireCooldown > 0) fireCooldown--;
  }
  for (var b = ult26.bolts.length - 1; b >= 0; b--) { ult26.bolts[b].t++; if (ult26.bolts[b].t > 16 + ult26.bolts[b].d) ult26.bolts.splice(b, 1); }
});
var _s26_damagePlayerUlt = damagePlayer;
damagePlayer = function (amount) { if (ult26.bulwark > 0 && gameState === "encounter") return false; return _s26_damagePlayerUlt(amount); };
var _s26_damageEnemyUlt = damageEnemy;
damageEnemy = function (e, amount, sx, sy, knock) { if (ult26.over > 0 && !ultBusy) amount *= ULT.types.overdrive.dmg; return _s26_damageEnemyUlt(e, amount, sx, sy, knock); };
var _s26_updateEnemies = updateEnemies;
updateEnemies = function () { if (ult26.slip > 0 && animClock % 3 !== 0) return; _s26_updateEnemies(); };
var _s26_updateEnemyShots = updateEnemyShots;
updateEnemyShots = function () { if (ult26.slip > 0 && animClock % 3 !== 0) return; _s26_updateEnemyShots(); };
var _s26_drawUltFx = drawUltFx;
drawUltFx = function () {
  _s26_drawUltFx();
  var px = playerCenterX(), py = playerCenterY();
  for (var i = 0; i < ult26.bolts.length; i++) {
    var b = ult26.bolts[i], k = b.t - b.d;
    if (k < 0) continue;
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k / 16); ctx.strokeStyle = "#fffbd0"; ctx.lineWidth = 3; ctx.shadowColor = "#fff27a"; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1);
    for (var s = 1; s <= 5; s++) { var u = s / 5; ctx.lineTo(b.x1 + (b.x2 - b.x1) * u + (s < 5 ? (Math.random() - 0.5) * 16 : 0), b.y1 + (b.y2 - b.y1) * u + (s < 5 ? (Math.random() - 0.5) * 16 : 0)); }
    ctx.stroke(); ctx.restore();
  }
  if (ult26.bulwark > 0) {
    var R = ULT.types.bulwark.radius, fl = ult26.bulwark < 20 && ult26.bulwark % 4 < 2;
    ctx.save(); ctx.globalAlpha = fl ? 0.2 : 0.5; ctx.strokeStyle = "#bfe8ff"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(px, py, R, R * 0.8, 0, 0, TWO_PI); ctx.stroke();
    ctx.globalAlpha *= 0.35; ctx.fillStyle = "#7fd0ff"; ctx.fill(); ctx.restore();
  }
  if (ult26.slip > 0) { ctx.save(); ctx.fillStyle = "rgba(150,120,255," + (0.08 + 0.04 * Math.sin(animClock * 0.2)) + ")"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); ctx.restore(); }
  if (ult26.over > 0) { ctx.save(); ctx.strokeStyle = "rgba(255,107,91,0.7)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 22 + Math.sin(animClock * 0.6) * 3, 0, TWO_PI); ctx.stroke(); ctx.restore(); }
  if (ultFlash > 0 && ult26.flashCol && !ultFx) { ctx.save(); ctx.globalAlpha = ultFlash / 10 * 0.25; ctx.fillStyle = ult26.flashCol; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); ctx.restore(); }
};

// ---------------------------------------------------------------------
// TROPHIES for this step
// ---------------------------------------------------------------------
TROPHIES.push(
  { id: "hardcore", name: "Iron Will", desc: "Clear the campaign in Hardcore mode." },
  { id: "clock", name: "Beat the Clock", desc: "Find a trap room's key before the timer runs out." },
  { id: "ults4", name: "Arsenal of Gods", desc: "Unlock four ultimates in one run." });
