// =====================================================================
// WAR ROOM - STEP 19: ARSENAL
//   * bigger blade radius (94 px, wider arc); Dragoon reaches further
//   * weapon INFUSIONS (perks): Frost / Ember / Venom for the blade,
//     Cryo / Incendiary / Toxic rounds for the gun.  Each weapon has one
//     element slot; a second opens at rank 6 (or with Infusion Socket).
//   * COMBOS when two elements meet on one enemy: Thermal Shock (burn +
//     slow/freeze burst), Toxic Blaze (poison ticks x2 while burning),
//     Numbing (slow + poison: -60% enemy damage).  Bosses resist.
//   * PATTERN perks: Twin Strike, Wide Arc, Split Shot, Double Tap,
//     Piercing, Ricochet, Demolitions, Elemental Mastery, Infusion Socket
//   * perk cards show rarity (common / rare / epic) and per-perk max rank
//   * SLOT 3 - GADGETS: rocket launcher, frag / stun / cryo grenades,
//     firebombs, gas.  Select with 3 (or the wheel) and attack, or quick-
//     throw with G (controller: B).  Your own blasts never hurt you.
//   * new fighters: Corsair (3-pellet blunderbuss, Broadside) and Dragoon
//     (long glaive, Flame Lance, Dragon Dive)
// =====================================================================

ATTACK_RANGE = ARSENAL.meleeRange;
ATTACK_HALF_ARC = ARSENAL.meleeHalfArc;

// ---------------------------------------------------------------------
// perks: availability, slots, rarity rolls
// ---------------------------------------------------------------------
function perkDef(id) { for (var i = 0; i < PERKS.length; i++) if (PERKS[i].id === id) return PERKS[i]; return null; }
function perkMax(p) { return (p && p.max) || PERK_MAX_RANK; }
function playerRank() { return rankInfo(xp + levelXp).rank; }
function slotsFor(weapon) { return 1 + ((playerRank() >= ELEMENTS.socketRank || perkRank("socket") > 0) ? 1 : 0); }
function elemPerks(weapon) {
  var out = [];
  for (var i = 0; i < PERKS.length; i++) { var p = PERKS[i]; if (p.slot === weapon && perkRank(p.id) > 0) out.push(p); }
  return out;
}
function perkAvailable(p) {
  if (perkRank(p.id) >= perkMax(p)) return false;
  if (p.slot && perkRank(p.id) === 0 && elemPerks(p.slot).length >= slotsFor(p.slot)) return false;
  if (p.id === "socket" && playerRank() >= ELEMENTS.socketRank) return false;
  return true;
}

rollPerkChoices = function () {
  var pool = PERKS.filter(perkAvailable), out = [];
  while (out.length < 3 && pool.length) {
    var total = 0, i;
    for (i = 0; i < pool.length; i++) total += PERK_RARITY[pool[i].rarity || "common"].w;
    var r = Math.random() * total;
    for (i = 0; i < pool.length; i++) { r -= PERK_RARITY[pool[i].rarity || "common"].w; if (r <= 0) break; }
    i = Math.min(i, pool.length - 1);
    out.push(pool[i]); pool.splice(i, 1);
  }
  return out;
};

rollAltarChoices = function () {
  var out = [], i;
  var perkPool = PERKS.filter(perkAvailable);
  if (perkPool.length && Math.random() < ALTAR.perkChance) {
    var p = perkPool[Math.floor(Math.random() * perkPool.length)];
    out.push({ kind: "perk", id: p.id, name: p.name + " +1", desc: p.per + " (permanent)", color: PERK_RARITY[p.rarity || "common"].color });
  }
  var boons = ALTAR.boons.slice();
  while (out.length < ALTAR.choices && boons.length) {
    var b = weightedPick(boons);
    boons.splice(boons.indexOf(b), 1);
    out.push({ kind: "boon", id: b.id, name: b.name, desc: b.desc, color: b.color });
  }
  return shuffleArray(out);
};
ALTAR.boons.push({ id: "arsenal", name: "Arsenal Cache", desc: "A gadget (or more charges) for slot 3", color: "#ffb35a", w: 1.2 });

var _s19_claimAltar = claimAltar;
claimAltar = function (a) {
  if (!a.taken && a.c && a.c.kind === "boon" && a.c.id === "arsenal") {
    giveGadget(randomGadget(), true);
    a.c = { kind: "boon", id: "noop", name: a.c.name, desc: a.c.desc, color: a.c.color };
  }
  _s19_claimAltar(a);
};

var _s19_perkBonusText = perkBonusText;
perkBonusText = function (id, rank) {
  var E = ELEMENTS;
  switch (id) {
    case "frostEdge": return "slow " + (E.frost.blade[rank - 1] / 20).toFixed(1) + "s" + (rank >= 3 ? ", freeze" : "");
    case "cryoRounds": return "slow " + (E.frost.gun[rank - 1] / 20).toFixed(1) + "s" + (rank >= 3 ? ", freeze" : "");
    case "emberEdge": return "burn " + (E.burn.blade[rank - 1] / 20).toFixed(1) + "s";
    case "fireRounds": return "burn " + (E.burn.gun[rank - 1] / 20).toFixed(1) + "s";
    case "venomEdge": return "up to " + E.poison.stacks[rank - 1] + " stacks" + (rank >= 3 ? ", spreads" : "");
    case "toxicRounds": return Math.round(E.poison.gunChance[rank - 1] * 100) + "% per hit" + (rank >= 3 ? ", spreads" : "");
    case "twinStrike": return "2nd slash " + [50, 75, 100][rank - 1] + "% damage";
    case "wideArc": return "+" + 20 * rank + "% arc, +" + 8 * rank + "% reach";
    case "splitShot": return (rank + 1) + " bullets, " + [75, 65][rank - 1] + "% each";
    case "doubleTap": return "echo shot " + [50, 75, 100][rank - 1] + "%";
    case "piercing": return "through " + rank + " enem" + (rank > 1 ? "ies" : "y");
    case "ricochet": return rank + " bounce" + (rank > 1 ? "s" : "");
    case "demolitions": return "+" + 20 * rank + "% radius, +" + rank + " charge";
    case "mastery": return "+" + 35 * rank + "% effects";
    case "socket": return "2 infusion slots";
  }
  return _s19_perkBonusText(id, rank);
};

var _s19_choosePerk = choosePerk;
choosePerk = function (i) {
  var p = upgrade && upgrade.choices ? upgrade.choices[i] : null;
  _s19_choosePerk(i);
  if (p && p.slot && perkRank(p.id) >= perkMax(p)) awardIf("infused");
  if (p && p.id === "demolitions") gadgetCapRefresh();
};

