// =====================================================================
// WAR ROOM - STEP 16: TRAINING (tutorial + practice)
//   Not forced on anyone - it lives under Main Menu > Training.
//   * TUTORIAL: a guided walk-through in a safe yard - moving, sprinting,
//     blade, gun, reload, XP orbs, terrain hazards, four enemy types (with
//     their behaviour explained live), signature move, ultimate, and the
//     key-then-door routine of a Trap room.  You cannot die here.
//   * PRACTICE: pick a specific Trap room or War Room boss of any level
//     (the real encounter code), or a SANDBOX where you spawn any enemy or
//     hazard from a side panel.  God mode / freeze AI / infinite ammo /
//     ultimate on demand.
//   * LIVE INTEL: point at an enemy, hazard or piece of cover to see what it
//     is, how it fights, how to beat it, and what it is doing RIGHT NOW.
// =====================================================================

var INTEL = {
  grunt:   { role: "Melee rusher", how: "Walks straight at you and swings when close. The swing has a short wind-up (ring).", counter: "Step back when it winds up, then hit it while it recovers." },
  spitter: { role: "Ranged", how: "Keeps its distance and spits slow projectiles.", counter: "Strafe sideways to dodge, then close the gap or out-shoot it." },
  rook:    { role: "BOSS - duelist", how: "Circles you, telegraphs a dash with a red line, and slashes up close.", counter: "Sidestep the dash line, punish him while he recovers." },
  crawler: { role: "Charger", how: "Fast. Lines up a lunge (red line); its bite poisons.", counter: "Step off the line. A winded crawler takes +30% damage." },
  bloater: { role: "Suicide bomber", how: "Waddles close, lights a fuse and bursts, leaving a poison pool.", counter: "Shoot it from range. If the fuse is lit - run." },
  mender:  { role: "Support", how: "Heals hurt allies with a beam and lobs poison.", counter: "Kill it first. Everything else lives longer while it stands." },
  warden:  { role: "BOSS - regenerator", how: "Regenerates when left alone, slams the ground (poison pools) and summons crawlers.", counter: "Keep the damage flowing; leave the slam circle." },
  imp:     { role: "Fire caster", how: "Throws fireballs that set you burning.", counter: "Strafe, then rush it between casts." },
  brute:   { role: "Heavy charger", how: "Slow and very tough; charges in a straight line.", counter: "Dodge the charge sideways and hit it from behind." },
  drake:   { role: "BOSS - fire wyrm", how: "Fire-breath cone, rock fans and charges. Phase 2 combines them.", counter: "Stay beside or behind the cone; slip between the rocks." },
  archer:  { role: "Sniper", how: "Long-range arrows that slow you down.", counter: "Break line of sight with cover; close in between shots." },
  guard:   { role: "Shield wall", how: "Its shield blocks most damage from the FRONT.", counter: "Circle around - side and back hits land fully." },
  regent:  { role: "BOSS - frost tyrant", how: "Ice-spike fans, a sweeping frost beam in phase 2, summons guards.", counter: "Keep moving across the beam's sweep; thin out the guards." },
  drone:   { role: "Kamikaze ship", how: "Rams the satellite - or you.", counter: "Shoot it before it reaches the satellite." },
  gunship: { role: "Gun ship", how: "Strafes and fires lasers at the satellite.", counter: "Priority target in defence rounds." },
  bomber:  { role: "Missile carrier", how: "Launches homing missiles at the satellite.", counter: "Shoot the missiles down, then the bomber." },
  dreadnought: { role: "BOSS - flagship", how: "Turrets, a sweeping beam, missile salvos and drone hangars.", counter: "Stay below the hull, watch the beam, clear the drones." }
};
var STATE_INTEL = {
  spawn: "Arriving...", chase: "Closing in on you.", move: "Repositioning.", windup: "WINDING UP - step back!", swing: "Swinging!",
  recover: "Recovering - punish it now!", aim: "Taking aim - strafe!", cwind: "Lining up a charge - get off the red line!",
  cdash: "CHARGING!", crecover: "Winded - takes +30% damage!", fuse: "FUSE LIT - run!", cast: "Healing an ally - interrupt it!",
  intro: "Making an entrance.", circle: "Circling, looking for an opening.", telegraph: "Telegraphing a dash!", dash: "DASHING!",
  slamwind: "Raising its arms - leave the circle!", slamrec: "Recovering from the slam.", summon: "Summoning reinforcements!",
  bwind: "Inhaling - fire cone incoming!", breath: "BREATHING FIRE - get out of the cone!", rwind: "Hurling rocks - find the gaps!",
  spikewind: "Ice spikes incoming!", beamwind: "Charging a beam!", beam: "BEAM - keep moving!", burst: "Missile salvo!", fight: "Fighting."
};
var HAZARD_INTEL = {
  poison: { name: "Toxic pool", how: "Poisons you while you stand in it - damage over time." },
  fire:   { name: "Fire", how: "Burns you, and keeps burning for a moment after you step out." },
  ice:    { name: "Ice", how: "Slows your movement while you are on it." }
};

