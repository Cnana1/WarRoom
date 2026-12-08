// =====================================================================
// WAR ROOM - STEP 61: EVERY KIND OF ROOM HAS ITS OWN PEOPLE
//   Three new characters, each tied to one kind of room, met once per level
//   in whichever rooms you choose.  What you decide comes back later.
//
//   TRAP ROOMS   - PELL, the Crown's prisoner.  He is caged in the room as
//                  bait.  Clear the waves, then talk to him (F):
//                    Free him   -> he patches you up (+25% health) and his
//                                  tip adds 5 s to your next key hunt
//                    Leave him  -> you take his hidden rations (+XP)
//                  Free him 3 times and his people weaken the Ashen
//                  Dragon (-15% health).  Leave him twice and he sells
//                  your route: the next trap waves bring 2 more enemies.
//   WAR ROOMS    - CAPTAIN VEY, a scout.  She briefs you before the boss:
//                    Take the intel  -> the boss takes 15% more damage
//                    Send her squad  -> the boss starts at 85% health, but
//                                       her squad gets hurt (twice and she
//                                       is out of the war)
//                  Still standing at the end, she brings her squad to the
//                  final fight and clears the dragon's court once.
//   POWER-UP     - MOTHER SEFA, keeper of the altars.  Talk to her (F):
//   ROOMS            Blood offering -> -10 max health, +1 random perk rank
//                    A blessing     -> full health
//                    An old story   -> XP and a piece of the Crown's history
//                  Three offerings and she grants the Ward of the Shrine:
//                  once this run, a killing blow leaves you at 1 health.
//   Campaign only.  Each character speaks differently early, mid and late
//   in the war, and remembers what you did.
// =====================================================================

NPCS.pell = { name: "Pell", title: "Crown Prisoner", voice: "pell", col: "#d6c6a4",
  bio: "A courier the Crown caught carrying letters for the resistance. Now it chains him in its trap rooms as bait." };
NPCS.vey = { name: "Captain Vey", title: "Scout Captain", voice: "vey", col: "#8fd08a",
  bio: "Leads the last free scout squad. Has watched every warlord of the Crown fight, and written down how they move." };
NPCS.sefa = { name: "Mother Sefa", title: "Altar Keeper", voice: "sefa", col: "#c9a6ff",
  bio: "Tends the old altars the Crown never managed to break. Says the altars choose who they help. Says it like a warning." };
NPC_BY_NAME["Pell"] = "pell"; NPC_BY_NAME["Captain Vey"] = "vey"; NPC_BY_NAME["Mother Sefa"] = "sefa";

var LEVEL_BG = { 1: "outpost", 2: "sewer", 3: "ember", 4: "citadel", 5: "space", 6: "jungle", 7: "sea", 8: "spire" };
function roomTier() { return level <= 3 ? 1 : level <= 6 ? 2 : 3; }
function rs() { var f = run30.flags; if (!f.rs) f.rs = { met: {}, pellFreed: 0, pellLeft: 0, veyMet: 0, veyWounds: 0, sefaOffer: 0, ward: 0, wardUsed: 0, betray: 0 }; return f.rs; }
function rsOn() { return gameMode === "campaign"; }
function metThisLevel(who) { return !!rs().met[who + level]; }
function markMet(who) { rs().met[who + level] = 1; }

