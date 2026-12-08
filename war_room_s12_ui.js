// =====================================================================
// WAR ROOM - STEP 12: LIVELY UI CORE
//   * crisp rendering: the canvas backing store follows the real on-screen
//     size x devicePixelRatio (text and vector art stay sharp up to 3x)
//   * themed typography: every level has its own display font (stencil,
//     dripping, gothic, regal, sci-fi; a spectral serif in the ghost realm)
//     and all UI text uses a clean condensed face.  Old "Arial" draw calls
//     are re-mapped automatically, so earlier steps get the new look too.
//   * HD sprite sheets (3x) are used automatically for close-ups
//   * custom cursors: arrow / pointing hand over anything clickable /
//     crosshair in combat
//   * animated buttons (hover lift, glow, shine sweep, press bounce, sounds)
//   * fade transitions, themed backdrops
//   * redesigned main menu (animated hero who walks through a door when you
//     press Play, campaign progress track), pause menu, fighters, options
//     (audio sliders + toggles)
// =====================================================================

settings.dmgNumbers = true;
settings.screenShake = true;
var _s12_loadSettings = loadSettings;
loadSettings = function () {
  _s12_loadSettings();
  try {
    var o = JSON.parse(localStorage.getItem("warroom_settings") || "null");
    if (o) {
      if (typeof o.dmgNumbers === "boolean") settings.dmgNumbers = o.dmgNumbers;
      if (typeof o.screenShake === "boolean") settings.screenShake = o.screenShake;
    }
  } catch (e) {}
};

// ---------------------------------------------------------------------
// THEMES
// ---------------------------------------------------------------------
var UI_FONT = '"Rajdhani", "Arial Narrow", Arial, sans-serif';
var THEMES = {
  menu:     { font: "Black Ops One", w: "", s: 1.0, accent: "#f2c94c", accent2: "#e0a060", glow: "rgba(242,201,76,0.55)", hall: "l1", door: "wood", ink: "#f6ecd0" },
  l1:       { font: "Black Ops One", w: "", s: 1.0, accent: "#f2c94c", accent2: "#d9a441", glow: "rgba(242,201,76,0.5)", hall: "l1", door: "wood", ink: "#f6ecd0" },
  l2:       { font: "Creepster", w: "", s: 1.14, accent: "#9be564", accent2: "#5fbf3a", glow: "rgba(140,240,90,0.5)", hall: "l2", door: "hatch", ink: "#e4ffd6" },
  l3:       { font: "Metal Mania", w: "", s: 1.08, accent: "#ff9a3c", accent2: "#ff5a1f", glow: "rgba(255,120,40,0.55)", hall: "l3", door: "obsid", ink: "#ffe6cc" },
  l4:       { font: "Cinzel", w: "900 ", s: 0.94, accent: "#a6e8ff", accent2: "#5cc8ff", glow: "rgba(140,220,255,0.55)", hall: "l4", door: "ice", ink: "#eefaff" },
  l5:       { font: "Orbitron", w: "900 ", s: 0.84, accent: "#7df9ff", accent2: "#b07dff", glow: "rgba(120,240,255,0.55)", hall: "l5", door: "bulk", ink: "#e6fdff" },
  survival: { font: "Black Ops One", w: "", s: 1.0, accent: "#ff6b5b", accent2: "#ff9a3c", glow: "rgba(255,90,70,0.5)", hall: "survival", door: "wood", ink: "#ffe2dc" },
  training: { font: "Black Ops One", w: "", s: 1.0, accent: "#ffd35a", accent2: "#56ccf2", glow: "rgba(255,211,90,0.5)", hall: "training", door: "wood", ink: "#fff6d8" },
  ghost:    { font: "IM Fell English", w: "", s: 1.1, accent: "#c9d6ff", accent2: "#9a8cff", glow: "rgba(160,170,255,0.55)", hall: "l1", door: "spirit", ink: "#e8edff", body: "IM Fell English" },
  story:    { font: "Black Ops One", w: "", s: 1.0, accent: "#f2c94c", accent2: "#e0a060", glow: "rgba(242,201,76,0.5)", hall: "l1", door: "wood", ink: "#f0f0f0", body: "Special Elite" }
};

function clampLevel() { return Math.max(1, Math.min(level, LEVELS_TOTAL)); }

function themeId() {
  var gs = gameState;
  if (gs === "ghost" || gs === "ghostFade") return "ghost";
  if (gs === "menu" || gs === "auth" || gs === "loading") return paused && pausedState ? themeForRun() : "menu";
  if (gs === "cutscene") return "story";
  if (gs === "gameComplete") return "menu";
  return themeForRun();
}
function themeForRun() {
  if (gameMode === "survival") return "survival";
  if (gameMode === "tutorial") return "training";
  return "l" + clampLevel();
}
function TH() { return THEMES[themeId()] || THEMES.menu; }

// display font helper for new code:  dfont(28) -> '28px "Black Ops One"' in the current theme
function dfont(size, th) {
  var t = th ? THEMES[th] : TH();
  return t.w + Math.round(size * t.s * 10) / 10 + 'px "' + t.font + '", Arial, sans-serif';
}
function ufont(size, weight) { return (weight || 700) + " " + size + "px " + UI_FONT; }

// --- remap legacy "bold 20px Arial" calls to the themed faces -----------
var _fontCache = {};
function mapFont(spec) {
  var th = themeId(), key = th + "|" + spec;
  var hit = _fontCache[key];
  if (hit) return hit;
  var out = spec;
  var m = /^(italic\s+)?(bold\s+)?(\d+(?:\.\d+)?)px\s+(.*)$/.exec(spec);
  if (m && /Arial/i.test(m[4]) && !/Rajdhani|Ops|Creepster|Mania|Cinzel|Orbitron|Fell|Elite/.test(m[4])) {
    var italic = !!m[1], bold = !!m[2], size = parseFloat(m[3]), t = THEMES[th] || THEMES.menu;
    if (bold && size >= 17) out = t.w + Math.round(size * t.s * 10) / 10 + 'px "' + t.font + '", Arial, sans-serif';
    else if (t.body && !bold) out = (italic ? "italic " : "") + Math.round(size * 1.05 * 10) / 10 + 'px "' + t.body + '", Georgia, serif';
    else out = (italic ? "italic " : "") + (bold ? "700 " : "600 ") + Math.round(size * 1.15 * 10) / 10 + "px " + UI_FONT;
  }
  _fontCache[key] = out;
  return out;
}

