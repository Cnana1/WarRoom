// =====================================================================
// WAR ROOM - STEP 33: MINIGAMES
//   * CHALLENGE ROOMS: some Power-Up doors lead to a pedestal instead of
//     altars.  Press F (A) at it to play: Shell Game, Rune Memory, Quick
//     Draw or Orb Rush.  Win = a free perk card + XP, lose = a little XP.
//     Attacking is allowed only where the game needs it (Quick Draw).
//   * MINIGAME MODE (Training > Minigames): all six minigames - Lockpick,
//     Target Range and the four challenges - for a high score.
// =====================================================================

var mg = null;          // the running minigame
var challenge = null;   // { game, x, y, state: "ready" | "playing" | "done" }

// ---------------------------------------------------------------------
// door roll: a challenge hides behind some Power-Up doors
// ---------------------------------------------------------------------
var _s33_setupDoors = setupDoors;
setupDoors = function (typesPool, doShuffle) {
  _s33_setupDoors(typesPool, doShuffle);
  for (var i = 0; i < doorSlots.length; i++) {
    var d = doorSlots[i];
    d.challenge = null;
    if (d.type === "powerup" && !d.treasure && !d.mimic && eventsAllowed() && level >= CHALLENGE.fromLevel && Math.random() < CHALLENGE.chance)
      d.challenge = CHALLENGE.games[Math.floor(Math.random() * CHALLENGE.games.length)];
  }
};
var _s33_startEncounter = startEncounter;
startEncounter = function (type) {
  var d = chosenDoor;
  mg = null; challenge = null;
  _s33_startEncounter(type);
  if (d && d.challenge && type === "powerup" && gameState === "encounter") {
    altars = [];
    var spots = altarSpots(), s = spots[Math.floor(spots.length / 2)] || [CANVAS_W / 2, 300];
    challenge = { game: d.challenge, x: s[0], y: s[1], state: "ready", t: 0 };
    if (typeof showTitleCard === "function") showTitleCard("CHALLENGE ROOM", MINIGAMES[d.challenge].name.toUpperCase(), themeId());
  }
};
var _s33_objectiveText = objectiveText;
objectiveText = function () {
  if (gameState === "encounter" && challenge && challenge.state === "ready") return "CHALLENGE ROOM  -  " + MINIGAMES[challenge.game].name.toUpperCase() + "  -  PRESS " + interactKeyLabel() + " AT THE PEDESTAL";
  if (gameState === "encounter" && mg) return (mg.arcade ? "MINIGAMES" : "CHALLENGE") + "  -  " + MINIGAMES[mg.game].name.toUpperCase();
  return _s33_objectiveText.apply(this, arguments);
};
function pedestalNear() { return challenge && challenge.state === "ready" && Math.hypot(playerCenterX() - challenge.x, playerCenterY() - challenge.y) < 50; }
var _s33_interactTarget = interactTarget;
interactTarget = function () {
  if (mg && mg.freeze && gameState === "encounter") return { label: "Confirm", act: mgConfirm };
  var t = _s33_interactTarget();
  if (t) return t;
  if (gameState === "encounter" && pedestalNear()) return { label: "Play " + MINIGAMES[challenge.game].name, act: function () { startMinigame(challenge.game, false); challenge.state = "playing"; }, x: challenge.x, y: challenge.y - 40 };
  return null;
};

// ---------------------------------------------------------------------
// engine
// ---------------------------------------------------------------------
function startMinigame(game, arcade) {
  mg = { game: game, arcade: !!arcade, t: 0, phase: "intro", score: 0, wins: 0, losses: 0, round: 0, done: false, endT: 0, msg: "", msgT: 0, freeze: game !== "orbrush" };
  playSfx("daily_start", { vol: 0.6 });
  MG_GAMES[game].start(mg);
}
function mgFinish(win, score) {
  if (!mg || mg.done) return;
  mg.done = true; mg.win = !!win; mg.final = score; mg.endT = 0;
  playSfx(win ? "chest_open" : "lock_fail");
  if (mg.arcade) {
    var key = "mgBest_" + mg.game, prev = profile.stats[key] || 0;
    mg.newBest = score > prev;
    if (mg.newBest) { profile.stats[key] = score; profileChanged(); }
  } else if (win) {
    bumpStat("mgWins", 1);
    profile.stats["mgWon_" + mg.game] = 1;
    if (CHALLENGE.games.every(function (g) { return profile.stats["mgWon_" + g]; })) awardIf("arcade");
    profileChanged();
  }
}
function mgClose() {
  var m = mg;
  mg = null;
  if (!m) return;
  if (m.arcade) { goExitReady(); return; }
  if (challenge) challenge.state = "done";
  var xpTotal = (m.win ? 60 + 20 * level : 15 + 5 * level) * levelXpMult(), cx = challenge ? challenge.x : playerCenterX(), cy = challenge ? challenge.y : playerCenterY();
  for (var i = 0; i < (m.win ? 10 : 4); i++) {
    var a = Math.random() * TWO_PI, sp = 2 + Math.random() * 3;
    orbs.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, val: xpTotal / (m.win ? 10 : 4) * xpMultNow(), ttl: 400, age: 0, vac: true });
  }
  if (m.win) openUpgrade(1, function () { gameState = "encounter"; clearPointerInput(); goExitReady(); });
  else goExitReady();
}
PRE_FRAME.push(function () {
  if (challenge) challenge.t++;
  if (!mg || gameState !== "encounter" || paused) return;
  mg.t++;
  if (mg.msgT > 0) mg.msgT--;
  if (mg.done) { if (++mg.endT > 50) mgClose(); return; }
  MG_GAMES[mg.game].update(mg);
});
function mgSay(text, ticks) { mg.msg = text; mg.msgT = ticks || 30; }

