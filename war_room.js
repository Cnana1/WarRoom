// =====================================================================
// WAR ROOM - game logic
// Needs (loaded first): war_room_data.js, assets/arena_data.js
//
// Door loop:
//   Menu -> Door Select (shuffle, 3 doors) -> Reveal -> Encounter
//     -> if Power-Up: Exit -> Door Select (no shuffle, 2 doors: Trap/War Room)
//     -> if Trap or War Room: Exit -> Tally (XP + bonuses) -> Perk pick(s)
//        -> next Level.   After the LAST level there are no more doors:
//        the game rolls into endless Survival.
//   Esc / P pauses from any in-run screen and returns to the Menu.
//
// STEP 1  click-hold movement + cursor aiming, Shift sprint, death/retry, PNG sprites.
// STEP 2  weapon inventory (Blade / Pistol), ammo, reload, bullets.
// STEP 3  character select, mouse options, blade cooldown, enemies, Level 1, boss.
// STEP 5-10 live in war_room_s5.js ... war_room_s10.js (loaded after this file; they
//   wrap these functions). Only three tiny hooks were added here: extraEnemyAI,
//   animOv (enemy attack poses) and the generic boss intro.
// STEP 4
//   * Enlarged 960x720 screen (logical 640x480, rendered 1.5x), fullscreen (F),
//     redesigned HUD and a 3-page menu (main / fighters / options).
//   * Character stat mods + a stats system (speed, strength, blade speed, fire
//     rate, reload, magazine, reserve, health, armor, stamina, magnet, XP).
//   * Per-character weapon looks: slash effect, bullets, muzzle flash, icons.
//   * XP orbs, level tally screen, rank-ups, 10 perks with ranks (upgrade screen).
//   * Data-driven levels (LEVELS in war_room_data.js); after the last one the
//     game becomes endless Survival with a timer and a saved best.
//
// Account data (trophies) is saved through api.php when reachable and falls
// back to localStorage otherwise.
// =====================================================================

var INTERVAL = 50; // ms per tick (~20fps)
var canvas, ctx;
var CANVAS_W = 640, CANVAS_H = 480;   // logical game space (all coordinates)
var RENDER_SCALE = 1.5;               // the canvas element is 960x720
var WALL_BOTTOM = 124;                // enemies stay below the back wall band

// ---------------------------------------------------------------------
// GAME STATE
// ---------------------------------------------------------------------
// "menu" | "doors" | "revealing" | "encounter" | "exitReady" | "tally" | "upgrade"
// | "gameComplete" | "dying" | "gameOver" | "survivalOver"
var gameState = "menu";
var gameMode = "campaign";   // "campaign" | "survival"
var encounterType = null;    // "powerup" | "trap" | "warroom" | "survival"
var roomStage = 1;           // 1 = first door of the level, 2 = bonus room after a power-up

var level = 1;
var trophies = newTrophyArray();

var paused = false;
var pausedState = null;
var pausedEncounterType = null;

var animClock = 0; // global tick counter that drives sprite animation
var TWO_PI = Math.PI * 2;

function newTrophyArray() {
  var a = [];
  for (var i = 0; i < LEVELS_TOTAL; i++) a.push(false);
  return a;
}

function levelHpMult() {
  if (gameMode === "survival") {
    return (1 + 0.35 * (LEVELS_TOTAL - 1)) * (1 + SURVIVAL.hpPerWave * Math.max(0, survival.wave - 1));
  }
  return 1 + 0.35 * (level - 1);
}
function levelDmgMult() {
  var l = gameMode === "survival" ? LEVELS_TOTAL : level;
  return 1 + 0.15 * (l - 1);
}
function levelXpMult() {
  var l = gameMode === "survival" ? LEVELS_TOTAL : level;
  return 1 + XP_LEVEL_SCALE * (l - 1);
}
function levelTint() {
  if (gameMode === "survival") return null;
  var L = LEVELS[Math.min(level, LEVELS_TOTAL) - 1];
  return L ? L.tint : null;
}
function levelName() {
  var L = LEVELS[Math.min(level, LEVELS_TOTAL) - 1];
  return L ? L.name : "";
}

function fmtTime(ticks) {
  var s = Math.floor(ticks / 20), m = Math.floor(s / 60);
  s = s % 60;
  return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
}

// ---------------------------------------------------------------------
// SETTINGS (character + mouse buttons) - saved in this browser
// ---------------------------------------------------------------------
var settings = { leftClickAttacks: true, character: "soldier" };

function characterExists(id) {
  for (var i = 0; i < CHARACTERS.length; i++) if (CHARACTERS[i].id === id) return true;
  return false;
}

function currentCharacter() {
  for (var i = 0; i < CHARACTERS.length; i++) if (CHARACTERS[i].id === settings.character) return CHARACTERS[i];
  return CHARACTERS[0];
}

function loadSettings() {
  try {
    var raw = localStorage.getItem("warroom_settings");
    if (!raw) return;
    var o = JSON.parse(raw);
    if (typeof o.leftClickAttacks === "boolean") settings.leftClickAttacks = o.leftClickAttacks;
    if (o.character && characterExists(o.character)) settings.character = o.character;
  } catch (e) {}
}

function saveSettings() {
  try { localStorage.setItem("warroom_settings", JSON.stringify(settings)); } catch (e) {}
}

// A fighter can only be swapped from the menu BEFORE a run (not while paused).
function selectCharacter(id) {
  if (!characterExists(id) || paused) return;
  settings.character = id;
  preloadCharacter(id);
  recomputeStats();
  playerHealth = maxHealth;
  saveSettings();
}

function toggleLeftClickMode() {
  settings.leftClickAttacks = !settings.leftClickAttacks;
  clearPointerInput();
  saveSettings();
}

function toggleFullscreen() {
  try {
    var w = document.getElementById("gameWrap") || canvas;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (w.requestFullscreen) w.requestFullscreen();
  } catch (e) {}
}

// ---------------------------------------------------------------------
// STATS (character mods x perk ranks) + XP / RANK
// stats.* are what the game actually reads; recomputeStats() rebuilds them
// whenever the fighter or a perk rank changes.
// ---------------------------------------------------------------------
var stats = {};
var perkRanks = {};
var xp = 0;        // banked XP (kept between levels, reset on a new game)
var levelXp = 0;   // XP collected this level; banked only when the level is cleared

function resetPerks() {
  perkRanks = {};
  for (var i = 0; i < PERKS.length; i++) perkRanks[PERKS[i].id] = 0;
}
function perkRank(id) { return perkRanks[id] || 0; }

function recomputeStats() {
  var m = currentCharacter().mods || {}, B = BASE_STATS, r = perkRank;
  function mod(k) { return m[k] === undefined ? 1 : m[k]; }
  var s = {};
  s.speed = B.speed * mod("speed") * (1 + 0.06 * r("speed"));
  s.strength = B.strength * mod("strength") * (1 + 0.08 * r("strength"));
  s.bladeCd = Math.max(5, B.bladeCd / (mod("meleeSpeed") * (1 + 0.07 * r("meleeCd"))));
  s.pistolCd = Math.max(2, B.pistolCd / (mod("fireRate") * (1 + 0.07 * r("fireRate"))));
  s.reloadTicks = Math.max(6, Math.round(B.reloadTicks / (mod("reload") * (1 + 0.10 * r("reload")))));
  s.magSize = Math.max(4, Math.round(B.magSize * mod("mag")) + 2 * r("ammo"));
  s.reserveCap = Math.round(B.reserveCap * mod("reserve")) + 8 * r("ammo");
  s.maxHealth = B.maxHealth + (m.hp || 0) + 10 * r("vitality");
  s.startArmor = B.startArmor + (m.armor || 0);
  s.stamina = Math.round(B.stamina * mod("stamina"));
  s.staminaRegen = B.staminaRegen * (1 + 0.2 * r("sprint"));
  s.regenDelay = Math.max(6, B.regenDelay - 3 * r("sprint"));
  s.magnet = B.magnet * mod("magnet") * (1 + 0.25 * r("magnet"));
  s.xpGain = B.xpGain * mod("xp") * (1 + 0.10 * r("scholar"));

  var oldMax = maxHealth;
  stats = s;
  maxHealth = s.maxHealth;
  maxStamina = s.stamina;
  if (maxHealth > oldMax) playerHealth += maxHealth - oldMax;   // a vitality perk heals what it adds
  playerHealth = Math.min(playerHealth, maxHealth);
  stamina = Math.min(stamina, maxStamina);
  ANIM_META.reload.tpf = s.reloadTicks / 3;                     // 3 frames span the reload
  if (ammo && ammo.pistol) ammo.pistol.reserve = Math.min(ammo.pistol.reserve, s.reserveCap);
}

function xpCost(r) { return XP_BASE + XP_STEP * r; }
// total banked XP -> { rank, into (xp inside this rank), need (xp to the next) }
function rankInfo(total) {
  var r = 1, rem = total;
  while (rem >= xpCost(r)) { rem -= xpCost(r); r++; }
  return { rank: r, into: rem, need: xpCost(r) };
}

// ---------------------------------------------------------------------
// ACCOUNTS (name-your-account save/load - PHP with localStorage fallback)
// ---------------------------------------------------------------------
var currentAccount = null;

function setAccountStatus(text) {
  var el = document.getElementById("accountStatus");
  if (el) el.textContent = text;
}

function apiLoad(name, callback) {
  fetch("api.php?action=load&name=" + encodeURIComponent(name))
    .then(function (res) { if (!res.ok) throw new Error("bad status"); return res.json(); })
    .then(function (data) { callback("server", data); })
    .catch(function () {
      var raw = null;
      try { raw = localStorage.getItem("warroom_account_" + name); } catch (e) {}
      if (raw) callback("local", JSON.parse(raw));
      else callback("new", { trophies: newTrophyArray() });
    });
}

function apiSave(name, data) {
  try { localStorage.setItem("warroom_account_" + name, JSON.stringify(data)); } catch (e) {}
  try {
    var body = new URLSearchParams();
    body.set("action", "save");
    body.set("name", name);
    body.set("data", JSON.stringify(data));
    fetch("api.php", { method: "POST", body: body }).catch(function () {});
  } catch (e) {}
}

function saveTrophiesIfAccount() {
  if (!currentAccount) return;
  apiSave(currentAccount, { trophies: trophies });
}

function loadAccountByName(name) {
  name = (name || "").trim();
  if (!name) { setAccountStatus("Enter a name first."); return; }
  setAccountStatus("Loading...");
  apiLoad(name, function (source, data) {
    currentAccount = name;
    var loadedTrophies = (data && data.trophies) ? data.trophies : newTrophyArray();
    for (var i = 0; i < LEVELS_TOTAL; i++) trophies[i] = !!loadedTrophies[i];
    try { localStorage.setItem("warroom_last_account", name); } catch (e) {}
    var label = source === "server" ? "synced with server"
              : source === "local" ? "saved in this browser"
              : "new profile";
    setAccountStatus("Playing as " + name + " (" + label + ")");
  });
}

function attachAccountUI() {
  var input = document.getElementById("accountNameInput");
  var btn = document.getElementById("loadBtn");
  if (btn) btn.addEventListener("click", function () { loadAccountByName(input.value); });
  if (input) input.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); loadAccountByName(input.value); }
  });

  var last = null;
  try { last = localStorage.getItem("warroom_last_account"); } catch (e) {}
  if (last) {
    if (input) input.value = last;
    loadAccountByName(last);
  } else {
    setAccountStatus("Playing as Guest (progress will not be saved)");
  }
}

// ---------------------------------------------------------------------
// DOOR ART (embedded SVGs) -> Image objects
// ---------------------------------------------------------------------
var SVG_DOOR_CLOSED =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 320">' +
  '<rect width="200" height="320" fill="#14161c"/>' +
  '<rect x="30" y="30" width="140" height="240" rx="8" fill="#3a3f4d" stroke="#9aa0ac" stroke-width="5"/>' +
  '<rect x="45" y="45" width="110" height="90" rx="4" fill="#2b2f3a" stroke="#9aa0ac" stroke-width="2"/>' +
  '<rect x="45" y="145" width="110" height="90" rx="4" fill="#2b2f3a" stroke="#9aa0ac" stroke-width="2"/>' +
  '<circle cx="150" cy="150" r="6" fill="#9aa0ac"/>' +
  '<g transform="translate(100,90)"><text x="0" y="12" text-anchor="middle" fill="#e0e0e0" font-size="40" font-weight="bold">?</text></g>' +
  '<text x="100" y="300" text-anchor="middle" fill="#e0e0e0" font-size="18" font-weight="bold">Door</text></svg>';

var SVG_DOOR_POWERUP =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 320">' +
  '<rect width="200" height="320" fill="#14161c"/>' +
  '<rect x="30" y="30" width="140" height="240" rx="8" fill="#8a5a2b" stroke="#f2c94c" stroke-width="5"/>' +
  '<rect x="45" y="45" width="110" height="90" rx="4" fill="#6e4620" stroke="#f2c94c" stroke-width="2"/>' +
  '<rect x="45" y="145" width="110" height="90" rx="4" fill="#6e4620" stroke="#f2c94c" stroke-width="2"/>' +
  '<circle cx="150" cy="150" r="6" fill="#f2c94c"/>' +
  '<g transform="translate(100,90)"><polygon points="0,-22 6,-6 22,-6 9,4 14,20 0,10 -14,20 -9,4 -22,-6 -6,-6" fill="#fff176" stroke="#f2c94c" stroke-width="2"/></g>' +
  '<text x="100" y="300" text-anchor="middle" fill="#f2c94c" font-size="18" font-weight="bold">Power-Up Door</text></svg>';

var SVG_DOOR_TRAP =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 320">' +
  '<rect width="200" height="320" fill="#14161c"/>' +
  '<rect x="30" y="30" width="140" height="240" rx="8" fill="#5a2b2b" stroke="#eb5757" stroke-width="5"/>' +
  '<rect x="45" y="45" width="110" height="90" rx="4" fill="#452020" stroke="#eb5757" stroke-width="2"/>' +
  '<rect x="45" y="145" width="110" height="90" rx="4" fill="#452020" stroke="#eb5757" stroke-width="2"/>' +
  '<circle cx="150" cy="150" r="6" fill="#eb5757"/>' +
  '<g transform="translate(100,90)"><polygon points="0,-22 20,16 -20,16" fill="#ffd166" stroke="#eb5757" stroke-width="2"/>' +
  '<rect x="-2.5" y="-8" width="5" height="14" fill="#3a1f1f"/><circle cx="0" cy="10" r="2.5" fill="#3a1f1f"/></g>' +
  '<text x="100" y="300" text-anchor="middle" fill="#eb5757" font-size="18" font-weight="bold">Trap Door</text></svg>';

var SVG_DOOR_WARROOM =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 320">' +
  '<rect width="200" height="320" fill="#14161c"/>' +
  '<rect x="30" y="30" width="140" height="240" rx="8" fill="#254a5a" stroke="#56ccf2" stroke-width="5"/>' +
  '<rect x="45" y="45" width="110" height="90" rx="4" fill="#1a3640" stroke="#56ccf2" stroke-width="2"/>' +
  '<rect x="45" y="145" width="110" height="90" rx="4" fill="#1a3640" stroke="#56ccf2" stroke-width="2"/>' +
  '<circle cx="150" cy="150" r="6" fill="#56ccf2"/>' +
  '<g transform="translate(100,90)"><line x1="-16" y1="16" x2="16" y2="-16" stroke="#e0e0e0" stroke-width="4"/>' +
  '<line x1="16" y1="16" x2="-16" y2="-16" stroke="#e0e0e0" stroke-width="4"/>' +
  '<polygon points="16,-16 22,-10 16,-4 10,-10" fill="#e0e0e0"/><polygon points="-16,-16 -10,-10 -16,-4 -22,-10" fill="#e0e0e0"/></g>' +
  '<text x="100" y="300" text-anchor="middle" fill="#56ccf2" font-size="18" font-weight="bold">War Room Door</text></svg>';

function svgToImage(svgStr) {
  var img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr);
  return img;
}

var imgDoorClosed  = svgToImage(SVG_DOOR_CLOSED);
var imgDoorPowerup = svgToImage(SVG_DOOR_POWERUP);
var imgDoorTrap    = svgToImage(SVG_DOOR_TRAP);
var imgDoorWarroom = svgToImage(SVG_DOOR_WARROOM);

function imageForType(type) {
  if (type === "powerup") return imgDoorPowerup;
  if (type === "trap") return imgDoorTrap;
  if (type === "warroom") return imgDoorWarroom;
  return imgDoorClosed;
}