function installFontMapper(c) {
  if (typeof CanvasRenderingContext2D === "undefined" || !c || c._fontMapped) return;
  var d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "font");
  if (!d || !d.set) return;
  Object.defineProperty(c, "font", {
    configurable: true,
    get: function () { return d.get.call(this); },
    set: function (v) { d.set.call(this, mapFont(String(v))); }
  });
  c._fontMapped = true;
}

// ---------------------------------------------------------------------
// HIGH-DPI CANVAS
// ---------------------------------------------------------------------
var MAX_RENDER_SCALE = 3;
function fitCanvasResolution() {
  if (!canvas || !canvas.getBoundingClientRect) return;
  var r = canvas.getBoundingClientRect();
  if (!r.width) return;
  var dpr = (typeof window !== "undefined" && window.devicePixelRatio) || 1;
  var want = Math.max(1, Math.min(MAX_RENDER_SCALE, Math.round((r.width * dpr / CANVAS_W) * 4) / 4));
  if (Math.abs(want - RENDER_SCALE) < 0.01 && canvas.width === Math.round(CANVAS_W * want)) return;
  RENDER_SCALE = want;
  canvas.width = Math.round(CANVAS_W * RENDER_SCALE);
  canvas.height = Math.round(CANVAS_H * RENDER_SCALE);
  if (ctx) { ctx.imageSmoothingEnabled = true; try { ctx.imageSmoothingQuality = "high"; } catch (e) {} }
}

// ---------------------------------------------------------------------
// HD SPRITES (assets/sprites/hd: 192px frames) for close-ups
// ---------------------------------------------------------------------
var HD_KEYS = {};
(function () {
  for (var i = 0; i < CHARACTERS.length; i++) {
    ["blade_idle", "gun_idle", "blade_walk", "gun_shoot", "blade_slash"].forEach(function (a) { HD_KEYS["players/" + CHARACTERS[i].id + "/" + a] = 1; });
  }
  ["rook", "warden", "drake", "regent", "grunt", "spitter", "crawler", "bloater", "mender", "imp", "archer", "brute", "guard"].forEach(function (id) {
    if (ENEMY_TYPES[id]) HD_KEYS["enemies/" + id + "/" + ENEMY_TYPES[id].weapon + "_idle"] = 1;
  });
})();
var _hdCache = {};
function hdImg(key) { if (!_hdCache[key]) _hdCache[key] = loadImg("hd/" + key + ".png"); return _hdCache[key]; }

var _s12_sheetImg = sheetImg;
sheetImg = function (group, id, weapon, anim) {
  var im = _s12_sheetImg(group, id, weapon, anim);
  var key = group + "/" + id + "/" + weapon + "_" + anim;
  if (HD_KEYS[key] && im && !im._hdKey) im._hdKey = key;
  return im;
};

var _s12_drawFrameRaw = drawFrameRaw;
drawFrameRaw = function (img, frame, dir, cx, cy, scale, flash, alpha) {
  if (img && img._hdKey && scale >= 1.55 && !(flash > 0)) {
    var hd = hdImg(img._hdKey);
    if (imgReady(hd)) {
      var F = sheetFrame(hd, 3), size = (F / 3) * scale;
      ctx.save();
      if (alpha !== undefined && alpha < 1) ctx.globalAlpha *= Math.max(0, alpha);
      ctx.drawImage(hd, frame * F, dir * F, F, F, cx - size / 2, cy - size / 2, size, size);
      ctx.restore();
      return;
    }
  }
  _s12_drawFrameRaw(img, frame, dir, cx, cy, scale, flash, alpha);
};

// draw a fighter close-up with its own animation clock.
function drawHero(charId, weapon, anim, dir, x, y, scale, start, alpha) {
  var meta = ANIM_META[anim];
  var img = sheetImg("players", charId, weapon, anim);
  var fr = meta ? frameFor(meta, start || 0) : 0;
  if (meta && anim === "slash") fr = Math.max(0, Math.min(meta.frames - 1, Math.floor((animClock - (start || 0)) / meta.tpf)));
  drawFrameRaw(img, fr, dir, x, y, scale, 0, alpha === undefined ? 1 : alpha);
}

function platformGlow(x, y, rx, col) {
  ctx.save();
  var g = ctx.createRadialGradient(x, y, 2, x, y, rx);
  g.addColorStop(0, col || "rgba(242,201,76,0.45)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.32, 0, 0, TWO_PI); ctx.fill();
  ctx.globalAlpha = 0.5; ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.ellipse(x, y, rx * 0.45, rx * 0.12, 0, 0, TWO_PI); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------
// IMAGES: scenes, halls, doors, emblems
// ---------------------------------------------------------------------
function sceneImg(name) { return imgCached("scenes/hd_" + name + ".jpg"); }
function hallImg(name) { return imgCached("halls/hall_" + name + ".jpg"); }
function doorImg(style, part) { return imgCached("doors/" + style + "_" + part + ".png"); }
function emblemImg(type) { return imgCached("doors/emblem_" + type + ".png"); }

function drawCover(img, zoom, ox, oy) {
  if (!imgReady(img)) return false;
  zoom = zoom || 1;
  var w = CANVAS_W * zoom, h = CANVAS_H * zoom;
  ctx.drawImage(img, (CANVAS_W - w) / 2 + (ox || 0), (CANVAS_H - h) / 2 + (oy || 0), w, h);
  return true;
}

function vignetteFx(strength, col) {
  ctx.save();
  var g = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.3, CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.85);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, col || ("rgba(0,0,0," + (strength || 0.6) + ")"));
  ctx.fillStyle = g; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.restore();
}

// ambient dust motes for menus
var motes = [];
function drawMotes(col, n) {
  n = n || 40;
  while (motes.length < n) motes.push({ x: Math.random() * CANVAS_W, y: Math.random() * CANVAS_H, v: 0.15 + Math.random() * 0.4, r: 0.6 + Math.random() * 1.6, p: Math.random() * 6 });
  ctx.save();
  for (var i = 0; i < motes.length; i++) {
    var m = motes[i];
    m.y -= m.v; m.x += Math.sin(animClock * 0.02 + m.p) * 0.25;
    if (m.y < -4) { m.y = CANVAS_H + 4; m.x = Math.random() * CANVAS_W; }
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(animClock * 0.05 + m.p);
    ctx.fillStyle = col || "#ffe2a0";
    ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TWO_PI); ctx.fill();
  }
  ctx.restore();
}

