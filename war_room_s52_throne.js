// =====================================================================
// WAR ROOM - STEP 52: THE THRONE OF ASH (campaign finale)
//   Before: Level 8 ended after the trap room OR the war room, so a run could
//   finish without ever facing the Ashen Dragon - the villain of the whole
//   game.  Now:
//     Level 8   power-up room -> trap room  OR  war room
//               the war room's boss is the Crown's lieutenant, the OBSIDIAN
//               CHAMPION (so you never fight the dragon twice)
//     then      cutscene: the Crown awakens
//     FINALE    THRONE OF ASH - the Ashen Dragon, always.  Three phases
//               (its flights at 66% and 33% health), each new phase calls
//               cultists and wyrmlings to the throne, and the final phase
//               hits harder.  The room glows with embers.
//     after     the ending, then credits / Survival as before
//   * dying in the throne room retries the throne (retry tokens apply), not
//     the whole level
//   * Practice "War rooms" Level 8 and the Daily Challenge still use the
//     dragon directly
// =====================================================================

function run52() { if (!run30.flags) run30.flags = {}; return run30.flags; }
function throneActive() { return gameMode === "campaign" && !!run52().throne && !run52().throneDone; }
function needThrone() { return gameMode === "campaign" && level >= LEVELS_TOTAL && !run52().throneDone; }

// ---------------------------------------------------------------------
// story
// ---------------------------------------------------------------------
CUTSCENES.boss_champion = { title: "The Obsidian Champion", panels: [
  { bg: "spire", b: { k: "enemy", id: "sentinel", dir: 4 }, who: "The Obsidian Champion",
    text: "Halt. No one climbs to the Throne of Ash while I still stand." },
  { bg: "spire", a: { k: "player", dir: 0 }, b: { k: "enemy", id: "sentinel", dir: 4 }, who: "The Obsidian Champion",
    text: "I am the Crown's sword. Break me, and you may meet my master." } ] };
CUTSCENES.throne = { title: "The Throne of Ash", panels: [
  { bg: "spire", a: { k: "player", dir: 0 }, who: "",
    text: "The spire shakes. Ash pours up the stairs like smoke going the wrong way, toward a door that was not there before." },
  { bg: "throne", b: { k: "enemy", id: "dragon", dir: 4 }, who: "The Ashen Dragon",
    text: "You climbed past my servants. Good. Few earn the right to die in my throne room." },
  { bg: "throne", a: { k: "player", dir: 0 }, b: { k: "enemy", id: "dragon", dir: 4 }, who: "The Ashen Dragon",
    text: "I am the Ashen Crown. Every war, every fire, was mine. Kneel... or burn." } ] };
if (CUTSCENES.ending && CUTSCENES.ending.panels[0]) CUTSCENES.ending.panels[0].text = "On the Throne of Ash, the Ashen Dragon falls. For the first time in a hundred years, the storm over the spire breaks.";
if (typeof CUTSCENE_MUSIC !== "undefined") { CUTSCENE_MUSIC.throne = "boss8"; CUTSCENE_MUSIC.boss_champion = "level8"; }
if (typeof STORY_ORDER !== "undefined") {
  var _si = STORY_ORDER.indexOf("boss_dragon");
  if (_si >= 0) STORY_ORDER.splice(_si, 1, "boss_champion", "throne");
}

// cutscene routing
var _s52_shouldAutoPlay = shouldAutoPlay;
shouldAutoPlay = function (id) {
  if (id === "ending" && needThrone()) return true;                    // routed to the throne below
  if (id === "boss_dragon" && throneActive()) return false;           // the throne scene is its intro
  return _s52_shouldAutoPlay.apply(this, arguments);
};
var _s52_startCutscene = startCutscene;
startCutscene = function (id, onDone, opts) {
  if (id === "ending" && needThrone()) { beginThrone(); return; }
  if (id === "boss_dragon" && gameMode === "campaign" && level >= LEVELS_TOTAL && !throneActive()) {
    if (!_s52_shouldAutoPlay("boss_champion")) { if (onDone) onDone(); return; }
    id = "boss_champion";
  }
  return _s52_startCutscene.call(this, id, onDone, opts);
};

