// =====================================================================
// WAR ROOM - STEP 24: VOICES
//   * Every fighter, boss and several enemies speak (Kokoro-82M lines in
//     assets/audio/voice, rendered offline - see tools/audio/make_voices.py).
//   * Cutscene panels are fully voiced.
//   * In rooms: ultimates, signatures, grenade throws, room clears, low
//     health, defeat, boss taunts / rage / death and enemy barks - each line
//     with a speech bubble that never sits on top of other text.
//   * One voice at a time (important lines interrupt barks), music ducks
//     under speech, barks are rate-limited.
//   * Options: Voices volume, Voices on/off, Speech bubbles on/off.
// =====================================================================

settings.volVoice = 0.9;
settings.muteVoice = false;
settings.subtitles = true;
(function () {
  try {
    var o = JSON.parse(localStorage.getItem("warroom_settings") || "null");
    if (!o) return;
    if (typeof o.volVoice === "number" && isFinite(o.volVoice)) settings.volVoice = Math.max(0, Math.min(1, o.volVoice));
    if (typeof o.muteVoice === "boolean") settings.muteVoice = o.muteVoice;
    if (typeof o.subtitles === "boolean") settings.subtitles = o.subtitles;
  } catch (e) {}
})();

// ---------------------------------------------------------------------
// voice bus
// ---------------------------------------------------------------------
function voiceBus() {
  sndInit();
  if (SND.mode !== "webaudio") return null;
  if (!SND.voiceBus) { SND.voiceBus = SND.ctx.createGain(); SND.voiceBus.connect(SND.master); }
  SND.voiceBus.gain.value = settings.muteVoice ? 0 : settings.volVoice;
  return SND.voiceBus;
}
var _s24_sndApplyVolumes = sndApplyVolumes;
sndApplyVolumes = function () {
  _s24_sndApplyVolumes();
  if (SND.voiceBus && SND.ctx) SND.voiceBus.gain.setTargetAtTime(settings.muteVoice ? 0 : settings.volVoice, SND.ctx.currentTime, 0.03);
};
function voiceOn() { return !settings.muteVoice && settings.volVoice > 0 && settings.volMaster > 0 && SND.mode !== "none"; }
function preloadVoice(id) { if (typeof VOICE_DUR !== "undefined" && VOICE_DUR[id] && voiceOn()) sndLoad("voice/" + id); }

// ---------------------------------------------------------------------
// the voice channel
// ---------------------------------------------------------------------
var VOX = { cur: null, queue: [], pending: [], lastBark: -1e9, barkAt: {}, lastLow: -1e9, wasLow: false, bubble: null };
var BOSS_VOICE = { rook: "rook", warden: "warden", drake: "drake", regent: "regent", dreadnought: "dread", golem: "golem", leviathan: "leviathan", dragon: "dragon", mimic: "mimic" };

function voicePriority(id) {
  if (/^cs_/.test(id)) return 4;
  if (/_(ult|lose|boss)\d$/.test(id) || /_(taunt|rage|die)$/.test(id)) return 3;
  if (/^bark_/.test(id)) return 1;
  return 2;
}
function voiceText(id) { return (typeof VOICE_LINES !== "undefined" && VOICE_LINES[id]) ? VOICE_LINES[id][1] : ""; }
function voiceSpeaker(id) {
  var who = (typeof VOICE_LINES !== "undefined" && VOICE_LINES[id]) ? VOICE_LINES[id][0] : "";
  for (var i = 0; i < CHARACTERS.length; i++) if (CHARACTERS[i].id === who) return { name: CHARACTERS[i].name, hero: true };
  for (var k in BOSS_VOICE) if (BOSS_VOICE[k] === who) return { name: ENEMY_TYPES[k].name, hero: false };
  return { name: "", hero: false };
}

function stopVoice() {
  var c = VOX.cur;
  VOX.cur = null;
  if (c && c.node) { try { c.node.stop(); } catch (e) {} }
}

