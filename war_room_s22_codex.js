// =====================================================================
// WAR ROOM - STEP 22: THE BOOK v2 + PRACTICE FIXES
//   * Book tabs: Trophies, Story, Fighters, Bestiary, Terrain.  Bestiary
//     has every enemy with stats, how it fights, how to beat it, and an
//     animated VISUAL DEMO of its attack; Terrain explains every hazard.
//   * The Book opens from anywhere: menu, pause menu, and inside practice
//     (B key or the panel's Book button) - Back returns you where you were.
//   * Practice: no more live intel text (the Book explains everything),
//     title-case buttons (Sandbox / Trap Rooms / War Rooms), a compact
//     panel that always fits, and only the practice title at the start.
//   * Training page gains the Target Range.
// =====================================================================

// ---------------------------------------------------------------------
// enemies seen (stored with the scene flags so accounts keep them)
// ---------------------------------------------------------------------
function markEnemySeen(id) {
  if (!CODEX[id] || seenCutscenes["enemy_" + id]) return;
  seenCutscenes["enemy_" + id] = 1;
  if (typeof profileChanged === "function") profileChanged();
  var all = Object.keys(CODEX).every(function (k) { return seenCutscenes["enemy_" + k]; });
  if (all) awardIf("bestiary");
}
function enemySeen(id) { return !!seenCutscenes["enemy_" + id]; }
var _s22_makeEnemy = makeEnemy;
makeEnemy = function (typeId, x, y) {
  var e = _s22_makeEnemy(typeId, x, y);
  if (gameMode === "campaign" || gameMode === "survival" || gameMode === "daily") markEnemySeen(typeId);
  return e;
};

// ---------------------------------------------------------------------
// opening / closing the Book from anywhere
// ---------------------------------------------------------------------
var book = { tab: "trophies", sel: 0, fsel: 0, esel: 0, tsel: 0, ret: null, t: 0 };
var BOOK_TABS = [["trophies", "Trophies"], ["story", "Story"], ["fighters", "Fighters"], ["bestiary", "Bestiary"], ["terrain", "Terrain"]];
var BESTIARY_ORDER = Object.keys(CODEX).sort(function (a, b) { return (CODEX[a].lvl || 99) - (CODEX[b].lvl || 99); });

openBook = function (tab) {
  book.ret = { page: menuPage, state: gameState, paused: paused };
  if (gameState !== "menu") {           // from inside a room: pause first
    if (typeof pauseToMenu === "function") pauseToMenu();
  }
  menuPage = "book";
  book.tab = tab || book.tab || "trophies";
  bookTab = book.tab === "story" ? "story" : "trophies";
  book.t = 0;
  playSfx("ui_click");
};
function closeBook() {
  var r = book.ret;
  menuPage = (r && r.page && r.page !== "book") ? r.page : "main";
  if (r && (r.state === "encounter" || r.state === "exitReady") && paused && typeof resumeFromPause === "function") { menuPage = "main"; resumeFromPause(); }
  playSfx("ui_back");
}

