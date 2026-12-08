// =====================================================================
// WAR ROOM - STEP 25: POLISH
//   * No overlapping text: the menu's level track now uses two-line labels
//     sized to fit 8 levels (found by an automated text-overlap audit that
//     records every fillText box on every screen).
//   * The page always fits the window: the canvas is sized from the real
//     window height (minus the help bar, which hides on short windows), so
//     the bottom HUD is never cut off.
//   * Stray survival perk picks can no longer follow you into other modes.
//   * The loading screen also preloads Act II halls, doors, fonts and your
//     fighter's voice lines.
// =====================================================================

// ---------------------------------------------------------------------
// level track (main menu): 8 levels, two-line labels that fit their slot
// ---------------------------------------------------------------------
drawProgressTrack = function (cx, y, w) {
  w = Math.max(w, 500);
  var n = LEVELS_TOTAL, prog = campaignProgress(), x0 = cx - w / 2, step = w / (n - 1);
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y); ctx.stroke();
  if (prog > 1) {
    var g = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    g.addColorStop(0, "#e0a060"); g.addColorStop(1, "#f2c94c");
    ctx.strokeStyle = g; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + step * Math.min(n - 1, prog - 1), y); ctx.stroke();
  }
  for (var i = 0; i < n; i++) {
    var x = x0 + i * step, done = !!trophies[i], next = (i === prog && i < n), t = THEMES["l" + (i + 1)];
    var r = next ? 10 + Math.sin(animClock * 0.15) * 1.2 : 9;
    ctx.shadowColor = done ? "#f2c94c" : next ? t.accent : "transparent";
    ctx.shadowBlur = done || next ? 12 : 0;
    ctx.fillStyle = done ? "#2a2412" : "#15171d";
    ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = done ? "#f2c94c" : next ? t.accent : "#3a3f4d"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.stroke();
    ctx.beginPath();
    ctx.fillStyle = done ? "#f2c94c" : next ? t.accent : "#4a4f5c";
    drawStar(x, y, done ? 6 : 4.6, done ? 2.6 : 2, 5);
    ctx.fill();
    var words = LEVELS[i].name.toUpperCase().split(" ");
    var l1 = words[0], l2 = words.slice(1).join(" ");
    var fs = 9.5;
    ctx.font = dfont(fs, "l" + (i + 1));
    while (fs > 6.5 && Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) > step - 6) { fs -= 0.5; ctx.font = dfont(fs, "l" + (i + 1)); }
    ctx.textAlign = "center";
    ctx.fillStyle = done ? "#f2e2b0" : next ? t.accent : "#6b7280";
    ctx.fillText(l1, x, y + 22);
    if (l2) ctx.fillText(l2, x, y + 22 + fs * 1.15);
  }
  ctx.restore();
  return prog;
};

// ---------------------------------------------------------------------
// survival perk picks belong to survival only
// ---------------------------------------------------------------------
PRE_FRAME.push(function () {
  if (typeof survPick !== "undefined" && survPick && gameMode !== "survival") { survPick = null; survPicksQueued = 0; }
});

