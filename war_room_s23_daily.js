// =====================================================================
// WAR ROOM - STEP 23: DAILY CHALLENGE + ONLINE LEADERBOARD
//   * One run per calendar day (UTC) that is the same for everybody:
//     three levels (one early, one middle, one Act II), two mutators and a
//     fixed fighter, all picked from the date's seed.  Door layouts and door
//     events are seeded too.
//   * One life.  Score = level XP tallies + 10 per kill + 200 per flawless
//     level + a time bonus for finishing.
//   * Leaderboard: api.php / server.js store the best score per player per
//     day (data/daily.json).  Offline, the board shows this device's runs.
// =====================================================================

DAILY.parSecs = DAILY.parSecs || 900;     // finish under 15:00 for a time bonus
DAILY.timeMul = DAILY.timeMul || 2;       // points per second under par
var DAILY_FIGHTERS = ["soldier", "ranger", "phantom", "crimson", "arctic", "engineer"];
var DAILY_LOCAL_KEY = "warroom_daily_v1";

// ---------------------------------------------------------------------
// seeded randomness
// ---------------------------------------------------------------------
function hashStr(s) {
  var h = 2166136261;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pad2(n) { return (n < 10 ? "0" : "") + n; }
function todayStr(d) { d = d || new Date(); return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate()); }
function dailyResetIn() {
  var now = new Date(), next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  var m = Math.max(0, Math.floor((next - now.getTime()) / 60000));
  return Math.floor(m / 60) + "h " + pad2(m % 60) + "m";
}

function dailySetup(date) {
  var rng = mulberry32(hashStr("warroom|daily|" + date));
  var pick = function (arr) { return arr[Math.floor(rng() * arr.length)]; };
  var a = pick([1, 2, 3]);
  var b = pick([3, 4, 5].filter(function (x) { return x > a; }));
  var c = pick([6, 7, 8]);
  var keys = Object.keys(DAILY_MUTATORS), muts = [];
  while (muts.length < 2) { var k = pick(keys); if (muts.indexOf(k) < 0) muts.push(k); }
  return { date: date, levels: [a, b, c], mutators: muts, fighter: pick(DAILY_FIGHTERS), seed: hashStr(date) };
}

// ---------------------------------------------------------------------
// state
// ---------------------------------------------------------------------
var daily = null;
function dailyActive() { return !!(daily && daily.active && gameMode === "daily"); }
function dailyMut(id) { return dailyActive() && daily.cfg.mutators.indexOf(id) >= 0; }

function dailyStartXp(targetRank) {
  var x = 0;
  while (rankInfo(x).rank < targetRank && x < 1e6) x += 10;
  return x;
}

function startDaily() {
  var cfg = dailySetup(todayStr());
  var prev = (daily && daily.prevChar) ? daily.prevChar : settings.character;
  transition(function () {
    paused = false; pausedState = null; pausedEncounterType = null;
    daily = { cfg: cfg, active: true, idx: 0, kills: 0, tallies: 0, flawless: 0, ticks: 0, prevChar: prev, result: null, submitted: false };
    settings.character = cfg.fighter;
    if (typeof preloadCharacter === "function") preloadCharacter(cfg.fighter);
    restartGame();
    gameMode = "daily";
    level = cfg.levels[0];
    xp = dailyStartXp(level + 1);
    recomputeStats();
    ultUnlocked = ["freeze", "incinerate"]; ultSelected = "freeze";
    playerHealth = maxHealth; playerArmor = stats.startArmor;
    if (dailyMut("elemental")) {
      var bl = ["frostEdge", "emberEdge", "venomEdge"], gn = ["cryoRounds", "fireRounds", "toxicRounds"];
      var r = mulberry32(cfg.seed ^ 77);
      perkRanks[bl[Math.floor(r() * 3)]] = 1; perkRanks[gn[Math.floor(r() * 3)]] = 1;
      recomputeStats();
    }
    if (dailyMut("arsenal")) { gadget.type = "rocket"; gadget.charges = 6; syncGadgetSlot(); }
    var picks = cfg.levels[0] - 1;               // catch-up perks for the levels you skip
    if (picks > 0) openUpgrade(picks, dailyEnterLevel); else dailyEnterLevel();
  });
}