// ---------------------------------------------------------------------
// BOOK PAGE
// ---------------------------------------------------------------------
MENU_PAGES.book = function () {
  book.t++;
  if (paused && pausedState && typeof drawPausedScene === "function") drawPausedScene();
  titleText("THE BOOK", CANVAS_W / 2, 32, 28, { theme: "menu", blur: 14 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, closeBook, "rgba(40,44,56,0.95)", "#9aa0ac");
  var tw = 108, gap = 6, x0 = (CANVAS_W - (BOOK_TABS.length * tw + (BOOK_TABS.length - 1) * gap)) / 2;
  for (var i = 0; i < BOOK_TABS.length; i++) {
    (function (t, x) {
      var on = book.tab === t[0];
      var label = t[1] + (t[0] === "trophies" ? "  " + trophyCount() + "/" + TROPHIES.length : t[0] === "bestiary" ? "  " + BESTIARY_ORDER.filter(enemySeen).length + "/" + BESTIARY_ORDER.length : "");
      drawMenuButton(label, x, 46, tw, 26, function () { book.tab = t[0]; bookTab = t[0] === "story" ? "story" : "trophies"; }, on ? "rgba(80,66,24,0.95)" : "rgba(24,26,34,0.95)", on ? "#f2c94c" : "#4a4f5c");
    })(BOOK_TABS[i], x0 + i * (tw + gap));
  }
  ({ trophies: bookTrophies, story: bookStory, fighters: bookFighters, bestiary: bookBestiary, terrain: bookTerrain })[book.tab]();
};

function bookTrophies() {
  var cols = 11, cw = 52, ch = 52, g = 4, x0 = (CANVAS_W - (cols * cw + (cols - 1) * g)) / 2, y0 = 82;
  for (var i = 0; i < TROPHIES.length; i++) {
    var t = TROPHIES[i], got = hasTrophy(t.id), x = x0 + (i % cols) * (cw + g), y = y0 + Math.floor(i / cols) * (ch + g);
    var hov = hotspot(x, y, cw, ch, "bt|" + i, "ui_hover");
    if (hov) book.sel = i;
    ctx.fillStyle = got ? "rgba(242,201,76,0.14)" : "rgba(255,255,255,0.04)"; roundRect(ctx, x, y, cw, ch, 8); ctx.fill();
    ctx.strokeStyle = i === book.sel ? "#ffffff" : got ? "#f2c94c" : "#3a3f4d"; ctx.lineWidth = i === book.sel ? 2.5 : 1.2; roundRect(ctx, x, y, cw, ch, 8); ctx.stroke();
    var img = imgCached("ui/trophy_" + t.id + (got ? "" : "_locked") + ".png");
    if (imgReady(img)) ctx.drawImage(img, x + 6, y + 6, 40, 40);
    (function (idx) { menuButtons.push({ x: x, y: y, w: cw, h: ch, key: "bt|" + idx, onClick: function () { book.sel = idx; } }); })(i);
  }
  var T = TROPHIES[Math.min(book.sel, TROPHIES.length - 1)], got2 = hasTrophy(T.id);
  var py = y0 + Math.ceil(TROPHIES.length / cols) * (ch + g) + 6;
  drawPanel(16, py, 608, 470 - py, 12);
  var big = imgCached("ui/trophy_" + T.id + (got2 ? "_big" : "_locked") + ".png");
  if (imgReady(big)) ctx.drawImage(big, 32, py + 14, 84, 84);
  titleText(T.name.toUpperCase(), 134, py + 40, 20, { theme: "menu", blur: 6, align: "left" });
  labelText(T.desc, 134, py + 64, 14, "#e0e0e0", "left", 600);
  var pr = trophyProgress(T);
  if (got2) labelText("ACHIEVED", 134, py + 90, 12, "#6fcf97", "left");
  else if (pr) {
    labelText("PROGRESS  " + pr.have + " / " + pr.goal, 134, py + 90, 12, "#9aa0ac", "left");
    ctx.fillStyle = "#2a2e3a"; ctx.fillRect(270, py + 82, 200, 8); ctx.fillStyle = "#56ccf2"; ctx.fillRect(270, py + 82, 200 * pr.have / pr.goal, 8);
  } else labelText("NOT YET ACHIEVED", 134, py + 90, 12, "#eb5757", "left");
}

function bookStory() {
  var cols = 2, w = 296, h = 34, gap = 6, x0 = (CANVAS_W - (cols * w + 10)) / 2, y0 = 84;
  for (var i = 0; i < STORY_ORDER.length; i++) {
    var id = STORY_ORDER[i], def = CUTSCENES[id], seen = hasSeenScene(id);
    var x = x0 + (i % cols) * (w + 10), y = y0 + Math.floor(i / cols) * (h + gap);
    (function (sid) {
      drawMenuButton((seen ? "▶  " : "") + (seen ? def.title : "???  (not seen yet)"), x, y, w, h, function () {
        var wp = paused;
        startCutscene(sid, function () { gameState = "menu"; menuPage = "book"; book.tab = "story"; paused = wp; }, { replay: true });
      }, seen ? "rgba(36,60,90,0.95)" : "rgba(22,24,30,0.95)", seen ? "#56ccf2" : "#3a3f4d", !seen);
    })(id);
  }
  labelText("Scenes unlock the first time they play. Click one to watch it again.", CANVAS_W / 2, 468, 11, "#6b7280");
}

function bookFighters() {
  var n = CHARACTERS.length, cw = 66, ch = 76, g = 6, x0 = 16, y0 = 84;
  for (var i = 0; i < n; i++) {
    var c = CHARACTERS[i], x = x0 + (i % 4) * (cw + g), y = y0 + Math.floor(i / 4) * (ch + g), open = charUnlocked(c.id);
    var hov = hotspot(x, y, cw, ch, "bf|" + i, "ui_hover");
    if (hov) book.fsel = i;
    ctx.fillStyle = i === book.fsel ? "rgba(80,66,24,0.9)" : "rgba(24,26,34,0.9)"; roundRect(ctx, x, y, cw, ch, 8); ctx.fill();
    ctx.strokeStyle = i === book.fsel ? "#f2c94c" : "#3a3f4d"; ctx.lineWidth = 1.5; roundRect(ctx, x, y, cw, ch, 8); ctx.stroke();
    if (!open) { try { ctx.filter = "brightness(0.15)"; } catch (e) {} }
    drawHero(c.id, "blade", "idle", 2, x + cw / 2, y + 34, 1.15, 0);
    try { ctx.filter = "none"; } catch (e2) {}
    var fs = 10; ctx.font = dfont(fs, "menu"); while (fs > 7 && ctx.measureText(c.name.toUpperCase()).width > cw - 6) { fs -= 0.5; ctx.font = dfont(fs, "menu"); }
    ctx.fillStyle = open ? "#e8e8ee" : "#6b7280"; ctx.textAlign = "center"; ctx.fillText(c.name.toUpperCase(), x + cw / 2, y + ch - 7);
    (function (idx) { menuButtons.push({ x: x, y: y, w: cw, h: ch, key: "bf|" + idx, onClick: function () { book.fsel = idx; } }); })(i);
  }
  var C = CHARACTERS[book.fsel], open2 = charUnlocked(C.id), sig = SIGS[C.id];
  // big portrait
  drawPanel(16, 254, 280, 216, 12);
  platformGlow(156, 400, 70, "rgba(242,201,76,0.3)");
  var cyc = Math.floor(book.t / 40) % 3;
  if (!open2) { try { ctx.filter = "brightness(0.15)"; } catch (e3) {} }
  drawHero(C.id, cyc === 1 ? "gun" : "blade", cyc === 2 ? "walk" : "idle", angleToDir(Math.sin(book.t * 0.02) * 1.2), 156, 350, 2.4, 0);
  try { ctx.filter = "none"; } catch (e4) {}
  drawPanel(306, 84, 318, 386, 12);
  titleText(C.name.toUpperCase(), 322, 118, 24, { theme: "menu", blur: 8, align: "left" });
  labelText(C.role.toUpperCase() + (open2 ? "" : "   -   LOCKED: " + C.unlock.text.toUpperCase()), 322, 136, 11, open2 ? "#56ccf2" : "#e0a060", "left");
  ctx.save(); ctx.font = ufont(13, 600); ctx.fillStyle = "#d8dce4"; ctx.textAlign = "left";
  var yy = wrapText(C.blurb, 322, 160, 288, 16) + 26;
  ctx.restore();
  labelText("BLADE", 322, yy, 10, "#8a909c", "left"); labelText(C.blade, 380, yy, 13, "#f0f0f0", "left"); yy += 20;
  labelText("GUN", 322, yy, 10, "#8a909c", "left"); labelText(C.gun + (C.gunMode === "scatter" ? "  (3 pellets)" : C.gunMode === "flame" ? "  (ignites)" : ""), 380, yy, 13, "#f0f0f0", "left"); yy += 26;
  if (sig) {
    labelText("SIGNATURE [E]  -  " + sig.name.toUpperCase(), 322, yy, 11, "#8ae0b0", "left"); yy += 16;
    ctx.save(); ctx.font = ufont(12, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "left"; yy = wrapText(sig.desc, 322, yy, 288, 15) + 24; ctx.restore();
  }
  labelText("STRENGTHS", 322, yy, 10, "#8a909c", "left"); yy += 16;
  var mods = C.mods || {}, good = [], bad = [];
  for (var r = 0; r < STAT_ROWS.length; r++) { var d = statDisplay(STAT_ROWS[r], mods); if (d.frac > 0.52) good.push(STAT_ROWS[r].label + " " + d.text); else if (d.frac < 0.48) bad.push(STAT_ROWS[r].label + " " + d.text); }
  ctx.save(); ctx.font = ufont(12, 600); ctx.textAlign = "left";
  ctx.fillStyle = "#6fcf97"; yy = wrapText(good.join(",  ") || "Balanced", 322, yy, 288, 15) + 20;
  ctx.restore();
  labelText("WEAKNESSES", 322, yy, 10, "#8a909c", "left"); yy += 16;
  ctx.save(); ctx.font = ufont(12, 600); ctx.fillStyle = "#ff8a7a"; ctx.textAlign = "left"; wrapText(bad.join(",  ") || "None", 322, yy, 288, 15); ctx.restore();
}

// ---------------------------------------------------------------------
// BESTIARY + animated visual demos
// ---------------------------------------------------------------------
function enemyIdleImg(id) {
  var d = ENEMY_TYPES[id];
  if (!d) return null;
  if (d.ship) return imgCached("space/" + (id === "dreadnought" ? "dreadnought" : id) + ".png");
  if (d.custom) return imgCached("hd6/" + d.storyImg + ".png");
  return sheetImg("enemies", id, d.weapon, "idle");
}
function drawEnemyIcon(id, x, y, size, dir) {
  var d = ENEMY_TYPES[id];
  if (!d) return;
  var img = enemyIdleImg(id);
  if (!img || !imgReady(img)) return;
  if (d.custom) { ctx.drawImage(img, x - size * 0.6, y - size * 0.6, size * 1.2, size * 1.2); return; }
  if (d.ship) {
    if (id === "dreadnought") { ctx.drawImage(img, 0, 0, 320, 160, x - size * 0.7, y - size * 0.35, size * 1.4, size * 0.7); return; }
    drawFrameRaw(img, 0, dir === undefined ? 2 : dir, x, y, size / 64, 0, 1); return;
  }
  drawFrameRaw(img, Math.floor(animClock / 8) % 2, dir === undefined ? 2 : dir, x, y, size / 64, 0, 1);
}

function bookBestiary() {
  var cols = 6, cs = 44, g = 4, x0 = 16, y0 = 84;
  drawPanel(x0 - 4, y0 - 4, cols * (cs + g) + 4, 390, 10);
  for (var i = 0; i < BESTIARY_ORDER.length; i++) {
    var id = BESTIARY_ORDER[i], x = x0 + (i % cols) * (cs + g), y = y0 + Math.floor(i / cols) * (cs + g), seen = enemySeen(id);
    var hov = hotspot(x, y, cs, cs, "be|" + i, "ui_hover");
    if (hov) book.esel = i;
    ctx.fillStyle = i === book.esel ? "rgba(80,66,24,0.9)" : "rgba(20,22,30,0.9)"; roundRect(ctx, x, y, cs, cs, 7); ctx.fill();
    ctx.strokeStyle = i === book.esel ? "#f2c94c" : ENEMY_TYPES[id].boss ? "#7a3a3a" : "#33384a"; ctx.lineWidth = 1.3; roundRect(ctx, x, y, cs, cs, 7); ctx.stroke();
    ctx.save(); ctx.beginPath(); roundRect(ctx, x + 1, y + 1, cs - 2, cs - 2, 6); ctx.clip();
    drawEnemyIcon(id, x + cs / 2, y + cs / 2 + 2, ENEMY_TYPES[id].boss ? 40 : 46, 2);
    ctx.restore();
    if (!seen) { ctx.fillStyle = "#56ccf2"; ctx.beginPath(); ctx.arc(x + cs - 6, y + 6, 3, 0, TWO_PI); ctx.fill(); }
    (function (idx) { menuButtons.push({ x: x, y: y, w: cs, h: cs, key: "be|" + idx, onClick: function () { book.esel = idx; } }); })(i);
  }
  labelText("blue dot = not met yet", x0, 466, 10, "#6b7280", "left");
  var id2 = BESTIARY_ORDER[book.esel], d = ENEMY_TYPES[id2], cx = CODEX[id2];
  var px = 310, pw = 314;
  drawPanel(px, 80, pw, 390, 12);
  // portrait
  ctx.save(); ctx.beginPath(); roundRect(ctx, px + 10, 90, 96, 96, 10); ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.04)"; ctx.fillRect(px + 10, 90, 96, 96);
  drawEnemyIcon(id2, px + 58, 140, d.custom ? 84 : d.ship ? 80 : 70, angleToDir(Math.sin(book.t * 0.02) * 1.4));
  ctx.restore();
  var nm = d.name.toUpperCase(), fs = 18;
  ctx.font = dfont(fs, "l" + Math.max(1, Math.min(8, cx.lvl || 1)));
  while (fs > 11 && ctx.measureText(nm).width > pw - 130) { fs -= 0.5; ctx.font = dfont(fs, "l" + Math.max(1, Math.min(8, cx.lvl || 1))); }
  ctx.fillStyle = d.boss ? "#ff8a7a" : "#ffffff"; ctx.textAlign = "left"; ctx.fillText(nm, px + 116, 110);
  labelText(cx.role.toUpperCase() + "  -  " + (cx.lvl ? "LEVEL " + cx.lvl + ": " + LEVELS[cx.lvl - 1].name.toUpperCase() : "DOOR EVENT"), px + 116, 126, 10, "#56ccf2", "left");
  // stat bars
  var stats4 = [["HEALTH", Math.min(1, d.hp / (d.boss ? 600 : 130))], ["SPEED", Math.min(1, (d.speed || 0) / 3.6)],
                ["DAMAGE", Math.min(1, (d.dmg || d.swingDmg || d.chargeDmg || d.biteDmg || d.slamDmg || d.missileDmg || d.ramDmg || 8) / 22)], ["XP", Math.min(1, (d.xp || 0) / (d.boss ? 260 : 20))]];
  for (var s = 0; s < 4; s++) {
    var sy = 140 + s * 12;
    labelText(stats4[s][0], px + 116, sy + 7, 8, "#8a909c", "left", 700);
    ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fillRect(px + 162, sy, 140, 6);
    ctx.fillStyle = ["#eb5757", "#56ccf2", "#ff9a3c", "#a78bfa"][s]; ctx.fillRect(px + 162, sy, 140 * stats4[s][1], 6);
  }
  ctx.save(); ctx.font = ufont(12, 600); ctx.textAlign = "left";
  ctx.fillStyle = "#c8ccd4"; var yy = wrapText(cx.desc, px + 12, 204, pw - 24, 14) + 18;
  labelText("HOW IT FIGHTS", px + 12, yy, 10, "#ff9a3c", "left"); yy += 14;
  ctx.font = ufont(12, 600); ctx.fillStyle = "#e0e3ea"; yy = wrapText(cx.how, px + 12, yy, pw - 24, 14) + 18;
  labelText("HOW TO BEAT IT", px + 12, yy, 10, "#8ae0b0", "left"); yy += 14;
  ctx.font = ufont(12, 600); ctx.fillStyle = "#e0e3ea"; yy = wrapText(cx.beat, px + 12, yy, pw - 24, 14) + 10;
  ctx.restore();
  var dh = Math.max(70, 462 - yy), dy = 470 - 8 - dh;
  if (dy < yy) { dy = yy; dh = 462 - yy; }
  drawDemo(cx.demo, id2, px + 12, dy, pw - 24, dh);
}

// one generic animated diagram per attack style
function drawDemo(kind, id, x, y, w, h) {
  var P = 120, t = book.t % P, k = t / P;
  ctx.fillStyle = "rgba(10,12,16,0.9)"; roundRect(ctx, x, y, w, h, 8); ctx.fill();
  labelText("VISUAL DEMO", x + 8, y + 12, 8, "#8a909c", "left", 700);
  ctx.fillStyle = "#56ccf2"; ctx.beginPath(); ctx.arc(x + w - 46, y + 9, 4, 0, TWO_PI); ctx.fill();
  labelText("= YOU", x + w - 8, y + 12, 8, "#8a909c", "right", 700);
  ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.beginPath(); ctx.moveTo(x + 6, y + 18); ctx.lineTo(x + w - 6, y + 18); ctx.stroke();
  var hdr = 19; y += hdr; h -= hdr;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h - 1); ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,0.05)"; ctx.lineWidth = 1;
  for (var gx = x; gx < x + w; gx += 16) { ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
  var ex = x + w * 0.28, ey = y + h * 0.5, px = x + w * 0.72, py = y + h * 0.5;
  var red = "rgba(235,70,60,", sideStep = 0, back = 0, warn = 0, hitFx = false;
  function you(x2, y2) {
    ctx.fillStyle = "#56ccf2"; ctx.beginPath(); ctx.arc(x2, y2, 6, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x2, y2, 9, 0, TWO_PI); ctx.stroke();
  }
  function enemy(x2, y2) { drawEnemyIcon(id, x2, y2, 30, angleToDir(Math.atan2(py - y2, px - x2))); }
  var phase = k < 0.35 ? 0 : k < 0.6 ? 1 : 2;     // approach/telegraph, strike, punish
  switch (kind) {
    case "melee": case "sweep": case "chomp": {
      var ax = ex + (px - ex - 34) * Math.min(1, k / 0.3);
      if (phase >= 1) back = Math.min(1, (k - 0.35) / 0.1) * 26;
      if (phase === 1) { ctx.fillStyle = red + (0.2 + 0.25 * Math.sin(t)) + ")"; ctx.beginPath(); ctx.moveTo(ax, ey); ctx.arc(ax, ey, kind === "sweep" ? 46 : 36, -(kind === "sweep" ? 1.6 : 1.1), kind === "sweep" ? 1.6 : 1.1); ctx.closePath(); ctx.fill(); }
      enemy(ax, ey); you(px + back - (phase === 2 ? (k - 0.6) * 60 : 0), py);
      if (phase === 2 && t % 20 < 6) hitFx = [ax, ey];
      break;
    }
    case "charge": case "pounce": case "swoop": case "ram": case "dive": {
      var dash = phase === 1 ? (k - 0.35) / 0.25 : phase === 2 ? 1 : 0;
      if (phase === 0) { ctx.fillStyle = red + (0.12 + 0.3 * k / 0.35) + ")"; ctx.fillRect(ex, ey - 9, px - ex, 18); }
      sideStep = phase >= 0 && k > 0.25 ? Math.min(1, (k - 0.25) / 0.1) * 28 : 0;
      if (kind === "dive") { ctx.fillStyle = red + "0.25)"; ctx.beginPath(); ctx.arc(px, py, 24, 0, TWO_PI); ctx.fill(); }
      enemy(ex + (px - ex) * dash, ey);
      you(px, py - sideStep);
      break;
    }
    case "ranged": case "burst": case "volley": case "missile": case "harpoon": case "laser": {
      var shots = kind === "burst" ? 3 : kind === "volley" ? 3 : 1;
      sideStep = Math.sin(k * TWO_PI) * 22;
      ctx.strokeStyle = "rgba(255,176,96,0.6)"; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(px, py); ctx.stroke(); ctx.setLineDash([]);
      for (var s = 0; s < shots; s++) {
        var sk = ((k * 2 + s * (kind === "volley" ? 0 : 0.08)) % 1);
        var ang = kind === "volley" ? (s - 1) * 0.25 : 0;
        var sx = ex + Math.cos(ang) * (px - ex) * sk, sy = ey + Math.sin(ang) * (px - ex) * sk;
        ctx.fillStyle = kind === "harpoon" ? "#e0e4ea" : "#ffb060"; ctx.beginPath(); ctx.arc(sx, sy, kind === "missile" ? 4 : 3, 0, TWO_PI); ctx.fill();
      }
      enemy(ex, ey); you(px, py + sideStep);
      break;
    }
    case "explode": case "deathcloud": {
      var ax2 = ex + (px - ex - 40) * Math.min(1, k / 0.35);
      var swell = phase === 1 ? (k - 0.35) / 0.25 : 0;
      if (phase >= 1) back = Math.min(1, (k - 0.35) / 0.15) * 50;
      if (phase === 1) { ctx.strokeStyle = red + "0.9)"; ctx.beginPath(); ctx.arc(ax2, ey, 44 * swell, 0, TWO_PI); ctx.stroke(); }
      if (phase === 2) { ctx.fillStyle = kind === "deathcloud" ? "rgba(140,230,90,0.35)" : "rgba(120,230,80,0.35)"; ctx.beginPath(); ctx.arc(ax2, ey, 40, 0, TWO_PI); ctx.fill(); }
      else enemy(ax2, ey);
      you(px + back, py);
      break;
    }
    case "heal": {
      var ally = [x + w * 0.45, y + h * 0.25];
      drawEnemyIcon("grunt", ally[0], ally[1], 24, 2);
      ctx.strokeStyle = "rgba(110,240,150,0.9)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ally[0], ally[1]); ctx.stroke();
      enemy(ex, ey); you(px, py);
      ctx.fillStyle = "#ffe08a"; var bk = (k * 3) % 1; ctx.beginPath(); ctx.arc(px + (ex - px) * bk, py + (ey - py) * bk, 2.5, 0, TWO_PI); ctx.fill();
      break;
    }
    case "shield": {
      var a = k * TWO_PI;
      var ox = ex + 40, oy = ey;
      ctx.strokeStyle = "#bfe8ff"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ox, oy, 20, -0.9, 0.9); ctx.stroke();
      enemy(ox, oy);
      you(ox + Math.cos(a * 0.5 + 0.3) * 58, oy + Math.sin(a * 0.5 + 0.3) * 36);
      break;
    }
    case "slam": case "ring": {
      var r = phase === 0 ? 0 : (k - 0.35) * 260;
      enemy(ex + 40, ey);
      if (phase === 0) { ctx.fillStyle = red + (0.1 + 0.3 * k / 0.35) + ")"; ctx.beginPath(); ctx.arc(ex + 40, ey, 50, 0, TWO_PI); ctx.fill(); }
      else {
        ctx.strokeStyle = kind === "ring" ? "rgba(150,255,230,0.9)" : red + "0.8)"; ctx.lineWidth = 5;
        if (kind === "ring") { ctx.beginPath(); ctx.arc(ex + 40, ey, r, 0.5, TWO_PI - 0.5); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(ex + 40, ey, Math.min(r, 60), 0, TWO_PI); ctx.stroke(); }
      }
      var yy0 = kind === "ring" ? Math.min(1, k / 0.3) * 0 : 0;
      you(kind === "ring" ? ex + 40 + 70 : px + Math.min(1, k / 0.3) * 10, kind === "ring" ? ey + yy0 : py);
      break;
    }
    case "breath": case "cone": case "beam": {
      var face = kind === "beam" ? -0.6 + k * 1.2 : 0;
      ctx.fillStyle = phase === 1 || kind === "beam" ? "rgba(255,140,40,0.4)" : red + "0.15)";
      ctx.beginPath(); ctx.moveTo(ex, ey);
      if (kind === "beam") { ctx.save(); ctx.translate(ex, ey); ctx.rotate(face); ctx.fillRect(0, -6, w, 12); ctx.restore(); }
      else { ctx.arc(ex, ey, w * 0.6, face - 0.45, face + 0.45); ctx.closePath(); ctx.fill(); }
      enemy(ex, ey);
      you(px, py - (kind === "beam" ? (face + 0.7) * 30 : Math.min(1, k / 0.3) * 34));
      break;
    }
    case "emerge": {
      var up = Math.max(0, (k - 0.3) / 0.2);
      ctx.strokeStyle = "rgba(160,220,255,0.8)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(ex, ey + 10, 10 + 20 * ((k * 3) % 1), 5 + 8 * ((k * 3) % 1), 0, 0, TWO_PI); ctx.stroke();
      if (up > 0) { ctx.globalAlpha = Math.min(1, up); enemy(ex + (px - ex - 34) * Math.max(0, (k - 0.5) / 0.3), ey); ctx.globalAlpha = 1; }
      you(px - Math.max(0, (k - 0.45)) * 70, py);
      break;
    }
    case "firecircle": {
      for (var c = 0; c < 3; c++) {
        var ccx = px + [0, -26, 22][c], ccy = py + [0, 16, -18][c];
        var a2 = Math.min(1, k / 0.45);
        ctx.fillStyle = k < 0.45 ? red + (0.1 + 0.25 * a2) + ")" : "rgba(255,150,50,0.55)";
        ctx.beginPath(); ctx.arc(ccx, ccy, 14, 0, TWO_PI); ctx.fill();
      }
      enemy(ex, ey); you(px + Math.min(1, k / 0.4) * 44, py + Math.min(1, k / 0.4) * 30);
      break;
    }
    case "tidal": {
      var wx = x + w * ((k * 1.4) % 1.2 - 0.1), gapY = y + h * 0.35;
      ctx.fillStyle = "rgba(190,235,255,0.7)"; ctx.fillRect(wx - 8, y, 16, gapY - y); ctx.fillRect(wx - 8, gapY + 26, 16, y + h - gapY - 26);
      you(x + w * 0.6, gapY + 13);
      enemy(x + 18, y + h * 0.75);
      break;
    }
    default:
      enemy(ex, ey); you(px, py);
  }
  if (hitFx) { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(hitFx[0], hitFx[1] - 8, 4, 0, TWO_PI); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1; roundRect(ctx, x, y - hdr, w, h + hdr, 8); ctx.stroke();
}

