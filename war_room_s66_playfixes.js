// =====================================================================
// WAR ROOM - STEP 66: FIXES FROM A FULL PLAYTHROUGH
//   * story nameplates: a speaker on the right with nobody on the left
//     (e.g. "Captain Vey" opening her briefing) had the name tab pushed off
//     the left edge of the screen; it now sits where it should
//   * a cursed door's "CURSED: ..." label is drawn on the door, not under
//     your feet where your fighter hid it
//   * holding attack with a blade keeps swinging (it used to swing once)
//   * FIX: step 64 speed bursts could make burst-fire shooters vanish
//     (invisible enemies, room never ends) - see below
//   * trophy toasts wait until a story scene ends instead of covering the
//     dialogue box and portrait
//   * "LOCKED - FIND THE KEY" no longer sits on the key radar
//   * walking into an altar from any side claims it
//   * no idle speech bubble over an altar description or a prompt
//   * TIMERS: steps 50-64 assumed 60 steps a second (the game runs 20), so
//     the key hunt, Hunters, Wren's medicine, Pell's tip, Sefa's timed
//     request and speed bursts ran 3x too long - now as specified
//   * the trap key is fully visible once the waves are cleared
//   * long objective lines no longer run into the health readout
//   * Orb Rush's start card gives the real time (15 s in challenge rooms)
//   * "NEW FIGHTER UNLOCKED" moved to the bottom-left, off the titles/cards
//   * trophy icons for Unchained (Pell) and Ward of the Shrine (Sefa);
//     the Obsidian Champion's story close-up (both were missing files)
//   * perk screen's owned-perks line, big title cards and the exit's EXIT
//     word never run off screen or into other text
//   * Pell and Sefa stand clear of the bottom weapon bar
//   * FIX: Mimic rooms could never be finished (the Mimic never woke up)
// =====================================================================

var _s66_drawCutscene = drawCutscene;
drawCutscene = function () {
  var cs = cutscene, p = cs && cs.def.panels[cs.i];
  var fix = false;
  if (p && p.who && !p.a && typeof panelPortrait === "function") {
    var pid = panelPortrait(p), img = pid ? portraitImg(pid, p.e || guessExpr(p.text)) : null;
    fix = !!(img && imgReady(img) && storySpeaker(p) === "b");
  }
  if (!fix) return _s66_drawCutscene.apply(this, arguments);
  // step 30 moves the tab left by (pad - 6) for a right-hand speaker, assuming the tab was drawn
  // on the right; with no left actor it is drawn on the left, so give that move back
  var back = PORTRAIT.pad - 6, oRound = roundRect, own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
  roundRect = function (c, x, y, w, h, r) { if (h === 26 && r === 8) x += back; return oRound(c, x, y, w, h, r); };
  ctx.fillText = function (t, x, y, mw) { if (t === p.who) x += back; return mw === undefined ? f.call(ctx, t, x, y) : f.call(ctx, t, x, y, mw); };
  try { return _s66_drawCutscene.apply(this, arguments); }
  finally { roundRect = oRound; if (own) ctx.fillText = f; else delete ctx.fillText; }
};

// ---------------------------------------------------------------------
// the door's "CURSED: ..." label was drawn on the floor right where you
// stand when the door opens, so your fighter hid it - it now sits on the
// door itself, above your head, on a dark backing
// ---------------------------------------------------------------------
var _s66_labelText = labelText;
labelText = function (text, x, y, size, color, align, weight) {
  if ((gameState === "doors" || gameState === "revealing") && typeof text === "string" && text.indexOf("CURSED: ") === 0) {
    var ny = y - 96;
    ctx.save(); ctx.font = ufont(size, weight); var w = ctx.measureText(text).width + 16; ctx.restore();
    ctx.save(); ctx.fillStyle = "rgba(10,6,18,0.82)"; roundRect(ctx, x - w / 2, ny - size - 3, w, size + 9, 6); ctx.fill(); ctx.restore();
    return _s66_labelText.call(this, text, x, ny, size, color, align, weight);
  }
  return _s66_labelText.apply(this, arguments);
};

// ---------------------------------------------------------------------
// holding the attack button with a blade swings again as soon as the
// swing is ready (before, holding did one swing and then nothing - guns
// already auto-fire while held)
// ---------------------------------------------------------------------
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused || playerDead) return;
  if (!(mouseAttackHeld || spaceHeld)) return;
  var w = activeWeapon();
  if (!w || !w.melee || w.gadget) return;
  if (typeof attacksBlocked === "function" && attacksBlocked()) return;
  if (playerAtkCooldown <= 0) useWeapon();
});