// themed backdrop for menus / tally / perk screens
var _s12_drawBackdrop = drawBackdrop;
drawBackdrop = function () {
  var inRun = !(gameState === "menu" && !paused) && gameState !== "auth" && gameState !== "loading";
  var img = inRun ? hallImg(TH().hall) : sceneImg("warroom");
  var z = 1.03 + 0.02 * Math.sin(animClock * 0.004);
  if (!drawCover(img, z)) { _s12_drawBackdrop(); return; }
  ctx.fillStyle = inRun ? "rgba(6,8,12,0.72)" : (menuPage === "main" ? "rgba(6,6,10,0.35)" : "rgba(6,6,10,0.68)");
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  vignetteFx(0.75);
};

// ---------------------------------------------------------------------
// TEXT HELPERS
// ---------------------------------------------------------------------
function titleText(text, x, y, size, opts) {
  opts = opts || {};
  var t = opts.theme ? THEMES[opts.theme] : TH();
  ctx.save();
  ctx.font = dfont(size, opts.theme);
  ctx.textAlign = opts.align || "center";
  ctx.textBaseline = "alphabetic";
  if (opts.glow !== false) { ctx.shadowColor = opts.glowCol || t.glow; ctx.shadowBlur = opts.blur || size * 0.45; }
  ctx.lineWidth = Math.max(2, size * 0.09);
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  ctx.strokeText(text, x, y);
  ctx.shadowBlur = 0;
  if (opts.grad !== false) {
    var g = ctx.createLinearGradient(0, y - size, 0, y);
    g.addColorStop(0, opts.c1 || "#ffffff");
    g.addColorStop(0.55, opts.c2 || t.accent);
    g.addColorStop(1, opts.c3 || t.accent2);
    ctx.fillStyle = g;
  } else ctx.fillStyle = opts.color || t.accent;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function labelText(text, x, y, size, color, align, weight) {
  ctx.save();
  ctx.font = ufont(size, weight);
  ctx.textAlign = align || "center";
  ctx.fillStyle = color || "#e8e8ee";
  ctx.shadowColor = "rgba(0,0,0,0.8)"; ctx.shadowBlur = 3;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function spacedText(text, x, y, size, color, spacing) {
  ctx.save();
  ctx.font = ufont(size, 700);
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  var chars = text.split(""), w = 0, sp = spacing || 2;
  for (var i = 0; i < chars.length; i++) w += ctx.measureText(chars[i]).width + sp;
  var cx = x - w / 2;
  for (var j = 0; j < chars.length; j++) { ctx.fillText(chars[j], cx, y); cx += ctx.measureText(chars[j]).width + sp; }
  ctx.restore();
}

// ---------------------------------------------------------------------
// BUTTONS (animated) + hover tracking + focus (keyboard / controller)
// ---------------------------------------------------------------------
var btnAnim = {};
var focusIndex = -1, focusActive = false;
var hoverKey = null;

drawMenuButton = function (label, x, y, w, h, onClick, color, border, disabled) {
  var idx = menuButtons.length;
  var key = String(label).replace(/[0-9]+/g, "#") + "|" + Math.round(x) + "|" + Math.round(y);
  var st = btnAnim[key] || (btnAnim[key] = { h: 0, p: 0 });
  var focused = focusActive && idx === focusIndex && !disabled;
  var hover = !disabled && (overRect(x, y, w, h) || focused);
  st.h += ((hover ? 1 : 0) - st.h) * 0.35;
  if (st.p > 0) st.p = Math.max(0, st.p - 0.15);
  var t = TH(), acc = border || t.accent;
  var s = 1 + 0.04 * st.h - 0.05 * st.p;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(s, s); ctx.translate(-(x + w / 2), -(y + h / 2));
  ctx.globalAlpha *= disabled ? 0.4 : 1;
  if (st.h > 0.03) { ctx.shadowColor = acc; ctx.shadowBlur = 18 * st.h; }
  ctx.fillStyle = color || "#2d7a52";
  roundRect(ctx, x, y, w, h, 7); ctx.fill();
  ctx.shadowBlur = 0;
  var g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(255,255,255," + (0.14 + 0.14 * st.h) + ")");
  g.addColorStop(0.48, "rgba(255,255,255,0.03)");
  g.addColorStop(0.52, "rgba(0,0,0,0.05)");
  g.addColorStop(1, "rgba(0,0,0,0.42)");
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 7); ctx.fill();
  if (st.h > 0.05) {
    ctx.save();
    roundRect(ctx, x, y, w, h, 7); ctx.clip();
    var sx = x - w + ((animClock * 9) % (w * 3));
    var sg = ctx.createLinearGradient(sx, 0, sx + w * 0.45, 0);
    sg.addColorStop(0, "rgba(255,255,255,0)"); sg.addColorStop(0.5, "rgba(255,255,255," + (0.2 * st.h) + ")"); sg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sg; ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  ctx.strokeStyle = hover ? "#ffffff" : acc;
  ctx.lineWidth = hover ? 2 : 1.4;
  roundRect(ctx, x, y, w, h, 7); ctx.stroke();
  // corner ticks
  ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.globalAlpha *= 0.6 + 0.4 * st.h;
  var c = 6;
  ctx.beginPath();
  ctx.moveTo(x + 3, y + 3 + c); ctx.lineTo(x + 3, y + 3); ctx.lineTo(x + 3 + c, y + 3);
  ctx.moveTo(x + w - 3 - c, y + h - 3); ctx.lineTo(x + w - 3, y + h - 3); ctx.lineTo(x + w - 3, y + h - 3 - c);
  ctx.stroke();
  ctx.globalAlpha = disabled ? 0.4 : 1;
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.7)"; ctx.shadowBlur = 3;
  ctx.font = h >= 36 ? dfont(Math.min(22, h * 0.46)) : ufont(Math.min(16, Math.max(11, h * 0.5)), 700);
  ctx.fillText(label, x + w / 2 + st.h * 0.5, y + h / 2 + (h >= 36 ? 2 : 1));
  ctx.restore();
  ctx.textBaseline = "alphabetic";
  if (!disabled) menuButtons.push({ x: x, y: y, w: w, h: h, key: key, onClick: btnClick(onClick, st) });
};

function btnClick(fn, st) {
  return function () {
    st.p = 1;
    playSfx("ui_click");
    fn();
  };
}

// extra clickable regions that are not buttons (cards, doors): cursor + hover sound
var uiHot = [];
function hotspot(x, y, w, h, key, snd) {
  uiHot.push({ x: x, y: y, w: w, h: h, key: key, snd: snd });
  return overRect(x, y, w, h);
}

// ---------------------------------------------------------------------
// SLIDERS + extra mouse state for UI drags
// ---------------------------------------------------------------------
var uiSliders = [];
var uiDrag = null;
var uiMouseDown = false;
function drawSlider(id, label, x, y, w, value, onChange, color) {
  var t = TH(), col = color || t.accent;
  var hovered = overRect(x - 6, y - 8, w + 12, 18) || (uiDrag && uiDrag.id === id);
  labelText(label, x, y - 10, 12, "#c8ccd4", "left");
  labelText(Math.round(value * 100) + "%", x + w, y - 10, 12, col, "right");
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.10)"; roundRect(ctx, x, y - 3, w, 6, 3); ctx.fill();
  var g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, t.accent2); g.addColorStop(1, col);
  ctx.fillStyle = g; roundRect(ctx, x, y - 3, Math.max(6, w * value), 6, 3); ctx.fill();
  ctx.shadowColor = col; ctx.shadowBlur = hovered ? 12 : 4;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(x + w * value, y, hovered ? 7.5 : 6, 0, TWO_PI); ctx.fill();
  ctx.restore();
  uiSliders.push({ id: id, x: x, y: y - 10, w: w, h: 20, onChange: onChange });
  uiHot.push({ x: x - 6, y: y - 10, w: w + 12, h: 20, key: "slider|" + id });
}

