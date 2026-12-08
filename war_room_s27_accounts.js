// =====================================================================
// WAR ROOM - STEP 27: ACCOUNTS v4 + RUN SAVE + DAILY v2 (Phase 2)
//   * Sign-in screen: username OR email, optional email at sign-up, a 13+
//     confirmation, "Forgot password?" (email link), recovery codes, and
//     "Sign in with Google" when the server has a Google client id.
//   * Account page (Options > Account): email, password, recovery codes,
//     delete account, privacy policy.
//   * Run save: your campaign is saved at the start of every level (to
//     your account, or this browser for guests) - PLAY > Continue.
//   * Daily: the server's daily settings (so a day can be hand-made), past
//     winners, and the server rejects impossible scores.
// =====================================================================

acct.info = null;              // { email, hasEmail, google, friendCode, hasPassword, codesLeft }
acct.googleId = null;
acct.mail = false;

// ping now also tells us about Google + email support
var _s27_detectServer = detectServer;
detectServer = function (cb) {
  if (acct.serverChecked) { cb(acct.mode === "server"); return; }
  var fileProto = (typeof location !== "undefined" && location.protocol === "file:");
  if (fileProto) { acct.serverChecked = true; acct.mode = "local"; cb(false); return; }
  apiCall("ping", {}, function (err, j) {
    acct.serverChecked = true;
    acct.mode = (!err && j && j.ok && j.v >= 3) ? "server" : "local";
    if (j && j.ok) { acct.googleId = j.googleClientId || null; acct.mail = !!j.mail; }
    cb(acct.mode === "server");
  });
};

// remember the account details the server sends with every login
var _s27_finishLogin = finishLogin;
finishLogin = function (name, token, mode, data, remember) {
  _s27_finishLogin(name, token, mode, data, remember);
  acct.info = mode === "server" && data ? { email: data.email, hasEmail: !!data.hasEmail, google: !!data.google, friendCode: data.friendCode || null,
                                             hasPassword: data.hasPassword !== false, codesLeft: data.codesLeft } : null;
  if (mode === "server" && data && data.run !== undefined) runSaveCache = data.run || null;
  else runSaveCache = loadLocalRun();
};
// BUG FIX (since Step 15): the boot sequence called playAsGuest(), which wiped the
// stored session before the loading screen could read it - "Keep me signed in"
// never survived a reload.  During boot (and while a stored session is being
// resumed) the session is now kept.
var s27Booted = false;
var _s27_playAsGuest = playAsGuest;
playAsGuest = function () {
  var keepL = null, keepS = null;
  if (!s27Booted || acct.resuming) { try { keepL = localStorage.getItem(SESSION_KEY); keepS = sessionStorage.getItem(SESSION_KEY); } catch (e) {} }
  _s27_playAsGuest();
  try { if (keepL) localStorage.setItem(SESSION_KEY, keepL); if (keepS) sessionStorage.setItem(SESSION_KEY, keepS); } catch (e) {}
  acct.info = null; runSaveCache = loadLocalRun();
};
var _s27_resumeSession = resumeSession;
resumeSession = function (ses) { acct.resuming = true; try { _s27_resumeSession(ses); } finally { acct.resuming = false; } };
document.addEventListener("DOMContentLoaded", function () { s27Booted = true; });