// ---------------------------------------------------------------------
// SPRITES (PNG sheets in assets/sprites/<group>/<id>/<weapon>_<anim>.png)
// Each sheet = 8 rows (E,SE,S,SW,W,NW,N,NE - clockwise on screen) x N frames
// of 64x64.  tpf = game ticks per frame.  Every character shares the same
// frame counts.
// ---------------------------------------------------------------------
var SPRITE_FRAME = 64;
var SPRITE_SCALE = 1.25;      // player draw scale
var SPRITE_DIR_COUNT = 8;
var SPRITE_PATH = "assets/sprites/";

var ANIM_META = {
  idle:   { frames: 2, tpf: 8 },
  walk:   { frames: 6, tpf: 2 },
  sprint: { frames: 6, tpf: 1.5 },
  slash:  { frames: 3, tpf: 2 },
  shoot:  { frames: 2, tpf: 2 },
  reload: { frames: 3, tpf: 8 },   // tpf is set from the pistol's reload time below
  hurt:   { frames: 1, tpf: 4 },
  death:  { frames: 5, tpf: 3, once: true }
};
var PLAYER_ANIMS = {
  blade: ["idle", "walk", "sprint", "slash", "hurt", "death"],
  gun:   ["idle", "walk", "sprint", "shoot", "reload", "hurt", "death"]
};

var sheetCache = {};
function sheetImg(group, id, weapon, anim) {
  var key = group + "/" + id + "/" + weapon + "_" + anim;
  if (!sheetCache[key]) {
    var im = new Image();
    im.src = SPRITE_PATH + key + ".png";
    sheetCache[key] = im;
  }
  return sheetCache[key];
}

function preloadCharacter(id) {
  for (var w in PLAYER_ANIMS) {
    if (!PLAYER_ANIMS.hasOwnProperty(w)) continue;
    for (var i = 0; i < PLAYER_ANIMS[w].length; i++) sheetImg("players", id, w, PLAYER_ANIMS[w][i]);
  }
}

function preloadEnemy(typeId) {
  var d = ENEMY_TYPES[typeId];
  var anims = ["idle", "walk", "death"];
  anims.push(d.weapon === "gun" ? "shoot" : "slash");
  if (typeId === "rook") anims.push("sprint");
  for (var i = 0; i < anims.length; i++) sheetImg("enemies", typeId, d.weapon, anims[i]);
}

// Projectile, pickup, HUD and per-character weapon images (tools/make_sprites.py, tools/make_ui_fx.py)
function loadImg(name) { var im = new Image(); im.src = SPRITE_PATH + name; return im; }
var imgSpit   = loadImg("spit.png");
var imgOrb    = loadImg("ui/xp_orb.png");
var imgPickup = {
  health: loadImg("pickup_health.png"),
  ammo:   loadImg("pickup_ammo.png"),
  armor:  loadImg("pickup_armor.png")
};
var imgHud = {
  health:  loadImg("ui/hud_health.png"),
  armor:   loadImg("ui/hud_armor.png"),
  stamina: loadImg("ui/hud_stamina.png"),
  xp:      loadImg("ui/hud_xp.png")
};

var charImgCache = {};
var CHAR_IMG_PATHS = {
  slash:  "fx/slash_",    bullet: "fx/bullet_",
  blade:  "icons/blade_", gun:    "icons/pistol_"
};
function charImg(kind, id) {
  var key = kind + "_" + id;
  if (!charImgCache[key]) charImgCache[key] = loadImg(CHAR_IMG_PATHS[kind] + id + ".png");
  return charImgCache[key];
}
var perkImgCache = {};
function perkImg(id) {
  if (!perkImgCache[id]) perkImgCache[id] = loadImg("ui/perk_" + id + ".png");
  return perkImgCache[id];
}
function preloadCharFx(id) {
  for (var k in CHAR_IMG_PATHS) if (CHAR_IMG_PATHS.hasOwnProperty(k)) charImg(k, id);
}

function imgReady(img) { return img && img.complete && img.naturalWidth > 0; }

// aim angle (radians, screen space, clockwise) -> 0..7 row index
function angleToDir(a) {
  var idx = Math.round(a / (Math.PI / 4));
  return ((idx % SPRITE_DIR_COUNT) + SPRITE_DIR_COUNT) % SPRITE_DIR_COUNT;
}

function frameFor(meta, startClock) {
  var raw = Math.floor((animClock - startClock) / meta.tpf);
  return meta.once ? Math.min(meta.frames - 1, Math.max(0, raw))
                   : ((raw % meta.frames) + meta.frames) % meta.frames;
}

// white "hit flash" support: draw the frame to a scratch canvas, tint, copy
var flashCanvas = null, flashCtx = null;
function ensureFlashCanvas() {
  if (flashCanvas || typeof document === "undefined" || !document.createElement) return;
  flashCanvas = document.createElement("canvas");
  flashCanvas.width = SPRITE_FRAME; flashCanvas.height = SPRITE_FRAME;
  flashCtx = flashCanvas.getContext("2d");
}

// Pixel size of one frame in a sheet.  Every sheet has 8 direction rows, so the
// frame size is read from the image itself (v3 sheets use padded 96 px frames so
// weapons never clip; space ships still use 64 px).  `density` = pixels per unit
// (1 for normal sheets, 3 for HD close-ups).
function sheetFrame(img, density) {
  var h = img && img.naturalHeight;
  return h ? h / 8 : SPRITE_FRAME * (density || 1);
}

// Draws one frame (sheet image, frame column, direction row) centred on (cx, cy).
function drawFrameRaw(img, frame, dir, cx, cy, scale, flash, alpha) {
  var F = sheetFrame(img, 1);
  var size = F * scale;
  if (!imgReady(img)) {
    ctx.fillStyle = "#4a7c59";
    ctx.beginPath(); ctx.arc(cx, cy, 12 * scale / 1.2, 0, TWO_PI); ctx.fill();
    return;
  }
  var sx = frame * F, sy = dir * F;
  ctx.save();
  if (alpha !== undefined && alpha < 1) ctx.globalAlpha = Math.max(0, alpha);
  ensureFlashCanvas();
  if (flash > 0 && flashCtx) {
    if (flashCanvas.width !== F) { flashCanvas.width = F; flashCanvas.height = F; }
    flashCtx.clearRect(0, 0, F, F);
    flashCtx.globalCompositeOperation = "source-over";
    flashCtx.drawImage(img, sx, sy, F, F, 0, 0, F, F);
    flashCtx.globalCompositeOperation = "source-atop";
    flashCtx.fillStyle = "rgba(255,255,255," + Math.min(0.9, flash) + ")";
    flashCtx.fillRect(0, 0, F, F);
    ctx.drawImage(flashCanvas, 0, 0, F, F, cx - size / 2, cy - size / 2, size, size);
  } else {
    ctx.drawImage(img, sx, sy, F, F, cx - size / 2, cy - size / 2, size, size);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------
// ARENAS (art: assets/arenas/*.png, collision + spawns: assets/arena_data.js)
// ---------------------------------------------------------------------
var arenaImgs = {};
var currentArena = null;

function arenaImage(id) {
  if (!arenaImgs[id]) {
    var im = new Image();
    im.src = "assets/arenas/" + ARENA_DATA[id].img;
    arenaImgs[id] = im;
  }
  return arenaImgs[id];
}

function setArena(id) {
  currentArena = (typeof ARENA_DATA !== "undefined" && ARENA_DATA[id]) ? ARENA_DATA[id] : null;
  if (currentArena) arenaImage(id);
}

function arenaObstacles() { return currentArena ? currentArena.obstacles : []; }

function rectBlocked(x, y, w, h) {
  var obs = arenaObstacles();
  for (var i = 0; i < obs.length; i++) {
    var o = obs[i];
    if (rectsOverlap(x, y, w, h, o[0], o[1], o[2], o[3])) return true;
  }
  return false;
}

function pointBlocked(x, y) {
  var obs = arenaObstacles();
  for (var i = 0; i < obs.length; i++) {
    var o = obs[i];
    if (x >= o[0] && x <= o[0] + o[2] && y >= o[1] && y <= o[1] + o[3]) return true;
  }
  return false;
}

// Moves a box (x, y, w, h) by (dx, dy) one axis at a time, shrinking the step
// until it no longer overlaps an obstacle. `hit` = collision rect inside the box.
function moveWithObstacles(x, y, w, h, dx, dy, b, hit) {
  var fr = [1, 0.75, 0.5, 0.25, 0];
  var nx = x, ny = y, i, tx, ty;
  for (i = 0; i < fr.length; i++) {
    tx = Math.max(b.minX, Math.min(b.maxX, x + dx * fr[i]));
    if (!rectBlocked(tx + hit.ox, y + hit.oy, hit.w, hit.h)) { nx = tx; break; }
  }
  for (i = 0; i < fr.length; i++) {
    ty = Math.max(b.minY, Math.min(b.maxY, y + dy * fr[i]));
    if (!rectBlocked(nx + hit.ox, ty + hit.oy, hit.w, hit.h)) { ny = ty; break; }
  }
  return { x: nx, y: ny };
}

function drawArena() {
  var img = currentArena ? arenaImgs[currentArena.id] : null;
  if (imgReady(img)) ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
  else { ctx.fillStyle = "#1e2028"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); }
  var tint = levelTint();
  if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); }
}


// ---------------------------------------------------------------------
// DOOR SELECT SCREEN (shuffle + reveal)
// ---------------------------------------------------------------------
var DOOR_W = 150, DOOR_H = 240, DOOR_Y = 140;
var THREE_DOOR_POS = [45, 245, 445];
var TWO_DOOR_POS = [140, 350];

var doorSlots = [];
var doorsInteractive = false;
var shuffleSwapsRemaining = 0;
var shuffleSwapping = false;
var shufflePauseTimer = 0;
var SWAP_LERP = 0.35;
var SWAP_PAUSE_TICKS = 5;
var NUM_SHUFFLE_SWAPS = 6;

var selectedDoorIndex = -1;
var revealTimer = 0;
var REVEAL_TICKS = 16; // ~800ms

function shuffleArray(arr) {
  var a = arr.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}

function doorPositionsFor(n) {
  return n === 2 ? TWO_DOOR_POS.slice() : THREE_DOOR_POS.slice();
}

// typesPool: which door types are in play. doShuffle: true only for the
// start-of-level draw; the post-power-up bonus room skips the shuffle.
function setupDoors(typesPool, doShuffle) {
  var types = shuffleArray(typesPool);
  var positions = doorPositionsFor(types.length);
  doorSlots = [];
  for (var i = 0; i < types.length; i++) {
    doorSlots.push({ x: positions[i], targetX: positions[i], type: types[i], revealed: false });
  }
  selectedDoorIndex = -1;
  gameState = "doors";
  clearPointerInput();
  if (doShuffle) {
    doorsInteractive = false;
    shuffleSwapsRemaining = NUM_SHUFFLE_SWAPS;
    shuffleSwapping = false;
    shufflePauseTimer = SWAP_PAUSE_TICKS;
  } else {
    doorsInteractive = true;
    shuffleSwapsRemaining = 0;
    shuffleSwapping = false;
    shufflePauseTimer = 0;
  }
}

function startLevelDoors() {
  roomStage = 1;
  setupDoors(["powerup", "trap", "warroom"], true);
}

function beginRandomSwap() {
  var n = doorSlots.length;
  var i = Math.floor(Math.random() * n);
  var j = Math.floor(Math.random() * n);
  while (j === i) j = Math.floor(Math.random() * n);
  var tmp = doorSlots[i].targetX;
  doorSlots[i].targetX = doorSlots[j].targetX;
  doorSlots[j].targetX = tmp;
  shuffleSwapping = true;
}

function updateDoorShuffle() {
  var arrived = true;
  for (var i = 0; i < doorSlots.length; i++) {
    var d = doorSlots[i];
    if (Math.abs(d.targetX - d.x) > 1) {
      d.x += (d.targetX - d.x) * SWAP_LERP;
      arrived = false;
    } else {
      d.x = d.targetX;
    }
  }

  if (shuffleSwapping) {
    if (arrived) { shuffleSwapping = false; shufflePauseTimer = SWAP_PAUSE_TICKS; }
    return;
  }

  if (shuffleSwapsRemaining > 0) {
    if (shufflePauseTimer > 0) shufflePauseTimer--;
    else { shuffleSwapsRemaining--; beginRandomSwap(); }
  } else if (!doorsInteractive) {
    doorsInteractive = true;
  }
}

function handleDoorClick(mx, my) {
  if (gameState !== "doors" || !doorsInteractive) return;
  for (var i = 0; i < doorSlots.length; i++) {
    var d = doorSlots[i];
    if (mx >= d.x && mx <= d.x + DOOR_W && my >= DOOR_Y && my <= DOOR_Y + DOOR_H) {
      revealDoor(i);
      return;
    }
  }
}

function revealDoor(i) {
  doorSlots[i].revealed = true;
  selectedDoorIndex = i;
  doorsInteractive = false;
  gameState = "revealing";
  revealTimer = REVEAL_TICKS;
}

function updateReveal() {
  revealTimer--;
  if (revealTimer <= 0) startEncounter(doorSlots[selectedDoorIndex].type);
}

// ---------------------------------------------------------------------
// INPUT STATE (mouse + keyboard)
// Mouse buttons: with settings.leftClickAttacks the LEFT button attacks and
// the RIGHT button (hold) moves toward the cursor; otherwise the reverse.
// ---------------------------------------------------------------------
var mouseX = 320, mouseY = 240;   // canvas coordinates
var mouseActive = false;          // true once the mouse has moved over the canvas
var mouseHeld = false;            // "move toward cursor" button held
var mouseAttackHeld = false;      // "attack" button held
var shiftHeld = false;
var spaceHeld = false;
var playerKeys = { left: false, right: false, up: false, down: false };

function clearPointerInput() {
  mouseHeld = false;
  mouseAttackHeld = false;
  shiftHeld = false;
  spaceHeld = false;
  playerKeys.left = playerKeys.right = playerKeys.up = playerKeys.down = false;
}

// canvas pixel -> logical (640x480) game coordinates, whatever size the page shows it at
function canvasPoint(evt) {
  var rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (CANVAS_W / rect.width),
    y: (evt.clientY - rect.top) * (CANVAS_H / rect.height)
  };
}

// Is this mouse button (0 = left, 2 = right) the attack button right now?
function isAttackButton(button) {
  return settings.leftClickAttacks ? button === 0 : button === 2;
}

// ---------------------------------------------------------------------
// PLAYER
// ---------------------------------------------------------------------
// PlayerX/PlayerY = top-left of the 28x28 hitbox; the sprite is drawn centred
// on it. Obstacles use a smaller "feet" rect so sprites can overlap props.
var PlayerX = 300, PlayerY = 380;
var PlayerWidth = 28, PlayerHeight = 28;
var PLAYER_FEET = { ox: 5, oy: 12, w: 18, h: 16 };
var SPRINT_MULT = 1.7;

var maxStamina = 100;
var stamina = 100;
var SPRINT_DRAIN = 2.0;
var sprintDelayTimer = 0;
var sprintExhausted = false;

var aimAngle = Math.PI / 2;
var playerMoving = false;
var playerSprinting = false;
var playerHurtTimer = 0;
var playerInvuln = 0;        // i-frames after being hit
var PLAYER_INVULN_TICKS = 10;
var playerDead = false;
var playerAnimName = "idle";
var playerAnimStart = 0;
var levelDamageTaken = false; // any hit this level? (Flawless bonus)

var playerHealth = 100, maxHealth = 100, playerArmor = 0;

function playerCenterX() { return PlayerX + PlayerWidth / 2; }
function playerCenterY() { return PlayerY + PlayerHeight / 2; }

function resetPlayerStatus() {
  playerDead = false;
  playerHurtTimer = 0;
  playerInvuln = 0;
  stamina = maxStamina;
  sprintDelayTimer = 0;
  sprintExhausted = false;
  playerMoving = false;
  playerSprinting = false;
}

