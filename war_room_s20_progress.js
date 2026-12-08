// =====================================================================
// WAR ROOM - STEP 20: PROGRESSION
//   * XP: +15% in the campaign, +25% catch-up while you are below the
//     expected rank for the level; Survival ranks are cheaper (+18 per
//     rank instead of +30) and XP grows +10% per wave
//   * Survival: every rank-up offers 3 perk cards ON THE SPOT - the fight
//     slows down while you pick (1 / 2 / 3, click, or controller)
//   * ELITE enemies: crowned, with a modifier (Shielded, Swift, Splitter,
//     Volatile); 1.6x health, 2.5x XP and a guaranteed drop
//   * unlockable fighters: Corsair (8 trophies) and Dragoon (16 trophies)
// =====================================================================

// ---------------------------------------------------------------------
// XP
// ---------------------------------------------------------------------
xpCost = function (r) {
  var step = gameMode === "survival" ? XP3.survivalStep : XP_STEP;
  return XP_BASE + step * r;
};
var roomCurse = null;            // set by Step 21's cursed doors
function catchUpActive() {
  if (gameMode !== "campaign") return false;
  var want = XP3.expectRank[Math.max(0, Math.min(XP3.expectRank.length - 1, level - 1))];
  return rankInfo(xp + levelXp).rank < want;
}
function xpMultNow() {
  if (gameMode === "tutorial" || gameMode === "practice" || gameMode === "range") return 1;
  if (gameMode === "survival") return 1 + XP3.survivalPerWave * Math.max(0, survival.wave - 1);
  var m = XP3.campaignMult;
  if (catchUpActive()) m *= 1 + XP3.catchUp;
  if (roomCurse) m *= XP3.cursedMult;
  return m;
}
var _s20_spawnOrbs = spawnOrbs;
spawnOrbs = function (e) {
  var n0 = orbs.length;
  _s20_spawnOrbs(e);
  var m = xpMultNow();
  for (var i = n0; i < orbs.length; i++) orbs[i].val *= m;
};

// ---------------------------------------------------------------------
// SURVIVAL: perks on the spot at every rank-up
// ---------------------------------------------------------------------
SURVIVAL.upgradeEvery = 99999;           // replaced by instant picks
var survPick = null;                      // { choices, t, hover }
var survRankSeen = 1, survPicksQueued = 0;

