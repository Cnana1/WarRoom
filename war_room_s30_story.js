// =====================================================================
// WAR ROOM - STEP 30: STORY, EXPRESSIONS, THE PEOPLE BETWEEN LEVELS
//   * the intro (the Ashen Crown) plays once after the title screen
//   * cutscene speakers show a detailed portrait with an expression
//     (calm / angry / hurt / happy) beside their words; NPCs get full-body
//     actors too.  In rooms the speech bubble carries a small portrait
//     whose expression matches the line (scream = hurt, cheer = happy...)
//   * intermissions between campaign levels: Mags, Sister Wren, Tobin and
//     Kestrel, with choices (1/2/3, arrows + Enter, click, D-pad + A).
//     Choices change the run and some come back later.  Side quest: Wren's
//     medicine crate (press F to pick it up in a Level 3 room).
//   * reactive voice lines: near misses, revenge on a boss that beat you,
//     idle comments, screams on big hits, crying when the run is lost,
//     cheering on rank ups and trophies.
// =====================================================================

if (typeof LOADING_TIPS !== "undefined") LOADING_TIPS.push(
  "Hold T (D-pad up on a controller) for the emote wheel. Moving stops a dance - aiming doesn't.",
  "Pets fetch orbs, then learn to zap, distract and finally revive you once per level.",
  "Between levels you will meet people with choices to make. Some choices come back later.",
  "Some Power-Up doors hide a challenge room. Win the minigame for a free perk card.",
  "Training > Minigames lets you replay every minigame for a high score.");

// ---------------------------------------------------------------------
// run story state (saved with the run)
// ---------------------------------------------------------------------
function newRun30() { return { flags: {}, maxBonus: 0, trueClues: false, keycard: false, bossMul: 1, freePicks: false, rocketNext: false, done: {} }; }
var run30 = newRun30();
function storyFlag(f) {
  if (f === "pet") return typeof petActiveId === "function" && !!petActiveId();
  return !!run30.flags[f];
}
var _s30_restartGame = restartGame;
restartGame = function () { run30 = newRun30(); return _s30_restartGame.apply(this, arguments); };
var _s30_recompute = recomputeStats;
recomputeStats = function () {
  _s30_recompute();
  if (run30 && run30.maxBonus && gameMode === "campaign") { stats.maxHealth += run30.maxBonus; maxHealth = stats.maxHealth; }
};
if (typeof snapshotRun === "function") {
  var _s30_snapshotRun = snapshotRun;
  snapshotRun = function () { var r = _s30_snapshotRun(); r.story = JSON.parse(JSON.stringify(run30)); return r; };
  var _s30_continueRun = continueRun, _s30_pendingStory = null;
  continueRun = function () { _s30_pendingStory = runSaveCache && runSaveCache.story ? runSaveCache.story : null; return _s30_continueRun(); };
  var _s30_startLevelDoors = startLevelDoors;
  startLevelDoors = function () {
    if (_s30_pendingStory) { var s = _s30_pendingStory; _s30_pendingStory = null; run30 = newRun30(); for (var k in s) run30[k] = s[k]; recomputeStats(); }
    return _s30_startLevelDoors.apply(this, arguments);
  };
}

// ---------------------------------------------------------------------
// INTRO: once, the first time the main menu appears
// ---------------------------------------------------------------------
var introChecked = false;
PRE_FRAME.push(function () {
  if (introChecked || gameState !== "menu" || menuPage !== "main" || paused) return;
  if (typeof transitionActive === "function" && transitionActive()) return;
  introChecked = true;
  if (shouldAutoPlay("intro")) startCutscene("intro", function () { gameState = "menu"; menuPage = "main"; });
});

// ---------------------------------------------------------------------
// actors + portraits
// ---------------------------------------------------------------------
var _s30_storyActorSrc = storyActorSrc;
storyActorSrc = function (a) {
  if (a && a.k === "npc") return { key: "npcs/" + a.id, dens: 6, k: 3.5, single: true };
  return _s30_storyActorSrc(a);
};
function portraitImg(id, e) { return imgCached("portraits/" + id + "_" + (e || "calm") + ".png"); }
function fighterIdByName(name) {
  for (var i = 0; i < CHARACTERS.length; i++) if (CHARACTERS[i].name === name) return CHARACTERS[i].id;
  return null;
}
// who is talking in this panel, as a portrait id
function panelPortrait(p) {
  if (!p || !p.who) return null;
  if (NPC_BY_NAME[p.who]) return NPC_BY_NAME[p.who];
  var f = fighterIdByName(p.who);
  if (f) return f;
  return null;
}
function guessExpr(text) {
  if (/!\s*$|!\W*$/.test(text)) return /\?!|^No|Don't/.test(text) ? "hurt" : "angry";
  return "calm";
}
var _s30_preloadStory = preloadStory;
preloadStory = function (def) {
  _s30_preloadStory(def);
  for (var i = 0; i < def.panels.length; i++) { var id = panelPortrait(def.panels[i]); if (id) portraitImg(id, def.panels[i].e || guessExpr(def.panels[i].text)); }
};