// perk cards: rarity frame, per-perk max pips, wrapped description
drawPerkCard = function (r, perk, hv, idx) {
  var t = TH(), x = r.x, y = r.y, cw = r.w, ch = r.h, rank = perkRank(perk.id);
  var rar = PERK_RARITY[perk.rarity || "common"], rc = rar.color, epic = perk.rarity === "epic";
  ctx.shadowColor = perk.rarity === "common" ? t.accent : rc; ctx.shadowBlur = 8 + 18 * hv + (epic ? 6 * (1 + Math.sin(animClock * 0.2)) : 0);
  var g = ctx.createLinearGradient(0, y, 0, y + ch);
  g.addColorStop(0, perk.rarity === "epic" ? "rgba(60,40,90,0.97)" : perk.rarity === "rare" ? "rgba(30,52,74,0.97)" : "rgba(44,50,70,0.97)");
  g.addColorStop(1, "rgba(12,14,20,0.97)");
  ctx.fillStyle = g; roundRect(ctx, x, y, cw, ch, 12); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = hv > 0.5 ? (perk.rarity === "common" ? t.accent : rc) : hexA(rc, perk.rarity === "common" ? 0.25 : 0.7); ctx.lineWidth = 1.5 + hv * 1.5;
  roundRect(ctx, x, y, cw, ch, 12); ctx.stroke();
  // rarity ribbon
  ctx.fillStyle = hexA(rc, 0.22); roundRect(ctx, x + cw / 2 - 34, y + 8, 68, 15, 7); ctx.fill();
  labelText(rar.label, x + cw / 2, y + 19.5, 9, rc, "center", 700);
  var hg = ctx.createRadialGradient(x + cw / 2, y + 62, 4, x + cw / 2, y + 62, 50);
  hg.addColorStop(0, hexA(perk.rarity === "common" ? t.accent : rc, 0.35 + 0.25 * hv)); hg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = hg; ctx.fillRect(x, y + 26, cw, 76);
  var ic = perkImg(perk.id), bob = Math.sin(animClock * 0.15 + idx) * 2 * hv;
  if (imgReady(ic)) ctx.drawImage(ic, x + cw / 2 - 28, y + 32 + bob, 56, 56);
  ctx.font = dfont(perk.name.length > 13 ? 14 : 16); ctx.textAlign = "center"; ctx.fillStyle = "#ffffff";
  ctx.fillText(perk.name.toUpperCase(), x + cw / 2, y + 112);
  var mx = perkMax(perk);
  for (var p = 0; p < mx; p++) {
    ctx.fillStyle = p < rank ? "#a78bfa" : p === rank ? (perk.rarity === "common" ? t.accent : rc) : "rgba(255,255,255,0.15)";
    ctx.beginPath(); ctx.arc(x + cw / 2 + (p - (mx - 1) / 2) * 13, y + 126, 4, 0, TWO_PI); ctx.fill();
  }
  var slotTxt = perk.slot ? ("  -  " + (perk.slot === "blade" ? "BLADE" : "GUN") + " INFUSION") : "";
  labelText((rank === 0 ? "NEW" : "RANK " + rank + " > " + (rank + 1)) + slotTxt, x + cw / 2, y + 144, 10, "#9aa0ac");
  ctx.font = ufont(12, 600); ctx.fillStyle = "#8ae0b0"; ctx.textAlign = "center";
  var yy = wrapText(perk.per, x + cw / 2, y + 162, cw - 18, 14);
  labelText(perkBonusText(perk.id, rank + 1), x + cw / 2, Math.min(y + ch - 26, yy + 18), 11, "#c8ccd4", "center", 600);
  labelText("[ " + (idx + 1) + " ]", x + cw / 2, y + ch - 9, 11, hv > 0.5 ? t.accent : "#6b7280");
};

// ---------------------------------------------------------------------
// ELEMENTS + COMBOS
// ---------------------------------------------------------------------
var combosSeen = {};
function mastery() { return 1 + 0.35 * perkRank("mastery"); }
function weaponElems(weapon) {
  var out = [];
  for (var i = 0; i < PERKS.length; i++) { var p = PERKS[i]; if (p.slot === weapon && perkRank(p.id) > 0) out.push({ elem: p.elem, rank: perkRank(p.id) }); }
  return out;
}
var floatTexts = [];      // { x, y, text, col, t, max, size }
function floatText(x, y, text, col, size) {
  // keep labels from overlapping: lift a new one above any it would cover
  ctx.save(); ctx.font = ufont(size || 12, 800); var w = ctx.measureText(text).width; ctx.restore();
  var h = (size || 12) + 3;
  for (var tries = 0; tries < 8; tries++) {
    var clash = false;
    for (var i = 0; i < floatTexts.length; i++) {
      var f = floatTexts[i];
      if (Math.abs(f.x - x) < (f.w + w) / 2 + 2 && Math.abs((f.y - f.t * 0.6) - y) < (f.h + h) / 2) { clash = true; break; }
    }
    if (!clash) break;
    y -= h;
  }
  floatTexts.push({ x: x, y: y, text: text, col: col, t: 0, max: 44, size: size || 12, w: w, h: h });
  if (floatTexts.length > 24) floatTexts.shift();
}

function applyElement(e, elem, rank, source) {
  if (e.dead || !elem) return;
  var m = mastery(), E = ELEMENTS, boss = !!e.boss || !!e.def.miniBoss;
  if (elem === "frost") {
    var dur = (source === "blade" ? E.frost.blade : E.frost.gun)[rank - 1] * m * (boss ? E.bossSlow : 1);
    e.slowT = Math.max(e.slowT || 0, Math.round(dur));
    if (rank >= E.frost.freezeAt) {
      if (animClock - (e.frostHitAt || -999) > E.frost.chain) e.frostHits = 0;
      e.frostHits = (e.frostHits || 0) + 1; e.frostHitAt = animClock;
      if (e.frostHits >= 3) { e.frostHits = 0; if (!boss) { e.frozen = Math.max(e.frozen || 0, Math.round(E.frost.freezeT * m)); playSfx("status_freeze", { x: e.x, vol: 0.6 }); } }
    }
  } else if (elem === "burn") {
    e.burn = Math.max(e.burn || 0, Math.round((source === "blade" ? E.burn.blade : E.burn.gun)[rank - 1] * m));
    e.burnDps = Math.max(e.burnDps || 0, E.burn.dps[Math.min(2, rank - 1)] * m);
  } else if (elem === "poison") {
    var cap = Math.min(boss ? E.bossStacks : 99, E.poison.stacks[Math.min(2, rank - 1)]);
    if (source === "gun" && Math.random() > E.poison.gunChance[rank - 1]) return;
    e.poisonStacks = Math.min(cap, (e.poisonStacks || 0) + 1);
    e.poisonT = E.poison.dur;
    e.poisonSpread = rank >= 3;
    if (e.poisonStacks === 1) playSfx("status_poison", { x: e.x, vol: 0.4 });
  }
  checkCombos(e);
}

