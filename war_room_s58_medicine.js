// =====================================================================
// WAR ROOM - STEP 58: SISTER WREN'S MEDICINE IS A HUNT
//   In the Level 3 fight room (while her quest is active) the medicine is
//   hidden.  A 25-second timer starts with the room and runs while you
//   fight.  A MEDICINE meter (like the key's) shows how close you are; the
//   crate only appears when you are close enough to take it (F).  If the
//   timer runs out it is gone for good - Wren's "missed" scene plays later.
// =====================================================================

var MED = { time: 1500, reveal: 70, range: 340 };
function medWarmth() { if (!medCrate) return 0; var d = Math.hypot(playerCenterX() - medCrate.x, playerCenterY() - medCrate.y); return Math.max(0, 1 - d / MED.range); }
function medVisible() { return !!medCrate && Math.hypot(playerCenterX() - medCrate.x, playerCenterY() - medCrate.y) <= MED.reveal; }
var _s58_startEncounter = startEncounter;
startEncounter = function (type) {
  if (run30 && run30.flags && run30.flags.medicineLost) {           // lost once = gone for good
    var q = run30.flags.wrenQuest; run30.flags.wrenQuest = false;
    try { _s58_startEncounter.apply(this, arguments); } finally { run30.flags.wrenQuest = q; }
  } else _s58_startEncounter.apply(this, arguments);
  if (medCrate && !medCrate.hunt) { medCrate.hunt = MED.time; medCrate.seen = false; }
};
PRE_FRAME.push(function () {
  if (!medCrate || !medCrate.hunt || gameState !== "encounter" || paused) return;
  if (medVisible() && !medCrate.seen) { medCrate.seen = true; floatText(medCrate.x, medCrate.y - 26, "THERE IT IS!", "#ffb4b4", 11); playSfx("radar_ping", { vol: 0.6 }); }
  if (--medCrate.hunt <= 0) {
    floatText(playerCenterX(), PlayerY - 30, "The medicine is lost...", "#ff8a7a", 12);
    playSfx("lock_fail");
    medCrate = null;
    run30.flags.medicineLost = true;
  }
});
// hidden until you are close
var _s58_drawEncounterScene = drawEncounterScene;
drawEncounterScene = function () {
  if (!medCrate || medVisible() || !medCrate.hunt) return _s58_drawEncounterScene.apply(this, arguments);
  var m = medCrate; medCrate = null;
  try { return _s58_drawEncounterScene.apply(this, arguments); } finally { if (medCrate === null) medCrate = m; }
};
var _s58_interactTarget = interactTarget;
interactTarget = function () {
  if (medCrate && medCrate.hunt && !medVisible()) { var m = medCrate; medCrate = null; try { return _s58_interactTarget.apply(this, arguments); } finally { if (medCrate === null) medCrate = m; } }
  return _s58_interactTarget.apply(this, arguments);
};
// the meter
function medMeterY() { return encounterType === "warroom" ? 86 : 52; }
var _s58_drawPlayerHUD = drawPlayerHUD;
drawPlayerHUD = function () {
  var r = _s58_drawPlayerHUD.apply(this, arguments);
  if (!medCrate || !medCrate.hunt || gameState !== "encounter") return r;
  var w = medWarmth(), cx = CANVAS_W / 2, y = medMeterY(), bw = 90, low = medCrate.hunt < 300;
  ctx.save();
  ctx.fillStyle = "rgba(8,10,14,0.8)"; roundRect(ctx, cx - 120, y - 9, 240, 20, 10); ctx.fill();
  ctx.strokeStyle = low ? "#ff8a7a" : "#ffb4b4"; ctx.lineWidth = 1; roundRect(ctx, cx - 120, y - 9, 240, 20, 10); ctx.stroke();
  ctx.fillStyle = "#d23c3c"; ctx.fillRect(cx - 111, y - 3, 3, 9); ctx.fillRect(cx - 114, y, 9, 3);
  ctx.font = ufont(10, 800); ctx.textAlign = "left"; ctx.fillStyle = "#ffb4b4"; ctx.fillText("MEDICINE", cx - 100, y + 5);
  ctx.fillStyle = "rgba(255,255,255,0.15)"; roundRect(ctx, cx - 44, y - 2, bw, 6, 3); ctx.fill();
  ctx.fillStyle = "rgb(" + Math.round(60 + 195 * w) + "," + Math.round(120 - 60 * w) + "," + Math.round(255 - 205 * w) + ")"; roundRect(ctx, cx - 44, y - 2, Math.max(3, bw * w), 6, 3); ctx.fill();
  ctx.fillStyle = low ? "#ff8a7a" : "#e0e0e0"; ctx.textAlign = "right"; ctx.fillText(fmtTime(Math.max(0, medCrate.hunt)), cx + 112, y + 5);
  ctx.fillStyle = "#c8ccd4"; ctx.textAlign = "left"; ctx.fillText(warmthLabel(w).toUpperCase(), cx + 50, y + 5);
  ctx.restore();
  return r;
};