// ---------------------------------------------------------------------
// SPEED BURSTS (step 64) used the field name "burstT", which burst-fire
// shooters (step 7) already use for their shot rhythm.  A shooter between
// shots then moved by an undefined multiplier, its position became NaN and
// it vanished - the wave counter said "7 LEFT" with nobody there and the
// room could not be finished.  The dash now uses its own fields (dashT /
// dashK), step 64's version is switched off, and any enemy that ever ends
// up with a broken position is put back on a spawn point.
// ---------------------------------------------------------------------
(function () {
  for (var i = PRE_FRAME.length - 1; i >= 0; i--) if (String(PRE_FRAME[i]).indexOf("BURST.perSecPerLevel") >= 0) PRE_FRAME.splice(i, 1);
})();
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused) return;
  var L = burstLevel(); if (!L) return;
  var p = BURST.perSecPerLevel * L / TICKS_PER_SEC * (L === 7 ? 1.5 : 1);
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead || e.boss || !e.def || e.def.speed === 0 || e.state === "spawn") continue;
    if (e.dashT > 0) { e.dashT--; continue; }
    if (Math.random() < p) { e.dashT = BURST.minT + Math.floor(Math.random() * (BURST.maxT - BURST.minT)); e.dashK = BURST.base + BURST.perLevel * L + (L === 7 ? 0.2 : 0); }
  }
});
var _s66_moveEnemy = moveEnemy;
moveEnemy = function (e, dx, dy) {
  if (!e) return _s66_moveEnemy.apply(this, arguments);
  var bt = e.burstT; e.burstT = 0;                        // step 64's wrapper must not touch burst-fire timers
  if (e.dashT > 0 && e.dashK > 0 && !e.boss && !(dx === e.kbx && dy === e.kby)) { dx *= e.dashK; dy *= e.dashK; }
  try { return _s66_moveEnemy.call(this, e, dx, dy); } finally { e.burstT = bt; }
};
// never leave an enemy with a broken position
PRE_FRAME.push(function () {
  if (gameState !== "encounter") return;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead || (isFinite(e.x) && isFinite(e.y))) continue;
    var sp = typeof spawnPointFor === "function" ? spawnPointFor(e.type) : [CANVAS_W / 2, 200];
    e.x = sp[0]; e.y = sp[1]; e.kbx = 0; e.kby = 0;
  }
});

// ---------------------------------------------------------------------
// trophy toasts wait until a story scene is over (they used to slide in
// over the dialogue box and the speaker's portrait)
// ---------------------------------------------------------------------
var _s66_tickToasts = tickToasts;
tickToasts = function () { if (gameState === "cutscene") return; return _s66_tickToasts.apply(this, arguments); };
var _s66_drawToasts = drawToasts;
drawToasts = function () { if (gameState === "cutscene") return; return _s66_drawToasts.apply(this, arguments); };

// ---------------------------------------------------------------------
// the exit's "LOCKED - FIND THE KEY" hint sat on top of the key radar when
// the exit is in the top wall; it now drops below the door in that case
// ---------------------------------------------------------------------
var _s66_labelText2 = labelText;
labelText = function (text, x, y, size, color, align, weight) {
  if (text === "LOCKED - FIND THE KEY" && y < 66 && typeof exitDoor !== "undefined" && exitDoor) y = exitDoor.y + 24;
  return _s66_labelText2.call(this, text, x, y, size, color, align, weight);
};

// ---------------------------------------------------------------------
// altars: walking into one claims it from any side (the claim used to need
// your middle within 36 px of its centre, which some sides of the solid
// altar never allowed, so you could stand against it and nothing happened)
// ---------------------------------------------------------------------
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused || encounterType !== "powerup" || typeof altars === "undefined") return;
  var fx = PlayerX + PLAYER_FEET.ox, fy = PlayerY + PLAYER_FEET.oy;
  for (var i = 0; i < altars.length; i++) {
    var a = altars[i]; if (a.taken) continue;
    if (rectsOverlap(fx - 6, fy - 6, PLAYER_FEET.w + 12, PLAYER_FEET.h + 12, a.x + ALTAR_BOX.ox, a.y + ALTAR_BOX.oy, ALTAR_BOX.w, ALTAR_BOX.h)) { claimAltar(a); return; }
  }
});

