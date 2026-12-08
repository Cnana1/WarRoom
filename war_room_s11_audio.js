// =====================================================================
// WAR ROOM - STEP 11: SOUND + MUSIC
//   * every sound is an original procedural render (tools/audio/*.py):
//     assets/audio/sfx/<name>.mp3 and assets/audio/music/<name>.mp3
//   * Web Audio when available (gapless loops, panning, pitch variation),
//     plain <audio> elements as a fallback (e.g. when opened from file://)
//   * music follows the game: menu theme, one theme per level, one boss
//     theme per level, survival, training and the ghost realm, plus stingers
//   * sound effects are driven by an observer that watches the game state
//     each tick (new bullets, hits, deaths, enemy wind-ups, shots, hazards,
//     pickups ...) so the gameplay code does not need to know about audio
//   * Options: master / music / effects sliders + music / effects mute
// =====================================================================

// frame hooks shared by steps 11-17: the last module runs
//   PRE_FRAME -> the whole Tick chain -> STATE_HANDLERS[gameState] -> POST_FRAME
var PRE_FRAME = [], POST_FRAME = [], STATE_HANDLERS = {};

settings.volMaster = 0.8;
settings.volMusic = 0.55;
settings.volSfx = 0.85;
settings.muteMusic = false;
settings.muteSfx = false;

var _s11_loadSettings = loadSettings;
loadSettings = function () {
  _s11_loadSettings();
  try {
    var o = JSON.parse(localStorage.getItem("warroom_settings") || "null");
    if (o) {
      ["volMaster", "volMusic", "volSfx"].forEach(function (k) {
        if (typeof o[k] === "number" && isFinite(o[k])) settings[k] = Math.max(0, Math.min(1, o[k]));
      });
      ["muteMusic", "muteSfx"].forEach(function (k) { if (typeof o[k] === "boolean") settings[k] = o[k]; });
    }
  } catch (e) {}
  sndApplyVolumes();
};

// per-sound tuning: relative volume, minimum gap (ms) and max overlapping voices
var SFX_VOL = {
  ui_hover: 0.35, ui_slider: 0.4, type_blip: 0.25, orb: 0.45, enemy_hit: 0.55, bullet_hit: 0.5,
  step_stone1: 0.35, step_stone2: 0.35, step_stone3: 0.35, step_wet1: 0.4, step_wet2: 0.4, step_wet3: 0.4,
  step_gravel1: 0.35, step_gravel2: 0.35, step_gravel3: 0.35, step_snow1: 0.45, step_snow2: 0.45, step_snow3: 0.45,
  step_metal1: 0.3, step_metal2: 0.3, step_metal3: 0.3, ship_thrust: 0.35, heartbeat: 0.7, radar_ping: 0.35,
  gun_soldier: 0.55, gun_ranger: 0.55, gun_phantom: 0.5, gun_crimson: 0.6, gun_arctic: 0.5, gun_engineer: 0.55,
  laser_player: 0.45, enemy_shoot: 0.45, hz_ice: 0.5, hz_poison: 0.5, hz_fire: 0.5, card_hover: 0.5,
  explosion: 0.8, explosion_small: 0.65, shot_laser: 0.45, frost_beam: 0.6, breath_fire: 0.7, heal_beam: 0.5
};
var SFX_GAP = {
  enemy_hit: 55, bullet_hit: 50, orb: 45, ui_hover: 60, type_blip: 40, enemy_die: 60, shot_laser: 70, enemy_shoot: 70,
  spit: 70, shot_rock: 80, shot_fire: 80, shot_arrow: 70, shot_ice: 70, shot_poison: 80, missile: 120, hz_ice: 300,
  hz_poison: 200, hz_fire: 200, explosion: 90, explosion_small: 70, satellite_hit: 300, burn: 600, poisoned: 900, frozen: 600,
  enemy_hit_shield: 80, grunt_swing: 60, telegraph: 120, door_locked: 600, hurt: 90, hurt_armor: 90
};
var SFX_MAXV = { enemy_hit: 3, orb: 3, enemy_shoot: 4, shot_laser: 4, explosion: 3, explosion_small: 3 };

