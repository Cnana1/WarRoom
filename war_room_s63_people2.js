// =====================================================================
// WAR ROOM - STEP 63: THE ROOM PEOPLE, PROPERLY (builds on step 61)
//   * you can talk to Pell and Mother Sefa after the room is won too (after
//     the key is in your hand, an altar is claimed or the chest is open) -
//     so talking and opening the treasure work in any order.  The
//     controller's A button works there as well.
//   * they always find a free spot to stand, in every arena (no more rooms
//     where they silently fail to appear); Sefa stays out of Mimic rooms
//   * every line they say is voiced: the scenes are now fixed variants
//     (one per tier / boss / situation) so each has a recorded voice
//   * Mother Sefa is no longer a shop.  Each visit is one of:
//       an OFFERING  (blood offering / blessing / story - as before)
//       a REQUEST    she asks YOU for help with a task in your next fight
//                    room (thin the hounds, keep your strength up, be
//                    quick); do it and she rewards you (+1 perk rank, a
//                    heal) and it counts toward her Ward
//       a MEMORY     she just talks - lore about the Crown, Pell, Vey and
//                    the dragon - and the visit gives a little XP
//     never the same kind twice in a row, and no line repeats in a run
//   * long story lines shrink to fit the dialogue box (never off screen)
// =====================================================================

VOICE_SPEAKERS["Pell"] = "pell"; VOICE_SPEAKERS["The Obsidian Champion"] = "champion"; VOICE_SPEAKERS["Captain Vey"] = "vey"; VOICE_SPEAKERS["Mother Sefa"] = "sefa";