// the dialogue text moves right (or narrows) to make room for the portrait
var PORTRAIT = { size: 116, pad: 128 };
var _s30_drawCutscene = drawCutscene;
drawCutscene = function () {
  var cs = cutscene, p = cs.def.panels[cs.i], pid = panelPortrait(p);
  var img = pid ? portraitImg(pid, p.e || guessExpr(p.text)) : null;
  var show = img && imgReady(img);
  var side = show ? storySpeaker(p) : null;          // "a" = left, "b" = right
  if (!show) { _s30_drawCutscene(); drawChoices(); return; }
  var shift = side === "a" ? PORTRAIT.pad : 0, narrow = PORTRAIT.pad;
  var oWrap = wrapText, oRound = roundRect;
  var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
  wrapText = function (t, x, y, w, lh) { return oWrap(t, x + shift, y, w - narrow, lh); };
  roundRect = function (c, x, y, w, h, r) { if (h === 26 && r === 8) x = side === "a" ? x + PORTRAIT.pad - 6 : x - PORTRAIT.pad + 6; return oRound(c, x, y, w, h, r); };
  ctx.fillText = function (t, x, y, mw) {
    if (t === p.who) x = side === "a" ? x + PORTRAIT.pad - 6 : x - PORTRAIT.pad + 6;
    else if (side === "b" && typeof t === "string" && t.indexOf("ENTER / CLICK") === 0) x -= PORTRAIT.pad;
    return mw === undefined ? f.call(ctx, t, x, y) : f.call(ctx, t, x, y, mw);
  };
  try { _s30_drawCutscene(); }
  finally { wrapText = oWrap; roundRect = oRound; if (own) ctx.fillText = f; else delete ctx.fillText; }
  // portrait card: bottom-aligned with the dialogue box, rising above it a little
  var bw = CANVAS_W - 60, bh = 92, by = CANVAS_H - bh - 18 + (1 - Math.min(1, cs.age / 10)) * 20;
  var s = PORTRAIT.size, px = side === "a" ? 36 : 30 + bw - s - 6, py = by + bh - s - 6;
  var th = THEMES[storyThemeId()];
  ctx.save();
  ctx.globalAlpha = Math.min(1, cs.age / 10);
  ctx.fillStyle = "rgba(14,16,22,0.96)"; roundRect(ctx, px - 3, py - 3, s + 6, s + 6, 12); ctx.fill();
  var g = ctx.createLinearGradient(0, py, 0, py + s);
  g.addColorStop(0, "rgba(255,255,255,0.10)"); g.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = g; roundRect(ctx, px, py, s, s, 10); ctx.fill();
  ctx.save(); roundRect(ctx, px, py, s, s, 10); ctx.clip();
  var pop = 1 + 0.04 * Math.max(0, 1 - cs.t / 8);              // a little "pop" when the expression changes
  ctx.imageSmoothingEnabled = true; try { ctx.imageSmoothingQuality = "high"; } catch (e) {}
  ctx.drawImage(img, px + s / 2 - s * pop / 2, py + s / 2 - s * pop / 2 + 4, s * pop, s * pop);
  ctx.restore();
  ctx.strokeStyle = NPCS[pid] ? NPCS[pid].col : th.accent; ctx.lineWidth = 1.6; roundRect(ctx, px - 3, py - 3, s + 6, s + 6, 12); ctx.stroke();
  ctx.restore();
  drawChoices();
};

