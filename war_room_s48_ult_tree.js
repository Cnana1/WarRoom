// =====================================================================
// WAR ROOM - STEP 48: ONE ULTIMATE THAT GROWS (campaign)
//   Before: ranks 2, 4, 7 and 10 each added another ultimate and Tab cycled
//   between them.  Now a campaign run has ONE ultimate that you build:
//     Rank 2   choose your ultimate - your fighter's AFFINITY ultimate is
//              always one of the three (it charges 10% faster):
//              Soldier Overdrive, Ranger Storm Call, Phantom Time Slip,
//              Crimson Inferno, Arctic Absolute Zero, Engineer Bulwark,
//              Corsair Bulwark, Dragoon Inferno
//     Rank 4   choose its PATH (3 per ultimate)
//     Rank 7   choose one of two upgrades on that path
//     Rank 10  choose one of two capstones on that path
//   Every pick builds on the one before.  18 paths, 90 upgrades in all.
//   Survival, Practice and the Daily Challenge keep the old set (all six or
//   two, Tab cycles) since they skip rank-ups.
// =====================================================================

var ULT_AFFINITY = { soldier: "overdrive", ranger: "storm", phantom: "timeslip", crimson: "incinerate", arctic: "freeze", engineer: "bulwark", corsair: "bulwark", dragoon: "incinerate" };
// m = parameter changes on the ultimate ("x" multiplies, "+" adds), x = extra effects
function U(name, desc, m, x) { return { name: name, desc: desc, m: m || {}, x: x || {} }; }
var ULT_TREE = {
  freeze: [
    { p: U("Permafrost", "Freeze lasts 40% longer; foes stay chilled 1.5 s after.", { dur: "x1.4" }, { chill: 90 }),
      t3: [U("Glacial Prison", "Bosses freeze far longer; freeze lasts 20% longer.", { bossFrac: "+0.3", dur: "x1.2" }), U("Frostbite Aura", "For 4 s after casting, your hits chill enemies.", {}, { chillHits: 90, win: 240 })],
      t4: [U("Endless Winter", "1.5 s later a second freeze wave hits at 60% strength.", {}, { echo: 0.6 }), U("Ice Age", "Freeze lasts 30% longer and charges 15% faster.", { dur: "x1.3", cost: "x0.85" })] },
    { p: U("Shatter", "Frozen enemies take +30% more damage.", { brittle: "+0.3" }),
      t3: [U("Splinter", "Frozen enemies explode when they die (20 dmg around them).", {}, { shatter: [20, 80] }), U("Cold Steel", "+25% more damage to frozen foes; move 20% faster for 4 s.", { brittle: "+0.25" }, { haste: 0.2, win: 240 })],
      t4: [U("Diamond Dust", "Shatter explosions are bigger and hit much harder.", {}, { shatter: [25, 30] }), U("Avalanche", "The cast also deals 40 damage to every enemy.", {}, { nova: [40, 9999] })] },
    { p: U("Cryo Shell", "Casting gives you 25 armor.", {}, { armor: 25 }),
      t3: [U("Frozen Heart", "Casting heals you 20.", {}, { heal: 20 }), U("Ice Wall", "Casting wipes every enemy shot off the screen.", {}, { clearShots: 1 })],
      t4: [U("Glacier Guard", "+40 armor and 2 s of total immunity on cast.", {}, { armor: 40, shield: 120 }), U("Cold Recovery", "Keeps 30% of the meter after casting.", {}, { keep: 0.3 })] }
  ],
  incinerate: [
    { p: U("Wildfire", "Burns last 50% longer and spread when a burning enemy dies.", { burnTicks: "x1.5" }, { spread: 1 }),
      t3: [U("Firestorm", "Burns deal 50% more damage.", { burnDps: "x1.5" }), U("Cinders", "Kills in the 4 s after casting refund 8% of the meter.", {}, { refund: 0.08, win: 240 })],
      t4: [U("Phoenix", "Heals you 30; a second blast hits 1.5 s later at 50%.", {}, { heal: 30, echo: 0.5 }), U("Sea of Flames", "Burns last 50% longer and hit 30% harder.", { burnTicks: "x1.5", burnDps: "x1.3" })] },
    { p: U("Blast Furnace", "The blast deals 40% more damage.", { dmg: "x1.4" }),
      t3: [U("Overheat", "Bosses take much more of the blast.", { bossFrac: "+0.3" }), U("Shockwave", "The blast stuns enemies for 0.5 s.", {}, { stunAll: 30 })],
      t4: [U("Supernova", "The blast deals another 50% more damage.", { dmg: "x1.5" }), U("Meteor", "A second blast lands 1.5 s later at 70%.", {}, { echo: 0.7 })] },
    { p: U("Ember Heart", "For 4 s after casting, your hits set enemies on fire.", {}, { burnHits: 90, win: 240 }),
      t3: [U("Kindling", "Charges 15% faster.", { cost: "x0.85" }), U("Hot Blood", "For 4 s after casting, 15% of your damage heals you.", {}, { vamp: 0.15, win: 240 })],
      t4: [U("Living Flame", "The burning-hits window lasts twice as long.", {}, { win: 240 }), U("Inner Fire", "Keeps 35% of the meter after casting.", {}, { keep: 0.35 })] }
  ],
  storm: [
    { p: U("Arc Lightning", "Lightning jumps to 4 more enemies.", { jumps: "+4" }),
      t3: [U("Forked", "4 more jumps and 15% more damage.", { jumps: "+4", dmg: "x1.15" }), U("Static Field", "For 4 s after casting, your hits arc to a nearby enemy.", {}, { arcHits: 12, win: 240 })],
      t4: [U("Thunderhead", "A second storm strikes 1.5 s later at 60%.", {}, { echo: 0.6 }), U("Superconductor", "8 more jumps; bosses take much more.", { jumps: "+8", bossFrac: "+0.3" })] },
    { p: U("High Voltage", "Lightning deals 50% more damage.", { dmg: "x1.5" }),
      t3: [U("Overload", "Stuns last 80% longer.", { stun: "x1.8" }), U("Lightning Rod", "Bosses take much more of the lightning.", { bossFrac: "+0.4" })],
      t4: [U("Judgement", "Lightning deals another 60% more damage.", { dmg: "x1.6" }), U("Ion Storm", "The cast also blasts everything near you for 25.", {}, { nova: [25, 140] })] },
    { p: U("Surge", "Charges 15% faster.", { cost: "x0.85" }),
      t3: [U("Capacitor", "Keeps 25% of the meter after casting.", {}, { keep: 0.25 }), U("Quickening", "Move 30% faster for 4 s after casting.", {}, { haste: 0.3, win: 240 })],
      t4: [U("Perpetual Storm", "Kills in the 4 s after casting refund 10% of the meter.", {}, { refund: 0.1, win: 240 }), U("Ball Lightning", "Resets your signature move; a second storm at 40%.", {}, { sigReset: 1, echo: 0.4 })] }
  ],
  bulwark: [
    { p: U("Aegis", "The dome lasts 40% longer.", { dur: "x1.4" }),
      t3: [U("Fortress", "The dome is 30% bigger.", { radius: "x1.3" }), U("Restoration", "Casting heals you 25.", {}, { heal: 25 })],
      t4: [U("Bastion", "The dome lasts another 50% longer.", { dur: "x1.5" }), U("Sanctuary", "Heal 25 more and gain 30 armor on cast.", {}, { heal: 25, armor: 30 })] },
    { p: U("Mirror Shield", "Shots that hit the dome zap an enemy for 12.", {}, { reflect: 12 }),
      t3: [U("Spiked Shell", "Enemies inside the dome take 8 damage every 1/3 s.", {}, { thorns: 8 }), U("Prism", "Reflected zaps deal 12 more.", {}, { reflect: 12 })],
      t4: [U("Retribution", "Reflections +20 and spikes +8.", {}, { reflect: 20, thorns: 8 }), U("Shatterburst", "When the dome ends it bursts for 45 around you.", {}, { endNova: [45, 130] })] },
    { p: U("Rally Dome", "Move 25% faster while the dome is up.", {}, { haste: 0.25 }),
      t3: [U("Second Wind", "Casting resets your signature move.", {}, { sigReset: 1 }), U("Field Medic", "12% of your damage heals you while the dome is up.", {}, { vamp: 0.12 })],
      t4: [U("Unstoppable", "Casting wipes enemy shots and stuns everyone for 0.7 s.", {}, { clearShots: 1, stunAll: 40 }), U("Phalanx", "Charges 20% faster.", { cost: "x0.8" })] }
  ],
  timeslip: [
    { p: U("Stasis", "Time Slip lasts 40% longer.", { dur: "x1.4" }),
      t3: [U("Frozen Moment", "Enemies stop completely for the first 0.75 s.", {}, { stunAll: 45 }), U("Eternity", "Lasts another 30% longer.", { dur: "x1.3" })],
      t4: [U("Time Stop", "Enemies stop for 1.75 s and every shot vanishes.", {}, { stunAll: 60, clearShots: 1 }), U("Long Night", "Lasts another 50% longer.", { dur: "x1.5" })] },
    { p: U("Hasted", "You move 30% faster during Time Slip.", {}, { haste: 0.3 }),
      t3: [U("Blur", "Another 20% faster.", {}, { haste: 0.2 }), U("Afterimage", "10% of your damage heals you during Time Slip.", {}, { vamp: 0.1 })],
      t4: [U("Lightspeed", "Another 30% faster; resets your signature move.", {}, { haste: 0.3, sigReset: 1 }), U("Borrowed Time", "Casting heals you 30.", {}, { heal: 30 })] },
    { p: U("Rewind", "Casting heals you 20.", {}, { heal: 20 }),
      t3: [U("Recall", "Casting gives you 25 armor.", {}, { armor: 25 }), U("Chrono Shield", "Casting wipes every enemy shot.", {}, { clearShots: 1 })],
      t4: [U("Paradox", "Keeps 40% of the meter after casting.", {}, { keep: 0.4 }), U("Loop", "Kills during Time Slip refund 10% of the meter.", {}, { refund: 0.1 })] }
  ],
  overdrive: [
    { p: U("Berserk", "Overdrive damage bonus +25%.", { dmg: "+0.25" }),
      t3: [U("Bloodlust", "12% of your damage heals you during Overdrive.", {}, { vamp: 0.12 }), U("Fury", "Overdrive lasts 30% longer.", { dur: "x1.3" })],
      t4: [U("Rampage", "Damage bonus +35% more.", { dmg: "+0.35" }), U("Carnage", "Kills during Overdrive refund 10% of the meter.", {}, { refund: 0.1 })] },
    { p: U("Incendiary Rounds", "Your hits set enemies on fire during Overdrive.", {}, { burnHits: 90 }),
      t3: [U("Napalm", "Burning enemies spread fire when they die.", {}, { spread: 1 }), U("Cryo Rounds", "Your hits also chill during Overdrive.", {}, { chillHits: 90 })],
      t4: [U("Dragonfire", "The cast blasts everything near you for 30.", {}, { nova: [30, 160] }), U("Elemental Fury", "Hits arc lightning to a nearby enemy during Overdrive.", {}, { arcHits: 10 })] },
    { p: U("Adrenaline", "Move 25% faster during Overdrive.", {}, { haste: 0.25 }),
      t3: [U("Second Wind", "Casting resets your signature move.", {}, { sigReset: 1 }), U("Iron Skin", "Casting gives you 30 armor.", {}, { armor: 30 })],
      t4: [U("Overclock", "Lasts 50% longer and charges 15% faster.", { dur: "x1.5", cost: "x0.85" }), U("Unbreakable", "2 s of total immunity on cast.", {}, { shield: 120 })] }
  ]
};
// ids: "<base>:<path>", "<base>:<path>:3:<i>", "<base>:<path>:4:<i>"
function ultNode(id) {
  var a = String(id).split(":"), t = ULT_TREE[a[0]];
  if (!t || a.length < 2) return null;
  var P = t[+a[1]]; if (!P) return null;
  if (a.length === 2) return P.p;
  return (a[2] === "3" ? P.t3 : P.t4)[+a[3]] || null;
}
function ultTreeMode() { return gameMode === "campaign"; }
function ultBase() { return ultUnlocked.length && ULT.types[ultUnlocked[0]] ? ultUnlocked[0] : null; }

