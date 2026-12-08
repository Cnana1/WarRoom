// =====================================================================
// WAR ROOM - STEP 32: PETS
//   * Kestrel offers three after Level 4 (Frost-Fox Kit, Scrap Wisp,
//     Mossling); another joins later, the last after the campaign.
//   * a pet follows you in Campaign and Survival and earns 25% of the XP
//     orbs you collect (yours are not reduced).  Its level is kept in your
//     profile, so it grows across runs.
//       Lv 1 fetches XP orbs and pickups      Lv 2 zaps nearby enemies
//       Lv 3 distracts: enemies near it are dazed for a moment
//       Lv 4 revives you once per level
//   * each pet leans into one role (Fetcher / Striker / Mender)
//   * the Locker has a Pets tab to switch pets and read their lore
// =====================================================================

function petData() {
  if (!profile.pets || !profile.pets.owned) profile.pets = { owned: {}, active: null, at: 0 };
  return profile.pets;
}
var _s32_mergeProfile = mergeProfile;
mergeProfile = function (into, from) {
  _s32_mergeProfile(into, from);
  if (from && from.pets && from.pets.owned) {
    if (!into.pets || !into.pets.owned) into.pets = { owned: {}, active: null, at: 0 };
    for (var k in from.pets.owned) {
      var a = into.pets.owned[k], b = from.pets.owned[k];
      if (!a) into.pets.owned[k] = { xp: b.xp || 0 }; else a.xp = Math.max(a.xp || 0, b.xp || 0);
    }
    if ((from.pets.at || 0) >= (into.pets.at || 0) && from.pets.active) { into.pets.active = from.pets.active; into.pets.at = from.pets.at || 0; }
  }
  return into;
};
function petActiveId() { var P = petData(); return P.active && P.owned[P.active] ? P.active : null; }
function petLevelOf(xpv) { var l = 1; for (var i = 1; i < PET_LEVELS.length; i++) if (xpv >= PET_LEVELS[i]) l = i + 1; return l; }
function petLevel(id) { var P = petData(); return P.owned[id] ? petLevelOf(P.owned[id].xp || 0) : 0; }
function petModeOn() { return gameMode === "campaign" || gameMode === "survival"; }

function adoptPet(id) {
  var P = petData();
  if (!PETS[id]) return;
  if (!P.owned[id]) P.owned[id] = { xp: 0 };
  P.active = id; P.at = Date.now();
  awardIf("adopt");
  profileChanged();
  VOX.queue.push({ id: settings.character + "_meet1", e: null, at: sndNow() + 600 });
}
// Kestrel's treat: a level for the active pet + the next pet joins the den
function petTreat() {
  var P = petData(), id = petActiveId();
  if (id) {
    var o = P.owned[id], lv = petLevelOf(o.xp);
    if (lv < PET_LEVELS.length) o.xp = Math.max(o.xp, PET_LEVELS[lv]);
    checkPetMax();
  }
  unlockNextPet();
  profileChanged();
}
function unlockNextPet() {
  var P = petData();
  for (var i = 0; i < PET_ORDER.length; i++) if (!P.owned[PET_ORDER[i]]) { P.owned[PET_ORDER[i]] = { xp: 0 }; return PET_ORDER[i]; }
  return null;
}
function checkPetMax() { var P = petData(); for (var k in P.owned) if (petLevelOf(P.owned[k].xp) >= 4) awardIf("petmax"); }
// finishing the campaign: the whole den joins
PRE_FRAME.push(function () {
  if (gameState === "gameComplete" && !petData()._allAfterCampaign && petActiveId()) {
    var P = petData(); P._allAfterCampaign = 1;
    while (unlockNextPet()) {}
    profileChanged();
  }
});

// ---------------------------------------------------------------------
// the pet in the world
// ---------------------------------------------------------------------
var pet = null;   // { id, x, y, face, t, moving, zapT, zap, tauntT, dazeFx, reviveUsed, regenT, fetch }
var petLastLevelXp = 0, petSaveT = 0;
function spawnPet() {
  var id = petActiveId();
  if (!id || !petModeOn()) { pet = null; return; }
  var keepRevive = pet && pet.id === id && pet.level === level ? pet.reviveUsed : false;
  pet = { id: id, x: playerCenterX() - 26, y: playerCenterY() + 10, face: 1, t: 0, moving: false, zapT: 30, zap: null, tauntT: 200,
          reviveUsed: keepRevive, regenT: 0, fetch: null, level: level };
}
var _s32_startEncounter = startEncounter;
startEncounter = function (type) {
  _s32_startEncounter(type);
  if (pet && pet.level !== level) pet.reviveUsed = false;
  spawnPet();
  petLastLevelXp = levelXp;
};
var _s32_startLevelDoors = startLevelDoors;
startLevelDoors = function () { if (pet) pet.reviveUsed = false; return _s32_startLevelDoors.apply(this, arguments); };