// ---------------------------------------------------------------------
// CHOICES on the last panel of an intermission
// ---------------------------------------------------------------------
function pendingChoice() {
  if (gameState !== "cutscene" || !cutscene) return null;
  var p = cutscene.def.panels[cutscene.i];
  if (!p || !p.choice || cutscene.choiceMade) return null;
  return p.choice;
}
var choiceRects = [];
function drawChoices() {
  choiceRects = [];
  var ch = pendingChoice();
  if (!ch || !cutsceneTextDone()) return;
  var cs = cutscene;
  if (cs.choiceSel === undefined) cs.choiceSel = 0;
  cs.choiceT = (cs.choiceT || 0) + 1;
  var n = ch.length, gap = 12, w = Math.min(196, (CANVAS_W - 60 - gap * (n - 1)) / n), h = 104;
  var x0 = (CANVAS_W - (w * n + gap * (n - 1))) / 2, y = CANVAS_H - 92 - 18 - h - 46;
  var k = Math.min(1, cs.choiceT / 10);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0," + (0.35 * k) + ")"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H - 110);
  labelText("CHOOSE", CANVAS_W / 2, y - 12, 12, "rgba(255,226,140," + k + ")", "center", 800);
  for (var i = 0; i < n; i++) {
    var x = x0 + i * (w + gap), sel = i === cs.choiceSel, hov = mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
    if (hov && mouseActive) cs.choiceSel = i;
    var yy = y + (1 - k) * 16 - (sel ? 3 : 0);
    ctx.globalAlpha = k;
    ctx.fillStyle = sel ? "rgba(40,34,20,0.97)" : "rgba(16,18,24,0.95)"; roundRect(ctx, x, yy, w, h, 10); ctx.fill();
    ctx.strokeStyle = sel ? "#ffd35a" : "rgba(255,255,255,0.22)"; ctx.lineWidth = sel ? 2 : 1; roundRect(ctx, x, yy, w, h, 10); ctx.stroke();
    var opt = ch[i], icon = PETS[opt.id] ? imgCached("pets/" + opt.id + "_card.png") : null, tx = x + 12;
    if (icon && imgReady(icon)) { ctx.drawImage(icon, x + 8, yy + 8, 40, 40); tx = x + 54; }
    ctx.fillStyle = sel ? "#ffd35a" : "#c9cdd6"; ctx.font = ufont(10, 800); ctx.textAlign = "left";
    ctx.fillText("[" + (i + 1) + "]", tx, yy + 18);
    ctx.font = ufont(13, 800); ctx.fillStyle = "#ffffff";
    ctx.fillText(opt.label, tx, yy + 35, x + w - 10 - tx);
    ctx.font = ufont(10, 600); ctx.fillStyle = "#c9cdd6";
    wrapText(opt.desc, x + 12, yy + (icon ? 62 : 54), w - 24, 12);
    choiceRects.push({ x: x, y: yy, w: w, h: h, i: i });
  }
  ctx.restore();
}
function makeChoice(i) {
  var ch = pendingChoice();
  if (!ch || i < 0 || i >= ch.length || !cutsceneTextDone() || (cutscene.choiceT || 0) < 8) return;
  cutscene.choiceMade = ch[i].id;
  bumpStat("choices", 1);
  playSfx("card_pick");
  var fx = CHOICE_FX[cutscene.id];
  if (fx && fx[ch[i].id]) fx[ch[i].id]();
  finishCutscene();
}
var _s30_cutsceneAdvance = cutsceneAdvance;
cutsceneAdvance = function () {
  var ch = pendingChoice();
  if (ch && cutsceneTextDone()) {
    for (var i = 0; i < choiceRects.length; i++) {
      var r = choiceRects[i];
      if (mouseActive && mouseX >= r.x && mouseX <= r.x + r.w && mouseY >= r.y && mouseY <= r.y + r.h) { makeChoice(r.i); return; }
    }
    makeChoice(cutscene.choiceSel || 0);
    return;
  }
  _s30_cutsceneAdvance();
};
// skipping never skips a choice: it jumps to the question instead
var _s30_finishCutscene = finishCutscene;
finishCutscene = function () {
  var cs = cutscene;
  if (cs && !cs.choiceMade) {
    var last = cs.def.panels.length - 1;
    if (cs.def.panels[last].choice) { cs.i = last; cs.t = 9999; return; }
  }
  if (cs && DONE_FX[cs.id] && !cs.replay) DONE_FX[cs.id]();
  _s30_finishCutscene();
};
document.addEventListener("DOMContentLoaded", function () {
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    var ch = pendingChoice();
    if (ch && cutsceneTextDone() && !event.repeat) {
      var c = event.code;
      if (/^Digit[1-3]$/.test(c) || /^Numpad[1-3]$/.test(c)) { makeChoice(parseInt(c.slice(-1), 10) - 1); return; }
      if (c === "ArrowLeft" || c === "KeyA") { cutscene.choiceSel = (cutscene.choiceSel + ch.length - 1) % ch.length; playSfx("ui_hover", { gap: 40 }); return; }
      if (c === "ArrowRight" || c === "KeyD") { cutscene.choiceSel = (cutscene.choiceSel + 1) % ch.length; playSfx("ui_hover", { gap: 40 }); return; }
    }
    prev(event);
  };
});
var _s30_padNav = 0, _s30_pollPad = pollPad;
pollPad = function () {
  var ch = pendingChoice();
  if (ch && cutsceneTextDone()) {
    var g = typeof readPad === "function" ? readPad() : null;
    if (g) {
      var ax = g.axes[0] || 0, dx = (btnDown(g, 15) || ax > 0.5 ? 1 : 0) - (btnDown(g, 14) || ax < -0.5 ? 1 : 0);
      if (dx && !_s30_padNav) { cutscene.choiceSel = (cutscene.choiceSel + ch.length + dx) % ch.length; playSfx("ui_hover", { gap: 40 }); }
      _s30_padNav = dx;
    }
  }
  _s30_pollPad();
};