var practice = { cfg: null, god: false, freeze: false, ammo: true, panel: true, inspect: null, lastSpawn: null, banner: null };
var tut = null;

// ---------------------------------------------------------------------
// common: modes that must not touch the campaign record
// ---------------------------------------------------------------------
function inTraining() { return gameMode === "tutorial" || gameMode === "practice"; }

var _s16_awardTrophy = awardTrophy;
awardTrophy = function (id, silent) { if (inTraining()) return false; return _s16_awardTrophy(id, silent); };
var _s16_profileBump = profileBump;
profileBump = function (k, n) { if (inTraining()) return; _s16_profileBump(k, n); };
var _s16_shouldAutoPlay = shouldAutoPlay;
shouldAutoPlay = function (id) { if (inTraining()) return false; return _s16_shouldAutoPlay(id); };

var _s16_damagePlayer = damagePlayer;
damagePlayer = function (amount) {
  if (gameMode === "practice" && practice.god) return false;
  if (gameMode === "tutorial") {
    amount = Math.max(1, Math.round(amount * 0.35));
    if (playerHealth - amount < 15) { playerHealth = Math.max(playerHealth, 15 + amount); }
  }
  return _s16_damagePlayer(amount);
};
if (typeof dotHit === "function") {
  var _s16_dotHit = dotHit;
  dotHit = function (n) {
    if (gameMode === "practice" && practice.god) return;
    if (gameMode === "tutorial" && playerHealth - n < 15) return;
    _s16_dotHit(n);
  };
}

// dummies and "freeze AI" sit out the enemy update
var _s16_updateEnemies = updateEnemies;
updateEnemies = function () {
  if (!inTraining()) { _s16_updateEnemies(); return; }
  var held = [];
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (!e.dead && (e.dummy || (gameMode === "practice" && practice.freeze && e.state !== "spawn"))) held.push(e);
  }
  if (!held.length) { _s16_updateEnemies(); return; }
  enemies = enemies.filter(function (x) { return held.indexOf(x) < 0; });
  _s16_updateEnemies();
  enemies = enemies.concat(held);
};

// a sandbox encounter type: no waves, no altars, no boss
var _s16_updateEncounterRoom = updateEncounterRoom;
updateEncounterRoom = function () {
  if (encounterType === "sandbox" && gameState === "encounter") { movePlayer(); updateEnemies(); }
  _s16_updateEncounterRoom();
  if (gameState === "encounter" && inTraining()) {
    if (gameMode === "practice" && practice.ammo) ammo.pistol.reserve = Math.max(ammo.pistol.reserve, stats.reserveCap);
    if (tut) updateTutorial();
  }
};

function startSandboxEncounter(arena) {
  LEVEL_ARENAS.sandbox = arena;
  startEncounter("sandbox");
  placePlayerAtStart();
}

// leaving through the exit door / finishing
var _s16_advanceRoom = advanceRoom;
advanceRoom = function () {
  if (gameMode === "practice") { practice.banner = { text: "PRACTICE CLEARED", t: 0 }; endTraining("practice_menu"); return; }
  if (gameMode === "tutorial") { tutorialComplete(); return; }
  _s16_advanceRoom();
};

function freshRun() {
  restartGame();
  paused = false; pausedState = null; pausedEncounterType = null;
}

function endTraining(page) {
  tut = null;
  objectiveOverride = null;
  practice.cfg = page === "practice_menu" ? practice.cfg : null;
  gameMode = "campaign";
  level = 1;
  playerDead = false;
  restartGame();
  gameState = "menu";
  menuPage = page === "practice_menu" ? "practice" : "training";
}

// ---------------------------------------------------------------------
// MENU PAGES
// ---------------------------------------------------------------------
function trainingCard(x, y, w, h, title, lines, buttons, accent) {
  drawPanel(x, y, w, h, 14);
  ctx.save();
  ctx.strokeStyle = accent; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.5;
  roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 11); ctx.stroke();
  ctx.restore();
  titleText(title, x + w / 2, y + 40, 26, { theme: "training", c2: accent, c3: accent, glowCol: accent, blur: 14 });
  ctx.save(); ctx.font = ufont(13, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "center";
  var yy = y + 66;
  for (var i = 0; i < lines.length; i++) yy = wrapText(lines[i], x + w / 2, yy, w - 36, 16) + 18;
  ctx.restore();
  for (var b = 0; b < buttons.length; b++) {
    var B = buttons[b];
    drawMenuButton(B[0], x + 22, y + h - 18 - (buttons.length - b) * 38, w - 44, 32, B[1], B[2] || "rgba(46,110,70,0.95)", B[3] || "#8ae0b0");
  }
}