function sliderAt(mx, my) {
  for (var i = 0; i < uiSliders.length; i++) {
    var s = uiSliders[i];
    if (mx >= s.x - 8 && mx <= s.x + s.w + 8 && my >= s.y && my <= s.y + s.h) return s;
  }
  return null;
}

function applySliderDrag(mx) {
  if (!uiDrag) return;
  var v = Math.max(0, Math.min(1, (mx - uiDrag.x) / uiDrag.w));
  v = Math.round(v * 20) / 20;
  if (v !== uiDrag.last) { uiDrag.last = v; uiDrag.onChange(v); playSfx("ui_slider", { rate: 0.8 + v * 0.5, gap: 25 }); }
}

function drawToggle(label, x, y, w, on, onClick, desc) {
  var t = TH();
  drawMenuButton(label + ":  " + (on ? "ON" : "OFF"), x, y, w, 24, function () { onClick(); playSfx("ui_toggle"); },
                 on ? "rgba(40,90,60,0.95)" : "rgba(60,40,40,0.95)", on ? "#6fcf97" : "#9a6a6a");
  if (desc) labelText(desc, x + w + 10, y + 16, 11, "#8a909c", "left", 600);
}

// ---------------------------------------------------------------------
// TRANSITIONS
// ---------------------------------------------------------------------
var fadeFx = null;
function transition(fn, opts) {
  if (fadeFx) {
    // already black (we are inside another transition's switch): just do it
    if (fadeFx.fired) { try { fn(); } catch (e) { if (typeof console !== "undefined") console.error(e); } return true; }
    return false;
  }
  opts = opts || {};
  fadeFx = { t: 0, out: opts.out || 9, hold: opts.hold || 2, inT: opts.inT || 12, fn: fn, fired: false, color: opts.color || "#000" };
  clearPointerInput();
  return true;
}
function transitioning() { return !!fadeFx; }
function tickFade() {
  if (!fadeFx) return;
  fadeFx.t++;
  if (!fadeFx.fired && fadeFx.t >= fadeFx.out) {
    fadeFx.fired = true;
    try { fadeFx.fn(); } catch (e) { if (typeof console !== "undefined") console.error(e); }
    clearPointerInput();
  }
  if (fadeFx && fadeFx.t >= fadeFx.out + fadeFx.hold + fadeFx.inT) fadeFx = null;
}
function drawFade() {
  if (!fadeFx) return;
  var f = fadeFx, a;
  if (f.t < f.out) a = f.t / f.out;
  else if (f.t < f.out + f.hold) a = 1;
  else a = 1 - (f.t - f.out - f.hold) / f.inT;
  ctx.save();
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.fillStyle = f.color;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.restore();
}

// ---------------------------------------------------------------------
// CURSOR
// ---------------------------------------------------------------------
var CURSOR_CSS = {
  arrow: "url(assets/sprites/ui/cursor_arrow.png) 3 2, default",
  hand: "url(assets/sprites/ui/cursor_hand.png) 11 3, pointer",
  cross: "url(assets/sprites/ui/cursor_cross.png) 16 16, crosshair",
  none: "none"
};
var cursorWant = "arrow";
updateCursorStyle = function () {};   // decided after the frame is drawn (finalizeFrame)

function hoveredUi() {
  if (!mouseActive) return null;
  var i, b;
  for (i = menuButtons.length - 1; i >= 0; i--) {
    b = menuButtons[i];
    if (mouseX >= b.x && mouseX <= b.x + b.w && mouseY >= b.y && mouseY <= b.y + b.h) return { key: b.key || ("btn" + i), snd: "ui_hover" };
  }
  for (i = uiHot.length - 1; i >= 0; i--) {
    b = uiHot[i];
    if (mouseX >= b.x && mouseX <= b.x + b.w && mouseY >= b.y && mouseY <= b.y + b.h) return { key: b.key, snd: b.snd || "ui_hover" };
  }
  return null;
}

function combatCursor() {
  var gs = gameState;
  return gs === "encounter" || gs === "exitReady" || gs === "dying";
}

// PRE: before the Tick chain.  POST: after it (custom-state screens draw here)
var _toastFrame = -1;
function runPreFrame() {
  if (canvas && canvas.getBoundingClientRect && (animClock % 30 === 0)) fitCanvasResolution();
  if (ctx && !ctx._fontMapped) installFontMapper(ctx);
  tickFade();
  if (shakeT > 0) shakeT--; else shakeMag = 0;
  for (var i = 0; i < PRE_FRAME.length; i++) { try { PRE_FRAME[i](); } catch (e) { if (typeof console !== "undefined") console.error(e); } }
  menuButtons = [];      // (after the hooks: controller navigation uses last frame's buttons)
  uiSliders = [];
}

function runPostFrame() {
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  var h = STATE_HANDLERS[gameState];
  if (h) {
    menuButtons = [];
    try { h(); } catch (e) { if (typeof console !== "undefined") console.error(e); }
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    if (typeof drawToasts === "function") drawToasts();
  }
  finalizeFrame();
}