// input routing
function mgConfirm() { if (mg && !mg.done && MG_GAMES[mg.game].confirm) MG_GAMES[mg.game].confirm(mg); }
function mgDir(i) { if (mg && !mg.done && MG_GAMES[mg.game].dir) MG_GAMES[mg.game].dir(mg, i); }
function mgAttack() { if (!mg || mg.done) return; var G = MG_GAMES[mg.game]; if (G.attack) G.attack(mg); else if (G.click && G.click(mg, mouseX, mouseY)) {} else if (G.confirm) G.confirm(mg); }
var _s33_useWeapon = useWeapon;
useWeapon = function () {
  if (mg && mg.freeze && gameState === "encounter") { mgAttack(); return; }
  return _s33_useWeapon.apply(this, arguments);
};
var _s33_movePlayer = movePlayer;
movePlayer = function () {
  if (mg && mg.freeze && gameState === "encounter") { playerMoving = false; return; }
  return _s33_movePlayer.apply(this, arguments);
};
if (typeof emoteAllowed === "function") {
  var _s33_emoteAllowed = emoteAllowed;
  emoteAllowed = function () { if (mg && mg.freeze) return false; return _s33_emoteAllowed(); };
}
var MG_KEYDIR = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
document.addEventListener("DOMContentLoaded", function () {
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (mg && mg.freeze && gameState === "encounter" && !paused && !(event.target && event.target.tagName === "INPUT")) {
      var c = event.code;
      if (MG_KEYDIR[c] !== undefined) { if (!event.repeat) mgDir(MG_KEYDIR[c]); if (event.preventDefault) event.preventDefault(); return; }
      if (/^Digit[1-3]$/.test(c) || /^Numpad[1-3]$/.test(c)) { if (MG_GAMES[mg.game].pick && !event.repeat) MG_GAMES[mg.game].pick(mg, parseInt(c.slice(-1), 10) - 1); return; }
      if (c === "Enter" || c === "NumpadEnter") { if (!event.repeat) mgConfirm(); return; }
    }
    prev(event);
  };
});
var _s33_padDir = -1, _s33_pollPad = pollPad;
pollPad = function () {
  _s33_pollPad();
  if (!(mg && mg.freeze && gameState === "encounter")) { _s33_padDir = -1; return; }
  var g = typeof readPad === "function" ? readPad() : null;
  if (!g) return;
  var ax = g.axes[0] || 0, ay = g.axes[1] || 0, d = -1;
  if (btnDown(g, 12) || ay < -0.6) d = 0; else if (btnDown(g, 15) || ax > 0.6) d = 1; else if (btnDown(g, 13) || ay > 0.6) d = 2; else if (btnDown(g, 14) || ax < -0.6) d = 3;
  if (d >= 0 && d !== _s33_padDir) mgDir(d);
  _s33_padDir = d;
  padKeys.left = padKeys.right = padKeys.up = padKeys.down = false;
};

// ---------------------------------------------------------------------
// the games
// ---------------------------------------------------------------------
var MGP = { x: CANVAS_W / 2 - 190, y: 132, w: 380, h: 236 };     // the overlay panel
function mgPanelCenter() { return { x: MGP.x + MGP.w / 2, y: MGP.y + MGP.h / 2 + 10 }; }
function mgImg(n) { return imgCached("minigames/" + n + ".png"); }