function survivalCheckRank() {
  if (gameMode !== "survival" || gameState !== "encounter") return;
  var r = rankInfo(xp + levelXp).rank;
  if (r > survRankSeen) { survPicksQueued += r - survRankSeen; survRankSeen = r; playSfx("rank_up"); }
  if (!survPick && survPicksQueued > 0) {
    var ch = rollPerkChoices();
    if (!ch.length) { survPicksQueued = 0; return; }
    survPick = { choices: ch, t: 0, hover: -1 };
  }
}
function survPickChoose(i) {
  if (!survPick || i < 0 || i >= survPick.choices.length || survPick.t < 6) return;
  var p = survPick.choices[i];
  perkRanks[p.id] = perkRank(p.id) + 1;
  recomputeStats();
  if (p.slot && perkRank(p.id) >= perkMax(p)) awardIf("infused");
  if (p.id === "demolitions") gadgetCapRefresh();
  for (var k in perkRanks) if (perkRanks[k] >= PERK_MAX_RANK) awardIf("maxperk");
  playSfx("card_pick");
  floatText(playerCenterX(), playerCenterY() - 36, p.name + " " + perkRank(p.id), PERK_RARITY[p.rarity || "common"].color, 12);
  survPick = null;
  survPicksQueued--;
}
function survPickRects() {
  var n = survPick.choices.length, cw = 150, ch = 78, gap = 10;
  var x0 = (CANVAS_W - (n * cw + (n - 1) * gap)) / 2, y = CANVAS_H - 44 - ch - 8;
  var out = [];
  for (var i = 0; i < n; i++) out.push({ x: x0 + i * (cw + gap), y: y, w: cw, h: ch });
  return out;
}
function drawSurvPick() {
  if (!survPick) return;
  survPick.t++;
  var rs = survPickRects(), k = Math.min(1, survPick.t / 8);
  ctx.save();
  ctx.fillStyle = "rgba(4,6,10," + (0.35 * k) + ")"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  labelText("RANK UP - PICK A PERK  (1 / 2 / 3)" + (survPicksQueued > 1 ? "   +" + (survPicksQueued - 1) + " more" : ""), CANVAS_W / 2, rs[0].y - 10, 12, "#ffe08a");
  if (mouseActive) {
    survPick.hover = -1;
    for (var m = 0; m < rs.length; m++) if (mouseX >= rs[m].x && mouseX <= rs[m].x + rs[m].w && mouseY >= rs[m].y && mouseY <= rs[m].y + rs[m].h) survPick.hover = m;
  }
  for (var i = 0; i < rs.length; i++) {
    var r = rs[i], p = survPick.choices[i], rar = PERK_RARITY[p.rarity || "common"];
    var hv = survPick.hover === i;
    var yy = r.y + (1 - k) * 30 - (hv ? 4 : 0);
    ctx.globalAlpha = k;
    ctx.fillStyle = "rgba(16,20,30,0.95)"; roundRect(ctx, r.x, yy, r.w, r.h, 10); ctx.fill();
    ctx.strokeStyle = hv ? "#ffffff" : rar.color; ctx.lineWidth = hv ? 2.2 : 1.4; roundRect(ctx, r.x, yy, r.w, r.h, 10); ctx.stroke();
    var ic = perkImg(p.id);
    if (imgReady(ic)) ctx.drawImage(ic, r.x + 8, yy + 8, 34, 34);
    ctx.font = dfont(p.name.length > 13 ? 11 : 12); ctx.fillStyle = "#ffffff"; ctx.textAlign = "left";
    ctx.fillText(p.name.toUpperCase(), r.x + 48, yy + 20);
    labelText(rar.label + "  -  " + (perkRank(p.id) ? "RANK " + (perkRank(p.id) + 1) : "NEW"), r.x + 48, yy + 34, 9, rar.color, "left", 700);
    ctx.font = ufont(10, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "left";
    wrapText(perkBonusText(p.id, perkRank(p.id) + 1), r.x + 10, yy + 56, r.w - 20, 12);
    labelText("[" + (i + 1) + "]", r.x + r.w - 10, yy + 16, 10, "#8a909c", "right");
  }
  ctx.restore();
}

// slow motion while a pick is open: the room advances one tick in four
var _s20_updateEncounterRoom = updateEncounterRoom;
updateEncounterRoom = function () {
  if (survPick && gameMode === "survival" && animClock % 4 !== 0) return;
  _s20_updateEncounterRoom();
  survivalCheckRank();
};
var _s20_updateWeaponsAndBullets = updateWeaponsAndBullets;
updateWeaponsAndBullets = function () {
  if (survPick && gameMode === "survival" && animClock % 4 !== 0) return;
  _s20_updateWeaponsAndBullets();
};
var _s20_startSurvival = startSurvival;
startSurvival = function (fresh) {
  _s20_startSurvival(fresh);
  survPick = null; survPicksQueued = 0; survRankSeen = rankInfo(xp + levelXp).rank;
};

// ---------------------------------------------------------------------
// ELITES
// ---------------------------------------------------------------------
var ELITE_KEYS = ["shielded", "swift", "splitter", "volatile"];
function eliteChance() {
  if (typeof dailyMut === "function" && dailyMut("elites")) return 0.35;
  if (gameMode === "survival") return Math.min(ELITE.max, ELITE.base + ELITE.perWave * survival.wave);
  if (gameMode === "campaign" || gameMode === "daily") return Math.min(ELITE.max, ELITE.base + ELITE.perLevel * (level - 1));
  return 0;
}
var eliteSpawnSuppressed = false;
function makeElite(e, mod) {
  var d = Object.create(e.def);
  e.elite = mod;
  d.xp = (e.def.xp || 0) * ELITE.xp;
  d.orbs = (e.def.orbs || 1) + 1;
  d.drops = [{ type: "gadget", chance: 0.35 }, { type: "health", chance: 0.35 }, { type: "armor", chance: 0.3 }];
  if (mod === "swift") {
    ["speed", "chargeSpeed", "pounceSpeed", "hopSpeed", "swoopSpeed"].forEach(function (k) { if (d[k]) d[k] = e.def[k] * 1.45; });
  }
  e.def = d;
  e.hp = e.maxHp = Math.round(e.maxHp * ELITE.hp);
  if (mod === "shielded") e.shield = e.shieldMax = Math.round(e.maxHp * 0.45);
  if (!makeElite.lastSfx || animClock - makeElite.lastSfx > 60) { playSfx("elite_spawn", { x: e.x, vol: 0.6 }); makeElite.lastSfx = animClock; }
}
var _s20_makeEnemy = makeEnemy;
makeEnemy = function (typeId, x, y) {
  var e = _s20_makeEnemy(typeId, x, y);
  var d = e.def;
  if (!eliteSpawnSuppressed && !d.boss && !d.miniBoss && !d.ship && !e.dummy &&
      (encounterType === "trap" || encounterType === "survival" || encounterType === "warroom") && Math.random() < eliteChance()) {
    makeElite(e, ELITE_KEYS[Math.floor(Math.random() * ELITE_KEYS.length)]);
  }
  return e;
};
var _s20_damageEnemy = damageEnemy;
damageEnemy = function (e, amount, sx, sy, knock) {
  if (e.shield > 0 && !e.dead && e.state !== "spawn") {
    var soak = Math.min(e.shield, amount);
    e.shield -= soak; amount -= soak;
    e.flash = 3;
    addSparks(e.x, e.y - 4, "#7fd0ff", 2);
    if (e.shield <= 0) { addSparks(e.x, e.y, "#bfe8ff", 14); playSfx("plate_break", { x: e.x, vol: 0.5 }); }
    if (amount <= 0) return true;
  }
  return _s20_damageEnemy(e, amount, sx, sy, knock);
};
var _s20_killEnemy = killEnemy;
killEnemy = function (e, noDrop) {
  var was = e.dead;
  _s20_killEnemy(e, noDrop);
  if (was || !e.elite || noDrop) return;
  bumpStat("elites", 1);
  if (e.elite === "splitter") {
    eliteSpawnSuppressed = true;
    for (var k = 0; k < 2; k++) {
      var c = makeEnemy(e.type, e.x + (k ? 14 : -14), e.y + (k ? 6 : -6));
      var cd = Object.create(ENEMY_TYPES[e.type]);
      cd.scale = (ENEMY_TYPES[e.type].scale || 1) * 0.75; cd.xp = (ENEMY_TYPES[e.type].xp || 1) * 0.4; cd.drops = [];
      c.def = cd; c.w = Math.round(c.w * 0.8); c.h = Math.round(c.h * 0.8);
      c.hp = c.maxHp = Math.round(c.maxHp * 0.35);
      c.state = "chase"; c.timer = 0;
    }
    eliteSpawnSuppressed = false;
    addSparks(e.x, e.y, "#8be85c", 16);
  } else if (e.elite === "volatile") {
    addStrike(e.x, e.y, 72, 20, 14, "volatile");
  }
};
// afterimages, shield bubble, crown
var _s20_drawEnemy = drawEnemy;
drawEnemy = function (e) {
  if (e.elite && !e.dead) {
    var col = ELITE.mods[e.elite].color;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(animClock * 0.2);
    ctx.strokeStyle = col; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.h / 2 - 2, e.w * 0.7, e.w * 0.25, 0, 0, TWO_PI); ctx.stroke();
    ctx.restore();
    if (e.elite === "swift" && e.moving) {
      ctx.save(); ctx.globalAlpha = 0.18;
      ctx.translate(-Math.cos(e.face) * 10, -Math.sin(e.face) * 10);
      _s20_drawEnemy(e);
      ctx.restore();
    }
  }
  _s20_drawEnemy(e);
  if (e.elite && !e.dead) {
    if (e.shield > 0) {
      ctx.save(); ctx.globalAlpha = 0.25 + 0.15 * (e.shield / e.shieldMax);
      ctx.fillStyle = "#7fd0ff"; ctx.beginPath(); ctx.arc(e.x, e.y, e.w * 0.8, 0, TWO_PI); ctx.fill();
      ctx.globalAlpha = 0.8; ctx.strokeStyle = "#bfe8ff"; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    }
    var cr = gadgetImg("fx3/crown.png");
    if (imgReady(cr)) ctx.drawImage(cr, e.x - 9, e.y - e.h / 2 - 44 + Math.sin(animClock * 0.15) * 1.5, 18, 14);
  }
};