function finalizeFrame() {
  for (var i = 0; i < POST_FRAME.length; i++) { try { POST_FRAME[i](); } catch (e) { if (typeof console !== "undefined") console.error(e); } }
  drawFade();
  var h = hoveredUi();
  var hk = h ? h.key : null;
  if (hk && hk !== hoverKey && !fadeFx) playSfx(h.snd || "ui_hover");
  hoverKey = hk;
  var want = h ? "hand" : (combatCursor() ? "cross" : "arrow");
  if (fadeFx) want = "arrow";
  if (canvas && canvas.style && cursorWant !== want) { cursorWant = want; canvas.style.cursor = CURSOR_CSS[want]; }
  uiHot = [];
}

// ---------------------------------------------------------------------
// MAIN MENU
// ---------------------------------------------------------------------
var menuHero = { slashAt: -1000, intro: null, dir: 2 };

function campaignProgress() {
  var n = 0;
  for (var i = 0; i < LEVELS_TOTAL; i++) if (trophies[i]) n = i + 1;
  return n;
}

function drawProgressTrack(cx, y, w) {
  var n = LEVELS_TOTAL, prog = campaignProgress(), x0 = cx - w / 2, step = w / (n - 1);
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y); ctx.stroke();
  if (prog > 1) {
    var g = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    g.addColorStop(0, "#e0a060"); g.addColorStop(1, "#f2c94c");
    ctx.strokeStyle = g; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + step * (prog - 1), y); ctx.stroke();
  }
  for (var i = 0; i < n; i++) {
    var x = x0 + i * step, done = !!trophies[i], next = (i === prog && i < n), t = THEMES["l" + (i + 1)];
    var r = next ? 11 + Math.sin(animClock * 0.15) * 1.2 : 10;
    ctx.shadowColor = done ? "#f2c94c" : next ? t.accent : "transparent";
    ctx.shadowBlur = done || next ? 12 : 0;
    ctx.fillStyle = done ? "#2a2412" : "#15171d";
    ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = done ? "#f2c94c" : next ? t.accent : "#3a3f4d"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.stroke();
    ctx.beginPath();
    ctx.fillStyle = done ? "#f2c94c" : next ? t.accent : "#4a4f5c";
    drawStar(x, y, done ? 6.5 : 5, done ? 2.8 : 2.2, 5);
    ctx.fill();
    ctx.font = dfont(9.5, "l" + (i + 1));
    ctx.textAlign = "center";
    ctx.fillStyle = done ? "#f2e2b0" : next ? t.accent : "#6b7280";
    ctx.fillText(LEVELS[i].name.toUpperCase(), x, y + 24);
  }
  ctx.restore();
  return prog;
}

function startMenuIntro() {
  if (menuHero.intro || transitioning()) return;
  menuHero.intro = { t: 0 };
  playSfx("whoosh");
}

function updateMenuIntro() {
  var it = menuHero.intro;
  if (!it) return;
  it.t++;
  if (it.t === 14) playSfx("door_open");
  if (it.t === 38) transition(function () { menuHero.intro = null; startNewCampaign(); }, { out: 10, hold: 4, inT: 12 });
}

// hero showcase + the door he walks into on Play
function drawMenuHero(hx, hy, playHot) {
  var it = menuHero.intro, ch = settings.character;
  var doorX = 268, doorY = 378;
  if (it) {
    // a door rises behind/right of the hero, opens, hero walks into it
    var k = Math.min(1, it.t / 10);
    var st = THEMES.menu.door;
    var fr = doorImg(st, "frame"), lf = doorImg(st, "leaf");
    var dw = 96 * k, dh = 132;
    ctx.save();
    ctx.globalAlpha = k;
    var open = Math.max(0, Math.min(1, (it.t - 12) / 8));
    // light spill
    if (open > 0) {
      var lg = ctx.createRadialGradient(doorX, doorY - 60, 4, doorX, doorY - 60, 120);
      lg.addColorStop(0, "rgba(255,230,170," + 0.7 * open + ")"); lg.addColorStop(1, "rgba(255,200,120,0)");
      ctx.fillStyle = lg; ctx.fillRect(doorX - 140, doorY - 200, 280, 240);
      ctx.fillStyle = "rgba(255,236,190," + 0.9 * open + ")";
      ctx.fillRect(doorX - dw * 0.375, doorY - dh * 0.927, dw * 0.75, dh * 0.927);
    }
    if (imgReady(lf)) {
      var lw = dw * 0.75 * (1 - open * 0.85);
      ctx.drawImage(lf, doorX - dw * 0.375, doorY - dh * 0.927, lw, dh * 0.927);
    }
    if (imgReady(fr)) ctx.drawImage(fr, doorX - dw / 2, doorY - dh, dw, dh);
    ctx.restore();
    var walkT = Math.max(0, it.t - 16);
    var px = hx + Math.min(1, walkT / 18) * (doorX - hx);
    var py = hy - Math.min(1, walkT / 18) * 22;
    var a = it.t < 30 ? 1 : Math.max(0, 1 - (it.t - 30) / 8);
    var sc = 2.9 - Math.min(1, walkT / 18) * 0.8;
    platformGlow(hx, hy + 52, 80, "rgba(242,201,76,0.3)");
    drawHero(ch, "blade", walkT > 0 ? "walk" : "idle", walkT > 0 ? 0 : 0, px, py, sc, 0, a);
    return;
  }
  platformGlow(hx, hy + 52, 80, "rgba(242,201,76,0.42)");
  var dir = 2;
  if (playHot) dir = 0;
  else if (mouseActive) dir = angleToDir(Math.atan2(mouseY - hy, mouseX - hx));
  var slashing = animClock - menuHero.slashAt < 8;
  if (!playHot && animClock - menuHero.slashAt > 150 && Math.random() < 0.01) { menuHero.slashAt = animClock; playSfx("blade_" + ch, { vol: 0.5 }); }
  if (slashing) drawHero(ch, "blade", "slash", dir, hx, hy, 2.9, menuHero.slashAt);
  else drawHero(ch, playHot ? "gun" : "blade", "idle", dir, hx, hy, 2.9, 0);
}