// ---------------------------------------------------------------------
// TERRAIN
// ---------------------------------------------------------------------
var TERRAIN_ICONS = { poison: "fx2/hazard_poison.png", fire: "fx2/hazard_fire.png", ice: "fx2/hazard_ice.png", quicksand: "fx2/hazard_quicksand.png",
  thorns: "fx2/hazard_thorns.png", key: "fx2/key.png", altar: "fx2/altar.png", exit: "doors/emblem_exit.png", cursed: "doors/emblem_cursed.png",
  treasure: "fx3/chest_closed.png", elite: "fx3/crown.png", satellite: "space/satellite.png", clue: "doors/emblem_powerup.png" };
function bookTerrain() {
  var x0 = 16, y0 = 84, rh = 22;
  drawPanel(x0 - 4, y0 - 4, 214, 390, 10);
  for (var i = 0; i < TERRAIN_CODEX.length; i++) {
    var T = TERRAIN_CODEX[i], y = y0 + i * rh;
    (function (idx, t) {
      drawMenuButton(t.name, x0, y, 202, rh - 3, function () { book.tsel = idx; }, idx === book.tsel ? "rgba(80,66,24,0.95)" : "rgba(22,24,30,0.9)", idx === book.tsel ? "#f2c94c" : "#3a3f4d");
    })(i, T);
  }
  var S = TERRAIN_CODEX[book.tsel];
  drawPanel(240, 80, 384, 390, 12);
  titleText(S.name.toUpperCase(), 256, 114, 22, { theme: "menu", blur: 8, align: "left" });
  // illustration
  ctx.save(); ctx.beginPath(); roundRect(ctx, 256, 130, 352, 170, 10); ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.04)"; ctx.fillRect(256, 130, 352, 170);
  drawTerrainArt(S.id, 432, 215);
  ctx.restore();
  labelText("FOUND IN", 256, 322, 10, "#8a909c", "left", 700);
  labelText(S.where || "-", 316, 322, 12, "#56ccf2", "left", 700);
  ctx.save(); ctx.font = ufont(14, 600); ctx.fillStyle = "#e0e3ea"; ctx.textAlign = "left";
  wrapText(S.text, 256, 346, 352, 18);
  ctx.restore();
}
function drawYou(x, y) {
  ctx.fillStyle = "#56ccf2"; ctx.beginPath(); ctx.arc(x, y, 6, 0, TWO_PI); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 9, 0, TWO_PI); ctx.stroke();
}
function drawTerrainArt(id, cx, cy) {
  var t = book.t, src = TERRAIN_ICONS[id], ph = (t % 120) / 120;
  if (id === "cover") {
    ctx.fillStyle = "#8a6a44"; ctx.fillRect(cx - 24, cy - 26, 48, 52); ctx.strokeStyle = "#3a2a1a"; ctx.lineWidth = 2; ctx.strokeRect(cx - 24, cy - 26, 48, 52);
    ctx.beginPath(); ctx.moveTo(cx - 24, cy - 26); ctx.lineTo(cx + 24, cy + 26); ctx.moveTo(cx + 24, cy - 26); ctx.lineTo(cx - 24, cy + 26); ctx.stroke();
    drawEnemyIcon("spitter", cx - 140, cy, 40, 6);
    var bx = cx - 120 + (t * 3) % 96;
    ctx.fillStyle = "#ffb060"; ctx.beginPath(); ctx.arc(bx, cy, 3.5, 0, TWO_PI); ctx.fill();
    if ((t * 3) % 96 > 88) { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(cx - 26, cy, 6, 0, TWO_PI); ctx.fill(); }
    drawYou(cx + 46, cy);
    return;
  }
  if (id === "wave") {
    var wx = cx - 170 + (t * 4) % 340, gy = cy - 30;
    ctx.fillStyle = "rgba(190,235,255,0.85)"; ctx.fillRect(wx - 10, cy - 85, 20, gy - (cy - 85)); ctx.fillRect(wx - 10, gy + 50, 20, cy + 85 - gy - 50);
    ctx.strokeStyle = "rgba(190,235,255,0.35)"; ctx.setLineDash([4, 4]); ctx.strokeRect(cx - 170, gy, 340, 50); ctx.setLineDash([]);
    drawYou(cx + 40, gy + 25);
    return;
  }
  if (id === "lightning") {
    var f = t % 70, leave = Math.min(1, Math.max(0, (f - 10) / 20));
    var rr = Math.min(40, f * 1.2);
    ctx.fillStyle = "rgba(255,240,160," + (f < 44 ? 0.12 + f / 200 : 0.65) + ")"; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = "rgba(255,240,160,0.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 40, 0, TWO_PI); ctx.stroke();
    if (f >= 44 && f < 52) { ctx.strokeStyle = "#fffbe0"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - 4, cy - 82); ctx.lineTo(cx + 12, cy - 44); ctx.lineTo(cx - 8, cy - 22); ctx.lineTo(cx + 2, cy); ctx.stroke(); }
    drawYou(cx + 70 * leave, cy + 10);
    return;
  }
  if (id === "wind") {
    ctx.strokeStyle = "rgba(220,220,240,0.6)"; ctx.lineWidth = 2;
    for (var k = 0; k < 8; k++) { var yy = cy - 70 + k * 20, xx = cx - 170 + ((t * 5 + k * 47) % 340); ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 40, yy); ctx.stroke(); }
    drawYou(cx - 60 + ph * 120, cy);
    labelText("push", cx - 60 + ph * 120, cy - 16, 9, "#c8ccd4");
    return;
  }
  if (id === "elite") {
    var ar = 30 + Math.sin(t * 0.1) * 3;
    ctx.strokeStyle = "rgba(255,210,80,0.7)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy + 6, ar, 0, TWO_PI); ctx.stroke();
    drawEnemyIcon("brute", cx, cy + 4, 70, 2);
    var cr = imgCached("fx3/crown.png");
    if (imgReady(cr)) ctx.drawImage(cr, cx - 18, cy - 58 + Math.sin(t * 0.08) * 2, 36, 28);
    return;
  }
  if (src) {
    var im = imgCached(src);
    if (imgReady(im)) {
      if (id === "satellite") ctx.drawImage(im, 0, 0, 96, 96, cx - 54, cy - 54, 108, 108);
      else {
        var sc = Math.min(130 / im.naturalWidth, 120 / im.naturalHeight, 3);
        var w = im.naturalWidth * sc, h = im.naturalHeight * sc;
        ctx.drawImage(im, cx - w / 2, cy - h / 2 + (id === "key" ? Math.sin(t * 0.06) * 4 : 0), w, h);
      }
    }
    // the hazards show you walking around their edge
    if ({ poison: 1, fire: 1, ice: 1, quicksand: 1, thorns: 1 }[id]) { var a = t * 0.03; drawYou(cx + Math.cos(a) * 120, cy + Math.sin(a) * 55); }
    if (id === "key") { var kx = cx - 140 + ((t * 1.6) % 140); drawYou(Math.min(cx - 22, kx), cy + 4); }
  }
}