// ---------------------------------------------------------------------
// FIGHTER UNLOCKS
// ---------------------------------------------------------------------
function charUnlocked(id) {
  var c = null;
  for (var i = 0; i < CHARACTERS.length; i++) if (CHARACTERS[i].id === id) c = CHARACTERS[i];
  if (!c || !c.unlock) return true;
  return (typeof trophyCount === "function" ? trophyCount() : 0) >= c.unlock.trophies;
}
var unlockBanner = null, unlockedSeen = {};
function checkUnlocks(silent) {
  for (var i = 0; i < CHARACTERS.length; i++) {
    var c = CHARACTERS[i];
    if (!c.unlock || unlockedSeen[c.id]) continue;
    if (charUnlocked(c.id)) {
      unlockedSeen[c.id] = 1;
      if (!silent) { unlockBanner = { id: c.id, t: 0 }; playSfx("unlock_fighter"); }
    }
  }
}
var _s20_selectCharacter = selectCharacter;
selectCharacter = function (id) {
  if (!charUnlocked(id)) { playSfx("ui_error"); return; }
  _s20_selectCharacter(id);
};
var _s20_awardTrophy = awardTrophy;
awardTrophy = function (id, silent) { var r = _s20_awardTrophy(id, silent); if (r) checkUnlocks(false); return r; };
PRE_FRAME.push(function () {
  if (!charUnlocked(settings.character)) { settings.character = "soldier"; recomputeStats(); }
  if (animClock === 5) checkUnlocks(true);
});
POST_FRAME.push(function () {
  if (!unlockBanner) return;
  var b = unlockBanner;
  b.t++;
  if (b.t > 150) { unlockBanner = null; return; }
  var k = Math.min(1, b.t / 12, (150 - b.t) / 12), c = null;
  for (var i = 0; i < CHARACTERS.length; i++) if (CHARACTERS[i].id === b.id) c = CHARACTERS[i];
  ctx.save();
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.globalAlpha = k;
  var w = 260, h = 64, x = CANVAS_W / 2 - w / 2, y = 54;
  ctx.fillStyle = "rgba(14,16,22,0.95)"; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = "#f2c94c"; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  drawHero(b.id, "blade", "idle", 2, x + 34, y + 34, 1.3, 0);
  labelText("NEW FIGHTER UNLOCKED", x + 70, y + 24, 10, "#f2c94c", "left", 700);
  ctx.font = dfont(18, "menu"); ctx.fillStyle = "#ffffff"; ctx.textAlign = "left";
  ctx.fillText(c ? c.name.toUpperCase() : b.id, x + 70, y + 46);
  ctx.restore();
});