function movePlayer() {
  var cx = playerCenterX(), cy = playerCenterY();

  if (mouseActive) aimAngle = Math.atan2(mouseY - cy, mouseX - cx);

  var kx = (playerKeys.right ? 1 : 0) - (playerKeys.left ? 1 : 0);
  var ky = (playerKeys.down ? 1 : 0) - (playerKeys.up ? 1 : 0);
  var dirX = 0, dirY = 0, maxStep = 0;
  if (kx !== 0 || ky !== 0) {
    var kl = Math.sqrt(kx * kx + ky * ky);
    dirX = kx / kl; dirY = ky / kl; maxStep = Infinity;
  } else if (mouseHeld) {
    var mx = mouseX - cx, my = mouseY - cy;
    var md = Math.sqrt(mx * mx + my * my);
    if (md > 6) { dirX = mx / md; dirY = my / md; maxStep = md; }
  }
  var wantsMove = (dirX !== 0 || dirY !== 0);

  var sprinting = wantsMove && shiftHeld && stamina > 0 && !sprintExhausted;
  if (sprinting) {
    stamina -= SPRINT_DRAIN;
    sprintDelayTimer = stats.regenDelay;
    if (stamina <= 0) { stamina = 0; sprintExhausted = true; sprinting = false; }
  } else {
    if (sprintDelayTimer > 0) sprintDelayTimer--;
    else stamina = Math.min(maxStamina, stamina + stats.staminaRegen);
    if (sprintExhausted && stamina >= Math.min(30, maxStamina * 0.3)) sprintExhausted = false;
  }

  var step = 0;
  if (wantsMove) {
    step = Math.min(stats.speed * (sprinting ? SPRINT_MULT : 1), maxStep);
    if (!mouseActive) aimAngle = Math.atan2(dirY, dirX);
  }

  var res = moveWithObstacles(PlayerX, PlayerY, PlayerWidth, PlayerHeight,
    dirX * step, dirY * step,
    { minX: 0, maxX: CANVAS_W - PlayerWidth, minY: 130, maxY: CANVAS_H - PlayerHeight }, PLAYER_FEET);
  var movedDist = Math.abs(res.x - PlayerX) + Math.abs(res.y - PlayerY);
  PlayerX = res.x;
  PlayerY = res.y;

  playerMoving = movedDist > 0.5;
  playerSprinting = playerMoving && sprinting;
  return playerMoving;
}

// Armor soaks first, then health. Brief i-frames stop multi-hit stacking.
function damagePlayer(amount) {
  if (playerDead || amount <= 0 || playerInvuln > 0) return false;
  amount = Math.round(amount);
  levelDamageTaken = true;
  var soaked = Math.min(playerArmor, amount);
  playerArmor -= soaked;
  amount -= soaked;
  playerHealth = Math.max(0, playerHealth - amount);
  playerHurtTimer = 4;
  playerInvuln = PLAYER_INVULN_TICKS;
  if (playerHealth <= 0) startDeath();
  return true;
}

var DEATH_TICKS = 30;
var deathTimer = 0;

function startDeath() {
  playerDead = true;
  playerMoving = false;
  playerSprinting = false;
  clearPointerInput();
  deathTimer = DEATH_TICKS;
  reloadTimer = 0; shootAnimTimer = 0; attackAnimTimer = 0;
  bullets = [];
  enemyShots = [];
  orbs = [];
  gameState = "dying";
}

function updateDying() {
  deathTimer--;
  if (deathTimer <= 0) {
    if (gameMode === "survival") { recordSurvival(); gameState = "survivalOver"; }
    else gameState = "gameOver";
  }
}

// sheet name "<weapon>_<anim>" for the player's current state
function currentPlayerSheet() {
  var p = weaponPrefix();
  if (playerDead) return p + "_death";
  if (playerHurtTimer > 0) return p + "_hurt";
  if (p === "blade" && attackAnimTimer > 0) return "blade_slash";
  if (p === "gun" && shootAnimTimer > 0) return "gun_shoot";
  if (p === "gun" && reloadTimer > 0) return "gun_reload";
  if (playerSprinting) return p + "_sprint";
  if (playerMoving) return p + "_walk";
  return p + "_idle";
}

// Draws a playable character centred at (cx, cy). Overrides are for the menu
// and door screens: sheetOverride "blade_idle", dirOverride 0..7, charId,
// scale.
function drawPlayerSprite(cx, cy, sheetOverride, dirOverride, charId, scale) {
  var sheet = sheetOverride || currentPlayerSheet();
  var dir = (dirOverride !== undefined && dirOverride !== null) ? dirOverride : angleToDir(aimAngle);
  var us = sheet.indexOf("_");
  var weapon = sheet.substring(0, us) === "gun" ? "gun" : "blade";
  var anim = sheet.substring(us + 1);
  var meta = ANIM_META[anim];
  var img = sheetImg("players", charId || settings.character, weapon, anim);

  var start = 0;
  var alpha = 1;
  if (!sheetOverride) {
    if (sheet !== playerAnimName) { playerAnimName = sheet; playerAnimStart = animClock; }
    start = playerAnimStart;
    // one-shot actions are tied to their timers so they play start-to-finish
    if (sheet === "blade_slash") start = animClock - (ATTACK_ANIM_TICKS - attackAnimTimer);
    else if (sheet === "gun_shoot") start = animClock - (SHOOT_ANIM_TICKS - shootAnimTimer);
    else if (sheet === "gun_reload") start = animClock - (stats.reloadTicks - reloadTimer);
    if (playerInvuln > 0 && !playerDead && Math.floor(animClock / 2) % 2 === 0) alpha = 0.45;
  }
  drawFrameRaw(img, frameFor(meta, start), dir, cx, cy, scale || SPRITE_SCALE, 0, alpha);
}

// Target ring drawn where the move button is held.
function drawMoveTarget() {
  if (!mouseHeld || !mouseActive) return;
  var pulse = 0.5 + 0.5 * Math.sin(animClock * 0.5);
  ctx.save();
  ctx.globalAlpha = 0.35 + 0.35 * pulse;
  ctx.strokeStyle = "#6fcf97";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mouseX, mouseY, 9 + 3 * pulse, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------
// WEAPONS / INVENTORY
// Slots: 1 = Blade, 2 = Pistol.  Switch with 1/2 or the mouse wheel.
// ATTACK = Space or the attack mouse button toward the cursor. The pistol
// repeats while held; the blade swings once per press and has a cooldown.
// R reloads.  Numbers (cooldowns, damage, magazine...) come from `stats`,
// names / icons / visuals come from the chosen character.
// ---------------------------------------------------------------------
var WEAPONS = {
  blade:  { id: "blade",  prefix: "blade", melee: true,  damage: 16 },
  pistol: { id: "pistol", prefix: "gun",   melee: false, damage: 6, bulletSpeed: 14, range: 480 }
};
var inventory = ["blade", "pistol"];
var currentSlot = 0;

var ammo = { pistol: { mag: 12, reserve: 36 } };
var reloadTimer = 0;
var fireCooldown = 0;        // float: carries the fractional part so fire rate scales smoothly
var shootAnimTimer = 0;
var SHOOT_ANIM_TICKS = 4;
var bullets = [];

function activeWeapon() { return WEAPONS[inventory[currentSlot]]; }
function activeWeaponId() { return inventory[currentSlot]; }
function weaponPrefix() { return activeWeapon().prefix; }
function weaponName(id) { var c = currentCharacter(); return id === "blade" ? c.blade : c.gun; }
function weaponIcon(id) { return charImg(id === "blade" ? "blade" : "gun", settings.character); }

function resetWeapons() {
  currentSlot = 0;
  ammo.pistol.mag = stats.magSize;
  ammo.pistol.reserve = Math.min(stats.reserveCap, Math.round(stats.reserveCap * 0.6));
  reloadTimer = 0; fireCooldown = 0; shootAnimTimer = 0; playerAtkCooldown = 0; attackAnimTimer = 0;
  bullets = [];
}

function switchWeapon(slot) {
  if (playerDead || slot < 0 || slot >= inventory.length || slot === currentSlot) return;
  currentSlot = slot;
  reloadTimer = 0;
  shootAnimTimer = 0;
  attackAnimTimer = 0;
}

function cycleWeapon(step) {
  var n = inventory.length;
  switchWeapon((((currentSlot + step) % n) + n) % n);
}

function startReload() {
  if (gameState !== "encounter" || playerDead) return;
  var w = activeWeapon();
  if (w.melee || reloadTimer > 0) return;
  var a = ammo[activeWeaponId()];
  if (a.mag >= stats.magSize || a.reserve <= 0) return;
  reloadTimer = stats.reloadTicks;
  shootAnimTimer = 0;
}

function finishReload() {
  var a = ammo.pistol;
  var take = Math.min(stats.magSize - a.mag, a.reserve);
  a.mag += take;
  a.reserve -= take;
}

function addAmmo(id, amount) {
  var a = ammo[id];
  var before = a.reserve;
  a.reserve = Math.min(stats.reserveCap, a.reserve + amount);
  return a.reserve - before;
}

function muzzlePoint() {
  return {
    x: playerCenterX() + Math.cos(aimAngle) * 24,
    y: playerCenterY() + Math.sin(aimAngle) * 24 * 0.8 - 6
  };
}

function fireBullet() {
  var w = WEAPONS.pistol;
  var a = ammo.pistol;
  a.mag--;
  fireCooldown += stats.pistolCd;
  shootAnimTimer = SHOOT_ANIM_TICKS;
  var m = muzzlePoint();
  bullets.push({
    x: m.x, y: m.y, angle: aimAngle,
    vx: Math.cos(aimAngle) * w.bulletSpeed, vy: Math.sin(aimAngle) * w.bulletSpeed,
    dist: 0, damage: w.damage * stats.strength
  });
  if (a.mag <= 0 && a.reserve > 0) startReload();
}

// ATTACK pressed: use whatever is equipped.
function useWeapon() {
  if (gameState !== "encounter" || playerDead) return;
  if (activeWeapon().melee) { swingBlade(); return; }
  if (reloadTimer > 0 || fireCooldown > 0) return;
  if (ammo.pistol.mag <= 0) { startReload(); return; }
  fireBullet();
}

function updateWeaponsAndBullets() {
  if (fireCooldown > 0) fireCooldown--;
  if (shootAnimTimer > 0) shootAnimTimer--;
  if (reloadTimer > 0) {
    reloadTimer--;
    if (reloadTimer === 0) finishReload();
  }
  // holding attack keeps the pistol firing; the blade needs a fresh press
  if ((spaceHeld || mouseAttackHeld) && !activeWeapon().melee) useWeapon();

  var spark = currentCharacter().bullet.spark;
  for (var i = bullets.length - 1; i >= 0; i--) {
    var b = bullets[i];
    b.x += b.vx; b.y += b.vy;
    b.dist += Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    var dead = b.dist > WEAPONS.pistol.range || b.x < -10 || b.x > CANVAS_W + 10 ||
               b.y < 100 || b.y > CANVAS_H + 10;
    if (!dead && pointBlocked(b.x, b.y)) { addSparks(b.x, b.y, spark, 3); dead = true; }
    if (!dead) {
      for (var j = 0; j < enemies.length; j++) {
        var e = enemies[j];
        if (e.dead || e.state === "spawn") continue;
        if (b.x >= e.x - e.w / 2 && b.x <= e.x + e.w / 2 && b.y >= e.y - e.h / 2 && b.y <= e.y + e.h / 2) {
          damageEnemy(e, b.damage, playerCenterX(), playerCenterY(), 2);
          addSparks(b.x, b.y, spark, 5);
          dead = true;
          break;
        }
      }
    }
    if (dead) bullets.splice(i, 1);
  }
}

function drawBullets() {
  var bd = currentCharacter().bullet;
  var img = charImg("bullet", settings.character);
  for (var i = 0; i < bullets.length; i++) {
    var b = bullets[i];
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.strokeStyle = bd.trail; ctx.lineWidth = Math.max(2, bd.h * 0.6); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-bd.w * 0.4, 0); ctx.lineTo(-bd.w * 0.4 - 16, 0); ctx.stroke();
    if (imgReady(img)) ctx.drawImage(img, -bd.w / 2, -bd.h / 2, bd.w, bd.h);
    else { ctx.fillStyle = bd.flash; ctx.fillRect(-6, -2, 12, 4); }
    ctx.restore();
  }
}

// brief glow at the gun's muzzle right after a shot
function drawMuzzleFlash() {
  if (shootAnimTimer <= 0 || activeWeaponId() !== "pistol" || playerDead) return;
  var bd = currentCharacter().bullet, m = muzzlePoint();
  var a = shootAnimTimer / SHOOT_ANIM_TICKS;
  ctx.save();
  ctx.globalAlpha = 0.85 * a;
  ctx.fillStyle = bd.flash;
  ctx.beginPath(); ctx.arc(m.x + Math.cos(aimAngle) * 6, m.y + Math.sin(aimAngle) * 6, 3 + 5 * a, 0, TWO_PI); ctx.fill();
  ctx.globalAlpha = 0.9 * a;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(m.x + Math.cos(aimAngle) * 4, m.y + Math.sin(aimAngle) * 4, 2, 0, TWO_PI); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------
// HIT SPARKS (tiny particles, coloured per character)
// ---------------------------------------------------------------------
var particles = [];
function addSparks(x, y, color, n) {
  for (var i = 0; i < n; i++) {
    var a = Math.random() * TWO_PI, sp = 1 + Math.random() * 3;
    particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                     life: 7 + Math.floor(Math.random() * 6), max: 12, color: color, size: 1.5 + Math.random() * 1.5 });
  }
  if (particles.length > 160) particles.splice(0, particles.length - 160);
}
function updateParticles() {
  for (var i = particles.length - 1; i >= 0; i--) {
    var p = particles[i];
    p.x += p.vx; p.y += p.vy; p.vx *= 0.85; p.vy *= 0.85; p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }
}
function drawParticles() {
  for (var i = 0; i < particles.length; i++) {
    var p = particles[i];
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------
// MELEE (Blade)
// ---------------------------------------------------------------------
var playerAtkCooldown = 0;
var ATTACK_RANGE = 78;               // reach from the player's centre
var ATTACK_HALF_ARC = 1.25;          // radians each side of the aim line
var attackAnimTimer = 0;
var ATTACK_ANIM_TICKS = 6;
var swingAim = 0;                    // aim at the moment of the swing (the slash FX keeps this angle)

function angleDiff(a, b) {
  var d = a - b;
  while (d > Math.PI) d -= TWO_PI;
  while (d < -Math.PI) d += TWO_PI;
  return d;
}

// One swing per press, then the cooldown. Damages EVERY enemy in the cone.
function swingBlade() {
  if (gameState !== "encounter") return;
  if (playerDead || playerAtkCooldown > 0) return;
  playerAtkCooldown = stats.bladeCd;
  attackAnimTimer = ATTACK_ANIM_TICKS;
  swingAim = aimAngle;

  var px = playerCenterX(), py = playerCenterY();
  var dmg = WEAPONS.blade.damage * stats.strength;
  var spark = currentCharacter().bullet.spark;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead || e.state === "spawn") continue;
    var dx = e.x - px, dy = e.y - py;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var reach = ATTACK_RANGE + e.w / 2 - 6;
    if (dist <= reach && (dist < 24 || Math.abs(angleDiff(Math.atan2(dy, dx), aimAngle)) <= ATTACK_HALF_ARC)) {
      damageEnemy(e, dmg, px, py, 9);
      addSparks(e.x, e.y, spark, 6);
    }
  }
}

// Per-character slash crescent that sweeps through the swing (ghost copies = trail).
function drawAttackSwing(cx, cy) {
  if (attackAnimTimer <= 0) return;
  var c = currentCharacter(), fx = c.fx;
  var img = charImg("slash", c.id);
  if (!imgReady(img)) return;
  var t = 1 - attackAnimTimer / ATTACK_ANIM_TICKS;        // 0 -> 1 across the swing
  var size = 128 * fx.scale * 1.07;
  for (var g = 0; g <= fx.ghosts; g++) {
    var tt = t - g * 0.16;
    if (tt < 0) continue;
    var alpha = (1 - tt * 0.8) * (g === 0 ? 1 : 0.5 / g);
    ctx.save();
    ctx.translate(cx, cy - 4);
    ctx.rotate(swingAim + (tt - 0.5) * fx.sweep);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------
// XP ORBS - dropped by kills, pulled in by your magnet radius, and swept
// up automatically when the room is cleared.
// ---------------------------------------------------------------------
var orbs = [];

function spawnOrbs(e) {
  var d = e.def;
  if (!d.xp) return;
  var n = d.orbs || 1, each = d.xp * levelXpMult() / n;
  for (var i = 0; i < n; i++) {
    var a = Math.random() * TWO_PI, sp = 1.5 + Math.random() * 3;
    orbs.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, val: each, ttl: 240, age: 0, vac: false });
  }
}

function vacuumOrbs() { for (var i = 0; i < orbs.length; i++) orbs[i].vac = true; }

