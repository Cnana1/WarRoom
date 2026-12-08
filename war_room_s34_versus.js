// =====================================================================
// WAR ROOM - STEP 34: VERSUS + CO-OP (same device and online)
//   * one compact engine for two fighters on a real arena:
//       DUEL  - best of 1 / 3 / 5 rounds, blade, gun (manual reload),
//               grenades, sprint, a medkit in the middle every 15 s
//       CO-OP - endless waves of the Crown's troops, a boss every 5th
//               wave; a downed partner is revived by standing next to them
//   * SAME DEVICE: needs two input devices - two controllers, or one
//     controller + keyboard/mouse.  Player 2 joins by pressing A.
//   * ONLINE (Step 35): the host runs this simulation, the guest sends
//     inputs and draws the host's snapshots.  The lobby is the same scene
//     (phase "lobby"): walk around, pick fighters, emote.
// =====================================================================

var VS = {
  hp: 100, speed: 2.5, sprint: 1.5, stamina: 100, drain: 1.6, regen: 0.8,
  blade: { cd: 13, dmg: 17, range: 70, arc: 1.15, knock: 6 },
  gun: { cd: 6, dmg: 7, speed: 11, mag: 12, reload: 28, life: 60 },
  nade: { n: 2, fuse: 34, radius: 62, dmg: 32, range: 150 },
  roundTicks: 1800, medEvery: 300, medHeal: 30,
  revive: 50, bleed: 300, inv: 12
};
var VS_ARENAS = [
  { id: "outpost_yard", name: "Outpost Yard" }, { id: "sewer_trap", name: "The Underworks" }, { id: "ember_trap", name: "Ember Caverns" },
  { id: "frost_trap", name: "Frost Citadel" }, { id: "jungle_ruins", name: "Jungle Ruins" }, { id: "sub_hold", name: "Submarine Hold" },
  { id: "spire_ruins", name: "Spire Ruins" }, { id: "flagship_deck", name: "Flagship Deck" }
];
var VS_FOES = {
  grunt:   { hp: 26, speed: 1.7, dmg: 9, reach: 24, wind: 10, xp: 1 },
  crawler: { hp: 16, speed: 2.6, dmg: 6, reach: 20, wind: 6, xp: 1 },
  zombie:  { hp: 40, speed: 1.2, dmg: 12, reach: 24, wind: 14, xp: 1 },
  brute:   { hp: 80, speed: 1.0, dmg: 20, reach: 32, wind: 18, xp: 2 },
  spitter: { hp: 20, speed: 1.3, dmg: 8, range: 170, shoot: 70, shot: 4.2, xp: 1 },
  archer:  { hp: 24, speed: 1.5, dmg: 9, range: 210, shoot: 56, shot: 6.0, xp: 1 },
  rook:    { hp: 420, speed: 1.4, dmg: 18, reach: 38, wind: 16, xp: 10, boss: true, dash: 140, burst: 110 }
};
var VS_COLORS = ["#ffd35a", "#56ccf2"];

TROPHIES.push(
  { id: "duel_win", name: "First Blood", desc: "Win a duel." },
  { id: "duel_close", name: "Photo Finish", desc: "Win a duel's deciding round with 15 health or less." },
  { id: "duel_flawless", name: "Barely Broke a Sweat", desc: "Win a duel round without taking any damage." },
  { id: "duel_sweep", name: "Clean Sweep", desc: "Win a best-of-3 or best-of-5 duel without losing a round." },
  { id: "duel_comeback", name: "Comeback Kid", desc: "Win a duel after being two rounds behind." },
  { id: "duel_streak", name: "On a Roll", desc: "Win 3 online duels in a row." },
  { id: "coop_boss", name: "Stronger Together", desc: "Defeat a co-op boss with your partner." },
  { id: "coop_revive", name: "Got Your Back", desc: "Revive your partner in co-op." },
  { id: "coop_clean", name: "Perfect Partners", desc: "Reach co-op wave 10 without anyone going down." }
);

// ---------------------------------------------------------------------
// seeded random (both screens agree on the same seed)
// ---------------------------------------------------------------------
function vsRng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

var vs = null;
function vsPlayer(i, name, char, src) {
  return { i: i, name: name, char: char, src: src, x: 0, y: 0, hp: VS.hp, maxHp: VS.hp, weapon: "blade", ammo: VS.gun.mag, reloadT: 0,
           cd: 0, slashT: 0, shootT: 0, throwT: 0, stamina: VS.stamina, nades: VS.nade.n, aim: i === 0 ? 0 : Math.PI, dir: i === 0 ? 0 : 4,
           moving: false, sprinting: false, inv: 0, hurtT: 0, down: false, downT: 0, dead: false, revive: 0, dmgRound: 0, animT: 0,
           input: vsNoInput(), prev: { reload: 0, swap: 0, nade: 0, atk: false }, emote: null, ready: false, kills: 0 };
}
function vsNoInput() { return { mx: 0, my: 0, aim: null, atk: false, sprint: false, reload: 0, swap: 0, nade: 0 }; }

// cfg: { mode, arena (index), rounds, net: null|"host"|"guest", seed, players: [{name, char, src}] }
function startVersus(cfg) {
  var seed = cfg.seed || (Math.floor(Math.random() * 2e9) + 1);
  vs = { mode: cfg.mode || "duel", net: cfg.net || null, seed: seed, rng: vsRng(seed), arenaIx: cfg.arena || 0, rounds: cfg.rounds || 3,
         players: cfg.players.map(function (p, i) { return vsPlayer(i, p.name, p.char, p.src); }),
         bullets: [], nades: [], blasts: [], meds: [], foes: [], shots: [], floats: [], events: [],
         round: 1, score: [0, 0], phase: cfg.phase || "count", pt: 0, tick: 0, medT: VS.medEvery, roundT: VS.roundTicks,
         wave: 0, waveQueue: [], spawnT: 0, waveGap: 0, anyDown: false, result: null, trail: [0, 0], local: !cfg.net, me: cfg.me || 0 };
  vsSetArena();
  vsPlace();
  if (vs.mode === "coop" && vs.phase !== "lobby") vsNextWave();
  gameState = "versus"; paused = false;
  clearPointerInput();
}
function vsSetArena() { var a = VS_ARENAS[vs.arenaIx % VS_ARENAS.length]; setArena(a.id); vs.arena = a; }
function vsFree(x, y) {
  for (var r = 0; r < 160; r += 8) for (var k = 0; k < 12; k++) {
    var a = k * Math.PI / 6, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (px < 20 || px > CANVAS_W - 20 || py < 150 || py > CANVAS_H - 24) continue;
    if (!rectBlocked(px - 14 + PLAYER_FEET.ox, py - 14 + PLAYER_FEET.oy, PLAYER_FEET.w, PLAYER_FEET.h)) return [px, py];
  }
  return [x, y];
}
function vsPlace() {
  var pts = vs.mode === "duel" || vs.phase === "lobby" ? [[110, 330], [530, 330]] : [[280, 360], [360, 360]];
  for (var i = 0; i < vs.players.length; i++) {
    var p = vs.players[i], s = vsFree(pts[i][0], pts[i][1]);
    p.x = s[0]; p.y = s[1]; p.aim = i === 0 ? 0 : Math.PI;
  }
}
function vsResetRound() {
  for (var i = 0; i < vs.players.length; i++) {
    var p = vs.players[i];
    p.hp = p.maxHp; p.ammo = VS.gun.mag; p.reloadT = 0; p.nades = VS.nade.n; p.stamina = VS.stamina; p.dmgRound = 0;
    p.down = false; p.dead = false; p.inv = 30; p.cd = 0; p.slashT = 0;
  }
  vs.bullets = []; vs.nades = []; vs.blasts = []; vs.meds = []; vs.medT = VS.medEvery; vs.roundT = VS.roundTicks;
  vsPlace();
}
function vsEvent(name, x, o) { vs.events.push([name, x | 0]); if (!(vs.net === "guest")) playSfx(name, Object.assign({ x: x }, o || {})); }
function vsFloat(x, y, text, col) { vs.floats.push({ x: x, y: y, text: text, col: col || "#ffffff", t: 0 }); }