// ---------------------------------------------------------------------
// SIGN-IN SCREEN additions
// ---------------------------------------------------------------------
function el$(id) { return document.getElementById(id); }
var _s27_buildAuthUi = buildAuthUi;
buildAuthUi = function () {
  var fresh = !authUi;
  _s27_buildAuthUi();
  if (!fresh || !authUi) return;
  var css = document.createElement("style");
  css.textContent =
    "#authPanel input[type=email]{width:100%;box-sizing:border-box;padding:9px 10px;border-radius:7px;border:1px solid #3a3f4d;background:#0c0d12;color:#fff;font:600 16px Rajdhani,Arial;outline:none}" +
    "#authPanel .links{display:flex;justify-content:space-between;margin-top:8px;font-size:13px}" +
    "#authPanel .links a{color:#56ccf2;cursor:pointer;text-decoration:none}#authPanel .links a:hover{text-decoration:underline}" +
    "#authPanel .codes{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0;font:700 16px monospace;color:#ffe08a;text-align:center}" +
    "#authPanel .codes div{background:#0c0d12;border:1px solid #3a3f4d;border-radius:6px;padding:6px}" +
    "#authPanel .note{font-size:13px;color:#c8ccd4;margin:6px 0}" +
    "#authPanel .view{display:none}#authPanel .view.on{display:block}" +
    "#authPanel #gWrap{display:flex;justify-content:center;margin-top:10px;min-height:0}" +
    "#authPanel .small{font-size:12px;color:#7d8494;margin-top:6px;text-align:center}#authPanel .small a{color:#9aa0ac}";
  document.head.appendChild(css);
  var form = el$("authForm");
  // username label + email + age
  var lbl = form.querySelector("label[for=authUser]");
  if (lbl) lbl.id = "authUserLbl";
  var extra = document.createElement("div");
  extra.id = "regExtra"; extra.style.display = "none";
  extra.innerHTML = '<label for="authEmail">EMAIL (OPTIONAL - FOR PASSWORD RESET)</label><input type="email" id="authEmail" maxlength="120" autocomplete="email" spellcheck="false">' +
    '<div class="row"><input type="checkbox" id="authAge"><label for="authAge" style="margin:0;color:#c8ccd4;font-size:14px">I am 13 or older</label></div>';
  form.insertBefore(extra, el$("authGo"));
  var links = document.createElement("div");
  links.className = "links"; links.id = "authLinks";
  links.innerHTML = '<a id="lnkForgot">Forgot password?</a><a id="lnkCode">Use a recovery code</a>';
  form.appendChild(links);
  var g = document.createElement("div"); g.id = "gWrap";
  el$("authGuest").parentNode.insertBefore(g, el$("authGuest"));
  var small = document.createElement("div"); small.className = "small";
  small.innerHTML = 'By creating an account you agree to the <a href="privacy.html" target="_blank" rel="noopener">privacy policy</a>.';
  el$("authMode").parentNode.appendChild(small);
  // extra views: forgot / recovery code / codes after sign-up / Google username
  var views = document.createElement("div");
  views.innerHTML =
    '<div class="view" id="vForgot"><label for="fWho">USERNAME OR EMAIL</label><input type="text" id="fWho" maxlength="120">' +
    '<div class="note">We email a one-time link (valid 45 minutes) to the address on the account.</div>' +
    '<button class="go" id="fGo" type="button">SEND RESET LINK</button><div class="links"><a class="back">Back to sign in</a></div></div>' +
    '<div class="view" id="vCode"><label for="cName">USERNAME</label><input type="text" id="cName" maxlength="20">' +
    '<label for="cCode">RECOVERY CODE</label><input type="text" id="cCode" maxlength="12" spellcheck="false" placeholder="abcd-efgh">' +
    '<label for="cPass">NEW PASSWORD</label><input type="password" id="cPass" maxlength="72" autocomplete="new-password">' +
    '<button class="go" id="cGo" type="button">SET NEW PASSWORD</button><div class="links"><a class="back">Back to sign in</a></div></div>' +
    '<div class="view" id="vCodes"><div class="note"><b>Save these recovery codes.</b> Each one can reset your password once if you ever forget it - even without email. They will not be shown again.</div>' +
    '<div class="codes" id="codeList"></div><button class="guest" id="codesCopy" type="button">Copy codes</button><button class="go" id="codesDone" type="button">I SAVED THEM - CONTINUE</button></div>' +
    '<div class="view" id="vGName"><div class="note">Signed in with Google. Choose your player name:</div><label for="gName">USERNAME</label><input type="text" id="gName" maxlength="20">' +
    '<div class="row"><input type="checkbox" id="gAge"><label for="gAge" style="margin:0;color:#c8ccd4;font-size:14px">I am 13 or older</label></div>' +
    '<button class="go" id="gGo" type="button">CREATE PLAYER</button><div class="links"><a class="back">Back to sign in</a></div></div>';
  authUi.el.insertBefore(views, el$("authGuest"));

  function show(view) {
    var main = !view;
    ["authForm", "gWrap", "authGuest"].forEach(function (id) { var e = el$(id); if (e) e.style.display = main ? "" : "none"; });
    authUi.el.querySelector(".tabs").style.display = main ? "" : "none";
    ["vForgot", "vCode", "vCodes", "vGName"].forEach(function (id) { el$(id).className = "view" + (id === view ? " on" : ""); });
    authUi.msg("");
  }
  authUi.show = show;
  Array.prototype.forEach.call(authUi.el.querySelectorAll("a.back"), function (a) { a.onclick = function () { show(null); }; });
  el$("lnkForgot").onclick = function () { show("vForgot"); el$("fWho").value = el$("authUser").value; };
  el$("lnkCode").onclick = function () { show("vCode"); el$("cName").value = el$("authUser").value; };
  // tab switch: register extras + label
  var tabSync = function () {
    var reg = authUi.mode === "register";
    extra.style.display = reg ? "block" : "none";
    el$("authLinks").style.display = reg ? "none" : "flex";
    if (lbl) lbl.textContent = reg ? "USERNAME" : "USERNAME OR EMAIL";
  };
  var t1 = el$("tabLogin").onclick, t2 = el$("tabReg").onclick;
  el$("tabLogin").onclick = function () { t1(); tabSync(); };
  el$("tabReg").onclick = function () { t2(); tabSync(); };
  tabSync();
  // submit: register sends email + age, shows recovery codes
  form.onsubmit = function (ev) {
    ev.preventDefault();
    if (acct.busy) return false;
    var u = el$("authUser").value.trim(), p = el$("authPass").value, rem = el$("authRemember").checked;
    var reg = authUi.mode === "register";
    if (reg && p !== el$("authPass2").value) { authUi.msg("The passwords do not match."); playSfx("ui_error"); return false; }
    if (reg && !el$("authAge").checked) { authUi.msg("Please confirm you are 13 or older."); playSfx("ui_error"); return false; }
    acct.busy = true; el$("authGo").disabled = true; authUi.msg("...", true);
    var done = function (err, codes) {
      acct.busy = false; el$("authGo").disabled = false;
      if (err) { authUi.msg(err); playSfx("ui_error"); return; }
      el$("authPass").value = ""; el$("authPass2").value = "";
      playSfx("toast");
      if (codes && codes.length) { showCodes(codes); return; }
      authUi.msg(reg ? "Welcome, " + currentAccount + "!" : "Welcome back, " + currentAccount + ".", true);
      setTimeout(closeAuthScreen, 450);
    };
    if (reg) registerV4(u, p, el$("authEmail").value.trim(), rem, done);
    else accountLogin(u, p, rem, function (err) { done(err); });
    return false;
  };
  function showCodes(codes) {
    show("vCodes");
    el$("codeList").innerHTML = codes.map(function (c) { return "<div>" + c + "</div>"; }).join("");
    el$("codesCopy").onclick = function () {
      var txt = "War Room recovery codes for " + currentAccount + ":\n" + codes.join("\n");
      try { navigator.clipboard.writeText(txt); el$("codesCopy").textContent = "Copied!"; } catch (e) { el$("codesCopy").textContent = "Copy failed - write them down"; }
    };
    el$("codesDone").onclick = function () { show(null); closeAuthScreen(); };
  }
  authUi.showCodes = showCodes;
  el$("fGo").onclick = function () {
    var who = el$("fWho").value.trim();
    if (!who) { authUi.msg("Enter your username or email."); return; }
    el$("fGo").disabled = true;
    apiCall("forgot", { name: who }, function (err, j) {
      el$("fGo").disabled = false;
      if (err || !j) { authUi.msg("Could not reach the server."); return; }
      if (!j.ok) { authUi.msg(j.message || "Email reset is not available."); return; }
      authUi.msg("If that account has an email, a reset link is on its way.", true);
    });
  };
  el$("cGo").onclick = function () {
    var n = el$("cName").value.trim(), c = el$("cCode").value.trim(), np = el$("cPass").value;
    el$("cGo").disabled = true;
    apiCall("recover", { name: n, code: c, pass: np }, function (err, j) {
      el$("cGo").disabled = false;
      if (err || !j) { authUi.msg("Could not reach the server."); return; }
      if (!j.ok) { authUi.msg(j.message || "That did not work."); return; }
      finishLogin(j.name, j.token, "server", j, el$("authRemember").checked);
      authUi.msg("Password changed. " + j.codesLeft + " recovery codes left.", true);
      setTimeout(function () { show(null); closeAuthScreen(); }, 1200);
    });
  };
  el$("gGo").onclick = function () {
    if (!el$("gAge").checked) { authUi.msg("Please confirm you are 13 or older."); return; }
    el$("gGo").disabled = true;
    apiCall("google_register", { ticket: authUi.gTicket, name: el$("gName").value.trim(), age13: 1, profile: guestProfileSnapshot() }, function (err, j) {
      el$("gGo").disabled = false;
      if (err || !j) { authUi.msg("Could not reach the server."); return; }
      if (!j.ok) { authUi.msg(j.error === "taken" ? "That username is taken." : (j.message || "That did not work.")); return; }
      finishLogin(j.name, j.token, "server", j, true);
      showCodes(j.recovery || []);
    });
  };
};