function updateOrbs() {
  var pcx = playerCenterX(), pcy = playerCenterY();
  for (var i = orbs.length - 1; i >= 0; i--) {
    var o = orbs[i];
    o.age++;
    if (!o.vac) { o.ttl--; if (o.ttl <= 0) { orbs.splice(i, 1); continue; } }
    o.x = Math.max(12, Math.min(CANVAS_W - 12, o.x + o.vx));
    o.y = Math.max(WALL_BOTTOM, Math.min(CANVAS_H - 10, o.y + o.vy));
    o.vx *= 0.88; o.vy *= 0.88;
    var dx = pcx - o.x, dy = pcy - o.y;
    var dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
    if (!playerDead && (o.vac || (o.age > 6 && dist < stats.magnet))) {
      var sp = o.vac ? Math.min(16, 5 + o.age * 0.2) : 4 + (1 - dist / stats.magnet) * 8;
      var step = Math.min(sp, dist);
      o.x += dx / dist * step; o.y += dy / dist * step;
      dist -= step;
    }
    if (!playerDead && dist < 14) {
      levelXp += o.val * stats.xpGain;
      orbs.splice(i, 1);
    }
  }
}

function drawOrbs() {
  for (var i = 0; i < orbs.length; i++) {
    var o = orbs[i];
    if (!o.vac && o.ttl < 50 && Math.floor(animClock / 3) % 2 === 0) continue;   // blink before vanishing
    var bob = Math.sin(animClock * 0.3 + i) * 1.5;
    if (imgReady(imgOrb)) ctx.drawImage(imgOrb, o.x - 8, o.y - 8 + bob, 16, 16);
    else { ctx.fillStyle = "#5eeaa8"; ctx.beginPath(); ctx.arc(o.x, o.y + bob, 4, 0, TWO_PI); ctx.fill(); }
  }
}

// ---------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------
function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawStar(cx, cy, outerR, innerR, points) {
  var step = Math.PI / points;
  ctx.moveTo(cx, cy - outerR);
  for (var i = 0; i < 2 * points; i++) {
    var r = (i % 2 === 0) ? outerR : innerR;
    var a = i * step - Math.PI / 2;
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
}

// translucent panel with a soft gradient and a thin light border
function drawPanel(x, y, w, h, r) {
  ctx.save();
  var g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(30,34,46,0.88)");
  g.addColorStop(1, "rgba(10,12,18,0.88)");
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, r || 10); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, r || 10); ctx.stroke();
  ctx.restore();
}

function drawHudBar(icon, x, y, w, h, value, maxValue, color, text) {
  if (imgReady(icon)) ctx.drawImage(icon, x, y + h / 2 - 8, 16, 16);
  var bx = x + 22, bw = w - 22;
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  roundRect(ctx, bx, y, bw, h, 4); ctx.fill();
  var f = Math.max(0, Math.min(1, value / maxValue));
  if (f > 0) {
    ctx.save();
    roundRect(ctx, bx, y, bw, h, 4); ctx.clip();
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0.35)");
    ctx.fillStyle = color; ctx.fillRect(bx, y, bw * f, h);
    ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.fillRect(bx, y, bw * f, h * 0.4);
    ctx.restore();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1;
  roundRect(ctx, bx, y, bw, h, 4); ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 9px Arial"; ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.8)"; ctx.shadowBlur = 2;
  ctx.fillText(text, bx + bw / 2, y + h - 3);
  ctx.shadowBlur = 0;
}

function drawPlayerHUD() {
  drawPanel(8, 8, 252, 104);
  drawHudBar(imgHud.health, 16, 15, 236, 13, playerHealth, maxHealth, "#4fbf7f", Math.ceil(playerHealth) + " / " + maxHealth);
  drawHudBar(imgHud.armor, 16, 33, 236, 13, Math.min(100, playerArmor), 100, "#4aa8e0", String(playerArmor));
  drawHudBar(imgHud.stamina, 16, 51, 236, 13, stamina, maxStamina, sprintExhausted ? "#d65050" : "#e8b84a",
             sprintExhausted ? "RECOVERING" : String(Math.floor(stamina)));
  var ri = rankInfo(xp + levelXp);
  drawHudBar(imgHud.xp, 16, 69, 236, 13, ri.into, ri.need, "#8a6be0",
             "RANK " + ri.rank + "   +" + Math.floor(levelXp) + " XP this " + (gameMode === "survival" ? "run" : "level"));

  ctx.textAlign = "left"; ctx.font = "bold 11px Arial"; ctx.fillStyle = "#f2c94c";
  if (gameMode === "survival") {
    ctx.fillText("SURVIVAL  •  WAVE " + Math.max(1, survival.wave) + "  •  " + fmtTime(survival.ticks), 18, 102);
  } else {
    ctx.fillText("LEVEL " + Math.min(level, LEVELS_TOTAL) + "  •  " + levelName() + (roomStage === 2 ? "  •  Bonus Room" : ""), 18, 102);
  }

  // trophies (campaign) / survival timer chip (top right)
  if (gameMode === "campaign") {
    var tw = LEVELS_TOTAL * 22 + 12;
    drawPanel(CANVAS_W - tw - 8, 8, tw, 34, 8);
    for (var i = 0; i < LEVELS_TOTAL; i++) {
      var tx = CANVAS_W - 8 - 6 - 11 - (LEVELS_TOTAL - 1 - i) * 22;
      ctx.beginPath();
      ctx.fillStyle = trophies[i] ? "#f2c94c" : "#4a4f5c";
      drawStar(tx, 25, 8, 4, 5);
      ctx.fill();
    }
  }
  drawWeaponHUD();
}

function drawWeaponHUD() {
  var pw = 200, ph = 70, px = CANVAS_W - pw - 8, py = 48;
  drawPanel(px, py, pw, ph, 10);
  for (var i = 0; i < inventory.length; i++) {
    var sx = px + 8 + i * 46, sy = py + 8, sel = i === currentSlot;
    ctx.fillStyle = sel ? "rgba(242,201,76,0.22)" : "rgba(255,255,255,0.05)";
    roundRect(ctx, sx, sy, 40, 40, 7); ctx.fill();
    ctx.strokeStyle = sel ? "#f2c94c" : "#3a3f4d"; ctx.lineWidth = 2;
    roundRect(ctx, sx, sy, 40, 40, 7); ctx.stroke();
    var ic = weaponIcon(inventory[i]);
    if (imgReady(ic)) ctx.drawImage(ic, sx + 4, sy + 4, 32, 32);
    ctx.fillStyle = "#9aa0ac"; ctx.font = "bold 10px Arial"; ctx.textAlign = "left";
    ctx.fillText(String(i + 1), sx + 4, sy + 12);
  }
  var id = activeWeaponId(), w = activeWeapon();
  ctx.textAlign = "left";
  ctx.fillStyle = "#e0e0e0"; ctx.font = "bold 11px Arial";
  ctx.fillText(weaponName(id), px + 102, py + 20);
  var barX = px + 8, barY = py + 56, barW = pw - 16;
  if (w.melee) {
    var ready = playerAtkCooldown <= 0;
    ctx.fillStyle = ready ? "#6fcf97" : "#9aa0ac"; ctx.font = "bold 12px Arial";
    ctx.fillText(ready ? "READY" : "recovering", px + 102, py + 40);
    var t = 1 - Math.max(0, playerAtkCooldown) / stats.bladeCd;
    ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(barX, barY, barW, 6);
    ctx.fillStyle = ready ? "#6fcf97" : "#f2c94c"; ctx.fillRect(barX, barY, barW * t, 6);
  } else {
    var a = ammo.pistol;
    ctx.fillStyle = a.mag === 0 ? "#eb5757" : "#f2c94c"; ctx.font = "bold 16px Arial";
    ctx.fillText(a.mag + " / " + a.reserve, px + 102, py + 41);
    if (reloadTimer > 0) {
      ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(barX, barY, barW, 6);
      ctx.fillStyle = "#56ccf2"; ctx.fillRect(barX, barY, barW * (1 - reloadTimer / stats.reloadTicks), 6);
    } else if (a.mag === 0 && a.reserve === 0) {
      ctx.fillStyle = "#eb5757"; ctx.font = "bold 10px Arial";
      ctx.fillText("OUT OF AMMO - switch to blade", px + 8, py + 64);
    }
  }
}

// ---------------------------------------------------------------------
// ENEMY FRAMEWORK
// ---------------------------------------------------------------------
var enemies = [];
var enemyShots = [];
var pickups = [];
var SPAWN_TICKS = 14;
var CORPSE_TICKS = 70;
var ENEMY_HIT = { ox: 2, oy: 2, w: 0, h: 0 };

function aliveEnemies() {
  var n = 0;
  for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) n++;
  return n;
}

function makeEnemy(typeId, x, y) {
  var d = ENEMY_TYPES[typeId];
  preloadEnemy(typeId);
  var hp = Math.round(d.hp * levelHpMult());
  var e = {
    type: typeId, def: d, x: x, y: y, w: d.w, h: d.h,
    hp: hp, maxHp: hp, dmgMult: levelDmgMult(),
    state: "spawn", timer: SPAWN_TICKS, atkTotal: 1,
    face: Math.PI / 2, flash: 0, atkCd: 10 + Math.floor(Math.random() * 20),
    kbx: 0, kby: 0, dead: false, deathTimer: 0,
    moving: false, stuck: 0, side: 1, sideTimer: 0,
    orbit: Math.random() < 0.5 ? 1 : -1, shotTimer: 40 + Math.floor(Math.random() * 40),
    fireFlash: 0, dashAng: 0, hitDone: false, summoned: false, boss: !!d.boss
  };
  enemies.push(e);
  return e;
}

function enemyBounds(e) {
  return { minX: 12, maxX: CANVAS_W - 12 - e.w, minY: WALL_BOTTOM, maxY: CANVAS_H - e.h };
}

// Moves an enemy (centre coords) with obstacle collision. Returns distance moved.
function moveEnemy(e, dx, dy) {
  var hit = { ox: 2, oy: 2, w: e.w - 4, h: e.h - 4 };
  var res = moveWithObstacles(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h, dx, dy, enemyBounds(e), hit);
  var nx = res.x + e.w / 2, ny = res.y + e.h / 2;
  var moved = Math.sqrt((nx - e.x) * (nx - e.x) + (ny - e.y) * (ny - e.y));
  e.x = nx; e.y = ny;
  return moved;
}

function spawnPointFor(typeId) {
  var pts = (currentArena && currentArena.spawns.length) ? currentArena.spawns : [[320, 200]];
  var pcx = playerCenterX(), pcy = playerCenterY();
  var good = [];
  for (var i = 0; i < pts.length; i++) {
    var dx = pts[i][0] - pcx, dy = pts[i][1] - pcy;
    if (Math.sqrt(dx * dx + dy * dy) >= 180) good.push(pts[i]);
  }
  var list = good.length ? good : pts;
  return list[Math.floor(Math.random() * list.length)];
}

function dropFor(e) {
  var drops = e.def.drops || [];
  var r = Math.random(), acc = 0;
  for (var i = 0; i < drops.length; i++) {
    acc += drops[i].chance;
    if (r < acc) {
      pickups.push({ x: e.x, y: e.y, type: drops[i].type, ttl: 400, special: false, value: PICKUP_VALUES[drops[i].type] });
      return;
    }
  }
}

function killEnemy(e, noDrop) {
  if (e.dead) return;
  e.dead = true;
  e.state = "dead";
  e.deathTimer = 0;
  e.hp = 0;
  e.flash = 4;
  if (!noDrop) { dropFor(e); spawnOrbs(e); }
  if (e.boss) {
    // the boss falling takes his remaining troops with him
    for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) killEnemy(enemies[i], true);
  }
}

// Returns true if the hit landed. knock = px of knockback away from (sx, sy).
function damageEnemy(e, amount, sx, sy, knock) {
  if (e.dead || e.state === "spawn" || e.state === "intro") return false;
  e.hp -= amount;
  e.flash = 4;
  if (knock && !e.boss) {
    var dx = e.x - sx, dy = e.y - sy;
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    e.kbx += dx / d * knock;
    e.kby += dy / d * knock;
  }
  if (e.hp <= 0) killEnemy(e, false);
  return true;
}

// shared chase movement with a simple "step around obstacles" fallback
function chaseMove(e, dx, dy, speed) {
  var ang = Math.atan2(dy, dx);
  e.face = ang;
  if (e.sideTimer > 0) { ang += e.side * Math.PI / 2; e.sideTimer--; }
  var moved = moveEnemy(e, Math.cos(ang) * speed, Math.sin(ang) * speed);
  if (moved < speed * 0.3) {
    e.stuck++;
    if (e.stuck > 6 && e.sideTimer <= 0) { e.side = Math.random() < 0.5 ? 1 : -1; e.sideTimer = 18; e.stuck = 0; }
  } else {
    e.stuck = 0;
  }
  e.moving = moved > 0.3;
}

function updateGrunt(e, dx, dy, dist) {
  var d = e.def;
  if (e.atkCd > 0) e.atkCd--;
  e.moving = false;
  if (e.state === "spawn") { e.timer--; if (e.timer <= 0) e.state = "chase"; return; }
  if (e.state === "windup") {
    e.timer--;
    if (e.timer > d.windup * 0.5) e.face = Math.atan2(dy, dx);
    if (e.timer <= 0) {
      if (dist <= d.strikeRange) damagePlayer(d.dmg * e.dmgMult);
      e.state = "recover"; e.timer = d.recover;
    }
    return;
  }
  if (e.state === "recover") { e.timer--; if (e.timer <= 0) e.state = "chase"; return; }
  if (dist > d.atkRange * 0.8) chaseMove(e, dx, dy, d.speed);
  else e.face = Math.atan2(dy, dx);
  if (dist <= d.atkRange && e.atkCd <= 0) {
    e.state = "windup"; e.timer = d.windup; e.atkTotal = d.windup; e.atkCd = d.cooldown;
  }
}

function updateSpitter(e, dx, dy, dist) {
  var d = e.def;
  e.moving = false;
  if (e.fireFlash > 0) e.fireFlash--;
  if (e.state === "spawn") { e.timer--; if (e.timer <= 0) e.state = "move"; return; }
  var ang = Math.atan2(dy, dx);
  e.face = ang;
  if (e.state === "aim") {
    e.timer--;
    if (e.timer <= 0) {
      var sx = e.x + Math.cos(ang) * 14, sy = e.y + Math.sin(ang) * 14;
      enemyShots.push({
        x: sx, y: sy, vx: Math.cos(ang) * d.shotSpeed, vy: Math.sin(ang) * d.shotSpeed,
        dmg: d.dmg * e.dmgMult, life: 140
      });
      e.fireFlash = 4;
      e.state = "move";
      e.shotTimer = d.shotMin + Math.floor(Math.random() * (d.shotMax - d.shotMin));
    }
    return;
  }
  // keep a distance band; strafe when comfortable
  var mx = 0, my = 0;
  if (dist < d.prefMin) { mx = -Math.cos(ang); my = -Math.sin(ang); }
  else if (dist > d.prefMax) { mx = Math.cos(ang); my = Math.sin(ang); }
  else { mx = -Math.sin(ang) * e.orbit; my = Math.cos(ang) * e.orbit; }
  var moved = moveEnemy(e, mx * d.speed, my * d.speed);
  e.moving = moved > 0.3;
  if (moved < d.speed * 0.3) {
    e.stuck++;
    if (e.stuck > 6) { e.orbit *= -1; e.stuck = 0; }
  } else e.stuck = 0;
  e.shotTimer--;
  if (e.shotTimer <= 0) { e.state = "aim"; e.timer = d.windup; e.atkTotal = d.windup; }
}

var ROOK_INTRO_TICKS = 70;