function dailyEnterLevel() {
  playerHealth = maxHealth; playerArmor = stats.startArmor;
  startLevelDoors();
  showTitleCard("DAILY CHALLENGE  -  " + (daily.idx + 1) + " / " + daily.cfg.levels.length, levelName().toUpperCase(), "l" + clampLevel());
  if (typeof preloadMusicFor === "function") preloadMusicFor(clampLevel());
}

function dailyScoreNow() {
  if (!daily) return 0;
  return Math.round(daily.tallies + daily.kills * DAILY.scoreKill + daily.flawless * DAILY.scoreFlawless + (daily.timeBonus || 0));
}

function finishDaily(complete) {
  if (!daily || daily.result) return;
  var secs = Math.floor(daily.ticks / 20);
  daily.timeBonus = complete ? Math.max(0, DAILY.parSecs - secs) * DAILY.timeMul : 0;
  daily.active = false;
  daily.result = { complete: complete, score: dailyScoreNow(), secs: secs, kills: daily.kills, levels: daily.idx, rank: null };
  if (complete) awardIf("daily");
  dailyRecordLocal(daily.result);
  dailySubmit(daily.result);
  if (typeof profile !== "undefined") {
    profile.stats.dailyBest = Math.max(profile.stats.dailyBest || 0, daily.result.score);
    profile.stats.dailies = (profile.stats.dailies || 0) + (complete ? 1 : 0);
    if (typeof profileChanged === "function") profileChanged();
  }
  if (complete) {
    stopAllLoops();
    makeDoorRoom("victory", dailyDoors(), dailyLines(), "citadel");
    gameState = "gameComplete";
    playSting("sting_victory", 0.5, 3);
  }
}
function dailyDoors() {
  return [{ x: 160, label: "TRY AGAIN", sub: "same daily", emblem: "daily", action: startDaily },
          { x: 320, label: "LEADERBOARD", sub: "today's scores", emblem: "survival", action: function () { goMainMenuFromRun("daily"); dailyFetchBoard(); } },
          { x: 480, label: "MAIN MENU", sub: "", emblem: "menu", action: goMainMenuFromRun }];
}
function dailyLines() {
  var r = daily.result;
  var first = r.complete ? "Daily Challenge complete in " + fmtTime(r.secs * 20) + "." : "The daily run ends here - " + daily.idx + " of " + daily.cfg.levels.length + " levels cleared.";
  return [first, "Score " + r.score + "   (" + r.kills + " kills" + (daily.flawless ? ", " + daily.flawless + " flawless" : "") + (r.complete && daily.timeBonus ? ", +" + daily.timeBonus + " time bonus" : "") + ")",
          "Walk through a door."];
}

// ---------------------------------------------------------------------
// hooks into the campaign flow
// ---------------------------------------------------------------------
// level tally adds to the score; daily runs never grant campaign level stars
var _s23_beginTally = beginTally;
beginTally = function () {
  var keep = trophies.slice(), was = dailyActive();
  _s23_beginTally();
  if (!was || !tally) return;
  for (var i = 0; i < keep.length; i++) trophies[i] = keep[i];
  daily.tallies += tally.total;
  if (!levelDamageTaken) daily.flawless++;
  tally.name = "DAILY " + (daily.idx + 1) + "/" + daily.cfg.levels.length + "  -  " + tally.name;
};

