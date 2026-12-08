// =====================================================================
// WAR ROOM - STEP 41: THE TREASURE CHEST IS SOLID
//   The chest in treasure rooms (locked, open or jammed) now blocks
//   movement like any crate: you walk up to it and press Interact instead of
//   walking through it.  Enemies path around it and shots stop on it.
//   If you are somehow standing on it when it appears, it only turns solid
//   once you step off, so you can never get stuck.
// =====================================================================

var CHEST_BOX = { ox: -19, oy: -6, w: 38, h: 22 };      // the chest's base, relative to its centre
function chestRect() { return chest ? [chest.x + CHEST_BOX.ox, chest.y + CHEST_BOX.oy, CHEST_BOX.w, CHEST_BOX.h] : null; }
var _s41_chestFree = false;          // true while the player overlaps it (spawned on top)
var _s41_arenaObstacles = arenaObstacles;
arenaObstacles = function () {
  var base = _s41_arenaObstacles();
  if (!chest || gameState !== "encounter" && gameState !== "exitReady") return base;
  var r = chestRect();
  var onIt = rectsOverlap(PlayerX + PLAYER_FEET.ox, PlayerY + PLAYER_FEET.oy, PLAYER_FEET.w, PLAYER_FEET.h, r[0], r[1], r[2], r[3]);
  if (onIt) { _s41_chestFree = true; return base; }
  _s41_chestFree = false;
  return base.concat([r]);
};