// ---------------------------------------------------------------------
// input sources: "kbm", "pad:N", "net", "none"
// ---------------------------------------------------------------------
var vsMouse = false, vsKeyEdges = { reload: 0, swap: 0, nade: 0 };
if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("mousedown", function (e) { if (gameState === "versus" && e.button === 0) vsMouse = true; });
  window.addEventListener("mouseup", function (e) { if (e.button === 0) vsMouse = false; });
}
function padAt(n) {
  var list = (typeof navigator !== "undefined" && navigator.getGamepads) ? navigator.getGamepads() : [];
  var k = 0;
  for (var i = 0; i < list.length; i++) if (list[i] && list[i].connected !== false) { if (k === n) return list[i]; k++; }
  return null;
}
function padCount() { var list = (typeof navigator !== "undefined" && navigator.getGamepads) ? navigator.getGamepads() : []; var n = 0; for (var i = 0; i < list.length; i++) if (list[i] && list[i].connected !== false) n++; return n; }
var vsPadEdges = {};
function readInput(p) {
  var src = p.src || "none";
  if (src === "kbm") {
    var kx = (playerKeys.right ? 1 : 0) - (playerKeys.left ? 1 : 0), ky = (playerKeys.down ? 1 : 0) - (playerKeys.up ? 1 : 0);
    var aim = mouseActive ? Math.atan2(mouseY - p.y, mouseX - p.x) : null;
    return { mx: kx, my: ky, aim: aim, atk: vsMouse || spaceHeld, sprint: shiftHeld, reload: vsKeyEdges.reload, swap: vsKeyEdges.swap, nade: vsKeyEdges.nade };
  }
  if (src.indexOf("pad:") === 0) {
    var g = padAt(+src.slice(4));
    if (!g) return vsNoInput();
    var e = vsPadEdges[src] || (vsPadEdges[src] = { reload: 0, swap: 0, nade: 0, b2: false, b3: false, b5: false });
    var b = function (i) { var x = g.buttons[i]; return !!x && (x.pressed || x.value > 0.5); };
    if (b(2) && !e.b2) e.reload++; if (b(3) && !e.b3) e.swap++; if (b(5) && !e.b5) e.nade++;
    e.b2 = b(2); e.b3 = b(3); e.b5 = b(5);
    var ax = g.axes[0] || 0, ay = g.axes[1] || 0, rx = g.axes[2] || 0, ry = g.axes[3] || 0;
    if (Math.abs(ax) < 0.25) ax = 0; if (Math.abs(ay) < 0.25) ay = 0;
    if (b(14)) ax = -1; if (b(15)) ax = 1; if (b(13)) ay = 1;              // D-pad up = emotes
    var amag = Math.sqrt(rx * rx + ry * ry);
    return { mx: ax, my: ay, aim: amag > 0.35 ? Math.atan2(ry, rx) : null, atk: b(7), sprint: b(6), reload: e.reload, swap: e.swap, nade: e.nade };
  }
  if (src === "net") return p.netInput || vsNoInput();
  if (src === "test") return p.testInput || vsNoInput();
  if (src === "local") {                       // online: keyboard/mouse or the first controller, whichever is in use
    var k = readInput({ src: "kbm", x: p.x, y: p.y }), gp = padAt(0) ? readInput({ src: "pad:0" }) : null;
    if (!gp) return k;
    var padBusy = gp.mx || gp.my || gp.atk || gp.aim !== null || gp.sprint;
    var kbBusy = k.mx || k.my || k.atk || k.sprint;
    var o = padBusy && !kbBusy ? gp : k;
    o.reload = k.reload + gp.reload; o.swap = k.swap + gp.swap; o.nade = k.nade + gp.nade;
    if (o === k && !mouseActive && gp.aim !== null) o.aim = gp.aim;
    return o;
  }
  return vsNoInput();
}