drawMainPage = function () {
  if (paused) { drawPausePage(); return; }
  var t = THEMES.menu, cx = CANVAS_W / 2;
  drawMotes("#ffdca0", 45);
  // title
  var flick = 0.92 + 0.08 * Math.sin(animClock * 0.21) * Math.sin(animClock * 0.037);
  ctx.save(); ctx.globalAlpha = flick;
  titleText("WAR ROOM", cx, 66, 58, { theme: "menu", blur: 26 });
  ctx.restore();
  spacedText("ONE DOOR AT A TIME", cx, 86, 11, "rgba(246,236,208,0.75)", 4);
  // account chip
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
  if (typeof openAuthScreen === "function") {
    drawMenuButton(currentAccount ? "Switch" : "Sign in", 16 + aw, 10, 64, 22, function () { openAuthScreen(); }, "rgba(30,34,46,0.9)", "#9aa0ac");
  }
  // progress
  drawProgressTrack(cx, 112, 420);
  // hero
  var playHot = overRect(380, 168, 230, 52) || (focusActive && focusIndex === (menuButtons.length + 0));
  drawMenuHero(160, 300, playHot && !menuHero.intro);
  var c = currentCharacter();
  titleText(c.name.toUpperCase(), 160, 404, 22, { theme: "menu", blur: 10 });
  labelText(c.role.toUpperCase() + "  •  " + c.blade + " / " + c.gun, 160, 422, 11, "#c8ccd4");
  // buttons
  var bx = 380, bw = 230;
  drawMenuButton(menuHero.intro ? "..." : "PLAY", bx, 168, bw, 52, startMenuIntro, "rgba(46,110,70,0.95)", "#8ae0b0");
  drawMenuButton("Training", bx, 230, bw, 34, function () { menuPage = "training"; }, "rgba(70,60,20,0.95)", "#ffd35a");
  drawMenuButton("Survival (endless)", bx, 272, bw, 34, function () { transition(function () { startSurvival(true); }); }, "rgba(110,40,36,0.95)", "#ff8a7a");
  drawMenuButton("Fighters", bx, 314, 112, 32, function () { menuPage = "fighters"; }, "rgba(36,60,90,0.95)", "#56ccf2");
  drawMenuButton("Book", bx + 118, 314, 112, 32, function () { if (typeof openBook === "function") openBook(); }, "rgba(80,66,24,0.95)", "#f2c94c");
  drawMenuButton("Options", bx, 354, 112, 32, function () { menuPage = "options"; }, "rgba(50,54,66,0.95)", "#c8ccd4");
  drawMenuButton("Fullscreen", bx + 118, 354, 112, 32, toggleFullscreen, "rgba(50,54,66,0.95)", "#c8ccd4");
  var best = loadSurvivalBest();
  if (best) labelText("Survival best: wave " + best.wave + "  (" + fmtTime(best.ticks) + ")", bx + bw / 2, 404, 11, "#ff9a8a");
  labelText(typeof trophyCount === "function" ? ("Trophies " + trophyCount() + " / " + TROPHIES.length) : "", bx + bw / 2, 420, 11, "#f2c94c");
  ctx.save();
  ctx.font = ufont(11, 600); ctx.textAlign = "center"; ctx.fillStyle = "rgba(200,204,212,0.7)";
  ctx.fillText("WASD move  •  mouse aim  •  click / Space attack  •  Shift sprint  •  Q ultimate  •  E signature  •  B Book  •  Esc pause", cx, 466);
  ctx.restore();
  updateMenuIntro();
};

// pause: frozen room behind a glass panel
function drawPausedScene() {
  var ps = pausedState;
  ctx.save();
  try { ctx.filter = "blur(3px)"; } catch (e) {}
  if (ps === "encounter" || ps === "exitReady") { drawEncounterScene(); }
  else if (ps === "doors" || ps === "revealing") { drawDoorsScreen(); }
  else drawBackdrop();
  ctx.restore();
  try { ctx.filter = "none"; } catch (e) {}
  ctx.fillStyle = "rgba(6,8,12,0.66)"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  vignetteFx(0.8);
}

function quitToMainMenu() {
  transition(function () {
    paused = false; pausedState = null; pausedEncounterType = null;
    gameMode = "campaign";
    gameState = "menu"; menuPage = "main";
    stopAllLoops();
  });
}

function drawPausePage() {
  var cx = CANVAS_W / 2;
  titleText("PAUSED", cx, 92, 44, { blur: 18 });
  var sub = gameMode === "survival" ? ("Survival  •  wave " + Math.max(1, survival.wave) + "  •  " + fmtTime(survival.ticks))
          : gameMode === "tutorial" ? "Tutorial" : gameMode === "practice" ? "Practice"
          : ("Level " + clampLevel() + "  •  " + levelName());
  labelText(sub.toUpperCase(), cx, 116, 13, TH().accent);
  drawPanel(cx - 150, 134, 300, 290, 14);
  drawMenuButton("Resume", cx - 120, 152, 240, 44, resumeFromPause, "rgba(46,110,70,0.95)", "#8ae0b0");
  drawMenuButton("Options", cx - 120, 206, 240, 32, function () { menuPage = "options"; }, "rgba(50,54,66,0.95)", "#c8ccd4");
  drawMenuButton("Book", cx - 120, 246, 240, 32, function () { if (typeof openBook === "function") openBook(); }, "rgba(80,66,24,0.95)", "#f2c94c");
  if (gameMode === "campaign") drawMenuButton("Restart Level " + clampLevel(), cx - 120, 286, 240, 32, function () {
    transition(function () { paused = false; pausedState = null; retryLevel(); });
  }, "rgba(80,50,30,0.95)", "#e0a060");
  else if (gameMode === "survival") drawMenuButton("Restart Survival", cx - 120, 286, 240, 32, function () {
    transition(function () { paused = false; pausedState = null; startSurvival(true); });
  }, "rgba(80,50,30,0.95)", "#e0a060");
  drawMenuButton("Quit to Main Menu", cx - 120, 326, 240, 32, quitToMainMenu, "rgba(100,36,36,0.95)", "#ff8a7a");
  labelText("Esc / P resumes", cx, 404, 11, "#8a909c");
}

// ---------------------------------------------------------------------
// FIGHTERS
// ---------------------------------------------------------------------
var fighterFx = { slashAt: -100, barFrac: {}, picked: null };
var _s12_selectCharacter = selectCharacter;
selectCharacter = function (id) {
  if (paused) { playSfx("ui_error"); return; }
  var changed = id !== settings.character;
  _s12_selectCharacter(id);
  if (changed) { fighterFx.slashAt = animClock; playSfx("blade_" + id, { vol: 0.8 }); }
};