MENU_PAGES.training = function () {
  titleText("TRAINING", CANVAS_W / 2, 40, 32, { theme: "training", blur: 16 });
  drawBackButton();
  labelText("Optional. Nothing here counts toward trophies or records.", CANVAS_W / 2, 60, 12, "#9aa0ac");
  var ch = settings.character;
  trainingCard(24, 76, 290, 384, "TUTORIAL",
    ["A guided walk-through in a safe yard.", "Moving, blade and gun, XP, terrain, four enemy types (explained live), your signature move, the ultimate, and the key + door of a Trap room.", "About 5 minutes. You cannot die."],
    [["Start tutorial", startTutorial]], "#ffd35a");
  platformGlow(169, 300, 50, "rgba(255,211,90,0.3)");
  drawHero(ch, "blade", "idle", angleToDir(Math.atan2(mouseY - 270, mouseX - 169)), 169, 270, 1.8, 0);
  trainingCard(326, 76, 290, 384, "PRACTICE",
    ["Jump straight into what you want to drill.", "Point at anything for live intel: what it is, how it fights, what it is doing right now."],
    [["Sandbox - spawn anything", function () { menuPage = "practice_sandbox"; }, "rgba(36,60,90,0.95)", "#56ccf2"],
     ["Trap room of a level", function () { menuPage = "practice_trap"; }, "rgba(110,40,36,0.95)", "#ff8a7a"],
     ["War Room boss", function () { menuPage = "practice_boss"; }, "rgba(36,70,100,0.95)", "#7fd0ff"]], "#56ccf2");
  if (practice.banner && practice.banner.t < 120) {
    practice.banner.t++;
    labelText(practice.banner.text, CANVAS_W / 2, 472, 14, "#8ae0b0");
  }
};
MENU_PAGES.practice = MENU_PAGES.training;

function levelButtons(onPick, label) {
  for (var i = 0; i < LEVELS_TOTAL; i++) {
    (function (lv) {
      var t = THEMES["l" + lv], cfg = LEVELS[lv - 1];
      var y = 96 + (lv - 1) * 62;
      drawMenuButton("LEVEL " + lv + "  -  " + cfg.name.toUpperCase(), 120, y, 400, 46, function () { onPick(lv); }, "rgba(20,22,30,0.95)", t.accent);
      labelText(label(lv), 320, y + 58, 11, "#9aa0ac", "center", 600);
    })(i + 1);
  }
}