function checkCombos(e) {
  if (e.dead) return;
  var m = mastery(), comboM = 1 + 0.5 * perkRank("mastery"), boss = !!e.boss;
  var slowed = (e.slowT > 0) || (e.frozen > 0);
  if (e.burn > 0 && slowed && animClock - (e.thermalAt || -999) > COMBOS.thermal.cd) {
    e.thermalAt = animClock;
    comboFx(e, "thermal");
    var dmg = COMBOS.thermal.dmg * comboM * (0.6 + 0.4 * levelHpMult()) * (boss ? 0.5 : 1);
    statusHit(e, dmg);
    e.slowT = 0;
  }
  if (e.burn > 0 && e.poisonStacks > 0 && !e.blaze) { e.blaze = true; comboFx(e, "blaze"); }
  if (e.burn <= 0) e.blaze = false;
  if (slowed && e.poisonStacks > 0 && !(e.numbT > 0)) { e.numbT = 60; comboFx(e, "numb"); }
}

function comboFx(e, id) {
  var c = COMBOS[id];
  floatText(e.x, e.y - e.h / 2 - 22, c.name, c.color, 12);
  playSfx("combo_hit", { x: e.x, vol: 0.6 });
  addSparks(e.x, e.y, c.color, 10);
  if (!combosSeen[id]) {
    combosSeen[id] = 1;
    if (typeof profile !== "undefined") {
      profile.stats.combos = (profile.stats.combos || 0) | ({ thermal: 1, blaze: 2, numb: 4 }[id]);
      if (profile.stats.combos === 7) awardIf("combo");
    }
  }
}

var statusBusy = false;          // damage from statuses never triggers on-hit effects
function statusHit(e, amount) {
  statusBusy = true;
  if (typeof ultBusy !== "undefined") ultBusy = true;
  damageEnemy(e, amount, null, null, 0);
  if (typeof ultBusy !== "undefined") ultBusy = false;
  statusBusy = false;
}

// per-tick: poison, numbing, stun (held like a freeze), floating labels
var _s19_updateEnemies = updateEnemies;
updateEnemies = function () {
  var held = [], i, e;
  for (i = 0; i < enemies.length; i++) {
    e = enemies[i];
    if (e.dead) continue;
    if (e.poisonStacks > 0 && e.poisonT > 0) {
      e.poisonT--;
      e.poisonAcc = (e.poisonAcc || 0) + ELEMENTS.poison.perStack * e.poisonStacks * mastery() * (e.burn > 0 ? 2 : 1) * (0.6 + 0.4 * levelHpMult());
      if (e.poisonAcc >= 2 || (e.poisonT === 0 && e.poisonAcc > 0)) { var a = e.poisonAcc; e.poisonAcc = 0; statusHit(e, a); }
      if (e.poisonT <= 0) e.poisonStacks = 0;
      if (animClock % 9 === 0) addSparks(e.x, e.y - 8, "#8be85c", 1);
    }
    if (e.dead) continue;
    if (e.numbT > 0) {
      if (!e.numbed) { e.numbed = true; e.dmgMultBase = e.dmgMult; e.dmgMult *= (1 - COMBOS.numb.reduce); }
      e.numbT--;
      if (e.numbT <= 0 || !(e.poisonStacks > 0)) { e.numbT = 0; e.numbed = false; e.dmgMult = e.dmgMultBase; }
    }
    if (e.stunT > 0) { e.stunT--; held.push(e); }
  }
  if (held.length) {
    enemies = enemies.filter(function (x) { return held.indexOf(x) < 0; });
    _s19_updateEnemies();
    enemies = enemies.concat(held);
  } else _s19_updateEnemies();
  for (var f = floatTexts.length - 1; f >= 0; f--) { floatTexts[f].t++; if (floatTexts[f].t > floatTexts[f].max) floatTexts.splice(f, 1); }
};

// poison spreads when a venom-ranked enemy dies
var _s19_killEnemy = killEnemy;
killEnemy = function (e, noDrop) {
  var wasDead = e.dead;
  _s19_killEnemy(e, noDrop);
  if (wasDead) return;
  if (e.poisonSpread && e.poisonStacks > 0) {
    var best = null, bd = ELEMENTS.poison.spreadR;
    for (var i = 0; i < enemies.length; i++) {
      var o = enemies[i];
      if (o === e || o.dead) continue;
      var d = Math.hypot(o.x - e.x, o.y - e.y);
      if (d < bd) { bd = d; best = o; }
    }
    if (best) { best.poisonStacks = Math.max(best.poisonStacks || 0, e.poisonStacks); best.poisonT = ELEMENTS.poison.dur; best.poisonSpread = true; addSparks(best.x, best.y, "#8be85c", 8); }
  }
  if (gadgetHitActive) bumpStat("gadgetKills", 1);
};

// status icons over enemies
function drawStatusPips(e) {
  if (e.dead || e.state === "spawn") return;
  var pips = [];
  if (e.frozen > 0) pips.push(["frost", "#bfe8ff"]);
  else if (e.slowT > 0) pips.push(["frost", "#8fd0ff"]);
  if (e.burn > 0) pips.push(["burn", "#ff9a3c"]);
  if (e.poisonStacks > 0) pips.push(["poison", "#8be85c", e.poisonStacks]);
  if (e.stunT > 0) pips.push(["stun", "#ffe45c"]);
  if (e.numbT > 0) pips.push(["numb", "#a6e8ff"]);
  if (!pips.length) return;
  var y = e.y - e.h / 2 - (e.boss ? 34 : 26), x0 = e.x - (pips.length - 1) * 6;
  ctx.save();
  for (var i = 0; i < pips.length; i++) {
    var x = x0 + i * 12, p = pips[i];
    ctx.fillStyle = "rgba(8,10,14,0.75)"; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, TWO_PI); ctx.fill();
    ctx.fillStyle = p[1]; ctx.strokeStyle = p[1]; ctx.lineWidth = 1.2;
    if (p[0] === "frost") { for (var k = 0; k < 3; k++) { var a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 3.5, y - Math.sin(a) * 3.5); ctx.lineTo(x + Math.cos(a) * 3.5, y + Math.sin(a) * 3.5); ctx.stroke(); } }
    else if (p[0] === "burn") { ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.quadraticCurveTo(x + 4, y, x, y + 3.5); ctx.quadraticCurveTo(x - 4, y, x, y - 4); ctx.fill(); }
    else if (p[0] === "poison") { ctx.beginPath(); ctx.arc(x, y + 1, 3, 0, TWO_PI); ctx.fill(); if (p[2] > 1) { ctx.font = ufont(7, 800); ctx.fillStyle = "#0b0d12"; ctx.textAlign = "center"; ctx.fillText(String(p[2]), x, y + 3.5); } }
    else if (p[0] === "stun") { ctx.font = ufont(8, 800); ctx.textAlign = "center"; ctx.fillText("*", x, y + 3); }
    else { ctx.beginPath(); ctx.arc(x, y, 3, 0, TWO_PI); ctx.stroke(); }
  }
  ctx.restore();
}
var _s19_drawEnemy = drawEnemy;
drawEnemy = function (e) {
  _s19_drawEnemy(e);
  drawStatusPips(e);
  if (e.stunT > 0 && !e.dead) {
    ctx.save(); ctx.strokeStyle = "#ffe45c"; ctx.lineWidth = 1.5;
    for (var k = 0; k < 3; k++) { var a = animClock * 0.2 + k * TWO_PI / 3; ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * 12, e.y - e.h / 2 - 6 + Math.sin(a) * 4, 2, 0, TWO_PI); ctx.stroke(); }
    ctx.restore();
  }
};

