// =====================================================================
// WAR ROOM - STEP 31: EMOTES, DANCES AND THE LOCKER
//   * hold T (controller: hold D-pad up) for an 8-slot wheel; point with
//     the mouse / right stick (or press 1-8) and let go to use it
//   * emojis (happy, sad, angry, surprised, laughing, love, cool, thumbs
//     up), quick chat ("GG", "Thanks!", "Follow me", "Behind you!"...) and
//     9 dances - 4 of them unlocked by trophies
//   * moving cancels a dance, aiming does not; attacking cancels it too
//   * the Locker (main menu) sets the wheel and is saved to your profile
//     (and so to your account); online lobbies show the same emotes
// =====================================================================

// ---------------------------------------------------------------------
// profile: locker + per-profile dance record (merged like the rest)
// ---------------------------------------------------------------------
function lockerData() {
  if (!profile.locker || !profile.locker.wheel || profile.locker.wheel.length !== 8) profile.locker = { wheel: DEFAULT_WHEEL.slice(), danced: {}, at: 0 };
  if (!profile.locker.danced) profile.locker.danced = {};
  return profile.locker;
}
var _s31_mergeProfile = mergeProfile;
mergeProfile = function (into, from) {
  _s31_mergeProfile(into, from);
  if (from && from.locker && from.locker.wheel) {
    var mine = into.locker;
    if (!mine || (from.locker.at || 0) > (mine.at || 0)) into.locker = JSON.parse(JSON.stringify(from.locker));
    else if (from.locker.danced) for (var k in from.locker.danced) mine.danced[k] = 1;
  }
  return into;
};
function danceUnlocked(id) { var d = DANCES[id]; return !!d && (!d.trophy || hasTrophy(d.trophy)); }
function emoteLabel(entry) {
  var k = entry.charAt(0), v = entry.slice(2);
  if (k === "e") return EMOJIS[v] ? EMOJIS[v].name : v;
  if (k === "t") return QUICK_TEXT[+v] || "";
  if (k === "d") return DANCES[v] ? DANCES[v].name : v;
  return "";
}
function emoteIcon(entry) {
  var k = entry.charAt(0), v = entry.slice(2);
  if (k === "e") return imgCached("emotes/" + v + ".png");
  if (k === "d") return imgCached("icons/dance_" + v + ".png");
  return null;
}

// ---------------------------------------------------------------------
// using an emote
// ---------------------------------------------------------------------
var emoteFx = null;          // { entry, t } bubble above the player's head
var dance = null;            // { id, t }
var emoteCd = 0;
var emoteListeners = [];     // the online lobby (Step 34) listens here
function emoteAllowed() {
  return (gameState === "encounter" || gameState === "exitReady" || gameState === "doors" || gameState === "lobby") && !paused && !playerDead;
}
function useEmote(entry) {
  if (!entry || emoteCd > 0 || !emoteAllowed()) return false;
  var k = entry.charAt(0), v = entry.slice(2);
  if (k === "d") {
    if (!danceUnlocked(v)) { floatText(playerCenterX(), PlayerY - 20, "LOCKED: " + DANCES[v].how, "#ff9a8a", 10); return false; }
    if (gameState === "doors") return false;              // the hallway walk has no room to dance
    dance = { id: v, t: 0 };
    var L = lockerData();
    if (!L.danced[v]) { L.danced[v] = 1; L.at = Date.now(); profileChanged(); }
    var n = 0; for (var d in L.danced) if (L.danced[d]) n++;
    if (n >= 5) awardIf("dancefloor");
  } else {
    emoteFx = { entry: entry, t: 0 };
    playSfx("ui_hover", { vol: 0.6, rate: k === "e" ? 1.3 : 1.0 });
  }
  emoteCd = EMOTE.cooldown;
  bumpStat("emotes", 1);
  for (var i = 0; i < emoteListeners.length; i++) emoteListeners[i](entry);
  return true;
}
function stopDance() { dance = null; }
PRE_FRAME.push(function () {
  if (emoteCd > 0) emoteCd--;
  if (emoteFx && ++emoteFx.t > EMOTE.bubbleTicks) emoteFx = null;
  if (dance) {
    dance.t++;
    if (playerMoving || playerDead || paused || dance.t > EMOTE.danceMax || !(gameState === "encounter" || gameState === "exitReady" || gameState === "lobby")) dance = null;
  }
});
var _s31_useWeapon = useWeapon; useWeapon = function () { dance = null; return _s31_useWeapon.apply(this, arguments); };
var _s31_useGadget = useGadget; useGadget = function () { dance = null; return _s31_useGadget.apply(this, arguments); };
var _s31_useSignature = useSignature; useSignature = function () { dance = null; return _s31_useSignature.apply(this, arguments); };
var _s31_useUltimate = useUltimate; useUltimate = function () { dance = null; return _s31_useUltimate.apply(this, arguments); };
var _s31_startReload = startReload; startReload = function () { dance = null; return _s31_startReload.apply(this, arguments); };
// the dance replaces the normal sprite while it lasts
var _s31_drawPlayerSprite = drawPlayerSprite;
drawPlayerSprite = function (cx, cy, sheetOverride, dirOverride, charId, scale) {
  if (dance && !sheetOverride && (!charId || charId === settings.character)) {
    var img = sheetImg("players", settings.character, "dance", dance.id);
    if (imgReady(img)) { drawFrameRaw(img, Math.floor(dance.t / 3) % 8, 2, cx, cy, scale || SPRITE_SCALE, 0, 1); return; }
  }
  return _s31_drawPlayerSprite.apply(this, arguments);
};