// ---------------------------------------------------------------------
// fixed scenes (voiced).  A runtime scene can borrow their panels: each
// borrowed panel carries vo = "<scene>_<panel>" for its voice file.
// ---------------------------------------------------------------------
function rsPanel(bg, id, who, e, text, withPlayer) {
  var p = { bg: bg, b: { k: "npc", id: id, dir: 3 }, who: who, e: e, text: text };
  if (withPlayer) p.a = { k: "player", dir: 0 };
  return p;
}
function rsScene(id, title, bg, npc, who, lines) {
  CUTSCENES[id] = { title: title, roomVo: true, panels: lines.map(function (l, i) { return rsPanel(bg, npc, who, l[0], l[1], i > 0); }) };
}
// Pell
rsScene("rp_t1", "Trap Room: The Prisoner", "sewer", "pell", "Pell", [["hurt", PELL_TEXT[1][0]], ["calm", PELL_TEXT[1][1]]]);
rsScene("rp_t2", "Trap Room: The Prisoner", "citadel", "pell", "Pell", [["hurt", PELL_TEXT[2][0]], ["calm", PELL_TEXT[2][1]]]);
rsScene("rp_t3", "Trap Room: The Prisoner", "spire", "pell", "Pell", [["hurt", PELL_TEXT[3][0]], ["calm", PELL_TEXT[3][1]]]);
rsScene("rp_left1", "Trap Room: The Prisoner", "dark", "pell", "Pell", [["angry", PELL_LEFT[0]], ["calm", "Still, a cage is a cage. Let me out, or take what you came for."]]);
rsScene("rp_left2", "Trap Room: The Prisoner", "dark", "pell", "Pell", [["angry", PELL_LEFT[1]], ["hurt", "So. Last chance, soldier. Open the cage, or walk away again."]]);
rsScene("rp_freed1", "Trap Room: The Prisoner", "dark", "pell", "Pell", [["happy", "You freed me once already. They caught me again at the next checkpoint."], ["calm", "The guards say the dragon is getting nervous. Get me out and I'll find out why."]]);
rsScene("rp_freed2", "Trap Room: The Prisoner", "dark", "pell", "Pell", [["happy", "Twice you've cut my chains. I think the Crown takes it personally now."], ["calm", "My people are ready. One more push and they'll know exactly where to strike."]]);
// Vey: a greeting, then the boss briefing
rsScene("rv_hi1", "War Room: The Scout", "dark", "vey", "Captain Vey", [["calm", "Captain Vey, free scouts. Keep your head down and listen."]]);
rsScene("rv_hi2", "War Room: The Scout", "dark", "vey", "Captain Vey", [["calm", "Good, you made it. My squad's been watching this one for days."]]);
rsScene("rv_hi3", "War Room: The Scout", "dark", "vey", "Captain Vey", [["hurt", "My squad's still patching up from last time. We can still help. Carefully."]]);
for (var _vb in VEY_TEXT) rsScene("rv_" + _vb, "War Room: The Scout", "dark", "vey", "Captain Vey", [["calm", VEY_TEXT[_vb][0]], ["angry", VEY_TEXT[_vb][1] + " How do you want to do this?"]]);
// Sefa
rsScene("rs_offer1", "Power-Up Room: The Altar Keeper", "dark", "sefa", "Mother Sefa", [["calm", SEFA_TEXT[1][0]], ["happy", SEFA_TEXT[1][1]]]);
rsScene("rs_offer2", "Power-Up Room: The Altar Keeper", "dark", "sefa", "Mother Sefa", [["calm", SEFA_TEXT[2][0]], ["happy", SEFA_TEXT[2][1]]]);
rsScene("rs_offer3", "Power-Up Room: The Altar Keeper", "dark", "sefa", "Mother Sefa", [["calm", SEFA_TEXT[3][0]], ["happy", SEFA_TEXT[3][1]]]);
for (var _si = 0; _si < SEFA_STORY.length; _si++) rsScene("rs_story" + (_si + 1), "Mother Sefa's Story", "dark", "sefa", "Mother Sefa", [["calm", SEFA_STORY[_si]]]);
var SEFA_ASKS = [
  { id: "hounds", lines: [["hurt", "The Crown's hounds have been sniffing round my altar. I am old, child, and they are many."],
                          ["calm", "Thin them out for me in your next fight. Ten of them. I'll make it worth your while."]],
    need: 10, label: "Defeat 10 enemies in your next fight room" },
  { id: "bell", lines: [["calm", "There's a shrine bell buried in this level's rubble. The Crown silenced it years ago."],
                        ["happy", "Win your next fight without falling below half your strength, and the bell rings again."]],
    need: 0.5, label: "Win your next fight room without dropping below half health" },
  { id: "swift", lines: [["angry", "The dragon feeds on fear, and fear grows while we wait. I need it to see us move."],
                         ["calm", "Win your next fight quickly. Ninety heartbeats, no more. Let the spire hear it."]],
    need: 90 * 60, label: "Win your next fight room in under 1:30" }
];
SEFA_ASKS.forEach(function (a, i) { rsScene("rs_ask" + (i + 1), "Power-Up Room: A Request", "dark", "sefa", "Mother Sefa", a.lines); });
var SEFA_LORE = [
  [["calm", "Before the Crown, these halls were a school. Children learned their letters where you now spill blood."],
   ["calm", "Some of the old lessons are still carved under the soot. Read them, if you live long enough."]],
  [["happy", "Captain Vey's mother kept this altar before me. She was braver than her daughter knows."],
   ["calm", "Don't tell Vey I said so. She'd only fight harder, and she fights hard enough already."]],
  [["calm", "Pell thinks the Crown caught him by chance. It didn't. His letters carried the dragon's true name."],
   ["angry", "Names have weight, child. That's why the Crown burns every book it finds."]],
  [["calm", "The dragon was not always cruel. It was cold, once, and someone gave it fire."],
   ["hurt", "That is the oldest lesson there is. Be careful what you give to something hungry."]],
  [["happy", "Mags brought me bread last winter. Burnt on one side, raw on the other. I ate every crumb."],
   ["calm", "Kindness is a weapon the Crown never learned to use. Keep yours sharp."]]
];
SEFA_LORE.forEach(function (l, i) { rsScene("rs_lore" + (i + 1), "Power-Up Room: Mother Sefa Remembers", "dark", "sefa", "Mother Sefa", l); });