function registerV4(name, pass, email, remember, cb) {
  detectServer(function (server) {
    if (!server) { accountRegister(name, pass, remember, function (err) { cb(err); }); return; }
    apiCall("register", { name: name, pass: pass, email: email, age13: 1, profile: guestProfileSnapshot() }, function (err, j) {
      if (err || !j) { cb("Could not reach the server."); return; }
      if (!j.ok) { cb(j.error === "taken" ? "That username is taken." : (j.message || "Registration failed.")); return; }
      finishLogin(j.name, j.token, "server", j, remember);
      cb(null, j.recovery);
    });
  });
}

// Google button + local-mode trimming each time the screen opens
var _s27_openAuthScreen = openAuthScreen;
openAuthScreen = function () {
  _s27_openAuthScreen();
  if (!authUi) return;
  if (authUi.show) authUi.show(null);
  detectServer(function (server) {
    var modeEl = el$("authMode");
    if (modeEl) modeEl.textContent = server ? "Online account: saved on the game server." : "No account server found - accounts are saved in THIS browser only.";
    el$("authLinks") && (el$("lnkForgot").style.visibility = server ? "visible" : "hidden", el$("lnkCode").style.visibility = server ? "visible" : "hidden");
    if (server && acct.googleId) mountGoogleButton();
  });
};
function mountGoogleButton() {
  var wrap = el$("gWrap");
  if (!wrap || wrap.dataset.done) return;
  var go = function () {
    try {
      google.accounts.id.initialize({ client_id: acct.googleId, callback: onGoogleCredential, ux_mode: "popup" });
      google.accounts.id.renderButton(wrap, { theme: "filled_black", size: "medium", text: "continue_with", shape: "pill", width: 260 });
      wrap.dataset.done = "1";
    } catch (e) {}
  };
  if (window.google && google.accounts && google.accounts.id) { go(); return; }
  var s = document.createElement("script");
  s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.onload = go;
  document.head.appendChild(s);
}
function onGoogleCredential(resp) {
  authUi.msg("...", true);
  apiCall("google_login", { credential: resp.credential }, function (err, j) {
    if (err || !j) { authUi.msg("Could not reach the server."); return; }
    if (j.ok) { finishLogin(j.name, j.token, "server", j, true); authUi.msg("Welcome back, " + j.name + ".", true); setTimeout(closeAuthScreen, 450); return; }
    if (j.error === "need_name") { authUi.gTicket = j.ticket; authUi.show("vGName"); el$("gName").value = j.suggest || ""; return; }
    authUi.msg("Google sign-in failed.");
  });
}