function updateRook(e, dx, dy, dist) {
  var d = e.def;
  var p2 = e.hp <= e.maxHp * 0.5;
  var ang = Math.atan2(dy, dx);
  if (e.atkCd > 0) e.atkCd--;
  e.moving = false;

  switch (e.state) {
    case "spawn":
      e.face = ang;
      e.timer--;
      if (e.timer <= 0) { e.state = "intro"; e.timer = ROOK_INTRO_TICKS; }
      return;
    case "intro":
      e.face = ang;
      e.timer--;
      if (e.timer <= 0) { e.state = "circle"; e.timer = d.circleTime; }
      return;
    case "circle": {
      e.face = ang;
      var radial = Math.max(-1, Math.min(1, (dist - d.orbitR) / 50));
      var vx = Math.cos(ang) * radial - Math.sin(ang) * e.orbit;
      var vy = Math.sin(ang) * radial + Math.cos(ang) * e.orbit;
      var vl = Math.sqrt(vx * vx + vy * vy) || 1;
      var moved = moveEnemy(e, vx / vl * d.speed, vy / vl * d.speed);
      e.moving = moved > 0.3;
      if (moved < d.speed * 0.3) { e.stuck++; if (e.stuck > 8) { e.orbit *= -1; e.stuck = 0; } }
      else e.stuck = 0;
      e.timer--;
      if (!e.summoned && p2) { e.state = "summon"; e.timer = 34; e.summoned = true; return; }
      if (dist < d.swingRange && e.atkCd <= 0) {
        e.state = "swing"; e.timer = d.swingWindup; e.atkTotal = d.swingWindup; e.atkCd = d.swingCd;
        return;
      }
      if (e.timer <= 0) { e.state = "telegraph"; e.timer = d.dashWindup; e.dashAng = ang; }
      return;
    }
    case "telegraph":
      if (e.timer > d.dashWindup * 0.5) e.dashAng = ang; // tracks you, then locks
      e.face = e.dashAng;
      e.timer--;
      if (e.timer <= 0) { e.state = "dash"; e.timer = d.dashTicks; e.hitDone = false; }
      return;
    case "dash": {
      var sp = d.dashSpeed * (p2 ? 1.15 : 1);
      var m = moveEnemy(e, Math.cos(e.dashAng) * sp, Math.sin(e.dashAng) * sp);
      e.moving = true;
      if (!e.hitDone && rectsOverlap(PlayerX, PlayerY, PlayerWidth, PlayerHeight,
                                     e.x - e.w / 2, e.y - e.h / 2, e.w, e.h)) {
        damagePlayer(d.dashDmg * e.dmgMult);
        e.hitDone = true;
      }
      e.timer--;
      if (e.timer <= 0 || m < 2) { e.state = "recover"; e.timer = p2 ? Math.round(d.recover * 0.6) : d.recover; }
      return;
    }
    case "recover":
      e.timer--;
      if (e.timer <= 0) { e.state = "circle"; e.timer = p2 ? d.circleTime2 : d.circleTime; }
      return;
    case "swing":
      e.face = ang;
      e.timer--;
      if (e.timer <= 0) {
        if (dist < d.swingRange + 14) damagePlayer(d.swingDmg * e.dmgMult);
        e.state = "circle"; e.timer = 30;
      }
      return;
    case "summon":
      e.flash = (e.timer % 6 < 3) ? 0.6 : 0;
      e.face = ang;
      if (e.timer === 17) {
        makeEnemy("grunt", Math.max(30, e.x - 46), e.y + 10);
        makeEnemy("grunt", Math.min(CANVAS_W - 30, e.x + 46), e.y + 10);
      }
      e.timer--;
      if (e.timer <= 0) { e.state = "circle"; e.timer = 30; }
      return;
  }
}

function updateEnemies() {
  var pcx = playerCenterX(), pcy = playerCenterY();
  for (var i = enemies.length - 1; i >= 0; i--) {
    var e = enemies[i];
    if (e.flash > 0 && e.state !== "summon") e.flash--;
    if (e.dead) {
      e.deathTimer++;
      if (e.deathTimer > CORPSE_TICKS && !e.boss) enemies.splice(i, 1);
      continue;
    }
    if (e.kbx || e.kby) {
      moveEnemy(e, e.kbx, e.kby);
      e.kbx *= 0.6; e.kby *= 0.6;
      if (Math.abs(e.kbx) < 0.3 && Math.abs(e.kby) < 0.3) { e.kbx = 0; e.kby = 0; }
    }
    var dx = pcx - e.x, dy = pcy - e.y;
    var dist = Math.sqrt(dx * dx + dy * dy) || 1;
    if (typeof extraEnemyAI === "function" && extraEnemyAI(e, dx, dy, dist)) continue;   // Step 7+ enemy types
    if (e.type === "grunt") updateGrunt(e, dx, dy, dist);
    else if (e.type === "spitter") updateSpitter(e, dx, dy, dist);
    else if (e.type === "rook") updateRook(e, dx, dy, dist);
  }
  // keep enemies from stacking on each other
  for (var a = 0; a < enemies.length; a++) {
    var A = enemies[a];
    if (A.dead || A.state === "spawn") continue;
    for (var b = a + 1; b < enemies.length; b++) {
      var B = enemies[b];
      if (B.dead || B.state === "spawn") continue;
      var ox = B.x - A.x, oy = B.y - A.y;
      var od = Math.sqrt(ox * ox + oy * oy) || 0.01;
      var minD = (A.w + B.w) / 2 - 4;
      if (od < minD) {
        var push = (minD - od) / 2;
        var ux = ox / od, uy = oy / od;
        if (!A.boss) moveEnemy(A, -ux * push, -uy * push);
        if (!B.boss) moveEnemy(B, ux * push, uy * push);
      }
    }
  }
}

function updateEnemyShots() {
  for (var i = enemyShots.length - 1; i >= 0; i--) {
    var s = enemyShots[i];
    s.x += s.vx; s.y += s.vy; s.life--;
    var dead = s.life <= 0 || s.x < 0 || s.x > CANVAS_W || s.y < 100 || s.y > CANVAS_H || pointBlocked(s.x, s.y);
    if (!dead && rectsOverlap(PlayerX + 2, PlayerY + 2, PlayerWidth - 4, PlayerHeight - 4, s.x - 5, s.y - 5, 10, 10)) {
      damagePlayer(s.dmg);
      dead = true;
    }
    if (dead) enemyShots.splice(i, 1);
  }
}

function updatePickups() {
  for (var i = pickups.length - 1; i >= 0; i--) {
    var p = pickups[i];
    if (p.ttl > 0) { p.ttl--; if (p.ttl === 0) { pickups.splice(i, 1); continue; } }
    if (rectsOverlap(PlayerX, PlayerY, PlayerWidth, PlayerHeight, p.x - 12, p.y - 12, 24, 24)) {
      if (p.type === "health") playerHealth = Math.min(maxHealth, playerHealth + p.value);
      else if (p.type === "armor") playerArmor += p.value;
      else if (p.type === "ammo") addAmmo("pistol", p.value);
      var special = p.special;
      pickups.splice(i, 1);
      if (special) { goExitReady(); return; }
    }
  }
}

function drawPickups() {
  for (var i = 0; i < pickups.length; i++) {
    var p = pickups[i];
    if (p.ttl > 0 && p.ttl < 60 && Math.floor(animClock / 3) % 2 === 0) continue; // blink before vanishing
    var bob = Math.sin(animClock * 0.2 + i) * 2;
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#000000";
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 9, 4, 0, 0, TWO_PI); ctx.fill();
    ctx.restore();
    var img = imgPickup[p.type];
    if (p.special) { // glow for the power-up room item
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(animClock * 0.3);
      ctx.fillStyle = "#f2c94c";
      ctx.beginPath(); ctx.arc(p.x, p.y + bob, 22, 0, TWO_PI); ctx.fill();
      ctx.restore();
    }
    if (imgReady(img)) ctx.drawImage(img, p.x - 12, p.y - 12 + bob, 24, 24);
    else { ctx.fillStyle = "#f2c94c"; ctx.fillRect(p.x - 8, p.y - 8 + bob, 16, 16); }
  }
}

function drawEnemyShots() {
  for (var i = 0; i < enemyShots.length; i++) {
    var s = enemyShots[i];
    if (imgReady(imgSpit)) ctx.drawImage(imgSpit, s.x - 8, s.y - 8, 16, 16);
    else { ctx.fillStyle = "#78dc50"; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, TWO_PI); ctx.fill(); }
  }
}

// Picks sheet + frame for an enemy this tick and draws it.
function drawEnemy(e) {
  var d = e.def;
  var w = d.weapon;
  var anim = "idle", frame = 0, alpha = 1;
  var dir = angleToDir(e.face);
  var clockFrame = function (meta) { return Math.floor(animClock / meta.tpf) % meta.frames; };

  if (e.dead) {
    anim = "death";
    frame = Math.min(ANIM_META.death.frames - 1, Math.floor(e.deathTimer / ANIM_META.death.tpf));
    if (!e.boss && e.deathTimer > CORPSE_TICKS - 20) alpha = (CORPSE_TICKS - e.deathTimer) / 20;
  } else if (e.state === "spawn") {
    anim = "idle"; frame = 0; alpha = 1 - e.timer / SPAWN_TICKS;
  } else if (e.type === "grunt" && (e.state === "windup" || e.state === "recover")) {
    anim = "slash";
    frame = e.state === "recover" ? 2 : Math.min(2, Math.floor((1 - e.timer / e.atkTotal) * 3));
  } else if (e.type === "spitter" && (e.state === "aim" || e.fireFlash > 0)) {
    anim = "shoot"; frame = e.fireFlash > 0 ? 0 : 1;
  } else if (e.type === "rook" && e.state === "swing") {
    anim = "slash"; frame = Math.min(2, Math.floor((1 - e.timer / e.atkTotal) * 3));
  } else if (e.type === "rook" && e.state === "telegraph") {
    anim = "slash"; frame = 0;
  } else if (e.type === "rook" && e.state === "dash") {
    anim = "sprint"; frame = clockFrame(ANIM_META.sprint);
  } else if (e.type === "rook" && e.state === "recover") {
    anim = "slash"; frame = 2;
  } else if (e.moving) {
    anim = "walk"; frame = clockFrame(ANIM_META.walk);
  } else {
    anim = "idle"; frame = clockFrame(ANIM_META.idle);
  }
  if (e.animOv && !e.dead && e.state !== "spawn") { anim = e.animOv.a; frame = e.animOv.f; }   // Step 7+ attack poses
  var img = sheetImg("enemies", e.type, w, anim);
  var flash = e.flash > 0 ? e.flash / 4 : 0;
  drawFrameRaw(img, frame, dir, e.x, e.y, d.scale, flash, alpha);

  // small health bar once a regular enemy has been hurt
  if (!e.dead && !e.boss && e.hp < e.maxHp && e.state !== "spawn") {
    var bw = 30;
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(e.x - bw / 2, e.y - e.h / 2 - 18, bw, 4);
    ctx.fillStyle = "#eb5757"; ctx.fillRect(e.x - bw / 2, e.y - e.h / 2 - 18, bw * Math.max(0, e.hp) / e.maxHp, 4);
  }
}

// Ground telegraphs so every attack can be read and dodged.
function drawTelegraphs() {
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead) continue;
    if (e.type === "rook" && e.state === "telegraph") {
      var t = 1 - e.timer / e.def.dashWindup;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.dashAng);
      ctx.fillStyle = "rgba(235,60,60," + (0.18 + 0.3 * t) + ")";
      ctx.fillRect(0, -18, 300, 36);
      ctx.strokeStyle = "rgba(255,120,120,0.9)";
      ctx.lineWidth = 2;
      ctx.strokeRect(0, -18, 300, 36);
      ctx.restore();
    } else if (e.type === "spitter" && e.state === "aim") {
      var tt = 1 - e.timer / e.atkTotal;
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.5 * tt;
      ctx.strokeStyle = "#8be85c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 14 + 6 * (1 - tt), 0, TWO_PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(e.face) * 70, e.y + Math.sin(e.face) * 70);
      ctx.stroke();
      ctx.restore();
    } else if (e.type === "grunt" && e.state === "windup") {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = "#ff6b6b";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.def.strikeRange * (1 - e.timer / e.atkTotal * 0.5), 0, TWO_PI); ctx.stroke();
      ctx.restore();
    } else if (e.type === "rook" && e.state === "swing") {
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = "#ff4b4b";
      ctx.beginPath(); ctx.arc(e.x, e.y, e.def.swingRange + 14, 0, TWO_PI); ctx.fill();
      ctx.restore();
    }
  }
}

// Enemies + player sorted by their feet so whoever is lower is drawn on top.
function drawActors() {
  var i;
  for (i = 0; i < enemies.length; i++) if (enemies[i].dead) drawEnemy(enemies[i]); // corpses on the floor
  var list = [];
  for (i = 0; i < enemies.length; i++) {
    if (enemies[i].dead) continue;
    (function (e) { list.push({ y: e.y + e.h / 2, fn: function () { drawEnemy(e); } }); })(enemies[i]);
  }
  list.push({ y: PlayerY + PlayerHeight, fn: function () { drawPlayerSprite(playerCenterX(), playerCenterY()); } });
  list.sort(function (a, b) { return a.y - b.y; });
  for (i = 0; i < list.length; i++) list[i].fn();
}

function drawBossBar() {
  var boss = null;
  for (var i = 0; i < enemies.length; i++) if (enemies[i].boss && !enemies[i].dead) boss = enemies[i];
  if (!boss || boss.state === "spawn") return;
  var bx = 230, by = 166, bw = 180, bh = 10;
  ctx.fillStyle = "rgba(10,10,14,0.8)"; ctx.fillRect(bx - 3, by - 14, bw + 6, bh + 18);
  ctx.fillStyle = "#e0e0e0"; ctx.font = "bold 10px Arial"; ctx.textAlign = "center";
  ctx.fillText(boss.def.name.toUpperCase(), bx + bw / 2, by - 3);
  ctx.fillStyle = "#3a1414"; ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = boss.hp <= boss.maxHp * 0.5 ? "#ff8c42" : "#eb5757";
  ctx.fillRect(bx, by, bw * Math.max(0, boss.hp) / boss.maxHp, bh);
  ctx.strokeStyle = "#e0e0e0"; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, bh);
}