function drawFloatTexts() {
  for (var i = 0; i < floatTexts.length; i++) {
    var f = floatTexts[i], k = f.t / f.max;
    ctx.save();
    ctx.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
    ctx.font = ufont(f.size, 800); ctx.textAlign = "center";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText(f.text, f.x, f.y - f.t * 0.6);
    ctx.fillStyle = f.col; ctx.fillText(f.text, f.x, f.y - f.t * 0.6);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------
// MELEE: radius, wide arc, twin strike, reach, infusions
// ---------------------------------------------------------------------
var pendingSwings = [];
var swingMirror = false;
function bladeReach() { var c = currentCharacter(); return ATTACK_RANGE * (c.reach || 1) * (1 + 0.08 * perkRank("wideArc")); }
function bladeArc() { return ATTACK_HALF_ARC * (1 + 0.2 * perkRank("wideArc")); }

function performSwing(mult, mirrored) {
  var px = playerCenterX(), py = playerCenterY();
  var dmg = WEAPONS.blade.damage * stats.strength * mult;
  var spark = currentCharacter().bullet.spark, reach = bladeReach(), arc = bladeArc();
  var elems = weaponElems("blade");
  var shrunk = [];
  for (var i = 0; i < enemies.length; i++) if (enemies[i].def.ai === "dread") { shrunk.push([enemies[i], enemies[i].w]); enemies[i].w = 60; }
  for (i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead || e.state === "spawn") continue;
    var dx = e.x - px, dy = e.y - py, dist = Math.sqrt(dx * dx + dy * dy);
    var r = reach + e.w / 2 - 6;
    if (dist <= r && (dist < 24 || Math.abs(angleDiff(Math.atan2(dy, dx), aimAngle)) <= arc)) {
      if (damageEnemy(e, dmg, px, py, 9)) {
        addSparks(e.x, e.y, spark, 6);
        for (var k = 0; k < elems.length; k++) applyElement(e, elems[k].elem, elems[k].rank, "blade");
      }
    }
  }
  for (var j = 0; j < shrunk.length; j++) shrunk[j][0].w = shrunk[j][1];
  attackAnimTimer = ATTACK_ANIM_TICKS;
  swingAim = aimAngle;
  swingMirror = !!mirrored;
}

swingBlade = function () {
  if (gameState !== "encounter") return;
  if (playerDead || playerAtkCooldown > 0) return;
  playerAtkCooldown = stats.bladeCd;
  performSwing(1, false);
  var tw = perkRank("twinStrike");
  if (tw > 0) pendingSwings.push({ t: 6, mult: [0.5, 0.75, 1.0][tw - 1] });
};

var _s19_drawAttackSwing = drawAttackSwing;
drawAttackSwing = function (cx, cy) {
  var fx = currentCharacter().fx, s0 = fx.sweep, sc0 = fx.scale;
  if (swingMirror) fx.sweep = -s0;
  fx.scale = sc0 * (bladeReach() / 78);
  try { _s19_drawAttackSwing(cx, cy); } finally { fx.sweep = s0; fx.scale = sc0; }
};

// ---------------------------------------------------------------------
// GUN: split shot, double tap, scatter, flame, pierce, ricochet, elements
// ---------------------------------------------------------------------
var echoShots = [];
function makeBullet(ang, dmgMult, opts) {
  var w = WEAPONS.pistol, m = muzzlePoint(), c = currentCharacter();
  var b = { x: m.x, y: m.y, angle: ang, vx: Math.cos(ang) * w.bulletSpeed, vy: Math.sin(ang) * w.bulletSpeed, dist: 0,
            damage: w.damage * stats.strength * dmgMult, pierce: perkRank("piercing"), bounce: perkRank("ricochet"), hitSet: [],
            range: w.range, gun: true };
  if (c.gunMode === "scatter") { b.range = ARSENAL.scatter.range; }
  if (c.gunMode === "flame") b.flame = true;
  if (opts) for (var k in opts) b[k] = opts[k];
  bullets.push(b);
  return b;
}
function fireVolley(dmgMult) {
  var c = currentCharacter(), split = perkRank("splitShot"), n = 1 + split, each = split ? [1, 0.75, 0.65][split] : 1;
  var angles = [];
  if (c.gunMode === "scatter") {
    var pel = ARSENAL.scatter.pellets + split;
    for (var i = 0; i < pel; i++) angles.push([aimAngle + (i / (pel - 1) - 0.5) * 2 * ARSENAL.scatter.spread, ARSENAL.scatter.dmg * (split ? 0.85 : 1)]);
  } else {
    for (var j = 0; j < n; j++) angles.push([aimAngle + (n === 1 ? 0 : (j / (n - 1) - 0.5) * 0.24 * (n - 1)), each]);
  }
  for (var a = 0; a < angles.length; a++) makeBullet(angles[a][0], angles[a][1] * dmgMult);
}

fireBullet = function () {
  var a = ammo.pistol;
  a.mag--;
  fireCooldown += stats.pistolCd;
  shootAnimTimer = SHOOT_ANIM_TICKS;
  fireVolley(1);
  var dt = perkRank("doubleTap");
  if (dt > 0) echoShots.push({ t: 3, mult: [0.5, 0.75, 1.0][dt - 1] });
  if (a.mag <= 0 && a.reserve > 0) startReload();
};

function bulletHitsEnemy(b, e) {
  if (b.hitSet.indexOf(e) >= 0) return false;
  b.hitSet.push(e);
  if (!damageEnemy(e, b.damage, playerCenterX(), playerCenterY(), 2)) return true;
  var els = weaponElems("gun");
  for (var k = 0; k < els.length; k++) applyElement(e, els[k].elem, els[k].rank, "gun");
  if (b.flame) { e.burn = Math.max(e.burn || 0, ARSENAL.flame.burn); e.burnDps = Math.max(e.burnDps || 0, ARSENAL.flame.dps); checkCombos(e); }
  return true;
}

updateWeaponsAndBullets = function () {
  if (fireCooldown > 0) fireCooldown--;
  if (shootAnimTimer > 0) shootAnimTimer--;
  if (reloadTimer > 0) { reloadTimer--; if (reloadTimer === 0) finishReload(); }
  if (gadget.cd > 0) gadget.cd--;
  var aw = activeWeapon();
  if ((spaceHeld || mouseAttackHeld) && !aw.melee && !aw.gadget) useWeapon();
  // queued follow-ups
  for (var p = pendingSwings.length - 1; p >= 0; p--) {
    if (--pendingSwings[p].t <= 0) { if (!playerDead && gameState === "encounter") performSwing(pendingSwings[p].mult, true); pendingSwings.splice(p, 1); }
  }
  for (var q = echoShots.length - 1; q >= 0; q--) {
    if (--echoShots[q].t <= 0) { if (!playerDead && gameState === "encounter") { fireVolley(echoShots[q].mult); shootAnimTimer = SHOOT_ANIM_TICKS; } echoShots.splice(q, 1); }
  }
  var spark = currentCharacter().bullet.spark;
  for (var i = bullets.length - 1; i >= 0; i--) {
    var b = bullets[i];
    if (!b.hitSet) { b.hitSet = []; b.pierce = b.pierce || 0; b.bounce = b.bounce || 0; }
    b.x += b.vx; b.y += b.vy;
    b.dist += Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    var dead = b.dist > (b.range || WEAPONS.pistol.range) || b.x < -10 || b.x > CANVAS_W + 10 || b.y < 100 || b.y > CANVAS_H + 10;
    if (!dead && pointBlocked(b.x, b.y)) {
      if (b.bounce > 0) {
        b.bounce--;
        var bx = pointBlocked(b.x - b.vx, b.y), by = pointBlocked(b.x, b.y - b.vy);
        if (!bx) b.vx = -b.vx; else if (!by) b.vy = -b.vy; else { b.vx = -b.vx; b.vy = -b.vy; }
        b.x += b.vx; b.y += b.vy; b.angle = Math.atan2(b.vy, b.vx);
        addSparks(b.x, b.y, spark, 3);
      } else { addSparks(b.x, b.y, spark, 3); dead = true; }
    }
    if (!dead) {
      for (var j = 0; j < enemies.length; j++) {
        var e = enemies[j];
        if (e.dead || e.state === "spawn") continue;
        if (b.x >= e.x - e.w / 2 && b.x <= e.x + e.w / 2 && b.y >= e.y - e.h / 2 && b.y <= e.y + e.h / 2) {
          if (b.hitSet.indexOf(e) >= 0) continue;
          if (bulletHitsEnemy(b, e)) {
            addSparks(b.x, b.y, spark, 5);
            if (b.pierce > 0) { b.pierce--; b.damage *= 0.8; }
            else { dead = true; break; }
          }
        }
      }
    }
    if (dead) bullets.splice(i, 1);
  }
  updateGadgetShots();
};

// ---------------------------------------------------------------------
// SLOT 3: GADGETS
// ---------------------------------------------------------------------
WEAPONS.gadget = { id: "gadget", prefix: "gun", melee: false, gadget: true, damage: 0 };
var gadget = { type: null, charges: 0, cd: 0 };
var gadgetShots = [];       // thrown / fired
var friendlyFields = [];    // { kind: "fire"|"gas", x, y, r, t, ttl }
var gadgetHitActive = false;

function gadgetCap(type) { return (GADGETS[type] ? GADGETS[type].max : 0) + perkRank("demolitions"); }
function gadgetCapRefresh() { if (gadget.type) gadget.charges = Math.min(gadget.charges, gadgetCap(gadget.type)); syncGadgetSlot(); }
function randomGadget() {
  var r = Math.random();
  return r < 0.22 ? "rocket" : r < 0.42 ? "frag" : r < 0.58 ? "stun" : r < 0.72 ? "cryo" : r < 0.86 ? "fire" : "gas";
}
function syncGadgetSlot() {
  var has = gadget.type && gadget.charges > 0;
  if (has && inventory.indexOf("gadget") < 0) inventory = ["blade", "pistol", "gadget"];
  if (!has && inventory.indexOf("gadget") >= 0) { inventory = ["blade", "pistol"]; if (currentSlot > 1) currentSlot = 1; }
}
function giveGadget(type, announce) {
  var G = GADGETS[type];
  if (gadget.type === type) gadget.charges = Math.min(gadgetCap(type), gadget.charges + G.pickup);
  else { gadget.type = type; gadget.charges = Math.min(gadgetCap(type), G.pickup + (type === "rocket" ? 0 : 0)); }
  syncGadgetSlot();
  if (announce) floatText(playerCenterX(), playerCenterY() - 34, G.name + "  x" + gadget.charges, G.color, 12);
  playSfx("pickup_ammo", { vol: 0.8 });
}
function resetGadget(fresh) {
  if (fresh) { gadget.type = START_GADGET.type; gadget.charges = START_GADGET.charges + (settings.character === "engineer" ? 1 : 0); }
  gadget.cd = 0; gadgetShots = []; friendlyFields = [];
  syncGadgetSlot();
}

function gadgetTarget(maxD) {
  var px = playerCenterX(), py = playerCenterY(), tx, ty;
  if (mouseActive && !(typeof pad !== "undefined" && pad.aim)) { tx = mouseX; ty = mouseY; }
  else { tx = px + Math.cos(aimAngle) * maxD * 0.8; ty = py + Math.sin(aimAngle) * maxD * 0.8; }
  var d = Math.hypot(tx - px, ty - py);
  if (d > maxD) { tx = px + (tx - px) / d * maxD; ty = py + (ty - py) / d * maxD; }
  return [Math.max(20, Math.min(620, tx)), Math.max(140, Math.min(465, ty))];
}

function useGadget() {
  if (gameState !== "encounter" || playerDead || !gadget.type || gadget.charges <= 0 || gadget.cd > 0) return false;
  var G = GADGETS[gadget.type], px = playerCenterX(), py = playerCenterY();
  gadget.charges--; gadget.cd = G.cd;
  shootAnimTimer = SHOOT_ANIM_TICKS;
  if (G.kind === "rocket") {
    gadgetShots.push({ kind: "rocket", type: gadget.type, x: px + Math.cos(aimAngle) * 20, y: py + Math.sin(aimAngle) * 20 - 6,
                       vx: Math.cos(aimAngle) * G.speed, vy: Math.sin(aimAngle) * G.speed, ang: aimAngle, dist: 0 });
    playSfx("rocket_launch", { x: px });
  } else {
    var t = gadgetTarget(230), dd = Math.hypot(t[0] - px, t[1] - py);
    gadgetShots.push({ kind: "throw", type: gadget.type, sx: px, sy: py - 8, tx: t[0], ty: t[1], t: 0, T: Math.max(10, Math.round(dd / 9)), fuse: G.fuse, x: px, y: py });
    playSfx("grenade_throw", { x: px });
  }
  if (typeof sayLine === "function" && Math.random() < 0.3) sayLine(settings.character + "_throw1");
  if (gadget.charges <= 0) { gadget.type = null; syncGadgetSlot(); }
  return true;
}
function quickThrow() { if (gadget.type && gadget.charges > 0) useGadget(); }

function explodeGadget(type, x, y) {
  var G = GADGETS[type], demo = perkRank("demolitions");
  var R = G.radius * (1 + 0.2 * demo), dmg = G.dmg * (1 + 0.15 * demo) * (0.6 + 0.4 * levelHpMult());
  gadgetHitActive = true;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead || e.state === "spawn") continue;
    var d = Math.hypot(e.x - x, e.y - y);
    if (d > R + e.w / 2) continue;
    if (dmg > 0) damageEnemy(e, dmg * (d < R * 0.5 ? 1 : 0.7), x, y, type === "frag" || type === "rocket" ? 14 : 4);
    if (e.dead) continue;
    if (type === "stun") e.stunT = Math.max(e.stunT || 0, e.boss ? 20 : G.stun);
    if (type === "cryo") { if (e.boss || e.def.miniBoss) e.slowT = Math.max(e.slowT || 0, 70); else e.frozen = Math.max(e.frozen || 0, G.freeze); checkCombos(e); }
    if (type === "fire") { e.burn = Math.max(e.burn || 0, 60); e.burnDps = Math.max(e.burnDps || 0, 0.3); checkCombos(e); }
  }
  gadgetHitActive = false;
  if (type === "fire") friendlyFields.push({ kind: "fire", x: x, y: y, r: R * 0.8, t: 0, ttl: G.pool });
  if (type === "gas") friendlyFields.push({ kind: "gas", x: x, y: y, r: R, t: 0, ttl: G.cloud });
  if (type === "stun") { playSfx("stun_bang", { x: x }); addSparks(x, y, "#ffe45c", 18); if (typeof ringFx === "function") ringFx(x, y, R, "#ffe45c", 12); }
  else if (type === "cryo") { playSfx("cryo_burst", { x: x }); addSparks(x, y, "#bfe8ff", 18); if (typeof ringFx === "function") ringFx(x, y, R, "#9fdcff", 14); }
  else if (type === "gas") { playSfx("gas_hiss", { x: x }); }
  else if (type === "fire") { playSfx("fire_whoosh", { x: x }); spawnExplosion(x, y, R); }
  else { spawnExplosion(x, y, R * 1.3); playSfx("explosion", { x: x }); addShakeSafe(type === "rocket" ? 5 : 4, 8); }
}