var SND = {
  ctx: null, master: null, music: null, loopDuck: null, sfx: null, mode: "none",
  buf: {}, el: {}, loading: {}, failed: {}, lastPlay: {}, voices: {},
  cur: null, curName: null, unlocked: false, loops: {}, htmlMusic: null
};

function sndNow() { return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now(); }

function sndInit() {
  if (SND.mode !== "none") return;
  var AC = (typeof window !== "undefined") && (window.AudioContext || window.webkitAudioContext);
  if (AC) {
    try {
      SND.ctx = new AC();
      SND.master = SND.ctx.createGain(); SND.master.connect(SND.ctx.destination);
      SND.music = SND.ctx.createGain(); SND.music.connect(SND.master);
      SND.loopDuck = SND.ctx.createGain(); SND.loopDuck.connect(SND.music);
      SND.sfx = SND.ctx.createGain(); SND.sfx.connect(SND.master);
      SND.mode = "webaudio";
    } catch (e) { SND.ctx = null; }
  }
  if (!SND.ctx && typeof Audio !== "undefined") SND.mode = "html";
  sndApplyVolumes();
}

function sndApplyVolumes() {
  var m = settings.volMaster, mu = settings.muteMusic ? 0 : settings.volMusic, sf = settings.muteSfx ? 0 : settings.volSfx;
  if (SND.mode === "webaudio") {
    var t = SND.ctx.currentTime;
    SND.master.gain.setTargetAtTime(m, t, 0.03);
    SND.music.gain.setTargetAtTime(mu, t, 0.03);
    SND.sfx.gain.setTargetAtTime(sf, t, 0.03);
  } else if (SND.mode === "html" && SND.htmlMusic) {
    SND.htmlMusic.el.volume = Math.max(0, Math.min(1, m * mu * SND.htmlMusic.fade * SND.htmlMusic.duck));
  }
}

function sndUnlock() {
  sndInit();
  if (SND.mode === "webaudio" && SND.ctx.state !== "running") { try { SND.ctx.resume(); } catch (e) {} }
  SND.unlocked = true;
}

if (typeof window !== "undefined" && window.addEventListener) {
  ["pointerdown", "keydown", "touchstart", "mousedown"].forEach(function (ev) {
    window.addEventListener(ev, function () { sndUnlock(); }, true);
  });
}

function sndUrl(key) { return "assets/audio/" + key + ".mp3"; }

function decodeBuf(ab) {
  return new Promise(function (res, rej) {
    var p = SND.ctx.decodeAudioData(ab, res, rej);
    if (p && p.then) p.then(res, rej);
  });
}

// key = "sfx/<name>" or "music/<name>";  cb(ok)
function sndLoad(key, cb) {
  sndInit();
  if (SND.buf[key] || SND.el[key]) { if (cb) cb(true); return; }
  if (SND.failed[key]) { if (cb) cb(false); return; }
  if (SND.loading[key]) { if (cb) SND.loading[key].push(cb); return; }
  SND.loading[key] = cb ? [cb] : [];
  function done(ok) {
    var l = SND.loading[key] || [];
    delete SND.loading[key];
    if (!ok) SND.failed[key] = true;
    for (var i = 0; i < l.length; i++) { try { l[i](ok); } catch (e) {} }
  }
  function html() {
    if (typeof Audio === "undefined") { done(false); return; }
    var a = new Audio();
    var fired = false;
    function fin(ok) { if (fired) return; fired = true; if (ok) SND.el[key] = a; done(ok); }
    a.preload = "auto";
    a.addEventListener("canplaythrough", function () { fin(true); });
    a.addEventListener("error", function () { fin(false); });
    a.src = sndUrl(key);
    setTimeout(function () { if (!fired) { SND.el[key] = a; fin(true); } }, 5000);
    try { a.load(); } catch (e) {}
  }
  var fileProto = (typeof location !== "undefined" && location.protocol === "file:");
  if (SND.mode === "webaudio" && typeof fetch === "function" && !fileProto) {
    fetch(sndUrl(key)).then(function (r) { if (!r.ok) throw new Error("status"); return r.arrayBuffer(); })
      .then(decodeBuf).then(function (b) { SND.buf[key] = b; done(true); })
      .catch(function () { html(); });
  } else if (SND.mode === "webaudio" || SND.mode === "html") {
    html();
  } else done(false);
}