// ---------------------------------------------------------------------
// page fit: canvas + help bar always inside the window
// ---------------------------------------------------------------------
function fitStage() {
  if (typeof document === "undefined" || !document.getElementById) return;
  var cv = document.getElementById("theCanvas"), bar = document.getElementById("bar");
  if (!cv || !cv.style) return;
  if (document.fullscreenElement) { cv.style.width = ""; return; }
  var vh = window.innerHeight || 720, vw = window.innerWidth || 960;
  var showBar = vh >= 560 && vw >= 700;
  if (bar && bar.style) bar.style.display = showBar ? "flex" : "none";
  var barH = (showBar && bar && bar.offsetHeight) ? bar.offsetHeight + 14 : 0;
  var w = Math.floor(Math.min(vw * 0.98, (vh - barH - 10) * 4 / 3, 1600));
  cv.style.width = Math.max(320, w) + "px";
}
if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("resize", fitStage);
  document.addEventListener("fullscreenchange", function () { setTimeout(fitStage, 50); });
}
document.addEventListener("DOMContentLoaded", function () {
  try {
    var st = document.createElement("style");
    st.textContent = "#bar{white-space:nowrap;max-width:98vw;overflow:hidden} #bar span{overflow:hidden;text-overflow:ellipsis}" +
                     " html,body{overflow:hidden}";
    if (document.head && document.head.appendChild) document.head.appendChild(st);
    var span = document.querySelector && document.querySelector("#bar span");
    if (span) span.textContent = "WASD move • mouse aim • click / Space attack • R reload • F interact • G throw • Q ultimate • E signature • T emotes • B Book • Esc pause • controller supported";
  } catch (e) {}
  fitStage();
  setTimeout(fitStage, 300);
});

// ---------------------------------------------------------------------
// loading screen: Act II assets too
// ---------------------------------------------------------------------
if (typeof startLoading === "function") {
  var _s25_startLoading = startLoading;
  startLoading = function () {
    var first = !loader.started;
    _s25_startLoading();
    if (!first) return;
    var imgs = [];
    ["l6", "l7", "l8"].forEach(function (n) { imgs.push("halls/hall_" + n + ".jpg"); });
    ["jungle", "sea", "spire", "crash"].forEach(function (n) { imgs.push("scenes/hd_" + n + ".jpg"); });
    ["vine", "port", "dragon"].forEach(function (n) { imgs.push("doors/" + n + "_frame.png"); imgs.push("doors/" + n + "_leaf.png"); });
    ["daily", "treasure", "cursed"].forEach(function (n) { imgs.push("doors/emblem_" + n + ".png"); });
    imgs.forEach(function (path) {
      loaderAdd(path, function (fin) {
        var im = imgCached(path);
        if (imgReady(im) || im.complete) { fin(); return; }
        im.addEventListener("load", fin); im.addEventListener("error", fin);
      });
    });
    if (document.fonts && document.fonts.load) loaderAdd("font Grenze Gotisch 700", function (fin) { document.fonts.load('700 24px "Grenze Gotisch"').then(fin, fin); });
    var ch = settings.character;
    ["start1", "ult1", "ult2", "sig1", "win1"].forEach(function (k) {
      var id = ch + "_" + k;
      if (typeof VOICE_DUR !== "undefined" && VOICE_DUR[id]) loaderAdd("voice " + id, function (fin) { sndLoad("voice/" + id, function () { fin(); }); });
    });
  };
}

