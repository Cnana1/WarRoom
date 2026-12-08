// =====================================================================
// WAR ROOM - STEP 47: PETS FIGHT + PET UPGRADES, CALM LEVEL-7 WAVES
//   Level 7 (the Drowned Fleet): rogue waves still knock YOU around, but no
//   longer shove enemies across the deck.
//
//   Pets used to attack only from pet level 2 (250 pet XP, which takes a
//   long time at 25 % of your XP) with a tiny zap, and levelled up silently.
//   * every pet attacks from level 1, in its own style:
//       Frost-Fox Kit - bites (short range, quick)   Scrap Wisp - zaps (long
//       range, strongest)   Mossling - thorn darts (medium, slows a little)
//   * pets level faster and go up to level 8; every level is an UPGRADE you
//     choose (3 options): Fierce, Quick, Keen Eyes, Chain Strike, Chill,
//     Stun, Distract, Mend, Guardian (revive once per level), Bodyguard
//     (blocks shots), Treasure Nose (more pet XP)
//   * the choice appears between rooms (at the doors), never mid-fight; a
//     toast tells you one is ready.  You can also spend it in the Locker
//   * pets that already had levels get those picks to spend
// =====================================================================

// ---------------------------------------------------------------------
// Level 7: waves don't push enemies
// ---------------------------------------------------------------------
var _s47_updateWorldFx = updateWorldFx;
updateWorldFx = function () {
  var keep = [];
  for (var i = 0; i < enemies.length; i++) keep.push(enemies[i].kbx);
  try { return _s47_updateWorldFx.apply(this, arguments); }
  finally { for (var j = 0; j < keep.length && j < enemies.length; j++) enemies[j].kbx = keep[j]; }   // (only the waves change kbx in there)
};

// ---------------------------------------------------------------------
// levels + upgrades
// ---------------------------------------------------------------------
PET_LEVELS.length = 0;
[0, 120, 320, 600, 950, 1400, 2000, 2800].forEach(function (v) { PET_LEVELS.push(v); });
var PET_UPS = {
  power:  { name: "Fierce",        max: 3, desc: "+30% attack damage." },
  speed:  { name: "Quick",         max: 3, desc: "Attacks 20% more often." },
  range:  { name: "Keen Eyes",     max: 2, desc: "+30% attack and fetch range." },
  chain:  { name: "Chain Strike",  max: 2, desc: "Each attack also hits another enemy nearby." },
  chill:  { name: "Chill",         max: 1, desc: "Hits slow enemies for 1.5 s." },
  stun:   { name: "Stun",          max: 1, desc: "Hits stop enemies for a split second." },
  taunt:  { name: "Distract",      max: 2, desc: "Every 6 s, enemies near your pet are dazed. Rank 2: wider and longer." },
  mend:   { name: "Mend",          max: 2, desc: "Heals you 1 HP every 1.5 s. Rank 2: every 0.9 s." },
  revive: { name: "Guardian",      max: 2, minLv: 3, desc: "Revives you once per level at 35% health. Rank 2: 60%." },
  guard:  { name: "Bodyguard",     max: 1, desc: "Your pet swats away enemy shots that fly close to it." },
  nose:   { name: "Treasure Nose", max: 1, desc: "Fetches faster and earns 50% more pet XP." }
};
var PET_STYLE = {
  fox:  { verb: "bite",  dmg: 6,  every: 40, range: 70,  fx: "claw" },
  wisp: { verb: "zap",   dmg: 9,  every: 50, range: 150, fx: "zap" },
  moss: { verb: "thorn", dmg: 5,  every: 46, range: 115, fx: "thorn", slow: 30, ups: { mend: 1 } }
};
function petUps(id) { var o = petData().owned[id]; if (!o) return {}; if (!o.ups) o.ups = {}; return o.ups; }
function petRank(id, k) { var u = petUps(id), base = (PET_STYLE[id] && PET_STYLE[id].ups && PET_STYLE[id].ups[k]) || 0; return Math.min(PET_UPS[k].max, (u[k] || 0) + base); }
function petSpent(id) { var u = petUps(id), n = 0; for (var k in u) n += u[k]; return n; }
function petPicksReady(id) { return id && petData().owned[id] ? Math.max(0, petLevel(id) - 1 - petSpent(id)) : 0; }
function petPickChoices(id) {
  var lv = petLevel(id), pool = Object.keys(PET_UPS).filter(function (k) { return petRank(id, k) < PET_UPS[k].max && (!PET_UPS[k].minLv || lv >= PET_UPS[k].minLv); });
  for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  // a pet that can fight should always see at least one fighting option
  var fight = ["power", "speed", "chain"], has = pool.slice(0, 3).some(function (k) { return fight.indexOf(k) >= 0; });
  if (!has) { var f = pool.filter(function (k) { return fight.indexOf(k) >= 0; })[0]; if (f) { pool.splice(pool.indexOf(f), 1); pool.splice(2, 0, f); } }
  return pool.slice(0, 3);
}
function applyPetUp(id, k) {
  var u = petUps(id);
  if (!PET_UPS[k] || petRank(id, k) >= PET_UPS[k].max || petPicksReady(id) <= 0) return false;
  u[k] = (u[k] || 0) + 1;
  profileChanged();
  if (petSpent(id) >= 7) awardIf("petmax");
  return true;
}
checkPetMax = function () { var P = petData(); for (var k in P.owned) if (petLevelOf(P.owned[k].xp) >= PET_LEVELS.length && petSpent(k) >= PET_LEVELS.length - 1) awardIf("petmax"); };
PET_ABILITIES.length = 0;
PET_ABILITIES.push("Fetches XP orbs and pickups, and attacks", "Upgrade", "Upgrade", "Upgrade", "Upgrade", "Upgrade", "Upgrade", "Upgrade");