function sfxVolumeFor(name, v) { return (v === undefined ? 1 : v) * (SFX_VOL[name] !== undefined ? SFX_VOL[name] : 0.8); }

// play a sound effect.  o: { vol, rate, vary, pan, gap, x }
function playSfx(name, o) {
  o = o || {};
  if (SND.mode === "none") sndInit();
  if (settings.muteSfx || settings.volSfx <= 0 || settings.volMaster <= 0 || SND.mode === "none") return null;
  var now = sndNow(), gap = o.gap !== undefined ? o.gap : (SFX_GAP[name] || 30);
  if (SND.lastPlay[name] && now - SND.lastPlay[name] < gap) return null;
  var key = "sfx/" + name;
  var vol = sfxVolumeFor(name, o.vol);
  var rate = o.rate || 1;
  if (o.vary) rate *= 1 + (Math.random() * 2 - 1) * o.vary;
  var pan = o.pan !== undefined ? o.pan : (o.x !== undefined ? Math.max(-0.8, Math.min(0.8, (o.x - 320) / 380)) : 0);
  if (SND.mode === "webaudio") {
    var b = SND.buf[key];
    if (!b) { sndLoad(key); return null; }
    if (SND.ctx.state !== "running") return null;
    SND.lastPlay[name] = now;
    var src = SND.ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = rate;
    var g = SND.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    var out = g;
    if (pan && SND.ctx.createStereoPanner) { var p = SND.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    out.connect(SND.sfx);
    var list = SND.voices[name] || (SND.voices[name] = []);
    list.push(src);
    if (list.length > (SFX_MAXV[name] || 5)) { var old = list.shift(); try { old.stop(); } catch (e) {} }
    src.onended = function () { var i = list.indexOf(src); if (i >= 0) list.splice(i, 1); };
    src.start(0);
    return { src: src, gain: g };
  }
  var base = SND.el[key];
  if (!base) { sndLoad(key); return null; }
  SND.lastPlay[name] = now;
  try {
    var a = base.cloneNode();
    a.volume = Math.max(0, Math.min(1, vol * settings.volSfx * settings.volMaster));
    try { a.playbackRate = rate; a.preservesPitch = false; } catch (e) {}
    var pr = a.play();
    if (pr && pr.catch) pr.catch(function () {});
    return { el: a };
  } catch (e) { return null; }
}

// looping effect (ship engine).  returns nothing; stopLoop(name) ends it.
function startLoop(name, vol) {
  if (SND.loops[name] || settings.muteSfx) return;
  var key = "sfx/" + name;
  if (SND.mode === "webaudio") {
    var b = SND.buf[key];
    if (!b) { sndLoad(key); return; }
    if (SND.ctx.state !== "running") return;
    var src = SND.ctx.createBufferSource(); src.buffer = b; src.loop = true;
    var g = SND.ctx.createGain(); g.gain.setValueAtTime(0, SND.ctx.currentTime);
    g.gain.linearRampToValueAtTime(sfxVolumeFor(name, vol), SND.ctx.currentTime + 0.15);
    src.connect(g); g.connect(SND.sfx); src.start(0);
    SND.loops[name] = { src: src, g: g };
  } else if (SND.mode === "html" && SND.el[key]) {
    var a = SND.el[key].cloneNode(); a.loop = true;
    a.volume = Math.max(0, Math.min(1, sfxVolumeFor(name, vol) * settings.volSfx * settings.volMaster));
    var pr = a.play(); if (pr && pr.catch) pr.catch(function () {});
    SND.loops[name] = { el: a };
  } else sndLoad(key);
}

function stopLoop(name) {
  var l = SND.loops[name];
  if (!l) return;
  delete SND.loops[name];
  if (l.src) {
    var t = SND.ctx.currentTime;
    l.g.gain.cancelScheduledValues(t); l.g.gain.setValueAtTime(l.g.gain.value, t); l.g.gain.linearRampToValueAtTime(0, t + 0.2);
    try { l.src.stop(t + 0.25); } catch (e) {}
  } else if (l.el) { try { l.el.pause(); } catch (e) {} }
}

function stopAllLoops() { for (var k in SND.loops) stopLoop(k); }

// ---------------------------------------------------------------------
// music
// ---------------------------------------------------------------------
function musicMeta(name) { return (typeof AUDIO_MUSIC !== "undefined" && AUDIO_MUSIC[name]) || null; }

function fadeOutNode(cur, sec) {
  if (!cur) return;
  if (cur.src) {
    var t = SND.ctx.currentTime;
    cur.g.gain.cancelScheduledValues(t);
    cur.g.gain.setValueAtTime(cur.g.gain.value, t);
    cur.g.gain.linearRampToValueAtTime(0, t + sec);
    try { cur.src.stop(t + sec + 0.05); } catch (e) {}
  }
}

function startMusicNode(name, fade) {
  var b = SND.buf["music/" + name], meta = musicMeta(name);
  if (!b || !meta) return;
  var src = SND.ctx.createBufferSource();
  src.buffer = b;
  src.loop = true;
  src.loopStart = meta.loopStart;
  src.loopEnd = Math.min(meta.loopEnd, b.duration);
  var g = SND.ctx.createGain();
  var t = SND.ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(1, t + Math.max(0.05, fade));
  src.connect(g); g.connect(SND.loopDuck);
  src.start(0, meta.loopStart);
  SND.cur = { src: src, g: g, name: name };
}

function playMusic(name, fade) {
  if (SND.curName === name) return;
  SND.curName = name;
  fade = fade === undefined ? 1.4 : fade;
  if (SND.mode === "none") sndInit();
  if (SND.mode === "webaudio") {
    fadeOutNode(SND.cur, fade);
    SND.cur = null;
    if (!name || !musicMeta(name)) return;
    if (SND.buf["music/" + name]) startMusicNode(name, fade);
    else sndLoad("music/" + name, function (ok) {
      if (ok && SND.curName === name && !SND.cur) startMusicNode(name, 0.8);
    });
    return;
  }
  if (SND.mode === "html") {
    var old = SND.htmlMusic;
    if (old) { try { old.el.pause(); } catch (e) {} }
    SND.htmlMusic = null;
    if (!name || !musicMeta(name)) return;
    var start = function () {
      if (SND.curName !== name || !SND.el["music/" + name]) return;
      var a = SND.el["music/" + name];
      a.loop = true;
      try { a.currentTime = musicMeta(name).loopStart || 0; } catch (e) {}
      SND.htmlMusic = { el: a, fade: 1, duck: 1, name: name };
      sndApplyVolumes();
      var pr = a.play(); if (pr && pr.catch) pr.catch(function () {});
    };
    if (SND.el["music/" + name]) start(); else sndLoad("music/" + name, start);
  }
}

function playSting(name, duckTo, duckSec) {
  if (settings.muteMusic || SND.mode === "none") return;
  var key = "music/" + name;
  duckTo = duckTo === undefined ? 0.25 : duckTo;
  duckSec = duckSec || 3.0;
  if (SND.mode === "webaudio") {
    var go = function () {
      if (!SND.buf[key] || SND.ctx.state !== "running") return;
      var src = SND.ctx.createBufferSource(); src.buffer = SND.buf[key];
      var g = SND.ctx.createGain(); g.gain.value = 0.9;
      src.connect(g); g.connect(SND.music); src.start(0);
      var t = SND.ctx.currentTime, d = SND.loopDuck.gain;
      d.cancelScheduledValues(t); d.setValueAtTime(d.value, t);
      d.linearRampToValueAtTime(duckTo, t + 0.12);
      d.setValueAtTime(duckTo, t + duckSec);
      d.linearRampToValueAtTime(sndPauseDuck(), t + duckSec + 1.2);
    };
    if (SND.buf[key]) go(); else sndLoad(key, go);
  } else if (SND.mode === "html") {
    var play = function () {
      if (!SND.el[key]) return;
      var a = SND.el[key].cloneNode();
      a.volume = Math.max(0, Math.min(1, 0.9 * settings.volMusic * settings.volMaster));
      var pr = a.play(); if (pr && pr.catch) pr.catch(function () {});
      if (SND.htmlMusic) {
        SND.htmlMusic.duck = duckTo; sndApplyVolumes();
        setTimeout(function () { if (SND.htmlMusic) { SND.htmlMusic.duck = 1; sndApplyVolumes(); } }, duckSec * 1000);
      }
    };
    if (SND.el[key]) play(); else sndLoad(key, play);
  }
}

function sndPauseDuck() { return (gameState === "menu" && paused) ? 0.45 : 1; }

var _sndDuckState = 1;
function sndUpdateDuck() {
  var want = sndPauseDuck();
  if (want === _sndDuckState) return;
  _sndDuckState = want;
  if (SND.mode === "webaudio") SND.loopDuck.gain.setTargetAtTime(want, SND.ctx.currentTime, 0.15);
  else if (SND.htmlMusic) { SND.htmlMusic.duck = want; sndApplyVolumes(); }
}

function bossAlive() {
  for (var i = 0; i < enemies.length; i++) if (enemies[i].boss && !enemies[i].dead) return true;
  return false;
}

var CUTSCENE_MUSIC = { boss_rook: "level1", boss_warden: "level2", boss_drake: "level3", boss_regent: "level4", boss_dread: "level5" };

// which loop should be playing right now (null = keep whatever plays)
function desiredMusic() {
  var gs = gameState;
  if (gs === "loading") return null;
  if (gs === "auth") return "menu";
  if (gs === "menu") return paused ? null : "menu";
  if (gs === "cutscene") return (cutscene && CUTSCENE_MUSIC[cutscene.id]) || "menu";
  if (gs === "ghost" || gs === "ghostFade") return "ghost";
  if (gs === "dying") return null;
  if (gs === "gameComplete") return "menu";
  if (gameMode === "tutorial") return "training";
  if (gameMode === "practice") {
    if (gs === "encounter" && bossAlive()) return "boss" + Math.min(level, LEVELS_TOTAL);
    return "training";
  }
  if (gameMode === "survival") return "survival";
  var lv = Math.max(1, Math.min(level, LEVELS_TOTAL));
  if (gs === "encounter" && encounterType === "warroom" && bossAlive()) return "boss" + lv;
  return "level" + lv;
}

// ---------------------------------------------------------------------
// footsteps / terrain
// ---------------------------------------------------------------------
function terrainKind() {
  if (gameMode === "survival" || gameMode === "tutorial") return "stone";
  var lv = Math.max(1, Math.min(level, LEVELS_TOTAL));
  return ["stone", "wet", "gravel", "snow", "metal"][lv - 1] || "stone";
}

// ---------------------------------------------------------------------
// OBSERVER: compares the game with last tick and plays what changed
// ---------------------------------------------------------------------
var sndObs = { st: null, hp: null, armor: null, reserve: null, mag: null, slot: null, atk: 0, reload: 0, xp: 0, rank: 0,
               ultReady: false, ultFx: null, sigCd: 0, poison: 0, burn: 0, slow: 0, keyFound: false, waveIdx: -1, survWave: 0,
               satHp: null, toasts: 0, typed: 0, panel: -1, cutId: null, step: 0, heart: 0, orbCombo: 0, orbT: 0, radarT: 0,
               alarmT: 0, encounterId: 0 };

var STATE_SFX = {
  // [ai or type, state] -> sound
  "charger:cwind": "screech", "brute:cwind": "brute_charge", "crawler:cwind": "screech",
  "any:windup": "grunt_swing", "rook:telegraph": "telegraph", "rook:dash": "dash", "rook:swing": "grunt_swing",
  "bloater:fuse": "bloater_fuse", "mender:cast": "heal_beam",
  "warden:slamwind": "telegraph", "warden:slamrec": "boss_slam", "warden:summon": "summon",
  "drake:bwind": "telegraph", "drake:breath": "breath_fire", "drake:rwind": "telegraph", "drake:cwind": "brute_charge", "drake:cdash": "dash",
  "regent:spikewind": "telegraph", "regent:beamwind": "telegraph", "regent:beam": "frost_beam", "regent:summon": "summon",
  "dread:beamwind": "alarm", "dread:beam": "frost_beam", "dread:summon": "summon"
};
var BOSS_ROAR = { rook: "roar_rook", warden: "roar_warden", drake: "roar_drake", regent: "roar_regent", dreadnought: "horn_dread" };
var SHOT_SFX = { rock: "shot_rock", fire: "shot_fire", arrow: "shot_arrow", ice: "shot_ice", poison: "shot_poison", laser: "shot_laser", missile: "missile", orb: "spit" };

function stateSfx(e, st) {
  var ai = e.def.ai || e.type;
  return STATE_SFX[e.type + ":" + st] || STATE_SFX[ai + ":" + st] || STATE_SFX["any:" + st] || null;
}

function sndObserve() {
  var o = sndObs, gs = gameState;
  // ----- state transitions
  if (gs !== o.st) {
    if (gs === "tally") playSting("sting_victory", 0.2, 3.2);
    else if (gs === "upgrade" || gs === "ultPick") playSfx("whoosh");
    else if (gs === "dying") { playSfx("death_player"); playSting("sting_defeat", 0.15, 4); }
    else if (gs === "revealing") playSfx("door_reveal");
    if (o.st === "encounter" || o.st === "exitReady") { stopLoop("ship_thrust"); }
    o.st = gs;
  }
  var desired = desiredMusic();
  if (desired) playMusic(desired);
  sndUpdateDuck();

  var inRoom = (gs === "encounter" || gs === "exitReady");
  // ----- player vitals
  if (o.hp !== null && inRoom) {
    if (playerHealth < o.hp - 0.01) playSfx("hurt", { vary: 0.08 });
    else if (playerArmor < o.armor) playSfx("hurt_armor", { vary: 0.06 });
    if (playerHealth > o.hp + 0.5) playSfx("heal");
    if (playerArmor > o.armor + 0.5) playSfx("pickup_armor");
    if (ammo.pistol.reserve > o.reserve) playSfx("pickup_ammo");
  }
  o.hp = playerHealth; o.armor = playerArmor; o.reserve = ammo.pistol.reserve;

  if (inRoom || gs === "dying") {
    var ch = settings.character, space = (typeof isSpace === "function") && isSpace();
    // bullets fired this tick
    var fired = 0;
    for (var i = 0; i < bullets.length; i++) if (!bullets[i]._s) { bullets[i]._s = 1; fired++; }
    if (fired) playSfx(space ? "laser_player" : "gun_" + ch, { vary: 0.05, gap: 40, vol: fired > 2 ? 1.1 : 1 });
    // blade swing
    if (attackAnimTimer > o.atk) playSfx(space ? "laser_player" : "blade_" + ch, { vary: 0.08, gap: 60 });
    o.atk = attackAnimTimer;
    // reload
    if (reloadTimer > 0 && o.reload === 0) playSfx("reload");
    if (reloadTimer === 0 && o.reload > 0 && ammo.pistol.mag > o.mag) playSfx("reload_done");
    o.reload = reloadTimer; o.mag = ammo.pistol.mag;
    if (o.slot !== null && currentSlot !== o.slot) playSfx("weapon_switch");
    o.slot = currentSlot;

    // enemies: hits, deaths, state changes, boss intro
    var pcx = playerCenterX(), pcy = playerCenterY();
    for (var j = 0; j < enemies.length; j++) {
      var e = enemies[j];
      if (e._hp === undefined) { e._hp = e.hp; e._st = e.state; e._dead = e.dead; continue; }
      if (e.dead && !e._dead) {
        if (e.type === "dreadnought") playSfx("explosion", { vol: 1.2 });
        else if (e.def.ship) playSfx("drone_die", { x: e.x, vary: 0.1 });
        else playSfx(e.boss ? "enemy_die_big" : "enemy_die", { x: e.x, vary: 0.12 });
      } else if (!e.dead && e.hp < e._hp - 0.01) {
        var shield = e.def.shield && Math.abs(angleDiff(Math.atan2(pcy - e.y, pcx - e.x), e.face || 0)) < e.def.shield.arc;
        if (shield) playSfx("enemy_hit_shield", { x: e.x, vary: 0.08 });
        else playSfx(attackAnimTimer > 0 && !space ? "blade_hit" : "enemy_hit", { x: e.x, vary: 0.12 });
      }
      if (!e.dead && e.state !== e._st) {
        if (e.state === "intro" && e.boss) {
          if (BOSS_ROAR[e.type]) playSfx(BOSS_ROAR[e.type], { vol: 1.1 });
          playSting("sting_boss", 0.3, 2.5);
        } else {
          var sname = stateSfx(e, e.state);
          if (sname) playSfx(sname, { x: e.x, vary: 0.06 });
        }
      }
      e._hp = e.hp; e._st = e.state; e._dead = e.dead;
    }
    // enemy shots
    for (var k = 0; k < enemyShots.length; k++) {
      var s = enemyShots[k];
      if (s._s) continue;
      s._s = 1;
      playSfx(SHOT_SFX[s.kind] || (s.kind ? "enemy_shoot" : "spit"), { x: s.x, vary: 0.08 });
    }
    // hazards / explosions
    if (typeof hazards !== "undefined") for (var h = 0; h < hazards.length; h++) {
      var hz = hazards[h];
      if (!hz._s) { hz._s = 1; hz._w = hz.warn > 0; if (!hz._w) playSfx("hz_" + hz.type, { x: hz.x, vary: 0.1 }); }
      else if (hz._w && hz.warn <= 0) { hz._w = false; playSfx("hz_" + hz.type, { x: hz.x, vary: 0.1 }); }
    }
    if (typeof explosions !== "undefined") for (var x = 0; x < explosions.length; x++) {
      var ex = explosions[x];
      if (ex._s) continue;
      ex._s = 1;
      playSfx((ex.size || 64) >= 100 ? "explosion" : "explosion_small", { x: ex.x, vary: 0.1 });
    }
    // XP orbs (rising pitch while you chain them)
    var gained = levelXp - o.xp;
    if (gained > 0.001 && inRoom) {
      o.orbCombo = o.orbT > 0 ? o.orbCombo + 1 : 0;
      o.orbT = 18;
      playSfx("orb", { rate: 1 + Math.min(12, o.orbCombo) * 0.045 });
    }
    if (o.orbT > 0) o.orbT--;
    // statuses
    if (typeof poisonT !== "undefined") {
      if (poisonT > 0 && o.poison === 0) playSfx("poisoned");
      if (burnT > 0 && o.burn === 0) playSfx("burn");
      if (slowTimer > 0 && o.slow === 0) playSfx("frozen");
      o.poison = poisonT; o.burn = burnT; o.slow = slowTimer;
    }
    // ultimate + signature
    if (typeof ultReady === "function") {
      var ur = ultReady();
      if (ur && !o.ultReady) playSfx("ult_ready");
      o.ultReady = ur;
      if (ultFx && ultFx !== o.ultFx) playSfx(ultFx.type === "freeze" ? "ult_freeze" : "ult_inferno");
      o.ultFx = ultFx;
      if (sigCd > o.sigCd + 5) playSfx("sig_" + ch);
      o.sigCd = sigCd;
    }
    // key + radar
    if (typeof roomKey !== "undefined" && roomKey) {
      if (roomKey.found && !o.keyFound) playSfx("key_pickup");
      o.keyFound = roomKey.found;
      if (!roomKey.found && gs === "encounter" && typeof keyWarmth === "function") {
        var w = keyWarmth();
        if (--o.radarT <= 0) {
          o.radarT = Math.round(52 - 40 * w);
          playSfx("radar_ping", { rate: 0.8 + 0.6 * w, vol: 0.5 + 0.6 * w });
        }
      }
    } else o.keyFound = false;
    // waves
    if (encounterType === "trap" && wave.index > o.waveIdx && wave.index >= 0) playSfx("wave_start");
    o.waveIdx = wave.index;
    if (gameMode === "survival" && survival && survival.wave > o.survWave) playSfx("wave_start");
    if (gameMode === "survival" && survival) o.survWave = survival.wave;
    // satellite
    if (typeof satellite !== "undefined" && satellite) {
      if (o.satHp !== null && satellite.hp < o.satHp) playSfx("satellite_hit", { x: satellite.x });
      if (satellite.hp < satellite.maxHp * 0.3 && --o.alarmT <= 0) { o.alarmT = 70; playSfx("alarm", { vol: 0.6 }); }
      o.satHp = satellite.hp;
    } else o.satHp = null;
    // footsteps / engine
    if (space) {
      if (playerMoving && !playerDead) startLoop("ship_thrust"); else stopLoop("ship_thrust");
    } else if (playerMoving && !playerDead) {
      o.step += playerSprinting ? 1.45 : 1;
      if (o.step >= 6) {
        o.step = 0;
        playSfx("step_" + terrainKind() + (1 + Math.floor(Math.random() * 3)), { vary: 0.07, gap: 80 });
      }
    }
    // low health heartbeat
    if (gs === "encounter" && !playerDead && playerHealth > 0 && playerHealth < maxHealth * 0.3) {
      if (--o.heart <= 0) { o.heart = playerHealth < maxHealth * 0.15 ? 13 : 20; playSfx("heartbeat"); }
    }
  } else {
    stopLoop("ship_thrust");
    o.atk = attackAnimTimer; o.reload = reloadTimer; o.slot = currentSlot;
  }
  o.xp = levelXp;
  // rank up (anywhere)
  var rk = rankInfo(xp + levelXp).rank;
  if (rk > o.rank && o.rank > 0 && gs !== "menu") playSfx("rank_up");
  o.rank = rk;
  // trophies (s10 toasts)
  if (typeof toasts !== "undefined") {
    if (toasts.length > o.toasts) playSfx("trophy");
    o.toasts = toasts.length;
  }
  // cutscene typewriter
  if (gs === "cutscene" && cutscene) {
    if (cutscene.id !== o.cutId || cutscene.i !== o.panel) { o.cutId = cutscene.id; o.panel = cutscene.i; o.typed = 0; }
    var ty = cutsceneTyped();
    if (ty > o.typed + 1 && !cutsceneTextDone()) { playSfx("type_blip", { vary: 0.08 }); o.typed = ty; }
    if (cutsceneTextDone()) o.typed = ty;
  } else { o.cutId = null; o.panel = -1; }
}

// a few direct hooks where the observer cannot see the moment
var _s11_beginRandomSwap = beginRandomSwap;
beginRandomSwap = function () { _s11_beginRandomSwap(); playSfx("door_shuffle", { vary: 0.1 }); };

var _s11_useWeapon = useWeapon;
useWeapon = function () {
  if (gameState === "encounter" && !playerDead && !activeWeapon().melee && reloadTimer <= 0 &&
      ammo.pistol.mag <= 0 && ammo.pistol.reserve <= 0) playSfx("dry_fire", { gap: 250 });
  _s11_useWeapon();
};

if (typeof claimAltar === "function") {
  var _s11_claimAltar = claimAltar;
  claimAltar = function (a) { playSfx("altar"); _s11_claimAltar(a); };
}

var _s11_Tick = Tick;
Tick = function () {
  _s11_Tick();
  try { sndObserve(); } catch (e) { if (typeof console !== "undefined") console.warn("audio", e); }
};

// list of every file for the loading screen (Step 14)
function audioPreloadList() {
  var l = [];
  if (typeof AUDIO_SFX !== "undefined") for (var i = 0; i < AUDIO_SFX.length; i++) l.push("sfx/" + AUDIO_SFX[i]);
  l.push("music/menu");
  return l;
}

function preloadMusicFor(lv) {
  sndLoad("music/level" + lv);
  sndLoad("music/boss" + lv);
}