// bubble above the head (emoji or quick chat)
var emoteRect = null;
function drawEmoteBubble(x, y, entry, t, mine) {
  var k = entry.charAt(0), pop = Math.min(1, t / 6) * (1 + 0.12 * Math.max(0, 1 - Math.abs(t - 6) / 6)), a = Math.min(1, (EMOTE.bubbleTicks - t) / 10);
  if (a <= 0) return null;
  ctx.save(); ctx.globalAlpha = Math.max(0, a);
  var r;
  if (k === "e") {
    var img = emoteIcon(entry), s = 30 * pop, by = y - 34 - Math.sin(t * 0.25) * 1.5;
    ctx.fillStyle = "rgba(246,244,236,0.95)"; ctx.beginPath(); ctx.arc(x, by, s / 2 + 4, 0, TWO_PI); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 5, by + s / 2 + 2); ctx.lineTo(x + 5, by + s / 2 + 2); ctx.lineTo(x, by + s / 2 + 9); ctx.fill();
    if (imgReady(img)) ctx.drawImage(img, x - s / 2, by - s / 2, s, s);
    r = { x: x - s / 2 - 5, y: by - s / 2 - 5, w: s + 10, h: s + 16 };
  } else {
    var txt = emoteLabel(entry);
    ctx.font = ufont(12 * Math.max(0.6, pop), 800);
    var w = ctx.measureText(txt).width + 18, h = 22, bx = x - w / 2, by2 = y - 46;
    ctx.fillStyle = mine === false ? "rgba(36,60,90,0.95)" : "rgba(20,22,30,0.94)"; roundRect(ctx, bx, by2, w, h, 11); ctx.fill();
    ctx.strokeStyle = "#ffd35a"; ctx.lineWidth = 1.2; roundRect(ctx, bx, by2, w, h, 11); ctx.stroke();
    ctx.beginPath(); ctx.fillStyle = "#ffd35a"; ctx.moveTo(x - 5, by2 + h); ctx.lineTo(x + 5, by2 + h); ctx.lineTo(x, by2 + h + 6); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.fillText(txt, x, by2 + 15);
    r = { x: bx, y: by2, w: w, h: h + 6 };
  }
  ctx.restore();
  return r;
}
var _s31_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () {
  emoteRect = null;
  if (emoteFx && (gameState === "encounter" || gameState === "exitReady")) emoteRect = drawEmoteBubble(playerCenterX(), PlayerY - 4, emoteFx.entry, emoteFx.t);
  var r = _s31_drawPlayerHUD.apply(this, arguments);
  if (wheel.open) drawEmoteWheel();
  return r;
};
if (typeof bubbleObstacles === "function") {
  var _s31_bubbleObstacles = bubbleObstacles;
  bubbleObstacles = function () { var o = _s31_bubbleObstacles(); if (emoteRect) o.push(emoteRect); return o; };
}