// ---------------------------------------------------------------------
// simulation
// ---------------------------------------------------------------------
function vsAlive(p) { return !p.down && !p.dead; }
function vsMove(p, dx, dy) {
  var bx = p.x - 14, by = p.y - 14;
  var r = moveWithObstacles(bx, by, 28, 28, dx, dy, { minX: 0, maxX: CANVAS_W - 28, minY: 130, maxY: CANVAS_H - 28 }, PLAYER_FEET);
  var moved = Math.abs(r.x - bx) + Math.abs(r.y - by);
  p.x = r.x + 14; p.y = r.y + 14;
  return moved;
}
function vsUpdatePlayer(p) {
  var I = p.input, lobby = vs.phase === "lobby", fight = vs.phase === "fight" || lobby;
  p.animT++;
  if (p.inv > 0) p.inv--; if (p.hurtT > 0) p.hurtT--; if (p.cd > 0) p.cd--; if (p.slashT > 0) p.slashT--; if (p.shootT > 0) p.shootT--; if (p.throwT > 0) p.throwT--;
  if (p.down) {
    p.downT--;
    if (p.downT <= 0 && !p.dead) { p.dead = true; vsFloat(p.x, p.y - 30, p.name + " IS OUT", "#ff8a7a"); }
    p.moving = false;
    return;
  }
  if (p.dead) { p.moving = false; return; }
  if (I.aim !== null && I.aim !== undefined) p.aim = I.aim;
  var mx = I.mx || 0, my = I.my || 0, ml = Math.sqrt(mx * mx + my * my);
  if (ml > 1) { mx /= ml; my /= ml; ml = 1; }
  var want = fight && ml > 0.05;
  p.sprinting = want && I.sprint && p.stamina > 4;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - VS.drain); else p.stamina = Math.min(VS.stamina, p.stamina + VS.regen);
  var sp = VS.speed * (p.sprinting ? VS.sprint : 1) * (p.reloadT > 0 ? 0.8 : 1);
  p.moving = want && vsMove(p, mx * sp, my * sp) > 0.2;
  if (want && (I.aim === null || I.aim === undefined)) p.aim = Math.atan2(my, mx);
  p.dir = angleToDir(p.aim);
  if (lobby) { p.prev.reload = I.reload; p.prev.swap = I.swap; p.prev.nade = I.nade; return; }
  if (!fight) { p.prev.reload = I.reload; p.prev.swap = I.swap; p.prev.nade = I.nade; p.prev.atk = I.atk; return; }
  // swap / reload / grenade (edge counters survive lost packets)
  if (I.swap > p.prev.swap) { p.weapon = p.weapon === "blade" ? "gun" : "blade"; p.reloadT = 0; vsEvent("weapon_switch", p.x, { vol: 0.5 }); }
  if (I.reload > p.prev.reload && p.weapon === "gun" && p.ammo < VS.gun.mag && p.reloadT <= 0) { p.reloadT = VS.gun.reload; vsEvent("reload", p.x); }
  if (I.nade > p.prev.nade && p.nades > 0) vsThrow(p);
  p.prev.reload = I.reload; p.prev.swap = I.swap; p.prev.nade = I.nade;
  if (p.reloadT > 0 && --p.reloadT === 0) { p.ammo = VS.gun.mag; vsEvent("reload_done", p.x, { vol: 0.6 }); }
  // attack
  if (I.atk && p.cd <= 0 && p.reloadT <= 0) {
    if (p.weapon === "blade") vsSlash(p);
    else if (p.ammo > 0) vsShoot(p);
    else if (!p.prev.atk) { vsEvent("dry_fire", p.x); vsFloat(p.x, p.y - 34, "RELOAD (R / X)", "#ffd35a"); p.cd = 10; }
  }
  p.prev.atk = I.atk;
}
function vsTargets(owner) {
  if (vs.mode === "coop") return vs.foes.filter(function (f) { return !f.dead; });
  return vs.players.filter(function (q) { return q !== owner && vsAlive(q); });
}
function vsSlash(p) {
  p.cd = VS.blade.cd; p.slashT = 6;
  vsEvent("blade_" + p.char, p.x, { vary: 0.08 });
  var T = vsTargets(p);
  for (var i = 0; i < T.length; i++) {
    var t = T[i], dx = t.x - p.x, dy = t.y - p.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < VS.blade.range + (t.r || 12) && Math.abs(angleDiff(Math.atan2(dy, dx), p.aim)) <= VS.blade.arc) {
      vsHit(t, VS.blade.dmg, p, Math.cos(p.aim) * VS.blade.knock, Math.sin(p.aim) * VS.blade.knock);
    }
  }
}
function vsShoot(p) {
  p.cd = VS.gun.cd; p.shootT = 4; p.ammo--;
  var a = p.aim + (vs.rng() - 0.5) * 0.06;
  vs.bullets.push({ x: p.x + Math.cos(a) * 16, y: p.y - 4 + Math.sin(a) * 16, vx: Math.cos(a) * VS.gun.speed, vy: Math.sin(a) * VS.gun.speed, o: p.i, life: VS.gun.life, foe: false });
  vsEvent("gun_" + p.char, p.x, { vol: 0.55, vary: 0.05 });
}
function vsThrow(p) {
  p.nades--; p.throwT = 8;
  var d = VS.nade.range;
  vs.nades.push({ x: p.x, y: p.y - 6, tx: p.x + Math.cos(p.aim) * d, ty: p.y + Math.sin(p.aim) * d, t: 0, o: p.i });
  vsEvent("grenade_throw", p.x);
}
function vsHit(t, dmg, from, kx, ky) {
  if (t.foeType) { vsFoeHit(t, dmg, from, kx, ky); return; }
  if (t.inv > 0 || !vsAlive(t)) return;
  if (vs.mode === "coop" && from && from.i !== undefined && !from.foeType) return;   // no friendly fire
  t.hp -= dmg; t.dmgRound += dmg; t.hurtT = 6; t.inv = VS.inv;
  if (kx || ky) vsMove(t, kx || 0, ky || 0);
  vsFloat(t.x, t.y - 30, "-" + Math.round(dmg), "#ff8a7a");
  vsEvent(t.hp > 0 ? "hurt" : "death_player", t.x, { vol: 0.7 });
  if (t.hp <= 0) {
    t.hp = 0;
    if (vs.mode === "coop") { t.down = true; t.downT = VS.bleed; t.revive = 0; vs.anyDown = true; vsFloat(t.x, t.y - 70, t.name.toUpperCase() + " IS DOWN!", "#ff8a7a"); }
    else t.dead = true;
  }
}
function vsUpdateShots() {
  var i, b;
  for (i = vs.bullets.length - 1; i >= 0; i--) {
    b = vs.bullets[i]; b.x += b.vx; b.y += b.vy; b.life--;
    var gone = b.life <= 0 || b.x < 0 || b.x > CANVAS_W || b.y < 120 || b.y > CANVAS_H || pointBlocked(b.x, b.y);
    if (!gone) {
      var T = b.foe ? vs.players.filter(vsAlive) : vsTargets(vs.players[b.o]);
      for (var k = 0; k < T.length; k++) {
        var t = T[k];
        if (Math.abs(t.x - b.x) < (t.r || 12) && Math.abs(t.y - 4 - b.y) < (t.r || 14)) {
          vsHit(t, b.dmg || VS.gun.dmg, b.foe ? { foeType: "shot" } : vs.players[b.o], b.vx * 0.25, b.vy * 0.25);
          gone = true; break;
        }
      }
    }
    if (gone) vs.bullets.splice(i, 1);
  }
  for (i = vs.nades.length - 1; i >= 0; i--) {
    var n = vs.nades[i]; n.t++;
    var u = Math.min(1, n.t / 14);
    n.cx = n.x + (n.tx - n.x) * u; n.cy = n.y + (n.ty - n.y) * u - Math.sin(u * Math.PI) * 26;
    if (u >= 1 && pointBlocked(n.tx, n.ty)) { n.tx = n.cx; n.ty = n.cy; }
    if (n.t >= VS.nade.fuse) {
      vs.nades.splice(i, 1);
      vs.blasts.push({ x: n.tx, y: n.ty, t: 0 });
      vsEvent("explosion", n.tx);
      var R = VS.nade.radius, thrower = vs.players[n.o];
      var hit = vs.mode === "coop" ? vs.foes.filter(function (f) { return !f.dead; }) : vs.players.filter(vsAlive);
      for (var k2 = 0; k2 < hit.length; k2++) {
        var t2 = hit[k2], d = Math.hypot(t2.x - n.tx, t2.y - n.ty);
        if (d < R) {
          var dmg = VS.nade.dmg * (1 - d / R * 0.6) * (t2 === thrower ? 0.5 : 1);
          vsHit(t2, dmg, thrower, (t2.x - n.tx) / Math.max(1, d) * 10, (t2.y - n.ty) / Math.max(1, d) * 10);
        }
      }
    }
  }
  for (i = vs.blasts.length - 1; i >= 0; i--) if (++vs.blasts[i].t > 16) vs.blasts.splice(i, 1);
  for (i = vs.floats.length - 1; i >= 0; i--) if (++vs.floats[i].t > 30) vs.floats.splice(i, 1);
}
function vsUpdateMeds() {
  if (vs.mode === "duel" && --vs.medT <= 0 && !vs.meds.length) {
    var s = vsFree(320, 300);
    vs.meds.push({ x: s[0], y: s[1], t: 0 });
    vs.medT = VS.medEvery;
    vsEvent("supply_drop", s[0], { vol: 0.6 });
  }
  for (var i = vs.meds.length - 1; i >= 0; i--) {
    var m = vs.meds[i]; m.t++;
    for (var k = 0; k < vs.players.length; k++) {
      var p = vs.players[k];
      if (vsAlive(p) && p.hp < p.maxHp && Math.hypot(p.x - m.x, p.y - m.y) < 22) {
        p.hp = Math.min(p.maxHp, p.hp + (m.heal || VS.medHeal)); vs.meds.splice(i, 1); vsEvent("heal", m.x); vsFloat(p.x, p.y - 30, "+" + (m.heal || VS.medHeal), "#8ae0b0");
        break;
      }
    }
  }
}