// fighters page: fits 8 cards, shows locks
drawFightersPage = function () {
  titleText("CHOOSE YOUR FIGHTER", CANVAS_W / 2, 34, 26, { blur: 12 });
  drawBackButton();
  var n = CHARACTERS.length, gap = 6, cardW = Math.min(94, Math.floor((CANVAS_W - 32 - (n - 1) * gap) / n)), cardH = 108, y = 50;
  var startX = (CANVAS_W - (n * cardW + (n - 1) * gap)) / 2;
  for (var i = 0; i < n; i++) {
    var c = CHARACTERS[i], x = startX + i * (cardW + gap), open = charUnlocked(c.id);
    var selected = settings.character === c.id;
    var hover = hotspot(x, y, cardW, cardH, "fcard|" + c.id, "card_hover") && !paused;
    var st = btnAnim["fc" + c.id] || (btnAnim["fc" + c.id] = { h: 0 });
    st.h += ((hover ? 1 : 0) - st.h) * 0.3;
    var lift = st.h * 6 + (selected ? 2 : 0);
    ctx.save();
    if (paused && !selected) ctx.globalAlpha = 0.4;
    ctx.translate(0, -lift);
    ctx.shadowColor = selected ? "#f2c94c" : "rgba(160,200,255,0.7)"; ctx.shadowBlur = selected ? 16 : 14 * st.h;
    var g = ctx.createLinearGradient(0, y, 0, y + cardH);
    g.addColorStop(0, selected ? "rgba(80,66,24,0.95)" : open ? "rgba(34,38,52,0.95)" : "rgba(24,24,30,0.95)");
    g.addColorStop(1, "rgba(10,12,18,0.95)");
    ctx.fillStyle = g; roundRect(ctx, x, y, cardW, cardH, 10); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = selected ? "#f2c94c" : hover ? "#ffffff" : "#3a3f4d"; ctx.lineWidth = selected ? 2.5 : 1.5;
    roundRect(ctx, x, y, cardW, cardH, 10); ctx.stroke();
    platformGlow(x + cardW / 2, y + 74, cardW * 0.36, selected ? "rgba(242,201,76,0.45)" : "rgba(120,160,255," + (0.15 + 0.3 * st.h) + ")");
    if (!open) { try { ctx.filter = "brightness(0.15)"; } catch (err) {} }
    drawHero(c.id, "blade", hover && open ? "walk" : "idle", selected ? 1 : 2, x + cardW / 2, y + 46, cardW < 80 ? 1.35 : 1.6, 0);
    try { ctx.filter = "none"; } catch (err2) {}
    if (!open) {
      ctx.fillStyle = "#9aa0ac"; ctx.strokeStyle = "#9aa0ac"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x + cardW / 2, y + 38, 7, Math.PI, 0); ctx.stroke(); ctx.fillRect(x + cardW / 2 - 10, y + 38, 20, 15);
      labelText(c.unlock.trophies + " TROPHIES", x + cardW / 2, y + 72, 9, "#e0a060", "center", 700);
    }
    var fs = 13;
    ctx.font = dfont(fs, "menu");
    while (fs > 8 && ctx.measureText(c.name.toUpperCase()).width > cardW - 8) { fs -= 0.5; ctx.font = dfont(fs, "menu"); }
    ctx.textAlign = "center"; ctx.fillStyle = selected ? "#f2c94c" : open ? "#e8e8ee" : "#6b7280";
    ctx.fillText(c.name.toUpperCase(), x + cardW / 2, y + cardH - 9);
    ctx.restore();
    if (!paused) (function (id) { menuButtons.push({ x: x, y: y, w: cardW, h: cardH, key: "fcard|" + id, onClick: function () { selectCharacter(id); } }); })(c.id);
  }
  if (paused) labelText("Fighter is locked during a run. Quit to the main menu to switch.", CANVAS_W / 2, 172, 12, "#e0a060");
  var ch = currentCharacter();
  drawPanel(16, 178, 268, 290, 12);
  platformGlow(150, 296, 70, "rgba(242,201,76,0.35)");
  var dir2 = mouseActive ? angleToDir(Math.atan2(mouseY - 250, mouseX - 150)) : 2;
  if (animClock - fighterFx.slashAt < 8) drawHero(ch.id, "blade", "slash", dir2, 150, 250, 2.5, fighterFx.slashAt);
  else drawHero(ch.id, "blade", "idle", dir2, 150, 250, 2.5, 0);
  titleText(ch.name.toUpperCase(), 150, 336, 24, { theme: "menu", blur: 10 });
  labelText(ch.role.toUpperCase(), 150, 352, 12, "#56ccf2");
  ctx.save(); ctx.font = ufont(12, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "center";
  wrapText(ch.blurb, 150, 370, 240, 14); ctx.restore();
  var wi = [["blade", ch.blade, "melee"], ["gun", ch.gun, "ranged"]];
  for (var k = 0; k < 2; k++) {
    var wy = 404 + k * 24;
    var ic = charImg(wi[k][0], ch.id);
    if (imgReady(ic)) ctx.drawImage(ic, 32, wy - 4, 22, 22);
    labelText(wi[k][1], 62, wy + 12, 13, "#f0f0f0", "left");
    labelText(wi[k][2], 268, wy + 12, 11, "#8a909c", "right", 600);
  }
  var sig = SIGS[ch.id];
  if (sig) labelText("SIGNATURE [E]: " + sig.name, 150, 460, 11, "#8ae0b0");
  drawPanel(292, 178, 332, 290, 12);
  labelText("STATS  (centre line = average fighter)", 306, 198, 11, "#9aa0ac", "left");
  for (var r = 0; r < STAT_ROWS.length; r++) {
    var row = STAT_ROWS[r], d = statDisplay(row, ch.mods), ry = 210 + r * 21;
    var cur = fighterFx.barFrac[row.k] === undefined ? d.frac : fighterFx.barFrac[row.k];
    cur += (d.frac - cur) * 0.25;
    fighterFx.barFrac[row.k] = cur;
    labelText(row.label, 306, ry + 10, 12, "#c8ccd4", "left", 600);
    var bx = 410, bw = 156;
    ctx.fillStyle = "rgba(255,255,255,0.07)"; roundRect(ctx, bx, ry + 1, bw, 9, 4); ctx.fill();
    var col = d.frac > 0.52 ? "#4fbf7f" : d.frac < 0.48 ? "#d86060" : "#7a808c";
    ctx.fillStyle = col; roundRect(ctx, bx, ry + 1, Math.max(6, bw * cur), 9, 4); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.fillRect(bx + bw / 2 - 1, ry - 1, 2, 13);
    labelText(d.text, 616, ry + 10, 12, col, "right");
  }
};