var MG_GAMES = {};
// ---- SHELL GAME -------------------------------------------------------
MG_GAMES.shells = {
  start: function (m) { m.cupAt = [0, 1, 2]; m.gem = 1; m.sel = 1; m.need = m.arcade ? 99 : 2; this.newRound(m); },
  newRound: function (m) {
    m.phase = "show"; m.pt = 0; m.gem = Math.floor(Math.random() * 3); m.swaps = []; m.sw = null; m.sel = 1; m.lift = 1;
    var hard = m.arcade ? m.score : level - 1;
    m.nSwaps = 4 + Math.min(10, hard); m.dur = Math.max(6, 15 - hard);
  },
  update: function (m) {
    m.pt++;
    if (m.phase === "show") { m.lift = 1; if (m.pt > 34) { m.phase = "lower"; m.pt = 0; } }
    else if (m.phase === "lower") { m.lift = Math.max(0, 1 - m.pt / 8); if (m.pt >= 8) { m.phase = "shuffle"; m.pt = 0; m.left = m.nSwaps; } }
    else if (m.phase === "shuffle") {
      if (!m.sw) {
        if (m.left <= 0) { m.phase = "pick"; m.pt = 0; return; }
        var a = Math.floor(Math.random() * 3), b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
        m.sw = { a: a, b: b, t: 0 }; m.left--;
        playSfx("ui_hover", { vol: 0.35, rate: 0.8 + Math.random() * 0.4, gap: 0 });
      } else if (++m.sw.t >= m.dur) {
        var ca = m.cupAt[m.sw.a]; m.cupAt[m.sw.a] = m.cupAt[m.sw.b]; m.cupAt[m.sw.b] = ca;
        m.sw = null;
      }
    } else if (m.phase === "reveal") {
      m.lift = Math.min(1, m.pt / 6);
      if (m.pt > 34) {
        if (m.arcade) { if (m.lastOk) this.newRound(m); else mgFinish(m.score > 0, m.score); }
        else if (m.wins >= m.need) mgFinish(true, m.wins);
        else if (m.losses >= 2) mgFinish(false, m.wins);
        else this.newRound(m);
      }
    }
  },
  // where cup c is drawn (slot positions animate during a swap)
  cupPos: function (m, cup) {
    var c = mgPanelCenter(), slot = m.cupAt.indexOf(cup), x = c.x + (slot - 1) * 104, y = c.y + 20;
    if (m.sw && (slot === m.sw.a || slot === m.sw.b)) {
      var u = m.sw.t / m.dur, other = slot === m.sw.a ? m.sw.b : m.sw.a, ox = c.x + (other - 1) * 104;
      x = x + (ox - x) * (0.5 - 0.5 * Math.cos(u * Math.PI));
      y += Math.sin(u * Math.PI) * 24 * (slot === m.sw.a ? -1 : 1);
    }
    return { x: x, y: y, slot: slot };
  },
  pick: function (m, slot) {
    if (m.phase !== "pick") return;
    m.sel = slot;
    var cup = m.cupAt[slot], ok = cup === m.gem;
    m.picked = slot; m.lastOk = ok; m.phase = "reveal"; m.pt = 0;
    if (ok) { m.wins++; m.score++; mgSay("FOUND IT!", 30); playSfx("coin"); } else { m.losses++; mgSay("EMPTY", 30); playSfx("lock_fail"); }
  },
  dir: function (m, d) { if (m.phase === "pick") { if (d === 1) m.sel = Math.min(2, m.sel + 1); if (d === 3) m.sel = Math.max(0, m.sel - 1); playSfx("ui_hover", { gap: 30 }); } },
  confirm: function (m) { this.pick(m, m.sel); },
  click: function (m, x, y) {
    if (m.phase !== "pick") return false;
    for (var s = 0; s < 3; s++) { var p = this.cupPos(m, m.cupAt[s]); if (Math.abs(x - p.x) < 36 && Math.abs(y - p.y) < 44) { this.pick(m, s); return true; } }
    return false;
  },
  draw: function (m) {
    var c = mgPanelCenter();
    if (m.phase === "pick" && mouseActive) for (var s = 0; s < 3; s++) { var hp = this.cupPos(m, m.cupAt[s]); if (Math.abs(mouseX - hp.x) < 36 && Math.abs(mouseY - hp.y) < 44) m.sel = s; }
    for (var cup = 0; cup < 3; cup++) {
      var p = this.cupPos(m, cup), lift = (m.phase === "show" || m.phase === "lower" || (m.phase === "reveal" && (p.slot === m.picked || cup === m.gem))) ? m.lift : 0;
      ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(p.x, p.y + 30, 30, 7, 0, 0, TWO_PI); ctx.fill();
      if (cup === m.gem && lift > 0) { var gi = mgImg("gem"); if (imgReady(gi)) ctx.drawImage(gi, p.x - 13, p.y + 6, 26, 26); }
      var ci = mgImg("cup"), sel = m.phase === "pick" && p.slot === m.sel;
      if (imgReady(ci)) ctx.drawImage(ci, p.x - 34, p.y - 42 - lift * 34, 68, 68);
      if (sel) { ctx.strokeStyle = "#ffd35a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y + 30, 36, 9, 0, 0, TWO_PI); ctx.stroke(); }
      labelText(String(p.slot + 1), p.x, p.y + 52, 10, sel ? "#ffd35a" : "#8a909c", "center", 800);
    }
    var sub = m.phase === "show" ? "Watch the gem..." : m.phase === "shuffle" || m.phase === "lower" ? "Keep your eye on it..." : m.phase === "pick" ? "Which cup? (1-3, arrows + F, or click)" : "";
    labelText(sub, c.x, MGP.y + 42, 11, "#c8ccd4", "center", 700);
    labelText(m.arcade ? "STREAK " + m.score : "FOUND " + m.wins + " / " + m.need + "   MISSES " + m.losses + " / 2", c.x, MGP.y + MGP.h - 12, 10, "#ffd35a", "center", 800);
  }
};
// ---- RUNE MEMORY -------------------------------------------------------
var RUNE_POS = [[0, -58], [74, 0], [0, 58], [-74, 0]];
MG_GAMES.runes = {
  start: function (m) { m.len = m.arcade ? 3 : CHALLENGE.runesLen[clampLevel() - 1]; this.newSeq(m); },
  newSeq: function (m) {
    m.seq = []; for (var i = 0; i < m.len; i++) m.seq.push(Math.floor(Math.random() * 4));
    m.phase = "show"; m.pt = -12; m.idx = 0; m.lit = -1; m.litT = 0;
    m.step = Math.max(9, 16 - (m.arcade ? m.len - 3 : level - 1));
  },
  update: function (m) {
    m.pt++;
    if (m.litT > 0 && --m.litT === 0) m.lit = -1;
    if (m.phase === "show" && m.pt >= 0) {
      var k = Math.floor(m.pt / (m.step + 5)), within = m.pt % (m.step + 5);
      if (k >= m.seq.length) { m.phase = "input"; m.idx = 0; m.lit = -1; return; }
      m.lit = within < m.step ? m.seq[k] : -1;
      if (within === 0) playSfx("lock_tick", { rate: 0.8 + m.seq[k] * 0.15, vol: 0.6, gap: 0 });
    }
    if (m.phase === "next" && m.pt > 24) { if (m.arcade) { m.len++; this.newSeq(m); } else mgFinish(true, m.len); }
  },
  dir: function (m, d) {
    if (m.phase !== "input") return;
    m.lit = d; m.litT = 8;
    if (m.seq[m.idx] === d) {
      playSfx("lock_set", { rate: 0.8 + d * 0.15, gap: 0 });
      if (++m.idx >= m.seq.length) { m.score = Math.max(m.score, m.len); m.phase = "next"; m.pt = 0; mgSay("PERFECT", 24); }
    } else { mgSay("WRONG RUNE", 30); mgFinish(m.arcade ? m.score > 0 : false, m.arcade ? m.score : m.idx); }
  },
  click: function (m, x, y) {
    var c = mgPanelCenter();
    for (var i = 0; i < 4; i++) if (Math.abs(x - (c.x + RUNE_POS[i][0])) < 28 && Math.abs(y - (c.y + RUNE_POS[i][1])) < 28) { this.dir(m, i); return true; }
    return false;
  },
  confirm: function () {},
  draw: function (m) {
    var c = mgPanelCenter();
    for (var i = 0; i < 4; i++) {
      var x = c.x + RUNE_POS[i][0], y = c.y + RUNE_POS[i][1], on = m.lit === i, img = mgImg("rune_" + i);
      ctx.save(); ctx.globalAlpha = on ? 1 : 0.4;
      if (on) { ctx.shadowColor = ["#ff785a", "#6ed278", "#6eaaff", "#ffd35a"][i]; ctx.shadowBlur = 22; }
      if (imgReady(img)) ctx.drawImage(img, x - 26 * (on ? 1.12 : 1), y - 26 * (on ? 1.12 : 1), 52 * (on ? 1.12 : 1), 52 * (on ? 1.12 : 1));
      ctx.restore();
    }
    labelText(["↑", "→", "↓", "←"].join("  "), c.x, c.y + 4, 10, "rgba(200,204,212,0.5)", "center", 800);
    var sub = m.phase === "show" ? "Watch the order..." : m.phase === "input" ? "Repeat it: arrows / WASD / D-pad, or click (" + m.idx + " / " + m.seq.length + ")" : "";
    labelText(sub, c.x, MGP.y + 42, 11, "#c8ccd4", "center", 700);
    labelText(m.arcade ? "BEST LENGTH " + m.score : "LENGTH " + m.len, c.x, MGP.y + MGP.h - 12, 10, "#ffd35a", "center", 800);
  }
};
// ---- QUICK DRAW -------------------------------------------------------
MG_GAMES.quickdraw = {
  start: function (m) { m.rounds = m.arcade ? 5 : CHALLENGE.drawRounds; m.need = 2; m.times = []; m.window = m.arcade ? 2000 : Math.max(420, 680 - 25 * level); this.newRound(m); },
  newRound: function (m) { m.phase = "wait"; m.pt = 0; m.waitFor = 24 + Math.floor(Math.random() * 60); m.t0 = 0; },
  update: function (m) {
    m.pt++;
    if (m.phase === "wait" && m.pt >= m.waitFor) { m.phase = "draw"; m.t0 = sndNow(); m.pt = 0; playSfx("gun_soldier", { vol: 0.5, rate: 1.4 }); }
    else if (m.phase === "draw" && sndNow() - m.t0 > m.window) this.result(m, false, "TOO SLOW");
    else if (m.phase === "after" && m.pt > 26) {
      m.round++;
      if (m.arcade) { if (m.round >= m.rounds) { var ok = m.times.filter(function (t) { return t > 0; }); var avg = ok.length ? ok.reduce(function (a, b) { return a + b; }, 0) / ok.length : 1000; mgFinish(ok.length > 0, ok.length ? Math.max(1, Math.round(1000 - avg)) : 0); } else this.newRound(m); }
      else if (m.wins >= m.need) mgFinish(true, m.wins);
      else if (m.round - m.wins > m.rounds - m.need) mgFinish(false, m.wins);
      else this.newRound(m);
    }
  },
  result: function (m, ok, txt) { m.phase = "after"; m.pt = 0; if (ok) m.wins++; mgSay(txt, 26); },
  attack: function (m) {
    if (m.phase === "wait") { m.times.push(0); this.result(m, false, "TOO EARLY!"); playSfx("lock_fail"); return; }
    if (m.phase !== "draw") return;
    var ms = Math.round(sndNow() - m.t0);
    m.times.push(ms); m.last = ms;
    playSfx("target_hit", { vol: 0.8 });
    this.result(m, ms <= m.window, ms + " ms");
  },
  confirm: function (m) { this.attack(m); },
  draw: function (m) {
    var c = mgPanelCenter();
    if (m.phase === "draw" || (m.phase === "after" && m.last && m.times[m.times.length - 1] > 0)) {
      var ti = mgImg("target"), s = m.phase === "draw" ? 92 : 80;
      if (imgReady(ti)) ctx.drawImage(ti, c.x - s / 2, c.y - s / 2 - 6, s, s);
      if (m.phase === "draw") labelText("DRAW!", c.x, c.y + 66, 22, "#ff6b5b", "center", 900);
    } else if (m.phase === "wait") {
      labelText("Steady...", c.x, c.y, 18, "#c8ccd4", "center", 800);
      labelText("attack the moment DRAW! appears", c.x, c.y + 22, 11, "#8a909c", "center", 700);
    }
    labelText("Space / click / RT to fire" + (m.arcade ? "" : "   -   win " + m.need + " of " + m.rounds), c.x, MGP.y + 42, 11, "#c8ccd4", "center", 700);
    var t = m.times.map(function (x) { return x > 0 ? x + "ms" : "x"; }).join("  ");
    labelText((m.arcade ? "ROUND " + Math.min(m.rounds, m.round + 1) + " / " + m.rounds : "WINS " + m.wins) + (t ? "    " + t : ""), c.x, MGP.y + MGP.h - 12, 10, "#ffd35a", "center", 800);
  }
};
// ---- LOCKPICK (Minigame mode; the treasure-room version lives in Step 21) --
MG_GAMES.lockpick = {
  start: function (m) { m.pos = 0; m.dirn = 1; m.speed = 0.02; m.zone = 0.3 + Math.random() * 0.4; m.zoneW = 0.16; m.flash = 0; m.shake = 0; m.phase = "play"; },
  update: function (m) {
    m.pos += m.dirn * m.speed;
    if (m.pos >= 1) { m.pos = 1; m.dirn = -1; } if (m.pos <= 0) { m.pos = 0; m.dirn = 1; }
    if (m.flash > 0) m.flash--; if (m.shake > 0) m.shake--;
  },
  confirm: function (m) {
    if (Math.abs(m.pos - m.zone) <= m.zoneW / 2) {
      m.score++; m.flash = 10; playSfx("lock_set");
      m.zone = 0.12 + Math.random() * 0.76; m.zoneW = Math.max(0.06, m.zoneW - 0.01); m.speed = Math.min(0.06, m.speed + 0.003);
    } else { m.shake = 10; mgSay("SNAP!", 30); mgFinish(m.score > 0, m.score); }
  },
  dir: function () {},
  draw: function (m) {
    var c = mgPanelCenter(), bx = c.x - 150 + (m.shake ? (Math.random() - 0.5) * 6 : 0), by = c.y - 6, bw = 300;
    ctx.fillStyle = "rgba(255,255,255,0.1)"; roundRect(ctx, bx, by, bw, 18, 9); ctx.fill();
    ctx.fillStyle = m.flash ? "#ffffff" : "rgba(255,211,90,0.85)"; roundRect(ctx, bx + bw * (m.zone - m.zoneW / 2), by, bw * m.zoneW, 18, 6); ctx.fill();
    ctx.fillStyle = "#e8eef4"; ctx.fillRect(bx + bw * m.pos - 2, by - 8, 4, 34);
    labelText("Press " + interactKeyLabel() + " / Space in the bright zone. One miss and the pick snaps.", c.x, MGP.y + 42, 11, "#c8ccd4", "center", 700);
    labelText("PINS " + m.score, c.x, MGP.y + MGP.h - 12, 11, "#ffd35a", "center", 800);
  }
};
// ---- ORB RUSH (you move; not an overlay) -------------------------------
MG_GAMES.orbrush = {
  start: function (m) {
    m.left = m.arcade ? 400 : CHALLENGE.orbTime; m.goal = m.arcade ? 0 : CHALLENGE.orbGoal[clampLevel() - 1]; m.items = []; m.sparks = []; m.spawnT = 0; m.sparkT = 60; m.phase = "play";
    mgSay("GO!", 20);
  },
  spot: function () {
    var a = currentArena || {}, pool = [].concat(a.itemSpots || [], a.keySpots || [], a.spawns || []);
    for (var k = 0; k < 12; k++) {
      var s = pool.length ? pool[Math.floor(Math.random() * pool.length)] : [320, 300];
      var x = Math.max(30, Math.min(CANVAS_W - 30, s[0] + (Math.random() - 0.5) * 80)), y = Math.max(150, Math.min(CANVAS_H - 40, s[1] + (Math.random() - 0.5) * 60));
      if (Math.hypot(x - playerCenterX(), y - playerCenterY()) > 60) return [x, y];
    }
    return [320, 300];
  },
  update: function (m) {
    m.left--;
    if (--m.spawnT <= 0 && m.items.length < 5) { var s = this.spot(); m.items.push({ x: s[0], y: s[1], t: 0, life: 110 }); m.spawnT = 11; }
    if ((level >= 2 || m.arcade) && --m.sparkT <= 0) { var q = this.spot(), a = Math.random() * TWO_PI; m.sparks.push({ x: q[0], y: q[1], vx: Math.cos(a) * 1.2, vy: Math.sin(a) * 1.2, t: 0 }); m.sparkT = m.arcade ? 30 : 46; }
    var px = playerCenterX(), py = playerCenterY();
    for (var i = m.items.length - 1; i >= 0; i--) {
      var it = m.items[i]; it.t++;
      if (Math.hypot(it.x - px, it.y - py) < 22) { m.score++; m.items.splice(i, 1); addSparks(it.x, it.y, "#9be5ff", 8); playSfx("coin", { vol: 0.5, rate: 1 + m.score * 0.01, gap: 0 }); continue; }
      if (it.t > it.life) m.items.splice(i, 1);
    }
    for (var j = m.sparks.length - 1; j >= 0; j--) {
      var sp = m.sparks[j]; sp.t++; sp.x += sp.vx; sp.y += sp.vy;
      if (Math.hypot(sp.x - px, sp.y - py) < 18) { m.score = Math.max(0, m.score - 2); m.sparks.splice(j, 1); addSparks(sp.x, sp.y, "#ff6b5b", 12); mgSay("-2", 20); playSfx("lock_fail", { vol: 0.6 }); continue; }
      if (sp.t > 160) m.sparks.splice(j, 1);
    }
    if (!m.arcade && m.score >= m.goal) { mgFinish(true, m.score); return; }
    if (m.left <= 0) mgFinish(m.arcade ? m.score > 0 : m.score >= m.goal, m.score);
  },
  drawWorld: function (m) {
    for (var i = 0; i < m.items.length; i++) {
      var it = m.items[i], pop = Math.min(1, it.t / 6), f = it.t > it.life - 20 ? (it.life - it.t) / 20 : 1;
      ctx.save(); ctx.globalAlpha = Math.max(0, f);
      ctx.fillStyle = "rgba(120,220,255,0.25)"; ctx.beginPath(); ctx.arc(it.x, it.y, 14 * pop, 0, TWO_PI); ctx.fill();
      var img = typeof imgOrb !== "undefined" ? imgOrb : null;
      if (img && imgReady(img)) ctx.drawImage(img, it.x - 9 * pop, it.y - 9 * pop - Math.sin(it.t * 0.2) * 2, 18 * pop, 18 * pop);
      else { ctx.fillStyle = "#9be5ff"; ctx.beginPath(); ctx.arc(it.x, it.y, 6, 0, TWO_PI); ctx.fill(); }
      ctx.restore();
    }
    for (var j = 0; j < m.sparks.length; j++) {
      var s = m.sparks[j];
      ctx.save(); ctx.fillStyle = "rgba(255,80,60,0.35)"; ctx.beginPath(); ctx.arc(s.x, s.y, 12, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = "#ff6b5b"; ctx.lineWidth = 2;
      for (var k = 0; k < 4; k++) { var a = s.t * 0.3 + k * Math.PI / 2; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + Math.cos(a) * 10, s.y + Math.sin(a) * 10); ctx.stroke(); }
      ctx.restore();
    }
  },
  drawHud: function (m) {
    var txt = m.arcade ? "ORBS " + m.score + "   -   " + Math.ceil(m.left / 20) + "s" : "ORBS " + m.score + " / " + m.goal + "   -   " + Math.ceil(m.left / 20) + "s";
    ctx.save(); ctx.font = ufont(14, 800);
    var w = ctx.measureText(txt).width + 30;
    ctx.fillStyle = "rgba(8,10,14,0.82)"; roundRect(ctx, CANVAS_W / 2 - w / 2, 104, w, 26, 13); ctx.fill();
    ctx.strokeStyle = "#9be5ff"; ctx.lineWidth = 1; roundRect(ctx, CANVAS_W / 2 - w / 2, 104, w, 26, 13); ctx.stroke();
    ctx.fillStyle = "#e8f8ff"; ctx.textAlign = "center"; ctx.fillText(txt, CANVAS_W / 2, 122);
    ctx.restore();
    mgHudRect = { x: CANVAS_W / 2 - w / 2, y: 104, w: w, h: 26 };
  }
};

// ---------------------------------------------------------------------
// drawing
// ---------------------------------------------------------------------
var mgHudRect = null;
var _s33_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  _s33_drawEncounterScene.apply(this, arguments);
  if (!(gameState === "encounter" || gameState === "exitReady")) return;
  if (challenge && challenge.state !== "done") drawPedestal();
  if (mg && MG_GAMES[mg.game].drawWorld) MG_GAMES[mg.game].drawWorld(mg);
};
function drawPedestal() {
  var x = challenge.x, y = challenge.y, t = challenge.t;
  ctx.save();
  ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y + 14, 26, 8, 0, 0, TWO_PI); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#4a4e5a"; roundRect(ctx, x - 20, y - 8, 40, 22, 5); ctx.fill();
  ctx.fillStyle = "#6a6f7e"; roundRect(ctx, x - 24, y - 14, 48, 10, 4); ctx.fill();
  ctx.strokeStyle = "#20232a"; ctx.lineWidth = 1.5; roundRect(ctx, x - 24, y - 14, 48, 10, 4); ctx.stroke(); roundRect(ctx, x - 20, y - 8, 40, 22, 5); ctx.stroke();
  var icon = { shells: "cup", runes: "rune_3", quickdraw: "target", orbrush: "gem" }[challenge.game], img = mgImg(icon);
  var bob = Math.sin(t * 0.08) * 3;
  if (challenge.state === "ready") {
    ctx.globalAlpha = 0.4 + 0.25 * Math.sin(t * 0.12); ctx.fillStyle = "#ffd35a"; ctx.beginPath(); ctx.arc(x, y - 40 + bob, 22, 0, TWO_PI); ctx.fill();
    ctx.globalAlpha = 1;
    if (imgReady(img)) ctx.drawImage(img, x - 16, y - 56 + bob, 32, 32);
  }
  ctx.restore();
  if (pedestalNear()) drawWorldPrompt(x, y - 76, "[" + interactKeyLabel() + "]  Play " + MINIGAMES[challenge.game].name, "#ffd35a");
}
var mgRect = null;
var _s33_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () {
  var r = _s33_drawPlayerHUD.apply(this, arguments);
  mgRect = null; mgHudRect = null;
  if (!mg || !(gameState === "encounter" || gameState === "exitReady")) return r;
  var G = MG_GAMES[mg.game];
  if (G.drawHud) G.drawHud(mg);
  if (mg.freeze) {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = "rgba(10,12,18,0.95)"; roundRect(ctx, MGP.x, MGP.y, MGP.w, MGP.h, 14); ctx.fill();
    ctx.strokeStyle = "#ffd35a"; ctx.lineWidth = 1.5; roundRect(ctx, MGP.x, MGP.y, MGP.w, MGP.h, 14); ctx.stroke();
    ctx.restore();
    labelText(MINIGAMES[mg.game].name.toUpperCase(), MGP.x + MGP.w / 2, MGP.y + 24, 16, "#ffd35a", "center", 900);
    G.draw(mg);
    mgRect = MGP;
  }
  if (mg.msgT > 0 && !mg.done) {
    var a = Math.min(1, mg.msgT / 8);
    ctx.save(); ctx.globalAlpha = a;
    labelText(mg.msg, CANVAS_W / 2, mg.freeze ? MGP.y + MGP.h - 34 : 152, 16, "#ffffff", "center", 900);
    ctx.restore();
  }
  if (mg.done) {
    var k = Math.min(1, mg.endT / 8), msg = mg.arcade ? (mg.newBest ? "NEW BEST: " : "SCORE: ") + mgScoreText(mg.game, mg.final) : (mg.win ? "CHALLENGE WON - A FREE PERK!" : "CHALLENGE LOST");
    ctx.save(); ctx.globalAlpha = k; ctx.font = ufont(18, 900);
    var w = ctx.measureText(msg).width + 40, yy = mg.freeze ? MGP.y + MGP.h / 2 - 20 : 200;
    ctx.fillStyle = "rgba(8,10,14,0.92)"; roundRect(ctx, CANVAS_W / 2 - w / 2, yy, w, 40, 12); ctx.fill();
    ctx.strokeStyle = mg.win ? "#8ae0b0" : "#ff8a7a"; ctx.lineWidth = 2; roundRect(ctx, CANVAS_W / 2 - w / 2, yy, w, 40, 12); ctx.stroke();
    ctx.fillStyle = mg.win ? "#8ae0b0" : "#ff8a7a"; ctx.textAlign = "center"; ctx.fillText(msg, CANVAS_W / 2, yy + 26);
    ctx.restore();
  }
  return r;
};
if (typeof bubbleObstacles === "function") {
  var _s33_bubbleObstacles = bubbleObstacles;
  bubbleObstacles = function () { var o = _s33_bubbleObstacles(); if (mgRect) o.push(mgRect); if (mgHudRect) o.push(mgHudRect); return o; };
}
function mgScoreText(game, v) {
  if (!v) return "-";
  if (game === "quickdraw") return (1000 - v) + " ms";
  if (game === "range") return v + " points";
  if (game === "orbrush") return v + " orbs";
  if (game === "lockpick") return v + " pins";
  if (game === "shells") return v + " in a row";
  if (game === "runes") return v + " runes";
  return String(v);
}

