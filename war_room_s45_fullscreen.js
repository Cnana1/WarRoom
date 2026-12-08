// =====================================================================
// WAR ROOM - STEP 45: FULLSCREEN FITS EXACTLY
//   In fullscreen the help bar under the game stayed in the layout (its
//   inline "display:flex" beat the fullscreen rule), so the game was pushed
//   down and the top and bottom few pixels were cut off - on 16:9 screens
//   the HUD and the top of the arena lost ~7 px each side.
//   * fullscreen now shows only the game, centred, sized to the largest 4:3
//     box that fits the screen (letterboxed on wide screens, pillarboxed on
//     tall ones) - nothing is ever cut off, in any mode or orientation
//   * the size is recomputed on rotation / resize while fullscreen
//   * browser fullscreen (F11 in some browsers) fits the window the same way
// =====================================================================

(function () {
  if (typeof document === "undefined" || !document.createElement) return;
  var css = "#gameWrap:fullscreen{position:fixed;inset:0;width:100vw;height:100vh;display:flex;align-items:center;justify-content:center;margin:0;padding:0;background:#000;overflow:hidden}" +
            "#gameWrap:fullscreen>*:not(#stage){display:none!important}" +
            "#gameWrap:fullscreen #stage{line-height:0}" +
            "#gameWrap:fullscreen #theCanvas{border-radius:0;box-shadow:none;max-width:100vw;max-height:100vh}" +
            "#gameWrap:-webkit-full-screen{width:100vw;height:100vh;display:flex;align-items:center;justify-content:center;background:#000}";
  var add = function () { try { var st = document.createElement("style"); st.textContent = css; (document.head || document.body).appendChild(st); } catch (e) {} };
  if (document.head) add(); else document.addEventListener("DOMContentLoaded", add);
})();
function fsElement() { return typeof document !== "undefined" && (document.fullscreenElement || document.webkitFullscreenElement) || null; }
var _s45_fitStage = fitStage;
fitStage = function () {
  if (typeof document === "undefined" || !document.getElementById) return;
  var cv = document.getElementById("theCanvas"), bar = document.getElementById("bar");
  if (!cv || !cv.style) return;
  if (fsElement()) {
    if (bar && bar.style) bar.style.display = "none";
    var vw = window.innerWidth || 960, vh = window.innerHeight || 720;
    var w = Math.floor(Math.min(vw, vh * 4 / 3));              // whole pixels: never a sliver over the edge
    cv.style.width = w + "px";
    cv.style.height = Math.floor(w * 3 / 4) + "px";
    if (typeof fitCanvasResolution === "function") fitCanvasResolution();
    return;
  }
  cv.style.height = "";
  _s45_fitStage();
  if (typeof fitCanvasResolution === "function") fitCanvasResolution();
};
if (typeof window !== "undefined" && window.addEventListener) {
  var _s45_refit = function () { setTimeout(fitStage, 30); setTimeout(fitStage, 250); };
  document.addEventListener("fullscreenchange", _s45_refit);
  document.addEventListener("webkitfullscreenchange", _s45_refit);
  window.addEventListener("orientationchange", _s45_refit);
}
