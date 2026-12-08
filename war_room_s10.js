// =====================================================================
// WAR ROOM - STEP 10: profile, trophies, trophy toasts, the Book
//   * profile v2 = { v:2, stats:{}, trophies:{id: tick-stamp}, seen:{} }
//     saved through api.php (accounts) or localStorage (guest).  The old
//     5-star level array is still saved/loaded so Step 1-4 saves keep working.
//   * awardTrophy(id) -> toast with the trophy picture AND text.
//   * Book (menu page "book", key B or the button top-right):
//       Trophies tab - every trophy, achieved / locked, with progress
//       Story tab    - replay any cutscene you have already seen
// =====================================================================

var GUEST_PROFILE_KEY = "warroom_profile_guest";

function newProfile() { return { v: 2, stats: {}, trophies: {}, seen: {} }; }
var profile = newProfile();

function trophyDef(id) {
  for (var i = 0; i < TROPHIES.length; i++) if (TROPHIES[i].id === id) return TROPHIES[i];
  return null;
}
function hasTrophy(id) { return !!profile.trophies[id]; }
function trophyCount() { var n = 0; for (var i = 0; i < TROPHIES.length; i++) if (profile.trophies[TROPHIES[i].id]) n++; return n; }

function profileChanged() {
  profile.seen = seenCutscenes;
  try {
    if (currentAccount) saveTrophiesIfAccount();
    else localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(profile));
  } catch (e) {}
}

// --- merge helper (never loses progress) ------------------------------
function mergeProfile(into, from) {
  if (!from) return into;
  var k;
  if (from.stats) for (k in from.stats) into.stats[k] = Math.max(into.stats[k] || 0, from.stats[k] || 0);
  if (from.trophies) for (k in from.trophies) if (from.trophies[k] && !into.trophies[k]) into.trophies[k] = from.trophies[k];
  if (from.seen) for (k in from.seen) if (from.seen[k]) into.seen[k] = 1;
  return into;
}

// --- toasts ------------------------------------------------------------
var toasts = [];
var TOAST_TICKS = 140;
function pushToast(id, silent) {
  if (silent) return;
  toasts.push({ id: id, t: 0 });
}

function syncLegacyStars(id) {
  var m = /^lvl([1-9])$/.exec(id);
  if (m && trophies) trophies[parseInt(m[1], 10) - 1] = true;
}

function awardTrophy(id, silent) {
  if (!trophyDef(id) || profile.trophies[id]) return false;
  profile.trophies[id] = animClock || 1;
  syncLegacyStars(id);
  pushToast(id, silent);
  profileChanged();
  return true;
}

function profileBump(key, n) {
  profile.stats[key] = (profile.stats[key] || 0) + n;
  for (var i = 0; i < TROPHIES.length; i++) {
    var t = TROPHIES[i];
    if (t.stat === key && profile.stats[key] >= t.goal) awardTrophy(t.id);
  }
  if (key === "kills" && profile.stats.kills % 25 !== 0) return;   // save in batches
  profileChanged();
}

function trophyProgress(t) {
  if (!t.stat) return null;
  return { have: Math.min(t.goal, profile.stats[t.stat] || 0), goal: t.goal };
}

function drawToasts() {
  if (!toasts.length) return;
  var t = toasts[0];
  var d = trophyDef(t.id);
  var slide = t.t < 14 ? t.t / 14 : (t.t > TOAST_TICKS - 14 ? (TOAST_TICKS - t.t) / 14 : 1);
  slide = Math.max(0, Math.min(1, slide));
  var w = 250, h = 64, x = CANVAS_W - w - 10 + (1 - slide) * (w + 20), y = 10;
  ctx.save();
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.globalAlpha = 0.97;
  ctx.fillStyle = "#14171f"; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = "#f2c94c"; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  var img = imgCached("ui/trophy_" + t.id + ".png");
  if (imgReady(img)) ctx.drawImage(img, x + 8, y + 8, 48, 48);
  ctx.textAlign = "left";
  ctx.fillStyle = "#f2c94c"; ctx.font = "bold 10px Arial";
  ctx.fillText("TROPHY UNLOCKED", x + 64, y + 20);
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 14px Arial";
  ctx.fillText(d.name, x + 64, y + 37);
  ctx.fillStyle = "#9aa0ac"; ctx.font = "11px Arial";
  ctx.fillText(d.desc.length > 38 ? d.desc.substring(0, 36) + "…" : d.desc, x + 64, y + 54);
  ctx.restore();
}