function duckMusicFor(sec) {
  if (SND.mode !== "webaudio" || !SND.loopDuck) return;
  var t = SND.ctx.currentTime, d = SND.loopDuck.gain, base = sndPauseDuck(), low = base * 0.5;
  d.cancelScheduledValues(t); d.setValueAtTime(d.value, t);
  d.linearRampToValueAtTime(low, t + 0.1);
  d.setValueAtTime(low, t + sec);
  d.linearRampToValueAtTime(base, t + sec + 0.6);
}

function playVoiceFile(id, slot) {
  if (!voiceOn()) return;
  var key = "voice/" + id, asked = sndNow();
  var stale = function () { return VOX.cur !== slot || (!/^cs_/.test(id) && sndNow() - asked > 900); };
  if (SND.mode === "webaudio") {
    var go = function (ok) {
      if (!ok || stale() || !SND.buf[key] || SND.ctx.state !== "running") return;
      var src = SND.ctx.createBufferSource();
      src.buffer = SND.buf[key];
      src.connect(voiceBus());
      src.start(0);
      slot.node = src;
      slot.end = sndNow() + src.buffer.duration * 1000 + 200;
      duckMusicFor(src.buffer.duration);
    };
    if (SND.buf[key]) go(true); else sndLoad(key, go);
  } else if (SND.mode === "html") {
    var play = function (ok) {
      if (!ok || stale() || !SND.el[key]) return;
      var a = SND.el[key].cloneNode();
      a.volume = Math.max(0, Math.min(1, settings.volVoice * settings.volMaster));
      var pr = a.play(); if (pr && pr.catch) pr.catch(function () {});
      slot.node = { stop: function () { try { a.pause(); } catch (e) {} } };
    };
    if (SND.el[key]) play(true); else sndLoad(key, play);
  }
}

// say a line.  e = the speaking enemy (null = the player).  opts.queue: wait
// for the current line instead of being dropped.
function sayLine(id, e, opts) {
  opts = opts || {};
  if (typeof VOICE_DUR === "undefined" || !VOICE_DUR[id]) return false;
  if (gameMode === "tutorial" && !/^cs_/.test(id)) return false;
  var pr = voicePriority(id), now = sndNow(), bark = /^bark_/.test(id);
  if (bark && (now - VOX.lastBark < 5000 || now - (VOX.barkAt[id] || -1e9) < 14000)) return false;
  if (VOX.cur && VOX.cur.end > now) {
    if (opts.queue) { VOX.queue.push({ id: id, e: e, at: now }); return true; }
    if (pr <= VOX.cur.pr && !opts.force) return false;
    stopVoice();
  }
  if (bark) { VOX.lastBark = now; VOX.barkAt[id] = now; }
  var spk = voiceSpeaker(id);
  VOX.cur = { id: id, pr: pr, e: e || null, hero: !e, start: now, end: now + VOICE_DUR[id] * 1000 + 250, node: null,
              text: voiceText(id), speaker: spk.name, t: 0 };
  playVoiceFile(id, VOX.cur);
  return true;
}
function heroLine(kind, chance, opts) {
  if (chance !== undefined && Math.random() > chance) return false;
  var c = settings.character, ids = [];
  for (var i = 1; i <= 3; i++) if (VOICE_DUR[c + "_" + kind + i]) ids.push(c + "_" + kind + i);
  if (!ids.length) return false;
  return sayLine(ids[Math.floor(Math.random() * ids.length)], null, opts);
}
function bossLine(e, kind, opts) {
  var p = BOSS_VOICE[e.type];
  return p ? sayLine(p + "_" + kind, e, opts) : false;
}