drawFightersPage = function () {
  titleText("CHOOSE YOUR FIGHTER", CANVAS_W / 2, 34, 26, { blur: 12 });
  drawBackButton();
  var n = CHARACTERS.length, cardW = 94, cardH = 108, gap = 6, y = 50;
  var startX = (CANVAS_W - (n * cardW + (n - 1) * gap)) / 2;
  for (var i = 0; i < n; i++) {
    var c = CHARACTERS[i], x = startX + i * (cardW + gap);
    var selected = settings.character === c.id;
    var hover = hotspot(x, y, cardW, cardH, "fcard|" + c.id, "card_hover") && !paused;
    var st = btnAnim["fc" + c.id] || (btnAnim["fc" + c.id] = { h: 0 });
    st.h += ((hover ? 1 : 0) - st.h) * 0.3;
    var lift = st.h * 6 + (selected ? 2 : 0);
    ctx.save();
    if (paused && !selected) ctx.globalAlpha = 0.4;
    ctx.translate(0, -lift);
    ctx.shadowColor = selected ? "#f2c94c" : "rgba(160,200,255,0.7)"; ctx.shadowBlur = selected ? 16 : 14 * st.h;
    var g = ctx.createLinearGradient(0, y, 0, y + cardH);
    g.addColorStop(0, selected ? "rgba(80,66,24,0.95)" : "rgba(34,38,52,0.95)");
    g.addColorStop(1, "rgba(10,12,18,0.95)");
    ctx.fillStyle = g; roundRect(ctx, x, y, cardW, cardH, 10); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = selected ? "#f2c94c" : hover ? "#ffffff" : "#3a3f4d"; ctx.lineWidth = selected ? 2.5 : 1.5;
    roundRect(ctx, x, y, cardW, cardH, 10); ctx.stroke();
    platformGlow(x + cardW / 2, y + 78, 34, selected ? "rgba(242,201,76,0.45)" : "rgba(120,160,255," + (0.15 + 0.3 * st.h) + ")");
    if (hover) drawHero(c.id, "blade", "walk", 2, x + cardW / 2, y + 48, 1.6, 0);
    else drawHero(c.id, "blade", "idle", selected ? 1 : 2, x + cardW / 2, y + 48, 1.6, 0);
    ctx.font = dfont(13, "menu"); ctx.textAlign = "center";
    ctx.fillStyle = selected ? "#f2c94c" : "#e8e8ee";
    ctx.fillText(c.name.toUpperCase(), x + cardW / 2, y + cardH - 9);
    ctx.restore();
    if (!paused) (function (id) { menuButtons.push({ x: x, y: y, w: cardW, h: cardH, key: "fcard|" + id, onClick: function () { selectCharacter(id); } }); })(c.id);
  }
  if (paused) labelText("Fighter is locked during a run. Quit to the main menu to switch.", CANVAS_W / 2, 172, 12, "#e0a060");

  var ch = currentCharacter();
  drawPanel(16, 178, 268, 290, 12);
  platformGlow(150, 296, 70, "rgba(242,201,76,0.35)");
  var dir2 = mouseActive ? angleToDir(Math.atan2(mouseY - 250, mouseX - 150)) : 2;
  if (animClock - fighterFx.slashAt < 8) drawHero(ch.id, "blade", "slash", dir2, 150, 250, 2.5, fighterFx.slashAt);
  else drawHero(ch.id, "blade", "idle", dir2, 150, 250, 2.5, 0);
  titleText(ch.name.toUpperCase(), 150, 336, 24, { theme: "menu", blur: 10 });
  labelText(ch.role.toUpperCase(), 150, 352, 12, "#56ccf2");
  ctx.save(); ctx.font = ufont(12, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "center";
  wrapText(ch.blurb, 150, 370, 240, 14); ctx.restore();
  var wi = [["blade", ch.blade, "melee"], ["gun", ch.gun, "ranged"]];
  for (var k = 0; k < 2; k++) {
    var wy = 402 + k * 26;
    var ic = charImg(wi[k][0], ch.id);
    if (imgReady(ic)) ctx.drawImage(ic, 32, wy - 4, 24, 24);
    labelText(wi[k][1], 62, wy + 13, 13, "#f0f0f0", "left");
    labelText(wi[k][2], 268, wy + 13, 11, "#8a909c", "right", 600);
  }
  var sig = SIGS[ch.id];
  if (sig) labelText("SIGNATURE [E]: " + sig.name, 150, 460, 11, "#8ae0b0");

  drawPanel(292, 178, 332, 290, 12);
  labelText("STATS  (centre line = average fighter)", 306, 198, 11, "#9aa0ac", "left");
  for (var r = 0; r < STAT_ROWS.length; r++) {
    var row = STAT_ROWS[r], d = statDisplay(row, ch.mods), ry = 210 + r * 21;
    var cur = fighterFx.barFrac[row.k] === undefined ? d.frac : fighterFx.barFrac[row.k];
    cur += (d.frac - cur) * 0.25;
    fighterFx.barFrac[row.k] = cur;
    labelText(row.label, 306, ry + 10, 12, "#c8ccd4", "left", 600);
    var bx = 410, bw = 156;
    ctx.fillStyle = "rgba(255,255,255,0.07)"; roundRect(ctx, bx, ry + 1, bw, 9, 4); ctx.fill();
    var col = d.frac > 0.52 ? "#4fbf7f" : d.frac < 0.48 ? "#d86060" : "#7a808c";
    var gg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    gg.addColorStop(0, "rgba(255,255,255,0.15)"); gg.addColorStop(1, col);
    ctx.fillStyle = col; roundRect(ctx, bx, ry + 1, Math.max(6, bw * cur), 9, 4); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.fillRect(bx + bw / 2 - 1, ry - 1, 2, 13);
    labelText(d.text, 616, ry + 10, 12, col, "right");
  }
};

drawBackButton = function () {
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "main"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
};

// ---------------------------------------------------------------------
// OPTIONS
// ---------------------------------------------------------------------
function setVol(k) { return function (v) { settings[k] = v; sndApplyVolumes(); saveSettings(); }; }

drawOptionsPage = function () {
  titleText("OPTIONS", CANVAS_W / 2, 34, 28, { blur: 12 });
  drawBackButton();
  // AUDIO
  drawPanel(20, 50, 290, 196, 12);
  labelText("AUDIO", 36, 72, 13, TH().accent, "left");
  drawSlider("vm", "Master volume", 40, 100, 250, settings.volMaster, setVol("volMaster"));
  drawSlider("vmu", "Music", 40, 140, 250, settings.volMusic, setVol("volMusic"));
  drawSlider("vs", "Sound effects", 40, 180, 250, settings.volSfx, setVol("volSfx"));
  drawToggle("Music", 36, 206, 124, !settings.muteMusic, function () { settings.muteMusic = !settings.muteMusic; sndApplyVolumes(); saveSettings(); });
  drawToggle("Effects", 170, 206, 124, !settings.muteSfx, function () { settings.muteSfx = !settings.muteSfx; sndApplyVolumes(); saveSettings(); });
  // DISPLAY / GAME
  drawPanel(320, 50, 300, 196, 12);
  labelText("GAME & DISPLAY", 336, 72, 13, TH().accent, "left");
  drawToggle("Cutscenes", 336, 84, 130, settings.cutscenes, function () { settings.cutscenes = !settings.cutscenes; saveSettings(); });
  drawToggle("Damage numbers", 474, 84, 130, settings.dmgNumbers, function () { settings.dmgNumbers = !settings.dmgNumbers; saveSettings(); });
  drawToggle("Screen shake", 336, 116, 130, settings.screenShake, function () { settings.screenShake = !settings.screenShake; saveSettings(); });
  drawMenuButton(document.fullscreenElement ? "Exit fullscreen (F)" : "Fullscreen (F)", 474, 116, 130, 24, toggleFullscreen, "rgba(50,54,66,0.95)", "#c8ccd4");
  labelText("MOUSE", 336, 160, 11, "#9aa0ac", "left");
  drawMenuButton(settings.leftClickAttacks ? "Left click attacks • right click moves" : "Left click moves • right click attacks",
                 336, 168, 268, 26, toggleLeftClickMode, "rgba(36,60,90,0.95)", "#56ccf2");
  var pad = (typeof padConnected === "function" && padConnected());
  labelText("CONTROLLER: " + (pad ? "connected" : "not detected (press any button on it)"), 336, 214, 11, pad ? "#6fcf97" : "#8a909c", "left");
  if (currentAccount && typeof logoutAccount === "function") drawMenuButton("Sign out (" + currentAccount + ")", 336, 220, 268, 20, logoutAccount, "rgba(80,36,36,0.95)", "#ff8a7a");
  // CONTROLS
  drawPanel(20, 256, 600, 212, 12);
  labelText("CONTROLS", 36, 278, 13, TH().accent, "left");
  var lines = [
    ["Move", "WASD / arrows  •  hold the move mouse button", "Left stick"],
    ["Aim / attack", "mouse  •  click or Space", "Right stick  •  RT"],
    ["Sprint", "hold Shift", "LT"],
    ["Weapon / reload", "1 / 2 or wheel  •  R", "Y  •  X"],
    ["Signature / ultimate", "E  •  Q  (Tab swaps ultimate)", "LB  •  RB  (Back swaps)"],
    ["Doors", "walk through them (W / click in the hallway)", "A"],
    ["Pause / Book", "Esc or P  •  B", "Start  •  Back"],
    ["Fullscreen", "F", ""]
  ];
  labelText("KEYBOARD + MOUSE", 200, 298, 10, "#8a909c", "left");
  labelText("CONTROLLER", 470, 298, 10, "#8a909c", "left");
  for (var i = 0; i < lines.length; i++) {
    var ly = 318 + i * 19;
    labelText(lines[i][0], 36, ly, 12, "#f0f0f0", "left");
    labelText(lines[i][1], 200, ly, 12, "#b8bcc8", "left", 600);
    labelText(lines[i][2], 470, ly, 12, "#b8bcc8", "left", 600);
  }
};

// menu page dispatch (adds training/practice pages from later steps)
var MENU_PAGES = {};
var _s12_drawMenuScreen = drawMenuScreen;
drawMenuScreen = function () {
  if (paused && pausedState && (menuPage === "main")) {
    menuButtons = [];
    drawPausedScene();
    drawPausePage();
    return;
  }
  if (MENU_PAGES[menuPage]) {
    drawBackdrop();
    menuButtons = [];
    MENU_PAGES[menuPage]();
    return;
  }
  _s12_drawMenuScreen();
};

// ---------------------------------------------------------------------
// SCREEN SHAKE (requested by hits / explosions)
// ---------------------------------------------------------------------
var shakeT = 0, shakeMag = 0;
function addShake(mag, t) { if (!settings.screenShake) return; shakeMag = Math.max(shakeMag, mag); shakeT = Math.max(shakeT, t || 6); }

// ---------------------------------------------------------------------
// INPUT: slider drags, intro skip, block clicks during fades
// ---------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", function () {
  installFontMapper(ctx);
  fitCanvasResolution();
  if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener("resize", fitCanvasResolution);
    document.addEventListener("fullscreenchange", function () { setTimeout(fitCanvasResolution, 50); });
  }
  canvas.style.cursor = CURSOR_CSS.arrow;
  canvas.addEventListener("mousedown", function (evt) {
    if (evt.button !== 0) return;
    uiMouseDown = true;
    var p = canvasPoint(evt);
    var s = sliderAt(p.x, p.y);
    if (s) { uiDrag = { id: s.id, x: s.x, w: s.w, onChange: s.onChange, last: -1 }; applySliderDrag(p.x); }
  });
  window.addEventListener("mouseup", function () { uiMouseDown = false; uiDrag = null; });
  canvas.addEventListener("mousemove", function (evt) {
    if (!uiDrag) return;
    var p = canvasPoint(evt);
    applySliderDrag(p.x);
  });
  canvas.addEventListener("mouseleave", function () { mouseActive = false; });
});

document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && event.target.tagName === "INPUT") return;
    var c = event.code;
    if (fadeFx && c !== "KeyF") { if (c === "Space" || c.indexOf("Arrow") === 0) event.preventDefault && event.preventDefault(); return; }
    if (menuHero.intro && gameState === "menu") return;
    if (gameState === "menu" && !paused && menuPage === "main" && (c === "Enter" || c === "NumpadEnter") && !focusActive) {
      if (!event.repeat) startMenuIntro();
      return;
    }
    if (gameState === "menu" && menuPage !== "main" && c === "Escape") playSfx("ui_back");
    prevDown(event);
  };
});

var _s12_handleMenuClick = handleMenuClick;
handleMenuClick = function (mx, my) {
  if (fadeFx || (menuHero.intro && gameState === "menu")) return;
  _s12_handleMenuClick(mx, my);
};