// ---- co-op foes ------------------------------------------------------
function vsNextWave() {
  vs.wave++;
  var w = vs.wave, q = [];
  if (w % 5 === 0) q.push("rook");
  var pool = w < 3 ? ["grunt", "crawler"] : w < 6 ? ["grunt", "crawler", "spitter", "zombie"] : ["grunt", "crawler", "spitter", "zombie", "brute", "archer"];
  var n = 4 + Math.floor(w * 1.6);
  for (var i = 0; i < n; i++) q.push(pool[Math.floor(vs.rng() * pool.length)]);
  vs.waveQueue = q; vs.spawnT = 30;
  vsFloat(320, 200, (w % 5 === 0 ? "BOSS WAVE " : "WAVE ") + w, "#ffd35a");
  vsEvent(w % 5 === 0 ? "roar_rook" : "wave_start", 320);
  // the fallen come back at half health for the new wave
  for (var k = 0; k < vs.players.length; k++) {
    var p = vs.players[k];
    if (p.dead || p.down) { p.dead = false; p.down = false; p.hp = Math.round(p.maxHp * 0.5); p.inv = 40; var s = vsFree(320, 360); p.x = s[0]; p.y = s[1]; }
    p.nades = Math.min(3, p.nades + 1);
  }
  vs.meds.push((function () { var s = vsFree(320, 300); return { x: s[0], y: s[1], t: 0, heal: 25 }; })());
}
function vsSpawnFoe(type) {
  var sp = (currentArena && currentArena.spawns && currentArena.spawns.length) ? currentArena.spawns : [[60, 160], [580, 160], [320, 150]];
  var best = null, bd = -1;
  for (var t = 0; t < 4; t++) {
    var s = sp[Math.floor(vs.rng() * sp.length)], d = Math.min.apply(null, vs.players.map(function (p) { return Math.hypot(p.x - s[0], p.y - s[1]); }));
    if (d > bd) { bd = d; best = s; }
  }
  var D = VS_FOES[type], boss = !!D.boss, scaleHp = 1 + 0.08 * (vs.wave - 1) + (boss ? 0.25 * Math.floor(vs.wave / 5 - 1) : 0);
  vs.foes.push({ foeType: type, x: best[0], y: best[1], hp: Math.round(D.hp * scaleHp), maxHp: Math.round(D.hp * scaleHp), r: boss ? 22 : 13, state: "spawn", st: 18,
                 face: 0, dir: 2, animT: 0, cd: 30, dead: false, deathT: 0, boss: boss, hurtT: 0, moving: false, target: 0 });
}
function vsFoeHit(f, dmg, from, kx, ky) {
  if (f.dead || f.state === "spawn") return;
  f.hp -= dmg; f.hurtT = 5;
  vsFloat(f.x, f.y - 26, String(Math.round(dmg)), "#ffffff");
  if (!f.boss && (kx || ky)) { f.x += kx * 0.6; f.y += ky * 0.6; }
  if (f.hp <= 0) {
    f.dead = true; f.deathT = 0; f.hp = 0;
    vsEvent(f.boss ? "enemy_die_big" : "enemy_die", f.x);
    if (from && from.i !== undefined) from.kills++;
    if (f.boss && vs.players.every(function (p) { return !p.dead; })) vs.bossDown = true;
  } else vsEvent("enemy_hit", f.x, { vol: 0.5, gap: 40 });
}
function vsUpdateFoes() {
  if (vs.waveQueue.length && --vs.spawnT <= 0) { vsSpawnFoe(vs.waveQueue.shift()); vs.spawnT = Math.max(12, 34 - vs.wave * 2); }
  var alive = vs.players.filter(vsAlive);
  for (var i = vs.foes.length - 1; i >= 0; i--) {
    var f = vs.foes[i], D = VS_FOES[f.foeType];
    f.animT++;
    if (f.hurtT > 0) f.hurtT--;
    if (f.dead) { if (++f.deathT > 30) vs.foes.splice(i, 1); continue; }
    if (f.state === "spawn") { if (--f.st <= 0) f.state = "chase"; continue; }
    if (!alive.length) { f.moving = false; continue; }
    var tgt = alive[0], td = 1e9;
    for (var k = 0; k < alive.length; k++) { var d0 = Math.hypot(alive[k].x - f.x, alive[k].y - f.y); if (d0 < td) { td = d0; tgt = alive[k]; } }
    var dx = tgt.x - f.x, dy = tgt.y - f.y, d = Math.max(1, Math.sqrt(dx * dx + dy * dy)), ang = Math.atan2(dy, dx);
    f.face = ang; f.dir = angleToDir(ang);
    if (f.cd > 0) f.cd--;
    if (D.range) {          // shooters keep their distance
      var mvx = 0, mvy = 0;
      if (d > D.range) { mvx = dx / d; mvy = dy / d; } else if (d < D.range * 0.6) { mvx = -dx / d; mvy = -dy / d; } else { mvx = -dy / d * 0.6; mvy = dx / d * 0.6; }
      f.moving = vsFoeMove(f, mvx * D.speed, mvy * D.speed);
      if (f.cd <= 0 && d < D.range + 40) {
        f.cd = D.shoot; f.shootT = 6;
        vs.bullets.push({ x: f.x + Math.cos(ang) * 14, y: f.y - 4 + Math.sin(ang) * 14, vx: Math.cos(ang) * D.shot, vy: Math.sin(ang) * D.shot, o: -1, foe: true, dmg: D.dmg, life: 90 });
        vsEvent(f.foeType === "archer" ? "shot_arrow" : "spit", f.x, { vol: 0.5, gap: 60 });
      }
      continue;
    }
    if (f.state === "wind") {
      f.moving = false;
      if (--f.st <= 0) {
        f.state = "chase"; f.cd = 26; f.slashT = 6;
        if (d < D.reach + 16) vsHit(tgt, D.dmg, { foeType: f.foeType }, dx / d * 5, dy / d * 5);
        vsEvent(f.boss ? "boss_slam" : "grunt_swing", f.x, { vol: 0.6, gap: 40 });
      }
      continue;
    }
    if (f.state === "dash") {
      f.moving = true;
      vsFoeMove(f, f.dvx, f.dvy);
      if (Math.hypot(tgt.x - f.x, tgt.y - f.y) < 26 && !f.dashHit) { f.dashHit = true; vsHit(tgt, D.dmg, { foeType: f.foeType }, f.dvx * 2, f.dvy * 2); }
      if (--f.st <= 0) { f.state = "chase"; f.cd = 40; }
      continue;
    }
    if (f.boss && f.cd <= 0) {
      var r = vs.rng();
      if (r < 0.4 && d > 90) { f.state = "dash"; f.st = 22; f.dashHit = false; f.dvx = dx / d * 6; f.dvy = dy / d * 6; vsEvent("dash", f.x); continue; }
      if (r < 0.75) {
        f.cd = D.burst;
        for (var s = 0; s < 12; s++) { var a = s * Math.PI / 6 + vs.rng() * 0.2; vs.bullets.push({ x: f.x, y: f.y - 6, vx: Math.cos(a) * 3.6, vy: Math.sin(a) * 3.6, o: -1, foe: true, dmg: 9, life: 120 }); }
        vsEvent("boss_slam", f.x); continue;
      }
    }
    if (d < D.reach + 10 && f.cd <= 0) { f.state = "wind"; f.st = D.wind; f.moving = false; continue; }
    f.moving = vsFoeMove(f, dx / d * D.speed, dy / d * D.speed);
  }
  // wave over?
  if (!vs.waveQueue.length && !vs.foes.some(function (f) { return !f.dead; })) {
    if (vs.bossDown) { vs.bossDown = false; vsAward("coop_boss"); }
    if (vs.wave >= 10 && !vs.anyDown) vsAward("coop_clean");
    if (++vs.waveGap > 50) { vs.waveGap = 0; vsNextWave(); }
  }
}
function vsFoeMove(f, dx, dy) {
  var r = moveWithObstacles(f.x - 12, f.y - 12, 24, 24, dx, dy, { minX: 0, maxX: CANVAS_W - 24, minY: 130, maxY: CANVAS_H - 24 }, { ox: 4, oy: 10, w: 16, h: 14 });
  var m = Math.abs(r.x + 12 - f.x) + Math.abs(r.y + 12 - f.y);
  f.x = r.x + 12; f.y = r.y + 12;
  return m > 0.2;
}
function vsRevives() {
  for (var i = 0; i < vs.players.length; i++) {
    var p = vs.players[i];
    if (!p.down || p.dead) continue;
    var helper = vs.players.filter(function (q) { return q !== p && vsAlive(q) && Math.hypot(q.x - p.x, q.y - p.y) < 34; })[0];
    if (helper) {
      if (++p.revive >= VS.revive) {
        p.down = false; p.hp = Math.round(p.maxHp * 0.4); p.inv = 40; p.revive = 0;
        vsFloat(p.x, p.y - 34, "REVIVED!", "#8ae0b0"); vsEvent("heal", p.x);
        vsAward("coop_revive", helper);
      }
    } else p.revive = Math.max(0, p.revive - 2);
  }
}