// ---------------------------------------------------------------------
// the scenes (built for the current level when you meet them)
// ---------------------------------------------------------------------
var PELL_TEXT = {
  1: ["You cleared them all? Then you're the first. The Crown chains me in every trap room it builds. Bait, they call me.",
      "I carried letters for the resistance before they caught me. Get me out and I'll tell you how their key rooms work."],
  2: ["You again! They moved me further up the line. I listen to the guards while they think I'm asleep.",
      "The Crown has eyes in every village it burned. Free me and I'll pass on what I've heard."],
  3: ["This is the last cage on the line. Past here there's only the spire and the thing that sits on top of it.",
      "My people are still out there. Free me one more time and they'll know where to strike."]
};
var PELL_LEFT = ["You walked past me last time. I heard your boots. I'm not angry. Not yet.", "Twice now. The Crown's men offered me bread for your route. I'm hungry."];
var VEY_TEXT = {
  rook: ["Captain Rook. Fast on his feet, slow to turn. Circle left and he swings at air.", "Rook doesn't fight fair. Neither should you."],
  warden: ["The Warden poisons the water and waits. Don't stand in his green.", "His chains are slow. Bait the swing, then punish."],
  drake: ["The Ember Drake breathes in a fan. Stand close and to the side.", "Its belly scales are thin. Every hit there counts double, nearly."],
  regent: ["The Frost Regent freezes the floor before she strikes. Watch the ice.", "Break her guards first and she has nowhere to hide."],
  dreadnought: ["That's the flagship. Its guns track you; its hull doesn't.", "Hit the cannons when they glow."],
  golem: ["The Ruin Golem wears stone plates. Break them and it's soft underneath.", "It calls the jungle when hurt. Thin the stalkers fast."],
  leviathan: ["The Leviathan only bites when it surfaces. Fight the water, not the beast.", "When the deck spins, run along the rail, not across it."],
  dragon: ["The Ashen Dragon's champion guards this hall. Beat him and the spire opens.", "This is the end of the line, soldier. Make it count."],
  sentinel: ["The Obsidian Champion. All armour, no patience.", "Hit him from behind or not at all."]
};
var SEFA_TEXT = {
  1: ["Slowly, child. The altars hear footsteps long before they see faces.", "They will give you one gift. I can give you another, if you will pay for it."],
  2: ["Still alive. The altars are pleased, and so am I.", "Every war ends at an altar, child. Choose what you leave on this one."],
  3: ["The spire's shadow reaches even here now. The altars are frightened. So am I.", "Whatever you carry up that mountain, carry it with both hands."]
};
var SEFA_STORY = [
  "The first Crown was a gift, they say. A circlet of embers given to a king to keep his people warm. He kept it lit with villages.",
  "When the last king died, the crown would not cool. It found a dragon instead, and the dragon found it hungry.",
  "Every altar you see was built by someone who stood against it. That is why the Crown cannot break them. They are made of no."
];
function bossIdHere() {
  var b = typeof bossOf === "function" ? bossOf() : null;
  if (b) return b.champion ? "sentinel" : b.type;
  var c = levelCfg(); return c ? (level >= LEVELS_TOTAL && !(typeof throneActive === "function" && throneActive()) ? "sentinel" : c.boss) : "rook";
}
function buildPellScene() {
  var R = rs(), t = roomTier(), bg = LEVEL_BG[clampLevel()] || "dark", lines = PELL_TEXT[t].slice();
  if (R.pellLeft >= 1 && R.pellFreed === 0) lines[0] = PELL_LEFT[Math.min(1, R.pellLeft - 1)];
  else if (R.pellFreed >= 1) lines[0] = (R.pellFreed >= 2 ? "Twice you've cut my chains. " : "You freed me once already. ") + lines[0].replace(/^You (cleared them all\? Then you're the first\.|again!) ?/, "");
  CUTSCENES.room_pell = { title: "Trap Room: The Prisoner", panels: [
    { bg: bg, b: { k: "npc", id: "pell", dir: 3 }, who: "Pell", e: R.pellLeft > R.pellFreed ? "angry" : "hurt", text: lines[0] },
    { bg: bg, a: { k: "player", dir: 0 }, b: { k: "npc", id: "pell", dir: 3 }, who: "Pell", e: "calm", text: lines[1],
      choice: [ { id: "free", label: "Free him", desc: "+25% health now, and +5 s on your next key hunt." + (R.pellFreed === 2 ? " His people will weaken the dragon." : "") },
                { id: "leave", label: "Take his rations", desc: "Gain " + (40 + 15 * level) + " XP. He will remember." } ] } ] };
}
function buildVeyScene() {
  var R = rs(), bg = LEVEL_BG[clampLevel()] || "dark", id = bossIdHere(), L = VEY_TEXT[id] || VEY_TEXT.rook;
  var first = R.veyMet === 0 ? "Captain Vey, free scouts. Keep your head down and listen. " : R.veyWounds ? "My squad's still patching up from last time. " : "Good, you made it. ";
  CUTSCENES.room_vey = { title: "War Room: The Scout", panels: [
    { bg: bg, b: { k: "npc", id: "vey", dir: 3 }, who: "Captain Vey", e: R.veyWounds ? "hurt" : "calm", text: first + L[0] },
    { bg: bg, a: { k: "player", dir: 0 }, b: { k: "npc", id: "vey", dir: 3 }, who: "Captain Vey", e: "angry", text: L[1] + " How do you want to do this?",
      choice: [ { id: "intel", label: "Take the intel", desc: "The boss takes 15% more damage from you." },
                { id: "flank", label: "Send her squad", desc: "The boss starts at 85% health - but the squad gets hurt." + (R.veyWounds >= 1 ? " Once more and Vey is out." : "") } ] } ] };
}
function buildSefaScene() {
  var R = rs(), t = roomTier(), bg = LEVEL_BG[clampLevel()] || "dark", L = SEFA_TEXT[t];
  CUTSCENES.room_sefa = { title: "Power-Up Room: The Altar Keeper", panels: [
    { bg: bg, b: { k: "npc", id: "sefa", dir: 3 }, who: "Mother Sefa", e: "calm", text: L[0] },
    { bg: bg, a: { k: "player", dir: 0 }, b: { k: "npc", id: "sefa", dir: 3 }, who: "Mother Sefa", e: "happy", text: L[1],
      choice: [ { id: "blood", label: "A blood offering", desc: "-10 max health for this run, +1 rank of a random perk." + (R.sefaOffer === 2 ? " A third offering earns her ward." : "") },
                { id: "bless", label: "Ask for a blessing", desc: "Heal to full health." },
                { id: "story", label: "Hear an old story", desc: "Gain " + (50 + 20 * level) + " XP and learn about the Crown." } ] } ] };
}
// effects of the choices
CHOICE_FX.room_pell = {
  free: function () { var R = rs(); R.pellFreed++; R.pellTip = 1; playerHealth = Math.min(maxHealth, playerHealth + Math.ceil(maxHealth * 0.25)); floatText(playerCenterX(), PlayerY - 30, "PELL IS FREE", NPCS.pell.col, 12); if (R.pellFreed >= 3) awardIf("pell"); },
  leave: function () { var R = rs(); R.pellLeft++; levelXp += 40 + 15 * level; if (R.pellLeft >= 2) R.betray = 1; floatText(playerCenterX(), PlayerY - 30, "+" + (40 + 15 * level) + " XP", "#ffd35a", 12); }
};
CHOICE_FX.room_vey = {
  intel: function () { rs().veyMet++; run30.flags.veyIntel = level; },
  flank: function () { var R = rs(); R.veyMet++; R.veyWounds++; run30.flags.veyFlank = level; }
};
CHOICE_FX.room_sefa = {
  blood: function () {
    var R = rs(); R.sefaOffer++;
    run30.maxBonus = (run30.maxBonus || 0) - 10; recomputeStats(); playerHealth = Math.min(playerHealth, maxHealth);
    var pool = PERKS.filter(function (p) { return perkRank(p.id) < (p.max || PERK_MAX_RANK); });
    if (pool.length) { var p = pool[Math.floor(Math.random() * pool.length)]; perkRanks[p.id] = perkRank(p.id) + 1; recomputeStats(); floatText(playerCenterX(), PlayerY - 30, p.name + " +1", "#c9a6ff", 12); }
    if (R.sefaOffer >= 3 && !R.ward) { R.ward = 1; awardIf("sefa"); if (typeof showTitleCard === "function") showTitleCard("MOTHER SEFA", "WARD OF THE SHRINE", themeId()); }
  },
  bless: function () { playerHealth = maxHealth; if (typeof resetPlayerStatus === "function") { var hp = playerHealth; resetPlayerStatus(); playerHealth = hp; } floatText(playerCenterX(), PlayerY - 30, "BLESSED", "#c9a6ff", 12); },
  story: function () {
    var R = rs(); levelXp += 50 + 20 * level; R.story = (R.story || 0) + 1;
    var line = SEFA_STORY[(R.story - 1) % SEFA_STORY.length];
    CUTSCENES.room_sefa_story = { title: "Mother Sefa's Story", panels: [{ bg: "dark", b: { k: "npc", id: "sefa", dir: 3 }, who: "Mother Sefa", e: "calm", text: line }] };
    _sefaStoryNext = true;
  }
};
var _sefaStoryNext = false;
function playRoomScene(id, after) {
  var back = gameState;
  startCutscene(id, function () {
    if (_sefaStoryNext) { _sefaStoryNext = false; startCutscene("room_sefa_story", function () { gameState = back; clearPointerInput(); if (after) after(); }); return; }
    gameState = back; clearPointerInput(); if (after) after();
  });
}

// ---------------------------------------------------------------------
// Pell's cage (trap rooms)
// ---------------------------------------------------------------------
var pellCage = null;
var CAGE_BOX = { ox: -22, oy: -6, w: 44, h: 26 };
function pickFreeSpot(avoid) {
  var spots = ((currentArena && currentArena.itemSpots) || []).concat((currentArena && currentArena.keySpots) || []);
  var ps = currentArena && currentArena.playerStart ? currentArena.playerStart : [320, 430];
  var good = spots.filter(function (s) {
    if (Math.hypot(s[0] - ps[0], s[1] - ps[1]) < 120) return false;
    for (var i = 0; i < avoid.length; i++) if (avoid[i] && Math.hypot(s[0] - avoid[i][0], s[1] - avoid[i][1]) < 90) return false;
    return !rectBlocked(s[0] + CAGE_BOX.ox, s[1] + CAGE_BOX.oy, CAGE_BOX.w, CAGE_BOX.h);
  });
  return good.length ? good[Math.floor(Math.random() * good.length)] : null;
}
var _s61_startEncounter = startEncounter;
startEncounter = function (type) {
  pellCage = null; sefaSpot = null;
  if (gameState !== "revealing") return _s61_startEncounter.apply(this, arguments);     // people are only met in rooms you walk into through a door
  // Vey briefs you before the war room's boss (and before its intro scene)
  if (type === "warroom" && rsOn() && !metThisLevel("vey") && rs().veyWounds < 2 && !(typeof throneActive === "function" && throneActive()) && settingsAllowStory()) {
    markMet("vey"); buildVeyScene();
    var self = this, args = arguments;
    startCutscene("room_vey", function () { gameState = "revealing"; startEncounter.apply(self, args); });
    return;
  }
  var r = _s61_startEncounter.apply(this, arguments);
  if (gameState !== "encounter" || !rsOn()) return r;
  if (type === "trap" && !metThisLevel("pell")) {
    var kk = roomKey || (typeof keyStash !== "undefined" ? keyStash : null);
    var s = pickFreeSpot([kk ? [kk.x, kk.y] : null, typeof medCrate !== "undefined" && medCrate ? [medCrate.x, medCrate.y] : null]);
    if (s) pellCage = { x: s[0], y: s[1], t: 0 };
  }
  if (type === "powerup" && !metThisLevel("sefa")) {
    var av = (typeof altars !== "undefined" ? altars : []).map(function (a) { return [a.x, a.y]; });
    if (typeof challenge !== "undefined" && challenge) av.push([challenge.x, challenge.y]);
    if (typeof chest !== "undefined" && chest) av.push([chest.x, chest.y]);
    var sp = pickFreeSpot(av) || [CANVAS_W / 2, 190];
    if (!rectBlocked(sp[0] - 12, sp[1] - 4, 24, 18)) sefaSpot = { x: sp[0], y: sp[1], t: 0 };
  }
  return r;
};
function settingsAllowStory() { return true; }                       // story beats are part of the run, even with cutscenes off
// the boss reacts to Vey's plan
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || !rsOn() || encounterType !== "warroom") return;
  var b = typeof bossOf === "function" ? bossOf() : null; if (!b || b._vey) return;
  b._vey = 1;
  if (run30.flags.veyFlank === level) { b.hp = Math.round(b.hp * 0.85); floatText(b.x, b.y - 50, "VEY'S SQUAD HIT IT FIRST", NPCS.vey.col, 11); }
  if (run30.flags.veyIntel === level) b.veyIntel = true;
  if (rs().pellFreed >= 3 && b.type === "dragon") { b.hp = Math.round(b.hp * 0.85); floatText(b.x, b.y - 66, "PELL'S PEOPLE CUT ITS CHAINS", NPCS.pell.col, 11); }
});
var _s61_damageEnemy = damageEnemy;
damageEnemy = function (e, amount) {
  if (e && e.veyIntel && !ultBusy) { var a = Array.prototype.slice.call(arguments); a[1] = amount * 1.15; return _s61_damageEnemy.apply(this, a); }
  return _s61_damageEnemy.apply(this, arguments);
};
// Pell's betrayal: bigger trap waves
var _s61_buildWaveQueue = buildWaveQueue;
buildWaveQueue = function (i) {
  var q = _s61_buildWaveQueue.apply(this, arguments);
  if (rsOn() && rs().betray && encounterType === "trap" && q && q.length) { var pool = q.filter(function (t) { return ENEMY_TYPES[t] && !ENEMY_TYPES[t].boss; }); for (var k = 0; k < 2 && pool.length; k++) q.push(pool[k % pool.length]); }
  return q;
};
// Pell's tip: +5 s on the next key hunt
var _s61_revealKey = revealKey;
revealKey = function () {
  var r = _s61_revealKey.apply(this, arguments);
  if (keyHunt && rsOn() && rs().pellTip) { rs().pellTip = 0; keyHunt.t += 300; keyHunt.max += 300; floatText(playerCenterX(), PlayerY - 44, "PELL'S TIP: +5 s", NPCS.pell.col, 11); if (typeof showTitleCard === "function") showTitleCard("ALL WAVES CLEARED", "FIND THE KEY  -  " + fmtTime(keyHunt.t) + "  (PELL'S TIP)", themeId()); }
  return r;
};
// safety: once the waves are cleared the key always shows (never a room with nothing to find)
PRE_FRAME.push(function () {
  if (gameState === "encounter" && encounterType === "trap" && trapCleared && typeof keyStash !== "undefined" && keyStash && !paused) revealKey();
});
// Vey's squad at the very end: clears the dragon's court once
PRE_FRAME.push(function () {
  if (!rsOn() || gameState !== "encounter" || rs().veyWounds >= 2 || rs().veyMet < 2 || rs().veyVolley) return;
  var d = enemies.filter(function (e) { return e.type === "dragon" && !e.dead; })[0];
  if (!d || !(d.hp < d.maxHp * 0.66)) return;
  var adds = enemies.filter(function (e) { return !e.dead && !e.boss; });
  if (adds.length < 2) return;
  rs().veyVolley = 1;
  ultBusy = true; for (var i = 0; i < adds.length; i++) damageEnemy(adds[i], 80, adds[i].x, adds[i].y - 40, 0); ultBusy = false;
  if (typeof showTitleCard === "function") showTitleCard("CAPTAIN VEY", "SQUAD, FIRE!", themeId());
  playSfx("cannon_fire", { vol: 0.8 });
});
// Sefa's ward: one killing blow leaves you at 1 health
var _s61_startDeath = startDeath;
startDeath = function () {
  if (rsOn() && rs().ward && !rs().wardUsed && gameState === "encounter") {
    rs().wardUsed = 1; playerHealth = 1; playerInvuln = 90;
    floatText(playerCenterX(), PlayerY - 30, "SEFA'S WARD HOLDS", "#c9a6ff", 12); addSparks(playerCenterX(), playerCenterY(), "#c9a6ff", 26);
    return;
  }
  return _s61_startDeath.apply(this, arguments);
};

