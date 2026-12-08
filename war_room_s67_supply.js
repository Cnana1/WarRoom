// =====================================================================
// WAR ROOM - STEP 67: SUPPLY, A SHORTER TUTORIAL, A TOUGHER CHAMPION
//   * war rooms drop ammo: every boss leaves an ammo pack each time it
//     loses another fifth of its health, and if your gun is running dry
//     with no ammo on the floor a supply pack drops every 10 s
//     (boss packs hold two magazines, supply packs one and a half)
//   * the tutorial is shorter: 23 steps -> 15. Sprint is part of MOVE,
//     reload is part of GUN, XP orbs are explained on the Grunt, the
//     ultimate ranks are explained on ULTIMATE, and the seven info pages
//     are now two (HOW A RUN WORKS, GOOD TO KNOW)
//   * the Obsidian Champion has 1.6x the health (more than the Leviathan),
//     gets the same "you are ahead" bonus as the other bosses, and calls
//     for help every 15 s instead of every 30 s
//   * the 10 s key timer is unchanged
// =====================================================================

// ---------------------------------------------------------------------
// war room ammo
// ---------------------------------------------------------------------
var WAR_AMMO = {
  step: 0.2,          // an ammo pack each time a boss loses this share of its health
  supplyEvery: 200,   // 10 s: fallback pack while the gun is low and no ammo is on the floor
  bossMags: 2,        // a boss pack holds two magazines
  supplyMags: 1.5,    // a supply pack holds one and a half
  lowMags: 1.5,       // "low" = less than 1.5 magazines left in total
  ttl: 600,           // packs stay 30 s
  maxOnFloor: 2
};
var warAmmo = { t: 0 };
function ammoOnFloor() { var n = 0; for (var i = 0; i < pickups.length; i++) if (pickups[i].type === "ammo") n++; return n; }
function gunAmmoLow() {
  var a = ammo && ammo.pistol; if (!a) return false;
  return (a.mag || 0) + (a.reserve || 0) < (stats.magSize || 12) * WAR_AMMO.lowMags;
}
// a walkable spot between the boss and the player, a little nearer the player
function warAmmoSpot(from) {
  var pcx = playerCenterX(), pcy = playerCenterY();
  var tries = from ? [0.6, 0.45, 0.75, 0.3, 0.9] : [];
  for (var i = 0; i < tries.length; i++) {
    var x = from.x + (pcx - from.x) * tries[i], y = from.y + (pcy - from.y) * tries[i];
    x = Math.max(30, Math.min(CANVAS_W - 30, x)); y = Math.max(80, Math.min(CANVAS_H - 70, y));
    var d = Math.sqrt((x - pcx) * (x - pcx) + (y - pcy) * (y - pcy));
    if (d > 36 && !rectBlocked(x - 12, y - 12, 24, 24)) return [x, y];
  }
  var pts = (currentArena && currentArena.spawns && currentArena.spawns.length) ? currentArena.spawns : [[320, 300]], best = null, bd = 1e9;
  for (var j = 0; j < pts.length; j++) {
    var dd = Math.abs(Math.sqrt((pts[j][0] - pcx) * (pts[j][0] - pcx) + (pts[j][1] - pcy) * (pts[j][1] - pcy)) - 120);
    if (dd < bd) { bd = dd; best = pts[j]; }
  }
  return [best[0], best[1]];
}
function dropWarAmmo(from, why) {
  if (ammoOnFloor() >= WAR_AMMO.maxOnFloor) return null;
  var p = warAmmoSpot(from);
  var pk = { x: p[0], y: p[1], type: "ammo", ttl: WAR_AMMO.ttl, special: false, value: Math.max((PICKUP_VALUES && PICKUP_VALUES.ammo) || 12, Math.round((stats.magSize || 12) * (why === "supply" ? WAR_AMMO.supplyMags : WAR_AMMO.bossMags))), warAmmo: why || "boss" };
  pickups.push(pk);
  floatText(p[0], p[1] - 16, "AMMO", "#ffd35a", 11);
  return pk;
}
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused || encounterType !== "warroom") { warAmmo.t = 0; return; }
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (!e.boss || e.dead || !e.maxHp || e.state === "spawn" || e.state === "intro") continue;
    if (e._ammoMark == null) e._ammoMark = 1 - WAR_AMMO.step;
    if (e.hp / e.maxHp <= e._ammoMark + 1e-9) {
      while (e._ammoMark > 0 && e.hp / e.maxHp <= e._ammoMark + 1e-9) e._ammoMark -= WAR_AMMO.step;
      dropWarAmmo(e, "boss");
    }
  }
  if (gunAmmoLow() && ammoOnFloor() === 0) {
    if (++warAmmo.t >= WAR_AMMO.supplyEvery) { warAmmo.t = 0; var b = null; for (var k = 0; k < enemies.length; k++) if (enemies[k].boss && !enemies[k].dead) b = enemies[k]; dropWarAmmo(b, "supply"); }
  } else warAmmo.t = 0;
});

