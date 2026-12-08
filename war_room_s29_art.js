// =====================================================================
// WAR ROOM - STEP 29: DETAILED ART
//   * fighter and enemy sheets are now rendered at 2x (192 px frames) in the
//     detailed style: 3-tone shading, rim light, and for fighters a belt,
//     pouches, bandolier and knee pads (tools/make_sprites_detail.py)
//   * a 2x sheet is drawn at the same on-screen size as before, so the game
//     plays exactly the same - it is only sharper
//   * arenas got a detail pass (tools/detail_arenas.py): grain, light falloff,
//     contact shadows and biome decals; collision data is unchanged
// =====================================================================
function sheetDensity(img) {
  if (!img || !img.naturalHeight) return 1;
  if (img._dens) return img._dens;
  var F = img.naturalHeight / 8, src = String(img.src || "");
  img._dens = (F === 192 && src.indexOf("/hd") < 0) ? 2 : 1;
  return img._dens;
}
var _s29_drawFrameRaw = drawFrameRaw;
drawFrameRaw = function (img, frame, dir, cx, cy, scale, flash, alpha) {
  var d = sheetDensity(img);
  if (d === 1) return _s29_drawFrameRaw(img, frame, dir, cx, cy, scale, flash, alpha);
  scale = scale === undefined ? 1 : scale;
  // close-ups still prefer the 3x HD sheet (s12) when it is loaded
  if (img._hdKey && scale >= 1.55 && !(flash > 0) && typeof hdImg === "function" && imgReady(hdImg(img._hdKey)))
    return _s29_drawFrameRaw(img, frame, dir, cx, cy, scale, flash, alpha);
  _s29_drawFrameRaw(img, frame, dir, cx, cy, scale / d, flash, alpha);
};
