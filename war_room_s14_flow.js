// =====================================================================
// WAR ROOM - STEP 14: WALK-THROUGH EXITS + THE GHOST REALM
//   * no more "press ENTER": when a room is cleared an exit door
//     materialises on the back wall (a warp gate in space) and you have to
//     walk through it.  In Trap rooms the door is visible but LOCKED from
//     the start - find the hidden key, then walk to the door.
//   * death: the screen goes black, then you wake as a ghost in the
//     Ghost Realm.  Walk (or click) into a door: Retry the level, or go
//     back to the Main Menu.  (Survival: Try again / Main Menu.)
//   * campaign complete: a victory hall with Survival / Main Menu doors.
// =====================================================================

// ---------------------------------------------------------------------
// EXIT DOOR
// ---------------------------------------------------------------------
var exitDoor = null;   // { x, y(bottom), locked, open, t, appear, portal, entering, enterT }

function findExitSpot() {
  var space = (typeof isSpace === "function") && isSpace() && gameMode !== "tutorial";
  var xs = [320, 260, 380, 200, 440, 140, 500];
  for (var i = 0; i < xs.length; i++) {
    var y = space ? 176 : 132;
    if (!rectBlocked(xs[i] - 20, space ? y - 30 : 130, 40, space ? 44 : 34)) return { x: xs[i], y: y, portal: space };
  }
  return { x: 320, y: space ? 176 : 132, portal: space };
}

function makeExitDoor(locked) {
  var s = findExitSpot();
  exitDoor = { x: s.x, y: s.y, portal: s.portal, locked: !!locked, open: 0, t: 0, appear: 0, entering: false, enterT: 0, lockedHintT: 0 };
  return exitDoor;
}

function exitThreshold() {
  var d = exitDoor;
  return d.portal ? { x: d.x - 22, y: d.y - 30, w: 44, h: 50 } : { x: d.x - 18, y: d.y - 6, w: 36, h: 26 };
}

function unlockExitDoor() {
  if (!exitDoor) makeExitDoor(false);
  if (exitDoor.locked || exitDoor.t === 0) {
    exitDoor.locked = false;
    playSfx(exitDoor.portal ? "portal" : "door_unlock");
    playSting("sting_clear", 0.5, 1.6);
  }
  exitDoor.locked = false;
}

var _s14_startEncounter = startEncounter;
startEncounter = function (type) {
  exitDoor = null;
  _s14_startEncounter(type);
  if (gameState === "encounter" && type === "trap" && typeof roomKey !== "undefined" && roomKey) makeExitDoor(true);
};

var _s14_goExitReady = goExitReady;
goExitReady = function () {
  _s14_goExitReady();
  if (gameState === "exitReady") unlockExitDoor();
};

function drawExitDoor() {
  var d = exitDoor;
  if (!d) return;
  d.appear = Math.min(1, d.appear + 0.08);
  if (!d.locked) d.open = Math.min(1, d.open + (d.entering ? 0.2 : 0.06));
  var a = d.appear;
  ctx.save();
  if (d.portal) {
    var im = imgCached("fx2/portal.png");
    var r = 26 + 4 * Math.sin(animClock * 0.2);
    ctx.globalAlpha = a * (d.locked ? 0.35 : 1);
    ctx.translate(d.x, d.y - 12); ctx.rotate(animClock * 0.05);
    if (imgReady(im)) ctx.drawImage(im, -r, -r, r * 2, r * 2);
    else { ctx.strokeStyle = "#7df9ff"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r, 0, TWO_PI); ctx.stroke(); }
    ctx.restore();
    if (!d.locked) drawExitArrow(d.x, d.y - 52);
    return;
  }
  var st = TH().door, fr = doorImg(st, "frame"), lf = doorImg(st, "leaf");
  var fw = 56, fh = 77, fx = d.x - fw / 2, fy = d.y - fh;
  var ox = fx + 7, oy = fy + 5.6, ow = 42, oh = fh - 5.6;
  ctx.globalAlpha = a;
  // glow
  var col = d.locked ? "rgba(255,90,70," : "rgba(130,255,170,";
  var gg = ctx.createRadialGradient(d.x, d.y, 2, d.x, d.y, 60);
  gg.addColorStop(0, col + (0.35 + 0.15 * Math.sin(animClock * 0.2)) + ")"); gg.addColorStop(1, col + "0)");
  ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(d.x, d.y, 64, 22, 0, 0, TWO_PI); ctx.fill();
  ctx.fillStyle = "#050507"; ctx.fillRect(ox, oy, ow, oh);
  if (d.open > 0) {
    var ig = ctx.createLinearGradient(0, oy, 0, oy + oh);
    ig.addColorStop(0, "rgba(255,250,220," + 0.95 * d.open + ")"); ig.addColorStop(1, "rgba(150,255,180," + 0.6 * d.open + ")");
    ctx.fillStyle = ig; ctx.fillRect(ox, oy, ow, oh);
  }
  if (imgReady(lf)) ctx.drawImage(lf, ox, oy, ow * (1 - 0.85 * d.open), oh);
  if (imgReady(fr)) ctx.drawImage(fr, fx, fy, fw, fh);
  if (d.locked) {   // padlock
    var px = d.x, py = d.y - 34;
    ctx.fillStyle = "#1a1c22"; ctx.strokeStyle = "#ffd75a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py - 4, 5, Math.PI, 0); ctx.stroke();
    roundRect(ctx, px - 7, py - 4, 14, 11, 2); ctx.fill(); ctx.stroke();
  } else drawExitArrow(d.x, d.y - fh - 10);
  ctx.restore();
}