// ---------------------------------------------------------------------
// the Obsidian Champion: tougher, calls for help more often
// ---------------------------------------------------------------------
CHAMPION.hpMult = 1.6;
CHAMPION.summonEvery = 300;   // 15 s at 20 steps a second (was 30 s)
var _s67_resetWarroom = resetWarroom;
resetWarroom = function () {
  var r = _s67_resetWarroom.apply(this, arguments);
  for (var i = 0; i < enemies.length; i++) {
    var c = enemies[i];
    if (!c.champion || c._s67) continue;
    var k = CHAMPION.hpMult * (1 + (typeof aheadBonus === "function" ? aheadBonus() * 0.5 : 0));
    c.hp = c.maxHp = Math.round(c.maxHp * k); c._s67 = true;
    c.summonT = Math.min(c.summonT || CHAMPION.summonEvery, CHAMPION.summonEvery / 2);
  }
  return r;
};

// ---------------------------------------------------------------------
// a shorter tutorial
// ---------------------------------------------------------------------
(function () {
  function find(title) { for (var i = 0; i < TUT_STEPS.length; i++) if (TUT_STEPS[i].title === title) return TUT_STEPS[i]; return null; }
  function drop(title) { var s = find(title); if (s) TUT_STEPS.splice(TUT_STEPS.indexOf(s), 1); }
  function key(id, fb) { return typeof ctl === "function" ? ctl(id) : fb; }

  // MOVE now also covers sprinting
  var mv = find("MOVE");
  if (mv) {
    var mvText = mv.textFn, mvSetup = mv.setup, mvCheck = mv.check;
    mv.textFn = function () { return (mvText ? mvText() : mv.text) + " Sprint: " + key("sprint", "hold SHIFT") + "; - the amber bar under your health is stamina."; };
    mv.setup = function (s) { mvSetup(s); s.sp = 0; };
    mv.check = function (s) { if (playerSprinting) s.sp++; var moved = mvCheck(s); s.moved = s.moved || moved; return s.moved && s.sp > 12; };
    mv.text = "Move with W A S D. Hold SHIFT to sprint.";
  }
  drop("SPRINT");

  // GUN now also covers reloading
  var gun = find("GUN");
  if (gun) {
    var gText = gun.textFn, gSetup = gun.setup, gCheck = gun.check;
    gun.textFn = function () { return (gText ? gText() : gun.text) + " Then press " + key("reload", "R") + " to reload - your gun never reloads by itself."; };
    gun.setup = function (s) { gSetup(s); s.shot = false; s.rl = false; };
    gun.check = function (s) { if (!s.shot && gCheck(s)) s.shot = true; if (s.shot && reloadTimer > 0) s.rl = true; return s.shot && s.rl; };
  }
  drop("RELOAD");

  // XP orbs are explained on the Grunt (it drops some); the dummies leave before TERRAIN
  drop("XP ORBS");
  var ter = find("TERRAIN");
  if (ter) { var tSetup = ter.setup; ter.setup = function (s) { enemies = enemies.filter(function (e) { return !e.dummy; }); tSetup(s); }; }
  var gr = find("ENEMY: GRUNT");
  if (gr) gr.textFn = function () { return "Grunts rush in and swing after a short wind-up (watch the ring). Step back, then strike. Beaten enemies drop XP orbs - walk near and they fly to you."; };

  // ULTIMATE also explains how ultimates are earned
  var ult = find("ULTIMATE");
  if (ult) ult.textFn = function () { return "At rank 2 you choose ONE ultimate; ranks 4, 7 and 10 upgrade it. It charges from damage and XP. It is ready now - press " + key("ultimate", "Q") + " on these three!"; };

  // seven info pages -> two
  var kd = find("KEYS AND DOORS");
  ["THE GAME: DOORS", "THE GAME: LEVELS", "CLUES AND CURSES", "INTERACT", "ULTIMATES", "LIVES AND SAVES", "MORE TO PLAY"].forEach(drop);
  function info(title, fn) {
    return { title: title, info: true, text: fn(), textFn: fn, setup: function (s) { s.go = false; tutInfoAck = false; }, check: function () { return tutInfoAck; } };
  }
  var pages = [
    info("HOW A RUN WORKS", function () {
      return "Each level opens on three doors - pick one. POWER-UP: claim a boon, then pick again. TRAP: survive the waves, then grab the key. WAR ROOM: beat the boss. Door clues are true 3 times in 4; a CURSED door is harder but doubles XP. Eight levels in all.";
    }),
    info("GOOD TO KNOW", function () {
      return "Press " + key("interact", "F") + " for chests, altars and people. If you fall, a retry token brings you back but costs your newest perk (Hardcore has none). Runs save every level. Daily, Survival, Together and Creator are on the menu; the Book (" + key("book", "B") + ") explains everything.";
    })
  ];
  var at = kd ? TUT_STEPS.indexOf(kd) : TUT_STEPS.length;
  Array.prototype.splice.apply(TUT_STEPS, [at, 0].concat(pages));
  if (kd) kd.textFn = function () { return "In Trap rooms the exit is LOCKED until you hold the key. After the last wave you have 10 s to grab it - follow the KEY RADAR at the top - or Hunters arrive. Grab this one, then walk through the door."; };
})();