// ---------------------------------------------------------------------
// the wheel
// ---------------------------------------------------------------------
var wheel = { open: false, sel: -1, src: null, t: 0, cx: CANVAS_W / 2, cy: CANVAS_H / 2 - 10 };
function openWheel(src) {
  if (!emoteAllowed() || wheel.open) return;
  wheel.open = true; wheel.src = src; wheel.sel = -1; wheel.t = 0;
  wheel.cx = Math.max(130, Math.min(CANVAS_W - 130, gameState === "doors" ? CANVAS_W / 2 : playerCenterX()));
  wheel.cy = Math.max(150, Math.min(CANVAS_H - 150, gameState === "doors" ? CANVAS_H / 2 : playerCenterY() - 20));
}
function closeWheel(fire) {
  if (!wheel.open) return;
  var sel = wheel.sel;
  wheel.open = false;
  if (fire && sel >= 0) useEmote(lockerData().wheel[sel]);
}
function wheelSlotPos(i, R) { var a = -Math.PI / 2 + i * Math.PI / 4; return { x: wheel.cx + Math.cos(a) * R, y: wheel.cy + Math.sin(a) * R, a: a }; }
function wheelPick(dx, dy) {
  if (dx * dx + dy * dy < 0.12) return -1;
  var a = Math.atan2(dy, dx) + Math.PI / 2;
  a = ((a % TWO_PI) + TWO_PI) % TWO_PI;
  return Math.round(a / (Math.PI / 4)) % 8;
}
function drawEmoteWheel() {
  wheel.t++;
  if (!emoteAllowed()) { wheel.open = false; return; }
  if (wheel.src === "kb" && mouseActive) {
    var dx = mouseX - wheel.cx, dy = mouseY - wheel.cy;
    if (dx * dx + dy * dy > 26 * 26) wheel.sel = wheelPick(dx / 100, dy / 100);
  }
  var L = lockerData(), k = Math.min(1, wheel.t / 6), R = 86 * (0.7 + 0.3 * k);
  ctx.save();
  ctx.globalAlpha = k;
  ctx.fillStyle = "rgba(6,8,12,0.55)"; ctx.beginPath(); ctx.arc(wheel.cx, wheel.cy, 128, 0, TWO_PI); ctx.fill();
  ctx.strokeStyle = "rgba(255,211,90,0.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(wheel.cx, wheel.cy, 128, 0, TWO_PI); ctx.stroke();
  for (var i = 0; i < 8; i++) {
    var p = wheelSlotPos(i, R), e = L.wheel[i], sel = i === wheel.sel, locked = e.charAt(0) === "d" && !danceUnlocked(e.slice(2));
    var s = sel ? 22 : 19;
    ctx.fillStyle = sel ? "rgba(60,48,18,0.98)" : "rgba(18,20,28,0.96)";
    ctx.beginPath(); ctx.arc(p.x, p.y, s + 6, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = sel ? "#ffd35a" : "rgba(255,255,255,0.25)"; ctx.lineWidth = sel ? 2 : 1; ctx.beginPath(); ctx.arc(p.x, p.y, s + 6, 0, TWO_PI); ctx.stroke();
    var img = emoteIcon(e);
    if (img && imgReady(img)) { ctx.globalAlpha = k * (locked ? 0.35 : 1); ctx.drawImage(img, p.x - s, p.y - s, s * 2, s * 2); ctx.globalAlpha = k; }
    else { ctx.font = ufont(10, 800); ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.fillText(emoteLabel(e), p.x, p.y + 4, s * 2 + 8); }
    ctx.font = ufont(8, 800); ctx.fillStyle = "rgba(200,204,212,0.75)"; ctx.textAlign = "center"; ctx.fillText(String(i + 1), p.x + (s + 6) * 0.72, p.y - (s + 6) * 0.62);
  }
  ctx.font = ufont(11, 800); ctx.textAlign = "center"; ctx.fillStyle = "#ffd35a";
  var cur = wheel.sel >= 0 ? L.wheel[wheel.sel] : null;
  ctx.fillText(cur ? emoteLabel(cur) : "EMOTES", wheel.cx, wheel.cy + 2, 80);
  ctx.font = ufont(8, 700); ctx.fillStyle = "rgba(200,204,212,0.7)";
  ctx.fillText(wheel.src === "pad" ? "right stick, release" : "point, release T", wheel.cx, wheel.cy + 14, 90);
  ctx.restore();
}
document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown, prevUp = document.onkeyup;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && event.target.tagName === "INPUT") { if (prevDown) prevDown(event); return; }
    var c = event.code;
    if (c === "KeyT" && keyBound("emote")) { if (!event.repeat) openWheel("kb"); return; }
    if (wheel.open && /^Digit[1-8]$/.test(c)) { wheel.sel = parseInt(c.slice(5), 10) - 1; closeWheel(true); return; }
    if (prevDown) prevDown(event);
  };
  document.onkeyup = function (event) {
    event = event || window.event;
    if (event.code === "KeyT" && wheel.open && wheel.src === "kb") { closeWheel(true); return; }
    if (prevUp) prevUp(event);
  };
});
// key remapping (Step 36) may move the wheel off T
function keyBound(action) { return true; }      // Step 37 translates remapped keys back to T before this runs
var _s31_pollPad = pollPad;
pollPad = function () {
  _s31_pollPad();
  var g = typeof readPad === "function" ? readPad() : null;
  if (!g) { if (wheel.open && wheel.src === "pad") closeWheel(false); return; }
  var up = btnDown(g, 12);
  if (up && !wheel.open && emoteAllowed()) openWheel("pad");
  if (wheel.open && wheel.src === "pad") {
    var rx = g.axes[2] || 0, ry = g.axes[3] || 0;
    if (rx * rx + ry * ry > 0.3) wheel.sel = wheelPick(rx, ry);
    if (!up) closeWheel(true);
    // D-pad up opens the wheel: it should not also walk you north
    padKeys.up = (g.axes[1] || 0) < -0.35;
  }
};