function updateGadgetShots() {
  for (var i = gadgetShots.length - 1; i >= 0; i--) {
    var s = gadgetShots[i];
    if (s.kind === "rocket") {
      s.x += s.vx; s.y += s.vy; s.dist += Math.hypot(s.vx, s.vy);
      if (animClock % 2 === 0) addSparks(s.x - s.vx, s.y - s.vy, "#c8c8c8", 1);
      var hit = s.dist > 520 || s.x < 0 || s.x > CANVAS_W || s.y < 110 || s.y > CANVAS_H || pointBlocked(s.x, s.y);
      for (var j = 0; !hit && j < enemies.length; j++) {
        var e = enemies[j];
        if (!e.dead && e.state !== "spawn" && Math.abs(e.x - s.x) < e.w / 2 + 4 && Math.abs(e.y - s.y) < e.h / 2 + 4) hit = true;
      }
      if (hit) { explodeGadget(s.type, s.x, s.y); gadgetShots.splice(i, 1); }
    } else {
      if (s.t < s.T) {
        s.t++;
        var k = s.t / s.T;
        s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k;
        s.z = Math.sin(k * Math.PI) * Math.min(60, s.T * 3);
        if (s.t === s.T) playSfx("grenade_bounce", { x: s.x, vol: 0.5 });
      } else if (--s.fuse <= 0) { explodeGadget(s.type, s.x, s.y); gadgetShots.splice(i, 1); }
    }
  }
  for (var f = friendlyFields.length - 1; f >= 0; f--) {
    var F = friendlyFields[f];
    F.t++;
    if (F.t % 10 === 0) {
      gadgetHitActive = true;
      for (var n = 0; n < enemies.length; n++) {
        var en = enemies[n];
        if (en.dead || en.state === "spawn" || Math.hypot(en.x - F.x, en.y - F.y) > F.r + en.w / 3) continue;
        if (F.kind === "fire") { en.burn = Math.max(en.burn || 0, 30); en.burnDps = Math.max(en.burnDps || 0, 0.3); checkCombos(en); }
        else if (F.t % 20 === 0) { applyElement(en, "poison", 3, "blade"); }
      }
      gadgetHitActive = false;
    }
    if (F.t >= F.ttl) friendlyFields.splice(f, 1);
  }
}