function drawBossIntro() {
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.boss && e.state === "intro") {
      var fade = Math.min(1, e.timer / 12, (ROOK_INTRO_TICKS - e.timer) / 12);
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = "rgba(0,0,0,0.7)";
      ctx.fillRect(0, 196, CANVAS_W, 92);
      ctx.fillStyle = "#eb5757"; ctx.font = "bold 36px Arial"; ctx.textAlign = "center";
      ctx.fillText(e.def.name.toUpperCase(), CANVAS_W / 2, 242);
      ctx.fillStyle = "#e0e0e0"; ctx.font = "italic 16px Arial";
      ctx.fillText(e.def.title, CANVAS_W / 2, 270);
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------------
// ENCOUNTER: POWER-UP (supply crate yard)
// ---------------------------------------------------------------------
function placePlayerAtStart() {
  var s = (currentArena && currentArena.playerStart) ? currentArena.playerStart : [320, 436];
  PlayerX = s[0] - PlayerWidth / 2;
  PlayerY = s[1] - PlayerHeight / 2;
  aimAngle = -Math.PI / 2;
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function resetPowerup() {
  var spots = currentArena.itemSpots;
  var spot = spots[Math.floor(Math.random() * spots.length)];
  var roll = Math.random();
  var type = roll < 0.34 ? "health" : roll < 0.67 ? "armor" : "ammo";
  pickups = [{ x: spot[0], y: spot[1], type: type, ttl: -1, special: true, value: POWERUP_VALUES[type] }];
  placePlayerAtStart();
}

function updatePowerup() {
  movePlayer();
}

function headlineText(text, color) {
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.font = "bold 15px Arial";
  var w = ctx.measureText(text).width + 24;
  roundRect(ctx, CANVAS_W / 2 - w / 2, 126, w, 24, 8); ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.fillText(text, CANVAS_W / 2, 143);
}

// ---------------------------------------------------------------------
// ENCOUNTER: TRAP (survive three waves)
// ---------------------------------------------------------------------
var wave = { index: -1, queue: [], spawnTimer: 0, pause: 0, bannerTimer: 0 };

function resetTrap() {
  wave.index = -1; wave.queue = []; wave.spawnTimer = 0; wave.pause = 30; wave.bannerTimer = 0;
  placePlayerAtStart();
}

function buildWaveQueue(i) {
  var q = TRAP_WAVES[Math.min(i, TRAP_WAVES.length - 1)].slice();
  for (var k = 1; k < level; k++) q.push("grunt");
  return shuffleArray(q);
}

function startWave(i) {
  wave.index = i;
  wave.queue = buildWaveQueue(i);
  wave.spawnTimer = 0;
  wave.bannerTimer = 44;
}

function updateTrap() {
  movePlayer();
  updateEnemies();
  if (wave.bannerTimer > 0) wave.bannerTimer--;

  if (wave.pause > 0) {
    wave.pause--;
    if (wave.pause === 0) startWave(wave.index + 1);
    return;
  }
  if (wave.queue.length > 0) {
    wave.spawnTimer--;
    if (wave.spawnTimer <= 0) {
      var typeId = wave.queue.shift();
      var p = spawnPointFor(typeId);
      makeEnemy(typeId, p[0], p[1]);
      wave.spawnTimer = 10;
    }
  } else if (aliveEnemies() === 0 && !playerDead) {
    if (wave.index >= TRAP_WAVES.length - 1) goExitReady();
    else wave.pause = 44;
  }
}

function drawTrapOverlay() {
  var left = aliveEnemies() + wave.queue.length;
  var n = Math.max(1, wave.index + 1);
  headlineText("Trap Door - survive!  Wave " + Math.min(n, TRAP_WAVES.length) + " / " + TRAP_WAVES.length +
               "  •  enemies left: " + left, "#eb5757");
  if (wave.bannerTimer > 0 && wave.index >= 0) {
    var a = Math.min(1, wave.bannerTimer / 14);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 40px Arial"; ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(0,0,0,0.7)"; ctx.lineWidth = 5;
    var label = (wave.index === TRAP_WAVES.length - 1) ? "FINAL WAVE" : "WAVE " + (wave.index + 1);
    ctx.strokeText(label, CANVAS_W / 2, 230);
    ctx.fillText(label, CANVAS_W / 2, 230);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------
// ENCOUNTER: WAR ROOM (duel with Captain Rook)
// ---------------------------------------------------------------------
function resetWarroom() {
  var b = currentArena.bossSpawn || [320, 210];
  makeEnemy("rook", b[0], b[1]);
  placePlayerAtStart();
}

function updateWarroom() {
  movePlayer();
  updateEnemies();
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.boss && e.dead && e.deathTimer >= 34 && !playerDead) { goExitReady(); return; }
  }
}

function drawWarroomOverlay() {
  headlineText("War Room - defeat Captain Rook", "#56ccf2");
  drawBossBar();
}

// ---------------------------------------------------------------------
// ENCOUNTER: SURVIVAL (endless, after the last campaign level - no doors)
// Waves get bigger and every enemy gets tougher. A perk is offered every
// SURVIVAL.upgradeEvery waves. The run ends when you die; wave + time are
// saved as your best.
// ---------------------------------------------------------------------
function newSurvival() { return { wave: 0, ticks: 0, queue: [], spawnTimer: 0, pause: 24, bannerTimer: 0, newBest: false }; }
var survival = newSurvival();
var SURVIVAL_BEST_KEY = "warroom_survival_best";

function loadSurvivalBest() {
  try { var o = JSON.parse(localStorage.getItem(SURVIVAL_BEST_KEY)); if (o && o.wave) return o; } catch (e) {}
  return null;
}

// Called when a survival run ends. Better = more waves, then more time.
function recordSurvival() {
  var best = loadSurvivalBest();
  var better = !best || survival.wave > best.wave || (survival.wave === best.wave && survival.ticks > best.ticks);
  survival.newBest = better;
  if (better) {
    try { localStorage.setItem(SURVIVAL_BEST_KEY, JSON.stringify({ wave: survival.wave, ticks: survival.ticks })); } catch (e) {}
  }
}

function resetSurvivalRoom() {
  survival = newSurvival();
  placePlayerAtStart();
}

function buildSurvivalQueue(n) {
  var g = SURVIVAL.startGrunts + Math.floor(n * SURVIVAL.gruntsPerWave);
  var s = n >= SURVIVAL.spitterFrom
    ? Math.min(SURVIVAL.spitterCap, 1 + Math.floor((n - SURVIVAL.spitterFrom) / SURVIVAL.spitterEvery)) : 0;
  var q = [], i;
  for (i = 0; i < g; i++) q.push("grunt");
  for (i = 0; i < s; i++) q.push("spitter");
  return shuffleArray(q);
}

function startSurvivalWave() {
  survival.wave++;
  survival.queue = buildSurvivalQueue(survival.wave);
  survival.spawnTimer = 0;
  survival.bannerTimer = 44;
}

function updateSurvival() {
  movePlayer();
  updateEnemies();
  survival.ticks++;
  if (survival.bannerTimer > 0) survival.bannerTimer--;

  if (survival.pause > 0) {
    survival.pause--;
    if (survival.pause === 0) startSurvivalWave();
    return;
  }
  if (survival.queue.length > 0) {
    survival.spawnTimer--;
    if (survival.spawnTimer <= 0 && aliveEnemies() < 14) {
      var typeId = survival.queue.shift();
      var p = spawnPointFor(typeId);
      makeEnemy(typeId, p[0], p[1]);
      survival.spawnTimer = 10;
    }
  } else if (aliveEnemies() === 0 && !playerDead) {
    // wave cleared: sweep up the XP, drop a supply, maybe offer a perk
    vacuumOrbs();
    dropSurvivalSupply();
    survival.pause = SURVIVAL.wavePause;
    if (survival.wave % SURVIVAL.upgradeEvery === 0) {
      openUpgrade(1, function () { gameState = "encounter"; clearPointerInput(); });
    }
  }
}

function dropSurvivalSupply() {
  var pts = (currentArena && currentArena.spawns.length) ? currentArena.spawns : [[320, 300]];
  var p = pts[Math.floor(Math.random() * pts.length)];
  var r = Math.random();
  var type = r < 0.45 ? "health" : r < 0.9 ? "ammo" : "armor";
  pickups.push({ x: p[0], y: p[1], type: type, ttl: 400, special: false, value: PICKUP_VALUES[type] });
}

function drawSurvivalOverlay() {
  var left = aliveEnemies() + survival.queue.length;
  headlineText("Survival  •  Wave " + Math.max(1, survival.wave) + "  •  " + fmtTime(survival.ticks) +
               "  •  enemies left: " + left, "#e07a5f");
  if (survival.bannerTimer > 0 && survival.wave > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, survival.bannerTimer / 14);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 40px Arial"; ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(0,0,0,0.7)"; ctx.lineWidth = 5;
    ctx.strokeText("WAVE " + survival.wave, CANVAS_W / 2, 230);
    ctx.fillText("WAVE " + survival.wave, CANVAS_W / 2, 230);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------
// ENCOUNTER DISPATCH
// ---------------------------------------------------------------------
var roomTicks = 0;   // ticks spent in the current room (Speed bonus)

function startEncounter(type) {
  encounterType = type;
  gameState = "encounter";
  clearPointerInput(); // a click that opened the door must not start walking
  bullets = []; enemies = []; enemyShots = []; pickups = []; orbs = []; particles = [];
  fireCooldown = 0; shootAnimTimer = 0; reloadTimer = 0; attackAnimTimer = 0; playerAtkCooldown = 0;
  playerInvuln = 0;
  roomTicks = 0;
  setArena(type === "survival" ? SURVIVAL.arena : LEVEL_ARENAS[type]);
  if (type === "powerup") resetPowerup();
  else if (type === "trap") resetTrap();
  else if (type === "warroom") resetWarroom();
  else if (type === "survival") resetSurvivalRoom();
}

function updateEncounterRoom() {
  roomTicks++;
  if (encounterType === "powerup") updatePowerup();
  else if (encounterType === "trap") updateTrap();
  else if (encounterType === "warroom") updateWarroom();
  else if (encounterType === "survival") updateSurvival();
  if (gameState === "encounter") { updateEnemyShots(); updatePickups(); updateOrbs(); }
}

function drawEncounterScene() {
  drawArena();
  drawPickups();
  drawOrbs();
  drawTelegraphs();
  drawActors();
  drawAttackSwing(playerCenterX(), playerCenterY());
  drawMuzzleFlash();
  drawBullets();
  drawEnemyShots();
  drawParticles();
  drawMoveTarget();
  if (encounterType === "powerup") headlineText("Power-Up Door - grab the glowing supply", "#f2c94c");
  else if (encounterType === "trap") drawTrapOverlay();
  else if (encounterType === "warroom") { drawWarroomOverlay(); drawBossIntro(); }
  else if (encounterType === "survival") drawSurvivalOverlay();
}

// ---------------------------------------------------------------------
// EXIT READY / LEVEL PROGRESSION / DEATH
// ---------------------------------------------------------------------
var exitGlowPhase = 0;

function goExitReady() {
  gameState = "exitReady";
  exitGlowPhase = 0;
  bullets = [];
  enemyShots = [];
  spaceHeld = false;
  mouseAttackHeld = false;
  playerMoving = false;
  playerSprinting = false;
  vacuumOrbs();
}

// A level finishes when the player goes through a Trap or War Room door.
// A Power-Up door leads to a bonus room where Trap or War Room must be chosen.
function advanceRoom() {
  if (encounterType === "powerup") {
    setupDoors(["trap", "warroom"], false);
    roomStage = 2;
    return;
  }
  beginTally();
}

// ----- tally: what the level earned ---------------------------------
var tally = null;

function beginTally() {
  var lv = level, lines = [];
  lines.push({ label: "XP collected", value: Math.floor(levelXp) });
  lines.push({ label: "Room cleared", value: TALLY.clear.base + TALLY.clear.perLevel * lv });
  if (!levelDamageTaken) lines.push({ label: "Flawless - no damage taken", value: TALLY.flawless.base + TALLY.flawless.perLevel * lv });
  var par = encounterType === "warroom" ? TALLY.speed.parWarroom : TALLY.speed.parTrap;
  if (roomTicks <= par) lines.push({ label: "Speed bonus (under " + fmtTime(par) + ")", value: TALLY.speed.base + TALLY.speed.perLevel * lv });
  var total = 0;
  for (var i = 0; i < lines.length; i++) total += lines[i].value;

  var before = rankInfo(xp);
  xp += total;
  levelXp = 0;
  var after = rankInfo(xp);
  trophies[lv - 1] = true;
  saveTrophiesIfAccount();

  tally = { lines: lines, total: total, timer: 0, rankBefore: before.rank, rankAfter: after.rank,
            xpBefore: xp - total, level: lv, name: levelName() };
  gameState = "tally";
  clearPointerInput();
}

function tallyDuration() { return (tally.lines.length + 1) * 16 + 24; }
function tallyDone() { return tally && tally.timer >= tallyDuration(); }

// ENTER / click: first press finishes the animation, the next moves on.
function tallyContinue() {
  if (!tally) return;
  if (!tallyDone()) { tally.timer = tallyDuration(); return; }
  var picks = 1 + (tally.rankAfter - tally.rankBefore);
  openUpgrade(picks, afterLevel);
}

// ----- upgrade: perk pick(s) ----------------------------------------
var upgrade = null;

function rollPerkChoices() {
  var pool = [];
  for (var i = 0; i < PERKS.length; i++) if (perkRank(PERKS[i].id) < PERK_MAX_RANK) pool.push(PERKS[i]);
  return shuffleArray(pool).slice(0, 3);
}

function openUpgrade(picks, onDone) {
  var choices = rollPerkChoices();
  if (!choices.length) { onDone(); return; }   // everything is maxed
  upgrade = { picks: picks, total: picks, choices: choices, onDone: onDone, lock: 8 };
  gameState = "upgrade";
  clearPointerInput();
}

function choosePerk(i) {
  if (gameState !== "upgrade" || !upgrade || upgrade.lock > 0 || i < 0 || i >= upgrade.choices.length) return;
  perkRanks[upgrade.choices[i].id] = perkRank(upgrade.choices[i].id) + 1;
  recomputeStats();
  upgrade.picks--;
  if (upgrade.picks > 0) {
    var more = rollPerkChoices();
    if (more.length) { upgrade.choices = more; upgrade.lock = 6; return; }
  }
  var done = upgrade.onDone;
  upgrade = null;
  done();
}

function afterLevel() {
  level++;
  if (level > LEVELS_TOTAL) { gameState = "gameComplete"; return; }
  playerHealth = maxHealth;
  playerArmor = stats.startArmor;
  startLevelDoors();
}

function startLevelDoors() {
  roomStage = 1;
  levelXp = 0;
  levelDamageTaken = false;
  setupDoors(["powerup", "trap", "warroom"], true);
}

// a brand new run (perks, XP and level all reset)
function restartGame() {
  gameMode = "campaign";
  level = 1;
  resetPerks();
  xp = 0; levelXp = 0;
  recomputeStats();
  playerHealth = maxHealth;
  playerArmor = stats.startArmor;
  resetPlayerStatus();
  resetWeapons();
  // trophies are a persistent account record and are NOT reset on a new run
}

// Death -> retry the CURRENT level from its first door. Perks and banked XP
// are kept; XP collected during the failed attempt is lost.
function retryLevel() {
  playerHealth = maxHealth;
  playerArmor = stats.startArmor;
  resetPlayerStatus();
  resetWeapons();
  startLevelDoors();
}

// Endless mode. fresh = from the menu (new build); otherwise it continues the
// build you finished the campaign with.
function startSurvival(fresh) {
  paused = false; pausedState = null; pausedEncounterType = null;
  if (fresh) { level = 1; resetPerks(); xp = 0; recomputeStats(); }
  gameMode = "survival";
  levelXp = 0; levelDamageTaken = false;
  playerHealth = maxHealth;
  playerArmor = stats.startArmor;
  resetPlayerStatus();
  resetWeapons();
  survival = newSurvival();
  startEncounter("survival");
}

// ---------------------------------------------------------------------
// PAUSE / MENU (pages: main / fighters / options)
// ---------------------------------------------------------------------
var menuButtons = [];
var menuPage = "main";

function isPausable() {
  return gameState === "doors" || gameState === "revealing" ||
         gameState === "encounter" || gameState === "exitReady" ||
         gameState === "tally" || gameState === "upgrade";
}

function pauseToMenu() {
  if (!isPausable()) return;
  pausedState = gameState;
  pausedEncounterType = encounterType;
  paused = true;
  clearPointerInput();
  menuPage = "main";
  gameState = "menu";
}

function resumeFromPause() {
  if (!paused) return;
  gameState = pausedState;
  encounterType = pausedEncounterType;
  paused = false;
  pausedState = null;
  pausedEncounterType = null;
  clearPointerInput();
}

function startNewCampaign() { restartGame(); startLevelDoors(); }

function overRect(x, y, w, h) {
  return mouseActive && mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
}

function drawMenuButton(label, x, y, w, h, onClick, color, border, disabled) {
  var hover = !disabled && overRect(x, y, w, h);
  ctx.save();
  ctx.globalAlpha = disabled ? 0.4 : 1;
  var g = ctx.createLinearGradient(0, y, 0, y + h);
  var base = color || "#2d7a52";
  g.addColorStop(0, hover ? "#ffffff22" : "#ffffff10");
  g.addColorStop(1, "#00000030");
  ctx.fillStyle = base;
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = hover ? "#ffffff" : (border || "#6fcf97"); ctx.lineWidth = hover ? 2.5 : 2;
  roundRect(ctx, x, y, w, h, 8); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold " + (h < 36 ? 13 : 18) + "px Arial";
  ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y + h / 2 + (h < 36 ? 5 : 6));
  ctx.restore();
  if (!disabled) menuButtons.push({ x: x, y: y, w: w, h: h, onClick: onClick });
}

function handleMenuClick(mx, my) {
  for (var i = 0; i < menuButtons.length; i++) {
    var b = menuButtons[i];
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { b.onClick(); return; }
  }
}

function wrapText(text, x, y, maxW, lh) {
  var words = text.split(" "), line = "", yy = y;
  for (var i = 0; i < words.length; i++) {
    var test = line ? line + " " + words[i] : words[i];
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = words[i]; yy += lh; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function drawBackdrop() {
  var g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, "#1b1e29"); g.addColorStop(1, "#0d0f14");
  ctx.fillStyle = g; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.strokeStyle = "rgba(255,255,255,0.035)"; ctx.lineWidth = 1;
  for (var x = 0; x < CANVAS_W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CANVAS_H); ctx.stroke(); }
  for (var y = 0; y < CANVAS_H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CANVAS_W, y); ctx.stroke(); }
}

function drawBackButton() {
  drawMenuButton("← Back", 10, 10, 70, 28, function () { menuPage = "main"; }, "#3a3f4d", "#9aa0ac");
}

// ----- main page ------------------------------------------------------
function drawMainPage() {
  ctx.textAlign = "center";
  ctx.fillStyle = "#000000"; ctx.font = "bold 46px Arial";
  ctx.fillText("WAR ROOM", CANVAS_W / 2 + 2, 52);
  ctx.fillStyle = "#f2c94c";
  ctx.fillText("WAR ROOM", CANVAS_W / 2, 50);
  ctx.fillStyle = "#9aa0ac"; ctx.font = "12px Arial";
  ctx.fillText("Account: " + (currentAccount || "Guest (progress not saved)"), CANVAS_W / 2, 70);

  // trophy row
  var n = LEVELS_TOTAL, boxW = 56, boxH = 38, gap = 10;
  var totalW = n * boxW + (n - 1) * gap;
  var startX = (CANVAS_W - totalW) / 2, boxY = 80;
  for (var i = 0; i < n; i++) {
    var bx = startX + i * (boxW + gap);
    ctx.fillStyle = trophies[i] ? "rgba(242,201,76,0.15)" : "rgba(255,255,255,0.04)";
    roundRect(ctx, bx, boxY, boxW, boxH, 8); ctx.fill();
    ctx.strokeStyle = trophies[i] ? "#f2c94c" : "#3a3f4d"; ctx.lineWidth = 2;
    roundRect(ctx, bx, boxY, boxW, boxH, 8); ctx.stroke();
    ctx.beginPath();
    ctx.fillStyle = trophies[i] ? "#f2c94c" : "#4a4f5c";
    drawStar(bx + boxW / 2, boxY + 16, 10, 5, 5);
    ctx.fill();
    ctx.fillStyle = trophies[i] ? "#f2c94c" : "#6b7280";
    ctx.font = "10px Arial"; ctx.textAlign = "center";
    ctx.fillText("Level " + (i + 1), bx + boxW / 2, boxY + boxH - 4);
  }

  // showcase of the chosen fighter
  var ch = currentCharacter();
  var dir = 2;
  if (mouseActive) dir = angleToDir(Math.atan2(mouseY - 215, mouseX - CANVAS_W / 2));
  drawPlayerSprite(CANVAS_W / 2, 216, "blade_idle", dir, ch.id, 2.2);
  ctx.textAlign = "center";
  ctx.fillStyle = "#e0e0e0"; ctx.font = "bold 15px Arial";
  ctx.fillText(ch.name + "  •  " + ch.role, CANVAS_W / 2, 288);
  ctx.fillStyle = "#9aa0ac"; ctx.font = "11px Arial";
  var best = loadSurvivalBest();
  ctx.fillText(ch.blade + "  /  " + ch.gun + (best ? "     •     Survival best: wave " + best.wave + " (" + fmtTime(best.ticks) + ")" : ""), CANVAS_W / 2, 303);

  var cx = CANVAS_W / 2;
  if (paused) {
    drawMenuButton("Resume", cx - 120, 314, 240, 40, resumeFromPause);
    drawMenuButton("Fighters", cx - 120, 360, 118, 32, function () { menuPage = "fighters"; }, "#2b4a6a", "#56ccf2");
    drawMenuButton("Options", cx + 2, 360, 118, 32, function () { menuPage = "options"; }, "#2b4a6a", "#56ccf2");
    drawMenuButton("New Game", cx - 120, 398, 240, 32, startNewCampaign, "#5a3a2b", "#e0a060");
    drawMenuButton("Survival (new run)", cx - 120, 436, 240, 32, function () { startSurvival(true); }, "#5a2b2b", "#eb5757");
  } else {
    drawMenuButton("Play", cx - 120, 318, 240, 44, startNewCampaign);
    drawMenuButton("Fighters", cx - 120, 370, 118, 34, function () { menuPage = "fighters"; }, "#2b4a6a", "#56ccf2");
    drawMenuButton("Options", cx + 2, 370, 118, 34, function () { menuPage = "options"; }, "#2b4a6a", "#56ccf2");
    drawMenuButton("Survival (endless)", cx - 120, 412, 240, 34, function () { startSurvival(true); }, "#5a2b2b", "#eb5757");
  }
  ctx.fillStyle = "#6b7280"; ctx.font = "11px Arial"; ctx.textAlign = "center";
  ctx.fillText("WASD also moves • SHIFT sprint • SPACE attack • 1/2 or wheel weapon • R reload • F fullscreen • Esc/P pause", CANVAS_W / 2, 474);
}

// ----- fighters page --------------------------------------------------
var STAT_ROWS = [
  { k: "speed", label: "Move speed" }, { k: "strength", label: "Strength" },
  { k: "meleeSpeed", label: "Blade speed" }, { k: "fireRate", label: "Fire rate" },
  { k: "reload", label: "Reload speed" }, { k: "mag", label: "Magazine" },
  { k: "reserve", label: "Reserve ammo" }, { k: "hp", label: "Max health", add: true },
  { k: "armor", label: "Start armor", add: true }, { k: "stamina", label: "Stamina" },
  { k: "magnet", label: "XP magnet" }, { k: "xp", label: "XP gain" }
];

// -> { frac 0..1 (0.5 = average), text }
function statDisplay(row, mods) {
  var m = mods || {};
  if (row.add) {
    var v = m[row.k] || 0;
    return { frac: Math.max(0.04, Math.min(1, 0.5 + v / 80)), text: v ? (v > 0 ? "+" : "") + v : "avg" };
  }
  var r = m[row.k] === undefined ? 1 : m[row.k];
  var pct = Math.round((r - 1) * 100);
  return { frac: Math.max(0.04, Math.min(1, 0.5 + (r - 1) * 1.4)), text: pct ? (pct > 0 ? "+" : "") + pct + "%" : "avg" };
}

function drawFightersPage() {
  ctx.textAlign = "center"; ctx.fillStyle = "#f2c94c"; ctx.font = "bold 20px Arial";
  ctx.fillText("CHOOSE YOUR FIGHTER", CANVAS_W / 2, 30);
  drawBackButton();

  var cardW = 96, cardH = 96, gap = 4, y = 44;
  var startX = (CANVAS_W - (CHARACTERS.length * cardW + (CHARACTERS.length - 1) * gap)) / 2;
  for (var i = 0; i < CHARACTERS.length; i++) {
    var c = CHARACTERS[i], x = startX + i * (cardW + gap);
    var selected = settings.character === c.id, hover = overRect(x, y, cardW, cardH);
    ctx.save();
    if (paused && !selected) ctx.globalAlpha = 0.45;
    ctx.fillStyle = selected ? "rgba(242,201,76,0.18)" : hover ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.04)";
    roundRect(ctx, x, y, cardW, cardH, 10); ctx.fill();
    ctx.strokeStyle = selected ? "#f2c94c" : hover ? "#9aa0ac" : "#3a3f4d";
    ctx.lineWidth = selected ? 3 : 2;
    roundRect(ctx, x, y, cardW, cardH, 10); ctx.stroke();
    var dir = 2;
    if ((selected || hover) && mouseActive) dir = angleToDir(Math.atan2(mouseY - (y + 42), mouseX - (x + cardW / 2)));
    drawPlayerSprite(x + cardW / 2, y + 44, "blade_idle", dir, c.id, 1.35);
    ctx.fillStyle = selected ? "#f2c94c" : "#e0e0e0";
    ctx.font = "bold 12px Arial"; ctx.textAlign = "center";
    ctx.fillText(c.name, x + cardW / 2, y + cardH - 8);
    ctx.restore();
    (function (id) { menuButtons.push({ x: x, y: y, w: cardW, h: cardH, onClick: function () { selectCharacter(id); } }); })(c.id);
  }
  if (paused) {
    ctx.fillStyle = "#e0a060"; ctx.font = "11px Arial"; ctx.textAlign = "center";
    ctx.fillText("Fighter is locked during a run — choose \"New Game\" to switch.", CANVAS_W / 2, 146);
  }

  var ch = currentCharacter();
  // left: portrait + blurb + weapons
  drawPanel(22, 152, 256, 312, 12);
  var dir2 = mouseActive ? angleToDir(Math.atan2(mouseY - 232, mouseX - 150)) : 2;
  drawPlayerSprite(150, 230, "blade_idle", dir2, ch.id, 2.3);
  ctx.textAlign = "center"; ctx.fillStyle = "#f2c94c"; ctx.font = "bold 20px Arial";
  ctx.fillText(ch.name, 150, 322);
  ctx.fillStyle = "#56ccf2"; ctx.font = "bold 12px Arial";
  ctx.fillText(ch.role.toUpperCase(), 150, 338);
  ctx.fillStyle = "#c8ccd4"; ctx.font = "12px Arial"; ctx.textAlign = "center";
  wrapText(ch.blurb, 150, 358, 226, 15);
  var wi = [["blade", ch.blade], ["gun", ch.gun]];
  for (var k = 0; k < 2; k++) {
    var wy = 408 + k * 28;
    var ic = charImg(wi[k][0], ch.id);
    if (imgReady(ic)) ctx.drawImage(ic, 40, wy - 4, 28, 28);
    ctx.textAlign = "left"; ctx.fillStyle = "#e0e0e0"; ctx.font = "bold 12px Arial";
    ctx.fillText(wi[k][1], 74, wy + 15);
    ctx.fillStyle = "#6b7280"; ctx.font = "10px Arial";
    ctx.fillText(k === 0 ? "melee" : "ranged", 190, wy + 15);
  }

  // right: stat bars
  drawPanel(288, 152, 330, 312, 12);
  ctx.textAlign = "left"; ctx.fillStyle = "#9aa0ac"; ctx.font = "bold 11px Arial";
  ctx.fillText("STATS  (centre line = average fighter)", 302, 172);
  for (var r = 0; r < STAT_ROWS.length; r++) {
    var row = STAT_ROWS[r], d = statDisplay(row, ch.mods), ry = 190 + r * 22;
    ctx.fillStyle = "#c8ccd4"; ctx.font = "12px Arial"; ctx.textAlign = "left";
    ctx.fillText(row.label, 302, ry + 10);
    var bx = 410, bw = 150;
    ctx.fillStyle = "rgba(255,255,255,0.08)"; roundRect(ctx, bx, ry, bw, 11, 4); ctx.fill();
    var col = d.frac > 0.52 ? "#4fbf7f" : d.frac < 0.48 ? "#d86060" : "#7a808c";
    ctx.fillStyle = col; roundRect(ctx, bx, ry, Math.max(6, bw * d.frac), 11, 4); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.fillRect(bx + bw / 2 - 1, ry - 2, 2, 15);
    ctx.fillStyle = col; ctx.font = "bold 11px Arial"; ctx.textAlign = "right";
    ctx.fillText(d.text, 610, ry + 10);
  }
}