// ---------------------------------------------------------------------
// the LOCKER (main menu)
// ---------------------------------------------------------------------
var locker = { slot: 0, tab: "emojis" };
var LOCKER_TABS = [["emojis", "Emojis"], ["chat", "Quick chat"], ["dances", "Dances"]];
function lockerItems(tab) {
  if (tab === "emojis") return Object.keys(EMOJIS).map(function (k) { return "e:" + k; });
  if (tab === "chat") return QUICK_TEXT.map(function (t, i) { return "t:" + i; });
  if (tab === "dances") return DANCE_ORDER.map(function (k) { return "d:" + k; });
  return [];
}
var lockerPreviewT = 0;
MENU_PAGES.locker = function () {
  var L = lockerData();
  titleText("LOCKER", CANVAS_W / 2, 40, 32, { theme: "menu", blur: 16 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "main"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  labelText("Pick a wheel slot, then what goes in it. Hold T in a room (D-pad up on a controller) to use the wheel.", CANVAS_W / 2, 62, 11, "#9aa0ac");
  // the wheel (left)
  drawPanel(16, 76, 250, 394, 12);
  var cx = 141, cy = 214, R = 84;
  for (var i = 0; i < 8; i++) {
    (function (i) {
      var a = -Math.PI / 2 + i * Math.PI / 4, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R, e = L.wheel[i], sel = i === locker.slot;
      drawMenuButton("", x - 26, y - 26, 52, 52, function () { locker.slot = i; playSfx("ui_click"); }, sel ? "rgba(60,48,18,0.98)" : "rgba(18,20,28,0.96)", sel ? "#ffd35a" : "rgba(255,255,255,0.25)");
      var img = emoteIcon(e);
      if (img && imgReady(img)) ctx.drawImage(img, x - 19, y - 19, 38, 38);
      else labelText(emoteLabel(e), x, y + 4, 10, "#ffffff", "center", 800);
      labelText(String(i + 1), x + 20, y - 16, 8, "#9aa0ac", "center", 800);
    })(i);
  }
  labelText("SLOT " + (locker.slot + 1), cx, cy - 4, 12, "#ffd35a", "center", 800);
  labelText(emoteLabel(L.wheel[locker.slot]), cx, cy + 12, 10, "#ffffff", "center", 700);
  // preview of the fighter doing the selected dance
  var cur = L.wheel[locker.slot];
  lockerPreviewT++;
  platformGlow(cx, 420, 40, "rgba(255,211,90,0.25)");
  if (cur.charAt(0) === "d") {
    var img = sheetImg("players", settings.character, "dance", cur.slice(2));
    if (imgReady(img)) drawFrameRaw(img, Math.floor(lockerPreviewT / 3) % 8, 2, cx, 388, 1.5, 0, danceUnlocked(cur.slice(2)) ? 1 : 0.4);
  } else {
    drawHero(settings.character, "blade", "idle", 2, cx, 388, 1.5, 0);
    drawEmoteBubble(cx, 352, cur, 20 + (lockerPreviewT % 40), true);
  }
  drawMenuButton("Reset wheel", 36, 440, 210, 22, function () { L.wheel = DEFAULT_WHEEL.slice(); L.at = Date.now(); profileChanged(); playSfx("ui_click"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  // items (right)
  drawPanel(276, 76, 348, 394, 12);
  var tabs = LOCKER_TABS.concat(typeof PETS !== "undefined" ? [["pets", "Pets"]] : []);
  var tw = (332 - (tabs.length - 1) * 6) / tabs.length;
  for (var t = 0; t < tabs.length; t++) (function (t) {
    var on = locker.tab === tabs[t][0];
    drawMenuButton(tabs[t][1], 284 + t * (tw + 6), 84, tw, 24, function () { locker.tab = tabs[t][0]; playSfx("ui_click"); }, on ? "rgba(60,48,18,0.98)" : "rgba(30,34,46,0.95)", on ? "#ffd35a" : "#9aa0ac");
  })(t);
  if (locker.tab === "pets") { if (typeof drawPetLocker === "function") drawPetLocker(284, 116, 332, 346); return; }
  var items = lockerItems(locker.tab), cols = locker.tab === "chat" ? 2 : 3, gw = (332 - (cols - 1) * 8) / cols, gh = locker.tab === "chat" ? 36 : 74;
  for (var j = 0; j < items.length; j++) (function (j) {
    var e = items[j], col = j % cols, row = Math.floor(j / cols), x = 284 + col * (gw + 8), y = 116 + row * (gh + 8);
    var inSlot = L.wheel.indexOf(e) >= 0, locked = e.charAt(0) === "d" && !danceUnlocked(e.slice(2));
    drawMenuButton(locker.tab === "chat" ? emoteLabel(e) : "", x, y, gw, gh, function () {
      if (locked) { playSfx("ui_back"); return; }
      L.wheel[locker.slot] = e; L.at = Date.now(); profileChanged(); playSfx("card_pick");
      locker.slot = (locker.slot + 1) % 8;
    }, inSlot ? "rgba(40,60,40,0.96)" : "rgba(20,22,30,0.96)", locked ? "rgba(120,120,130,0.6)" : (inSlot ? "#8ae0b0" : "rgba(255,255,255,0.25)"));
    if (locker.tab !== "chat") {
      var img = emoteIcon(e);
      ctx.save(); if (locked) ctx.globalAlpha = 0.35;
      if (img && imgReady(img)) ctx.drawImage(img, x + gw / 2 - 22, y + 6, 44, 44);
      ctx.restore();
      labelText(emoteLabel(e), x + gw / 2, y + gh - 10, 10, locked ? "#8a909c" : "#ffffff", "center", 800);
      if (locked) labelText("LOCKED", x + gw / 2, y + 30, 9, "#ff9a8a", "center", 800);
    }
  })(j);
  if (locker.tab === "dances") {
    var hov = null;
    for (var q = 0; q < DANCE_ORDER.length; q++) if (!danceUnlocked(DANCE_ORDER[q])) { hov = DANCES[DANCE_ORDER[q]]; break; }
    labelText("Locked dances unlock with trophies:", 450, 400, 10, "#9aa0ac", "center", 700);
    var yy = 414;
    for (var z = 0; z < DANCE_ORDER.length; z++) {
      var d = DANCES[DANCE_ORDER[z]];
      if (d.trophy) { labelText(d.name + " - " + d.how, 450, yy, 9, danceUnlocked(DANCE_ORDER[z]) ? "#8ae0b0" : "#c8ccd4", "center", 600); yy += 12; }
    }
  }
};
// main menu: "Fullscreen" (now on F11 and in Options) makes room for the Locker
var _s31_drawMainPage = drawMainPage;
drawMainPage = function () {
  if (paused) return _s31_drawMainPage();
  var o = drawMenuButton;
  drawMenuButton = function (label, x, y, w, h, onClick, color, border, disabled) {
    if (label === "Fullscreen") return o("Locker", x, y, w, h, function () { menuPage = "locker"; playSfx("ui_click"); }, "rgba(60,40,80,0.95)", "#d6a8ff", disabled);
    return o.apply(this, arguments);
  };
  var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
  ctx.fillText = function (t) {
    var a = Array.prototype.slice.call(arguments);
    if (typeof t === "string" && t.indexOf("B Book") >= 0 && t.indexOf("T emotes") < 0) a[0] = t.replace("B Book", "B Book  •  T emotes  •  F11 fullscreen");
    return f.apply(ctx, a);
  };
  try { _s31_drawMainPage(); } finally { drawMenuButton = o; if (own) ctx.fillText = f; else delete ctx.fillText; }
};
