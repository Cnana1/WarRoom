// =====================================================================
// WAR ROOM - STEP 28: TUTORIAL v2
//   * explains the main game, not just the controls: doors and the three
//     room types, clues and hidden curses, levels / tally / perks,
//     ultimates, retry tokens + hardcore + run saves, Interact, grenades,
//     the trap-room key timer, and the other modes
//   * the instruction box sits on the right, between the top HUD and the
//     dock, so it never covers the HUD; it reserves its space so speech
//     bubbles and floating numbers stay out of it
//   * live intel labels are gone from the tutorial too (the Book has them)
// =====================================================================

// texts that pointed at the old intel labels / old controls
(function () {
  function step(title) { for (var i = 0; i < TUT_STEPS.length; i++) if (TUT_STEPS[i].title === title) return TUT_STEPS[i]; return null; }
  var g = step("ENEMY: GRUNT");
  if (g) g.text = "Grunts rush in and swing after a short wind-up (watch the ring). Step back as it winds up, then strike.";
  var t = step("TERRAIN");
  if (t) t.text = "Hazards: green POISON hurts over time, orange FIRE burns, blue ICE slows you. Step onto the ice to feel it. (The Book, key B, explains every hazard.)";
  var r = step("RELOAD");
  if (r) r.text = "Your gun never reloads by itself. When it clicks empty, press R (X on a controller). Press R now.";
  var gun = step("GUN");
  if (gun) gun.text = "Press 2 (or roll the mouse wheel) for your gun, then shoot the dummy 3 times. Hold the button to keep firing.";
  var k = step("KEYS AND DOORS");
  if (k) k.text = "In Trap rooms the exit is LOCKED until you hold the key. Follow the KEY RADAR at the top - it gets warmer as you get close. In real rooms a timer starts when the last wave falls: miss it and hunters arrive. Grab the key, then walk through the door.";
  var x = step("XP ORBS");
  if (x) x.text = "Defeated enemies drop XP orbs - walk near them and they fly to you. XP fills your RANK; every level ends with a tally of the XP you earned.";

  function info(title, text) {
    return { title: title, text: text, info: true, setup: function (s) { s.go = false; tutInfoAck = false; },
             check: function (s) { return tutInfoAck; } };
  }
  var gadgets = { title: "GRENADES", text: "Your third slot holds a gadget. Press 3 to ready a grenade and click to throw it - or tap G to throw without switching. Throw one now.",
    setup: function (s) { if (!gadget.type || gadget.charges <= 0) { gadget.type = "frag"; gadget.charges = 2; syncGadgetSlot(); } s.c = gadget.charges; s.t = gadget.type; },
    check: function (s) { return gadgetShots.length > 0 || gadget.charges < s.c || gadget.type !== s.t; } };
  var at = TUT_STEPS.indexOf(step("XP ORBS"));
  TUT_STEPS.splice(at < 0 ? 5 : at, 0, gadgets);
  var keyIdx = TUT_STEPS.indexOf(k);
  var lessons = [
    info("THE GAME: DOORS", "Every level starts in a hallway of three closed doors. They shuffle - then you pick one. POWER-UP: claim ONE boon. TRAP: survive the waves and find the key. WAR ROOM: fight the level's boss."),
    info("THE GAME: LEVELS", "A Power-Up door leads to a bonus room, then you choose Trap or War Room. Clearing a Trap or War Room ends the level: you get an XP tally, pick a perk (extra picks at rank-ups) and move on. Eight levels in all."),
    info("CLUES AND CURSES", "Stand at a door to read a whispered clue - it tells the truth three times in four. Some doors are CURSED, but you only find out inside: the room gets harder, and every XP orb is worth double."),
    info("INTERACT", "Press F (A on a controller) to interact. Treasure rooms hold a locked chest: press F next to it to pick the lock - 20 seconds, three pins, and one miss snaps the pick. You cannot attack in power-up rooms."),
    info("ULTIMATES", "Ranks 2, 4, 7 and 10 each unlock an ultimate - pick one of three, from six in total. They charge from damage and XP; Q fires the selected one and Tab cycles between yours."),
    info("LIVES AND SAVES", "Campaign: if you fall, retry the level with one of 3 tokens - each retry also costs your newest perk. Hardcore: one life, no retries. Your run saves at the start of every level - PLAY > Continue picks it up."),
    info("MORE TO PLAY", "Daily Challenge: one shared run a day with a leaderboard. Survival: endless waves. Practice and the Target Range live in Training. The Book (B) explains every enemy, hazard and trophy.")
  ];
  Array.prototype.splice.apply(TUT_STEPS, [keyIdx < 0 ? TUT_STEPS.length - 1 : keyIdx, 0].concat(lessons));
})();