// ---------------------------------------------------------------------
// what each choice / scene does
// ---------------------------------------------------------------------
function storyToast(text, col) { if (typeof showTitleCard === "function") showTitleCard("BETWEEN LEVELS", text, themeId()); }
function healFull() { playerHealth = maxHealth; }
var CHOICE_FX = {
  im_mags1: { medkit: function () { run30.maxBonus += 25; recomputeStats(); playerHealth = Math.min(maxHealth, playerHealth + 25); },
              map: function () { run30.trueClues = true; } },
  im_wren1: { quest: function () { run30.flags.wrenQuest = true; },
              bandages: function () { playerHealth = Math.min(maxHealth, playerHealth + 40); } },
  im_tobin1: { trust: function () { run30.flags.tobinTrust = true; run30.keycard = true; },
               turn: function () { run30.flags.tobinTurned = true; xp += 150 + 40 * level; } },
  im_kestrel: { fox: function () { adoptPet("fox"); }, wisp: function () { adoptPet("wisp"); }, moss: function () { adoptPet("moss"); } },
  im_mags2: { rocket: function () { run30.rocketNext = true; },
              picks: function () { run30.freePicks = true; } }
};
var DONE_FX = {
  im_wren_done: function () {
    healFull();
    if (run26.hardcore) { run30.maxBonus += 15; recomputeStats(); healFull(); } else run26.tokens++;
    awardIf("samaritan");
  },
  im_tobin_back: function () { run30.bossMul = 0.85; },
  im_tobin_turned: function () { run30.bossMul = 1.15; },
  im_kestrel2: function () { if (typeof petTreat === "function") petTreat(); }
};
// placeholder until the pet module loads
if (typeof adoptPet !== "function") var adoptPet = function () {};

// ---------------------------------------------------------------------
// intermissions after the tally (campaign + hardcore)
// ---------------------------------------------------------------------
function intermissionsFor(lv) {
  if (gameMode !== "campaign" || typeof INTERMISSIONS === "undefined") return [];
  var out = [];
  for (var i = 0; i < INTERMISSIONS.length; i++) {
    var m = INTERMISSIONS[i];
    if (m.after !== lv || !CUTSCENES[m.id]) continue;
    if (m.need && !storyFlag(m.need)) continue;
    if (m.unless && storyFlag(m.unless)) continue;
    out.push(m.id);
  }
  return out;
}
function playChain(ids, done) {
  if (!ids.length) { done(); return; }
  var id = ids.shift();
  startCutscene(id, function () { playChain(ids, done); });
}
var _s30_afterLevel = afterLevel;
afterLevel = function () {
  var lv = level, list = intermissionsFor(lv);
  if (!list.length || run30.done["after" + lv]) { _s30_afterLevel(); return; }
  run30.done["after" + lv] = 1;
  playChain(list, function () { _s30_afterLevel(); });
};