// ---------------------------------------------------------------------
// floating text that never overlaps: damage numbers and float labels move
// at the same speed and every new one takes the nearest free slot (or
// merges into a fresh number on the same target)
// ---------------------------------------------------------------------
var FLOAT_RISE = 0.6;
function dmgNumW(d) { return String(d.v).length * (d.big ? 9 : 7) + 6; }
function dmgNumH(d) { return d.big ? 17 : 13; }
function liveTextRects(skip) {
  var out = [];
  for (var i = 0; i < floatTexts.length; i++) { var f = floatTexts[i]; if (f !== skip) out.push({ x: f.x, y: f.y - f.t * FLOAT_RISE, w: f.w, h: f.h }); }
  for (var j = 0; j < dmgNums.length; j++) { var d = dmgNums[j]; if (d !== skip && d.lay) out.push({ x: d.x, y: d.y - d.t * FLOAT_RISE, w: dmgNumW(d), h: dmgNumH(d) }); }
  if (typeof VOX !== "undefined" && VOX.bubble) { var b = VOX.bubble; out.push({ x: b.x + b.w / 2, y: b.y + b.h / 2 + 4, w: b.w + 4, h: b.h + 8 }); }
  return out;
}
function freeTextSlot(x, y, w, h, skip) {
  var all = liveTextRects(skip), xs = [x, x - (w / 2 + 26), x + (w / 2 + 26)];
  for (var xi = 0; xi < xs.length; xi++) {
    var cx = Math.max(w / 2 + 6, Math.min(CANVAS_W - w / 2 - 6, xs[xi]));
    var rs = all.filter(function (r) { return Math.abs(r.x - cx) < (r.w + w) / 2 + 2; });
    var cands = [y];
    rs.forEach(function (r) { cands.push(r.y - (r.h + h) / 2 - 1); cands.push(r.y + (r.h + h) / 2 + 1); });
    cands.sort(function (a, b) { return Math.abs(a - y) - Math.abs(b - y); });
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i], clash = false;
      if (c < 60 || c > CANVAS_H - 60 || Math.abs(c - y) > 90) continue;
      for (var k = 0; k < rs.length; k++) if (Math.abs(rs[k].y - c) < (rs[k].h + h) / 2) { clash = true; break; }
      if (!clash) return { x: cx, y: c };
    }
  }
  return null;             // no room: the caller drops / merges it rather than overlap
}
floatText = function (x, y, text, col, size) {
  ctx.save(); ctx.font = ufont(size || 12, 800); var w = ctx.measureText(text).width; ctx.restore();
  var h = (size || 12) + 3;
  var slot = freeTextSlot(x, y, w, h, null);
  if (!slot) return;
  floatTexts.push({ x: slot.x, y: slot.y, text: text, col: col, t: 0, max: 44, size: size || 12, w: w, h: h });
  if (floatTexts.length > 24) floatTexts.shift();
};
drawFloatTexts = function () {
  for (var i = 0; i < floatTexts.length; i++) {
    var f = floatTexts[i], k = f.t / f.max;
    ctx.save();
    ctx.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
    ctx.font = ufont(f.size, 800); ctx.textAlign = "center";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText(f.text, f.x, f.y - f.t * FLOAT_RISE);
    ctx.fillStyle = f.col; ctx.fillText(f.text, f.x, f.y - f.t * FLOAT_RISE);
    ctx.restore();
  }
};
drawDmgNums = function () {
  // lay out numbers that appeared since the last frame
  for (var n = 0; n < dmgNums.length; n++) {
    var d = dmgNums[n];
    if (d.lay) continue;
    var merged = false;
    for (var m = 0; m < dmgNums.length; m++) {
      var o = dmgNums[m];
      if (o === d || !o.lay || o.t > 10 || o.col !== d.col || (o.v < 0) !== (d.v < 0)) continue;
      if (Math.abs(o.x - d.x) < 22 && Math.abs((o.y - o.t * FLOAT_RISE) - d.y) < 22) { o.v += d.v; o.big = o.big || Math.abs(o.v) >= 18; o.t = Math.min(o.t, 2); merged = true; break; }
    }
    if (merged) { dmgNums.splice(n, 1); n--; continue; }
    var sl = freeTextSlot(d.x, d.y, dmgNumW(d), dmgNumH(d), d);
    if (!sl) { dmgNums.splice(n, 1); n--; continue; }
    d.x = sl.x; d.y = sl.y; d.lay = true;
  }
  for (var i = dmgNums.length - 1; i >= 0; i--) {
    var q = dmgNums[i];
    q.t++;
    if (q.t > 26) { dmgNums.splice(i, 1); continue; }
    var a = q.t < 18 ? 1 : 1 - (q.t - 18) / 8;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = ufont(q.big ? 15 : 11, 700);
    ctx.textAlign = "center";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.85)";
    var y = q.y - q.t * FLOAT_RISE;
    ctx.strokeText(String(q.v), q.x, y);
    ctx.fillStyle = q.col;
    ctx.fillText(String(q.v), q.x, y);
    ctx.restore();
  }
};