MENU_PAGES.practice_trap = function () {
  titleText("PRACTICE: TRAP ROOM", CANVAS_W / 2, 40, 28, { theme: "training", blur: 14 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "training"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  levelButtons(function (lv) { startPractice({ kind: "trap", level: lv }); }, function (lv) {
    var w = LEVELS[lv - 1].waves || [];
    var names = {};
    w.forEach(function (wave) { wave.forEach(function (n) { names[ENEMY_TYPES[n].name] = 1; }); });
    return Object.keys(names).join(", ") + (LEVELS[lv - 1].hazard ? "  +  " + LEVELS[lv - 1].hazard + " hazards" : "") + (LEVELS[lv - 1].space ? "  -  defend the satellite" : "  -  find the key");
  });
};

MENU_PAGES.practice_boss = function () {
  titleText("PRACTICE: WAR ROOM", CANVAS_W / 2, 40, 28, { theme: "training", blur: 14 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "training"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  levelButtons(function (lv) { startPractice({ kind: "boss", level: lv }); }, function (lv) {
    var b = ENEMY_TYPES[LEVELS[lv - 1].boss];
    return b.name + "  -  " + (b.title || "");
  });
};

MENU_PAGES.practice_sandbox = function () {
  titleText("PRACTICE: SANDBOX", CANVAS_W / 2, 40, 28, { theme: "training", blur: 14 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "training"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  labelText("Choose a yard. Spawn enemies and hazards from the panel on the right; H hides it.", CANVAS_W / 2, 62, 12, "#9aa0ac");
  levelButtons(function (lv) { startPractice({ kind: "sandbox", level: lv }); }, function (lv) {
    return LEVELS[lv - 1].space ? "open space - you fly the starfighter" : "open yard with cover";
  });
};

// ---------------------------------------------------------------------
// PRACTICE RUNTIME
// ---------------------------------------------------------------------
function startPractice(cfg) {
  practice.cfg = cfg;
  transition(function () { beginPractice(cfg); });
}

function beginPractice(cfg) {
  freshRun();
  gameMode = "practice";
  level = cfg.level;
  practice.inspect = null; practice.lastSpawn = null;
  playerHealth = maxHealth; playerArmor = stats.startArmor;
  resetPlayerStatus(); resetWeapons();
  if (cfg.kind === "trap") startEncounter("trap");
  else if (cfg.kind === "boss") startEncounter("warroom");
  else startSandboxEncounter(LEVELS[cfg.level - 1].arenas.powerup);
  showTitleCard("PRACTICE", cfg.kind === "sandbox" ? "SANDBOX" : cfg.kind === "boss" ? ENEMY_TYPES[LEVELS[cfg.level - 1].boss].name.toUpperCase() : "TRAP ROOM", "training");
}

function practiceRetry() { if (practice.cfg) beginPractice(practice.cfg); else endTraining("practice_menu"); }

function giveUltimate() {
  if (typeof ultUnlocked === "undefined") return;
  if (ultUnlocked.indexOf && ultUnlocked.indexOf("freeze") < 0) ultUnlocked.push("freeze");
  if (ultUnlocked.indexOf && ultUnlocked.indexOf("incinerate") < 0) ultUnlocked.push("incinerate");
  if (!ultSelected) ultSelected = "freeze";
  ultCharge = ULT.needed;
}

function sandboxSpawn(type) {
  if (type === "dreadnought") { if (typeof spawnDreadnought === "function") practice.lastSpawn = spawnDreadnought(); return; }
  var sp = spawnPointFor(type);
  practice.lastSpawn = makeEnemy(type, sp[0], sp[1]);
  if (practice.lastSpawn && practice.lastSpawn.def.ship) practice.lastSpawn.tgtSat = false;
  playSfx("summon", { vol: 0.5 });
}

function aimPoint(dist) {
  var x = playerCenterX() + Math.cos(aimAngle) * dist, y = playerCenterY() + Math.sin(aimAngle) * dist;
  return [Math.max(50, Math.min(590, x)), Math.max(160, Math.min(450, y))];
}

var SANDBOX_GROUND = [["Outpost", ["grunt", "spitter", "rook"]], ["Sewers", ["crawler", "bloater", "mender", "warden"]],
                      ["Caverns", ["imp", "brute", "drake"]], ["Citadel", ["archer", "guard", "regent"]]];
var SANDBOX_SPACE = [["Fleet", ["drone", "gunship", "bomber", "dreadnought"]]];

function drawPracticePanel() {
  var x = 488, y = 46, w = 146, space = isSpace();
  if (!practice.panel) {
    drawMenuButton("PANEL [H]", CANVAS_W - 82, 46, 76, 20, function () { practice.panel = true; }, "rgba(30,34,46,0.9)", "#9aa0ac");
    return;
  }
  var groups = space ? SANDBOX_SPACE : SANDBOX_GROUND;
  var rows = 0;
  groups.forEach(function (g) { rows += 1 + Math.ceil(g[1].length / 2); });
  var h = 34 + rows * 19 + (practice.cfg.kind === "sandbox" ? 0 : 0) + 160;
  ctx.save();
  ctx.fillStyle = "rgba(6,8,12,0.78)"; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = "rgba(86,204,242,0.4)"; ctx.lineWidth = 1; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.restore();
  labelText("PRACTICE", x + 10, y + 16, 12, "#56ccf2", "left");
  drawMenuButton("hide", x + w - 44, y + 4, 38, 16, function () { practice.panel = false; }, "rgba(30,34,46,0.9)", "#6b7280");
  var yy = y + 26;
  if (practice.cfg.kind === "sandbox") {
    groups.forEach(function (g) {
      labelText(g[0].toUpperCase(), x + 10, yy + 12, 10, "#8a909c", "left");
      yy += 17;
      for (var i = 0; i < g[1].length; i++) {
        var id = g[1][i], bx = x + 8 + (i % 2) * 66, by = yy + Math.floor(i / 2) * 19;
        (function (tid) {
          drawMenuButton(ENEMY_TYPES[tid].name.replace("The ", "").replace("Captain ", ""), bx, by, 63, 17, function () { sandboxSpawn(tid); },
                         ENEMY_TYPES[tid].boss ? "rgba(90,30,30,0.95)" : "rgba(30,40,56,0.95)", ENEMY_TYPES[tid].boss ? "#ff8a7a" : "#7fb6d8");
        })(id);
      }
      yy += Math.ceil(g[1].length / 2) * 19 + 2;
    });
    if (!space) {
      labelText("HAZARD AHEAD OF YOU", x + 10, yy + 12, 10, "#8a909c", "left"); yy += 17;
      [["Poison", "poison", "#8be85c"], ["Fire", "fire", "#ff9a3c"], ["Ice", "ice", "#8fd0ff"]].forEach(function (hz, i) {
        drawMenuButton(hz[0], x + 8 + i * 44, yy, 42, 17, function () { var p = aimPoint(90); addHazard(hz[1], p[0], p[1], 40, hz[1] === "ice" ? 99999 : 600, 0); }, "rgba(30,34,46,0.95)", hz[2]);
      });
      yy += 22;
    }
  }
  labelText("OPTIONS", x + 10, yy + 12, 10, "#8a909c", "left"); yy += 17;
  var tg = function (label, on, fn) {
    drawMenuButton(label + (on ? ": ON" : ": OFF"), x + 8, yy, w - 16, 17, fn, on ? "rgba(36,80,52,0.95)" : "rgba(40,40,48,0.95)", on ? "#6fcf97" : "#7a808c");
    yy += 20;
  };
  tg("God mode", practice.god, function () { practice.god = !practice.god; });
  tg("Freeze enemies", practice.freeze, function () { practice.freeze = !practice.freeze; });
  tg("Infinite ammo", practice.ammo, function () { practice.ammo = !practice.ammo; });
  drawMenuButton("Charge ultimate (Q)", x + 8, yy, w - 16, 17, giveUltimate, "rgba(80,66,24,0.95)", "#f2c94c"); yy += 20;
  drawMenuButton("Heal + clear statuses", x + 8, yy, w - 16, 17, function () { playerHealth = maxHealth; clearStatuses(); }, "rgba(30,60,40,0.95)", "#8ae0b0"); yy += 20;
  if (practice.cfg.kind === "sandbox") { drawMenuButton("Clear enemies", x + 8, yy, w - 16, 17, function () { enemies = []; enemyShots = []; hazards = []; }, "rgba(60,30,30,0.95)", "#ff8a7a"); yy += 20; }
  drawMenuButton("Restart", x + 8, yy, 63, 17, practiceRetry, "rgba(40,44,56,0.95)", "#c8ccd4");
  drawMenuButton("Leave", x + 75, yy, 63, 17, function () { transition(function () { endTraining("practice_menu"); }); }, "rgba(60,30,30,0.95)", "#ff8a7a");
  practice.panelRect = { x: x, y: y, w: w, h: Math.max(h, yy + 22 - y) };
}

// ---------------------------------------------------------------------
// LIVE INTEL
// ---------------------------------------------------------------------
function inspectTarget() {
  var last = practice.lastSpawn && !practice.lastSpawn.dead && enemies.indexOf(practice.lastSpawn) >= 0 ? practice.lastSpawn : null;
  if (!mouseActive) return last ? { kind: "enemy", e: last } : null;
  var best = null, bd = 46;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead) continue;
    var r = Math.max(bd, (e.w || 30) * 0.9);
    var d = Math.hypot(e.x - mouseX, e.y - mouseY);
    if (d < r && d < (best ? best.d : 9999)) best = { kind: "enemy", e: e, d: d };
  }
  if (best) return best;
  if (typeof hazards !== "undefined") for (var h = 0; h < hazards.length; h++) {
    var hz = hazards[h];
    if (Math.hypot(hz.x - mouseX, hz.y - mouseY) < hz.r) return { kind: "hazard", h: hz };
  }
  if (pointBlocked(mouseX, mouseY)) return { kind: "cover" };
  if (typeof satellite !== "undefined" && satellite && Math.hypot(satellite.x - mouseX, satellite.y - mouseY) < 40) return { kind: "satellite" };
  if (last) return { kind: "enemy", e: last };
  return null;
}

function drawIntel(target, x, y) {
  if (!target) return;
  var w = 238, lines = [], title = "", sub = "", hpF = null, live = "", col = "#56ccf2";
  if (target.kind === "enemy") {
    var e = target.e, info = INTEL[e.type] || { role: "Enemy", how: "", counter: "" };
    title = e.def.name.toUpperCase(); sub = info.role; hpF = e.hp / e.maxHp; col = e.boss ? "#ff8a7a" : "#7fd0ff";
    lines = [["HOW", info.how], ["BEAT IT", info.counter]];
    live = STATE_INTEL[e.state] || "";
    if (e.frozen > 0) live = "FROZEN by your ultimate.";
    if (e.regenning) live = "REGENERATING - hit it!";
    ctx.save();
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(e.x, e.y, (e.w || 28) * 0.8 + 4 + Math.sin(animClock * 0.3) * 2, 0, TWO_PI); ctx.stroke();
    ctx.restore();
  } else if (target.kind === "hazard") {
    var hi = HAZARD_INTEL[target.h.type] || { name: target.h.type, how: "" };
    title = hi.name.toUpperCase(); sub = "Terrain hazard"; lines = [["EFFECT", hi.how]];
    live = target.h.warn > 0 ? "Forming - it will erupt in a moment!" : (target.h.ttl > 9000 ? "Permanent." : "Fades in " + Math.ceil(target.h.ttl / 20) + "s.");
    col = target.h.type === "poison" ? "#8be85c" : target.h.type === "fire" ? "#ff9a3c" : "#8fd0ff";
  } else if (target.kind === "cover") {
    title = "COVER"; sub = "Terrain"; lines = [["EFFECT", "Blocks movement, bullets and most enemy shots. Use it to break line of sight."]]; col = "#c8ccd4";
  } else if (target.kind === "satellite") {
    title = "SATELLITE"; sub = "Objective"; lines = [["EFFECT", "Enemy ships target it. If it is destroyed, the defence fails."]];
    hpF = satellite.hp / satellite.maxHp; col = "#56ccf2";
  }
  ctx.save();
  ctx.font = ufont(11, 600);
  var bodyH = 0;
  lines.forEach(function (l) { bodyH += Math.ceil(ctx.measureText(l[1]).width / (w - 64)) * 13 + 4; });
  var h = 44 + bodyH + (live ? 18 : 0) + (hpF !== null ? 8 : 0);
  ctx.fillStyle = "rgba(6,8,12,0.82)"; roundRect(ctx, x, y - h, w, h, 9); ctx.fill();
  ctx.strokeStyle = col; ctx.globalAlpha = 0.7; ctx.lineWidth = 1; roundRect(ctx, x, y - h, w, h, 9); ctx.stroke(); ctx.globalAlpha = 1;
  var yy = y - h + 17;
  ctx.font = dfont(13, "training"); ctx.fillStyle = col; ctx.textAlign = "left"; ctx.fillText(title, x + 10, yy);
  ctx.font = ufont(10, 700); ctx.fillStyle = "#9aa0ac"; ctx.textAlign = "right"; ctx.fillText(sub.toUpperCase(), x + w - 10, yy);
  yy += 6;
  if (hpF !== null) {
    ctx.fillStyle = "rgba(255,255,255,0.1)"; ctx.fillRect(x + 10, yy, w - 20, 4);
    ctx.fillStyle = col; ctx.fillRect(x + 10, yy, (w - 20) * Math.max(0, hpF), 4);
    yy += 8;
  }
  yy += 8;
  lines.forEach(function (l) {
    ctx.font = ufont(10, 700); ctx.fillStyle = "#8a909c"; ctx.textAlign = "left"; ctx.fillText(l[0], x + 10, yy + 2);
    ctx.font = ufont(11, 600); ctx.fillStyle = "#e0e3ea";
    yy = wrapText(l[1], x + 56, yy + 2, w - 64, 13) + 15;
  });
  if (live) {
    var urgent = /!/.test(live);
    ctx.font = ufont(12, 700); ctx.fillStyle = urgent ? (Math.floor(animClock / 4) % 2 ? "#ff6b5b" : "#ffd35a") : "#8ae0b0";
    ctx.textAlign = "left"; ctx.fillText("NOW: " + live, x + 10, yy + 4);
  }
  ctx.restore();
}

// world labels above hazards in training
function drawHazardLabels() {
  if (typeof hazards === "undefined") return;
  for (var i = 0; i < hazards.length; i++) {
    var hz = hazards[i], hi = HAZARD_INTEL[hz.type];
    if (!hi) continue;
    labelText(hi.name.toUpperCase(), hz.x, hz.y - hz.r - 6, 10, hz.type === "poison" ? "#8be85c" : hz.type === "fire" ? "#ff9a3c" : "#8fd0ff");
  }
}

// ---------------------------------------------------------------------
// TUTORIAL
// ---------------------------------------------------------------------
function tutSpawn(type, x, y, opts) {
  var e = makeEnemy(type, x, y);
  if (opts && opts.dummy) { e.dummy = true; e.state = "chase"; e.timer = 0; e.hp = e.maxHp = 400; e.def = Object.create(e.def); e.def.xp = 0; e.def.drops = []; }
  return e;
}

function tutAlive(type) { for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead && enemies[i].type === type && !enemies[i].dummy) return true; return false; }

var TUT_STEPS = [
  { title: "MOVE", text: "Move with W A S D (or the arrow keys). Holding the move mouse button walks toward the cursor too.",
    setup: function (s) { s.dist = 0; s.px = PlayerX; s.py = PlayerY; },
    check: function (s) { s.dist += Math.abs(PlayerX - s.px) + Math.abs(PlayerY - s.py); s.px = PlayerX; s.py = PlayerY; return s.dist > 260; } },
  { title: "SPRINT", text: "Hold SHIFT while moving to sprint. The thin amber bar under your health is stamina - it refills when you stop sprinting.",
    setup: function (s) { s.n = 0; }, check: function (s) { if (playerSprinting) s.n++; return s.n > 26; } },
  { title: "AIM AND STRIKE", text: "Aim with the mouse. Click (or press SPACE) to swing your blade. Hit the training dummy 3 times.",
    setup: function (s) { switchWeapon(0); s.d = tutSpawn("grunt", 320, 250, { dummy: true }); s.hp = s.d.hp; s.hits = 0; },
    check: function (s) { if (s.d.hp < s.hp) { s.hits++; s.hp = s.d.hp; } return s.hits >= 3; } },
  { title: "GUN", text: "Press 2 (or roll the mouse wheel) for your gun, then shoot the dummy 3 times. Hold the button to keep firing.",
    setup: function (s) { s.d = null; for (var i = 0; i < enemies.length; i++) if (enemies[i].dummy) s.d = enemies[i]; if (!s.d) s.d = tutSpawn("grunt", 320, 250, { dummy: true }); s.hp = s.d.hp; s.hits = 0; },
    check: function (s) { if (currentSlot === 1 && s.d.hp < s.hp) { s.hits++; } s.hp = s.d.hp; return s.hits >= 3; } },
  { title: "RELOAD", text: "Press R to reload. The ammo count sits in the small dock at the bottom of the screen.",
    setup: function () {}, check: function () { return reloadTimer > 0; } },
  { title: "XP ORBS", text: "Defeated enemies drop XP orbs. Walk near them and they fly to you. XP fills the RANK ring (top-left) - rank ups give perks.",
    setup: function () {
      enemies = enemies.filter(function (e) { return !e.dummy; });
      for (var i = 0; i < 10; i++) { var a = i / 10 * TWO_PI; orbs.push({ x: 320 + Math.cos(a) * 140, y: 300 + Math.sin(a) * 90, vx: 0, vy: 0, val: 2, ttl: 99999, age: 10, vac: false }); }
    }, check: function () { return orbs.length === 0; } },
  { title: "TERRAIN", text: "Hazards: green POISON hurts over time, orange FIRE burns, blue ICE slows you. Step onto the ice, then point at the pools to read about them.",
    setup: function (s) { addHazard("poison", 200, 320, 38, 99999, 0); addHazard("fire", 440, 320, 38, 99999, 0); addHazard("ice", 320, 220, 44, 99999, 0); s.t = 0; s.slowed = false; },
    check: function (s) { s.t++; if (slowTimer > 0) s.slowed = true; return s.slowed && s.t > 80; },
    done: function () { hazards = []; clearStatuses(); } },
  { title: "ENEMY: GRUNT", text: "Grunts rush in and swing after a short wind-up (watch the ring). Step back as it winds up, then strike. Point at it for live intel.",
    setup: function () { tutSpawn("grunt", 320, 200); }, check: function () { return !tutAlive("grunt"); } },
  { title: "ENEMY: SPITTER", text: "Spitters keep their distance and shoot. Strafe sideways to dodge, close in, finish it.",
    setup: function () { tutSpawn("spitter", 480, 210); }, check: function () { return !tutAlive("spitter"); } },
  { title: "ENEMY: GUARD", text: "Guards block hits from the FRONT with a shield. Get around to their side or back.",
    setup: function () { tutSpawn("guard", 320, 210); }, check: function () { return !tutAlive("guard"); } },
  { title: "ENEMY: BLOATER", text: "Bloaters explode when they get close. Switch to your gun (2) and shoot it from range.",
    setup: function () { tutSpawn("bloater", 320, 190); }, check: function () { return !tutAlive("bloater"); },
    done: function () { hazards = []; clearStatuses(); } },
  { title: "SIGNATURE MOVE", text: "", setup: function (s) { s.cd = sigCd; sigCd = 0; },
    textFn: function () { var g = SIGS[settings.character]; return "Every fighter has a signature move. Press E for " + g.name + ": " + g.desc; },
    check: function () { return sigCd > 0; } },
  { title: "ULTIMATE", text: "Your ultimate charges from damage and XP. It is ready now - press Q to unleash it on these three!",
    setup: function () { giveUltimate(); tutSpawn("grunt", 220, 200); tutSpawn("grunt", 320, 180); tutSpawn("grunt", 420, 200); },
    check: function (s) { if (ultFx) s.fired = true; return s.fired && !tutAlive("grunt"); } },
  { title: "KEYS AND DOORS", text: "In Trap rooms the exit is LOCKED. Follow the KEY RADAR at the top - it gets warmer as you get close. Grab the key, then walk through the door.",
    setup: function () {
      enemies = []; hazards = [];
      roomKey = { x: 90 + Math.random() * 60, y: 380 + Math.random() * 40, found: false, spin: 0 };
      if (Math.random() < 0.5) roomKey.x = 640 - roomKey.x;
      makeExitDoor(true);
    },
    check: function () { return false; } }
];

function startTutorial() {
  transition(function () {
    freshRun();
    gameMode = "tutorial";
    level = 1;
    tut = { i: -1, s: {}, t: 0, done: false };
    playerHealth = maxHealth; resetPlayerStatus(); resetWeapons();
    startSandboxEncounter(LEVELS[0].arenas.powerup);
    showTitleCard("TRAINING GROUND", "TUTORIAL", "training");
    nextTutStep();
  });
}

function nextTutStep() {
  if (!tut) return;
  var cur = TUT_STEPS[tut.i];
  if (cur && cur.done) cur.done(tut.s);
  tut.i++;
  tut.s = {}; tut.t = 0;
  if (tut.i >= TUT_STEPS.length) { tutorialComplete(); return; }
  TUT_STEPS[tut.i].setup(tut.s);
  if (tut.i > 0) playSfx("wave_clear", { vol: 0.6 });
}

function updateTutorial() {
  var st = TUT_STEPS[tut.i];
  if (!st) return;
  tut.t++;
  // key pickup for the last step (the Trap-room logic is not running here)
  if (roomKey && !roomKey.found) {
    roomKey.spin++;
    if (Math.hypot(playerCenterX() - roomKey.x, playerCenterY() - roomKey.y) < 26) {
      roomKey.found = true;
      addSparks(roomKey.x, roomKey.y, "#ffd75a", 16);
      goExitReady();
    }
  }
  if (st.check(tut.s) && tut.t > 10) nextTutStep();
}

function tutorialComplete() {
  tut = null;
  objectiveOverride = null;
  transition(function () {
    endTraining("training");
    practice.banner = { text: "TUTORIAL COMPLETE - you're ready for the War Room.", t: 0 };
  });
}

function drawTutorialPanel() {
  var st = TUT_STEPS[tut.i];
  if (!st) return;
  var x = 10, w = 300, txt = st.textFn ? st.textFn() : st.text;
  ctx.save();
  ctx.font = ufont(13, 600);
  var lines = Math.ceil(ctx.measureText(txt).width / (w - 24)) + 1;
  var h = 34 + lines * 15 + 18, y = CANVAS_H - 12 - h - 0;
  ctx.fillStyle = "rgba(6,8,12,0.8)"; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = "rgba(255,211,90,0.55)"; ctx.lineWidth = 1; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.font = dfont(14, "training"); ctx.fillStyle = "#ffd35a"; ctx.textAlign = "left";
  ctx.fillText(st.title, x + 12, y + 20);
  ctx.font = ufont(10, 700); ctx.fillStyle = "#8a909c"; ctx.textAlign = "right";
  ctx.fillText("STEP " + (tut.i + 1) + " / " + TUT_STEPS.length, x + w - 12, y + 20);
  ctx.font = ufont(13, 600); ctx.fillStyle = "#eef0f5"; ctx.textAlign = "left";
  wrapText(txt, x + 12, y + 38, w - 24, 15);
  ctx.font = ufont(10, 700); ctx.fillStyle = "#7d8494";
  ctx.fillText("N: skip step   -   Esc: pause / leave", x + 12, y + h - 8);
  ctx.restore();
}

objectiveOverride = null;
function trainingObjective() {
  if (gameMode === "tutorial" && tut && TUT_STEPS[tut.i]) return "TUTORIAL  -  " + TUT_STEPS[tut.i].title;
  if (gameMode === "practice" && practice.cfg && practice.cfg.kind === "sandbox") return "SANDBOX  -  " + aliveEnemies() + " ENEMIES";
  return null;
}

// draw the training overlays on top of the room
var _s16_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () {
  if (inTraining() && (gameState === "encounter" || gameState === "exitReady")) {
    objectiveOverride = trainingObjective;
    drawHazardLabels();
  } else if (objectiveOverride === trainingObjective) objectiveOverride = null;
  _s16_drawPlayerHUD();
  if (!inTraining() || (gameState !== "encounter" && gameState !== "exitReady")) return;
  if (gameMode === "tutorial" && tut) {
    drawTutorialPanel();
    var tStep = TUT_STEPS[tut.i];
    if (tStep && /ENEMY|TERRAIN/.test(tStep.title)) drawIntel(inspectTarget(), CANVAS_W - 248, CANVAS_H - 48);
  }
  if (gameMode === "practice") {
    drawPracticePanel();
    drawIntel(inspectTarget(), 10, CANVAS_H - 50);
  }
};

// clicks on the practice panel must not fire your weapon
document.addEventListener("DOMContentLoaded", function () {
  window.addEventListener("mousedown", function (evt) {
    if (gameState !== "encounter" && gameState !== "exitReady") return;
    if (!inTraining()) return;
    var p = canvasPoint(evt);
    if (p.x < 0 || p.y < 0 || p.x > CANVAS_W || p.y > CANVAS_H) return;
    for (var i = 0; i < menuButtons.length; i++) {
      var b = menuButtons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        evt.stopPropagation(); evt.preventDefault();
        if (evt.button === 0) b.onClick();
        return;
      }
    }
    var r = practice.panelRect;
    if (gameMode === "practice" && practice.panel && r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
      evt.stopPropagation(); evt.preventDefault();
    }
  }, true);
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && event.target.tagName === "INPUT") return;
    var c = event.code;
    if (gameState === "encounter" && inTraining() && !event.repeat) {
      if (c === "KeyH" && gameMode === "practice") { practice.panel = !practice.panel; return; }
      if (c === "KeyN" && gameMode === "tutorial" && tut) {
        var st = TUT_STEPS[tut.i];
        if (st && st.title === "KEYS AND DOORS") { if (roomKey) { roomKey.found = true; goExitReady(); } }
        else nextTutStep();
        return;
      }
    }
    prevDown(event);
  };
});