// ---------------------------------------------------------------------
// MINIGAME MODE
// ---------------------------------------------------------------------
function startArcade(game) {
  if (game === "range") { startRange(); return; }
  transition(function () {
    if (typeof freshRun === "function") freshRun();
    gameMode = "minigame";
    level = 3;
    playerHealth = maxHealth; resetPlayerStatus(); resetWeapons();
    startSandboxEncounter(LEVELS[0].arenas.powerup);
    if (typeof showTitleCard === "function") showTitleCard("MINIGAMES", MINIGAMES[game].name.toUpperCase(), "training");
    startMinigame(game, true);
  });
}
var _s33_advanceRoom = advanceRoom;
advanceRoom = function () {
  if (gameMode === "minigame") { mg = null; endTraining("training"); menuPage = "minigames"; return; }
  var wasRange = gameMode === "range";
  _s33_advanceRoom();
  if (wasRange && gameState === "menu") menuPage = "minigames";
};
// the range's best counts as its minigame best too
PRE_FRAME.push(function () { if (profile.stats.rangeBest && (profile.stats.mgBest_range || 0) < profile.stats.rangeBest) profile.stats.mgBest_range = profile.stats.rangeBest; });
MENU_PAGES.minigames = function () {
  titleText("MINIGAMES", CANVAS_W / 2, 40, 32, { theme: "training", blur: 16 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "training"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  labelText("Every minigame from the campaign, for a high score. Records are saved to your profile.", CANVAS_W / 2, 62, 11, "#9aa0ac");
  var cw = 196, ch = 188, gap = 10, x0 = (CANVAS_W - 3 * cw - 2 * gap) / 2;
  for (var i = 0; i < MINIGAME_ORDER.length; i++) (function (i) {
    var id = MINIGAME_ORDER[i], G = MINIGAMES[id], x = x0 + (i % 3) * (cw + gap), y = 78 + Math.floor(i / 3) * (ch + gap);
    drawPanel(x, y, cw, ch, 12);
    var icon = { lockpick: null, range: "target", shells: "cup", runes: "rune_" + (i % 4), quickdraw: "target", orbrush: "gem" }[id], img = icon ? mgImg(icon) : gadgetImg("fx3/chest_closed.png");
    if (img && imgReady(img)) ctx.drawImage(img, x + 10, y + 10, 40, 40);
    labelText(G.name.toUpperCase(), x + 58, y + 26, 14, "#ffd35a", "left", 900);
    labelText(G.where, x + 58, y + 42, 9, "#9aa0ac", "left", 700);
    ctx.save(); ctx.font = ufont(10, 600); ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "left";
    wrapText(G.how, x + 12, y + 68, cw - 24, 12); ctx.restore();
    var best = profile.stats["mgBest_" + id] || 0;
    labelText("BEST: " + mgScoreText(id, best), x + cw / 2, y + ch - 42, 11, best ? "#8ae0b0" : "#8a909c", "center", 800);
    drawMenuButton("Play", x + 12, y + ch - 32, cw - 24, 24, function () { startArcade(id); }, "rgba(46,110,70,0.95)", "#8ae0b0");
  })(i);
};
// Training: the Range card also opens Minigame mode
var _s33_trainingPage = MENU_PAGES.training;
MENU_PAGES.training = function () {
  var o = trainingCard;
  trainingCard = function (x, y, w, h, title, lines, buttons, accent) {
    if (title === "RANGE") { title = "MINIGAMES"; lines = lines.concat(["Minigames: lockpick, shell game, rune memory, quick draw and orb rush - replay them for a high score."]);
      buttons = buttons.concat([["Minigames", function () { menuPage = "minigames"; playSfx("ui_click"); }, "rgba(36,60,90,0.95)", "#56ccf2"]]); }
    return o.call(this, x, y, w, h, title, lines, buttons, accent);
  };
  try { _s33_trainingPage(); } finally { trainingCard = o; }
};
MENU_PAGES.practice = MENU_PAGES.training;