// effects that wait for the next room / hall
var _s30_setupDoors = setupDoors;
setupDoors = function (typesPool, doShuffle) {
  _s30_setupDoors(typesPool, doShuffle);
  if (run30.trueClues && gameMode === "campaign") {
    run30.trueClues = false;
    for (var i = 0; i < doorSlots.length; i++) {
      var d = doorSlots[i], real = d.treasure ? "treasure" : d.type;
      var lines = real === "treasure" ? ["Something glitters through the keyhole."] : DOOR_EVENTS.clues[real];
      if (lines) d.clue = { text: lines[Math.floor(Math.random() * lines.length)], honest: true, map: true };
    }
  }
  if (run30.freePicks && gameMode === "campaign" && roomStage === 1) {
    for (var j = 0; j < doorSlots.length; j++) if (doorSlots[j].type === "powerup" && !doorSlots[j].treasure && !doorSlots[j].mimic && Math.random() < 0.35) doorSlots[j].treasure = true;
  }
};
var medCrate = null;
var _s30_startEncounter = startEncounter;
startEncounter = function (type) {
  medCrate = null;
  _s30_startEncounter(type);
  if (gameMode !== "campaign" || gameState !== "encounter") return;
  if (type === "trap" && run30.keycard && roomKey) {
    run30.keycard = false; roomKey.found = true;
    floatText(playerCenterX(), PlayerY - 30, "TOBIN'S KEYCARD - THE LOCK IS OPEN", "#9ad8ff", 12);
  }
  if ((type === "trap" || type === "warroom") && run30.flags.wrenQuest && !run30.flags.medicine && level === 3) {
    var spots = (currentArena && (currentArena.keySpots || currentArena.itemSpots)) || [];
    var ok = spots.filter(function (s) { return !roomKey || Math.hypot(s[0] - roomKey.x, s[1] - roomKey.y) > 60; });
    var s = ok.length ? ok[Math.floor(Math.random() * ok.length)] : [CANVAS_W / 2, 300];
    medCrate = { x: s[0], y: s[1], t: 0 };
  }
  if (type === "trap" && run30.rocketNext) { run30.rocketNext = false; gadget.type = "rocket"; gadget.charges = 6; syncGadgetSlot(); }
  if (type === "warroom" && run30.rocketNext) { run30.rocketNext = false; gadget.type = "rocket"; gadget.charges = 6; syncGadgetSlot(); }
  if (type === "warroom" && run30.bossMul !== 1) {
    var mul = run30.bossMul; run30.bossMul = 1;
    for (var i = 0; i < enemies.length; i++) if (enemies[i].boss) { enemies[i].hp = Math.round(enemies[i].hp * mul); enemies[i].maxHp = Math.round(enemies[i].maxHp * mul); }
    run30.pendingBossMul = mul;
  }
};
// bosses that spawn a moment after the room starts
PRE_FRAME.push(function () {
  if (!run30.pendingBossMul || gameState !== "encounter") return;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.boss && !e._s30mul) { e._s30mul = true; e.hp = Math.round(e.hp * run30.pendingBossMul); e.maxHp = Math.round(e.maxHp * run30.pendingBossMul); run30.pendingBossMul = 0; }
  }
});
// free picks: chests open without the minigame
var _s30_startLockpick = startLockpick;
startLockpick = function () {
  if (run30.freePicks && gameMode === "campaign") { openChest(); return; }
  return _s30_startLockpick.apply(this, arguments);
};
// the medicine crate
function medNear() { return medCrate && Math.hypot(playerCenterX() - medCrate.x, playerCenterY() - medCrate.y) < 44; }
var _s30_interactTarget = interactTarget;
interactTarget = function () {
  var t = _s30_interactTarget();
  if (t) return t;
  if (gameState === "encounter" && medNear()) return { label: "Take the medicine", act: takeMedicine, x: medCrate.x, y: medCrate.y - 34 };
  return null;
};
function takeMedicine() {
  if (!medCrate) return;
  addSparks(medCrate.x, medCrate.y, "#ff9a9a", 18);
  playSfx("chest_open");
  floatText(medCrate.x, medCrate.y - 26, "MEDICINE FOR WREN", "#ffb4b4", 12);
  medCrate = null;
  run30.flags.medicine = true;
}
var _s30_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  _s30_drawEncounterScene.apply(this, arguments);
  if (!medCrate || !(gameState === "encounter" || gameState === "exitReady")) return;
  medCrate.t++;
  var x = medCrate.x, y = medCrate.y, b = Math.sin(medCrate.t * 0.12) * 1.5;
  ctx.save();
  ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y + 12, 16, 5, 0, 0, TWO_PI); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#e8e4da"; roundRect(ctx, x - 14, y - 10 + b, 28, 20, 4); ctx.fill();
  ctx.strokeStyle = "#3a3438"; ctx.lineWidth = 1.5; roundRect(ctx, x - 14, y - 10 + b, 28, 20, 4); ctx.stroke();
  ctx.fillStyle = "#d23c3c"; ctx.fillRect(x - 2.5, y - 7 + b, 5, 14); ctx.fillRect(x - 7, y - 2.5 + b, 14, 5);
  ctx.globalAlpha = 0.4 + 0.3 * Math.sin(medCrate.t * 0.2); ctx.strokeStyle = "#ffb4b4"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y + b, 22, 0, TWO_PI); ctx.stroke();
  ctx.restore();
  if (medNear()) drawWorldPrompt(x, y - 36, "[" + interactKeyLabel() + "]  Take the medicine", "#ffb4b4");
};
// a small prompt pill that registers itself as a bubble obstacle
var worldPrompts = [];
function drawWorldPrompt(x, y, txt, col) {
  ctx.save(); ctx.font = ufont(11, 700);
  var w = ctx.measureText(txt).width + 18, px = Math.max(8, Math.min(CANVAS_W - 8 - w, x - w / 2)), py = Math.max(100, y - 10);
  ctx.fillStyle = "rgba(8,10,14,0.85)"; roundRect(ctx, px, py, w, 20, 10); ctx.fill();
  ctx.strokeStyle = col || "#ffd35a"; ctx.lineWidth = 1; roundRect(ctx, px, py, w, 20, 10); ctx.stroke();
  ctx.fillStyle = col || "#ffe08a"; ctx.textAlign = "center"; ctx.fillText(txt, px + w / 2, py + 14);
  ctx.restore();
  worldPrompts.push({ x: px, y: py, w: w, h: 20, t: animClock });
}
if (typeof bubbleObstacles === "function") {
  var _s30_bubbleObstacles = bubbleObstacles;
  bubbleObstacles = function () {
    var o = _s30_bubbleObstacles();
    worldPrompts = worldPrompts.filter(function (r) { return animClock - r.t < 2; });
    for (var i = 0; i < worldPrompts.length; i++) o.push({ x: worldPrompts[i].x - 4, y: worldPrompts[i].y - 4, w: worldPrompts[i].w + 8, h: 28 });
    return o;
  };
}