// ---------------------------------------------------------------------
// applying the build: parameters + extras
// ---------------------------------------------------------------------
var ULT_DEFAULTS = JSON.parse(JSON.stringify(ULT.types)), ULT_NEEDED0 = ULT.needed;
var ultX = {};            // merged extras of the current build
function applyUltBuild() {
  for (var k in ULT_DEFAULTS) { var d = ULT_DEFAULTS[k]; for (var f in d) ULT.types[k][f] = d[f]; }
  ULT.needed = ULT_NEEDED0; ultX = {};
  if (!ultTreeMode()) return;
  // one ultimate per campaign run: an old save with several keeps the selected one
  var base = ultSelected && ULT_TREE[ultSelected] ? ultSelected : ultBase();
  if (!base) return;
  var kept = [base];
  for (var i = 0; i < ultUnlocked.length; i++) if (String(ultUnlocked[i]).indexOf(base + ":") === 0 && kept.length < 4) kept.push(ultUnlocked[i]);
  if (kept.join() !== ultUnlocked.join()) ultUnlocked = kept;
  ultSelected = base;
  var T = ULT.types[base], cost = 1;
  if (ULT_AFFINITY[settings.character] === base) cost *= 0.9;
  for (var n = 1; n < ultUnlocked.length; n++) {
    var node = ultNode(ultUnlocked[n]); if (!node) continue;
    for (var p in node.m) {
      var v = node.m[p], op = v.charAt(0), num = parseFloat(v.slice(1));
      if (p === "cost") { cost *= num; continue; }
      if (T[p] === undefined) continue;
      T[p] = op === "x" ? T[p] * num : T[p] + num;
    }
    for (var q in node.x) {
      var w = node.x[q];
      if (Array.isArray(w)) { var o = ultX[q] || [0, 0]; ultX[q] = [o[0] + w[0], Math.max(o[1], w[1]) + (o[1] && q === "shatter" ? w[1] : 0)]; }
      else if (q === "win") ultX.win = (ultX.win || 0) + w;
      else ultX[q] = (ultX[q] || 0) + w;
    }
  }
  if (T.dur) T.dur = Math.round(T.dur);
  if (T.jumps) T.jumps = Math.round(T.jumps);
  if (T.burnTicks) T.burnTicks = Math.round(T.burnTicks);
  ULT.needed = Math.round(ULT_NEEDED0 * cost);
}
var _s48_buildKey = "";
PRE_FRAME.push(function () {
  var key = gameMode + "|" + settings.character + "|" + ultSelected + "|" + ultUnlocked.join(",");
  if (key !== _s48_buildKey) { applyUltBuild(); _s48_buildKey = gameMode + "|" + settings.character + "|" + ultSelected + "|" + ultUnlocked.join(","); }
});