var _s23_afterLevel = afterLevel;
afterLevel = function () {
  if (!dailyActive()) { _s23_afterLevel(); return; }
  daily.idx++;
  if (daily.idx >= daily.cfg.levels.length) { finishDaily(true); return; }
  var from = level, to = daily.cfg.levels[daily.idx];
  level = to;
  var bonus = Math.max(0, to - from - 1);       // catch-up perks for skipped levels
  if (bonus > 0) openUpgrade(bonus, dailyEnterLevel); else dailyEnterLevel();
};

// seeded door layouts + door events
var _s23_setupDoors = setupDoors;
setupDoors = function (typesPool, doShuffle) {
  if (!dailyActive()) return _s23_setupDoors(typesPool, doShuffle);
  var real = Math.random;
  Math.random = mulberry32(daily.cfg.seed ^ hashStr(level + "|" + roomStage + "|" + daily.idx));
  try { return _s23_setupDoors(typesPool, doShuffle); } finally { Math.random = real; }
};

// kills, vampire heal
var _s23_killEnemy = killEnemy;
killEnemy = function (e, noDrop) {
  var was = !!(e && !e.dead);
  var r = _s23_killEnemy(e, noDrop);
  if (dailyActive() && was) {
    daily.kills++;
    if (dailyMut("vampire") && !playerDead) playerHealth = Math.min(maxHealth, playerHealth + 2);
  }
  return r;
};

// glass cannon
var _s23_damageEnemy = damageEnemy;
damageEnemy = function (e, amount, sx, sy, knock) {
  if (dailyMut("glass")) amount *= 1.5;
  return _s23_damageEnemy(e, amount, sx, sy, knock);
};
var _s23_damagePlayer = damagePlayer;
damagePlayer = function (amount) {
  if (dailyMut("glass")) amount *= 1.5;
  return _s23_damagePlayer(amount);
};

// scarce ammo
var _s23_addAmmo = addAmmo;
addAmmo = function (id, amount) {
  if (dailyMut("scarce") && gameState === "encounter") amount = Math.ceil(amount / 2);
  return _s23_addAmmo(id, amount);
};

// run clock
PRE_FRAME.push(function () {
  if (dailyActive() && !paused && (gameState === "encounter" || gameState === "exitReady" || gameState === "doors" || gameState === "revealing")) daily.ticks++;
  // back at the menu: give the player their own fighter back
  if (daily && daily.prevChar && gameMode !== "daily" && gameState === "menu") {
    settings.character = daily.prevChar; daily.prevChar = null; recomputeStats();
  }
});

// death ends the run
var _s23_enterGhostRealm = enterGhostRealm;
enterGhostRealm = function (kind) {
  if (gameMode !== "daily" || !daily) return _s23_enterGhostRealm(kind);
  finishDaily(false);
  makeDoorRoom("ghost", dailyDoors(), dailyLines(), "ghost");
  gameState = "ghost";
  playSfx("ghost_whoosh");
  playSting("sting_ghost", 0.3, 3);
};

// objective + door hall label + pause chip
var _s23_objectiveText = objectiveText;
objectiveText = function () {
  var t = _s23_objectiveText();
  if (dailyActive() && t) return "DAILY " + (daily.idx + 1) + "/" + daily.cfg.levels.length + "  -  " + t;
  return t;
};
var _s23_drawDoorsScreen = drawDoorsScreen;
drawDoorsScreen = function () {
  _s23_drawDoorsScreen();
  if (dailyActive() && roomStage === 1 && gameState === "doors")
    labelText("DAILY " + (daily.idx + 1) + "/" + daily.cfg.levels.length + "  -  LEVEL " + clampLevel() + "  -  " + levelName().toUpperCase() + "  -  SCORE " + dailyScoreNow(), CANVAS_W / 2, 78, 12, TH().ink || "#e8e8ee");
};
var _s23_drawPausePage = drawPausePage;
drawPausePage = function () {
  _s23_drawPausePage();
  if (!dailyActive()) return;
  var txt = "DAILY CHALLENGE  " + (daily.idx + 1) + "/" + daily.cfg.levels.length + "   -   SCORE " + dailyScoreNow() + "   -   " + fmtTime(daily.ticks);
  ctx.save(); ctx.font = ufont(11, 700);
  var w = ctx.measureText(txt).width + 24;
  ctx.fillStyle = "rgba(8,10,14,0.75)"; roundRect(ctx, CANVAS_W / 2 - w / 2, 8, w, 20, 10); ctx.fill();
  ctx.strokeStyle = "#f2c94c"; ctx.lineWidth = 1; roundRect(ctx, CANVAS_W / 2 - w / 2, 8, w, 20, 10); ctx.stroke();
  ctx.fillStyle = "#f2c94c"; ctx.textAlign = "center"; ctx.fillText(txt, CANVAS_W / 2, 22);
  ctx.restore();
};