var tutInfoAck = false;
function tutInfoStep() { return gameMode === "tutorial" && tut && TUT_STEPS[tut.i] && TUT_STEPS[tut.i].info; }
document.addEventListener("DOMContentLoaded", function () {
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (tutInfoStep() && !event.repeat && (event.code === "Enter" || event.code === "NumpadEnter")) { tutInfoAck = true; return; }
    prev(event);
  };
});
var _s28_tutPadA = false, _s28_pollPad = pollPad;
pollPad = function () {
  _s28_pollPad();
  var g = typeof readPad === "function" ? readPad() : null;
  if (!g) return;
  var a = btnDown(g, 0);
  if (a && !_s28_tutPadA && tutInfoStep()) tutInfoAck = true;
  _s28_tutPadA = a;
};

// no live intel labels in the tutorial either
var _s28_drawIntel = drawIntel;
drawIntel = function (target, x, y) { if (gameMode === "tutorial") return; _s28_drawIntel(target, x, y); };
var _s28_drawHazardLabels = drawHazardLabels;
drawHazardLabels = function () { if (gameMode === "tutorial") return; _s28_drawHazardLabels(); };

// the coach box: right side, below the top HUD, above the dock
var tutBox = null;
drawTutorialPanel = function () {
  var st = TUT_STEPS[tut.i];
  if (!st) return;
  if (hudFx && hudFx.titleCard) { tutBox = null; return; }     // never on top of the title card
  var w = 252, x = CANVAS_W - w - 10, y = 104, txt = st.textFn ? st.textFn() : st.text;
  ctx.save();
  ctx.font = ufont(12, 600);
  // measure the wrapped height first
  var words = txt.split(" "), line = "", n = 1;
  for (var i = 0; i < words.length; i++) { var test = line ? line + " " + words[i] : words[i]; if (ctx.measureText(test).width > w - 24 && line) { n++; line = words[i]; } else line = test; }
  var h = 32 + n * 15 + (st.info ? 36 : 22);
  var maxH = CANVAS_H - 70 - y;
  if (h > maxH) h = maxH;
  ctx.fillStyle = "rgba(6,8,12,0.86)"; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = "rgba(255,211,90,0.55)"; ctx.lineWidth = 1; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.font = dfont(14, "training"); ctx.fillStyle = "#ffd35a"; ctx.textAlign = "left";
  ctx.fillText(st.title, x + 12, y + 20, w - 90);
  ctx.font = ufont(10, 700); ctx.fillStyle = "#8a909c"; ctx.textAlign = "right";
  ctx.fillText((tut.i + 1) + " / " + TUT_STEPS.length, x + w - 12, y + 20);
  ctx.font = ufont(12, 600); ctx.fillStyle = "#eef0f5"; ctx.textAlign = "left";
  wrapText(txt, x + 12, y + 38, w - 24, 15);
  ctx.restore();
  if (st.info) drawMenuButton("Continue  (Enter)", x + 12, y + h - 30, w - 24, 22, function () { tutInfoAck = true; }, "rgba(46,110,70,0.95)", "#8ae0b0");
  else labelText("N skips this step  -  Esc pauses", x + 12, y + h - 8, 10, "#7d8494", "left", 700);
  tutBox = { x: x, y: y, w: w, h: h };
};
// keep bubbles and floating numbers out of the coach box
if (typeof bubbleObstacles === "function") {
  var _s28_bubbleObstacles = bubbleObstacles;
  bubbleObstacles = function () { var o = _s28_bubbleObstacles(); if (gameMode === "tutorial" && tutBox) o.push(tutBox); return o; };
}
var _s28_liveTextRects = liveTextRects;
liveTextRects = function (skip) {
  var o = _s28_liveTextRects(skip);
  if (gameMode === "tutorial" && tutBox) o.push({ x: tutBox.x + tutBox.w / 2, y: tutBox.y + tutBox.h / 2, w: tutBox.w + 8, h: tutBox.h + 8 });
  return o;
};
// enemies and orbs of the tutorial stay out from under the box
var _s28_tutSpawn = tutSpawn;
tutSpawn = function (type, x, y, opts) { if (x > CANVAS_W - 280 && y < 360) x = CANVAS_W - 300; return _s28_tutSpawn(type, x, y, opts); };