function petStep(tx, ty, sp) {
  var dx = tx - pet.x, dy = ty - pet.y, d = Math.sqrt(dx * dx + dy * dy);
  if (d < 2) { pet.moving = false; return d; }
  var s = Math.min(sp, d);
  pet.x += dx / d * s; pet.y += dy / d * s;
  if (Math.abs(dx) > 0.5) pet.face = dx > 0 ? 1 : -1;
  pet.moving = true;
  return d;
}
function updatePet() {
  if (!pet) return;
  if (!(gameState === "encounter" || gameState === "exitReady") || paused) return;
  if (!petModeOn()) { pet = null; return; }
  pet.t++;
  var P = PETS[pet.id], lv = petLevel(pet.id), pk = P.perks || {};
  var pcx = playerCenterX(), pcy = playerCenterY();
  // XP share
  if (levelXp > petLastLevelXp) {
    var gain = (levelXp - petLastLevelXp) * PET.xpShare, o = petData().owned[pet.id], before = petLevelOf(o.xp);
    o.xp = (o.xp || 0) + gain;
    var after = petLevelOf(o.xp);
    if (after > before) {
      floatText(pet.x, pet.y - 24, P.name.toUpperCase() + " LV " + after + ": " + PET_ABILITIES[after - 1].toUpperCase(), P.col, 11);
      addSparks(pet.x, pet.y, P.col, 14);
      checkPetMax(); profileChanged();
    }
    if (++petSaveT % 30 === 0) profileChanged();
  }
  petLastLevelXp = levelXp;
  // 1: fetch the nearest orb or pickup
  var reach = PET.fetchRange * (pk.reach || 1);
  if (!pet.fetch || pet.fetch.gone) {
    pet.fetch = null;
    var best = null, bd = reach * reach;
    for (var i = 0; i < orbs.length; i++) { var ob = orbs[i]; if (ob.vac) continue; var d1 = (ob.x - pet.x) * (ob.x - pet.x) + (ob.y - pet.y) * (ob.y - pet.y); if (d1 < bd) { bd = d1; best = { kind: "orb", o: ob }; } }
    if (!best) for (var j = 0; j < pickups.length; j++) { var pu = pickups[j]; var d2 = (pu.x - pet.x) * (pu.x - pet.x) + (pu.y - pet.y) * (pu.y - pet.y); if (d2 < bd) { bd = d2; best = { kind: "pickup", o: pu }; } }
    pet.fetch = best;
  }
  var sp = PET.speed * (pk.reach ? 1.25 : 1);
  if (pet.fetch) {
    var f = pet.fetch.o;
    if ((pet.fetch.kind === "orb" && orbs.indexOf(f) < 0) || (pet.fetch.kind === "pickup" && pickups.indexOf(f) < 0)) pet.fetch = null;
    else if (petStep(f.x, f.y, sp * 1.3) < 12) {
      if (pet.fetch.kind === "orb") f.vac = true;
      else { f.x = pcx; f.y = pcy; }                     // carried straight to you
      addSparks(pet.x, pet.y, P.col, 4);
      pet.fetch = null;
    }
  } else {
    // heel: a little behind you
    var hx = pcx - Math.cos(aimAngle) * 30, hy = pcy - Math.sin(aimAngle) * 18 + 10;
    if (Math.hypot(hx - pet.x, hy - pet.y) > 20) petStep(hx, hy, sp * (Math.hypot(pcx - pet.x, pcy - pet.y) > 160 ? 2 : 1));
    else pet.moving = false;
  }
  // 2: zap
  if (lv >= 2) {
    if (--pet.zapT <= 0) {
      var tgt = null, td = PET.zapRange * PET.zapRange;
      for (var k = 0; k < enemies.length; k++) { var e = enemies[k]; if (e.dead || e.state === "spawn") continue; var d3 = (e.x - pet.x) * (e.x - pet.x) + (e.y - pet.y) * (e.y - pet.y); if (d3 < td) { td = d3; tgt = e; } }
      pet.zapT = Math.round(PET.zapEvery / (pk.zap || 1));
      if (tgt) {
        var dmg = PET.zapDmg * (pk.zap || 1) * (1 + 0.15 * (lv - 2));
        damageEnemy(tgt, dmg, pet.x, pet.y, 0);
        pet.zap = { x: tgt.x, y: tgt.y, t: 7 };
        playSfx("enemy_hit_shield", { x: pet.x, vol: 0.35, rate: 1.6, gap: 80 });
      }
    }
    if (pet.zap && --pet.zap.t <= 0) pet.zap = null;
  }
  // 3: distract
  if (lv >= 3 && aliveCount() > 0) {
    if (--pet.tauntT <= 0) {
      pet.tauntT = PET.tauntEvery;
      var n = 0;
      for (var m = 0; m < enemies.length; m++) {
        var en = enemies[m];
        if (en.dead || en.boss) continue;
        if (Math.hypot(en.x - pet.x, en.y - pet.y) < 150) { en.stunT = Math.max(en.stunT || 0, PET.tauntTicks); n++; }
      }
      if (n) { pet.dazeFx = 30; floatText(pet.x, pet.y - 22, "DISTRACTED " + n, P.col, 10); playSfx("ui_hover", { x: pet.x, rate: 1.8, vol: 0.7 }); }
    }
  }
  if (pet.dazeFx > 0) pet.dazeFx--;
  // mender: slow regeneration
  if (pk.regen && lv >= 2 && playerHealth > 0 && playerHealth < maxHealth && ++pet.regenT >= 90) { pet.regenT = 0; playerHealth = Math.min(maxHealth, playerHealth + 1); }
}
function aliveCount() { var n = 0; for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) n++; return n; }
PRE_FRAME.push(updatePet);