// ---------------------------------------------------------------------
// talking (F / A) + solid bodies + drawing
// ---------------------------------------------------------------------
var sefaSpot = null;
function pellNear() { return pellCage && !pellCage.done && Math.hypot(playerCenterX() - pellCage.x, playerCenterY() - pellCage.y) < 56; }
function sefaNear() { return sefaSpot && !sefaSpot.done && Math.hypot(playerCenterX() - sefaSpot.x, playerCenterY() - sefaSpot.y) < 52; }
function wavesDone() { return trapCleared || (wave.index >= TRAP_WAVES.length - 1 && wave.queue.length === 0 && aliveEnemies() === 0); }
var _s61_interactTarget = interactTarget;
interactTarget = function () {
  var t = _s61_interactTarget.apply(this, arguments);
  if (t || gameState !== "encounter") return t;
  if (pellNear() && wavesDone()) return { label: "Talk to Pell", act: function () { markMet("pell"); buildPellScene(); var c = pellCage; playRoomScene("room_pell", function () { if (c) c.done = true; }); }, x: pellCage.x, y: pellCage.y - 50 };
  if (sefaNear()) return { label: "Talk to Mother Sefa", act: function () { markMet("sefa"); buildSefaScene(); playRoomScene("room_sefa", function () { if (sefaSpot) sefaSpot.done = true; }); }, x: sefaSpot.x, y: sefaSpot.y - 52 };
  return null;
};
var _s61_arenaObstacles = arenaObstacles;
arenaObstacles = function () {
  var base = _s61_arenaObstacles.apply(this, arguments);
  if (!(gameState === "encounter" || gameState === "exitReady")) return base;
  var extra = [];
  if (pellCage) extra.push([pellCage.x + CAGE_BOX.ox, pellCage.y + CAGE_BOX.oy, CAGE_BOX.w, CAGE_BOX.h]);
  if (sefaSpot) extra.push([sefaSpot.x - 12, sefaSpot.y - 4, 24, 18]);
  if (!extra.length) return base;
  var fx = PlayerX + PLAYER_FEET.ox, fy = PlayerY + PLAYER_FEET.oy;
  extra = extra.filter(function (r) { return !rectsOverlap(fx, fy, PLAYER_FEET.w, PLAYER_FEET.h, r[0], r[1], r[2], r[3]); });
  return extra.length ? base.concat(extra) : base;
};
function drawNpcWorld(id, x, y, dirRow, size) {
  var im = imgCached("hd6/npcs/" + id + ".png");
  if (!imgReady(im)) return;
  // the figure sits in the middle of a 576 px frame: crop to it (x 180..396, y 80..352 of the row)
  var fw = im.width, k = fw / 576, bob = Math.sin(animClock * 0.08) * 1.2, w = size * 216 / 272;
  ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, size * 0.3, size * 0.09, 0, 0, TWO_PI); ctx.fill(); ctx.restore();
  ctx.drawImage(im, 180 * k, dirRow * fw + 80 * k, 216 * k, 272 * k, x - w / 2, y - size * 0.974 + bob, w, size);
}
function drawPellBody() {
  var c = pellCage;
  if (!c.done) drawNpcWorld("pell", c.x, c.y + 10, 2, 50);
  ctx.save(); ctx.strokeStyle = c.done ? "rgba(120,110,96,0.6)" : "#6b6256"; ctx.lineWidth = 3;
  ctx.strokeRect(c.x - 22, c.y - 46, 44, 60);
  for (var i = 1; i < 5; i++) { if (c.done && i === 2) continue; ctx.beginPath(); ctx.moveTo(c.x - 22 + i * 8.8, c.y - 46); ctx.lineTo(c.x - 22 + i * 8.8, c.y + 14); ctx.stroke(); }
  ctx.restore();
}
function drawSefaBody() {
  var s = sefaSpot;
  ctx.save(); ctx.globalAlpha = 0.25 + 0.12 * Math.sin(s.t * 0.05); ctx.fillStyle = "#c9a6ff"; ctx.beginPath(); ctx.ellipse(s.x, s.y + 6, 22, 7, 0, 0, TWO_PI); ctx.fill(); ctx.restore();
  drawNpcWorld("sefa", s.x, s.y + 8, 2, 50);
}
// the bodies are drawn behind or in front of you depending on who stands lower
var _s61_drawActors = drawActors;
drawActors = function () {
  var feet = PlayerY + PlayerHeight, late = [];
  if (pellCage) { if (pellCage.y + 14 <= feet) drawPellBody(); else late.push(drawPellBody); }
  if (sefaSpot) { if (sefaSpot.y + 8 <= feet) drawSefaBody(); else late.push(drawSefaBody); }
  var r = _s61_drawActors.apply(this, arguments);
  for (var i = 0; i < late.length; i++) late[i]();
  return r;
};
var _s61_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  _s61_drawEncounterScene.apply(this, arguments);
  if (!(gameState === "encounter" || gameState === "exitReady")) return;
  if (pellCage) { pellCage.t++; if (!pellCage.done && pellNear()) drawWorldPrompt(pellCage.x, pellCage.y - 66, wavesDone() ? "[" + interactKeyLabel() + "]  Talk to Pell" : "Pell (caged) - clear the waves first", NPCS.pell.col); }
  if (sefaSpot) { sefaSpot.t++; if (!sefaSpot.done && sefaNear()) drawWorldPrompt(sefaSpot.x, sefaSpot.y - 62, "[" + interactKeyLabel() + "]  Talk to Mother Sefa", "#c9a6ff"); }
};
// trophies + Book
TROPHIES.push({ id: "pell", name: "Unchained", desc: "Free Pell three times in one run." },
              { id: "sefa", name: "Ward of the Shrine", desc: "Earn Mother Sefa's ward." });
if (typeof STORY_ORDER !== "undefined") STORY_ORDER.push("room_pell", "room_vey", "room_sefa");
buildPellScene(); buildVeyScene(); buildSefaScene();       // so the Book can replay them