var _gadgetImgs = {};
function gadgetImg(n) { if (!_gadgetImgs[n]) _gadgetImgs[n] = loadImg(n); return _gadgetImgs[n]; }
function drawGadgetsUnder() {
  for (var f = 0; f < friendlyFields.length; f++) {
    var F = friendlyFields[f], fade = Math.min(1, (F.ttl - F.t) / 20);
    ctx.save(); ctx.globalAlpha = 0.5 * fade;
    if (F.kind === "fire") {
      var g = ctx.createRadialGradient(F.x, F.y, 2, F.x, F.y, F.r);
      g.addColorStop(0, "rgba(255,200,90,0.9)"); g.addColorStop(1, "rgba(255,80,20,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(F.x, F.y, F.r, F.r * 0.6, 0, 0, TWO_PI); ctx.fill();
      if (animClock % 3 === 0) addSparks(F.x + (Math.random() - 0.5) * F.r, F.y + (Math.random() - 0.5) * F.r * 0.5, "#ff9a3c", 1);
    } else {
      for (var k = 0; k < 5; k++) {
        var a = k * 1.3 + F.t * 0.01;
        ctx.fillStyle = "rgba(140,230,90,0.35)";
        ctx.beginPath(); ctx.arc(F.x + Math.cos(a) * F.r * 0.45, F.y + Math.sin(a) * F.r * 0.25, F.r * 0.55, 0, TWO_PI); ctx.fill();
      }
    }
    ctx.restore();
  }
  // landing marker for grenades in flight
  for (var i = 0; i < gadgetShots.length; i++) {
    var s = gadgetShots[i];
    if (s.kind !== "throw") continue;
    var R = GADGETS[s.type].radius * (1 + 0.2 * perkRank("demolitions"));
    ctx.save(); ctx.strokeStyle = hexA(GADGETS[s.type].color, 0.6); ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(s.tx, s.ty, R, R * 0.6, 0, 0, TWO_PI); ctx.stroke(); ctx.restore();
  }
}
function drawGadgetsOver() {
  for (var i = 0; i < gadgetShots.length; i++) {
    var s = gadgetShots[i];
    if (s.kind === "rocket") {
      var im = gadgetImg("fx3/rocket.png");
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang);
      if (imgReady(im)) ctx.drawImage(im, -18, -7, 36, 14);
      ctx.fillStyle = "rgba(255,170,60,0.8)"; ctx.beginPath(); ctx.arc(-20, 0, 4 + Math.random() * 2, 0, TWO_PI); ctx.fill();
      ctx.restore();
    } else {
      var img = gadgetImg("fx3/nade_" + s.type + ".png");
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(s.x, s.y + 4, 6, 3, 0, 0, TWO_PI); ctx.fill(); ctx.restore();
      if (imgReady(img)) ctx.drawImage(img, s.x - 9, s.y - 9 - (s.z || 0), 18, 18);
      if (s.t >= s.T && Math.floor(s.fuse / 3) % 2 === 0) { ctx.save(); ctx.fillStyle = "#ff5a4a"; ctx.beginPath(); ctx.arc(s.x, s.y - 12, 2, 0, TWO_PI); ctx.fill(); ctx.restore(); }
    }
  }
  drawFloatTexts();
}