// ---------------------------------------------------------------------
// the pet in a fight (replaces step 32's update)
// ---------------------------------------------------------------------
var _s47_oldUpdatePet = updatePet;
updatePet = function () {
  if (!pet) return;
  if (!(gameState === "encounter" || gameState === "exitReady") || paused) return;
  if (!petModeOn()) { pet = null; return; }
  pet.t++;
  var id = pet.id, P = PETS[id], S = PET_STYLE[id] || PET_STYLE.wisp, lv = petLevel(id), pk = P.perks || {};
  var pcx = playerCenterX(), pcy = playerCenterY();
  // XP share (Treasure Nose: +50%)
  if (levelXp > petLastLevelXp) {
    var share = PET.xpShare * (petRank(id, "nose") ? 1.5 : 1);
    var gain = (levelXp - petLastLevelXp) * share, o = petData().owned[id], before = petLevelOf(o.xp);
    o.xp = (o.xp || 0) + gain;
    var after = petLevelOf(o.xp);
    if (after > before) {
      floatText(pet.x, pet.y - 24, P.name.toUpperCase() + " LV " + after + " - UPGRADE READY", P.col, 11);
      addSparks(pet.x, pet.y, P.col, 14);
      if (typeof netToast === "function") netToast(P.name + " reached level " + after + " - pick an upgrade between rooms.");
      profileChanged();
    }
    if (++petSaveT % 30 === 0) profileChanged();
  }
  petLastLevelXp = levelXp;
  // fetching / heeling (as before)
  var reach = PET.fetchRange * (pk.reach || 1) * (1 + 0.3 * petRank(id, "range"));
  if (!pet.fetch || pet.fetch.gone) {
    pet.fetch = null;
    var best = null, bd = reach * reach;
    for (var i = 0; i < orbs.length; i++) { var ob = orbs[i]; if (ob.vac) continue; var d1 = (ob.x - pet.x) * (ob.x - pet.x) + (ob.y - pet.y) * (ob.y - pet.y); if (d1 < bd) { bd = d1; best = { kind: "orb", o: ob }; } }
    if (!best) for (var j = 0; j < pickups.length; j++) { var pu = pickups[j]; var d2 = (pu.x - pet.x) * (pu.x - pet.x) + (pu.y - pet.y) * (pu.y - pet.y); if (d2 < bd) { bd = d2; best = { kind: "pickup", o: pu }; } }
    pet.fetch = best;
  }
  var sp = PET.speed * (pk.reach ? 1.25 : 1) * (petRank(id, "nose") ? 1.3 : 1);
  var target = petTarget((S.fx === "claw" ? 170 : S.range) * (1 + 0.3 * petRank(id, "range")));   // the fox hunts wider, then runs in
  if (pet.fetch && !(S.fx === "claw" && target)) {
    var f = pet.fetch.o;
    if ((pet.fetch.kind === "orb" && orbs.indexOf(f) < 0) || (pet.fetch.kind === "pickup" && pickups.indexOf(f) < 0)) pet.fetch = null;
    else if (petStep(f.x, f.y, sp * 1.3) < 12) {
      if (pet.fetch.kind === "orb") f.vac = true; else { f.x = pcx; f.y = pcy; }
      addSparks(pet.x, pet.y, P.col, 4);
      pet.fetch = null;
    }
  } else if (S.fx === "claw" && target && Math.hypot(target.x - pet.x, target.y - pet.y) > 26 && Math.hypot(target.x - pcx, target.y - pcy) < 200) {
    petStep(target.x, target.y, sp * 1.2);                    // the fox runs in to bite
  } else {
    var hx = pcx - Math.cos(aimAngle) * 30, hy = pcy - Math.sin(aimAngle) * 18 + 10;
    if (Math.hypot(hx - pet.x, hy - pet.y) > 20) petStep(hx, hy, sp * (Math.hypot(pcx - pet.x, pcy - pet.y) > 160 ? 2 : 1));
    else pet.moving = false;
  }
  // attack
  if (pet.atkT === undefined) pet.atkT = 20;
  if (--pet.atkT <= 0) {
    var every = Math.round(S.every * Math.pow(0.8, petRank(id, "speed")) / (pk.zap ? 1.15 : 1));
    pet.atkT = every;
    var range = S.range * (1 + 0.3 * petRank(id, "range")), tgt = petTarget(S.fx === "claw" ? 34 : range);
    if (tgt) {
      var dmg = S.dmg * (1 + 0.3 * petRank(id, "power")) * (pk.zap || 1) * (1 + 0.08 * (lv - 1));
      var hits = [tgt], from = tgt;
      for (var c = 0; c < petRank(id, "chain"); c++) {
        var nx = null, nd = 110 * 110;
        for (var m = 0; m < enemies.length; m++) { var en = enemies[m]; if (en.dead || en.state === "spawn" || hits.indexOf(en) >= 0) continue; var dd = (en.x - from.x) * (en.x - from.x) + (en.y - from.y) * (en.y - from.y); if (dd < nd) { nd = dd; nx = en; } }
        if (!nx) break; hits.push(nx); from = nx;
      }
      pet.fxList = pet.fxList || [];
      var px0 = pet.x, py0 = pet.y - 6;
      for (var h = 0; h < hits.length; h++) {
        var e = hits[h], k2 = h ? 0.6 : 1;
        damageEnemy(e, dmg * k2, pet.x, pet.y, S.fx === "claw" ? 4 : 0);
        if (!e.dead) {
          if (petRank(id, "chill") || S.slow) e.slowT = Math.max(e.slowT || 0, petRank(id, "chill") ? 90 : S.slow);
          if (petRank(id, "stun") && !e.boss) e.stunT = Math.max(e.stunT || 0, 22);
        }
        pet.fxList.push({ k: S.fx, x1: px0, y1: py0, x2: e.x, y2: e.y, t: 0 });
        px0 = e.x; py0 = e.y;
      }
      playSfx(S.fx === "zap" ? "enemy_hit_shield" : S.fx === "claw" ? "blade_hit" : "dart_shot", { x: pet.x, vol: 0.4, rate: S.fx === "claw" ? 1.5 : 1.6, gap: 80 });
      bumpStat("petHits", 1);
    }
  }
  if (pet.fxList) for (var q = pet.fxList.length - 1; q >= 0; q--) if (++pet.fxList[q].t > 9) pet.fxList.splice(q, 1);
  // distract
  var tr = petRank(id, "taunt");
  if (tr && aliveCount() > 0) {
    if (pet.tauntT === undefined || pet.tauntT > 360) pet.tauntT = 360;
    if (--pet.tauntT <= 0) {
      pet.tauntT = 360;
      var n = 0, R = tr > 1 ? 200 : 150;
      for (var t = 0; t < enemies.length; t++) { var ee = enemies[t]; if (ee.dead || ee.boss) continue; if (Math.hypot(ee.x - pet.x, ee.y - pet.y) < R) { ee.stunT = Math.max(ee.stunT || 0, tr > 1 ? 100 : 70); n++; } }
      if (n) { pet.dazeFx = 30; floatText(pet.x, pet.y - 22, "DISTRACTED " + n, P.col, 10); playSfx("ui_hover", { x: pet.x, rate: 1.8, vol: 0.7 }); }
    }
  }
  if (pet.dazeFx > 0) pet.dazeFx--;
  // mend
  var mr = petRank(id, "mend");
  if (mr && playerHealth > 0 && playerHealth < maxHealth && ++pet.regenT >= (mr > 1 ? 54 : 90)) { pet.regenT = 0; playerHealth = Math.min(maxHealth, playerHealth + 1); }
  // bodyguard
  if (petRank(id, "guard")) for (var s2 = enemyShots.length - 1; s2 >= 0; s2--) { var sh = enemyShots[s2]; if (Math.hypot(sh.x - pet.x, sh.y - pet.y) < 22) { addSparks(sh.x, sh.y, P.col, 4); enemyShots.splice(s2, 1); } }
};
function petTarget(range) {
  var tgt = null, td = range * range;
  for (var k = 0; k < enemies.length; k++) {
    var e = enemies[k]; if (e.dead || e.state === "spawn" || e.state === "intro") continue;
    var d3 = (e.x - pet.x) * (e.x - pet.x) + (e.y - pet.y) * (e.y - pet.y); if (d3 < td) { td = d3; tgt = e; }
  }
  return tgt;
}
(function () { var i = PRE_FRAME.indexOf(_s47_oldUpdatePet); if (i >= 0) PRE_FRAME[i] = function () { return updatePet(); }; else PRE_FRAME.push(function () { return updatePet(); }); })();
// revive comes from the Guardian upgrade now
var _s47_startDeath = startDeath;
startDeath = function () {
  var gr = pet ? petRank(pet.id, "revive") : 0;
  if (pet && gr && !pet.reviveUsed && petModeOn() && gameState === "encounter") {
    pet.reviveUsed = true;
    playerHealth = Math.max(1, Math.round(maxHealth * (gr > 1 ? 0.6 : 0.35)));
    playerInvuln = 80;
    addSparks(playerCenterX(), playerCenterY(), PETS[pet.id].col, 30);
    if (typeof ringFx === "function") ringFx(playerCenterX(), playerCenterY(), 70, PETS[pet.id].col, 16);
    floatText(playerCenterX(), PlayerY - 30, PETS[pet.id].name.toUpperCase() + " PULLED YOU BACK!", PETS[pet.id].col, 12);
    playSfx("chest_open", { vol: 0.8 }); awardIf("revived");
    if (typeof heroLine === "function") { stopVoice(); heroLine("cheer", 1, { force: true }); }
    return;
  }
  // (step 32's level-4 revive is replaced by Guardian)
  if (pet) { var was = pet.reviveUsed; pet.reviveUsed = true; try { return _s47_startDeath.apply(this, arguments); } finally { if (pet) pet.reviveUsed = was; } }
  return _s47_startDeath.apply(this, arguments);
};
// attack effects
var _s47_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  if (pet) pet.zap = null;                                   // the old zap line is replaced by these
  _s47_drawEncounterScene.apply(this, arguments);
  if (!pet || !pet.fxList || !(gameState === "encounter" || gameState === "exitReady")) return;
  var col = PETS[pet.id].col;
  for (var i = 0; i < pet.fxList.length; i++) {
    var f = pet.fxList[i], a = 1 - f.t / 10;
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.shadowColor = col; ctx.shadowBlur = 6;
    if (f.k === "zap") { ctx.beginPath(); ctx.moveTo(f.x1, f.y1); for (var s = 1; s <= 4; s++) { var u = s / 4; ctx.lineTo(f.x1 + (f.x2 - f.x1) * u + (s < 4 ? (Math.random() - 0.5) * 10 : 0), f.y1 + (f.y2 - f.y1) * u + (s < 4 ? (Math.random() - 0.5) * 10 : 0)); } ctx.stroke(); }
    else if (f.k === "claw") { for (var c = -1; c <= 1; c++) { ctx.beginPath(); ctx.moveTo(f.x2 - 9 + c * 5, f.y2 - 9); ctx.lineTo(f.x2 + 7 + c * 5, f.y2 + 9); ctx.stroke(); } }
    else { var u2 = Math.min(1, f.t / 4); ctx.beginPath(); ctx.moveTo(f.x1 + (f.x2 - f.x1) * u2 * 0.7, f.y1 + (f.y2 - f.y1) * u2 * 0.7); ctx.lineTo(f.x1 + (f.x2 - f.x1) * u2, f.y1 + (f.y2 - f.y1) * u2); ctx.lineWidth = 3; ctx.stroke(); }
    ctx.restore();
  }
};