// ---------------------------------------------------------------------
// casting: extras
// ---------------------------------------------------------------------
var ultWin = 0, ultEcho = null, ultDomeWas = 0;
var _s48_useUltimate = useUltimate;
useUltimate = function () {
  var base = ultSelected, X = ultX;
  var ok = _s48_useUltimate.apply(this, arguments);
  if (!ok || !ultTreeMode()) return ok;
  var T = ULT.types[base], px = playerCenterX(), py = playerCenterY();
  ultWin = (T.dur && base !== "freeze" ? T.dur : 150) + (X.win || 0);
  if (X.nova) ultNova(X.nova[0], X.nova[1]);
  if (X.heal) playerHealth = Math.min(maxHealth, playerHealth + X.heal);
  if (X.armor) playerArmor = Math.min(Math.max(stats.maxArmor || 100, playerArmor), playerArmor + X.armor);
  if (X.clearShots) { for (var i = 0; i < enemyShots.length; i++) addSparks(enemyShots[i].x, enemyShots[i].y, T.color, 2); enemyShots.length = 0; }
  if (X.stunAll) for (var j = 0; j < enemies.length; j++) { var e = enemies[j]; if (!e.dead && !e.boss) e.stunT = Math.max(e.stunT || 0, X.stunAll); }
  if (X.chill && base === "freeze") for (var c = 0; c < enemies.length; c++) if (!enemies[c].dead) enemies[c].slowT = Math.max(enemies[c].slowT || 0, X.chill);
  if (X.sigReset && typeof sigCd !== "undefined") sigCd = 0;
  if (X.shield) ult26.bulwark = Math.max(ult26.bulwark, X.shield);
  if (X.echo && (base === "freeze" || base === "incinerate" || base === "storm")) ultEcho = { t: 90, f: X.echo, base: base };
  if (X.keep) ultCharge = Math.round(ULT.needed * X.keep);
  if (X.heal || X.armor) addSparks(px, py, "#8ae0b0", 14);
  return ok;
};
function ultNova(dmg, r) {
  var px = playerCenterX(), py = playerCenterY();
  ultBusy = true;
  for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (e.dead || e.state === "spawn") continue; if (Math.hypot(e.x - px, e.y - py) <= r) damageEnemy(e, dmg * stats.strength * (e.boss ? 0.5 : 1), px, py, e.boss ? 0 : 10); }
  ultBusy = false;
  if (typeof ringFx === "function") ringFx(px, py, Math.min(r, 400), ULT.types[ultSelected] ? ULT.types[ultSelected].color : "#fff", 18);
}
function ultRecast(base, f) {
  var T = ULT.types[base], save = {}, keys = ["dur", "dmg", "burnTicks", "stun"], ch = ultCharge;
  keys.forEach(function (k) { if (T[k] !== undefined) { save[k] = T[k]; T[k] = Math.round(T[k] * f * 10) / 10; } });
  var sel = ultSelected; ultSelected = base; ultCharge = ULT.needed;
  try { _s48_useUltimate(); } finally { for (var k in save) T[k] = save[k]; ultSelected = sel; ultCharge = ch; }
}
PRE_FRAME.push(function () {
  if (gameState !== "encounter" || paused) { if (gameState !== "encounter" && !paused && gameState !== "exitReady") { ultWin = 0; ultEcho = null; } return; }
  if (ultWin > 0) ultWin--;
  if (ultEcho && --ultEcho.t <= 0) { var E = ultEcho; ultEcho = null; ultRecast(E.base, E.f); }
  // Bulwark extras
  if (ultTreeMode() && ultSelected === "bulwark" && ult26.bulwark > 0) {
    var px = playerCenterX(), py = playerCenterY(), R = ULT.types.bulwark.radius;
    if (ultX.thorns && animClock % 20 === 0) { ultBusy = true; for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (!e.dead && e.state !== "spawn" && Math.hypot(e.x - px, e.y - py) < R) damageEnemy(e, ultX.thorns * stats.strength, px, py, 8); } ultBusy = false; }
  }
  if (ultTreeMode() && ultSelected === "bulwark" && ultDomeWas > 0 && ult26.bulwark === 0 && ultX.endNova) ultNova(ultX.endNova[0], ultX.endNova[1]);
  ultDomeWas = ult26.bulwark;
});
// reflections: count shots the dome is about to swallow (runs before step 26's dome)
PRE_FRAME.unshift(function () {
  if (gameState !== "encounter" || paused || !ultTreeMode() || ultSelected !== "bulwark" || !(ult26.bulwark > 0) || !ultX.reflect) return;
  var px = playerCenterX(), py = playerCenterY(), R = ULT.types.bulwark.radius;
  for (var i = 0; i < enemyShots.length; i++) {
    var s = enemyShots[i]; if (Math.hypot(s.x - px, s.y - py) >= R) continue;
    var best = null, bd = 1e9;
    for (var k = 0; k < enemies.length; k++) { var e = enemies[k]; if (e.dead || e.state === "spawn") continue; var d = Math.hypot(e.x - s.x, e.y - s.y); if (d < bd) { bd = d; best = e; } }
    if (best) { ultBusy = true; damageEnemy(best, ultX.reflect * stats.strength, s.x, s.y, 0); ultBusy = false; if (ult26.bolts) ult26.bolts.push({ x1: s.x, y1: s.y, x2: best.x, y2: best.y, t: 0, d: 0 }); }
  }
});
// hits during the window
var _s48_damageEnemy = damageEnemy;
damageEnemy = function (e, amount, sx, sy, knock) {
  var was = e && !e.dead, hp0 = e ? e.hp : 0;
  var r = _s48_damageEnemy.apply(this, arguments);
  if (!r || ultBusy || !(ultWin > 0) || !ultTreeMode() || !e) return r;
  var dealt = Math.max(0, hp0 - Math.max(0, e.hp));
  if (ultX.vamp && dealt > 0) playerHealth = Math.min(maxHealth, playerHealth + dealt * ultX.vamp);
  if (!e.dead) {
    if (ultX.burnHits) { e.burn = Math.max(e.burn || 0, ultX.burnHits); e.burnDps = Math.max(e.burnDps || 0, 1.2); }
    if (ultX.chillHits) e.slowT = Math.max(e.slowT || 0, ultX.chillHits);
  }
  if (ultX.arcHits && was) {
    var best = null, bd = 120;
    for (var i = 0; i < enemies.length; i++) { var o = enemies[i]; if (o === e || o.dead || o.state === "spawn") continue; var d = Math.hypot(o.x - e.x, o.y - e.y); if (d < bd) { bd = d; best = o; } }
    if (best) { ultBusy = true; _s48_damageEnemy(best, ultX.arcHits * stats.strength, e.x, e.y, 0); ultBusy = false; if (ult26.bolts) ult26.bolts.push({ x1: e.x, y1: e.y, x2: best.x, y2: best.y, t: 0, d: 0 }); }
  }
  return r;
};
var _s48_killEnemy = killEnemy;
killEnemy = function (e, noDrop) {
  var wasDead = e.dead, frozen = e.frozen > 0, burning = e.burn > 0;
  var r = _s48_killEnemy.apply(this, arguments);
  if (wasDead || !ultTreeMode()) return r;
  if (frozen && ultX.shatter) {
    ultBusy = true;
    for (var i = 0; i < enemies.length; i++) { var o = enemies[i]; if (o === e || o.dead) continue; if (Math.hypot(o.x - e.x, o.y - e.y) < ultX.shatter[1]) damageEnemy(o, ultX.shatter[0] * stats.strength, e.x, e.y, 6); }
    ultBusy = false; addSparks(e.x, e.y, "#bfe8ff", 14);
  }
  if (burning && ultX.spread) for (var j = 0; j < enemies.length; j++) { var b = enemies[j]; if (b === e || b.dead) continue; if (Math.hypot(b.x - e.x, b.y - e.y) < 90) { b.burn = Math.max(b.burn || 0, 70); b.burnDps = Math.max(b.burnDps || 0, e.burnDps || 1.2); } }
  if (ultWin > 0 && ultX.refund) ultCharge = Math.min(ULT.needed, ultCharge + ULT.needed * ultX.refund);
  return r;
};
// haste
var _s48_movePlayer = movePlayer;
movePlayer = function () {
  if (!(ultWin > 0 && ultX.haste && ultTreeMode())) return _s48_movePlayer.apply(this, arguments);
  var sp = stats.speed; stats.speed = sp * (1 + ultX.haste);
  try { return _s48_movePlayer.apply(this, arguments); } finally { stats.speed = sp; }
};