// ---------------------------------------------------------------------
// PRACTICE FIXES
// ---------------------------------------------------------------------
var _s22_drawIntel = drawIntel;
drawIntel = function (target, x, y) { if (gameMode === "practice") return; _s22_drawIntel(target, x, y); };
var _s22_drawHazardLabels = drawHazardLabels;
drawHazardLabels = function () { if (gameMode === "practice") return; _s22_drawHazardLabels(); };

// only the practice title at the start of a practice room
var _s22_beginPractice = beginPractice;
beginPractice = function (cfg) {
  _s22_beginPractice(cfg);
  var lv = LEVELS[cfg.level - 1];
  var kind = cfg.kind === "sandbox" ? "SANDBOX" : cfg.kind === "boss" ? "WAR ROOM" : "TRAP ROOM";
  var big = cfg.kind === "boss" ? ENEMY_TYPES[lv.boss].name.toUpperCase() : lv.name.toUpperCase();
  showTitleCard("PRACTICE  -  " + kind, big, "l" + cfg.level);
  practice.sandLevel = cfg.level;
};
// a title card on screen hides the wave banner + boss name banner (no stacked titles)
var _s22_waveBanner = waveBanner;
waveBanner = function (label, timer) { if (hudFx.titleCard) return; _s22_waveBanner(label, timer); };
var _s22_drawBossIntro = drawBossIntro;
drawBossIntro = function () { if (hudFx.titleCard || gameMode === "practice") return; _s22_drawBossIntro(); };
var _s22_objectiveText = objectiveText;
objectiveText = function () {
  if (gameMode === "practice" && practice.cfg && gameState === "encounter") {
    var lv = LEVELS[practice.cfg.level - 1];
    if (practice.cfg.kind === "sandbox") return "PRACTICE  -  SANDBOX  -  " + aliveEnemies() + " ENEMIES";
    if (practice.cfg.kind === "boss") return "PRACTICE  -  " + ENEMY_TYPES[lv.boss].name.toUpperCase();
    var base = _s22_objectiveText();
    return "PRACTICE  -  " + base;
  }
  return _s22_objectiveText();
};