// runtime scene from fixed ones: borrowed panels keep their voice ids; bg follows the level
function rsCompose(runtimeId, title, parts, choice) {
  var bg = LEVEL_BG[clampLevel()] || "dark", panels = [];
  parts.forEach(function (sid) {
    CUTSCENES[sid].panels.forEach(function (p, i) { var q = JSON.parse(JSON.stringify(p)); q.bg = bg; q.vo = sid + "_" + i; panels.push(q); });
  });
  if (panels.length > 1) panels[panels.length - 1].a = { k: "player", dir: 0 };
  if (choice) panels[panels.length - 1].choice = choice;
  CUTSCENES[runtimeId] = { title: title, panels: panels };
}
// the voice for a borrowed panel
var _s63_sayLine = sayLine;
sayLine = function (id, e, opts) {
  if (typeof cutscene !== "undefined" && cutscene && /^cs_/.test(id)) {
    var p = cutscene.def.panels[cutscene.i];
    if (p && p.vo && id === "cs_" + cutscene.id + "_" + cutscene.i) return _s63_sayLine.call(this, "cs_" + p.vo, e, opts);
  }
  return _s63_sayLine.apply(this, arguments);
};

// ---------------------------------------------------------------------
// the three builders, now picking a fixed variant
// ---------------------------------------------------------------------
buildPellScene = function () {
  var R = rs(), sid;
  if (R.pellLeft > R.pellFreed && R.pellLeft >= 1) sid = "rp_left" + Math.min(2, R.pellLeft);
  else if (R.pellFreed >= 1) sid = "rp_freed" + Math.min(2, R.pellFreed);
  else sid = "rp_t" + roomTier();
  rsCompose("room_pell", "Trap Room: The Prisoner", [sid], [
    { id: "free", label: "Free him", desc: "+25% health now, and +5 s on your next key hunt." + (R.pellFreed === 2 ? " His people will weaken the dragon." : "") },
    { id: "leave", label: "Take his rations", desc: "Gain " + (40 + 15 * level) + " XP. He will remember." }]);
};
buildVeyScene = function () {
  var R = rs(), hi = R.veyMet === 0 ? "rv_hi1" : R.veyWounds ? "rv_hi3" : "rv_hi2", id = bossIdHere();
  if (!CUTSCENES["rv_" + id]) id = "rook";
  rsCompose("room_vey", "War Room: The Scout", [hi, "rv_" + id], [
    { id: "intel", label: "Take the intel", desc: "The boss takes 15% more damage from you." },
    { id: "flank", label: "Send her squad", desc: "The boss starts at 85% health - but the squad gets hurt." + (R.veyWounds >= 1 ? " Once more and Vey is out." : "") }]);
};
// Sefa: which kind of visit
function sefaNextKind() {
  var R = rs();
  if (!R.sefaKinds) { R.sefaKinds = []; R.sefaAsk = 0; R.sefaLore = 0; }
  if (!R.sefaKinds.length) return "offer";                                  // the first visit introduces her altars
  var last = R.sefaKinds[R.sefaKinds.length - 1], opts = ["offer", "ask", "lore"].filter(function (k) { return k !== last; });
  if (R.sefaAsk >= SEFA_ASKS.length || R.sefaQuest) opts = opts.filter(function (k) { return k !== "ask"; });
  if (R.sefaLore >= SEFA_LORE.length) opts = opts.filter(function (k) { return k !== "lore"; });
  if (!opts.length) opts = ["offer"];
  return opts[Math.floor(Math.random() * opts.length)];
}
buildSefaScene = function () {
  var R = rs(), kind = sefaNextKind();
  if (!R.sefaKinds) R.sefaKinds = [];
  R.sefaKinds.push(kind);
  if (kind === "ask") {
    var k = R.sefaAsk || 0, A = SEFA_ASKS[k];
    rsCompose("room_sefa", "Power-Up Room: A Request", ["rs_ask" + (k + 1)], [
      { id: "help", label: "I'll help", desc: A.label + ". Reward: +1 perk rank, a heal, and it counts toward her Ward." },
      { id: "decline", label: "Not this time", desc: "She understands. Nothing changes." }]);
    return;
  }
  if (kind === "lore") {
    var n = R.sefaLore || 0;
    rsCompose("room_sefa", "Power-Up Room: Mother Sefa Remembers", ["rs_lore" + (n + 1)], null);
    CUTSCENES.room_sefa.loreIndex = n;
    return;
  }
  rsCompose("room_sefa", "Power-Up Room: The Altar Keeper", ["rs_offer" + roomTier()], [
    { id: "blood", label: "A blood offering", desc: "-10 max health for this run, +1 rank of a random perk." + (R.sefaOffer === 2 ? " A third offering earns her ward." : "") },
    { id: "bless", label: "Ask for a blessing", desc: "Heal to full health." },
    { id: "story", label: "Hear an old story", desc: "Gain " + (50 + 20 * level) + " XP and learn about the Crown." }]);
};
// a memory: no choice, a little XP
DONE_FX.room_sefa = function () {
  var cs = CUTSCENES.room_sefa;
  if (cs && cs.loreIndex !== undefined && !cs._paid) {
    cs._paid = 1; var R = rs(); R.sefaLore = (R.sefaLore || 0) + 1;
    var g = 30 + 10 * level; levelXp += g; floatText(playerCenterX(), PlayerY - 30, "+" + g + " XP", "#c9a6ff", 12);
  }
};
// her story is a fixed (voiced) scene now
CHOICE_FX.room_sefa.story = function () {
  var R = rs(); levelXp += 50 + 20 * level; R.story = (R.story || 0) + 1;
  var n = ((R.story - 1) % SEFA_STORY.length) + 1;
  rsCompose("room_sefa_story", "Mother Sefa's Story", ["rs_story" + n], null);
  _sefaStoryNext = true;
};
// a request
CHOICE_FX.room_sefa.help = function () {
  var R = rs(), k = R.sefaAsk || 0;
  R.sefaQuest = { k: k, id: SEFA_ASKS[k].id, active: false, kills: 0, minHp: 1, t: 0 };
  R.sefaAsk = k + 1;
  floatText(playerCenterX(), PlayerY - 30, "SEFA'S REQUEST: " + SEFA_ASKS[k].label.toUpperCase(), "#c9a6ff", 10);
};
CHOICE_FX.room_sefa.decline = function () { var R = rs(); R.sefaAsk = (R.sefaAsk || 0) + 1; };