// ---------------------------------------------------------------------
// the picks
// ---------------------------------------------------------------------
function ultTreeDue() { return ultTreeMode() && ultUnlocked.length < ULT.unlockRanks.length && rankInfo(xp).rank >= ULT.unlockRanks[ultUnlocked.length]; }
function ultTreeChoices() {
  var n = ultUnlocked.length;
  if (n === 0) {
    var aff = ULT_AFFINITY[settings.character] || "freeze", rest = ULT_ALL.filter(function (u) { return u !== aff; });
    for (var i = rest.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = rest[i]; rest[i] = rest[j]; rest[j] = t; }
    var out = [aff, rest[0], rest[1]], k = Math.floor(Math.random() * 3); out[0] = out[k]; out[k] = aff;   // affinity in a random slot
    return out;
  }
  var base = ultUnlocked[0];
  if (n === 1) return [0, 1, 2].map(function (p) { return base + ":" + p; });
  var path = ultUnlocked[1];
  return [0, 1].map(function (i) { return path + ":" + (n === 2 ? 3 : 4) + ":" + i; });
}
// step 26's picker still decides WHEN (same place in the level-end flow); this decides WHAT
var _s48_ultUnlockDue = ultUnlockDue;
ultUnlockDue = function () { return ultTreeMode() ? ultTreeDue() : _s48_ultUnlockDue.apply(this, arguments); };
PRE_FRAME.push(function () {
  if (gameState === "ultPick" && ultPick && ultPick.mode === "choose" && ultTreeMode()) { ultPick.mode = "tree"; ultPick.choices = ultTreeChoices(); }
});
var _s48_chooseUlt = chooseUlt;
chooseUlt = function (i) {
  if (!ultPick || ultPick.mode !== "tree") return _s48_chooseUlt.apply(this, arguments);
  if (gameState !== "ultPick" || ultPick.lock > 0 || i < 0 || i >= ultPick.choices.length) return;
  var id = ultPick.choices[i];
  ultUnlocked.push(id);
  if (ultUnlocked.length === 1) { ultSelected = id; ultCharge = 0; } else ultSelected = ultUnlocked[0];
  applyUltBuild(); _s48_buildKey = "";
  if (ultUnlocked.length >= 4) awardIf("ults4");
  playSfx("perk_pick");
  var done = ultPick.onDone; ultPick = null;
  if (done) done();
};
var _s48_swapUltimate = swapUltimate;
swapUltimate = function () {
  if (!ultTreeMode()) return _s48_swapUltimate.apply(this, arguments);
  if (ultSelected) floatText(playerCenterX(), PlayerY - 18, "One ultimate - it grows at ranks 4, 7 and 10", "#9aa0ac", 10);
};
for (var _t = 0; _t < TROPHIES.length; _t++) if (TROPHIES[_t].id === "ults4") { TROPHIES[_t].name = "Arsenal of Gods"; TROPHIES[_t].desc = "Fully upgrade your ultimate in one run."; }
if (typeof TUT_STEPS !== "undefined") TUT_STEPS.forEach(function (s) {
  if (s.title === "ULTIMATES") s.textFn = function () { return "At rank 2 you choose ONE ultimate (your fighter's affinity is always offered and charges faster). Ranks 4, 7 and 10 upgrade it: pick a path, then upgrades on that path. It charges from damage and XP; " + (typeof ctl === "function" ? ctl("ultimate") : "Q") + " fires it."; };
});