// ---------------------------------------------------------------------
// ACCOUNT PAGE + small HTML dialogs
// ---------------------------------------------------------------------
var dlgEl = null;
function dialog(title, fields, button, onOk, note) {
  if (!dlgEl) {
    dlgEl = document.createElement("div");
    dlgEl.id = "wrDialog";
    dlgEl.style.cssText = "position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(360px,86%);padding:18px 20px;background:linear-gradient(180deg,rgba(26,28,38,.97),rgba(10,11,16,.97));" +
      "border:1px solid rgba(242,201,76,.5);border-radius:12px;color:#e8e8ee;font-family:Rajdhani,Arial,sans-serif;z-index:6;display:none;line-height:1.3";
    (document.getElementById("stage") || document.body).appendChild(dlgEl);
  }
  var h = '<div style="font:400 20px \'Black Ops One\',Arial;color:#f2c94c;margin-bottom:8px">' + title + "</div>";
  if (note) h += '<div style="font-size:14px;color:#c8ccd4;margin-bottom:6px">' + note + "</div>";
  fields.forEach(function (f, i) {
    h += '<label style="display:block;font-size:13px;color:#9aa0ac;margin:8px 0 3px">' + f.label + "</label>" +
         '<input id="dlgF' + i + '" type="' + (f.type || "text") + '" value="' + (f.value || "").replace(/"/g, "&quot;") + '" maxlength="120" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:7px;border:1px solid #3a3f4d;background:#0c0d12;color:#fff;font:600 16px Rajdhani,Arial">';
  });
  h += '<div id="dlgMsg" style="min-height:18px;margin-top:8px;font-size:14px;color:#ff8a7a"></div>' +
       '<div style="display:flex;gap:8px;margin-top:6px"><button id="dlgCancel" type="button" style="flex:1;padding:9px;border-radius:8px;border:1px solid #3a3f4d;background:#15171e;color:#c8ccd4;font:700 15px Rajdhani;cursor:pointer">Cancel</button>' +
       '<button id="dlgOk" type="button" style="flex:1;padding:9px;border-radius:8px;border:none;background:' + (button.danger ? "#8a2c2c" : "#2d7a52") + ';color:#fff;font:700 15px Rajdhani;cursor:pointer">' + button.text + "</button></div>";
  dlgEl.innerHTML = h;
  dlgEl.style.display = "block";
  var close = function () { dlgEl.style.display = "none"; try { canvas.focus(); } catch (e) {} };
  el$("dlgCancel").onclick = close;
  el$("dlgOk").onclick = function () {
    var vals = fields.map(function (f, i) { return el$("dlgF" + i).value; });
    onOk(vals, function (err) { if (err) el$("dlgMsg").textContent = err; else close(); });
  };
  setTimeout(function () { var f = el$("dlgF0"); if (f) f.focus(); }, 30);
}
function dialogOpen() { return !!(dlgEl && dlgEl.style.display === "block"); }
function refreshAccount() {
  if (acct.mode !== "server" || !acct.token) return;
  apiCall("account", { token: acct.token }, function (err, j) {
    if (!err && j && j.ok) acct.info = { email: j.email, hasEmail: j.hasEmail, google: j.google, friendCode: j.friendCode, hasPassword: j.hasPassword, codesLeft: j.codesLeft };
  });
}
function showCodesOnCanvasDialog(codes) {
  dialog("Recovery codes", [], { text: "Copy and close" }, function (v, done) {
    try { navigator.clipboard.writeText("War Room recovery codes for " + currentAccount + ":\n" + codes.join("\n")); } catch (e) {}
    done();
  }, "Each code resets your password once. Save them somewhere safe:<br><b style='font-family:monospace;color:#ffe08a;font-size:15px'>" + codes.join("<br>") + "</b>");
}
MENU_PAGES.account = function () {
  titleText("ACCOUNT", CANVAS_W / 2, 40, 30, { blur: 14 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "options"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  var x = 120, w = 400, y = 66;
  drawPanel(x, y, w, 392, 14);
  if (!currentAccount) {
    labelText("You are playing as a guest.", CANVAS_W / 2, y + 60, 15, "#e8e8ee");
    labelText("Guest progress stays in this browser only.", CANVAS_W / 2, y + 84, 12, "#9aa0ac");
    drawMenuButton("Sign in or create an account", x + 60, y + 120, w - 120, 34, function () { openAuthScreen(); }, "rgba(46,110,70,0.95)", "#8ae0b0");
    drawMenuButton("Privacy policy", x + 120, y + 330, w - 240, 26, function () { window.open("privacy.html", "_blank"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
    return;
  }
  var I = acct.info || {}, server = acct.mode === "server";
  labelText(currentAccount, x + 20, y + 34, 22, "#f2c94c", "left", 700);
  labelText(server ? "Online account" + (I.google ? "  -  Google linked" : "") : "Saved in this browser only", x + 20, y + 54, 11, server ? "#6fcf97" : "#9aa0ac", "left", 700);
  if (server) {
    labelText("EMAIL", x + 20, y + 86, 10, "#8a909c", "left", 700);
    labelText(I.hasEmail ? I.email : "none - add one so you can reset your password", x + 90, y + 86, 12, I.hasEmail ? "#e8e8ee" : "#e0a060", "left", 600);
    labelText("FRIEND CODE", x + 20, y + 108, 10, "#8a909c", "left", 700);
    labelText(I.friendCode || "-", x + 110, y + 108, 13, "#56ccf2", "left", 700);
    labelText("RECOVERY", x + 20, y + 130, 10, "#8a909c", "left", 700);
    labelText((I.codesLeft === undefined ? "?" : I.codesLeft) + " unused codes", x + 110, y + 130, 12, "#e8e8ee", "left", 600);
    var bx = x + 20, bw = (w - 50) / 2, by = y + 152;
    drawMenuButton(I.hasEmail ? "Change email" : "Add email", bx, by, bw, 30, function () {
      dialog(I.hasEmail ? "Change email" : "Add email", [{ label: "EMAIL (leave empty to remove)", type: "email" }, { label: "CURRENT PASSWORD", type: "password" }], { text: "Save" }, function (v, done) {
        apiCall("account_update", { token: acct.token, email: v[0], pass: v[1] }, function (err, j) { if (err || !j || !j.ok) { done((j && j.message) || "Could not save."); return; } refreshAccount(); done(); });
      });
    }, "rgba(36,60,90,0.95)", "#56ccf2");
    drawMenuButton("Change password", bx + bw + 10, by, bw, 30, function () {
      dialog("Change password", [{ label: "CURRENT PASSWORD", type: "password" }, { label: "NEW PASSWORD", type: "password" }, { label: "NEW PASSWORD AGAIN", type: "password" }], { text: "Save" }, function (v, done) {
        if (v[1] !== v[2]) { done("The new passwords do not match."); return; }
        apiCall("account_update", { token: acct.token, pass: v[0], newPass: v[1] }, function (err, j) { if (err || !j || !j.ok) { done((j && j.message) || "Could not save."); return; } done(); });
      });
    }, "rgba(36,60,90,0.95)", "#56ccf2");
    drawMenuButton("New recovery codes", bx, by + 40, bw, 30, function () {
      dialog("New recovery codes", [{ label: "CURRENT PASSWORD", type: "password" }], { text: "Make new codes" }, function (v, done) {
        apiCall("account_update", { token: acct.token, pass: v[0], newCodes: 1 }, function (err, j) {
          if (err || !j || !j.ok) { done((j && j.message) || "Could not make codes."); return; }
          done(); refreshAccount(); setTimeout(function () { showCodesOnCanvasDialog(j.recovery); }, 50);
        });
      }, "Your old codes stop working.");
    }, "rgba(70,60,20,0.95)", "#ffd35a");
    drawMenuButton("Delete account", bx + bw + 10, by + 40, bw, 30, function () {
      var fields = I.hasPassword ? [{ label: "PASSWORD", type: "password" }] : [{ label: "TYPE YOUR USERNAME TO CONFIRM" }];
      dialog("Delete account", fields, { text: "Delete forever", danger: true }, function (v, done) {
        apiCall("account_delete", { token: acct.token, pass: v[0], confirm: v[0] }, function (err, j) {
          if (err || !j || !j.ok) { done((j && j.message) || "Could not delete."); return; }
          done(); clearSession(); playAsGuest(); menuPage = "main";
        });
      }, "This removes your account, trophies, saves and leaderboard scores. It cannot be undone.");
    }, "rgba(90,30,30,0.95)", "#ff8a7a");
  } else {
    labelText("This account lives in this browser. Host the game with node server.js", x + 20, y + 90, 11, "#9aa0ac", "left", 600);
    labelText("(or on Railway) for online accounts, email reset and leaderboards.", x + 20, y + 106, 11, "#9aa0ac", "left", 600);
  }
  drawMenuButton("Sign out", x + 20, y + 330, (w - 50) / 2, 28, logoutAccount, "rgba(60,40,40,0.95)", "#ff8a7a");
  drawMenuButton("Privacy policy", x + 30 + (w - 50) / 2, y + 330, (w - 50) / 2, 28, function () { window.open("privacy.html", "_blank"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
};
// Options: the "Sign out" button becomes "Account"; guests get "Sign in"
var _s27_drawMenuButton = drawMenuButton;
drawMenuButton = function (label, x, y, w, h, onClick, color, border, disabled) {
  if (typeof label === "string" && label.indexOf("Sign out (") === 0 && menuPage === "options") {
    label = "Account: " + currentAccount; onClick = function () { menuPage = "account"; refreshAccount(); };
    color = "rgba(36,60,90,0.95)"; border = "#56ccf2";
  }
  return _s27_drawMenuButton(label, x, y, w, h, onClick, color, border, disabled);
};
var _s27_drawOptionsPage = drawOptionsPage;
drawOptionsPage = function () {
  _s27_drawOptionsPage();
  if (!currentAccount) drawMenuButton("Sign in or create an account", 336, 228, 268, 22, function () { openAuthScreen(); }, "rgba(46,110,70,0.95)", "#8ae0b0");
};
// keys must not reach the game while a dialog is open
document.addEventListener("DOMContentLoaded", function () {
  var prev = document.onkeydown;
  document.onkeydown = function (event) {
    if (dialogOpen()) { if (event.code === "Escape" && dlgEl) { dlgEl.style.display = "none"; } return; }
    prev(event);
  };
});

// ---------------------------------------------------------------------
// RUN SAVE (campaign, saved at the start of every level)
// ---------------------------------------------------------------------
var RUN_SAVE_V = 1;
var runSaveCache = null;
function runKey() { return "warroom_run_" + (currentAccount ? currentAccount.toLowerCase() : "guest"); }
function loadLocalRun() { try { var o = JSON.parse(localStorage.getItem(runKey())); return o && o.v === RUN_SAVE_V ? o : null; } catch (e) { return null; } }
function snapshotRun() {
  return { v: RUN_SAVE_V, mode: "campaign", level: level, levelName: levelName(), xp: xp, character: settings.character,
           perks: JSON.parse(JSON.stringify(perkRanks)), perkHistory: perkHistory.slice(), ults: ultUnlocked.slice(), ult: ultSelected,
           tokens: run26.tokens, hardcore: run26.hardcore, gadget: { type: gadget.type, charges: gadget.charges },
           hp: Math.round(playerHealth), armor: Math.round(playerArmor), savedAt: new Date().toISOString() };
}
function storeRun(run) {
  runSaveCache = run;
  try { if (run) localStorage.setItem(runKey(), JSON.stringify(run)); else localStorage.removeItem(runKey()); } catch (e) {}
  if (acct.mode === "server" && acct.token) apiCall("save_run", { token: acct.token, run: JSON.stringify(run) }, function () {});
}
function clearRunSave() { if (runSaveCache || loadLocalRun()) storeRun(null); }
var _runSaveWait = -1, _runPrevState = null;
PRE_FRAME.push(function () {
  if (gameState === "doors" && _runPrevState !== "doors" && roomStage === 1 && gameMode === "campaign") _runSaveWait = 6;
  if (_runSaveWait > 0 && --_runSaveWait === 0) { if (gameState === "doors" && gameMode === "campaign") storeRun(snapshotRun()); }
  if (gameState === "gameComplete" && _runPrevState !== "gameComplete" && gameMode === "campaign") clearRunSave();
  _runPrevState = gameState;
});
// the run ends for good: hardcore death or no tokens left
var _s27_enterGhostRealm = enterGhostRealm;
enterGhostRealm = function (kind) {
  if (kind === "campaign" && gameMode === "campaign" && (run26.hardcore || run26.tokens <= 0)) clearRunSave();
  return _s27_enterGhostRealm(kind);
};
function continueRun() {
  var r = runSaveCache;
  if (!r) return;
  transition(function () {
    paused = false; pausedState = null; pausedEncounterType = null;
    if (r.character && characterExists(r.character)) { settings.character = r.character; preloadCharacter(r.character); }
    restartGame();
    gameMode = "campaign";
    level = Math.max(1, Math.min(LEVELS_TOTAL, r.level | 0));
    xp = r.xp || 0;
    perkRanks = JSON.parse(JSON.stringify(r.perks || {}));
    recomputeStats();
    perkHistory = (r.perkHistory || []).slice(); snapPerks();
    ultUnlocked = (r.ults || []).slice(); ultSelected = r.ult || ultUnlocked[0] || null;
    run26.tokens = r.tokens === undefined ? 3 : r.tokens; run26.hardcore = !!r.hardcore;
    if (r.gadget && r.gadget.type) { gadget.type = r.gadget.type; gadget.charges = r.gadget.charges; } else { gadget.type = null; gadget.charges = 0; }
    syncGadgetSlot();
    startLevelDoors();
    playerHealth = Math.min(maxHealth, Math.max(1, r.hp || maxHealth)); playerArmor = Math.min(r.armor || 0, 60 + (stats.startArmor || 0));
    showTitleCard("CONTINUE  -  LEVEL " + level, levelName().toUpperCase(), "l" + level);
  });
}
var _s27_playPage = MENU_PAGES.play;
MENU_PAGES.play = function () {
  _s27_playPage();
  var r = runSaveCache;
  if (!r) return;
  var C = null; for (var i = 0; i < CHARACTERS.length; i++) if (CHARACTERS[i].id === r.character) C = CHARACTERS[i];
  var txt = "Continue: Level " + r.level + " - " + (r.levelName || "") + "  (" + (C ? C.name : r.character) + (r.hardcore ? ", Hardcore" : ", " + r.tokens + " tokens") + ")";
  drawMenuButton(txt, 70, 448, CANVAS_W - 140, 26, continueRun, "rgba(36,60,90,0.95)", "#56ccf2");
};

// ---------------------------------------------------------------------
// DAILY v2: server settings, past winners
// ---------------------------------------------------------------------
var dailyServerCfg = {};          // date -> config from the server
var dailyHistory = null, dailyView = "today";
function fetchDailyCfg(date, cb) {
  if (dailyServerCfg[date] || acct.mode !== "server") { if (cb) cb(); return; }
  apiCall("daily_config", { date: date }, function (err, j) { if (!err && j && j.ok) dailyServerCfg[date] = j; if (cb) cb(); });
}
var _s27_dailySetup = dailySetup;
dailySetup = function (date) {
  var s = dailyServerCfg[date];
  if (s) return { date: date, levels: s.levels.slice(), mutators: s.mutators.slice(), fighter: s.fighter, seed: s.seed, note: s.note || "", custom: !!s.custom };
  return _s27_dailySetup(date);
};
var _s27_dailyFetchBoard = dailyFetchBoard;
dailyFetchBoard = function () {
  _s27_dailyFetchBoard();
  detectServer(function (ok) {
    if (!ok) return;
    fetchDailyCfg(todayStr());
    apiCall("daily_history", {}, function (err, j) { if (!err && j && j.ok) dailyHistory = j.days; });
  });
};
var _s27_startDaily = startDaily;
startDaily = function () { fetchDailyCfg(todayStr(), function () { _s27_startDaily(); }); };
var _s27_dailyPage = MENU_PAGES.daily;
MENU_PAGES.daily = function () {
  var cfg = dailySetup(todayStr());
  // draw the base page with the board hidden when the history tab is open
  var keep = dailyBoard.rows, keepOnline = dailyBoard.online, keepLoading = dailyBoard.loading;
  if (dailyView === "history") { dailyBoard.rows = []; dailyBoard.loading = true; }
  var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
  ctx.fillText = function (t) {
    if (t === "LEADERBOARD" || (dailyView === "history" && (t === "loading..." || t === "online" || t === "this device only" || /^Your best today|^You have not played/.test(t)))) return;
    return f.apply(ctx, arguments);
  };
  try { _s27_dailyPage(); } finally { if (own) ctx.fillText = f; else delete ctx.fillText; dailyBoard.rows = keep; dailyBoard.online = keepOnline; dailyBoard.loading = keepLoading; }
  var rx = 330, rw = 292, y = 72;
  drawMenuButton("Today", rx + 10, y + 6, 70, 20, function () { dailyView = "today"; }, dailyView === "today" ? "rgba(214,160,30,1)" : "rgba(30,34,46,0.95)", dailyView === "today" ? "#ffffff" : "#8a909c");
  drawMenuButton("Past winners", rx + 86, y + 6, 104, 20, function () { dailyView = "history"; if (!dailyHistory) dailyFetchBoard(); }, dailyView === "history" ? "rgba(214,160,30,1)" : "rgba(30,34,46,0.95)", dailyView === "history" ? "#ffffff" : "#8a909c");
  if (cfg.note) {
    ctx.save(); ctx.font = ufont(10, 700); ctx.fillStyle = "#ffd35a"; ctx.textAlign = "right";
    ctx.fillText("SPECIAL: " + cfg.note.toUpperCase(), 18 + 300 - 14, y + 22, 170); ctx.restore();
  }
  if (dailyView !== "history") return;
  if (!dailyHistory) { labelText(acct.mode === "server" ? "loading..." : "Past winners need the online server.", rx + rw / 2, y + 120, 12, "#9aa0ac"); return; }
  for (var i = 0; i < dailyHistory.length; i++) {
    var D = dailyHistory[i], ry = y + 36 + i * 44;
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.06)"; ctx.fillRect(rx + 10, ry, rw - 20, 40);
    labelText(D.date + (i === 0 ? "  (yesterday)" : ""), rx + 18, ry + 15, 10, i === 0 ? "#ffd35a" : "#9aa0ac", "left", 700);
    labelText("Levels " + D.cfg.levels.join(" / "), rx + rw - 18, ry + 15, 10, "#8a909c", "right", 600);
    if (D.winner) {
      ctx.save(); ctx.font = ufont(13, 700); ctx.fillStyle = "#ffffff"; ctx.textAlign = "left"; ctx.fillText((i === 0 ? "♛ " : "") + D.winner.name, rx + 18, ry + 33, 170); ctx.restore();
      labelText(D.winner.score + (D.winner.complete ? "  ✓" : ""), rx + rw - 18, ry + 33, 13, "#f2c94c", "right", 700);
    } else labelText("no runs", rx + 18, ry + 33, 12, "#6b7280", "left", 600);
  }
};
// boot: grab today's settings once the server is known
PRE_FRAME.push(function () {
  if (!acct.serverChecked || acct._dailyBoot) return;
  acct._dailyBoot = true;
  if (acct.mode === "server") fetchDailyCfg(todayStr());
});

// ---------------------------------------------------------------------
// the sign-in panel never covers canvas text: compact layout, and the
// canvas title hides whenever the (taller) panel reaches it
// ---------------------------------------------------------------------
(function () {
  var css = "#authPanel{top:56%;max-height:94%;overflow-y:auto;padding:16px 20px 12px}#authPanel label{margin:5px 0 2px}" +
            "#authPanel input[type=text],#authPanel input[type=password],#authPanel input[type=email]{padding:6px 9px}#authPanel .go{margin-top:8px;padding:8px}" +
            "#authPanel .sub{margin-bottom:8px}#authPanel .tabs{margin-bottom:8px}";
  document.addEventListener("DOMContentLoaded", function () { if (!document.head || !document.head.appendChild) return; var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st); });
})();
function authPanelTopLogical() {
  if (!authUi || !authUi.el || authUi.el.style.display === "none" || !canvas.getBoundingClientRect) return 999;
  var c = canvas.getBoundingClientRect(), r = authUi.el.getBoundingClientRect();
  if (!c.height) return 999;
  return (r.top - c.top) / c.height * CANVAS_H;
}
var _s27_authHandler = STATE_HANDLERS.auth;
STATE_HANDLERS.auth = function () {
  var top = authPanelTopLogical();
  if (top > 104) { _s27_authHandler(); return; }
  var own = Object.prototype.hasOwnProperty.call(ctx, "fillText"), f = ctx.fillText;
  var ownS = Object.prototype.hasOwnProperty.call(ctx, "strokeText"), fs = ctx.strokeText;
  var hide = function (t) { return t === "WAR ROOM" || String(t).length === 1; };
  ctx.fillText = function (t) { if (hide(t)) return; return f.apply(ctx, arguments); };
  ctx.strokeText = function (t) { if (hide(t)) return; return fs.apply(ctx, arguments); };
  try { _s27_authHandler(); } finally { if (own) ctx.fillText = f; else delete ctx.fillText; if (ownS) ctx.strokeText = fs; else delete ctx.strokeText; }
};
var _s27_openAuthScreen2 = openAuthScreen;
openAuthScreen = function () { if (hudFx) hudFx.titleCard = null; return _s27_openAuthScreen2(); };
