// =====================================================================
// WAR ROOM - STEP 44: COMBAT TEXT ALWAYS CLEARS
//   Damage numbers, effect labels ("BURN", "FROZEN", "No fighting here",
//   "+25 XP"...) and Duel / Co-op hit text only faded while the part of the
//   game that spawned them kept updating.  When a round ended (Duel round
//   over, room cleared, the tally, the door screen) the updates stopped and
//   the text froze on screen.
//   * Duel / Co-op text now fades in every phase (count-in, round over,
//     match over, lobby)
//   * campaign text fades in every state except while paused (step 42)
//   * a hard limit on top: nothing lives longer than 2.5 s of unpaused play,
//     whatever happens, so text can never get stuck again
// =====================================================================

var FLOAT_LIFE_MS = 2500;
// Duel / Co-op: age floats + blasts whenever the shot update didn't this tick
var _s44_vsAged = -1;
var _s44_vsUpdateShots = vsUpdateShots;
vsUpdateShots = function () { var r = _s44_vsUpdateShots.apply(this, arguments); if (vs) _s44_vsAged = vs.tick; return r; };
var _s44_vsUpdate = vsUpdate;
vsUpdate = function () {
  var r = _s44_vsUpdate.apply(this, arguments);
  if (vs && _s44_vsAged !== vs.tick) {
    var i;
    for (i = vs.floats.length - 1; i >= 0; i--) if (++vs.floats[i].t > 30) vs.floats.splice(i, 1);
    for (i = vs.blasts.length - 1; i >= 0; i--) if (++vs.blasts[i].t > 16) vs.blasts.splice(i, 1);
  }
  return r;
};
// the hard limit
var _s44_last = 0;
function s44Now() { return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now(); }
function s44Expire(list, now, dt) {
  if (!list || !list.length) return list;
  var keep = [];
  for (var i = 0; i < list.length; i++) {
    var f = list[i];
    if (f._born === undefined) f._born = now;
    else if (dt) f._born += dt;                               // paused time doesn't count
    if (now - f._born <= FLOAT_LIFE_MS) keep.push(f);
  }
  return keep.length === list.length ? list : keep;
}
POST_FRAME.push(function () {
  var now = s44Now(), dt = paused && _s44_last ? now - _s44_last : 0;
  _s44_last = now;
  if (typeof floatTexts !== "undefined") floatTexts = s44Expire(floatTexts, now, dt);
  if (typeof dmgNums !== "undefined") dmgNums = s44Expire(dmgNums, now, dt);
  if (typeof vs !== "undefined" && vs && vs.floats) vs.floats = s44Expire(vs.floats, now, dt);
});