// trophies: in online play each screen awards its own player
function vsAward(id, who) {
  if (vs.net === "guest") return;                                   // the guest hears about it in a snapshot event
  if (vs.net === "host") {
    if (!who) { awardIf(id); vs.events.push(["trophy:" + id, -1]); return; }   // shared (co-op) trophy
    if (who.i !== vs.me) { vs.events.push(["trophy:" + id, who.i]); return; }
  }
  awardIf(id);
}

// ---- rounds / match --------------------------------------------------
function vsUpdate() {
  vs.tick++; vs.pt++;
  for (var i = 0; i < vs.players.length; i++) vs.players[i].input = readInput(vs.players[i]);
  if (vs.phase === "lobby") { for (var j = 0; j < vs.players.length; j++) if (vs.players[j].src !== "net" || vs.net !== "guest") vsUpdatePlayer(vs.players[j]); return; }
  if (vs.phase === "count") { if (vs.pt === 1) vsEvent("wave_start", 320); if (vs.pt > 50) { vs.phase = "fight"; vs.pt = 0; } }
  for (var k = 0; k < vs.players.length; k++) vsUpdatePlayer(vs.players[k]);
  if (vs.phase === "matchEnd") { vsUpdateShots(); return; }
  if (vs.phase === "fight") {
    vsUpdateShots(); vsUpdateMeds();
    if (vs.mode === "coop") {
      vsUpdateFoes(); vsRevives();
      if (vs.players.every(function (p) { return !vsAlive(p); }) && vs.players.every(function (p) { return p.dead || p.down; }) && vs.players.every(function (p) { return p.dead || p.downT < VS.bleed - 1; })) {
        if (vs.players.every(function (p) { return p.dead; }) || vs.players.every(function (p) { return p.down || p.dead; })) vsEndMatch();
      }
    } else {
      vs.roundT--;
      var a = vs.players[0], b = vs.players[1];
      var over = !vsAlive(a) || !vsAlive(b) || vs.roundT <= 0;
      if (over) {
        var w = !vsAlive(a) && vsAlive(b) ? 1 : !vsAlive(b) && vsAlive(a) ? 0 : (a.hp / a.maxHp >= b.hp / b.maxHp ? 0 : 1);
        if (!vsAlive(a) && !vsAlive(b)) w = -1;
        vsRoundEnd(w);
      }
    }
  } else if (vs.phase === "roundEnd") {
    vsUpdateShots();
    if (vs.pt > 60) {
      var need = Math.ceil(vs.rounds / 2);
      if (vs.score[0] >= need || vs.score[1] >= need) vsEndMatch();
      else { vs.round++; vsResetRound(); vs.phase = "count"; vs.pt = 0; }
    }
  }
}
function vsRoundEnd(w) {
  vs.phase = "roundEnd"; vs.pt = 0; vs.roundWinner = w;
  if (w >= 0) {
    var winner = vs.players[w];
    vs.score[w]++;
    vsEvent("wave_clear", 320);
    if (winner.dmgRound === 0) vsAward("duel_flawless", winner);
    // trailing by two rounds at some point?
    var other = 1 - w;
    if (vs.score[other] - (vs.score[w] - 1) >= 2) vs.trail[w] = Math.max(vs.trail[w], 2);
    var need = Math.ceil(vs.rounds / 2);
    if (vs.score[w] >= need && winner.hp <= 15) vsAward("duel_close", winner);
  }
}
function vsEndMatch() {
  vs.phase = "matchEnd"; vs.pt = 0;
  if (vs.mode === "coop") {
    vs.result = { mode: "coop", wave: vs.wave, kills: vs.players.map(function (p) { return p.kills; }) };
    bumpStat("coopBest", 0);
    if ((profile.stats.coopBest || 0) < vs.wave) { profile.stats.coopBest = vs.wave; profileChanged(); }
    if (typeof playSting === "function") playSting("sting_defeat", 0.15, 4);
  } else {
    var w = vs.score[0] > vs.score[1] ? 0 : 1, winner = vs.players[w], loser = vs.players[1 - w];
    vs.result = { mode: "duel", winner: winner.name, wi: w, score: vs.score.slice() };
    vsAward("duel_win", winner);
    if (vs.rounds > 1 && vs.score[1 - w] === 0) vsAward("duel_sweep", winner);
    if (vs.trail[w] >= 2) vsAward("duel_comeback", winner);
    if (!vs.net || w === vs.me) bumpStat("duelWins", 1);
    if (vs.net) {
      if (w === vs.me) { profile.stats.duelStreakNow = (profile.stats.duelStreakNow || 0) + 1; if (profile.stats.duelStreakNow >= 3) awardIf("duel_streak"); }
      else profile.stats.duelStreakNow = 0;
      profileChanged();
    }
    playSting("sting_victory", 0.2, 3);
  }
  if (typeof onVersusEnd === "function") onVersusEnd(vs.result);
}
function leaveVersus(page) {
  var wasNet = vs && vs.net;
  vs = null;
  gameState = "menu"; menuPage = page || "together"; paused = false;
  if (wasNet && typeof netLeaveLobby === "function") netLeaveLobby();
}

