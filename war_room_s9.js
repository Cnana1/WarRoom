// =====================================================================
// WAR ROOM - STEP 9: cutscene engine
//   * panels = backdrop + up to two actors (your fighter / a boss / a ship)
//     + speaker name + typewriter text.  ENTER / click = next, ESC = skip.
//   * origin story for each fighter before a new campaign (first time),
//     a boss intro before each boss's War Room (first time), and an ending.
//   * "seen" flags are saved (account profile in Step 10, browser otherwise)
//     so a scene only auto-plays once; the Book can replay any seen scene.
//   * Options -> Cutscenes ON/OFF.
// =====================================================================

settings.cutscenes = true;

var _s9_loadSettings = loadSettings;
loadSettings = function () {
  _s9_loadSettings();
  try {
    var raw = localStorage.getItem("warroom_settings");
    if (raw) { var o = JSON.parse(raw); if (typeof o.cutscenes === "boolean") settings.cutscenes = o.cutscenes; }
  } catch (e) {}
};

var seenCutscenes = {};
var SEEN_KEY = "warroom_seen_scenes";
(function () {
  try { var o = JSON.parse(localStorage.getItem(SEEN_KEY)); if (o) seenCutscenes = o; } catch (e) {}
})();

function hasSeenScene(id) { return !!seenCutscenes[id]; }

function markSeenScene(id) {
  if (!seenCutscenes[id]) {
    seenCutscenes[id] = 1;
    bumpStat("scenes", 1);
  }
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(seenCutscenes)); } catch (e) {}
  if (typeof profileChanged === "function") profileChanged();
}

function shouldAutoPlay(id) { return settings.cutscenes && CUTSCENES[id] && !hasSeenScene(id); }

// ---------------------------------------------------------------------
// engine
// ---------------------------------------------------------------------
var cutscene = null;
var CUT_CHARS_PER_TICK = 1.6;

function actorImage(a) {
  if (!a) return null;
  if (a.k === "player") return sheetImg("players", a.id || settings.character, "blade", "idle");
  if (a.k === "enemy") { var d = ENEMY_TYPES[a.id]; return sheetImg("enemies", a.id, d.weapon, "idle"); }
  if (a.k === "ship") return imgCached("ships/" + (a.id || settings.character) + ".png");
  if (a.k === "shipEnemy") return imgCached("space/" + a.id + ".png");
  return null;
}

function startCutscene(id, onDone, opts) {
  var def = CUTSCENES[id];
  if (!def) { onDone(); return; }
  opts = opts || {};
  for (var i = 0; i < def.panels.length; i++) { actorImage(def.panels[i].a); actorImage(def.panels[i].b); if (typeof sceneImg === "function") sceneImg(def.panels[i].bg); else imgCached("scenes/scene_" + def.panels[i].bg + ".png"); }
  cutscene = { id: id, def: def, i: 0, t: 0, onDone: onDone, replay: !!opts.replay };
  clearPointerInput();
  paused = false;
  gameState = "cutscene";
}

function cutsceneText() { return cutscene.def.panels[cutscene.i].text; }
function cutsceneTyped() { return Math.min(cutsceneText().length, Math.floor(cutscene.t * CUT_CHARS_PER_TICK)); }
function cutsceneTextDone() { return cutsceneTyped() >= cutsceneText().length; }

function cutsceneAdvance() {
  if (gameState !== "cutscene" || !cutscene) return;
  if (!cutsceneTextDone()) { cutscene.t = 9999; return; }
  if (cutscene.i + 1 < cutscene.def.panels.length) { cutscene.i++; cutscene.t = 0; return; }
  finishCutscene();
}

function finishCutscene() {
  if (!cutscene) return;
  var done = cutscene.onDone, id = cutscene.id, replay = cutscene.replay;
  cutscene = null;
  if (!replay) markSeenScene(id);
  clearPointerInput();
  done();
}

function drawCutActor(a, side) {
  if (!a) return;
  var img = actorImage(a);
  if (!img) return;
  var x = side === "a" ? 175 : 465, y = 292;
  var dir = a.dir !== undefined ? a.dir : (side === "a" ? 0 : 4);
  var scale = a.k === "ship" || a.k === "shipEnemy" ? 3.4 : 3.6;
  if (a.k === "enemy" && ENEMY_TYPES[a.id] && ENEMY_TYPES[a.id].boss) scale = 4.4;
  var frames = (a.k === "ship" || a.k === "shipEnemy") ? 2 : ANIM_META.idle.frames;
  var tpf = (a.k === "ship" || a.k === "shipEnemy") ? 4 : ANIM_META.idle.tpf;
  var bob = Math.sin(animClock * 0.08 + (side === "a" ? 0 : 2)) * 3;
  ctx.save();
  ctx.globalAlpha = 0.35; ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.ellipse(x, y + 52, 52, 10, 0, 0, TWO_PI); ctx.fill();
  ctx.restore();
  drawFrameRaw(img, Math.floor(animClock / tpf) % frames, dir, x, y + bob, scale, 0, 1);
}