// compact practice panel: always fits on screen
drawPracticePanel = function () {
  var w = 152, x = CANVAS_W - w - 6, y = 46, space = isSpace();
  if (hudFx.titleCard) { practice.panelRect = { x: 0, y: 0, w: 0, h: 0 }; return; }   // never on top of the title
  if (!practice.panel) {
    drawMenuButton("Panel (H)", CANVAS_W - 84, 46, 78, 20, function () { practice.panel = true; }, "rgba(30,34,46,0.9)", "#9aa0ac");
    drawMenuButton("Book (B)", CANVAS_W - 84, 70, 78, 20, function () { openBook("bestiary"); }, "rgba(80,66,24,0.95)", "#f2c94c");
    practice.panelRect = { x: CANVAS_W - 84, y: 46, w: 78, h: 44 };
    return;
  }
  var maxY = CANVAS_H - 50;                      // stay above the ability dock
  var sandbox = practice.cfg.kind === "sandbox";
  var lvSel = practice.sandLevel || practice.cfg.level || 1;
  var spawnList = [];
  if (sandbox) {
    var L = LEVELS[lvSel - 1];
    var seen = {};
    (L.waves || []).forEach(function (wv) { wv.forEach(function (n) { seen[n] = 1; }); });
    spawnList = Object.keys(seen);
    if (lvSel === 1) spawnList = ["grunt", "spitter"];
    spawnList.push(L.boss);
    if (lvSel >= 2) spawnList.push("mimic");
  }
  var h = 26 + (sandbox ? 22 + Math.ceil(spawnList.length / 2) * 19 + 4 + (space ? 0 : 22) : 0) + (sandbox ? 7 : 6) * 19 + 6;
  if (y + h > maxY) h = maxY - y;
  ctx.save();
  ctx.fillStyle = "rgba(6,8,12,0.8)"; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = "rgba(86,204,242,0.4)"; ctx.lineWidth = 1; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.restore();
  labelText("PRACTICE", x + 8, y + 15, 11, "#56ccf2", "left");
  drawMenuButton("Book (B)", x + w - 96, y + 4, 50, 16, function () { openBook("bestiary"); }, "rgba(80,66,24,0.95)", "#f2c94c");
  drawMenuButton("Hide (H)", x + w - 44, y + 4, 40, 16, function () { practice.panel = false; }, "rgba(30,34,46,0.9)", "#6b7280");
  var yy = y + 26;
  if (sandbox) {
    for (var lv = 1; lv <= LEVELS_TOTAL; lv++) {
      (function (l) {
        drawMenuButton(String(l), x + 6 + (l - 1) * 17.5, yy, 16, 16, function () { practice.sandLevel = l; }, l === lvSel ? "rgba(214,160,30,1)" : "rgba(30,34,46,0.95)", l === lvSel ? "#ffffff" : THEMES["l" + l].accent);
      })(lv);
    }
    yy += 22;
    for (var i = 0; i < spawnList.length; i++) {
      (function (tid, bx, by) {
        var d = ENEMY_TYPES[tid], nm = d.name.replace(/^The /, "").replace(/^Captain /, "");
        drawMenuButton(nm, bx, by, 68, 17, function () { sandboxSpawn(tid); },
                       d.boss ? "rgba(90,30,30,0.95)" : "rgba(30,40,56,0.95)", d.boss ? "#ff8a7a" : "#7fb6d8");
      })(spawnList[i], x + 6 + (i % 2) * 72, yy + Math.floor(i / 2) * 19);
    }
    yy += Math.ceil(spawnList.length / 2) * 19 + 4;
    if (!space) {
      var hz = [["Poison", "poison", "#8be85c"], ["Fire", "fire", "#ff9a3c"], ["Ice", "ice", "#8fd0ff"]];
      if (lvSel >= 6) hz = [["Thorns", "thorns", "#b6e36a"], ["Bolt", "lightning", "#fff2a0"], ["Wave", "wave", "#9fe0ff"]];
      hz.forEach(function (H, k) {
        drawMenuButton(H[0], x + 6 + k * 47, yy, 45, 17, function () {
          var p = aimPoint(90);
          if (H[1] === "lightning") addStrike(p[0], p[1], 34, 34, 12, "lightning");
          else if (H[1] === "wave") seaWaves.push({ dir: 1, x: -20, gapY: Math.max(150, p[1] - 35), gapH: 70, speed: 7, dmg: 6, warn: 40, hit: false });
          else addHazard(H[1], p[0], p[1], H[1] === "ice" ? 46 : 36, H[1] === "ice" ? 99999 : H[1] === "thorns" ? 260 : 600, H[1] === "thorns" ? 30 : 0);
        }, "rgba(30,34,46,0.95)", H[2]);
      });
      yy += 22;
    }
  }
  var tg = function (label, on, fn) {
    if (yy + 17 > y + h) return;
    drawMenuButton(label + (on ? ": On" : ": Off"), x + 6, yy, w - 12, 17, fn, on ? "rgba(36,80,52,0.95)" : "rgba(40,40,48,0.95)", on ? "#6fcf97" : "#7a808c");
    yy += 19;
  };
  tg("God Mode", practice.god, function () { practice.god = !practice.god; });
  tg("Freeze Enemies", practice.freeze, function () { practice.freeze = !practice.freeze; });
  tg("Infinite Ammo", practice.ammo, function () { practice.ammo = !practice.ammo; });
  if (yy + 17 <= y + h) { drawMenuButton("Charge Ultimate (Q)", x + 6, yy, w - 12, 17, giveUltimate, "rgba(80,66,24,0.95)", "#f2c94c"); yy += 19; }
  if (yy + 17 <= y + h) { drawMenuButton("Heal + Clear Statuses", x + 6, yy, w - 12, 17, function () { playerHealth = maxHealth; clearStatuses(); }, "rgba(30,60,40,0.95)", "#8ae0b0"); yy += 19; }
  if (sandbox && yy + 17 <= y + h) { drawMenuButton("Clear Enemies", x + 6, yy, w - 12, 17, function () { enemies = []; enemyShots = []; hazards = []; }, "rgba(60,30,30,0.95)", "#ff8a7a"); yy += 19; }
  if (yy + 17 <= y + h) {
    drawMenuButton("Restart", x + 6, yy, (w - 16) / 2, 17, practiceRetry, "rgba(40,44,56,0.95)", "#c8ccd4");
    drawMenuButton("Leave", x + 10 + (w - 16) / 2, yy, (w - 16) / 2, 17, function () { transition(function () { endTraining("practice_menu"); }); }, "rgba(60,30,30,0.95)", "#ff8a7a");
  }
  practice.panelRect = { x: x, y: y, w: w, h: h };
};