// ---------------------------------------------------------------------
// scores: this device + server leaderboard
// ---------------------------------------------------------------------
function guestTag() {
  var g = null;
  try { g = localStorage.getItem("warroom_guest_tag"); } catch (e) {}
  if (!g) { g = "Guest-" + (1000 + Math.floor(Math.random() * 9000)); try { localStorage.setItem("warroom_guest_tag", g); } catch (e2) {} }
  return g;
}
function dailyPlayerName() { return currentAccount || guestTag(); }
function dailyLocalAll() {
  try { var o = JSON.parse(localStorage.getItem(DAILY_LOCAL_KEY)); if (o && typeof o === "object") return o; } catch (e) {}
  return {};
}
function dailyRecordLocal(r) {
  var all = dailyLocalAll(), d = daily.cfg.date, list = all[d] || [];
  list.push({ name: dailyPlayerName(), score: r.score, complete: r.complete, secs: r.secs, kills: r.kills, ts: Date.now() });
  list.sort(function (a, b) { return b.score - a.score; });
  all[d] = list.slice(0, 20);
  var keys = Object.keys(all).sort();
  while (keys.length > 10) delete all[keys.shift()];
  try { localStorage.setItem(DAILY_LOCAL_KEY, JSON.stringify(all)); } catch (e) {}
}
function dailyLocalBest(date) {
  var list = dailyLocalAll()[date] || [];
  return list.length ? list[0] : null;
}

var dailyBoard = { date: null, rows: null, online: false, loading: false, err: null, myRank: null };
function dailySubmit(r) {
  if (typeof acct === "undefined" || acct.mode !== "server") return;
  var p = { date: daily.cfg.date, score: r.score, kills: r.kills, secs: r.secs, complete: r.complete ? 1 : 0, fighter: daily.cfg.fighter, levels: daily.cfg.levels.join(",") };
  if (acct.token) p.token = acct.token; else p.name = guestTag();
  apiCall("daily_submit", p, function (err, j) {
    if (!err && j && j.ok) { daily.submitted = true; r.rank = j.rank; dailyBoard.rows = j.rows; dailyBoard.date = p.date; dailyBoard.online = true; dailyBoard.myRank = j.rank; }
  });
}
function dailyFetchBoard() {
  var date = todayStr();
  dailyBoard.loading = true; dailyBoard.err = null;
  var finish = function (rows, online) { dailyBoard.rows = rows; dailyBoard.online = online; dailyBoard.date = date; dailyBoard.loading = false; };
  var local = function () {
    var list = (dailyLocalAll()[date] || []).slice(0, 10);
    finish(list, false);
  };
  if (typeof detectServer !== "function") { local(); return; }
  detectServer(function (ok) {
    if (!ok) { local(); return; }
    apiCall("daily_board", { date: date }, function (err, j) {
      if (!err && j && j.ok) finish(j.rows || [], true); else local();
    });
  });
}