// map clue: the whisper says so
var _s30_drawHallDoor = drawHallDoor;
drawHallDoor = function (d, i) {
  _s30_drawHallDoor.apply(this, arguments);
};

// ---------------------------------------------------------------------
// REACTIVE + EMOTIONAL LINES
// ---------------------------------------------------------------------
var REACT = { nearCd: 0, idleT: 0, idleCd: 0, screamCd: 0, cheerCd: 0, lastInput: 0 };
function noteInput() { REACT.idleT = 0; }
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("keydown", noteInput);
  document.addEventListener("mousedown", noteInput);
  document.addEventListener("mousemove", noteInput);
}
function lineKind(id) { var m = /_([a-z]+)\d*$/.exec(id || ""); return m ? m[1] : ""; }
PRE_FRAME.push(function () {
  if (REACT.nearCd > 0) REACT.nearCd--;
  if (REACT.idleCd > 0) REACT.idleCd--;
  if (REACT.screamCd > 0) REACT.screamCd--;
  if (REACT.cheerCd > 0) REACT.cheerCd--;
  if (paused) return;
  var g = typeof readPad === "function" ? readPad() : null;
  if (g) { for (var b = 0; b < g.buttons.length; b++) if (btnDown(g, b)) { noteInput(); break; }
           if (Math.abs(g.axes[0] || 0) > 0.3 || Math.abs(g.axes[1] || 0) > 0.3 || Math.abs(g.axes[2] || 0) > 0.3) noteInput(); }
  // near misses: an enemy shot slips past within a whisker
  if (gameState === "encounter" && !playerDead && typeof enemyShots !== "undefined") {
    var px = playerCenterX(), py = playerCenterY();
    for (var i = 0; i < enemyShots.length; i++) {
      var s = enemyShots[i], d = Math.hypot(s.x - px, s.y - py);
      if (d < 22) s._near = true;
      else if (s._near && !s._nearDone && d > 40) {
        s._nearDone = true;
        if (REACT.nearCd <= 0 && Math.random() < 0.45) { REACT.nearCd = 500; heroLine("near"); }
      }
    }
  }
  // idle: nobody touches anything in a quiet moment
  var quiet = gameState === "doors" || gameState === "exitReady" || (gameState === "encounter" && aliveEnemiesNow() === 0);
  if (quiet && (gameMode === "campaign" || gameMode === "survival")) {
    REACT.idleT++;
    if (REACT.idleT > 280 && REACT.idleCd <= 0) { REACT.idleCd = 1400; REACT.idleT = 0; heroLine("idle"); }
  } else REACT.idleT = 0;
});
function aliveEnemiesNow() { var n = 0; for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) n++; return n; }
var _s30_damagePlayer = damagePlayer;
damagePlayer = function (amount) {
  var before = playerHealth;
  var r = _s30_damagePlayer.apply(this, arguments);
  var lost = before - playerHealth;
  if (lost >= maxHealth * 0.2 && playerHealth > 0 && REACT.screamCd <= 0) { REACT.screamCd = 300; heroLine("scream", 0.75, { force: true }); }
  return r;
};
// cheering: rank ups at the tally, trophies in a room
var _s30_beginTally = beginTally;
beginTally = function () {
  _s30_beginTally.apply(this, arguments);
  if (tally && tally.rankAfter > tally.rankBefore) { stopVoice(); heroLine("cheer", 1, { force: true }); }
};
var _s30_awardTrophy = awardTrophy;
awardTrophy = function (id, silent) {
  var r = _s30_awardTrophy(id, silent);
  if (r && !silent && gameState === "encounter" && REACT.cheerCd <= 0) { REACT.cheerCd = 600; heroLine("cheer", 0.5); }
  return r;
};
// crying: the run is over for good
var _s30_enterGhostRealm = enterGhostRealm;
enterGhostRealm = function (kind) {
  var over = kind === "campaign" && gameMode === "campaign" && (run26.hardcore || run26.tokens <= 0);
  var r = _s30_enterGhostRealm(kind);
  if (over) { stopVoice(); heroLine("cry", 1, { force: true }); }
  return r;
};
// revenge: remember which boss beat you
function bossInRoom() { for (var i = 0; i < enemies.length; i++) if (enemies[i].boss && !enemies[i].dead && BOSS_VOICE[enemies[i].type] && enemies[i].type !== "mimic") return enemies[i]; return null; }
var _s30_startDeath = startDeath;
startDeath = function () {
  var b = encounterType === "warroom" ? bossInRoom() : null;
  if (b) bumpStat("beatenBy_" + b.type, 1);
  return _s30_startDeath.apply(this, arguments);
};
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused) return;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (!e.boss || e.dead || e._revChecked || e.state === "spawn" || e.state === "intro") continue;
    e._revChecked = true;
    if ((profile.stats["beatenBy_" + e.type] || 0) > 0 && BOSS_VOICE[e.type]) {
      e._revenge = true; e.vTaunt = true;                       // the revenge exchange replaces the usual taunt
      stopVoice();
      heroLine("revenge", 1, { force: true });
      VOX.queue.push({ id: BOSS_VOICE[e.type] + "_again", e: e, at: sndNow() + 400 });
    }
  }
});
var _s30_killEnemy = killEnemy;
killEnemy = function (e, noDrop) {
  var was = e && !e.dead;
  var r = _s30_killEnemy(e, noDrop);
  if (was && e._revenge) awardIf("revenge");
  return r;
};