// ---------------------------------------------------------------------
// survival perk cards: long names shrink so they never touch the [1] hint
// ---------------------------------------------------------------------
(function () {
  var old = drawSurvPick;
  var fresh = function () {
    if (!survPick) return;
    survPick.t++;
    var rs = survPickRects(), k = Math.min(1, survPick.t / 8);
    ctx.save();
    ctx.fillStyle = "rgba(4,6,10," + (0.35 * k) + ")"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    labelText("RANK UP - PICK A PERK  (1 / 2 / 3)" + (survPicksQueued > 1 ? "   +" + (survPicksQueued - 1) + " more" : ""), CANVAS_W / 2, rs[0].y - 10, 12, "#ffe08a");
    if (mouseActive) {
      survPick.hover = -1;
      for (var m = 0; m < rs.length; m++) if (mouseX >= rs[m].x && mouseX <= rs[m].x + rs[m].w && mouseY >= rs[m].y && mouseY <= rs[m].y + rs[m].h) survPick.hover = m;
    }
    for (var i = 0; i < rs.length; i++) {
      var r = rs[i], p = survPick.choices[i], rar = PERK_RARITY[p.rarity || "common"];
      var hv = survPick.hover === i, yy = r.y + (1 - k) * 30 - (hv ? 4 : 0);
      ctx.globalAlpha = k;
      ctx.fillStyle = "rgba(16,20,30,0.95)"; roundRect(ctx, r.x, yy, r.w, r.h, 10); ctx.fill();
      ctx.strokeStyle = hv ? "#ffffff" : rar.color; ctx.lineWidth = hv ? 2.2 : 1.4; roundRect(ctx, r.x, yy, r.w, r.h, 10); ctx.stroke();
      var ic = perkImg(p.id);
      if (imgReady(ic)) ctx.drawImage(ic, r.x + 8, yy + 8, 34, 34);
      var hint = "[" + (i + 1) + "]";
      ctx.font = ufont(10, 700); var hw = ctx.measureText(hint).width;
      var nm = p.name.toUpperCase(), fs = 12, maxW = r.w - 48 - hw - 14;
      ctx.font = dfont(fs); while (fs > 7 && ctx.measureText(nm).width > maxW) { fs -= 0.5; ctx.font = dfont(fs); }
      ctx.fillStyle = "#ffffff"; ctx.textAlign = "left"; ctx.fillText(nm, r.x + 48, yy + 20);
      labelText(rar.label + "  -  " + (perkRank(p.id) ? "RANK " + (perkRank(p.id) + 1) : "NEW"), r.x + 48, yy + 34, 9, rar.color, "left", 700);
      ctx.font = ufont(10, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "left";
      wrapText(perkBonusText(p.id, perkRank(p.id) + 1), r.x + 10, yy + 56, r.w - 20, 12);
      labelText(hint, r.x + r.w - 8, yy + 16, 10, "#8a909c", "right");
    }
    ctx.restore();
  };
  var idx = POST_FRAME.indexOf(old);
  if (idx >= 0) POST_FRAME[idx] = fresh;
  drawSurvPick = fresh;
})();

// the old "ENTER to skip" line sat under the tally's SKIP button
var _s25_drawTallyScreen = drawTallyScreen;
drawTallyScreen = function () {
  var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
  ctx.fillText = function (t) { if (t === "ENTER to skip" || t === "Press ENTER to choose your perk") return; return f.apply(ctx, arguments); };
  try { _s25_drawTallyScreen(); } finally { if (own) ctx.fillText = f; else delete ctx.fillText; }
};

// footsteps for the Act II floors (jungle earth, ship deck, spire stone)
terrainKind = function () {
  if (gameMode === "survival" || gameMode === "tutorial" || gameMode === "range") return "stone";
  var lv = Math.max(1, Math.min(level, LEVELS_TOTAL));
  return ["stone", "wet", "gravel", "snow", "metal", "gravel", "wet", "stone"][lv - 1] || "stone";
};