var _s19_drawPickups = drawPickups;
drawPickups = function () {
  _s19_drawPickups();
  drawGadgetsUnder();
  for (var i = 0; i < pickups.length; i++) {
    var p = pickups[i];
    if (p.type !== "gadget") continue;
    if (p.ttl > 0 && p.ttl < 60 && Math.floor(animClock / 3) % 2 === 0) continue;
    var im = gadgetImg("fx3/gadget_crate.png"), bob = Math.sin(animClock * 0.2 + i) * 2;
    ctx.save(); ctx.globalAlpha = 0.3 + 0.2 * Math.sin(animClock * 0.3); ctx.fillStyle = "#ffb35a";
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, 18, 0, TWO_PI); ctx.fill(); ctx.restore();
    if (imgReady(im)) ctx.drawImage(im, p.x - 14, p.y - 14 + bob, 28, 28);
  }
};
var _s19_updatePickups = updatePickups;
updatePickups = function () {
  for (var i = pickups.length - 1; i >= 0; i--) {
    var p = pickups[i];
    if (p.type !== "gadget") continue;
    if (p.ttl > 0) { p.ttl--; if (p.ttl === 0) { pickups.splice(i, 1); continue; } }
    if (rectsOverlap(PlayerX, PlayerY, PlayerWidth, PlayerHeight, p.x - 14, p.y - 14, 28, 28)) { pickups.splice(i, 1); giveGadget(p.gadget || randomGadget(), true); }
  }
  _s19_updatePickups();
};
var _s19_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () { _s19_drawEncounterScene(); drawGadgetsOver(); };

// weapon plumbing for slot 3
var _s19_useWeapon = useWeapon;
useWeapon = function () {
  if (activeWeapon().gadget) { useGadget(); return; }
  _s19_useWeapon();
};
var _s19_startReload = startReload;
startReload = function () { if (activeWeapon().gadget) return; _s19_startReload(); };
var _s19_weaponIcon = weaponIcon;
weaponIcon = function (id) { return id === "gadget" ? gadgetImg("ui/gadget_" + (gadget.type || "frag") + ".png") : _s19_weaponIcon(id); };
var _s19_weaponName = weaponName;
weaponName = function (id) { return id === "gadget" ? (gadget.type ? GADGETS[gadget.type].name : "Gadget") : _s19_weaponName(id); };

// new runs start with two frags; slot 3 survives level changes like ammo
var _s19_restartGame = restartGame;
restartGame = function () { _s19_restartGame(); resetGadget(true); };
var _s19_startSurvival = startSurvival;
startSurvival = function (fresh) { _s19_startSurvival(fresh); if (fresh) resetGadget(true); else resetGadget(false); };
var _s19_startEncounter = startEncounter;
startEncounter = function (type) { _s19_startEncounter(type); gadgetShots = []; friendlyFields = []; floatTexts = []; pendingSwings = []; echoShots = []; syncGadgetSlot(); };
var _s19_resetWeapons = resetWeapons;
resetWeapons = function () { _s19_resetWeapons(); pendingSwings = []; echoShots = []; syncGadgetSlot(); };