// ---------------------------------------------------------------------
// Level 8 war room: the Obsidian Champion
// ---------------------------------------------------------------------
var CHAMPION = { base: "sentinel", hp: 430, scale: 1.45, summonEvery: 600, summon: ["cultist", "wyrmling"] };
function championDef() {
  var d = {}, s = ENEMY_TYPES[CHAMPION.base];
  for (var k in s) d[k] = s[k];
  d.name = "The Obsidian Champion"; d.title = "Sword of the Ashen Crown"; d.boss = true; d.scale = (s.scale || 1) * CHAMPION.scale;
  d.champion = true; d.drops = []; d.xp = (s.xp || 10) * 8;
  return d;
}
var _s52_resetWarroom = resetWarroom;
resetWarroom = function () {
  if (!(gameMode === "campaign" && level >= LEVELS_TOTAL && !throneActive())) return _s52_resetWarroom.apply(this, arguments);
  var cfg = LEVELS[LEVELS_TOTAL - 1], boss = cfg.boss;
  cfg.boss = CHAMPION.base;
  try { _s52_resetWarroom.apply(this, arguments); } finally { cfg.boss = boss; }
  enemies = enemies.filter(function (e) { return !(e.def && e.def.boss && e.type !== CHAMPION.base); });
  var c = enemies.filter(function (e) { return e.type === CHAMPION.base; })[0];
  if (!c) { var b = currentArena.bossSpawn || [320, 210]; c = makeEnemy(CHAMPION.base, b[0], b[1]); }
  c.def = championDef(); c.boss = true; c.champion = true; c.w = Math.round(c.w * 1.3); c.h = Math.round(c.h * 1.3);
  c.hp = c.maxHp = Math.round(CHAMPION.hp * levelHpMult() * 0.8); c.summonT = CHAMPION.summonEvery / 2;
  if (typeof showTitleCard === "function") setTimeout(function () { showTitleCard("WAR ROOM", "THE OBSIDIAN CHAMPION", themeId()); }, 300);
};
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused || encounterType !== "warroom") return;
  for (var i = 0; i < enemies.length; i++) {
    var c = enemies[i];
    if (!c.champion || c.dead || c.state === "spawn") continue;
    if (--c.summonT <= 0) {
      c.summonT = CHAMPION.summonEvery;
      for (var n = 0; n < 2; n++) { var t = CHAMPION.summon[n % CHAMPION.summon.length], p = spawnPointFor(t); makeEnemy(t, p[0], p[1]); }
      floatText(c.x, c.y - 40, "TO ME!", "#ff8a7a", 12);
      playSfx("horn_dread", { vol: 0.6 });
    }
  }
});

// ---------------------------------------------------------------------
// the throne room
// ---------------------------------------------------------------------
function beginThrone() {
  // straight in, like every boss intro (a fade here would leave the old screen without its state)
  if (_s52_shouldAutoPlay("throne")) _s52_startCutscene("throne", startThroneEncounter); else startThroneEncounter();
}
function startThroneEncounter() {
  run52().throne = 1;
  gameState = "encounter"; paused = false;
  startEncounter("warroom");
  var d = bossOf && bossOf();
  if (d) { d.phase52 = 1; }
  if (typeof showTitleCard === "function") setTimeout(function () { showTitleCard("THRONE OF ASH", "THE ASHEN CROWN", themeId()); }, 200);
}
// phases: adds + a harder final phase
PRE_FRAME.push(function () {
  if (!throneActive() || gameState !== "encounter" || paused) return;
  var d = typeof bossOf === "function" ? bossOf() : null;
  if (!d || d.dead || d.type !== "dragon") return;
  if (!d.phase52) d.phase52 = 1;
  var f = d.hp / d.maxHp, want = f <= 0.33 ? 3 : f <= 0.66 ? 2 : 1;
  if (want > d.phase52) {
    d.phase52 = want;
    var adds = want === 2 ? ["cultist", "cultist", "wyrmling"] : ["cultist", "wyrmling", "wyrmling", "sentinel"];
    for (var i = 0; i < adds.length; i++) { var p = spawnPointFor(adds[i]); makeEnemy(adds[i], p[0], p[1]); }
    if (want === 3) d.dmgMult *= 1.2;
    if (typeof showTitleCard === "function") showTitleCard(want === 3 ? "FINAL PHASE" : "PHASE 2", want === 3 ? "THE CROWN BURNS" : "THE COURT ANSWERS", themeId());
    if (typeof addShake === "function") addShake(10, 14);
  }
});
// the throne glows
var _s52_drawArena = drawArena;
drawArena = function () {
  _s52_drawArena.apply(this, arguments);
  if (!throneActive() || !(gameState === "encounter" || gameState === "exitReady" || gameState === "dying")) return;
  ctx.save();
  var g = ctx.createRadialGradient(320, 260, 60, 320, 260, 420);
  g.addColorStop(0, "rgba(120,20,0,0)"); g.addColorStop(1, "rgba(120,20,0," + (0.32 + 0.06 * Math.sin(animClock * 0.05)) + ")");
  ctx.fillStyle = g; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  for (var i = 0; i < 14; i++) {                                      // drifting embers
    var t = (animClock * (0.6 + (i % 5) * 0.15) + i * 97) % 520, x = (i * 151 + Math.sin((animClock + i * 40) * 0.02) * 30) % CANVAS_W;
    ctx.globalAlpha = 0.5 * (1 - t / 520); ctx.fillStyle = i % 3 ? "#ff8a3c" : "#ffd35a";
    ctx.beginPath(); ctx.arc(x, CANVAS_H - t, 1.6 + (i % 3) * 0.6, 0, TWO_PI); ctx.fill();
  }
  ctx.restore();
};
var _s52_objectiveText = objectiveText;
objectiveText = function () {
  if (throneActive() && gameState === "encounter" && encounterType === "warroom") return "THRONE OF ASH  -  DEFEAT THE ASHEN CROWN";
  if (gameMode === "campaign" && level >= LEVELS_TOTAL && encounterType === "warroom" && gameState === "encounter" && !throneActive()) return "DEFEAT THE OBSIDIAN CHAMPION";
  return _s52_objectiveText.apply(this, arguments);
};
// the dragon falls -> finale complete
var _s52_goExitReady = goExitReady;
goExitReady = function () {
  if (throneActive() && encounterType === "warroom" && gameState === "encounter") {
    run52().throneDone = 1;
    awardIf("throne");
  }
  return _s52_goExitReady.apply(this, arguments);
};
// dying in the throne retries the throne, not the whole level
var _s52_retryLevel = retryLevel, _s52_retryThrone = false;
retryLevel = function () {
  if (throneActive()) _s52_retryThrone = true;
  try { return _s52_retryLevel.apply(this, arguments); } finally { _s52_retryThrone = false; }
};
var _s52_startLevelDoors = startLevelDoors;
startLevelDoors = function () {
  if (_s52_retryThrone && throneActive()) { _s52_retryThrone = false; startThroneEncounter(); return; }
  return _s52_startLevelDoors.apply(this, arguments);
};
// a new run forgets the throne
var _s52_restartGame = restartGame;
restartGame = function () { var r = _s52_restartGame.apply(this, arguments); if (run30 && run30.flags) { delete run30.flags.throne; delete run30.flags.throneDone; } return r; };
TROPHIES.push({ id: "throne", name: "Ash to Ash", desc: "Defeat the Ashen Crown on the Throne of Ash." });