// input for instant picks
document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && (event.target.tagName === "INPUT" || event.target.tagName === "BUTTON")) return;
    if (survPick && gameState === "encounter" && !event.repeat) {
      var c = event.code;
      if (c === "Digit1" || c === "Numpad1") { survPickChoose(0); return; }
      if (c === "Digit2" || c === "Numpad2") { survPickChoose(1); return; }
      if (c === "Digit3" || c === "Numpad3") { survPickChoose(2); return; }
    }
    prevDown(event);
  };
  canvas.addEventListener("mousedown", function (evt) {
    if (!survPick || gameState !== "encounter" || survPick.hover < 0) return;
    survPickChoose(survPick.hover);
    evt.stopImmediatePropagation && evt.stopImmediatePropagation();
  }, true);
});
var _gpPick = { prev: [] };
PRE_FRAME.push(function () {
  if (!survPick || typeof readPad !== "function") return;
  var g = readPad();
  if (!g) return;
  [[14, -1], [15, 1]].forEach(function (b) {
    var dn = btnDown(g, b[0]);
    if (dn && !_gpPick.prev[b[0]]) survPick.hover = Math.max(0, Math.min(survPick.choices.length - 1, (survPick.hover < 0 ? 1 : survPick.hover) + b[1]));
    _gpPick.prev[b[0]] = dn;
  });
  var a = btnDown(g, 0);
  if (a && !_gpPick.prev[0]) survPickChoose(survPick.hover < 0 ? 1 : survPick.hover);
  _gpPick.prev[0] = a;
});
POST_FRAME.unshift(function () {
  if (survPick && gameState === "encounter") { ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0); drawSurvPick(); }
});