// 4: one revive per level
var _s32_startDeath = startDeath;
startDeath = function () {
  if (pet && petLevel(pet.id) >= 4 && !pet.reviveUsed && petModeOn() && gameState === "encounter") {
    pet.reviveUsed = true;
    var k = (PETS[pet.id].perks && PETS[pet.id].perks.revive) || PET.reviveHp;
    playerHealth = Math.max(1, Math.round(maxHealth * k));
    playerInvuln = 80;
    addSparks(playerCenterX(), playerCenterY(), PETS[pet.id].col, 30);
    if (typeof ringFx === "function") ringFx(playerCenterX(), playerCenterY(), 70, PETS[pet.id].col, 16);
    floatText(playerCenterX(), PlayerY - 30, PETS[pet.id].name.toUpperCase() + " PULLED YOU BACK!", PETS[pet.id].col, 12);
    playSfx("chest_open", { vol: 0.8 });
    awardIf("revived");
    stopVoice(); heroLine("cheer", 1, { force: true });
    return;
  }
  return _s32_startDeath.apply(this, arguments);
};

var petImgs = {};
function petImg(id, anim) { var k = id + "_" + anim; if (!petImgs[k]) petImgs[k] = loadImg("pets/" + k + ".png"); return petImgs[k]; }
var _s32_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  _s32_drawEncounterScene.apply(this, arguments);
  if (!pet || !(gameState === "encounter" || gameState === "exitReady" || gameState === "dying")) return;
  var img = petImg(pet.id, pet.moving ? "run" : "idle");
  var fr = Math.floor(pet.t / (pet.moving ? 3 : 8)) % 4, row = pet.face > 0 ? 0 : 1, s = 36;
  if (pet.zap) {
    ctx.save(); ctx.strokeStyle = "rgba(255,230,120,0.9)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pet.x, pet.y - 6);
    for (var i = 1; i <= 4; i++) { var u = i / 4; ctx.lineTo(pet.x + (pet.zap.x - pet.x) * u + (i < 4 ? (Math.random() - 0.5) * 10 : 0), pet.y - 6 + (pet.zap.y - pet.y + 6) * u + (i < 4 ? (Math.random() - 0.5) * 10 : 0)); }
    ctx.stroke(); ctx.restore();
  }
  if (pet.dazeFx > 0) {
    ctx.save(); ctx.globalAlpha = pet.dazeFx / 30; ctx.strokeStyle = PETS[pet.id].col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(pet.x, pet.y, 150 * (1 - pet.dazeFx / 30) + 10, 0, TWO_PI); ctx.stroke(); ctx.restore();
  }
  if (imgReady(img)) ctx.drawImage(img, fr * 64, row * 64, 64, 64, pet.x - s / 2, pet.y - s * 0.72, s, s);
  else { ctx.fillStyle = PETS[pet.id].col; ctx.beginPath(); ctx.arc(pet.x, pet.y, 7, 0, TWO_PI); ctx.fill(); }
};