// ---------------------------------------------------------------------
// SPEECH BUBBLE with a portrait (expression follows the kind of line)
// ---------------------------------------------------------------------
var LINE_EXPR = { ult: "angry", sig: "angry", rage: "angry", taunt: "angry", throw: "angry", revenge: "angry", scream: "hurt", low: "hurt", cry: "hurt",
                  lose: "hurt", near: "hurt", win: "happy", boss: "happy", cheer: "happy", meet: "happy", start: "calm", idle: "calm" };
drawSpeechBubble = function () {
  var c = VOX.cur;
  if (!c || !settings.subtitles || !c.text || /^cs_/.test(c.id)) return;
  if (!(gameState === "encounter" || gameState === "exitReady" || gameState === "dying" || gameState === "doors")) return;
  if (hudFx && hudFx.titleCard) return;
  var ax, ay;
  if (c.hero) {
    if (gameState === "doors") { if (typeof hall === "undefined" || !hall) return; ax = hall.x; ay = (typeof hallFloorY === "function" ? hallFloorY() : 380) - 80; }
    else { ax = playerCenterX(); ay = PlayerY - 6; }
  } else {
    var e = c.e;
    if (!e || (e.dead && e.deathTimer > 30)) return;
    var big = e.def && e.def.custom ? 70 : (e.h || 30) * 0.8 * (e.def && e.def.scale || 1);
    ax = e.x; ay = e.y - big;
  }
  var age = sndNow() - c.start, left = c.end - sndNow();
  var a = Math.max(0, Math.min(1, age / 120, left / 200));
  if (a <= 0) return;
  var pimg = c.hero ? portraitImg(settings.character, LINE_EXPR[lineKind(c.id)] || "calm") : null;
  var ps = pimg && imgReady(pimg) ? 34 : 0;
  ctx.save();
  ctx.font = ufont(11, 700);
  var words = c.text.split(" "), lines = [], line = "";
  for (var i = 0; i < words.length; i++) {
    var t = line ? line + " " + words[i] : words[i];
    if (ctx.measureText(t).width > 170 && line) { lines.push(line); line = words[i]; } else line = t;
  }
  if (line) lines.push(line);
  lines = lines.slice(0, 3);
  var tw = 0; for (var k = 0; k < lines.length; k++) tw = Math.max(tw, ctx.measureText(lines[k]).width);
  var nameH = c.speaker ? 11 : 0;
  var w = Math.max(tw, c.speaker ? ctx.measureText(c.speaker).width * 0.85 : 0) + 16 + (ps ? ps + 6 : 0), h = Math.max(lines.length * 13 + 9 + nameH, ps ? ps + 8 : 0);
  var obs = bubbleObstacles(), best = null, bestScore = 1e9;
  var cands = [[ax - w / 2, ay - h - 12], [ax - w + 14, ay - h - 16], [ax - 14, ay - h - 16], [ax - w - 26, ay - h / 2 + 10], [ax + 26, ay - h / 2 + 10],
               [ax - w / 2, ay + 62], [ax - w / 2, ay - h - 46], [ax - w / 2, ay - h - 84]];
  for (var j = 0; j < cands.length; j++) {
    var r = { x: Math.max(8, Math.min(CANVAS_W - 8 - w, cands[j][0])), y: Math.max(100, Math.min(CANVAS_H - 86 - h, cands[j][1])), w: w, h: h };
    var score = j * 2 + (Math.abs(r.y - cands[j][1]) + Math.abs(r.x - cands[j][0])) * 0.05;
    for (var o = 0; o < obs.length; o++) if (rectHit(r, obs[o])) score += 100;
    if (score < bestScore) { bestScore = score; best = r; }
  }
  var bx = best.x, by = best.y;
  ctx.globalAlpha = a;
  ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 6;
  ctx.fillStyle = c.hero ? "rgba(246,244,236,0.96)" : "rgba(40,16,16,0.94)";
  roundRect(ctx, bx, by, w, h, 8); ctx.fill();
  ctx.shadowBlur = 0;
  var tx = Math.max(bx + 10, Math.min(bx + w - 10, ax)), below = by > ay;
  ctx.beginPath();
  if (!below) { ctx.moveTo(tx - 6, by + h - 1); ctx.lineTo(tx + 6, by + h - 1); ctx.lineTo(Math.max(bx + 4, Math.min(bx + w - 4, ax)), Math.min(ay - 2, by + h + 9)); }
  else { ctx.moveTo(tx - 6, by + 1); ctx.lineTo(tx + 6, by + 1); ctx.lineTo(Math.max(bx + 4, Math.min(bx + w - 4, ax)), Math.max(ay + 2, by - 9)); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = c.hero ? "rgba(0,0,0,0.25)" : "#ff8a7a"; ctx.lineWidth = 1; roundRect(ctx, bx, by, w, h, 8); ctx.stroke();
  var lx = bx + 8;
  if (ps) {
    ctx.save(); roundRect(ctx, bx + 4, by + 4, ps, ps, 6); ctx.clip();
    ctx.fillStyle = "#2a2e38"; ctx.fillRect(bx + 4, by + 4, ps, ps);
    ctx.drawImage(pimg, bx + 4, by + 4, ps, ps);
    ctx.restore();
    lx = bx + ps + 10;
  }
  ctx.textAlign = "left";
  if (c.speaker) { ctx.font = ufont(8.5, 800); ctx.fillStyle = c.hero ? "#7a5a12" : "#ff9a8a"; ctx.fillText(c.speaker.toUpperCase(), lx, by + 11); }
  ctx.font = ufont(11, 700); ctx.fillStyle = c.hero ? "#1a1c22" : "#ffe8e0";
  for (var m = 0; m < lines.length; m++) ctx.fillText(lines[m], lx, by + 13 + nameH + m * 13);
  ctx.restore();
  VOX.bubble = best;
};
// preload the fighter's portraits with the room
var _s30_startEncounter2 = startEncounter;
startEncounter = function (type) {
  ["calm", "angry", "hurt", "happy"].forEach(function (e) { portraitImg(settings.character, e); });
  ["near1", "revenge1", "revenge2", "idle1", "scream1", "cheer1", "cry1"].forEach(function (k) { preloadVoice(settings.character + "_" + k); });
  return _s30_startEncounter2(type);
};