function drawExitArrow(x, y) {
  var b = Math.sin(animClock * 0.25) * 4;
  ctx.save();
  ctx.fillStyle = "#8affb0"; ctx.shadowColor = "#8affb0"; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.moveTo(x - 8, y - 10 + b); ctx.lineTo(x + 8, y - 10 + b); ctx.lineTo(x, y + b); ctx.closePath(); ctx.fill();
  ctx.font = ufont(10, 700); ctx.textAlign = "center"; ctx.fillText("EXIT", x, y - 14 + b);
  ctx.restore();
}

var _s14_drawPickups = drawPickups;
drawPickups = function () {
  if ((gameState === "encounter" || gameState === "exitReady") && exitDoor) drawExitDoor();
  _s14_drawPickups();
};

// walking into the door (works in "encounter" for the locked trap door too)
function checkExitDoor() {
  var d = exitDoor;
  if (!d || d.appear < 0.6) return;
  var th = exitThreshold();
  var over = rectsOverlap(PlayerX, PlayerY, PlayerWidth, PlayerHeight, th.x, th.y, th.w, th.h);
  if (!over) return;
  if (d.locked) {
    if (d.lockedHintT <= 0) { playSfx("door_locked"); d.lockedHintT = 40; }
    return;
  }
  if (gameState === "exitReady" && !d.entering) {
    d.entering = true; d.enterT = 0;
    playSfx(d.portal ? "portal" : "door_open");
  }
}

function updateExitReady() {
  var d = exitDoor;
  if (!d || d.locked) { unlockExitDoor(); d = exitDoor; }   // (Step 5 opens trap exits without the global wrapper)
  d.t++;
  if (d.lockedHintT > 0) d.lockedHintT--;
  if (d.entering) {
    d.enterT++;
    var tx = d.x - PlayerWidth / 2, ty = d.y - PlayerHeight - (d.portal ? 4 : 0);
    PlayerX += (tx - PlayerX) * 0.25; PlayerY += (ty - PlayerY) * 0.25;
    playerMoving = true; aimAngle = -Math.PI / 2;
    if (d.enterT === 8) transition(function () { exitDoor = null; advanceRoom(); }, { out: 8, hold: 2, inT: 12 });
  } else {
    movePlayer();
    checkExitDoor();
  }
  updatePickups();
}

// hint when touching the locked door
function drawLockedHint() {
  if (!exitDoor || !exitDoor.locked || exitDoor.lockedHintT <= 0) return;
  ctx.save(); ctx.globalAlpha = Math.min(1, exitDoor.lockedHintT / 10);
  labelText("LOCKED - FIND THE KEY", exitDoor.x, exitDoor.y - 84, 12, "#ffd75a");
  ctx.restore();
}