function drawCutscene() {
  var p = cutscene.def.panels[cutscene.i];
  var bg = imgCached("scenes/scene_" + p.bg + ".png");
  var fade = Math.min(1, cutscene.t / 12);
  var zoom = 1 + Math.min(0.06, cutscene.t * 0.0008);
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.save();
  ctx.globalAlpha = 0.35 + 0.65 * fade;
  ctx.translate(CANVAS_W / 2, CANVAS_H / 2); ctx.scale(zoom, zoom); ctx.translate(-CANVAS_W / 2, -CANVAS_H / 2);
  if (imgReady(bg)) ctx.drawImage(bg, 0, 0, CANVAS_W, CANVAS_H);
  ctx.restore();
  ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.save(); ctx.globalAlpha = fade;
  drawCutActor(p.a, "a");
  drawCutActor(p.b, "b");
  ctx.restore();
  // letterbox
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, CANVAS_W, 44); ctx.fillRect(0, CANVAS_H - 120, CANVAS_W, 120);
  ctx.textAlign = "left"; ctx.fillStyle = "#9aa0ac"; ctx.font = "bold 12px Arial";
  ctx.fillText(cutscene.def.title.toUpperCase(), 16, 28);
  ctx.textAlign = "right";
  ctx.fillText((cutscene.i + 1) + " / " + cutscene.def.panels.length, CANVAS_W - 16, 28);
  // text box
  var bx = 24, by = CANVAS_H - 112, bw = CANVAS_W - 48, bh = 96;
  drawPanel(bx, by, bw, bh, 10);
  if (p.who) {
    ctx.textAlign = "left"; ctx.fillStyle = (p.b && !p.a) || (p.who.indexOf("The ") === 0 || p.who.indexOf("Captain") === 0) ? "#eb5757" : "#f2c94c"; ctx.font = "bold 14px Arial";
    ctx.fillText(p.who, bx + 16, by + 22);
  }
  ctx.textAlign = "left"; ctx.fillStyle = "#e8e8ee"; ctx.font = "14px Arial";
  var shown = p.text.substring(0, cutsceneTyped());
  wrapText(shown, bx + 16, by + 44, bw - 32, 19);
  ctx.textAlign = "right"; ctx.fillStyle = "#6b7280"; ctx.font = "11px Arial";
  var last = cutscene.i + 1 >= cutscene.def.panels.length;
  ctx.fillText((cutsceneTextDone() ? (last ? "ENTER: continue" : "ENTER: next") : "ENTER: show all") + "   •   ESC: skip", bx + bw - 14, by + bh - 10);
}

// ---------------------------------------------------------------------
// triggers
// ---------------------------------------------------------------------
var _s9_startNewCampaign = startNewCampaign;
startNewCampaign = function () {
  restartGame();
  var id = "origin_" + settings.character;
  if (shouldAutoPlay(id)) startCutscene(id, function () { startLevelDoors(); });
  else startLevelDoors();
};

var _s9_startEncounter = startEncounter;
startEncounter = function (type) {
  var cfg = levelCfg();
  if (type === "warroom" && cfg) {
    var id = "boss_" + (cfg.boss === "dreadnought" ? "dread" : cfg.boss);
    if (shouldAutoPlay(id)) { startCutscene(id, function () { _s9_startEncounter(type); }); return; }
  }
  _s9_startEncounter(type);
};

var _s9_afterLevel = afterLevel;
afterLevel = function () {
  if (level + 1 > LEVELS_TOTAL && shouldAutoPlay("ending")) {
    startCutscene("ending", function () { _s9_afterLevel(); });
    return;
  }
  _s9_afterLevel();
};

// ---------------------------------------------------------------------
// options toggle
// ---------------------------------------------------------------------
var _s9_drawOptionsPage = drawOptionsPage;
drawOptionsPage = function () {
  _s9_drawOptionsPage();
  drawMenuButton("Cutscenes: " + (settings.cutscenes ? "ON" : "OFF") + "  (click to toggle)", 84, 430, 250, 22, function () {
    settings.cutscenes = !settings.cutscenes; saveSettings();
  }, "#2b4a6a", "#56ccf2");
};

// ---------------------------------------------------------------------
// loop + input
// ---------------------------------------------------------------------
var _s9_Tick = Tick;
Tick = function () {
  if (gameState === "cutscene" && cutscene) {
    animClock++;
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    cutscene.t++;
    if (canvas.style.cursor !== "pointer") canvas.style.cursor = "pointer";
    drawCutscene();
    return;
  }
  _s9_Tick();
};

document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && event.target.tagName === "INPUT") return;
    if (gameState === "cutscene") {
      var c = event.code;
      if (event.repeat) return;
      if (c === "Escape") { if (cutscene) { cutscene.i = cutscene.def.panels.length - 1; finishCutscene(); } return; }
      if (c === "Enter" || c === "NumpadEnter" || c === "Space") { event.preventDefault && event.preventDefault(); cutsceneAdvance(); }
      return;
    }
    prevDown(event);
  };
  canvas.addEventListener("click", function (evt) {
    if (evt.button !== 0 || gameState !== "cutscene") return;
    cutsceneAdvance();
  });
});