// ---------------------------------------------------------------------
// the pick screen
// ---------------------------------------------------------------------
var _s48_drawUltPickScreen = drawUltPickScreen;
drawUltPickScreen = function () {
  if (!ultPick || ultPick.mode !== "tree") return _s48_drawUltPickScreen.apply(this, arguments);
  drawBackdrop();
  var n = ultPick.choices.length, tier = ultUnlocked.length, cw = n >= 3 ? 190 : 230, ch = 262, gap = n >= 3 ? 14 : 24;
  var base = tier ? ultUnlocked[0] : null, aff = ULT_AFFINITY[settings.character];
  titleText(tier === 0 ? "CHOOSE YOUR ULTIMATE" : tier === 1 ? "CHOOSE A PATH" : tier === 2 ? "ULTIMATE UPGRADE" : "CAPSTONE", CANVAS_W / 2, 50, 28, { blur: 14 });
  var trail = tier ? [ULT.types[base].name].concat(ultUnlocked.slice(1).map(function (u) { return ultNode(u).name; })).join("  ›  ") : "One ultimate for this run - ranks 4, 7 and 10 make it stronger.";
  labelText("Rank " + rankInfo(xp).rank + "  -  " + trail, CANVAS_W / 2, 72, 11.5, "#9aa0ac", "center", 700);
  var sx = (CANVAS_W - (n * cw + (n - 1) * gap)) / 2;
  for (var i = 0; i < n; i++) (function (i) {
    var id = ultPick.choices[i], b = tier ? base : id, T = ULT.types[b], node = tier ? ultNode(id) : null;
    var name = node ? node.name : T.name, desc = node ? node.desc : T.desc;
    var x = sx + i * (cw + gap), y = 92, hover = overRect(x, y, cw, ch) && ultPick.lock <= 0;
    ctx.save();
    var g = ctx.createLinearGradient(0, y, 0, y + ch);
    g.addColorStop(0, hover ? "rgba(60,66,90,0.95)" : "rgba(32,36,50,0.95)"); g.addColorStop(1, "rgba(14,16,22,0.95)");
    ctx.fillStyle = g; roundRect(ctx, x, y, cw, ch, 12); ctx.fill();
    ctx.strokeStyle = hover ? "#f2c94c" : T.color; ctx.lineWidth = hover ? 3 : 2; roundRect(ctx, x, y, cw, ch, 12); ctx.stroke();
    ctx.restore();
    var im = ultImg(b);
    if (imgReady(im)) ctx.drawImage(im, x + cw / 2 - 32, y + 16, 64, 64);
    if (tier) labelText(tier === 1 ? "PATH" : tier === 2 ? "UPGRADE" : "CAPSTONE", x + cw / 2, y + 92, 9, T.color, "center", 900);
    else if (id === aff) { ctx.save(); ctx.fillStyle = "rgba(60,48,18,0.95)"; roundRect(ctx, x + cw / 2 - 62, y + 84, 124, 16, 8); ctx.fill(); ctx.restore(); labelText("AFFINITY  -  10% FASTER", x + cw / 2, y + 96, 8.5, "#ffd35a", "center", 900); }
    titleText(name.toUpperCase(), x + cw / 2, y + 122, 16, { blur: 6, c2: T.color, c3: T.color });
    ctx.save(); ctx.font = ufont(12, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "center";
    wrapText(desc, x + cw / 2, y + 150, cw - 28, 16);
    ctx.restore();
    if (tier === 1) {      // what the path leads to
      var P = ULT_TREE[base][+id.split(":")[1]];
      labelText("then: " + P.t3.map(function (u) { return u.name; }).join(" / "), x + cw / 2, y + ch - 48, 8.5, "#8a909c", "center", 700);
      labelText("then: " + P.t4.map(function (u) { return u.name; }).join(" / "), x + cw / 2, y + ch - 34, 8.5, "#8a909c", "center", 700);
    }
    labelText("[ " + (i + 1) + " ]", x + cw / 2, y + ch - 14, 13, T.color, "center", 700);
    menuButtons.push({ x: x, y: y, w: cw, h: ch, key: "ultpick|" + id, onClick: function () { chooseUlt(i); } });
  })(i);
  labelText(tier === 0 ? "Q fires your ultimate. It charges from the damage you deal and the XP you collect." : "Upgrades stack on everything you picked before.", CANVAS_W / 2, 374, 10.5, "#8a909c", "center", 600);
};