// cutscene portraits of the two bosses without walking sprites (they used to
// request a sprite sheet that doesn't exist and showed nothing)
var CUT_BIG = { dragon: { img: "dragon", fw: 384, size: 250 }, leviathan: { img: "leviathan_head", fw: 256, size: 200 } };
var _s52_drawCutActor = drawCutActor;
drawCutActor = function (a, side) {
  var B = a && a.k === "enemy" ? CUT_BIG[a.id] : null;
  if (!B) return _s52_drawCutActor.apply(this, arguments);
  var img = bossImg(B.img); if (!imgReady(img)) return;
  var x = side === "a" ? 175 : 465, y = 270, fr = Math.floor(animClock / 9) % 3, bob = Math.sin(animClock * 0.06) * 4;
  ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y + 74, 90, 16, 0, 0, TWO_PI); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(x, y + bob); ctx.rotate(side === "a" ? 0 : Math.PI);
  ctx.drawImage(img, fr * B.fw, 0, B.fw, B.fw, -B.size / 2, -B.size / 2, B.size, B.size);
  ctx.restore();
};
var _s52_actorImage = actorImage;
actorImage = function (a) { if (a && a.k === "enemy" && CUT_BIG[a.id]) return bossImg(CUT_BIG[a.id].img); return _s52_actorImage.apply(this, arguments); };
// "War Over" is earned on the throne, not when Level 8's first room ends
var _s52_awardTrophy = awardTrophy;
awardTrophy = function (id) { if (id === "campaign" && needThrone()) return false; return _s52_awardTrophy.apply(this, arguments); };
// the Book's Story list grew past the page: lay it out to fit
bookStory = function () {
  var n = STORY_ORDER.length, cols = n > 18 ? 3 : 2, gapX = 8, w = cols === 3 ? 198 : 296, x0 = (CANVAS_W - (cols * w + (cols - 1) * gapX)) / 2, y0 = 84;
  var rows = Math.ceil(n / cols), step = Math.min(40, (452 - y0) / rows), h = Math.max(22, step - 6);
  for (var i = 0; i < n; i++) {
    var id = STORY_ORDER[i], def = CUTSCENES[id], seen = hasSeenScene(id);
    if (!def) continue;
    var x = x0 + (i % cols) * (w + gapX), y = y0 + Math.floor(i / cols) * step;
    (function (sid) {
      drawMenuButton((seen ? "▶  " : "") + (seen ? def.title : "???  (not seen yet)"), x, y, w, h, function () {
        var wp = paused;
        startCutscene(sid, function () { gameState = "menu"; menuPage = "book"; book.tab = "story"; paused = wp; }, { replay: true });
      }, seen ? "rgba(36,60,90,0.95)" : "rgba(22,24,30,0.95)", seen ? "#56ccf2" : "#3a3f4d", !seen);
    })(id);
  }
  labelText("Scenes unlock the first time they play. Click one to watch it again.", CANVAS_W / 2, 468, 11, "#6b7280");
};