// ---------------------------------------------------------------------
// the "waiting" idle line no longer pops a speech bubble over an altar's
// description or an interaction prompt you are standing at
// ---------------------------------------------------------------------
var _s66_heroLine = heroLine;
heroLine = function (kind) {
  if (kind === "idle" && gameState === "encounter") {
    if (typeof interactTarget === "function" && interactTarget()) return;
    if (typeof altars !== "undefined") for (var i = 0; i < altars.length; i++) { var a = altars[i]; if (!a.taken && Math.hypot(playerCenterX() - a.x, playerCenterY() - a.y) < 90) return; }
  }
  return _s66_heroLine.apply(this, arguments);
};

// ---------------------------------------------------------------------
// TIMERS: the game runs 20 steps a second (INTERVAL = 50 ms), but steps
// 50-64 counted their timers as if it ran 60.  Every one of them lasted
// three times too long: the "10 s" key hunt was 30 s, Hunters came every
// 30 s, Sister Wren's "25 s" medicine hunt was 75 s, Pell's "+5 s" tip was
// +15 s, Sefa's "1:30" request was 4:30 and speed bursts were three times
// rarer and longer than meant.  All set to what was asked for.
// ---------------------------------------------------------------------
var TICKS_PER_SEC = Math.round(1000 / INTERVAL);                 // 20
KEYHUNT2.base = 10 * TICKS_PER_SEC; KEYHUNT2.min = 10 * TICKS_PER_SEC; KEYHUNT2.perLevel = 0;
KEYHUNT.again = 10 * TICKS_PER_SEC;
MED.time = 25 * TICKS_PER_SEC;
SEFA_ASKS[2].need = 90 * TICKS_PER_SEC;
BURST.minT = 8; BURST.maxT = 16;                                 // 0.4 - 0.8 s dashes
// Pell's tip: step 61 adds 300 steps (15 s) - make it 5 s
var _s66_revealKey = revealKey;
revealKey = function () {
  var tip = rsOn() && rs().pellTip;
  var r = _s66_revealKey.apply(this, arguments);
  if (tip && keyHunt && !(rsOn() && rs().pellTip)) {
    var extra = 300 - 5 * TICKS_PER_SEC;
    keyHunt.t -= extra; keyHunt.max -= extra;
    if (typeof showTitleCard === "function") showTitleCard("ALL WAVES CLEARED", "FIND THE KEY  -  " + fmtTime(keyHunt.t) + "  (PELL'S TIP)", themeId());
  }
  return r;
};
// step 60's Leviathan and Ruin Golem timings had the same 60-a-second
// mistake: the tentacle slam wound up for 1.7 s and the Golem called help
// every 27 s - both are now as meant (0.7 s wind-up, every 9 s)
LEV.slamWind = 14; LEV.whirlWind = 12; LEV.whirlT = 120;
GOLEM_CALL.every = 9 * TICKS_PER_SEC;
PRE_FRAME.push(function () {
  if (typeof whirlpools === "undefined") return;
  for (var i = 0; i < whirlpools.length; i++) { var w = whirlpools[i]; if (w.warn === 40) w.warn = 16; }
});

// ---------------------------------------------------------------------
// the trap key: once all waves are cleared it is VISIBLE (it used to stay
// invisible until you were close, with only 10 s to find it).  The radar
// still points to it.  Texts say "find the key", not "hidden key".
// ---------------------------------------------------------------------
var _s66_keyReveal0 = KEYROOM.revealRange;
PRE_FRAME.push(function () { KEYROOM.revealRange = (typeof trapCleared !== "undefined" && trapCleared) ? 9999 : _s66_keyReveal0; });
var _s66_labelText3 = labelText;
labelText = function (text, x, y, size, color, align, weight) {
  if (text === "Waves cleared - follow the radar to the hidden key") text = "Waves cleared - grab the key before the Hunters come";
  return _s66_labelText3.call(this, text, x, y, size, color, align, weight);
};
var _s66_objectiveText = objectiveText;
objectiveText = function () { var t = _s66_objectiveText.apply(this, arguments); return typeof t === "string" ? t.replace("FIND THE HIDDEN KEY", "GRAB THE KEY") : t; };