// ---------------------------------------------------------------------
// DAILY PAGE (menu)
// ---------------------------------------------------------------------
MENU_PAGES.daily = function () {
  var cfg = dailySetup(todayStr());
  if (dailyBoard.date !== cfg.date && !dailyBoard.loading) dailyFetchBoard();
  titleText("DAILY CHALLENGE", CANVAS_W / 2, 40, 30, { theme: "menu", blur: 16 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "main"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  labelText(cfg.date + " (UTC)   -   new challenge in " + dailyResetIn() + "   -   same run for every player", CANVAS_W / 2, 60, 11, "#9aa0ac");
  // left: today's run
  var x = 18, y = 72, w = 300, h = 398;
  drawPanel(x, y, w, h, 14);
  labelText("TODAY'S RUN", x + 14, y + 22, 12, "#f2c94c", "left", 700);
  var C = null; for (var i = 0; i < CHARACTERS.length; i++) if (CHARACTERS[i].id === cfg.fighter) C = CHARACTERS[i];
  platformGlow(x + 52, y + 104, 30, "rgba(242,201,76,0.3)");
  drawHero(cfg.fighter, "blade", "idle", 2, x + 52, y + 78, 1.3, 0);
  labelText("FIGHTER", x + 100, y + 48, 9, "#8a909c", "left", 700);
  labelText(C.name.toUpperCase(), x + 100, y + 66, 16, "#ffffff", "left", 700);
  labelText(C.role + "  -  " + C.blade + " / " + C.gun, x + 100, y + 82, 10, "#c8ccd4", "left", 600);
  labelText("LEVELS", x + 14, y + 128, 9, "#8a909c", "left", 700);
  for (var l = 0; l < 3; l++) {
    var lv = cfg.levels[l], th = THEMES["l" + lv];
    var lx = x + 14 + l * 92;
    ctx.fillStyle = "rgba(255,255,255,0.05)"; roundRect(ctx, lx, y + 136, 86, 42, 8); ctx.fill();
    ctx.strokeStyle = th.accent; ctx.lineWidth = 1.2; roundRect(ctx, lx, y + 136, 86, 42, 8); ctx.stroke();
    labelText((l + 1) + ".  LEVEL " + lv, lx + 43, y + 153, 10, th.accent, "center", 700);
    var nm = LEVELS[lv - 1].name, fs = 10;
    ctx.save(); ctx.font = ufont(fs, 600); while (fs > 7 && ctx.measureText(nm).width > 80) { fs -= 0.5; ctx.font = ufont(fs, 600); } ctx.restore();
    labelText(nm, lx + 43, y + 169, fs, "#e0e3ea", "center", 600);
  }
  labelText("MUTATORS", x + 14, y + 200, 9, "#8a909c", "left", 700);
  for (var m = 0; m < 2; m++) {
    var M = DAILY_MUTATORS[cfg.mutators[m]], my = y + 208 + m * 48;
    ctx.fillStyle = "rgba(120,60,200,0.12)"; roundRect(ctx, x + 14, my, w - 28, 42, 8); ctx.fill();
    ctx.strokeStyle = "#a78bfa"; ctx.lineWidth = 1; roundRect(ctx, x + 14, my, w - 28, 42, 8); ctx.stroke();
    labelText(M.name.toUpperCase(), x + 24, my + 17, 12, "#c9b6ff", "left", 700);
    labelText(M.desc, x + 24, my + 33, 10, "#d0d3da", "left", 600);
  }
  ctx.save(); ctx.font = ufont(10, 600); ctx.fillStyle = "#9aa0ac"; ctx.textAlign = "left";
  wrapText("One life. Score = level tallies + " + DAILY.scoreKill + " per kill + " + DAILY.scoreFlawless + " per flawless level + " + DAILY.timeMul + " per second under " + Math.floor(DAILY.parSecs / 60) + ":00 if you finish.", x + 14, y + 318, w - 28, 13);
  ctx.restore();
  drawMenuButton("Start Daily", x + 14, y + h - 48, w - 28, 36, startDaily, "rgba(46,110,70,0.95)", "#8ae0b0");
  // right: leaderboard
  var rx = 330, rw = 292;
  drawPanel(rx, y, rw, h, 14);
  labelText("LEADERBOARD", rx + 14, y + 22, 12, "#f2c94c", "left", 700);
  labelText(dailyBoard.loading ? "loading..." : dailyBoard.online ? "online" : "this device only", rx + rw - 14, y + 22, 10, dailyBoard.online ? "#6fcf97" : "#9aa0ac", "right", 700);
  var rows = dailyBoard.rows || [];
  if (!rows.length && !dailyBoard.loading) {
    ctx.save(); ctx.font = ufont(12, 600); ctx.fillStyle = "#9aa0ac"; ctx.textAlign = "center";
    wrapText(dailyBoard.online ? "No scores yet today. Be the first." : "No runs on this device today. Sign in on a hosted copy to compete online.", rx + rw / 2, y + 120, rw - 40, 16);
    ctx.restore();
  }
  var me = dailyPlayerName().toLowerCase();
  for (var r = 0; r < Math.min(10, rows.length); r++) {
    var R = rows[r], ry = y + 38 + r * 26, mine = String(R.name).toLowerCase().indexOf(me) === 0;
    ctx.fillStyle = mine ? "rgba(242,201,76,0.14)" : r % 2 ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.06)";
    ctx.fillRect(rx + 10, ry, rw - 20, 24);
    labelText(String(r + 1), rx + 26, ry + 16, 12, r === 0 ? "#f2c94c" : r < 3 ? "#d8dce4" : "#9aa0ac", "center", 700);
    var nm2 = String(R.name), fs2 = 12;
    ctx.save(); ctx.font = ufont(fs2, 700); while (fs2 > 8 && ctx.measureText(nm2).width > 140) { fs2 -= 0.5; ctx.font = ufont(fs2, 700); } ctx.restore();
    labelText(nm2, rx + 44, ry + 16, fs2, mine ? "#f2c94c" : "#e8e8ee", "left", 700);
    labelText(R.complete ? "✓" : "", rx + 196, ry + 16, 12, "#6fcf97", "center", 700);
    labelText(String(R.score), rx + rw - 18, ry + 16, 12, "#ffffff", "right", 700);
  }
  var best = dailyLocalBest(cfg.date);
  labelText(best ? "Your best today: " + best.score + (best.complete ? "  (finished)" : "") : "You have not played today's run yet.", rx + rw / 2, y + h - 40, 11, "#c8ccd4");
  drawMenuButton("Refresh", rx + rw / 2 - 50, y + h - 30, 100, 22, dailyFetchBoard, "rgba(40,44,56,0.95)", "#9aa0ac");
};

// ---------------------------------------------------------------------
// MAIN MENU: adds "Daily Challenge" (buttons re-stacked so all fit)
// ---------------------------------------------------------------------
drawMainPage = function () {
  if (paused) { drawPausePage(); return; }
  var cx = CANVAS_W / 2;
  drawMotes("#ffdca0", 45);
  var flick = 0.92 + 0.08 * Math.sin(animClock * 0.21) * Math.sin(animClock * 0.037);
  ctx.save(); ctx.globalAlpha = flick;
  titleText("WAR ROOM", cx, 66, 58, { theme: "menu", blur: 26 });
  ctx.restore();
  spacedText("ONE DOOR AT A TIME", cx, 86, 11, "rgba(246,236,208,0.75)", 4);
  var who = currentAccount ? currentAccount : "GUEST";
  ctx.save();
  ctx.font = ufont(12, 700);
  var aw = ctx.measureText(who).width + 34;
  ctx.fillStyle = "rgba(8,10,14,0.6)"; roundRect(ctx, 10, 10, aw, 22, 11); ctx.fill();
  ctx.strokeStyle = currentAccount ? "#6fcf97" : "#9aa0ac"; ctx.lineWidth = 1; roundRect(ctx, 10, 10, aw, 22, 11); ctx.stroke();
  ctx.fillStyle = currentAccount ? "#6fcf97" : "#9aa0ac";
  ctx.beginPath(); ctx.arc(22, 21, 4, 0, TWO_PI); ctx.fill();
  ctx.fillStyle = "#f0f0f0"; ctx.textAlign = "left"; ctx.fillText(who, 31, 25.5);
  ctx.restore();
  if (typeof openAuthScreen === "function") drawMenuButton(currentAccount ? "Switch" : "Sign in", 16 + aw, 10, 64, 22, function () { openAuthScreen(); }, "rgba(30,34,46,0.9)", "#9aa0ac");
  drawProgressTrack(cx, 112, 420);
  var playHot = overRect(380, 160, 230, 50) || (focusActive && focusIndex === (menuButtons.length + 0));
  drawMenuHero(160, 300, playHot && !menuHero.intro);
  var c = currentCharacter();
  titleText(c.name.toUpperCase(), 160, 404, 22, { theme: "menu", blur: 10 });
  labelText(c.role.toUpperCase() + "  •  " + c.blade + " / " + c.gun, 160, 422, 11, "#c8ccd4");
  var bx = 380, bw = 230, hw = 112;
  drawMenuButton(menuHero.intro ? "..." : "PLAY", bx, 160, bw, 50, startMenuIntro, "rgba(46,110,70,0.95)", "#8ae0b0");
  drawMenuButton("Daily Challenge", bx, 218, bw, 32, function () { menuPage = "daily"; dailyFetchBoard(); }, "rgba(70,44,110,0.95)", "#c9b6ff");
  drawMenuButton("Training", bx, 258, hw, 32, function () { menuPage = "training"; }, "rgba(70,60,20,0.95)", "#ffd35a");
  drawMenuButton("Survival", bx + 118, 258, hw, 32, function () { transition(function () { startSurvival(true); }); }, "rgba(110,40,36,0.95)", "#ff8a7a");
  drawMenuButton("Fighters", bx, 298, hw, 32, function () { menuPage = "fighters"; }, "rgba(36,60,90,0.95)", "#56ccf2");
  drawMenuButton("Book", bx + 118, 298, hw, 32, function () { if (typeof openBook === "function") openBook(); }, "rgba(80,66,24,0.95)", "#f2c94c");
  drawMenuButton("Options", bx, 338, hw, 32, function () { menuPage = "options"; }, "rgba(50,54,66,0.95)", "#c8ccd4");
  drawMenuButton("Fullscreen", bx + 118, 338, hw, 32, toggleFullscreen, "rgba(50,54,66,0.95)", "#c8ccd4");
  var best = loadSurvivalBest(), dbest = dailyLocalBest(todayStr());
  labelText(best ? "Survival best: wave " + best.wave + "  (" + fmtTime(best.ticks) + ")" : "Survival: no record yet", bx + bw / 2, 390, 11, "#ff9a8a");
  labelText(dbest ? "Today's daily: " + dbest.score + (dbest.complete ? " (finished)" : "") : "Today's daily: not played", bx + bw / 2, 405, 11, "#c9b6ff");
  labelText(typeof trophyCount === "function" ? ("Trophies " + trophyCount() + " / " + TROPHIES.length) : "", bx + bw / 2, 420, 11, "#f2c94c");
  ctx.save();
  ctx.font = ufont(11, 600); ctx.textAlign = "center"; ctx.fillStyle = "rgba(200,204,212,0.7)";
  var help = "WASD move  •  mouse aim  •  click / Space attack  •  Shift sprint  •  G throw  •  Q ultimate  •  E signature  •  B Book  •  Esc pause";
  var fsz = 11; while (fsz > 8 && ctx.measureText(help).width > CANVAS_W - 20) { fsz -= 0.5; ctx.font = ufont(fsz, 600); }
  ctx.fillText(help, cx, 466);
  ctx.restore();
  updateMenuIntro();
};