// training hub: Tutorial / Practice / Target Range (title-case buttons)
MENU_PAGES.training = function () {
  titleText("TRAINING", CANVAS_W / 2, 40, 32, { theme: "training", blur: 16 });
  drawBackButton();
  labelText("Optional. Practice and the tutorial never count toward records.", CANVAS_W / 2, 62, 12, "#9aa0ac");
  var ch = settings.character, cw = 196, gap = 10, x0 = (CANVAS_W - (3 * cw + 2 * gap)) / 2, y = 76, h = 384;
  trainingCard(x0, y, cw, h, "TUTORIAL",
    ["A guided walk-through in a safe yard: moving, blade, gun, gadgets, XP, terrain, four enemy types, your signature and the ultimate.", "About 5 minutes. You cannot die."],
    [["Start Tutorial", startTutorial]], "#ffd35a");
  platformGlow(x0 + cw / 2, 330, 40, "rgba(255,211,90,0.3)");
  drawHero(ch, "blade", "idle", angleToDir(Math.atan2(mouseY - 300, mouseX - (x0 + cw / 2))), x0 + cw / 2, 300, 1.6, 0);
  trainingCard(x0 + cw + gap, y, cw, h, "PRACTICE",
    ["Drill exactly what you want: any trap room, any boss, or a sandbox where you spawn enemies and hazards.", "The Book (B) explains every enemy."],
    [["Sandbox", function () { menuPage = "practice_sandbox"; }, "rgba(36,60,90,0.95)", "#56ccf2"],
     ["Trap Rooms", function () { menuPage = "practice_trap"; }, "rgba(110,40,36,0.95)", "#ff8a7a"],
     ["War Rooms", function () { menuPage = "practice_boss"; }, "rgba(36,60,90,0.95)", "#56ccf2"]], "#56ccf2");
  var best = (typeof profile !== "undefined" && profile.stats.rangeBest) || 0;
  trainingCard(x0 + 2 * (cw + gap), y, cw, h, "RANGE",
    ["45 seconds. Shoot or slash the wooden targets, grab the gold ones, leave the red bombs alone.", "Best score: " + best + "   (300+ earns a trophy)"],
    [["Start Range", startRange, "rgba(80,66,24,0.95)", "#f2c94c"]], "#f2c94c");
};
MENU_PAGES.practice = MENU_PAGES.training;