// ---------------------------------------------------------------------
// long objective lines ("CHALLENGE ROOM - ORB RUSH - PRESS F AT THE
// PEDESTAL") ran into the health readout even at the smallest size; the
// leading parts are dropped until it fits (the last parts carry the
// action and any timer)
// ---------------------------------------------------------------------
var _s66_objectiveText2 = objectiveText;
objectiveText = function () {
  var t = _s66_objectiveText2.apply(this, arguments);
  if (typeof t !== "string" || !ctx) return t;
  ctx.save(); ctx.font = dfont(9.5);
  var maxW = CANVAS_W - 2 * 198, parts = t.split("  -  ");
  if (parts.length < 2) parts = t.split(" - ");
  var sep = t.indexOf("  -  ") >= 0 ? "  -  " : " - ";
  while (ctx.measureText(parts.join(sep)).width > maxW && parts.length > 1) parts.shift();
  ctx.restore();
  return parts.join(sep);
};
// Orb Rush's start card said "20 seconds" for the 15-second challenge-room version
(function () {
  var arcadeTxt = MG_HOW_EXTRA.orbrush;
  Object.defineProperty(MG_HOW_EXTRA, "orbrush", { configurable: true, enumerable: true,
    get: function () { var s = Math.round(((typeof mg !== "undefined" && mg && !mg.arcade) ? CHALLENGE.orbTime : 400) / TICKS_PER_SEC); return "Move to collect - you have " + s + " seconds."; },
    set: function (v) { arcadeTxt = v; } });
})();

// ---------------------------------------------------------------------
// "NEW FIGHTER UNLOCKED" sat on top of the LEVEL CLEARED title and the
// perk cards for 7 s; it now slides in at the bottom-left (the trophy toast
// owns the bottom-right) and waits while a story scene plays
// ---------------------------------------------------------------------
(function () {
  for (var i = POST_FRAME.length - 1; i >= 0; i--) if (String(POST_FRAME[i]).indexOf("NEW FIGHTER UNLOCKED") >= 0) POST_FRAME.splice(i, 1);
})();
POST_FRAME.push(function () {
  if (!unlockBanner || gameState === "cutscene") return;
  var b = unlockBanner;
  b.t++;
  if (b.t > 150) { unlockBanner = null; return; }
  var k = Math.min(1, b.t / 12, (150 - b.t) / 12), c = null;
  for (var i = 0; i < CHARACTERS.length; i++) if (CHARACTERS[i].id === b.id) c = CHARACTERS[i];
  var ease = 1 - Math.pow(1 - Math.max(0, k), 3);
  var w = 210, h = 54, x = 8 - (1 - ease) * (w + 20), y = CANVAS_H - h - 8;
  ctx.save();
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.fillStyle = "rgba(14,16,22,0.95)"; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = "#f2c94c"; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  drawHero(b.id, "blade", "idle", 2, x + 28, y + 30, 1.05, 0);
  labelText("NEW FIGHTER UNLOCKED", x + 56, y + 19, 9, "#f2c94c", "left", 700);
  ctx.font = dfont(16, "menu"); ctx.fillStyle = "#ffffff"; ctx.textAlign = "left";
  ctx.fillText(c ? c.name.toUpperCase() : b.id, x + 56, y + 40);
  ctx.restore();
});

// ---------------------------------------------------------------------
// the "perks you own" line on the perk screen ran off both edges late in a
// run; it now shrinks, then ends with "+N more"
// ---------------------------------------------------------------------
var _s66_labelText4 = labelText;
labelText = function (text, x, y, size, color, align, weight) {
  if ((gameState === "upgrade" || gameState === "survivalPick") && y === 82 && typeof text === "string" && text.indexOf("  -  ") > 0) {
    var maxW = CANVAS_W - 40, parts = text.split("  -  "), s = size;
    ctx.save();
    var fits = function () { ctx.font = ufont(s, weight || 600); return ctx.measureText(parts.join("  -  ")).width <= maxW; };
    while (!fits() && s > 8) s -= 0.5;
    var all = parts.slice(), more = 0;
    while (!fits() && more < all.length - 1) { more++; parts = all.slice(0, all.length - more).concat(["+" + more + " more"]); }
    ctx.restore();
    return _s66_labelText4.call(this, parts.join("  -  "), x, y, s, color, align, weight);
  }
  return _s66_labelText4.apply(this, arguments);
};

// ---------------------------------------------------------------------
// small overlaps: the exit arrow's "EXIT" word ran into the objective line
// when the exit is in the top wall (the arrow stays, the word is skipped
// there); Hunters no longer get a float text under their own title card
// ---------------------------------------------------------------------
var _s66_drawExitArrow = drawExitArrow;
drawExitArrow = function (x, y) {
  if (y - 14 < 40) {
    var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
    ctx.fillText = function (t) { if (t === "EXIT") return; return f.apply(ctx, arguments); };
    try { return _s66_drawExitArrow.apply(this, arguments); } finally { if (own) ctx.fillText = f; else delete ctx.fillText; }
  }
  return _s66_drawExitArrow.apply(this, arguments);
};
var _s66_floatText = floatText;
floatText = function (x, y, text) { if (text === "Hunters give no XP - find the key!") return; return _s66_floatText.apply(this, arguments); };