// ----- options page ---------------------------------------------------
function drawOptionsPage() {
  ctx.textAlign = "center"; ctx.fillStyle = "#f2c94c"; ctx.font = "bold 20px Arial";
  ctx.fillText("OPTIONS", CANVAS_W / 2, 30);
  drawBackButton();
  drawPanel(60, 56, 520, 400, 12);

  ctx.textAlign = "left"; ctx.fillStyle = "#9aa0ac"; ctx.font = "bold 11px Arial";
  ctx.fillText("MOUSE", 84, 82);
  var label = settings.leftClickAttacks
    ? "LEFT click attacks  •  RIGHT click (hold) moves"
    : "LEFT click (hold) moves  •  RIGHT click attacks";
  drawMenuButton(label, 84, 92, 472, 32, toggleLeftClickMode, "#2b4a6a", "#56ccf2");
  ctx.fillStyle = "#6b7280"; ctx.font = "11px Arial"; ctx.textAlign = "center";
  ctx.fillText("click to swap the buttons", CANVAS_W / 2, 140);

  ctx.textAlign = "left"; ctx.fillStyle = "#9aa0ac"; ctx.font = "bold 11px Arial";
  ctx.fillText("SCREEN", 84, 170);
  drawMenuButton(document.fullscreenElement ? "Exit fullscreen  (F)" : "Fullscreen  (F)", 84, 180, 472, 32, toggleFullscreen, "#2b4a6a", "#56ccf2");

  ctx.textAlign = "left"; ctx.fillStyle = "#9aa0ac"; ctx.font = "bold 11px Arial";
  ctx.fillText("CONTROLS", 84, 246);
  var lines = [
    ["Move", "WASD / arrows, or hold the move mouse button"],
    ["Aim", "mouse (your character always faces the cursor)"],
    ["Attack", "Space or the attack mouse button (pistol repeats when held)"],
    ["Sprint", "hold Shift (drains stamina)"],
    ["Weapons", "1 / 2 or the mouse wheel;  R reloads"],
    ["Perk screen", "click a card or press 1 / 2 / 3"],
    ["Pause / menu", "Esc or P"],
    ["Fullscreen", "F"]
  ];
  for (var i = 0; i < lines.length; i++) {
    ctx.fillStyle = "#e0e0e0"; ctx.font = "bold 12px Arial";
    ctx.fillText(lines[i][0], 84, 270 + i * 22);
    ctx.fillStyle = "#9aa0ac"; ctx.font = "12px Arial";
    ctx.fillText(lines[i][1], 186, 270 + i * 22);
  }
}

function drawMenuScreen() {
  drawBackdrop();
  menuButtons = [];
  if (menuPage === "fighters") drawFightersPage();
  else if (menuPage === "options") drawOptionsPage();
  else drawMainPage();
}

// ---------------------------------------------------------------------
// OTHER SCREENS
// ---------------------------------------------------------------------
function drawDoorsScreen() {
  ctx.fillStyle = "#14161c";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.fillStyle = "#e0e0e0";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "center";
  var headline;
  if (roomStage === 2) headline = doorsInteractive ? "Bonus Room - choose Trap or War Room" : "Preparing...";
  else headline = doorsInteractive ? "Choose a door..." : "Shuffling...";
  ctx.fillText(headline, CANVAS_W / 2, 126);

  for (var i = 0; i < doorSlots.length; i++) {
    var d = doorSlots[i];
    var img = d.revealed ? imageForType(d.type) : imgDoorClosed;
    if (img.complete) ctx.drawImage(img, d.x, DOOR_Y, DOOR_W, DOOR_H);
    else { ctx.fillStyle = "#3a3f4d"; ctx.fillRect(d.x, DOOR_Y, DOOR_W, DOOR_H); }
  }

  drawPlayerSprite(CANVAS_W / 2, CANVAS_H - 40, weaponPrefix() + "_idle", 6);
}

function drawRevealingScreen() {
  drawDoorsScreen();
  var d = doorSlots[selectedDoorIndex];
  var label = d.type === "powerup" ? "POWER-UP!" : d.type === "trap" ? "TRAP!" : "WAR ROOM!";
  var color = d.type === "powerup" ? "#f2c94c" : d.type === "trap" ? "#eb5757" : "#56ccf2";

  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.restore();

  ctx.fillStyle = color;
  ctx.font = "bold 34px Arial";
  ctx.textAlign = "center";
  ctx.fillText(label, CANVAS_W / 2, CANVAS_H / 2);
}

function drawExitReadyScreen(bgDrawFn) {
  bgDrawFn();
  exitGlowPhase += 0.15;
  var glow = 0.5 + 0.5 * Math.sin(exitGlowPhase);
  ctx.save();
  ctx.globalAlpha = 0.25 + 0.25 * glow;
  ctx.fillStyle = "#6fcf97";
  ctx.fillRect(0, 100, CANVAS_W, CANVAS_H - 100);
  ctx.restore();

  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(0, 156, CANVAS_W, 34);
  ctx.fillStyle = "#6fcf97";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "center";
  ctx.fillText("Cleared! Press ENTER to exit through the door.", CANVAS_W / 2, 180);
}

// ----- tally ----------------------------------------------------------
function drawTallyScreen() {
  drawBackdrop();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f2c94c"; ctx.font = "bold 30px Arial";
  ctx.fillText("LEVEL " + tally.level + " CLEARED", CANVAS_W / 2, 62);
  ctx.fillStyle = "#9aa0ac"; ctx.font = "13px Arial";
  ctx.fillText(tally.name + "  •  trophy earned", CANVAS_W / 2, 84);

  drawPanel(130, 104, 380, 252, 12);
  var shown = 0;
  for (var i = 0; i < tally.lines.length; i++) {
    var line = tally.lines[i];
    var p = Math.max(0, Math.min(1, (tally.timer - i * 16) / 14));
    if (p <= 0) continue;
    shown++;
    var y = 138 + i * 34;
    ctx.save();
    ctx.globalAlpha = p;
    ctx.textAlign = "left"; ctx.fillStyle = "#e0e0e0"; ctx.font = "15px Arial";
    ctx.fillText(line.label, 154, y);
    ctx.textAlign = "right"; ctx.fillStyle = "#8ae0b0"; ctx.font = "bold 16px Arial";
    ctx.fillText("+" + Math.round(line.value * p) + " XP", 486, y);
    ctx.restore();
  }
  var tp = Math.max(0, Math.min(1, (tally.timer - tally.lines.length * 16) / 14));
  if (tp > 0) {
    var ty = 138 + tally.lines.length * 34 + 6;
    ctx.save();
    ctx.globalAlpha = tp;
    ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.beginPath(); ctx.moveTo(154, ty - 20); ctx.lineTo(486, ty - 20); ctx.stroke();
    ctx.textAlign = "left"; ctx.fillStyle = "#f2c94c"; ctx.font = "bold 18px Arial";
    ctx.fillText("TOTAL", 154, ty + 4);
    ctx.textAlign = "right"; ctx.font = "bold 22px Arial";
    ctx.fillText("+" + Math.round(tally.total * tp) + " XP", 486, ty + 4);
    ctx.restore();
  }

  // rank bar
  var f = Math.min(1, tally.timer / tallyDuration());
  var shownXp = tally.xpBefore + tally.total * f;
  var ri = rankInfo(shownXp);
  ctx.textAlign = "left"; ctx.fillStyle = "#c8ccd4"; ctx.font = "bold 13px Arial";
  ctx.fillText("RANK " + ri.rank, 130, 388);
  ctx.fillStyle = "rgba(255,255,255,0.10)"; roundRect(ctx, 130, 396, 380, 16, 6); ctx.fill();
  ctx.fillStyle = "#8a6be0"; roundRect(ctx, 130, 396, Math.max(6, 380 * ri.into / ri.need), 16, 6); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1; roundRect(ctx, 130, 396, 380, 16, 6); ctx.stroke();
  ctx.textAlign = "right"; ctx.fillStyle = "#9aa0ac"; ctx.font = "11px Arial";
  ctx.fillText(Math.floor(ri.into) + " / " + ri.need + " to next rank", 510, 388);
  var gained = tally.rankAfter - tally.rankBefore;
  if (tallyDone() && gained > 0) {
    ctx.textAlign = "center"; ctx.fillStyle = "#c8b4ff"; ctx.font = "bold 16px Arial";
    ctx.fillText("RANK UP!  +" + gained + " bonus perk pick" + (gained > 1 ? "s" : ""), CANVAS_W / 2, 436);
  }
  ctx.textAlign = "center"; ctx.fillStyle = tallyDone() ? "#6fcf97" : "#6b7280"; ctx.font = "bold 14px Arial";
  ctx.fillText(tallyDone() ? "Press ENTER to choose your perk" : "ENTER to skip", CANVAS_W / 2, 462);
}