// the player fades into the door while entering
var _s14_drawPlayerSprite = drawPlayerSprite;
drawPlayerSprite = function (cx, cy, sheetOverride, dirOverride, charId, scale) {
  if (!sheetOverride && exitDoor && exitDoor.entering && gameState === "exitReady") {
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - exitDoor.enterT / 9);
    _s14_drawPlayerSprite(cx, cy, sheetOverride, dirOverride, charId, (scale || SPRITE_SCALE) * (1 - exitDoor.enterT * 0.03));
    ctx.restore();
    return;
  }
  _s14_drawPlayerSprite(cx, cy, sheetOverride, dirOverride, charId, scale);
};

// ---------------------------------------------------------------------
// DOOR ROOMS (ghost realm + victory hall share this little engine)
// ---------------------------------------------------------------------
var droom = null;   // { kind, bg, doors:[{x, label, emblem, action, open}], ax, ay, lines, t, typed, entering, auto }
var ghostFade = null;

function makeDoorRoom(kind, doors, lines, bg) {
  droom = { kind: kind, bg: bg, doors: doors, ax: 320, ay: 420, face: 6, t: 0, lines: lines, entering: null, auto: null, trail: [] };
  for (var i = 0; i < doors.length; i++) doors[i].open = 0;
  clearPointerInput();
}

function ghostLines(kind) {
  var lv = levelName();
  if (kind === "survival") {
    var best = loadSurvivalBest();
    return ["You held out until wave " + Math.max(1, survival.wave) + "  (" + fmtTime(survival.ticks) + ").",
            survival.newBest ? "A new record. The remnants will remember that." : (best ? "Your best: wave " + best.wave + "  (" + fmtTime(best.ticks) + ")." : "The remnants keep coming."),
            "Walk through a door."];
  }
  if (gameMode === "practice") return ["Practice is over, for now.", "Nothing is lost here. Try it again.", "Walk through a door."];
  var cause = (typeof satelliteLost !== "undefined" && satelliteLost) ? "The satellite is gone, and the network went dark with it." :
              "You fell in the " + lv + ". Your body is still.";
  return [cause, "The war is not finished with you. Perks and banked XP are kept.", "Walk through a door, soldier."];
}

function startGhostSequence(kind) {
  stopAllLoops();
  ghostFade = { t: 0, kind: kind };
  gameState = "ghostFade";
}

function enterGhostRealm(kind) {
  var doors;
  if (kind === "survival") {
    doors = [{ x: 200, label: "TRY AGAIN", sub: "new survival run", emblem: "survival", action: function () { startSurvival(true); } },
             { x: 440, label: "MAIN MENU", sub: "", emblem: "menu", action: goMainMenuFromRun }];
  } else if (gameMode === "practice" && typeof practiceRetry === "function") {
    doors = [{ x: 200, label: "RETRY", sub: "same setup", emblem: "retry", action: practiceRetry },
             { x: 440, label: "PRACTICE MENU", sub: "", emblem: "practice", action: function () { goMainMenuFromRun("practice"); } }];
  } else {
    doors = [{ x: 200, label: "RETRY LEVEL " + clampLevel(), sub: levelName(), emblem: "retry", action: function () { retryLevel(); } },
             { x: 440, label: "MAIN MENU", sub: "your progress is saved", emblem: "menu", action: goMainMenuFromRun }];
  }
  makeDoorRoom("ghost", doors, ghostLines(kind), "ghost");
  gameState = "ghost";
  playSfx("ghost_whoosh");
  playSting("sting_ghost", 0.3, 3);
}

function goMainMenuFromRun(page) {
  paused = false; pausedState = null; pausedEncounterType = null;
  gameMode = "campaign";
  gameState = "menu"; menuPage = page || "main";
  playerDead = false;
}

var _s14_updateDying = updateDying;
updateDying = function () {
  _s14_updateDying();
  if (gameState === "gameOver") startGhostSequence("campaign");
  else if (gameState === "survivalOver") startGhostSequence("survival");
};

function updateGhostFade() {
  ghostFade.t++;
  if (ghostFade.t >= 46) { var k = ghostFade.kind; ghostFade = null; enterGhostRealm(k); }
}