// level pickers: two columns so all 8 levels fit
levelButtons = function (onPick, label) {
  for (var i = 0; i < LEVELS_TOTAL; i++) {
    (function (lv) {
      var t = THEMES["l" + lv], cfg = LEVELS[lv - 1];
      var col = (lv - 1) % 2, row = Math.floor((lv - 1) / 2);
      var bx = 20 + col * 306, by = 82 + row * 96;
      drawMenuButton("Level " + lv + "  -  " + cfg.name, bx, by, 294, 40, function () { onPick(lv); }, "rgba(20,22,30,0.95)", t.accent);
      ctx.save(); ctx.font = ufont(11, 600); ctx.fillStyle = "#9aa0ac"; ctx.textAlign = "center";
      var txt = label(lv), lines = 0, words = txt.split(" "), line = "", out = [];
      for (var k = 0; k < words.length; k++) { var test = line ? line + " " + words[k] : words[k]; if (ctx.measureText(test).width > 286 && line) { out.push(line); line = words[k]; } else line = test; }
      if (line) out.push(line);
      out = out.slice(0, 3);
      for (var j = 0; j < out.length; j++) ctx.fillText(out[j], bx + 147, by + 54 + j * 13);
      ctx.restore();
    })(i + 1);
  }
};
MENU_PAGES.practice_trap = function () {
  titleText("PRACTICE: TRAP ROOMS", CANVAS_W / 2, 40, 26, { theme: "training", blur: 14 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "training"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  levelButtons(function (lv) { startPractice({ kind: "trap", level: lv }); }, function (lv) {
    var names = {};
    (LEVELS[lv - 1].waves || []).forEach(function (wv) { wv.forEach(function (n) { names[ENEMY_TYPES[n].name] = 1; }); });
    var hz = { poison: "poison pools", fire: "fire vents", ice: "ice patches", jungle: "quicksand + thorns", sea: "rogue waves", storm: "lightning + wind" }[LEVELS[lv - 1].hazard];
    return Object.keys(names).join(", ") + (hz ? "  +  " + hz : "") + (LEVELS[lv - 1].space ? "  -  defend the satellite" : "  -  find the key");
  });
};
MENU_PAGES.practice_boss = function () {
  titleText("PRACTICE: WAR ROOMS", CANVAS_W / 2, 40, 26, { theme: "training", blur: 14 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "training"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  levelButtons(function (lv) { startPractice({ kind: "boss", level: lv }); }, function (lv) { var b = ENEMY_TYPES[LEVELS[lv - 1].boss]; return b.name + "  -  " + (b.title || ""); });
};
MENU_PAGES.practice_sandbox = function () {
  titleText("PRACTICE: SANDBOX", CANVAS_W / 2, 40, 26, { theme: "training", blur: 14 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "training"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  levelButtons(function (lv) { startPractice({ kind: "sandbox", level: lv }); }, function (lv) {
    return LEVELS[lv - 1].space ? "Open space - you fly the starfighter" : "Open yard with cover. Spawn that level's enemies and hazards from the panel.";
  });
};

// B opens the Book from inside a practice room (and from the menus)
document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && (event.target.tagName === "INPUT" || event.target.tagName === "BUTTON")) return;
    var c = event.code;
    if (!event.repeat && c === "KeyB") {
      if ((gameState === "encounter" || gameState === "exitReady") && (gameMode === "practice" || gameMode === "tutorial" || gameMode === "range")) { openBook("bestiary"); return; }
      if (gameState === "menu" && menuPage === "book") { closeBook(); return; }
      if (gameState === "menu" && (menuPage === "main" || menuPage === "training")) { openBook(); return; }
    }
    if (gameState === "menu" && menuPage === "book" && !event.repeat) {
      if (c === "Escape" || c === "KeyP") { closeBook(); return; }
      var tabs = BOOK_TABS.map(function (t) { return t[0]; }), ti = tabs.indexOf(book.tab);
      if (c === "Tab" || c === "BracketRight") { book.tab = tabs[(ti + 1) % tabs.length]; event.preventDefault && event.preventDefault(); return; }
      if (c === "BracketLeft") { book.tab = tabs[(ti + tabs.length - 1) % tabs.length]; return; }
    }
    prevDown(event);
  };
});

// ---------------------------------------------------------------------
// controller inside the Book: bumpers switch tabs, stick/d-pad picks,
// B closes (back to wherever the Book was opened from)
// ---------------------------------------------------------------------
var _s22_pollPad = pollPad;
pollPad = function () {
  if (!(gameState === "menu" && menuPage === "book")) return _s22_pollPad();
  var g = readPad();
  if (!g) return;
  var pressed = function (i) { return btnDown(g, i) && !pad.prev[i]; };
  var ax = g.axes[0] || 0, ay = g.axes[1] || 0, dz = 0.35;
  var dx = ((btnDown(g, 15) || ax > dz) ? 1 : 0) - ((btnDown(g, 14) || ax < -dz) ? 1 : 0);
  var dy = ((btnDown(g, 13) || ay > dz) ? 1 : 0) - ((btnDown(g, 12) || ay < -dz) ? 1 : 0);
  var tabs = BOOK_TABS.map(function (t) { return t[0]; }), ti = tabs.indexOf(book.tab);
  if (pressed(5)) { book.tab = tabs[(ti + 1) % tabs.length]; playSfx("ui_hover"); }
  if (pressed(4)) { book.tab = tabs[(ti + tabs.length - 1) % tabs.length]; playSfx("ui_hover"); }
  bookTab = book.tab === "story" ? "story" : "trophies";
  if ((dx || dy) && pad.navT <= 0) {
    pad.navT = 7;
    if (book.tab === "trophies") book.sel = Math.max(0, Math.min(TROPHIES.length - 1, book.sel + dx + dy * 11));
    else if (book.tab === "fighters") book.fsel = Math.max(0, Math.min(CHARACTERS.length - 1, book.fsel + dx + dy * 4));
    else if (book.tab === "bestiary") book.esel = Math.max(0, Math.min(BESTIARY_ORDER.length - 1, book.esel + dx + dy * 6));
    else if (book.tab === "terrain") book.tsel = Math.max(0, Math.min(TERRAIN_CODEX.length - 1, book.tsel + dy + dx));
    else if (book.tab === "story") moveFocus(dx, dy);
    playSfx("ui_hover");
  } else if (!dx && !dy) pad.navT = 0; else pad.navT--;
  if (pressed(0) && book.tab === "story") activateFocus();
  if (pressed(1) || pressed(9)) closeBook();
  for (var k = 0; k < g.buttons.length; k++) pad.prev[k] = btnDown(g, k);
};
// keyboard arrows inside the Book move the selection too
document.addEventListener("DOMContentLoaded", function () {
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (gameState === "menu" && menuPage === "book" && book.tab !== "story") {
      var m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }[event.code];
      if (m) {
        if (book.tab === "trophies") book.sel = Math.max(0, Math.min(TROPHIES.length - 1, book.sel + m[0] + m[1] * 11));
        else if (book.tab === "fighters") book.fsel = Math.max(0, Math.min(CHARACTERS.length - 1, book.fsel + m[0] + m[1] * 4));
        else if (book.tab === "bestiary") book.esel = Math.max(0, Math.min(BESTIARY_ORDER.length - 1, book.esel + m[0] + m[1] * 6));
        else book.tsel = Math.max(0, Math.min(TERRAIN_CODEX.length - 1, book.tsel + m[0] + m[1]));
        return;
      }
    }
    prev(event);
  };
});