function tickToasts() {
  if (!toasts.length) return;
  toasts[0].t++;
  if (toasts[0].t >= TOAST_TICKS) toasts.shift();
}

// ---------------------------------------------------------------------
// account load / save (v2)
// ---------------------------------------------------------------------
var _s10_apiLoad = apiLoad;
apiLoad = function (name, callback) {
  _s10_apiLoad(name, function (source, data) {
    var p = newProfile();
    mergeProfile(p, data && data.profile);
    // legacy star array -> level trophies
    var legacy = data && data.trophies;
    if (legacy && legacy.length) for (var i = 0; i < legacy.length; i++) if (legacy[i] && !p.trophies["lvl" + (i + 1)]) p.trophies["lvl" + (i + 1)] = 1;
    profile = p;
    seenCutscenes = p.seen;
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(seenCutscenes)); } catch (e) {}
    for (var j = 0; j < LEVELS_TOTAL; j++) trophies[j] = !!p.trophies["lvl" + (j + 1)];
    callback(source, data);
  });
};

saveTrophiesIfAccount = function () {
  if (!currentAccount) return;
  profile.seen = seenCutscenes;
  apiSave(currentAccount, { v: 2, trophies: trophies, profile: profile });
};

(function loadGuest() {
  try {
    var raw = localStorage.getItem(GUEST_PROFILE_KEY);
    if (raw) mergeProfile(profile, JSON.parse(raw));
  } catch (e) {}
  mergeProfile(profile, { seen: seenCutscenes });
  seenCutscenes = profile.seen;
  for (var j = 0; j < LEVELS_TOTAL; j++) if (profile.trophies["lvl" + (j + 1)]) trophies[j] = true;
})();

// ---------------------------------------------------------------------
// award wiring
// ---------------------------------------------------------------------
function checkRankTrophies() {
  var r = rankInfo(xp).rank;
  if (r >= 5) awardTrophy("rank5");
  if (r >= 10) awardTrophy("rank10");
}

var _s10_beginTally = beginTally;
beginTally = function () {
  _s10_beginTally();
  if (gameMode === "campaign" && tally) {
    awardTrophy("lvl" + tally.level);
    for (var i = 0; i < tally.lines.length; i++) {
      var lb = tally.lines[i].label;
      if (lb.indexOf("Flawless") === 0) awardTrophy("flawless");
      if (lb.indexOf("Speed") === 0) awardTrophy("speedrun");
    }
  }
  checkRankTrophies();
};

var _s10_choosePerk = choosePerk;
choosePerk = function (i) {
  _s10_choosePerk(i);
  for (var k in perkRanks) if (perkRanks[k] >= PERK_MAX_RANK) awardTrophy("maxperk");
};

var _s10_startWave = startWave;
startWave = function (i) {
  _s10_startWave(i);
  if (gameMode === "survival") {
    if (i + 1 >= 5) awardTrophy("survive5");
    if (i + 1 >= 10) awardTrophy("survive10");
  }
};

var _s10_afterLevel = afterLevel;
afterLevel = function () {
  if (level + 1 > LEVELS_TOTAL && gameMode === "campaign") awardTrophy("campaign");
  _s10_afterLevel();
};