// ----- upgrade (perk pick) --------------------------------------------
var PERK_CARD = { w: 188, h: 290, gap: 10, y: 96 };

function perkBonusText(id, rank) {
  switch (id) {
    case "speed":    return "+" + 6 * rank + "% move speed";
    case "strength": return "+" + 8 * rank + "% damage";
    case "meleeCd":  return "+" + 7 * rank + "% blade speed";
    case "fireRate": return "+" + 7 * rank + "% fire rate";
    case "reload":   return "+" + 10 * rank + "% reload speed";
    case "ammo":     return "+" + 2 * rank + " mag, +" + 8 * rank + " reserve";
    case "sprint":   return "+" + 20 * rank + "% regen, -" + 3 * rank + " delay";
    case "vitality": return "+" + 10 * rank + " max health";
    case "magnet":   return "+" + 25 * rank + "% pickup radius";
    case "scholar":  return "+" + 10 * rank + "% XP gained";
  }
  return "";
}

function drawUpgradeScreen() {
  drawBackdrop();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f2c94c"; ctx.font = "bold 30px Arial";
  ctx.fillText("CHOOSE A PERK", CANVAS_W / 2, 52);
  ctx.fillStyle = "#9aa0ac"; ctx.font = "13px Arial";
  var left = upgrade.picks, tot = upgrade.total;
  ctx.fillText(tot > 1 ? "Pick " + (tot - left + 1) + " of " + tot + "  •  click a card or press 1 / 2 / 3"
                       : "Click a card or press 1 / 2 / 3", CANVAS_W / 2, 74);

  var n = upgrade.choices.length, cw = PERK_CARD.w, ch = PERK_CARD.h;
  var startX = (CANVAS_W - (n * cw + (n - 1) * PERK_CARD.gap)) / 2;
  for (var i = 0; i < n; i++) {
    var perk = upgrade.choices[i], x = startX + i * (cw + PERK_CARD.gap), y = PERK_CARD.y;
    var rank = perkRank(perk.id), hover = overRect(x, y, cw, ch) && upgrade.lock <= 0;
    var g = ctx.createLinearGradient(0, y, 0, y + ch);
    g.addColorStop(0, hover ? "rgba(60,66,90,0.95)" : "rgba(32,36,50,0.95)");
    g.addColorStop(1, "rgba(14,16,22,0.95)");
    ctx.fillStyle = g; roundRect(ctx, x, y, cw, ch, 12); ctx.fill();
    ctx.strokeStyle = hover ? "#f2c94c" : "#3a3f4d"; ctx.lineWidth = hover ? 3 : 2;
    roundRect(ctx, x, y, cw, ch, 12); ctx.stroke();

    var ic = perkImg(perk.id);
    if (imgReady(ic)) ctx.drawImage(ic, x + cw / 2 - 36, y + 18, 72, 72);
    ctx.textAlign = "center"; ctx.fillStyle = "#ffffff"; ctx.font = "bold 18px Arial";
    ctx.fillText(perk.name, x + cw / 2, y + 116);
    // rank pips
    for (var p = 0; p < PERK_MAX_RANK; p++) {
      ctx.fillStyle = p < rank ? "#8a6be0" : p === rank ? "#f2c94c" : "rgba(255,255,255,0.15)";
      ctx.beginPath(); ctx.arc(x + cw / 2 + (p - 2) * 16, y + 134, 5, 0, TWO_PI); ctx.fill();
    }
    ctx.fillStyle = "#9aa0ac"; ctx.font = "12px Arial";
    ctx.fillText(rank === 0 ? "NEW" : "Rank " + rank + "  →  " + (rank + 1), x + cw / 2, y + 160);
    ctx.fillStyle = "#8ae0b0"; ctx.font = "bold 14px Arial";
    ctx.fillText(perk.per, x + cw / 2, y + 190);
    ctx.fillStyle = "#c8ccd4"; ctx.font = "12px Arial";
    ctx.fillText("Total: " + perkBonusText(perk.id, rank + 1), x + cw / 2, y + 218);
    ctx.fillStyle = "#6b7280"; ctx.font = "bold 14px Arial";
    ctx.fillText("[ " + (i + 1) + " ]", x + cw / 2, y + ch - 16);
    (function (idx) { menuButtons.push({ x: x, y: y, w: cw, h: ch, onClick: function () { choosePerk(idx); } }); })(i);
  }
  // build summary
  var owned = [];
  for (var k = 0; k < PERKS.length; k++) if (perkRank(PERKS[k].id) > 0) owned.push(PERKS[k].name + " " + perkRank(PERKS[k].id));
  ctx.textAlign = "center"; ctx.fillStyle = "#6b7280"; ctx.font = "11px Arial";
  ctx.fillText(owned.length ? "Your build: " + owned.join("  •  ") : "Your build: no perks yet", CANVAS_W / 2, 420);
  var ri = rankInfo(xp);
  ctx.fillText("Rank " + ri.rank + (gameMode === "campaign" ? "  •  Level " + Math.min(level, LEVELS_TOTAL) + " of " + LEVELS_TOTAL : "  •  Survival wave " + survival.wave), CANVAS_W / 2, 440);
}

// ----- end screens ----------------------------------------------------
function drawGameCompleteScreen() {
  drawBackdrop();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f2c94c"; ctx.font = "bold 36px Arial";
  ctx.fillText("CAMPAIGN COMPLETE", CANVAS_W / 2, 170);
  ctx.fillStyle = "#e0e0e0"; ctx.font = "16px Arial";
  ctx.fillText("All " + LEVELS_TOTAL + " levels cleared.", CANVAS_W / 2, 206);
  ctx.fillStyle = "#e07a5f"; ctx.font = "bold 18px Arial";
  ctx.fillText("No more doors. From here it's survival - to the death.", CANVAS_W / 2, 252);
  var best = loadSurvivalBest();
  if (best) { ctx.fillStyle = "#9aa0ac"; ctx.font = "13px Arial"; ctx.fillText("Survival best: wave " + best.wave + "  (" + fmtTime(best.ticks) + ")", CANVAS_W / 2, 282); }
  ctx.fillStyle = "#6fcf97"; ctx.font = "bold 16px Arial";
  ctx.fillText("ENTER: begin Survival with your build", CANVAS_W / 2, 332);
  ctx.fillStyle = "#9aa0ac"; ctx.font = "13px Arial";
  ctx.fillText("Esc: back to the menu", CANVAS_W / 2, 358);
}

function drawGameOverScreen() {
  drawEncounterScene();
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = "#1a0000";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.restore();

  ctx.fillStyle = "#eb5757";
  ctx.font = "bold 42px Arial";
  ctx.textAlign = "center";
  ctx.fillText("YOU DIED", CANVAS_W / 2, 210);
  ctx.fillStyle = "#e0e0e0";
  ctx.font = "16px Arial";
  ctx.fillText("Press ENTER to retry Level " + level + "  •  trophies, perks and banked XP are kept", CANVAS_W / 2, 250);
}

function drawSurvivalOverScreen() {
  drawEncounterScene();
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = "#1a0000";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.restore();
  ctx.textAlign = "center";
  ctx.fillStyle = "#eb5757"; ctx.font = "bold 42px Arial";
  ctx.fillText("YOU FELL", CANVAS_W / 2, 170);
  ctx.fillStyle = "#e0e0e0"; ctx.font = "bold 20px Arial";
  ctx.fillText("Survived " + fmtTime(survival.ticks) + "  •  Wave " + survival.wave, CANVAS_W / 2, 214);
  var best = loadSurvivalBest();
  ctx.font = "14px Arial";
  if (survival.newBest) { ctx.fillStyle = "#f2c94c"; ctx.fillText("NEW BEST!", CANVAS_W / 2, 242); }
  else if (best) { ctx.fillStyle = "#9aa0ac"; ctx.fillText("Best: wave " + best.wave + "  (" + fmtTime(best.ticks) + ")", CANVAS_W / 2, 242); }
  ctx.fillStyle = "#9aa0ac";
  ctx.fillText("XP collected this run: " + Math.floor(levelXp), CANVAS_W / 2, 266);
  ctx.fillStyle = "#6fcf97"; ctx.font = "bold 16px Arial";
  ctx.fillText("Press ENTER to return to the menu", CANVAS_W / 2, 310);
}

// ---------------------------------------------------------------------
// MAIN LOOP
// ---------------------------------------------------------------------
function updateCursorStyle() {
  var want = (gameState === "encounter" || gameState === "exitReady" || gameState === "dying")
    ? "crosshair" : "pointer";
  if (canvas.style.cursor !== want) canvas.style.cursor = want;
}

function Tick() {
  animClock++;
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  updateCursorStyle();
  // short timers tick down everywhere so poses never freeze on a screen change
  if (playerHurtTimer > 0) playerHurtTimer--;
  if (attackAnimTimer > 0) attackAnimTimer--;
  if (playerAtkCooldown > 0) playerAtkCooldown--;
  if (playerInvuln > 0) playerInvuln--;
  if (upgrade && upgrade.lock > 0) upgrade.lock--;
  updateParticles();

  if (gameState === "menu") { drawMenuScreen(); return; }

  if (gameState === "doors") { updateDoorShuffle(); drawDoorsScreen(); drawPlayerHUD(); return; }

  if (gameState === "revealing") { updateReveal(); drawRevealingScreen(); drawPlayerHUD(); return; }

  if (gameState === "encounter") {
    updateWeaponsAndBullets(); // a bullet can clear the room
    if (gameState === "encounter") updateEncounterRoom();
    // an update can clear the room (-> exitReady), kill the player (-> dying) or open
    // the perk screen; in that case fall through so the matching screen draws this tick
    if (gameState === "encounter") { drawEncounterScene(); drawPlayerHUD(); return; }
  }

  if (gameState === "exitReady") {
    updateOrbs();
    drawExitReadyScreen(drawEncounterScene);
    drawPlayerHUD();
    return;
  }

  if (gameState === "dying") { updateDying(); drawEncounterScene(); drawPlayerHUD(); if (gameState === "dying") return; }
  if (gameState === "gameOver") { drawGameOverScreen(); drawPlayerHUD(); return; }
  if (gameState === "survivalOver") { drawSurvivalOverScreen(); return; }

  menuButtons = [];
  if (gameState === "tally") { tally.timer++; drawTallyScreen(); return; }
  if (gameState === "upgrade") { drawUpgradeScreen(); return; }
  if (gameState === "gameComplete") { drawGameCompleteScreen(); return; }
}

function loadComplete() {
  canvas = document.getElementById("theCanvas");
  canvas.width = CANVAS_W * RENDER_SCALE;
  canvas.height = CANVAS_H * RENDER_SCALE;
  ctx = canvas.getContext("2d");

  loadSettings();
  resetPerks();
  recomputeStats();
  playerHealth = maxHealth;
  resetWeapons();
  preloadCharacter(settings.character);
  for (var i = 0; i < CHARACTERS.length; i++) {
    sheetImg("players", CHARACTERS[i].id, "blade", "idle"); // menu previews
    preloadCharFx(CHARACTERS[i].id);
  }
  for (var j = 0; j < PERKS.length; j++) perkImg(PERKS[j].id);

  // --- mouse ---
  canvas.addEventListener("click", function (evt) {          // menus + doors use plain left clicks
    if (evt.button !== 0) return;
    var p = canvasPoint(evt);
    if (gameState === "doors") handleDoorClick(p.x, p.y);
    else if (gameState === "menu" || gameState === "upgrade") handleMenuClick(p.x, p.y);
    else if (gameState === "tally") tallyContinue();
  });

  canvas.addEventListener("mousemove", function (evt) {
    var p = canvasPoint(evt);
    mouseX = p.x; mouseY = p.y; mouseActive = true;
  });

  canvas.addEventListener("mousedown", function (evt) {
    if (evt.button !== 0 && evt.button !== 2) return;
    var p = canvasPoint(evt);
    mouseX = p.x; mouseY = p.y; mouseActive = true;
    if (gameState === "encounter") {
      if (isAttackButton(evt.button)) { mouseAttackHeld = true; useWeapon(); }
      else mouseHeld = true;
    }
    canvas.focus();
    evt.preventDefault();
  });

  window.addEventListener("mouseup", function (evt) {
    if (evt.button !== 0 && evt.button !== 2) return;
    if (isAttackButton(evt.button)) mouseAttackHeld = false;
    else mouseHeld = false;
  });

  canvas.addEventListener("wheel", function (evt) {
    if (gameState === "encounter") { cycleWeapon(evt.deltaY > 0 ? 1 : -1); }
    evt.preventDefault();
  }, { passive: false });
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  window.addEventListener("blur", function () { clearPointerInput(); });

  attachAccountUI();
  setInterval(Tick, INTERVAL);
}

// ---------------------------------------------------------------------
// KEYBOARD
// ---------------------------------------------------------------------
function setMoveKey(code, down) {
  switch (code) {
    case "ArrowRight": case "KeyD": playerKeys.right = down; return true;
    case "ArrowLeft":  case "KeyA": playerKeys.left  = down; return true;
    case "ArrowUp":    case "KeyW": playerKeys.up    = down; return true;
    case "ArrowDown":  case "KeyS": playerKeys.down  = down; return true;
  }
  return false;
}

document.addEventListener("DOMContentLoaded", function () {
  loadComplete();

  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && event.target.tagName === "INPUT") return; // typing an account name

    var code = event.code;

    if (code === "KeyF") { if (!event.repeat) toggleFullscreen(); return; }

    if (code === "Escape" || code === "KeyP") {
      if (event.repeat) return;
      if (gameState === "menu") {
        if (menuPage !== "main") menuPage = "main";
        else if (paused) resumeFromPause();
      } else if (gameState === "gameComplete" || gameState === "survivalOver") {
        gameState = "menu"; menuPage = "main"; paused = false;
      } else pauseToMenu();
      return;
    }

    if (code === "Enter" || code === "NumpadEnter") {
      if (event.repeat) return;
      if (gameState === "menu") {
        if (menuPage !== "main") menuPage = "main";
        else if (paused) resumeFromPause();
        else startNewCampaign();
        return;
      }
      if (gameState === "exitReady") { advanceRoom(); return; }
      if (gameState === "tally") { tallyContinue(); return; }
      if (gameState === "gameOver") { retryLevel(); return; }
      if (gameState === "gameComplete") { startSurvival(false); return; }
      if (gameState === "survivalOver") { gameState = "menu"; menuPage = "main"; paused = false; return; }
      return;
    }

    if (gameState === "upgrade") {
      if (code === "Digit1" || code === "Numpad1") choosePerk(0);
      else if (code === "Digit2" || code === "Numpad2") choosePerk(1);
      else if (code === "Digit3" || code === "Numpad3") choosePerk(2);
      return;
    }

    if (code === "Space") { // attack with the equipped weapon (pistol repeats while held)
      event.preventDefault();
      if (event.repeat) return;
      spaceHeld = true;
      useWeapon();
      return;
    }

    if (code === "Digit1" || code === "Numpad1") { switchWeapon(0); return; }
    if (code === "Digit2" || code === "Numpad2") { switchWeapon(1); return; }
    if (code === "KeyR") { startReload(); return; }

    if (code === "ShiftLeft" || code === "ShiftRight") { shiftHeld = true; return; }

    if (setMoveKey(code, true)) event.preventDefault();
  };

  document.onkeyup = function (event) {
    event = event || window.event;
    if (event.target && event.target.tagName === "INPUT") return;
    var code = event.code;
    if (code === "ShiftLeft" || code === "ShiftRight") { shiftHeld = false; return; }
    if (code === "Space") { spaceHeld = false; return; }
    setMoveKey(code, false);
  };
});