function drawGhostFade() {
  var t = ghostFade.t;
  if (t < 16) {
    drawEncounterScene();
    ctx.fillStyle = "rgba(0,0,0," + (t / 16) + ")"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  } else {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    var a = Math.max(0, Math.min(1, (t - 22) / 8)) * Math.max(0, Math.min(1, (46 - t) / 6));
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = '22px "IM Fell English", Georgia, serif'; ctx.textAlign = "center"; ctx.fillStyle = "#c9d6ff";
    ctx.fillText("...and then, silence.", CANVAS_W / 2, CANVAS_H / 2);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------
// victory hall (campaign complete)
// ---------------------------------------------------------------------
function enterVictoryHall() {
  var doors = [{ x: 200, label: "SURVIVAL", sub: "keep your build", emblem: "survival", action: function () { startSurvival(false); } },
               { x: 440, label: "MAIN MENU", sub: "", emblem: "menu", action: goMainMenuFromRun }];
  makeDoorRoom("victory", doors, ["All " + LEVELS_TOTAL + " levels cleared. The Crown's network is dark.",
                                  "No more doors to the War Room - only the remnants, without end.",
                                  "Walk through a door."], "citadel");
}

drawGameCompleteScreen = function () {
  if (!droom || droom.kind !== "victory") enterVictoryHall();
  updateDoorRoom();
  drawDoorRoom();
};

// ---------------------------------------------------------------------
// door room update / draw
// ---------------------------------------------------------------------
function doorRect(d) { return { x: d.x - 46, y: 196, w: 92, h: 130 }; }

function updateDoorRoom() {
  var r = droom;
  if (!r) return;
  r.t++;
  for (var i = 0; i < r.doors.length; i++) {
    var d = r.doors[i];
    if (r.entering === d) d.open = Math.min(1, d.open + 0.12);
  }
  if (r.entering) {
    r.enterT++;
    r.ax += (r.entering.x - r.ax) * 0.2; r.ay += (318 - r.ay) * 0.2;
    if (r.enterT === 12) {
      var act = r.entering.action;
      transition(function () { droom = null; act(); }, { out: 10, hold: 3, inT: 12, color: r.kind === "ghost" ? "#05040c" : "#000" });
    }
    return;
  }
  var kx = (playerKeys.right ? 1 : 0) - (playerKeys.left ? 1 : 0);
  var ky = (playerKeys.down ? 1 : 0) - (playerKeys.up ? 1 : 0);
  var sp = r.kind === "ghost" ? 3.4 : 4.2;
  if (kx || ky) {
    r.auto = null;
    var l = Math.sqrt(kx * kx + ky * ky);
    r.ax += kx / l * sp; r.ay += ky / l * sp;
    r.face = angleToDir(Math.atan2(ky, kx));
    r.moving = true;
  } else if (r.auto || mouseHeld) {
    var tx = r.auto ? r.auto.x : mouseX, ty = r.auto ? 330 : mouseY;
    var dx = tx - r.ax, dy = ty - r.ay, dl = Math.sqrt(dx * dx + dy * dy);
    if (dl > 4) { r.ax += dx / dl * Math.min(sp, dl); r.ay += dy / dl * Math.min(sp, dl); r.face = angleToDir(Math.atan2(dy, dx)); r.moving = true; }
    else r.moving = false;
  } else r.moving = false;
  r.ax = Math.max(60, Math.min(580, r.ax));
  r.ay = Math.max(300, Math.min(452, r.ay));
  if (r.moving) { r.trail.push({ x: r.ax, y: r.ay, f: r.face, t: 0 }); if (r.trail.length > 6) r.trail.shift(); }
  for (var k = 0; k < r.doors.length; k++) {
    var dd = r.doors[k];
    if (Math.abs(r.ax - dd.x) < 30 && r.ay < 340) {
      r.entering = dd; r.enterT = 0;
      playSfx(r.kind === "ghost" ? "ghost_door" : "door_open");
      break;
    }
  }
}

function drawSpiritDoor(d, hi, style) {
  var fr = doorImg(style, "frame"), lf = doorImg(style, "leaf");
  var fw = 96, fh = 132, fx = d.x - fw / 2, fy = 330 - fh;
  var ox = fx + 12, oy = fy + 9.6, ow = 72, oh = fh - 9.6;
  ctx.save();
  var lg = ctx.createRadialGradient(d.x, 332, 2, d.x, 332, 90);
  lg.addColorStop(0, hi ? "rgba(200,210,255,0.45)" : "rgba(160,170,255,0.2)"); lg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(d.x, 334, 96, 22, 0, 0, TWO_PI); ctx.fill();
  ctx.fillStyle = "#040308"; ctx.fillRect(ox, oy, ow, oh);
  if (d.open > 0) {
    var ig = ctx.createRadialGradient(d.x, oy + oh / 2, 2, d.x, oy + oh / 2, oh);
    ig.addColorStop(0, "rgba(240,240,255," + d.open + ")"); ig.addColorStop(1, "rgba(120,120,255," + 0.3 * d.open + ")");
    ctx.fillStyle = ig; ctx.fillRect(ox, oy, ow, oh);
  }
  if (imgReady(lf)) ctx.drawImage(lf, ox, oy, ow * (1 - 0.86 * d.open), oh);
  if (hi) { ctx.shadowColor = "#c9d6ff"; ctx.shadowBlur = 24; }
  if (imgReady(fr)) ctx.drawImage(fr, fx, fy, fw, fh);
  ctx.shadowBlur = 0;
  var em = emblemImg(d.emblem), bob = Math.sin(animClock * 0.12 + d.x) * 3;
  if (imgReady(em)) ctx.drawImage(em, d.x - 22, fy - 52 + bob, 44, 44);
  ctx.font = dfont(18); ctx.textAlign = "center";
  ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.8)"; ctx.strokeText(d.label, d.x, fy - 58 + bob);
  ctx.fillStyle = hi ? "#ffffff" : TH().accent; ctx.fillText(d.label, d.x, fy - 58 + bob);
  if (d.sub) labelText(d.sub, d.x, 352, 11, "#aab4dd", "center", 600);
  ctx.restore();
}

var ghostCanvas = null, ghostCtx = null;
function drawGhostSprite(x, y, dir, scale, alpha, moving) {
  var ch = settings.character;
  var img = sheetImg("players", ch, "blade", moving ? "walk" : "idle");
  var hd = img && img._hdKey ? hdImg(img._hdKey) : null;
  var useHd = hd && imgReady(hd);
  var src = useHd ? hd : img, dens = useHd ? 3 : 1, F = sheetFrame(src, dens);
  if (!imgReady(src)) return;
  var meta = ANIM_META[moving ? "walk" : "idle"];
  var fr = frameFor(meta, 0);
  if (!ghostCanvas && document.createElement) {
    ghostCanvas = document.createElement("canvas");
    ghostCanvas.width = 192; ghostCanvas.height = 192;
    ghostCtx = ghostCanvas.getContext("2d");
  }
  if (!ghostCtx) return;
  ghostCtx.globalCompositeOperation = "source-over";
  ghostCtx.clearRect(0, 0, 192, 192);
  ghostCtx.drawImage(src, fr * F, dir * F, F, F, 0, 0, 192, 192);
  ghostCtx.globalCompositeOperation = "source-atop";
  ghostCtx.fillStyle = "rgba(170,190,255,0.62)";
  ghostCtx.fillRect(0, 0, 192, 192);
  var size = (F / dens) * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = "#b8c8ff"; ctx.shadowBlur = 18;
  ctx.drawImage(ghostCanvas, x - size / 2, y - size / 2, size, size);
  ctx.restore();
}

function drawDoorRoom() {
  var r = droom;
  if (!r) return;
  var bg = sceneImg(r.bg);
  if (!drawCover(bg, 1.02 + 0.02 * Math.sin(animClock * 0.01))) { ctx.fillStyle = "#06050e"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); }
  ctx.fillStyle = r.kind === "ghost" ? "rgba(8,6,20,0.35)" : "rgba(0,0,0,0.35)"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  if (r.kind === "ghost") drawMotes("#c9d6ff", 50);
  // narrative (typewriter)
  var shown = Math.floor(r.t * 1.4), y = 54;
  titleText(r.kind === "ghost" ? "THE GHOST REALM" : "CAMPAIGN COMPLETE", CANVAS_W / 2, 44, r.kind === "ghost" ? 30 : 32,
            { theme: r.kind === "ghost" ? "ghost" : "menu", blur: 20 });
  ctx.save();
  ctx.font = r.kind === "ghost" ? '16px "IM Fell English", Georgia, serif' : ufont(14, 600);
  ctx.textAlign = "center";
  for (var i = 0; i < r.lines.length; i++) {
    var line = r.lines[i];
    var vis = line.substring(0, Math.max(0, shown));
    shown -= line.length + 6;
    ctx.fillStyle = i === r.lines.length - 1 ? TH().accent : "#e4e8ff";
    ctx.shadowColor = "rgba(0,0,0,0.9)"; ctx.shadowBlur = 4;
    ctx.fillText(vis, CANVAS_W / 2, y + 26 + i * 22);
  }
  ctx.restore();
  // doors
  var style = r.kind === "ghost" ? "spirit" : TH().door;
  for (var k = 0; k < r.doors.length; k++) {
    var d = r.doors[k], rr = doorRect(d);
    var hov = !r.entering && hotspot(rr.x, rr.y - 60, rr.w, rr.h + 60, "droom|" + k, "card_hover");
    var near = Math.abs(r.ax - d.x) < 60 && r.ay < 380;
    drawSpiritDoor(d, hov || near || r.entering === d, style);
  }
  // avatar
  var alpha = r.entering ? Math.max(0, 1 - r.enterT / 12) : 1;
  var bob = Math.sin(animClock * 0.12) * 4;
  if (r.kind === "ghost") {
    for (var j = 0; j < r.trail.length; j++) {
      var tr = r.trail[j];
      drawGhostSprite(tr.x, tr.y - 40 + bob, tr.f, 1.9, 0.08 * (j + 1) * alpha, true);
    }
    drawGhostSprite(r.ax, r.ay - 40 + bob, r.face, 1.9, 0.75 * alpha, r.moving);
  } else {
    platformGlow(r.ax, r.ay - 4, 40, "rgba(242,201,76,0.25)");
    drawHero(settings.character, "blade", r.moving ? "walk" : "idle", r.face, r.ax, r.ay - 6, 1.9, 0, alpha);
  }
  if (!r.entering && r.t > 30) {
    ctx.save(); ctx.globalAlpha = 0.6 + 0.4 * Math.sin(animClock * 0.1);
    labelText(r.kind === "ghost" ? "WASD to drift  -  or click a door" : "WASD to walk  -  or click a door", CANVAS_W / 2, 472, 11, "#c9d6ff");
    ctx.restore();
  }
}