// ---------------------------------------------------------------------
// THE BOOK
// ---------------------------------------------------------------------
var bookTab = "trophies";   // "trophies" | "story"
var bookSel = 0;
var BOOK_COLS = 7, BOOK_CW = 84, BOOK_CH = 70, BOOK_GAP = 4, BOOK_X = 14, BOOK_Y = 84;

function openBook() { menuPage = "book"; bookTab = "trophies"; bookSel = 0; }

function drawBookTrophyCell(i, x, y) {
  var t = TROPHIES[i], got = hasTrophy(t.id);
  ctx.fillStyle = got ? "rgba(242,201,76,0.14)" : "rgba(255,255,255,0.04)";
  roundRect(ctx, x, y, BOOK_CW, BOOK_CH, 8); ctx.fill();
  ctx.strokeStyle = i === bookSel ? "#ffffff" : (got ? "#f2c94c" : "#3a3f4d"); ctx.lineWidth = i === bookSel ? 3 : 2;
  roundRect(ctx, x, y, BOOK_CW, BOOK_CH, 8); ctx.stroke();
  var img = imgCached("ui/trophy_" + t.id + (got ? "" : "_locked") + ".png");
  if (imgReady(img)) ctx.drawImage(img, x + (BOOK_CW - 40) / 2, y + 5, 40, 40);
  ctx.textAlign = "center"; ctx.font = "10px Arial";
  ctx.fillStyle = got ? "#f2c94c" : "#6b7280";
  var nm = t.name.length > 15 ? t.name.substring(0, 14) + "…" : t.name;
  ctx.fillText(nm, x + BOOK_CW / 2, y + 58);
  (function (idx) { menuButtons.push({ x: x, y: y, w: BOOK_CW, h: BOOK_CH, onClick: function () { bookSel = idx; } }); })(i);
}

function drawBookDetail() {
  var t = TROPHIES[bookSel], got = hasTrophy(t.id);
  drawPanel(14, 392, 612, 80, 10);
  var img = imgCached("ui/trophy_" + t.id + (got ? "_big" : "_locked") + ".png");
  if (imgReady(img)) ctx.drawImage(img, 26, 398, 68, 68);
  ctx.textAlign = "left";
  ctx.fillStyle = got ? "#f2c94c" : "#9aa0ac"; ctx.font = "bold 16px Arial";
  ctx.fillText(t.name, 106, 418);
  ctx.fillStyle = "#e0e0e0"; ctx.font = "13px Arial";
  ctx.fillText(t.desc, 106, 440);
  var pr = trophyProgress(t);
  ctx.font = "bold 11px Arial";
  if (got) { ctx.fillStyle = "#6fcf97"; ctx.fillText("ACHIEVED", 106, 460); }
  else if (pr) {
    ctx.fillStyle = "#9aa0ac"; ctx.fillText("PROGRESS  " + pr.have + " / " + pr.goal, 106, 460);
    ctx.fillStyle = "#2a2e3a"; ctx.fillRect(236, 452, 160, 8);
    ctx.fillStyle = "#56ccf2"; ctx.fillRect(236, 452, 160 * pr.have / pr.goal, 8);
  } else { ctx.fillStyle = "#eb5757"; ctx.fillText("NOT YET ACHIEVED", 106, 460); }
}

function drawBookStory() {
  var cols = 2, w = 300, h = 44, gap = 8, x0 = 20, y0 = 90;
  for (var i = 0; i < STORY_ORDER.length; i++) {
    var id = STORY_ORDER[i], def = CUTSCENES[id], seen = hasSeenScene(id);
    var x = x0 + (i % cols) * (w + gap + 4), y = y0 + Math.floor(i / cols) * (h + gap);
    var label = seen ? def.title : "??? (not seen yet)";
    (function (sid) {
      drawMenuButton((seen ? "▶  " : "🔒  ") + label, x, y, w, h, function () {
        var wasPaused = paused;
        startCutscene(sid, function () { gameState = "menu"; menuPage = "book"; bookTab = "story"; paused = wasPaused; }, { replay: true });
      }, seen ? "#2b4a6a" : "#22252e", seen ? "#56ccf2" : "#3a3f4d", !seen);
    })(id);
  }
  ctx.textAlign = "center"; ctx.fillStyle = "#6b7280"; ctx.font = "11px Arial";
  ctx.fillText("Scenes unlock the first time they play. Click one to watch it again.", CANVAS_W / 2, 464);
}