// requests: tracked in the next fight room
var _s63_startEncounter = startEncounter;
startEncounter = function (type) {
  var _s63_cameThroughDoor = gameState === "revealing";
  var r = _s63_startEncounter.apply(this, arguments);
  if (rsOn()) {
    var Q = rs().sefaQuest;
    if (Q && !Q.active && (type === "trap" || type === "warroom") && gameState === "encounter") { Q.active = true; Q.kills = 0; Q.minHp = 1; Q.t = 0; Q.lvl = level; }
    // Sefa never stands in a Mimic room
    if (sefaSpot && typeof doorEvent !== "undefined" && doorEvent === "mimic") sefaSpot = null;
    // always find somewhere to stand
    if (gameState === "encounter" && type === "trap" && !pellCage && !metThisLevel("pell") && _s63_cameThroughDoor) { var s = rsAnySpot(CAGE_BOX); if (s) pellCage = { x: s[0], y: s[1], t: 0 }; }
    if (gameState === "encounter" && type === "powerup" && !sefaSpot && !metThisLevel("sefa") && _s63_cameThroughDoor && !(typeof doorEvent !== "undefined" && doorEvent === "mimic")) { var s2 = rsAnySpot({ ox: -12, oy: -4, w: 24, h: 18 }); if (s2) sefaSpot = { x: s2[0], y: s2[1], t: 0 }; }
  }
  return r;
};
// a grid search for a free spot away from you, the key, the altars and the chest
function rsAnySpot(box) {
  var ps = currentArena && currentArena.playerStart ? currentArena.playerStart : [320, 430];
  var avoid = [];
  if (typeof roomKey !== "undefined" && roomKey) avoid.push([roomKey.x, roomKey.y]);
  if (typeof keyStash !== "undefined" && keyStash) avoid.push([keyStash.x, keyStash.y]);
  if (typeof altars !== "undefined") altars.forEach(function (a) { avoid.push([a.x, a.y]); });
  if (typeof chest !== "undefined" && chest) avoid.push([chest.x, chest.y]);
  if (typeof challenge !== "undefined" && challenge) avoid.push([challenge.x, challenge.y]);
  if (typeof medCrate !== "undefined" && medCrate) avoid.push([medCrate.x, medCrate.y]);
  var best = null, bestScore = -1;
  for (var y = WALL_BOTTOM + 40; y <= CANVAS_H - 60; y += 22) for (var x = 70; x <= CANVAS_W - 70; x += 22) {
    if (rectBlocked(x + box.ox - 6, y + box.oy - 6, box.w + 12, box.h + 12)) continue;
    var dp = Math.hypot(x - ps[0], y - ps[1]); if (dp < 110) continue;
    var dmin = 999; for (var i = 0; i < avoid.length; i++) dmin = Math.min(dmin, Math.hypot(x - avoid[i][0], y - avoid[i][1]));
    if (dmin < 70) continue;
    var score = Math.min(dmin, 200) + Math.random() * 40 - Math.abs(y - 300) * 0.2;
    if (score > bestScore) { bestScore = score; best = [x, y]; }
  }
  return best;
}
PRE_FRAME.push(function () {
  if (!rsOn()) return;
  var R = rs(), Q = R.sefaQuest;
  if (!Q || !Q.active || paused) return;
  if (gameState === "encounter") {
    Q.t++;
    Q.minHp = Math.min(Q.minHp, playerHealth / Math.max(1, maxHealth));
    if (Q.id === "swift" && Q.t > SEFA_ASKS[2].need && !Q.failed) { Q.failed = true; floatText(playerCenterX(), PlayerY - 40, "TOO SLOW FOR SEFA", "#c9a6ff", 10); }
    if (Q.id === "bell" && Q.minHp < 0.5 && !Q.failed) { Q.failed = true; floatText(playerCenterX(), PlayerY - 40, "THE BELL STAYS SILENT", "#c9a6ff", 10); }
  }
  if (gameState === "exitReady" || gameState === "tally") {
    var ok = !Q.failed && (Q.id !== "hounds" || Q.kills >= SEFA_ASKS[0].need);
    R.sefaQuest = null;
    if (ok) sefaReward(); else if (!Q.failed) floatText(playerCenterX(), PlayerY - 40, "SEFA'S REQUEST: " + Q.kills + "/" + SEFA_ASKS[0].need + " - NOT ENOUGH", "#c9a6ff", 10);
  }
});
var _s63_killEnemy = killEnemy;
killEnemy = function (e) {
  var was = e && !e.dead;
  var r = _s63_killEnemy.apply(this, arguments);
  if (was && rsOn() && rs().sefaQuest && rs().sefaQuest.active && !e.noXp) rs().sefaQuest.kills++;
  return r;
};
function sefaReward() {
  var R = rs();
  var pool = PERKS.filter(function (p) { return perkRank(p.id) < perkMax(p); });
  var msg = "";
  if (pool.length) { var p = pool[Math.floor(Math.random() * pool.length)]; perkRanks[p.id] = perkRank(p.id) + 1; recomputeStats(); msg = p.name + " +1"; }
  playerHealth = Math.min(maxHealth, playerHealth + Math.ceil(maxHealth * 0.3));
  R.sefaOffer = (R.sefaOffer || 0) + 1;
  if (typeof showTitleCard === "function") showTitleCard("MOTHER SEFA'S FAVOUR", msg ? msg.toUpperCase() + "  +  HEALED" : "HEALED", themeId());
  addSparks(playerCenterX(), playerCenterY(), "#c9a6ff", 26);
  if (R.sefaOffer >= 3 && !R.ward) { R.ward = 1; awardIf("sefa"); floatText(playerCenterX(), PlayerY - 50, "WARD OF THE SHRINE", "#c9a6ff", 12); }
}
// HUD line for an active request
var _s63_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () {
  var r = _s63_drawPlayerHUD.apply(this, arguments);
  var Q = rsOn() ? rs().sefaQuest : null;
  if (!Q || !Q.active || gameState !== "encounter") return r;
  var txt = Q.id === "hounds" ? "SEFA: DEFEAT 10  (" + Math.min(Q.kills, 10) + "/10)" : Q.id === "bell" ? (Q.failed ? "SEFA: THE BELL STAYS SILENT" : "SEFA: STAY ABOVE HALF HEALTH") :
            (Q.failed ? "SEFA: TOO SLOW" : "SEFA: WIN IN " + fmtTime(Math.max(0, SEFA_ASKS[2].need - Q.t)));
  ctx.save(); ctx.font = ufont(9.5, 800); ctx.textAlign = "left";
  var w = ctx.measureText(txt).width + 16, x = 8, y = CANVAS_H - 66;
  ctx.fillStyle = "rgba(8,10,14,0.8)"; roundRect(ctx, x, y, w, 16, 8); ctx.fill();
  ctx.fillStyle = Q.failed ? "#8a7ea0" : "#c9a6ff"; ctx.fillText(txt, x + 8, y + 11.5);
  ctx.restore();
  return r;
};