// ---------------------------------------------------------------------
// loop + input
// ---------------------------------------------------------------------
// exitReady runs inside the Step 4 Tick (which calls updateOrbs + this + HUD)
drawExitReadyScreen = function (bgDrawFn) {
  updateExitReady();
  bgDrawFn();
  drawLockedHint();
};

// the locked trap door can be bumped into during the fight
var _s14_updateEncounterRoom = updateEncounterRoom;
updateEncounterRoom = function () {
  _s14_updateEncounterRoom();
  if (gameState === "encounter" && exitDoor) {
    if (exitDoor.lockedHintT > 0) exitDoor.lockedHintT--;
    checkExitDoor();
  }
};

var _s14_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  _s14_drawEncounterScene();
  if (gameState === "encounter" && exitDoor && exitDoor.locked) drawLockedHint();
};

STATE_HANDLERS.ghostFade = function () {
  if (!ghostFade) { gameState = "ghost"; return; }
  updateGhostFade();
  if (gameState === "ghostFade") drawGhostFade();
  else drawDoorRoom();
};

STATE_HANDLERS.ghost = function () {
  updateDoorRoom();
  drawDoorRoom();
};

document.addEventListener("DOMContentLoaded", function () {
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && event.target.tagName === "INPUT") return;
    var c = event.code;
    // ENTER no longer skips the exit or the death screen: you walk
    if ((c === "Enter" || c === "NumpadEnter") && (gameState === "exitReady" || gameState === "ghost" || gameState === "ghostFade" || gameState === "gameComplete")) return;
    if (gameState === "gameComplete" && c === "Escape") return;
    prevDown(event);
  };
  canvas.addEventListener("mousedown", function (evt) {
    if ((gameState !== "ghost" && gameState !== "gameComplete") || !droom || droom.entering) return;
    var p = canvasPoint(evt);
    for (var i = 0; i < droom.doors.length; i++) {
      var rr = doorRect(droom.doors[i]);
      if (p.x >= rr.x && p.x <= rr.x + rr.w && p.y >= rr.y - 60 && p.y <= rr.y + rr.h) { droom.auto = droom.doors[i]; return; }
    }
    if (evt.button === 0 || evt.button === 2) mouseHeld = true;
  });
});