// ---------------------------------------------------------------------
// HUD dock (3 slots + gadget charges) - replaces Step 13's
// ---------------------------------------------------------------------
drawDock = function () {
  var slots = inventory.length, w = 160 + slots * 27, h = 32, x = CANVAS_W / 2 - w / 2, y = CANVAS_H - h - 6;
  var a = hudAlphaFor(x, y, w, h);
  hudFx.fade.d += (a - hudFx.fade.d) * 0.2;
  ctx.save();
  ctx.globalAlpha = hudFx.fade.d;
  ctx.fillStyle = "rgba(6,8,12,0.5)"; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.lineWidth = 1; roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  var t = TH();
  for (var i = 0; i < inventory.length; i++) {
    var sx = x + 8 + i * 27, sy = y + 4, sel = i === currentSlot, id = inventory[i];
    ctx.fillStyle = sel ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.03)";
    roundRect(ctx, sx, sy, 24, 24, 6); ctx.fill();
    ctx.strokeStyle = sel ? t.accent : "rgba(255,255,255,0.12)"; ctx.lineWidth = sel ? 1.6 : 1;
    roundRect(ctx, sx, sy, 24, 24, 6); ctx.stroke();
    var ic = weaponIcon(id);
    ctx.globalAlpha = hudFx.fade.d * (sel ? 1 : 0.55);
    if (imgReady(ic)) ctx.drawImage(ic, sx + 2, sy + 2, 20, 20);
    ctx.globalAlpha = hudFx.fade.d;
    var wdef = WEAPONS[id];
    if (wdef && wdef.melee && sel && playerAtkCooldown > 0) {
      ctx.fillStyle = "rgba(0,0,0,0.55)"; var f = Math.max(0, playerAtkCooldown) / stats.bladeCd;
      ctx.fillRect(sx, sy + 24 * (1 - f), 24, 24 * f);
    }
    if (wdef && !wdef.melee && !wdef.gadget && reloadTimer > 0) ring(sx + 12, sy + 12, 13, 1 - reloadTimer / stats.reloadTicks, "#56ccf2", 2);
    if (id === "gadget") { ctx.font = ufont(8, 800); ctx.fillStyle = "#ffe08a"; ctx.textAlign = "right"; ctx.fillText(String(gadget.charges), sx + 23, sy + 23); }
  }
  var ax = x + 8 + slots * 27 + 4, aw = activeWeapon();
  ctx.textAlign = "left";
  if (aw.melee) {
    ctx.font = ufont(11, 700); ctx.fillStyle = playerAtkCooldown <= 0 ? "#8ae0b0" : "#9aa0ac";
    ctx.fillText(playerAtkCooldown <= 0 ? "READY" : "...", ax, y + 21);
  } else if (aw.gadget) {
    ctx.font = ufont(15, 700); ctx.fillStyle = "#ffe08a"; ctx.fillText(String(gadget.charges), ax, y + 22);
    var gw = ctx.measureText(String(gadget.charges)).width;
    ctx.font = ufont(9, 700); ctx.fillStyle = "#9aa0ac";
    ctx.fillText(gadget.type ? GADGETS[gadget.type].short.toUpperCase() : "", ax + gw + 3, y + 21);
  } else {
    var am = ammo.pistol;
    ctx.font = ufont(15, 700); ctx.fillStyle = am.mag === 0 ? "#ff5a4a" : "#ffffff";
    ctx.fillText(String(am.mag), ax, y + 22);
    var mw = ctx.measureText(String(am.mag)).width;
    ctx.font = ufont(10, 700); ctx.fillStyle = am.reserve === 0 ? "#ff5a4a" : "#9aa0ac";
    ctx.fillText("/" + am.reserve, ax + mw + 2, y + 22);
  }
  if (typeof ultReady === "function") {
    var ux = x + w - 54, uy = y + 16, ready = ultReady();
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.arc(ux, uy, 13, 0, TWO_PI); ctx.fill();
    if (ready) { ctx.save(); ctx.shadowColor = "#ffe08a"; ctx.shadowBlur = 10 + 6 * Math.sin(animClock * 0.4); ring(ux, uy, 12, 1, "#ffe08a", 2.5); ctx.restore(); }
    else ring(ux, uy, 12, ultSelected ? ultCharge / ULT.needed : 0, ultSelected ? ULT.types[ultSelected].color : "#555a66", 2.5);
    var ui = ultSelected ? ultImg(ultSelected) : null;
    if (ui && imgReady(ui)) ctx.drawImage(ui, ux - 9, uy - 9, 18, 18);
    else {
      ctx.fillStyle = "#8a909c"; ctx.strokeStyle = "#8a909c"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(ux, uy - 2, 3.2, Math.PI, 0); ctx.stroke(); ctx.fillRect(ux - 4.5, uy - 2, 9, 7);
    }
    var gx = x + w - 20, gy = y + 16, cdF = sigCd > 0 ? sigCd / sigCooldown() : 0, si = sigImg(settings.character);
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.arc(gx, gy, 12, 0, TWO_PI); ctx.fill();
    ctx.globalAlpha = hudFx.fade.d * (cdF > 0 ? 0.45 : 1);
    if (imgReady(si)) ctx.drawImage(si, gx - 9, gy - 9, 18, 18);
    ctx.globalAlpha = hudFx.fade.d;
    if (cdF > 0) {
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.arc(gx, gy, 11, -Math.PI / 2, -Math.PI / 2 + TWO_PI * cdF); ctx.closePath(); ctx.fill();
      ctx.font = ufont(10, 700); ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.fillText(String(Math.ceil(sigCd / 20)), gx, gy + 4);
    } else ring(gx, gy, 11, 1, "#8ae0b0", 1.5);
  }
  ctx.restore();
  // key hints above the dock, never on top of it
  ctx.save(); ctx.globalAlpha = 0.55 * hudFx.fade.d; ctx.font = ufont(8, 700); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "center";
  if (typeof ultReady === "function") { ctx.fillText(ultSelected ? "Q" : "RANK " + ULT.unlockRanks[0], x + w - 54, y - 3); ctx.fillText("E", x + w - 20, y - 3); }
  if (inventory.length > 2) ctx.fillText("G", x + 8 + 2 * 27 + 12, y - 3);
  ctx.restore();
};

// ---------------------------------------------------------------------
// SIGNATURES for the new fighters
// ---------------------------------------------------------------------
var _s19_useSignature = useSignature;
useSignature = function () {
  var id = settings.character;
  if (id !== "corsair" && id !== "dragoon") return _s19_useSignature();
  if (gameState !== "encounter" || playerDead || sigCd > 0) return false;
  var px = playerCenterX(), py = playerCenterY(), i;
  if (id === "corsair") {                    // Broadside: a line of cannon blasts toward your aim
    var dmg = 22 * stats.strength;
    for (i = 0; i < 5; i++) {
      (function (k) {
        var x = px + Math.cos(aimAngle) * (60 + k * 52), y = py + Math.sin(aimAngle) * (60 + k * 52);
        x = Math.max(30, Math.min(610, x)); y = Math.max(140, Math.min(460, y));
        addStrike(x, y, 40, 10 + k * 5, 0, "cannon", { onHit: function (s) {
          for (var j = 0; j < enemies.length; j++) {
            var e = enemies[j];
            if (!e.dead && e.state !== "spawn" && Math.hypot(e.x - s.x, e.y - s.y) < 44 + e.w / 2) damageEnemy(e, dmg, s.x, s.y, 12);
          }
        } });
      })(i);
    }
    playSfx("cannon_fire", { vol: 0.9 });
  } else {                                   // Dragon Dive: leap to the aim point, land in fire
    var t = gadgetTarget(150 + 12 * perkRank("speed"));
    var dx = t[0] - px, dy = t[1] - py;
    for (i = 0; i < 12; i++) pushPlayer(dx / 12, dy / 12);
    playerInvuln = 16;
    var lx = playerCenterX(), ly = playerCenterY(), dd = 28 * stats.strength;
    for (i = 0; i < enemies.length; i++) {
      var en = enemies[i];
      if (en.dead || en.state === "spawn") continue;
      if (Math.hypot(en.x - lx, en.y - ly) < 90 + en.w / 2) { damageEnemy(en, dd, lx, ly, 18); en.burn = Math.max(en.burn || 0, 50); en.burnDps = Math.max(en.burnDps || 0, 0.35); }
    }
    friendlyFields.push({ kind: "fire", x: lx, y: ly, r: 60, t: 0, ttl: 70 });
    if (typeof ringFx === "function") ringFx(lx, ly, 90, "#ff8a3c", 14);
    spawnExplosion(lx, ly, 80);
    playSfx("dive_land");
    attackAnimTimer = ATTACK_ANIM_TICKS; swingAim = aimAngle;
  }
  sigCd = sigCooldown();
  bumpStat("sigUses", 1);
  return true;
};

// ---------------------------------------------------------------------
// input: 3 selects the gadget slot, G quick-throws (controller: B)
// ---------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && (event.target.tagName === "INPUT" || event.target.tagName === "BUTTON")) return;
    var c = event.code;
    if (gameState === "encounter" && !event.repeat) {
      if ((c === "Digit3" || c === "Numpad3") && inventory.length > 2) { switchWeapon(2); return; }
      if (c === "KeyG") { quickThrow(); return; }
    }
    prevDown(event);
  };
});
var _gpB = false;
PRE_FRAME.push(function () {
  if (typeof readPad !== "function") return;
  var g = readPad();
  if (!g) return;
  var b = btnDown(g, 1);
  if (b && !_gpB && gameState === "encounter") quickThrow();
  _gpB = b;
});