// ---------------------------------------------------------------------
// talking after the room is won (any order with the chest / altars / key)
// ---------------------------------------------------------------------
var _s63_interactTarget = interactTarget;
interactTarget = function () {
  var t = _s63_interactTarget.apply(this, arguments);
  if (t || gameState !== "exitReady") return t;
  var gs = gameState;
  gameState = "encounter";                        // step 61 only asked inside a running room
  try { var t2 = _s61_interactTarget_people(); } finally { gameState = gs; }
  return t2;
};
// the step-61 people part on its own (Pell after waves / Sefa)
function _s61_interactTarget_people() {
  if (pellNear() && wavesDone()) return { label: "Talk to Pell", act: function () { markMet("pell"); buildPellScene(); var c = pellCage; playRoomScene("room_pell", function () { if (c) c.done = true; }); }, x: pellCage.x, y: pellCage.y - 50 };
  if (sefaNear()) return { label: "Talk to Mother Sefa", act: function () { markMet("sefa"); buildSefaScene(); playRoomScene("room_sefa", function () { if (sefaSpot) sefaSpot.done = true; }); }, x: sefaSpot.x, y: sefaSpot.y - 52 };
  return null;
}
// wavesDone is also true once the key is found / the room is won
var _s63_wavesDone = wavesDone;
wavesDone = function () { return gameState === "exitReady" || _s63_wavesDone.apply(this, arguments); };
// controller A works after the room is won too
var _s63_pollPad = pollPad, _s63_padA = false;
pollPad = function () {
  _s63_pollPad.apply(this, arguments);
  var g = typeof readPad === "function" ? readPad() : null;
  if (!g) return;
  var a = btnDown(g, 0);
  if (a && !_s63_padA && gameState === "exitReady" && !paused) interact();
  _s63_padA = a;
};