// ---------------------------------------------------------------------
// the upgrade choice (between rooms + Locker)
// ---------------------------------------------------------------------
var petPick = null;      // { id, choices, back, backPage }
MENU_STATES.petPick = 1;
function openPetPick(back, backPage) {
  var id = petActiveId(); if (!id || petPicksReady(id) <= 0) return false;
  petPick = { id: id, choices: petPickChoices(id), back: back, backPage: backPage || null, lock: 12 };
  if (!petPick.choices.length) { petPick = null; return false; }
  gameState = "petPick"; clearPointerInput(); playSfx("rank_up", { vol: 0.6 });
  return true;
}
function choosePetUp(i) {
  if (!petPick || petPick.lock > 0) return;
  var k = petPick.choices[i]; if (!k) return;
  applyPetUp(petPick.id, k);
  playSfx("card_pick");
  var back = petPick.back, page = petPick.backPage, id = petPick.id;
  if (petPicksReady(id) > 0) { petPick.choices = petPickChoices(id); petPick.lock = 12; return; }
  petPick = null;
  gameState = back; if (page) menuPage = page;
}
// once per visit to the door screen (after the doors have finished shuffling)
var _s47_lastState = null, _s47_offer = false;
PRE_FRAME.push(function () {
  if (gameState === "doors" && _s47_lastState !== "doors" && _s47_lastState !== "petPick") _s47_offer = true;
  _s47_lastState = gameState;
  if (!_s47_offer || gameState !== "doors" || paused || typeof doorsInteractive === "undefined" || !doorsInteractive) return;
  _s47_offer = false;
  if (gameMode !== "campaign" || !pet) return;
  if (petPicksReady(pet.id) > 0) openPetPick("doors");
});
STATE_HANDLERS.petPick = function () {
  if (!petPick) { gameState = "menu"; return; }
  if (petPick.lock > 0) petPick.lock--;
  drawBackdrop();
  var id = petPick.id, P = PETS[id], n = petPick.choices.length, cw = 186, ch = 250, gap = 14, sx = (CANVAS_W - (n * cw + (n - 1) * gap)) / 2;
  titleText("PET UPGRADE", CANVAS_W / 2, 50, 28, { blur: 14 });
  labelText(P.name + " - level " + petLevel(id) + (petPicksReady(id) > 1 ? "  (" + petPicksReady(id) + " picks ready)" : "") + "  -  choose one", CANVAS_W / 2, 72, 12, P.col, "center", 800);
  var card = imgCached("pets/" + id + "_card.png");
  for (var i = 0; i < n; i++) (function (i) {
    var k = petPick.choices[i], U = PET_UPS[k], x = sx + i * (cw + gap), y = 92, r = petRank(id, k);
    var hover = typeof overRect === "function" && overRect(x, y, cw, ch) && petPick.lock <= 0;
    ctx.save(); ctx.fillStyle = hover ? "rgba(60,66,90,0.95)" : "rgba(28,32,44,0.96)"; roundRect(ctx, x, y, cw, ch, 12); ctx.fill();
    ctx.strokeStyle = hover ? "#f2c94c" : P.col; ctx.lineWidth = hover ? 3 : 2; roundRect(ctx, x, y, cw, ch, 12); ctx.stroke(); ctx.restore();
    if (imgReady(card)) { ctx.save(); ctx.globalAlpha = 0.9; ctx.drawImage(card, x + cw / 2 - 34, y + 16, 68, 68); ctx.restore(); }
    titleText(U.name.toUpperCase(), x + cw / 2, y + 112, 17, { blur: 6, c2: P.col, c3: P.col });
    labelText(U.max > 1 ? "rank " + (r + 1) + " of " + U.max : "one-time", x + cw / 2, y + 130, 10, "#9aa0ac", "center", 700);
    ctx.save(); ctx.font = ufont(12, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "center"; wrapText(U.desc, x + cw / 2, y + 156, cw - 26, 16); ctx.restore();
    labelText("[ " + (i + 1) + " ]", x + cw / 2, y + ch - 14, 13, P.col, "center", 700);
    menuButtons.push({ x: x, y: y, w: cw, h: ch, key: "petup|" + k, onClick: function () { choosePetUp(i); } });
  })(i);
  var owned = Object.keys(PET_UPS).filter(function (k) { return petRank(id, k) > 0; }).map(function (k) { return PET_UPS[k].name + (PET_UPS[k].max > 1 ? " " + petRank(id, k) : ""); });
  labelText(owned.length ? "Already: " + owned.join("  •  ") : "Every pet bites, zaps or shoots from level 1 - upgrades make it stronger.", CANVAS_W / 2, 372, 10, "#8a909c", "center", 600);
  drawMenuButton("Decide later", CANVAS_W / 2 - 70, 392, 140, 26, function () { var b = petPick.back, pg = petPick.backPage; petPick = null; gameState = b; if (pg) menuPage = pg; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
};
document.addEventListener("DOMContentLoaded", function () {
  if (canvas && canvas.addEventListener) canvas.addEventListener("click", function (evt) {
    if (gameState !== "petPick" || evt.button !== 0) return;
    var p = canvasPoint(evt);
    for (var i = 0; i < menuButtons.length; i++) { var b = menuButtons[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.onClick(); return; } }
  });
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (gameState === "petPick" && !event.repeat) {
      var m = /^Digit([1-3])$/.exec(event.code || "");
      if (m) { choosePetUp(+m[1] - 1); return; }
      if (event.code === "Escape") { var b = petPick.back, pg = petPick.backPage; petPick = null; gameState = b; if (pg) menuPage = pg; return; }
    }
    return prev(event);
  };
});

// ---------------------------------------------------------------------
// Locker: show upgrades + spend picks
// ---------------------------------------------------------------------
var _s47_drawPetLocker = drawPetLocker;
drawPetLocker = function (x, y, w, h) {
  var P = petData(), owned = PET_ORDER.filter(function (k) { return P.owned[k]; });
  if (!owned.length) return _s47_drawPetLocker(x, y, w, h);
  // draw step 32's page but swap the old ability list for upgrades
  var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText, olds = {};
  PET_ABILITIES.forEach(function (a) { olds[a] = 1; });
  ctx.fillText = function (t) { if (typeof t === "string" && (olds[t.replace(/^(✔ |Lv \d+  )/, "")])) return; return f.apply(ctx, arguments); };
  try { _s47_drawPetLocker(x, y, w, h); } finally { if (own) ctx.fillText = f; else delete ctx.fillText; }
  var id = lockerPet; if (!id || !P.owned[id]) return;
  var S = PET_STYLE[id], yy = y + 206;
  labelText("Attacks: " + S.verb + "s enemies (" + (id === "fox" ? "close range" : id === "wisp" ? "long range" : "medium range, slows") + ")", x + 6, yy, 10, "#8ae0b0", "left", 700);
  var ups = Object.keys(PET_UPS).filter(function (k) { return petRank(id, k) > 0; });
  labelText(ups.length ? "Upgrades: " + ups.map(function (k) { return PET_UPS[k].name + (PET_UPS[k].max > 1 ? " " + petRank(id, k) : ""); }).join(", ") : "No upgrades yet - every pet level gives one.", x + 6, yy + 16, 10, ups.length ? "#c8ccd4" : "#8a909c", "left", 700);
  var ready = petPicksReady(id);
  if (ready > 0 && petActiveId() === id) drawMenuButton("Choose " + ready + " upgrade" + (ready > 1 ? "s" : ""), x + 6, yy + 26, 180, 24, function () { openPetPick("menu", menuPage); }, "rgba(60,48,18,0.98)", "#ffd35a");
  else if (ready > 0) labelText(ready + " upgrade(s) ready - bring this pet to choose.", x + 6, yy + 40, 10, "#ffd35a", "left", 700);
};
