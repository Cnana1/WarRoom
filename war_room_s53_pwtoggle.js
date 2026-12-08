// =====================================================================
// WAR ROOM - STEP 53: SHOW / HIDE PASSWORD
//   Every password box (sign in, register + confirm, recovery-code reset,
//   change password / email, recovery codes, delete account) gets an eye
//   button: click it to see what you typed, click again to hide it.
//   Works with the keyboard too (Tab to it, Enter / Space).
// =====================================================================

var PW_EYE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 5c-5 0-9 4.5-10 7 1 2.5 5 7 10 7s9-4.5 10-7c-1-2.5-5-7-10-7zm0 11.5A4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 0 1 0 9zm0-2.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/></svg>';
var PW_EYE_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3.3 2 2 3.3l3.2 3.2C3.5 7.9 2.4 9.7 2 12c1 2.5 5 7 10 7 1.9 0 3.6-.6 5.1-1.5l3.6 3.6 1.3-1.3L3.3 2zM12 16.5A4.5 4.5 0 0 1 7.5 12c0-.8.2-1.6.6-2.2l1.5 1.5A2 2 0 0 0 12.7 14.4l1.5 1.5c-.7.4-1.4.6-2.2.6zM12 5c5 0 9 4.5 10 7-.5 1.2-1.5 2.8-3 4.2l-3.3-3.3c.1-.3.1-.6.1-.9A4.5 4.5 0 0 0 11 7.5c-.3 0-.6 0-.9.1L7.8 5.3C9.1 5.1 10.5 5 12 5z"/></svg>';
function pwEnhance(root) {
  if (!root || !root.querySelectorAll) return;
  var list = root.querySelectorAll('input[type="password"]:not([data-pw]), input[data-pw-shown="1"]:not([data-pw])');
  for (var i = 0; i < list.length; i++) (function (inp) {
    inp.setAttribute("data-pw", "1");
    var wrap = document.createElement("span");
    wrap.className = "pwWrap";
    wrap.style.cssText = "position:relative;display:block;width:100%";
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);
    inp.style.paddingRight = "38px";
    var b = document.createElement("button");
    b.type = "button"; b.className = "pwEye"; b.innerHTML = PW_EYE;
    b.setAttribute("aria-label", "Show password"); b.title = "Show password";
    b.style.cssText = "position:absolute;right:4px;top:50%;transform:translateY(-50%);width:30px;height:28px;padding:0;margin:0;border:0;border-radius:6px;" +
                      "background:transparent;color:#9aa0ac;cursor:pointer;display:flex;align-items:center;justify-content:center";
    b.addEventListener("mousedown", function (e) { e.preventDefault(); });              // keep the caret in the box
    b.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      var show = inp.type === "password";
      inp.type = show ? "text" : "password";
      inp.setAttribute("data-pw-shown", show ? "1" : "0");
      b.innerHTML = show ? PW_EYE_OFF : PW_EYE;
      b.setAttribute("aria-label", show ? "Hide password" : "Show password"); b.title = show ? "Hide password" : "Show password";
      b.style.color = show ? "#ffd35a" : "#9aa0ac";
      try { inp.focus(); var n = inp.value.length; inp.setSelectionRange(n, n); } catch (x) {}
    });
    b.addEventListener("keydown", function (e) { e.stopPropagation(); });            // Enter/Space toggles, not the game
    wrap.appendChild(b);
  })(list[i]);
}
// hide again when a form is submitted / the panel closes (nothing stays readable on screen)
function pwHideAll() {
  var l = document.querySelectorAll('input[data-pw-shown="1"]');
  for (var i = 0; i < l.length; i++) { l[i].type = "password"; l[i].setAttribute("data-pw-shown", "0"); var b = l[i].parentNode && l[i].parentNode.querySelector(".pwEye"); if (b) { b.innerHTML = PW_EYE; b.style.color = "#9aa0ac"; b.title = "Show password"; } }
}
document.addEventListener("DOMContentLoaded", function () {
  pwEnhance(document);
  if (typeof MutationObserver !== "undefined" && document.body) {
    new MutationObserver(function (muts) { for (var i = 0; i < muts.length; i++) for (var j = 0; j < muts[i].addedNodes.length; j++) { var n = muts[i].addedNodes[j]; if (n.nodeType === 1) pwEnhance(n.parentNode || n); } })
      .observe(document.body, { childList: true, subtree: true });
  }
  document.addEventListener("submit", pwHideAll, true);
});