// ---------------------------------------------------------------------
// story text always fits its box
// ---------------------------------------------------------------------
var CUT_FIT = { maxLines: 3, minPx: 11 };
function fitWrap(orig) {
  return function (t, x, y, maxW, lh) {
    if (typeof cutscene === "undefined" || !cutscene || gameState !== "cutscene") return orig(t, x, y, maxW, lh);
    var full = cutsceneText();
    if (typeof t !== "string" || full.indexOf(t) !== 0) return orig(t, x, y, maxW, lh);
    var m = /(\d+(?:\.\d+)?)px/.exec(ctx.font), px = m ? parseFloat(m[1]) : 16, font0 = ctx.font, size = px, lhh = lh;
    var lines = function () {
      var words = full.split(" "), line = "", n = 1;
      for (var i = 0; i < words.length; i++) { var test = line ? line + " " + words[i] : words[i]; if (ctx.measureText(test).width > maxW && line) { n++; line = words[i]; } else line = test; }
      return n;
    };
    while (lines() > CUT_FIT.maxLines && size > CUT_FIT.minPx) { size -= 0.5; lhh = lh * size / px; ctx.font = font0.replace(/(\d+(?:\.\d+)?)px/, size + "px"); }
    if (lines() > CUT_FIT.maxLines) { lhh = Math.min(lhh, 14); y -= 8; }          // a 4th line: tighter and a little higher, clear of the footer
    try { return orig(t, x, y, maxW, lhh); } finally { ctx.font = font0; }
  };
}
var _s63_drawCutscene = drawCutscene;
drawCutscene = function () {
  var o = wrapText;
  wrapText = fitWrap(o);
  try { return _s63_drawCutscene.apply(this, arguments); } finally { wrapText = o; }
};