function drawBookPage() {
  ctx.textAlign = "center"; ctx.fillStyle = "#f2c94c"; ctx.font = "bold 20px Arial";
  ctx.fillText("THE BOOK", CANVAS_W / 2, 30);
  drawBackButton();
  drawMenuButton("Trophies  " + trophyCount() + "/" + TROPHIES.length, 150, 46, 170, 28, function () { bookTab = "trophies"; },
    bookTab === "trophies" ? "#5a4a1b" : "#22252e", bookTab === "trophies" ? "#f2c94c" : "#3a3f4d");
  drawMenuButton("Story", 328, 46, 130, 28, function () { bookTab = "story"; },
    bookTab === "story" ? "#2b4a6a" : "#22252e", bookTab === "story" ? "#56ccf2" : "#3a3f4d");
  if (bookTab === "story") { drawBookStory(); return; }
  for (var i = 0; i < TROPHIES.length; i++) {
    drawBookTrophyCell(i, BOOK_X + (i % BOOK_COLS) * (BOOK_CW + BOOK_GAP), BOOK_Y + Math.floor(i / BOOK_COLS) * (BOOK_CH + BOOK_GAP));
  }
  drawBookDetail();
}

var _s10_drawMenuScreen = drawMenuScreen;
drawMenuScreen = function () {
  if (menuPage === "book") {
    drawBackdrop();
    menuButtons = [];
    drawBookPage();
    return;
  }
  _s10_drawMenuScreen();
};

var _s10_drawMainPage = drawMainPage;
drawMainPage = function () {
  _s10_drawMainPage();
  ctx.textAlign = "center"; ctx.fillStyle = "#6b7280"; ctx.font = "11px Arial";
  ctx.fillText("Q ultimate • E signature move • Tab swap ultimate • B open the Book", CANVAS_W / 2, 462);
  drawMenuButton("Book  " + trophyCount() + "/" + TROPHIES.length, CANVAS_W - 112, 10, 102, 28, openBook, "#5a4a1b", "#f2c94c");
};

// ---------------------------------------------------------------------
// loop + keys
// ---------------------------------------------------------------------
var _s10_Tick = Tick;
var _s10_rankTimer = 0;
Tick = function () {
  _s10_Tick();
  tickToasts();
  if (++_s10_rankTimer >= 40) { _s10_rankTimer = 0; if (gameState === "encounter" || gameState === "tally") checkRankTrophies(); }
  drawToasts();
};

document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && event.target.tagName === "INPUT") return;
    if (gameState === "menu" && !event.repeat) {
      var c = event.code;
      if (c === "KeyB") { if (menuPage === "book") menuPage = "main"; else if (menuPage === "main") openBook(); return; }
      if (menuPage === "book" && bookTab === "trophies") {
        var n = TROPHIES.length;
        if (c === "ArrowRight") { bookSel = (bookSel + 1) % n; return; }
        if (c === "ArrowLeft") { bookSel = (bookSel + n - 1) % n; return; }
        if (c === "ArrowDown") { bookSel = Math.min(n - 1, bookSel + BOOK_COLS); return; }
        if (c === "ArrowUp") { bookSel = Math.max(0, bookSel - BOOK_COLS); return; }
      }
      if (menuPage === "book" && (c === "Tab")) { bookTab = bookTab === "trophies" ? "story" : "trophies"; event.preventDefault && event.preventDefault(); return; }
    }
    prevDown(event);
  };
});