// ---------------------------------------------------------------------
// drawing
// ---------------------------------------------------------------------
function vsAnim(p) {
  if (p.dead) return { w: "gun", a: "death", f: 4 };
  if (p.down) return { w: "gun", a: "death", f: 3 };
  if (p.throwT > 0) return { w: "throw", a: "throw", f: 2 - Math.floor(p.throwT / 3) };
  if (p.hurtT > 0) return { w: p.weapon === "gun" ? "gun" : "blade", a: "hurt", f: 0 };
  if (p.weapon === "blade" && p.slashT > 0) return { w: "blade", a: "slash", f: Math.min(2, Math.floor((6 - p.slashT) / 2)) };
  if (p.weapon === "gun" && p.reloadT > 0) return { w: "gun", a: "reload", f: Math.min(2, Math.floor((VS.gun.reload - p.reloadT) / 10)) };
  if (p.weapon === "gun" && p.shootT > 0) return { w: "gun", a: "shoot", f: p.shootT > 2 ? 0 : 1 };
  var a = p.moving ? (p.sprinting ? "sprint" : "walk") : "idle", m = ANIM_META[a];
  return { w: p.weapon === "gun" ? "gun" : "blade", a: a, f: Math.floor(p.animT / m.tpf) % m.frames };
}
function drawVsPlayer(p) {
  ctx.save();
  ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 14, 5, 0, 0, TWO_PI); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = VS_COLORS[p.i]; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 16, 6, 0, 0, TWO_PI); ctx.stroke();
  ctx.restore();
  var d = p.dance && vs.phase === "lobby" ? null : vsAnim(p);
  if (p.dance) {
    var di = sheetImg("players", p.char, "dance", p.dance.id);
    if (imgReady(di)) drawFrameRaw(di, Math.floor(p.dance.t / 3) % 8, 2, p.x, p.y, SPRITE_SCALE, 0, 1);
  } else {
    var img = sheetImg("players", p.char, d.w, d.a);
    drawFrameRaw(img, d.f, p.dir, p.x, p.y, SPRITE_SCALE, p.hurtT > 0 ? 0.5 : 0, p.inv > 0 && Math.floor(p.inv / 2) % 2 ? 0.5 : 1);
  }
  if (p.slashT > 0) {
    ctx.save(); ctx.globalAlpha = p.slashT / 6; ctx.strokeStyle = VS_COLORS[p.i]; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y, VS.blade.range * 0.8, p.aim - VS.blade.arc, p.aim + VS.blade.arc); ctx.stroke(); ctx.restore();
  }
  // name + health above the head
  var y = p.y - 46;
  ctx.save();
  ctx.font = ufont(10, 800); ctx.textAlign = "center"; ctx.fillStyle = VS_COLORS[p.i];
  ctx.fillText(p.name, p.x, y - 4, 90);
  if (vs.phase !== "lobby") {
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(p.x - 20, y, 40, 5);
    ctx.fillStyle = p.hp > p.maxHp * 0.35 ? "#6fcf97" : "#eb5757"; ctx.fillRect(p.x - 20, y, 40 * Math.max(0, p.hp / p.maxHp), 5);
  } else if (p.ready || p.host) {
    ctx.font = ufont(8, 800); ctx.fillStyle = p.host ? "#ffd35a" : "#8ae0b0"; ctx.fillText(p.host ? "HOST" : "READY", p.x, y + 6);
  }
  if (p.down && !p.dead) {                 // under the feet, so it never stacks on the name tag
    var fy = p.y + 24;
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(p.x - 22, fy, 44, 5);
    ctx.fillStyle = "#8ae0b0"; ctx.fillRect(p.x - 22, fy, 44 * p.revive / VS.revive, 5);
    ctx.font = ufont(8, 800); ctx.fillStyle = "#ff8a7a"; ctx.fillText("DOWN " + Math.ceil(p.downT / 20) + "s - stand close to revive", p.x, fy + 14);
  }
  ctx.restore();
  if (p.emote && p.emote.t < EMOTE.bubbleTicks && typeof drawEmoteBubble === "function") drawEmoteBubble(p.x, p.y - 10, p.emote.e, p.emote.t, p.i === vs.me);
}
function drawVsFoe(f) {
  var T = ENEMY_TYPES[f.foeType], w = T.weapon, a = f.dead ? "death" : f.state === "spawn" ? "idle" : (f.slashT > 0 ? (w === "gun" ? "shoot" : "slash") : f.shootT > 0 ? "shoot" : f.moving ? "walk" : "idle");
  if (f.slashT > 0) f.slashT--; if (f.shootT > 0) f.shootT--;
  var m = ANIM_META[a] || ANIM_META.idle, fr = a === "death" ? Math.min(m.frames - 1, Math.floor(f.deathT / 3)) : Math.floor(f.animT / m.tpf) % m.frames;
  var img = sheetImg("enemies", f.foeType, w, a);
  ctx.save();
  if (f.state === "spawn") ctx.globalAlpha = 1 - f.st / 18;
  if (f.dead) ctx.globalAlpha = Math.max(0, 1 - f.deathT / 30);
  ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(f.x, f.y + 12, f.r, 5, 0, 0, TWO_PI); ctx.fill();
  drawFrameRaw(img, fr, f.dir, f.x, f.y, (T.scale || 1.2) * (f.boss ? 1 : 0.95), f.hurtT > 0 ? 0.6 : 0, ctx.globalAlpha);
  if (f.state === "wind" && !f.dead) { ctx.strokeStyle = "rgba(255,90,70,0.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x, f.y, (VS_FOES[f.foeType].reach || 24) + 6, 0, TWO_PI); ctx.stroke(); }
  if (!f.dead && f.hp < f.maxHp) { ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(f.x - 14, f.y - 30 - (f.boss ? 14 : 0), 28, 3); ctx.fillStyle = "#eb5757"; ctx.fillRect(f.x - 14, f.y - 30 - (f.boss ? 14 : 0), 28 * f.hp / f.maxHp, 3); }
  ctx.restore();
}
function drawVersus() {
  drawArena();
  var i;
  for (i = 0; i < vs.meds.length; i++) {
    var m = vs.meds[i], bob = Math.sin(m.t * 0.12) * 2;
    ctx.save(); ctx.fillStyle = "rgba(111,207,151,0.25)"; ctx.beginPath(); ctx.arc(m.x, m.y, 14, 0, TWO_PI); ctx.fill();
    if (imgReady(imgPickup.health)) ctx.drawImage(imgPickup.health, m.x - 11, m.y - 11 + bob, 22, 22);
    else { ctx.fillStyle = "#e8e4da"; ctx.fillRect(m.x - 8, m.y - 6, 16, 12); }
    ctx.restore();
  }
  // depth sort fighters + foes
  var list = vs.players.map(function (p) { return { y: p.y, p: p }; }).concat(vs.foes.map(function (f) { return { y: f.y, f: f }; }));
  list.sort(function (a, b) { return a.y - b.y; });
  for (i = 0; i < list.length; i++) { if (list[i].p) drawVsPlayer(list[i].p); else drawVsFoe(list[i].f); }
  for (i = 0; i < vs.bullets.length; i++) {
    var b = vs.bullets[i];
    ctx.fillStyle = b.foe ? "#ff9a6a" : VS_COLORS[b.o] || "#ffffff";
    ctx.beginPath(); ctx.arc(b.x, b.y, b.foe ? 4 : 3, 0, TWO_PI); ctx.fill();
  }
  for (i = 0; i < vs.nades.length; i++) {
    var n = vs.nades[i], blink = Math.floor(n.t / 3) % 2;
    ctx.fillStyle = blink ? "#ff6b5b" : "#5a6b4a"; ctx.beginPath(); ctx.arc(n.cx || n.x, n.cy || n.y, 5, 0, TWO_PI); ctx.fill();
    if (n.t > 14) { ctx.strokeStyle = "rgba(255,90,70,0.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(n.tx, n.ty, VS.nade.radius, 0, TWO_PI); ctx.stroke(); }
  }
  for (i = 0; i < vs.blasts.length; i++) {
    var bl = vs.blasts[i], k = bl.t / 16;
    ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = "#ffb35a"; ctx.beginPath(); ctx.arc(bl.x, bl.y, VS.nade.radius * (0.4 + 0.6 * k), 0, TWO_PI); ctx.fill(); ctx.restore();
  }
  for (i = 0; i < vs.floats.length; i++) {
    var fl = vs.floats[i];
    ctx.save(); ctx.globalAlpha = Math.min(1, (30 - fl.t) / 10); labelText(fl.text, fl.x, fl.y - fl.t * 0.7, fl.text.length > 8 ? 12 : 11, fl.col, "center", 800); ctx.restore();
  }
  drawVsHud();
}
function drawVsHud() {
  if (vs.phase === "lobby") return;
  for (var i = 0; i < 2; i++) {
    var p = vs.players[i], x = i === 0 ? 12 : CANVAS_W - 212, al = i === 0 ? "left" : "right", tx = i === 0 ? x : x + 200;
    ctx.save();
    ctx.fillStyle = "rgba(8,10,14,0.78)"; roundRect(ctx, x, 10, 200, 46, 10); ctx.fill();
    ctx.strokeStyle = VS_COLORS[i]; ctx.lineWidth = 1.2; roundRect(ctx, x, 10, 200, 46, 10); ctx.stroke();
    ctx.restore();
    labelText(p.name + (vs.net && i === vs.me ? "  (you)" : ""), i === 0 ? x + 10 : x + 190, 25, 11, VS_COLORS[i], al, 800);
    ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(x + 10, 31, 180, 7);
    ctx.fillStyle = p.hp > p.maxHp * 0.35 ? "#6fcf97" : "#eb5757"; ctx.fillRect(i === 0 ? x + 10 : x + 190 - 180 * p.hp / p.maxHp, 31, 180 * Math.max(0, p.hp / p.maxHp), 7);
    var wtxt = (p.weapon === "gun" ? (p.reloadT > 0 ? "RELOADING" : "GUN " + p.ammo + "/" + VS.gun.mag) : "BLADE") + "   GRENADES " + p.nades;
    labelText(wtxt, i === 0 ? x + 10 : x + 190, 50, 9, "#c8ccd4", al, 700);
  }
  var mid;
  if (vs.mode === "duel") {
    labelText(vs.score[0] + "  -  " + vs.score[1], CANVAS_W / 2, 32, 20, "#ffffff", "center", 900);
    labelText("ROUND " + vs.round + "  •  BEST OF " + vs.rounds + "  •  " + Math.ceil(Math.max(0, vs.roundT) / 20) + "s", CANVAS_W / 2, 50, 9, "#9aa0ac", "center", 700);
  } else {
    labelText("WAVE " + vs.wave, CANVAS_W / 2, 32, 18, "#ffd35a", "center", 900);
    var left = vs.waveQueue.length + vs.foes.filter(function (f) { return !f.dead; }).length;
    labelText(left + " LEFT  •  KILLS " + vs.players[0].kills + " / " + vs.players[1].kills, CANVAS_W / 2, 50, 9, "#9aa0ac", "center", 700);
  }
  if (vs.phase === "count") {
    var n = 3 - Math.floor(vs.pt / 17);
    titleText(n > 0 ? String(n) : "FIGHT!", CANVAS_W / 2, 240, 52, { theme: "menu", blur: 18 });
    if (vs.mode === "duel" && vs.round === 1 && vs.pt < 40) labelText(vs.arena.name.toUpperCase(), CANVAS_W / 2, 280, 12, "#c8ccd4", "center", 800);
  } else if (vs.phase === "roundEnd") {
    var w = vs.roundWinner;
    titleText(w < 0 ? "DRAW" : vs.players[w].name.toUpperCase() + " TAKES THE ROUND", CANVAS_W / 2, 230, 26, { theme: "menu", blur: 14 });
  } else if (vs.phase === "matchEnd") {
    ctx.save(); ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); ctx.restore();
    if (vs.mode === "duel") {
      titleText(vs.result.winner.toUpperCase() + " WINS", CANVAS_W / 2, 200, 40, { theme: "menu", blur: 18 });
      labelText(vs.score[0] + " - " + vs.score[1], CANVAS_W / 2, 236, 18, "#ffffff", "center", 900);
    } else {
      titleText("THE LINE BROKE ON WAVE " + vs.wave, CANVAS_W / 2, 200, 30, { theme: "menu", blur: 16 });
      labelText("Kills: " + vs.players[0].name + " " + vs.players[0].kills + "   •   " + vs.players[1].name + " " + vs.players[1].kills + "   •   Best: wave " + (profile.stats.coopBest || vs.wave), CANVAS_W / 2, 236, 12, "#c8ccd4", "center", 700);
    }
    if (vs.pt > 30) {
      if (!vs.net || vs.net === "host" || vs.local) drawMenuButton(vs.net ? "Back to the lobby" : "Rematch", CANVAS_W / 2 - 150, 270, 140, 30, function () { vsRematch(); }, "rgba(46,110,70,0.95)", "#8ae0b0");
      drawMenuButton("Leave", CANVAS_W / 2 + 10, 270, 140, 30, function () { leaveVersus(); }, "rgba(60,30,30,0.95)", "#ff8a7a");
      if (vs.net === "guest") labelText("Waiting for the host...", CANVAS_W / 2, 320, 11, "#9aa0ac", "center", 700);
    }
  }
}
function vsRematch() {
  if (vs.net && typeof netBackToLobby === "function") { netBackToLobby(); return; }
  var cfg = { mode: vs.mode, arena: vs.arenaIx, rounds: vs.rounds, players: vs.players.map(function (p) { return { name: p.name, char: p.char, src: p.src }; }) };
  startVersus(cfg);
}

// ---------------------------------------------------------------------
// state hookup
// ---------------------------------------------------------------------
STATE_HANDLERS.versus = function () {
  if (!vs) { gameState = "menu"; menuPage = "together"; return; }
  if (!paused) {
    if (vs.net === "guest" && vs.phase !== "lobby") { if (typeof netGuestTick === "function") netGuestTick(); }
    else vsUpdate();
    for (var i = 0; i < vs.players.length; i++) { var p = vs.players[i]; if (p.emote) p.emote.t++; if (p.dance) { p.dance.t++; if (p.moving || p.dance.t > EMOTE.danceMax) p.dance = null; } }
    if (vs.net === "host" && typeof netHostTick === "function") netHostTick();
    if (vs.net && vs.phase === "lobby" && typeof netLobbyTick === "function") netLobbyTick();
  }
  drawVersus();
  if (typeof drawLobbyUi === "function" && vs && vs.phase === "lobby") drawLobbyUi();
  if (wheel && wheel.open && typeof drawEmoteWheel === "function") drawEmoteWheel();
};
var _s34_desiredMusic = desiredMusic;
desiredMusic = function () {
  if (gameState === "versus" && vs) return vs.phase === "lobby" ? "menu" : vs.mode === "coop" ? "survival" : "boss3";
  return _s34_desiredMusic();
};
// emotes work in versus too: the local player's avatar shows the bubble
var _s34_emoteAllowed = emoteAllowed;
emoteAllowed = function () { if (gameState === "versus" && vs) return !paused; return _s34_emoteAllowed(); };
emoteListeners.push(function (entry) {
  if (gameState !== "versus" || !vs) return;
  var me = vs.players[vs.me];
  if (entry.charAt(0) === "d") { emoteFx = null; dance = null; if (danceUnlocked(entry.slice(2))) me.dance = { id: entry.slice(2), t: 0 }; }
  else me.emote = { e: entry, t: 0 };
  if (vs.net && typeof netSend === "function") netSend({ t: "emote", e: entry });
});
// keys for versus: R reload, G grenade, Q / 1 / 2 / wheel swap, Esc leave
document.addEventListener("DOMContentLoaded", function () {
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (gameState === "versus" && vs && !(event.target && event.target.tagName === "INPUT")) {
      var c = event.code;
      if (c === "KeyR" && !event.repeat) { vsKeyEdges.reload++; return; }
      if (c === "KeyG" && !event.repeat) { vsKeyEdges.nade++; return; }
      if ((c === "KeyQ" || c === "Digit1" || c === "Digit2") && !event.repeat && !(wheel && wheel.open)) { vsKeyEdges.swap++; return; }
      if (c === "Escape" && !event.repeat) {
        if (vs.phase === "matchEnd" || vs.phase === "lobby") leaveVersus();
        else if (typeof dialog === "function" && typeof document.createElement === "function" && document.body) dialog("Leave the match?", [], { text: "Leave", danger: true }, function (v, done) { done(); leaveVersus(); }, vs.net ? "Your partner goes back to the lobby." : "The match ends here.");
        else leaveVersus();
        return;
      }
    }
    prev(event);
  };
});
if (typeof window !== "undefined" && window.addEventListener) window.addEventListener("wheel", function () { if (gameState === "versus" && vs) vsKeyEdges.swap++; });