// ---------------------------------------------------------------------
// Locker: Pets tab
// ---------------------------------------------------------------------
var lockerPet = null;
function drawPetLocker(x, y, w, h) {
  var P = petData(), owned = PET_ORDER.filter(function (k) { return P.owned[k]; });
  if (!owned.length) {
    labelText("No pets yet.", x + w / 2, y + 60, 14, "#ffffff", "center", 800);
    labelText("Finish Level 4 of the campaign to meet Kestrel the beast-keeper.", x + w / 2, y + 84, 11, "#c8ccd4", "center", 600);
    for (var q = 0; q < PET_ORDER.length; q++) {
      var c = imgCached("pets/" + PET_ORDER[q] + "_card.png");
      ctx.save(); ctx.globalAlpha = 0.25; if (imgReady(c)) ctx.drawImage(c, x + 20 + q * 104, y + 120, 92, 92); ctx.restore();
      labelText("?", x + 66 + q * 104, y + 176, 26, "#ffffff", "center", 800);
    }
    return;
  }
  if (!lockerPet || !P.owned[lockerPet]) lockerPet = petActiveId() || owned[0];
  for (var i = 0; i < PET_ORDER.length; i++) (function (i) {
    var id = PET_ORDER[i], have = !!P.owned[id], bx = x + i * 112, on = id === lockerPet;
    drawMenuButton("", bx, y, 104, 70, function () { if (have) { lockerPet = id; playSfx("ui_click"); } }, on ? "rgba(60,48,18,0.98)" : "rgba(20,22,30,0.96)", on ? "#ffd35a" : "rgba(255,255,255,0.2)");
    var c = imgCached("pets/" + id + "_card.png");
    ctx.save(); if (!have) ctx.globalAlpha = 0.25; if (imgReady(c)) ctx.drawImage(c, bx + 4, y + 4, 44, 44); ctx.restore();
    labelText(have ? PETS[id].name : "???", bx + 76, y + 24, 9, have ? "#ffffff" : "#8a909c", "center", 800);
    labelText(have ? "Lv " + petLevel(id) : "locked", bx + 76, y + 40, 9, have ? PETS[id].col : "#8a909c", "center", 800);
    if (petActiveId() === id) labelText("WITH YOU", bx + 52, y + 62, 8, "#8ae0b0", "center", 800);
  })(i);
  var id = lockerPet, p = PETS[id], o = P.owned[id], lv = petLevelOf(o.xp), yy = y + 84;
  var card = imgCached("pets/" + id + "_card.png");
  if (imgReady(card)) ctx.drawImage(card, x, yy, 110, 110);
  labelText(p.name.toUpperCase(), x + 122, yy + 14, 14, "#ffffff", "left", 800);
  labelText(p.role + "  -  Level " + lv, x + 122, yy + 32, 11, p.col, "left", 800);
  var next = PET_LEVELS[lv], prev = PET_LEVELS[lv - 1];
  ctx.fillStyle = "rgba(255,255,255,0.12)"; roundRect(ctx, x + 122, yy + 42, w - 130, 8, 4); ctx.fill();
  ctx.fillStyle = p.col; roundRect(ctx, x + 122, yy + 42, (w - 130) * (next ? Math.min(1, (o.xp - prev) / (next - prev)) : 1), 8, 4); ctx.fill();
  labelText(next ? Math.floor(o.xp) + " / " + next + " XP" : "MAX LEVEL", x + 122, yy + 62, 9, "#c8ccd4", "left", 700);
  ctx.save(); ctx.font = ufont(10, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "left";
  wrapText(p.lore, x + 122, yy + 78, w - 130, 12); ctx.restore();
  yy += 122;
  for (var a = 0; a < PET_ABILITIES.length; a++) {
    var got = lv > a;
    labelText((got ? "✔ " : "Lv " + (a + 1) + "  ") + PET_ABILITIES[a], x + 6, yy + a * 16, 10, got ? "#8ae0b0" : "#8a909c", "left", 700);
  }
  if (petActiveId() !== id) drawMenuButton("Bring " + p.name, x, y + h - 30, w, 26, function () { P.active = id; P.at = Date.now(); profileChanged(); playSfx("card_pick"); }, "rgba(46,110,70,0.95)", "#8ae0b0");
  else labelText(p.name + " comes with you in Campaign and Survival.", x + w / 2, y + h - 12, 10, "#8ae0b0", "center", 700);
}