// queue + delayed lines + low-health warning + boss taunts / rage
PRE_FRAME.push(function () {
  var now = sndNow();
  if (VOX.cur && VOX.cur.end <= now) VOX.cur = null;
  if (VOX.cur) VOX.cur.t++;
  if (!VOX.cur && VOX.queue.length) {
    var q = VOX.queue.shift();
    if (now - q.at < 5000 && (!q.e || !q.e.gone)) sayLine(q.id, q.e);
  }
  for (var i = VOX.pending.length - 1; i >= 0; i--) {
    if (now >= VOX.pending[i].at) { var p = VOX.pending.splice(i, 1)[0]; if (gameState === p.state) sayLine(p.id, null, p.opts); }
  }
  var inRoom = gameState === "encounter" && !paused;
  if (inRoom) {
    var low = playerHealth > 0 && playerHealth < maxHealth * 0.3;
    if (low && !VOX.wasLow && now - VOX.lastLow > 25000) { VOX.lastLow = now; heroLine("low"); }
    VOX.wasLow = low;
    for (var j = 0; j < enemies.length; j++) {
      var e = enemies[j];
      if (e.dead) continue;
      if (e.boss && BOSS_VOICE[e.type]) {
        if (!e.vTaunt && e.state !== "spawn" && e.state !== "intro" && e.type !== "mimic") { e.vTaunt = true; bossLine(e, "taunt"); }
        var selfRage = e.type === "golem" || e.type === "leviathan" || e.type === "dragon";
        if (!e.vRage && !selfRage && e.hp < e.maxHp * 0.5) { e.vRage = true; bossLine(e, "rage"); }
      } else if (e._vs === "spawn" && e.state !== "spawn") {
        if (e.type === "grunt" && Math.random() < 0.12) sayLine(Math.random() < 0.5 ? "bark_grunt1" : "bark_grunt2", e);
        else if (e.type === "hunter" && Math.random() < 0.2) sayLine("bark_hunter1", e);
      }
      e._vs = e.state;
    }
  }
  // cutscene panels
  if (gameState === "cutscene" && typeof cutscene !== "undefined" && cutscene) {
    var key = cutscene.id + "|" + cutscene.i;
    if (key !== VOX.csKey) {
      VOX.csKey = key;
      stopVoice();
      sayLine("cs_" + cutscene.id + "_" + cutscene.i, null, { force: true });
    }
  } else if (VOX.csKey) {
    VOX.csKey = null;
    if (VOX.cur && /^cs_/.test(VOX.cur.id)) stopVoice();
  }
});

// ---------------------------------------------------------------------
// triggers
// ---------------------------------------------------------------------
var _s24_startCutscene = startCutscene;
startCutscene = function (id, onDone, opts) {
  var def = CUTSCENES[id];
  if (def && def.panels) for (var i = 0; i < def.panels.length; i++) preloadVoice("cs_" + id + "_" + i);
  VOX.csKey = null;
  return _s24_startCutscene(id, onDone, opts);
};

var _s24_useUltimate = useUltimate;
useUltimate = function () {
  var before = ultCharge;
  var r = _s24_useUltimate.apply(this, arguments);
  if (before > 0 && ultCharge < before) heroLine("ult");
  return r;
};
var _s24_useSignature = useSignature;
useSignature = function () {
  var before = sigCd;
  var r = _s24_useSignature.apply(this, arguments);
  if (before <= 0 && sigCd > 0) heroLine("sig", 0.6);
  return r;
};
var _s24_goExitReady = goExitReady;
goExitReady = function () {
  var wasRoom = gameState === "encounter";
  _s24_goExitReady();
  if (wasRoom && encounterType === "trap" && gameMode !== "practice") heroLine("win", 0.6);
};
var _s24_killEnemy = killEnemy;
killEnemy = function (e, noDrop) {
  var was = !!(e && !e.dead);
  var r = _s24_killEnemy(e, noDrop);
  if (was && e.boss && BOSS_VOICE[e.type]) {
    stopVoice();
    bossLine(e, "die", { force: true });
    if (e.type !== "mimic") VOX.queue.push({ id: settings.character + "_boss1", e: null, at: sndNow() });
  }
  return r;
};
var _s24_startDeath = startDeath;
startDeath = function () {
  _s24_startDeath();
  stopVoice(); VOX.queue = [];
  heroLine("lose", undefined, { force: true });
};
var _s24_startEncounter = startEncounter;
startEncounter = function (type) {
  var first = roomStage === 1 && type !== "survival";
  _s24_startEncounter(type);
  // preload this fighter's lines and the boss's
  ["ult1", "ult2", "sig1", "sig2", "win1", "win2", "low1", "lose1", "boss1", "throw1", "start1"].forEach(function (k) { preloadVoice(settings.character + "_" + k); });
  if (type === "warroom") { var b = BOSS_VOICE[LEVELS[clampLevel() - 1].boss]; if (b) ["taunt", "rage", "die"].forEach(function (k) { preloadVoice(b + "_" + k); }); }
  if ((first && (gameMode === "campaign" || gameMode === "daily")) || type === "survival")
    VOX.pending.push({ id: settings.character + "_start1", at: sndNow() + 1400, state: "encounter" });
};
var _s24_enterVictoryHall = enterVictoryHall;
enterVictoryHall = function () { _s24_enterVictoryHall(); heroLine("win", undefined, { force: true }); };