// ---------------------------------------------------------------------
// Pell's cage / Mother Sefa could be placed against the bottom edge, under
// the weapon bar; they now stand where you can see them and walk up to
// them from any side
// ---------------------------------------------------------------------
var PEOPLE_MAX_Y = 360;
function peopleSpot(box) {
  var ps = currentArena && currentArena.playerStart ? currentArena.playerStart : [320, 430];
  var avoid = [];
  if (typeof roomKey !== "undefined" && roomKey) avoid.push([roomKey.x, roomKey.y]);
  if (typeof keyStash !== "undefined" && keyStash) avoid.push([keyStash.x, keyStash.y]);
  if (typeof altars !== "undefined") altars.forEach(function (a) { avoid.push([a.x, a.y]); });
  if (typeof chest !== "undefined" && chest) avoid.push([chest.x, chest.y]);
  if (typeof challenge !== "undefined" && challenge) avoid.push([challenge.x, challenge.y]);
  if (typeof medCrate !== "undefined" && medCrate) avoid.push([medCrate.x, medCrate.y]);
  var best = null, bestScore = -1;
  for (var y = WALL_BOTTOM + 50; y <= PEOPLE_MAX_Y; y += 20) for (var x = 80; x <= CANVAS_W - 80; x += 20) {
    if (rectBlocked(x + box.ox - 30, y + box.oy - 30, box.w + 60, box.h + 60)) continue;        // room to walk all round
    if (Math.hypot(x - ps[0], y - ps[1]) < 110) continue;
    var dmin = 999; for (var i = 0; i < avoid.length; i++) dmin = Math.min(dmin, Math.hypot(x - avoid[i][0], y - avoid[i][1]));
    if (dmin < 70) continue;
    var score = Math.min(dmin, 200) + Math.random() * 40;
    if (score > bestScore) { bestScore = score; best = [x, y]; }
  }
  return best;
}
var _s66_startEncounter = startEncounter;
startEncounter = function () {
  var r = _s66_startEncounter.apply(this, arguments);
  if (gameState === "encounter") {
    if (pellCage && pellCage.y > PEOPLE_MAX_Y) { var s = peopleSpot(CAGE_BOX); if (s) { pellCage.x = s[0]; pellCage.y = s[1]; } }
    if (sefaSpot && sefaSpot.y > PEOPLE_MAX_Y) { var s2 = peopleSpot({ ox: -12, oy: -4, w: 24, h: 18 }); if (s2) { sefaSpot.x = s2[0]; sefaSpot.y = s2[1]; } }
  }
  return r;
};

// ---------------------------------------------------------------------
// big titles never run off the screen: a title wider than the canvas
// shrinks to fit (Pell's tip made "FIND THE KEY - 00:15 (PELL'S TIP)" too
// wide for the title card; the tip now goes on the small line instead)
// ---------------------------------------------------------------------
var _s66_titleText = titleText;
titleText = function (text, x, y, size, opts) {
  if (typeof text === "string" && ctx) {
    ctx.save(); ctx.font = dfont(size, opts && opts.theme);
    var w = ctx.measureText(text).width, maxW = CANVAS_W - 36;
    ctx.restore();
    if (w > maxW) size = Math.max(12, Math.floor(size * maxW / w));
  }
  return _s66_titleText.call(this, text, x, y, size, opts);
};
var _s66_showTitleCard = showTitleCard;
showTitleCard = function (small, big, theme) {
  if (typeof big === "string" && big.indexOf("  (PELL'S TIP)") > 0) { big = big.replace("  (PELL'S TIP)", ""); small = "ALL WAVES CLEARED  -  PELL'S TIP: +5 S"; }
  return _s66_showTitleCard.apply(this, [small, big, theme].concat(Array.prototype.slice.call(arguments, 3)));
};
var _s66_floatText2 = floatText;
floatText = function (x, y, text) { if (text === "PELL'S TIP: +5 s") return; return _s66_floatText2.apply(this, arguments); };

// ---------------------------------------------------------------------
// MIMIC ROOMS could never be finished: power-up rooms never ran the enemy
// update, so the Mimic stayed in its hidden "spawn" pose forever (no
// reveal, no attacks, nothing to hit) and "MIMIC! DEFEAT IT" never ended.
// Any power-up room with live enemies now runs them.
// ---------------------------------------------------------------------
var _s66_updatePowerup = updatePowerup;
updatePowerup = function () {
  var r = _s66_updatePowerup.apply(this, arguments);
  if (gameState === "encounter" && enemies.some(function (e) { return !e.dead; })) updateEnemies();
  return r;
};
