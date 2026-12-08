// =====================================================================
// WAR ROOM - STEP 65: THE CELEBRATION
//   * after the last door of the campaign, one last scene: everyone you met
//     along the way comes to celebrate - Mags, Sister Wren, Tobin,
//     Kestrel, Pell, Captain Vey and Mother Sefa (only the people you
//     actually met, and what they say depends on what you did for them),
//     with confetti, before the victory hall
//   * new music for winning the campaign: a grand fanfare when the
//     celebration starts and a victory anthem (the "All 8 levels cleared"
//     hall and the celebration) instead of the menu loop
// =====================================================================

// who you met this run
var _s65_startCutscene = startCutscene;
startCutscene = function (id) {
  if (gameMode === "campaign" && typeof run30 !== "undefined" && run30 && run30.flags) { var f = run30.flags; if (!f.seenCs) f.seenCs = {}; f.seenCs[id] = 1; }
  return _s65_startCutscene.apply(this, arguments);
};
function seenCs(id) { return !!(run30 && run30.flags && run30.flags.seenCs && run30.flags.seenCs[id]); }
function metRoom(who) { var m = rs().met; for (var k in m) if (k.indexOf(who) === 0) return true; return false; }

function finPanel(id, npc, who, e, text) {
  CUTSCENES[id] = { title: "Victory", panels: [{ bg: "outpost", a: { k: "player", dir: 0 }, b: { k: "npc", id: npc, dir: 3 }, who: who, e: e, text: text }] };
}
finPanel("fin_mags1", "mags", "Mags", "happy", "You did it, soldier! The whole outpost is singing. Badly, but they're singing!");
finPanel("fin_wren_ok", "wren", "Sister Wren", "happy", "Every patient in my ward slept through the night. First time in years. That's your doing.");
finPanel("fin_wren_miss", "wren", "Sister Wren", "calm", "We lost some we could have saved. But tonight, nobody else has to be lost. Thank you.");
finPanel("fin_tobin", "tobin", "Tobin", "happy", "I fixed the outpost radio just to hear the news. Twice! It's real, isn't it?");
finPanel("fin_tobin_trust", "tobin", "Tobin", "happy", "I told everyone you'd make it. Well, I hoped. Same thing, right?");
finPanel("fin_tobin_turned", "tobin", "Tobin", "hurt", "I picked the wrong side once. Never again. Congratulations, hero. Truly.");
finPanel("fin_kestrel", "kestrel", "Kestrel", "happy", "Your little companion hasn't stopped bouncing since the dragon fell. Neither have I.");
finPanel("fin_pell_free", "pell", "Pell", "happy", "No more cages. No more bait. I'm going home the long way, past every village you saved.");
finPanel("fin_pell_left", "pell", "Pell", "calm", "You left me in a cage. Then you ended the Crown. I suppose that makes us square.");
finPanel("fin_vey_ok", "vey", "Captain Vey", "happy", "Squad, attention! Salute the soldier who finished what we started.");
finPanel("fin_vey_out", "vey", "Captain Vey", "hurt", "Half my squad's on crutches, and they still insisted on coming. They wanted to see you.");
finPanel("fin_sefa", "sefa", "Mother Sefa", "happy", "The altars are singing, child. Every one of them. They chose well.");
finPanel("fin_mags2", "mags", "Mags", "happy", "Now come on. There's a feast, and you're the guest of honour. The War Room's doors are yours.");

function finaleParts() {
  var R = rs(), f = run30.flags || {}, parts = ["fin_mags1"];
  if (seenCs("im_wren1") || f.wrenQuest || f.medicine) parts.push(f.medicine ? "fin_wren_ok" : "fin_wren_miss");
  if (seenCs("im_tobin1") || f.tobinTrust || f.tobinTurned) parts.push(f.tobinTurned ? "fin_tobin_turned" : f.tobinTrust ? "fin_tobin_trust" : "fin_tobin");
  if (seenCs("im_kestrel") || f.petJoined) parts.push("fin_kestrel");
  if (metRoom("pell")) parts.push(R.pellFreed > 0 ? "fin_pell_free" : "fin_pell_left");
  if (R.veyMet > 0) parts.push(R.veyWounds >= 2 ? "fin_vey_out" : "fin_vey_ok");
  if (metRoom("sefa")) parts.push("fin_sefa");
  parts.push("fin_mags2");
  return parts;
}
function buildFinale() {
  var panels = [];
  finaleParts().forEach(function (sid) { var q = JSON.parse(JSON.stringify(CUTSCENES[sid].panels[0])); q.vo = sid + "_0"; panels.push(q); });
  CUTSCENES.finale_party = { title: "Victory: Everyone You Met", panels: panels };
}
buildFinale();                                    // so the Book can replay it
if (typeof STORY_ORDER !== "undefined") STORY_ORDER.push("finale_party");

// play it once, after the last door, before the victory hall
var _s65_drawGameCompleteScreen = drawGameCompleteScreen;
drawGameCompleteScreen = function () {
  if (gameMode === "campaign" && run30 && run30.done && !run30.done.finale && !(typeof customPlay !== "undefined" && customPlay)) {
    run30.done.finale = 1;
    buildFinale();
    finaleFx = { t: 0, bits: [] };
    playSting("sting_finale", 0.25, 6);
    startCutscene("finale_party", function () { finaleFx = null; gameState = "gameComplete"; clearPointerInput(); });
    return;
  }
  return _s65_drawGameCompleteScreen.apply(this, arguments);
};

// confetti over the celebration
var finaleFx = null, CONFETTI_COLS = ["#ffd35a", "#ff8a7a", "#8ae0b0", "#56ccf2", "#c9a6ff", "#ffffff"];
var _s65_drawCutscene = drawCutscene;
drawCutscene = function () {
  var r = _s65_drawCutscene.apply(this, arguments);
  if (!cutscene || cutscene.id !== "finale_party") return r;
  if (!finaleFx) finaleFx = { t: 0, bits: [] };
  var F = finaleFx; F.t++;
  if (F.bits.length < 120 && F.t % 2 === 0) for (var k = 0; k < 3; k++) F.bits.push({ x: Math.random() * CANVAS_W, y: -10, vx: (Math.random() - 0.5) * 1.2, vy: 1 + Math.random() * 1.6, r: Math.random() * TWO_PI, vr: (Math.random() - 0.5) * 0.3, c: CONFETTI_COLS[Math.floor(Math.random() * CONFETTI_COLS.length)], w: 3 + Math.random() * 4 });
  ctx.save();
  for (var i = F.bits.length - 1; i >= 0; i--) {
    var b = F.bits[i]; b.x += b.vx + Math.sin((F.t + i) * 0.05) * 0.4; b.y += b.vy; b.r += b.vr;
    if (b.y > CANVAS_H - 120) { F.bits.splice(i, 1); continue; }
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.w / 4, b.w, b.w / 2); ctx.restore();
  }
  ctx.restore();
  return r;
};

// victory music
CUTSCENE_MUSIC.finale_party = "victory";
var _s65_desiredMusic = desiredMusic;
desiredMusic = function () {
  if (gameState === "gameComplete" && gameMode === "campaign") return "victory";
  return _s65_desiredMusic.apply(this, arguments);
};