// ---------------------------------------------------------------------
// SPEECH BUBBLE (never on top of other text)
// ---------------------------------------------------------------------
function bubbleObstacles() {
  var out = [];
  if (typeof floatTexts !== "undefined") for (var i = 0; i < floatTexts.length; i++) {
    var f = floatTexts[i], fy = f.y - f.t * 0.6;
    out.push({ x: f.x - f.w / 2 - 3, y: fy - f.h, w: f.w + 6, h: f.h + 6 });
  }
  if (gameMode === "practice" && typeof practice !== "undefined" && practice.panelRect) out.push(practice.panelRect);
  if (typeof hazards !== "undefined" && typeof drawHazardLabels === "function" && gameMode === "tutorial") {}
  return out;
}
function rectHit(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

function drawSpeechBubble() {
  var c = VOX.cur;
  if (!c || !settings.subtitles || !c.text || /^cs_/.test(c.id)) return;
  if (!(gameState === "encounter" || gameState === "exitReady" || gameState === "dying")) return;
  if (hudFx && hudFx.titleCard) return;
  var ax, ay;
  if (c.hero) { ax = playerCenterX(); ay = PlayerY - 6; }
  else {
    var e = c.e;
    if (!e || (e.dead && e.deathTimer > 30)) return;
    var big = e.def && e.def.custom ? 70 : (e.h || 30) * 0.8 * (e.def && e.def.scale || 1);
    ax = e.x; ay = e.y - big;
  }
  var age = sndNow() - c.start, left = c.end - sndNow();
  var a = Math.max(0, Math.min(1, age / 120, left / 200));
  if (a <= 0) return;
  ctx.save();
  ctx.font = ufont(11, 700);
  // wrap to at most 2 lines of 170px
  var words = c.text.split(" "), lines = [], line = "";
  for (var i = 0; i < words.length; i++) {
    var t = line ? line + " " + words[i] : words[i];
    if (ctx.measureText(t).width > 170 && line) { lines.push(line); line = words[i]; } else line = t;
  }
  if (line) lines.push(line);
  lines = lines.slice(0, 3);
  var tw = 0; for (var k = 0; k < lines.length; k++) tw = Math.max(tw, ctx.measureText(lines[k]).width);
  var nameH = c.speaker ? 11 : 0;
  var w = Math.max(tw, c.speaker ? ctx.measureText(c.speaker).width * 0.85 : 0) + 16, h = lines.length * 13 + 9 + nameH;
  // candidate spots: above, above-left, above-right, below; pick one without overlap
  var obs = bubbleObstacles(), best = null, bestScore = 1e9;
  var cands = [[ax - w / 2, ay - h - 12], [ax - w + 14, ay - h - 16], [ax - 14, ay - h - 16], [ax - w - 26, ay - h / 2 + 10], [ax + 26, ay - h / 2 + 10],
               [ax - w / 2, ay + 62], [ax - w / 2, ay - h - 46], [ax - w / 2, ay - h - 84]];
  for (var j = 0; j < cands.length; j++) {
    var r = { x: Math.max(8, Math.min(CANVAS_W - 8 - w, cands[j][0])), y: Math.max(100, Math.min(CANVAS_H - 86 - h, cands[j][1])), w: w, h: h };
    var score = j * 2 + (Math.abs(r.y - cands[j][1]) + Math.abs(r.x - cands[j][0])) * 0.05;
    for (var o = 0; o < obs.length; o++) if (rectHit(r, obs[o])) score += 100;
    if (score < bestScore) { bestScore = score; best = r; }
  }
  var bx = best.x, by = best.y;
  ctx.globalAlpha = a;
  ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 6;
  ctx.fillStyle = c.hero ? "rgba(246,244,236,0.96)" : "rgba(40,16,16,0.94)";
  roundRect(ctx, bx, by, w, h, 8); ctx.fill();
  ctx.shadowBlur = 0;
  // tail toward the speaker
  var tx = Math.max(bx + 10, Math.min(bx + w - 10, ax)), below = by > ay;
  ctx.beginPath();
  if (!below) { ctx.moveTo(tx - 6, by + h - 1); ctx.lineTo(tx + 6, by + h - 1); ctx.lineTo(Math.max(bx + 4, Math.min(bx + w - 4, ax)), Math.min(ay - 2, by + h + 9)); }
  else { ctx.moveTo(tx - 6, by + 1); ctx.lineTo(tx + 6, by + 1); ctx.lineTo(Math.max(bx + 4, Math.min(bx + w - 4, ax)), Math.max(ay + 2, by - 9)); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = c.hero ? "rgba(0,0,0,0.25)" : "#ff8a7a"; ctx.lineWidth = 1; roundRect(ctx, bx, by, w, h, 8); ctx.stroke();
  ctx.textAlign = "left";
  if (c.speaker) {
    ctx.font = ufont(8.5, 800); ctx.fillStyle = c.hero ? "#7a5a12" : "#ff9a8a";
    ctx.fillText(c.speaker.toUpperCase(), bx + 8, by + 11);
  }
  ctx.font = ufont(11, 700); ctx.fillStyle = c.hero ? "#1a1c22" : "#ffe8e0";
  for (var m = 0; m < lines.length; m++) ctx.fillText(lines[m], bx + 8, by + 13 + nameH + m * 13);
  ctx.restore();
  VOX.bubble = best;
}
var _s24_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () {
  VOX.bubble = null;
  drawSpeechBubble();
  return _s24_drawPlayerHUD.apply(this, arguments);
};
// new floating numbers dodge the bubble too
var _s24_floatText = floatText;
floatText = function (x, y, text, col, size) {
  var b = VOX.bubble;
  if (b && x > b.x - 30 && x < b.x + b.w + 30 && y > b.y - 8 && y < b.y + b.h + 16) y = b.y + b.h + 16;
  return _s24_floatText(x, y, text, col, size);
};

// ---------------------------------------------------------------------
// OPTIONS: re-laid out with voice controls (and nothing overlapping)
// ---------------------------------------------------------------------
drawOptionsPage = function () {
  titleText("OPTIONS", CANVAS_W / 2, 34, 28, { blur: 12 });
  drawBackButton();
  drawPanel(20, 48, 290, 222, 12);
  labelText("AUDIO", 36, 68, 13, TH().accent, "left");
  drawSlider("vm", "Master volume", 40, 94, 250, settings.volMaster, setVol("volMaster"));
  drawSlider("vmu", "Music", 40, 128, 250, settings.volMusic, setVol("volMusic"));
  drawSlider("vs", "Sound effects", 40, 162, 250, settings.volSfx, setVol("volSfx"));
  drawSlider("vv", "Voices", 40, 196, 250, settings.volVoice, setVol("volVoice"));
  drawToggle("Music", 34, 210, 124, !settings.muteMusic, function () { settings.muteMusic = !settings.muteMusic; sndApplyVolumes(); saveSettings(); });
  drawToggle("Effects", 168, 210, 124, !settings.muteSfx, function () { settings.muteSfx = !settings.muteSfx; sndApplyVolumes(); saveSettings(); });
  drawToggle("Voices", 34, 238, 124, !settings.muteVoice, function () { settings.muteVoice = !settings.muteVoice; if (settings.muteVoice) stopVoice(); sndApplyVolumes(); saveSettings(); });
  drawToggle("Speech bubbles", 168, 238, 124, settings.subtitles, function () { settings.subtitles = !settings.subtitles; saveSettings(); });
  drawPanel(320, 48, 300, 222, 12);
  labelText("GAME & DISPLAY", 336, 68, 13, TH().accent, "left");
  drawToggle("Cutscenes", 336, 80, 130, settings.cutscenes, function () { settings.cutscenes = !settings.cutscenes; saveSettings(); });
  drawToggle("Damage numbers", 474, 80, 130, settings.dmgNumbers, function () { settings.dmgNumbers = !settings.dmgNumbers; saveSettings(); });
  drawToggle("Screen shake", 336, 112, 130, settings.screenShake, function () { settings.screenShake = !settings.screenShake; saveSettings(); });
  drawMenuButton(document.fullscreenElement ? "Exit fullscreen (F11)" : "Fullscreen (F11)", 474, 112, 130, 24, toggleFullscreen, "rgba(50,54,66,0.95)", "#c8ccd4");
  labelText("MOUSE", 336, 158, 11, "#9aa0ac", "left");
  drawMenuButton(settings.leftClickAttacks ? "Left click attacks • right click moves" : "Left click moves • right click attacks",
                 336, 166, 268, 26, toggleLeftClickMode, "rgba(36,60,90,0.95)", "#56ccf2");
  var pd = (typeof padConnected === "function" && padConnected());
  labelText("CONTROLLER: " + (pd ? "connected" : "not detected (press any button on it)"), 336, 212, 11, pd ? "#6fcf97" : "#8a909c", "left");
  if (currentAccount && typeof logoutAccount === "function") drawMenuButton("Sign out (" + currentAccount + ")", 336, 228, 268, 22, logoutAccount, "rgba(80,36,36,0.95)", "#ff8a7a");
  drawPanel(20, 278, 600, 192, 12);
  labelText("CONTROLS", 36, 298, 13, TH().accent, "left");
  var lines = [
    ["Move", "WASD / arrows  •  hold the move mouse button", "Left stick"],
    ["Aim / attack", "mouse  •  click or Space", "Right stick  •  RT"],
    ["Sprint", "hold Shift", "LT"],
    ["Weapons / reload", "1 / 2 / 3 or wheel  •  R", "Y  •  X"],
    ["Gadget quick throw", "G", "B"],
    ["Signature / ultimate", "E  •  Q  (Tab swaps ultimate)", "LB  •  RB  (Back swaps)"],
    ["Doors", "walk through them (W / click in the hallway)", "A"],
    ["Pause / Book", "Esc or P  •  B", "Start  •  Back"]
  ];
  labelText("KEYBOARD + MOUSE", 200, 298, 10, "#8a909c", "left");
  labelText("CONTROLLER", 470, 298, 10, "#8a909c", "left");
  for (var i = 0; i < lines.length; i++) {
    var ly = 318 + i * 18;
    labelText(lines[i][0], 36, ly, 12, "#f0f0f0", "left");
    labelText(lines[i][1], 200, ly, 12, "#b8bcc8", "left", 600);
    labelText(lines[i][2], 470, ly, 12, "#b8bcc8", "left", 600);
  }
  labelText("F toggles fullscreen at any time.", 320, 462, 10, "#6b7280");
};