// ---------------------------------------------------------------------
// LOCAL (same device) lobby: two input devices required
// ---------------------------------------------------------------------
var localJoin = null;   // { mode, slots: [src|null, src|null], chars: [..], arena, rounds }
function openLocalTogether(mode) {
  localJoin = { mode: mode, slots: ["kbm", null], chars: [settings.character, CHARACTERS[1 % CHARACTERS.length].id], arena: 0, rounds: 3, prevA: {} };
  menuPage = "localjoin";
}
PRE_FRAME.push(function () {
  if (!(gameState === "menu" && menuPage === "localjoin" && localJoin)) return;
  var n = padCount();
  for (var k = 0; k < n; k++) {
    var g = padAt(k), src = "pad:" + k;
    if (!g) continue;
    var A = !!(g.buttons[0] && (g.buttons[0].pressed || g.buttons[0].value > 0.5)), B = !!(g.buttons[1] && g.buttons[1].pressed);
    var L = !!(g.buttons[14] && g.buttons[14].pressed), R = !!(g.buttons[15] && g.buttons[15].pressed);
    var pv = localJoin.prevA[src] || {};
    var slot = localJoin.slots.indexOf(src);
    if (A && !pv.A && slot < 0) {
      if (!localJoin.slots[1]) { localJoin.slots[1] = src; playSfx("card_pick"); }
      else if (localJoin.slots[0] === "kbm") { localJoin.slots[0] = src; playSfx("card_pick"); }       // a second pad replaces the keyboard
    }
    if (slot >= 0 && (L && !pv.L || R && !pv.R)) { localJoin.chars[slot] = cycleChar(localJoin.chars[slot], R ? 1 : -1); playSfx("ui_hover"); }
    if (B && !pv.B && slot === 1) { localJoin.slots[1] = null; playSfx("ui_back"); }
    localJoin.prevA[src] = { A: A, B: B, L: L, R: R };
  }
});
function cycleChar(id, d) {
  var ids = CHARACTERS.filter(function (c) { return typeof characterExists !== "function" || characterExists(c.id); }).map(function (c) { return c.id; });
  var i = ids.indexOf(id);
  return ids[(i + d + ids.length) % ids.length];
}
function charName(id) { for (var i = 0; i < CHARACTERS.length; i++) if (CHARACTERS[i].id === id) return CHARACTERS[i].name; return id; }
function srcLabel(s) { return !s ? "Press A on a controller to join" : s === "kbm" ? "Keyboard + mouse" : "Controller " + (+s.slice(4) + 1); }
MENU_PAGES.localjoin = function () {
  var J = localJoin;
  titleText(J.mode === "coop" ? "LOCAL CO-OP" : "LOCAL DUEL", CANVAS_W / 2, 40, 30, { theme: "menu", blur: 16 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "together"; localJoin = null; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  labelText("Same screen, two players: two controllers, or one controller + keyboard and mouse.", CANVAS_W / 2, 62, 11, "#9aa0ac");
  for (var i = 0; i < 2; i++) (function (i) {
    var x = 40 + i * 290, y = 80, w = 270, h = 250, src = J.slots[i];
    drawPanel(x, y, w, h, 12);
    labelText("PLAYER " + (i + 1), x + w / 2, y + 22, 14, VS_COLORS[i], "center", 900);
    labelText(srcLabel(src), x + w / 2, y + 40, 10, src ? "#c8ccd4" : "#ffd35a", "center", 700);
    if (src) {
      platformGlow(x + w / 2, y + 190, 40, "rgba(255,211,90,0.25)");
      drawHero(J.chars[i], "blade", "idle", 2, x + w / 2, y + 150, 2.0, 0);
      drawMenuButton("◀", x + 20, y + 136, 30, 30, function () { J.chars[i] = cycleChar(J.chars[i], -1); }, "rgba(30,34,46,0.95)", "#9aa0ac");
      drawMenuButton("▶", x + w - 50, y + 136, 30, 30, function () { J.chars[i] = cycleChar(J.chars[i], 1); }, "rgba(30,34,46,0.95)", "#9aa0ac");
      labelText(charName(J.chars[i]).toUpperCase(), x + w / 2, y + 222, 13, "#ffffff", "center", 800);
      labelText(src === "kbm" ? "WASD • mouse • click • R • G • Q swap" : "sticks • RT fire • LT sprint • X reload • RB grenade • Y swap", x + w / 2, y + 240, 8.5, "#9aa0ac", "center", 600);
    } else {
      labelText("Waiting for player 2...", x + w / 2, y + 140, 13, "#c8ccd4", "center", 700);
      labelText(padCount() ? padCount() + " controller(s) connected" : "No controller connected yet", x + w / 2, y + 160, 10, "#8a909c", "center", 600);
    }
  })(i);
  // settings
  drawMenuButton("Arena: " + VS_ARENAS[J.arena].name + "  ▶", 40, 342, 270, 28, function () { J.arena = (J.arena + 1) % VS_ARENAS.length; playSfx("ui_click"); }, "rgba(30,34,46,0.95)", "#c8ccd4");
  if (J.mode === "duel") drawMenuButton("Best of " + J.rounds + "  ▶", 330, 342, 270, 28, function () { J.rounds = J.rounds === 1 ? 3 : J.rounds === 3 ? 5 : 1; playSfx("ui_click"); }, "rgba(30,34,46,0.95)", "#c8ccd4");
  else labelText("Endless waves - a boss every 5th. Revive a downed partner by standing next to them.", 465, 360, 9, "#9aa0ac", "center", 600);
  var ok = J.slots[0] && J.slots[1];
  drawMenuButton(ok ? "START" : "Need two input devices", 170, 390, 300, 40, function () {
    if (!ok) { playSfx("ui_error"); return; }
    var names = ["Player 1", "Player 2"];
    if (currentAccount) names[0] = currentAccount;
    transition(function () { startVersus({ mode: J.mode, arena: J.arena, rounds: J.rounds, players: [{ name: names[0], char: J.chars[0], src: J.slots[0] }, { name: names[1], char: J.chars[1], src: J.slots[1] }] }); });
  }, ok ? "rgba(46,110,70,0.95)" : "rgba(40,44,56,0.95)", ok ? "#8ae0b0" : "#6b7280");
  if (J.slots[1]) labelText("Player 2: press B to leave the slot", CANVAS_W / 2, 446, 10, "#8a909c", "center", 600);
};
