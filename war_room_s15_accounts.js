// =====================================================================
// WAR ROOM - STEP 15: LOADING SCREEN + ACCOUNTS
//   * loading screen on first open: preloads art, fonts and sound with a
//     progress bar; any key / click skips it
//   * then: Sign in, Register (username + password) or Play as Guest
//   * accounts live in data/users.json on the server (api.php for PHP
//     hosting, or server.js for `node server.js`).  Passwords are stored
//     as salted PBKDF2-SHA256 hashes, never in plain text.
//   * no server reachable (e.g. opened from a file)?  Accounts fall back
//     to this browser only, and the screen says so.
//   * "Keep me signed in" restores the session next time.
//   * survival best is now part of each player's profile (leaderboard)
// =====================================================================

var API_URL = "api.php";
var SESSION_KEY = "warroom_session";
var LOCAL_USERS_KEY = "warroom_users_v3";
var acct = { mode: null, token: null, serverChecked: false, busy: false, leaderboard: null };

// ---------------------------------------------------------------------
// small SHA-256 (fallback when crypto.subtle is missing)
// ---------------------------------------------------------------------
function sha256Hex(ascii) {
  function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
  var mp = Math.pow, maxWord = mp(2, 32), result = "", words = [], i, j;
  var bitLen = ascii.length * 8, hash = [], k = [], primeCounter = 0, isComposite = {};
  for (var c = 2; primeCounter < 64; c++) {
    if (!isComposite[c]) {
      for (i = 0; i < 313; i += c) isComposite[i] = c;
      hash[primeCounter] = (mp(c, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mp(c, 1 / 3) * maxWord) | 0;
    }
  }
  hash = hash.slice(0, 8);
  ascii += "\x80";
  while (ascii.length % 64 - 56) ascii += "\x00";
  for (i = 0; i < ascii.length; i++) {
    j = ascii.charCodeAt(i);
    if (j >> 8) return null;
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = ((bitLen / maxWord) | 0);
  words[words.length] = (bitLen);
  for (j = 0; j < words.length;) {
    var w = words.slice(j, j += 16), oldHash = hash;
    hash = hash.slice(0, 8);
    for (i = 0; i < 64; i++) {
      var w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
      var temp1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ ((~e) & hash[6])) + k[i] +
        (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
      var temp2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
    }
    for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (i = 0; i < 8; i++) for (j = 3; j + 1; j--) { var b = (hash[i] >> (j * 8)) & 255; result += ((b < 16) ? 0 : "") + b.toString(16); }
  return result;
}

function utf8(s) { return unescape(encodeURIComponent(s)); }

function randomHex(n) {
  var out = "", a;
  try { a = new Uint8Array(n); (window.crypto || window.msCrypto).getRandomValues(a); } catch (e) { a = []; for (var i = 0; i < n; i++) a.push(Math.floor(Math.random() * 256)); }
  for (var j = 0; j < a.length; j++) out += (a[j] < 16 ? "0" : "") + a[j].toString(16);
  return out;
}

// local (browser-only) hash: PBKDF2 via WebCrypto when possible
function localHash(pass, salt, cb) {
  var subtle = (typeof window !== "undefined" && window.crypto && window.crypto.subtle) || null;
  if (subtle && typeof TextEncoder !== "undefined") {
    var enc = new TextEncoder();
    subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]).then(function (key) {
      return subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 60000, hash: "SHA-256" }, key, 256);
    }).then(function (bits) {
      var a = new Uint8Array(bits), h = "";
      for (var i = 0; i < a.length; i++) h += (a[i] < 16 ? "0" : "") + a[i].toString(16);
      cb("pbkdf2_sha256$60000$" + salt + "$" + h);
    }).catch(function () { cb(slowHash(pass, salt)); });
  } else cb(slowHash(pass, salt));
}
function slowHash(pass, salt) {
  var h = utf8(salt + ":" + pass);
  for (var i = 0; i < 1500; i++) h = sha256Hex(h + salt);
  return "sha256x1500$" + salt + "$" + h;
}
function localVerify(pass, stored, cb) {
  var parts = String(stored).split("$");
  if (parts[0] === "pbkdf2_sha256") localHash(pass, parts[2], function (h) { cb(h === stored); });
  else if (parts[0] === "sha256x1500") cb(slowHash(pass, parts[1]) === stored);
  else cb(false);
}

// ---------------------------------------------------------------------
// server API
// ---------------------------------------------------------------------
function apiCall(action, params, cb) {
  if (typeof fetch !== "function") { cb(new Error("no fetch")); return; }
  var body = new URLSearchParams();
  body.set("action", action);
  for (var k in params) if (params.hasOwnProperty(k)) body.set(k, typeof params[k] === "object" ? JSON.stringify(params[k]) : String(params[k]));
  fetch(API_URL, { method: "POST", body: body }).then(function (r) { return r.text(); }).then(function (t) {
    var j;
    try { j = JSON.parse(t); } catch (e) { throw new Error("not json"); }
    cb(null, j);
  }).catch(function (e) { cb(e); });
}

function detectServer(cb) {
  if (acct.serverChecked) { cb(acct.mode === "server"); return; }
  var fileProto = (typeof location !== "undefined" && location.protocol === "file:");
  if (fileProto) { acct.serverChecked = true; acct.mode = "local"; cb(false); return; }
  apiCall("ping", {}, function (err, j) {
    acct.serverChecked = true;
    acct.mode = (!err && j && j.ok && j.v >= 3) ? "server" : "local";
    cb(acct.mode === "server");
  });
}

// ---------------------------------------------------------------------
// local users db (browser only)
// ---------------------------------------------------------------------
function localDb() {
  try { var o = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY)); if (o && o.users) return o; } catch (e) {}
  return { version: 3, users: {} };
}
function saveLocalDb(db) { try { localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(db)); } catch (e) {} }

function validName(n) { return /^[A-Za-z0-9_\-]{3,20}$/.test(n); }

// ---------------------------------------------------------------------
// account actions (server first, local fallback)
// ---------------------------------------------------------------------
function accountRegister(name, pass, remember, cb) {
  if (!validName(name)) { cb("Usernames are 3-20 letters, numbers, _ or -."); return; }
  if (pass.length < 6) { cb("Passwords need at least 6 characters."); return; }
  var carry = guestProfileSnapshot();
  detectServer(function (server) {
    if (server) {
      apiCall("register", { name: name, pass: pass, profile: carry }, function (err, j) {
        if (err || !j) { cb("Could not reach the server."); return; }
        if (!j.ok) { cb(j.error === "taken" ? "That username is taken." : (j.message || "Registration failed.")); return; }
        finishLogin(j.name, j.token, "server", j, remember);
        cb(null);
      });
      return;
    }
    var db = localDb(), key = name.toLowerCase();
    if (db.users[key]) { cb("That username is taken (on this browser)."); return; }
    var salt = randomHex(16);
    localHash(pass, salt, function (h) {
      var now = new Date().toISOString();
      db.users[key] = { name: name, hash: h, created: now, lastLogin: now, logins: 1, profile: carry, trophies: [] };
      saveLocalDb(db);
      finishLogin(name, "local", "local", { profile: carry }, remember);
      cb(null);
    });
  });
}

function accountLogin(name, pass, remember, cb) {
  if (!name || !pass) { cb("Enter your username and password."); return; }
  detectServer(function (server) {
    if (server) {
      apiCall("login", { name: name, pass: pass }, function (err, j) {
        if (err || !j) { cb("Could not reach the server."); return; }
        if (!j.ok) { cb(j.error === "bad_login" ? "Wrong username or password." : (j.message || "Sign in failed.")); return; }
        finishLogin(j.name, j.token, "server", j, remember);
        cb(null);
      });
      return;
    }
    var db = localDb(), u = db.users[name.toLowerCase()];
    if (!u) { cb("Wrong username or password."); return; }
    localVerify(pass, u.hash, function (ok) {
      if (!ok) { cb("Wrong username or password."); return; }
      u.lastLogin = new Date().toISOString(); u.logins = (u.logins || 0) + 1;
      saveLocalDb(db);
      finishLogin(u.name, "local", "local", u, remember);
      cb(null);
    });
  });
}

function guestProfileSnapshot() {
  try { var raw = localStorage.getItem(GUEST_PROFILE_KEY); if (raw) return JSON.parse(raw); } catch (e) {}
  return null;
}

function storeSession(name, token, mode, remember) {
  var s = JSON.stringify({ name: name, token: token, mode: mode });
  try {
    if (remember) localStorage.setItem(SESSION_KEY, s); else localStorage.removeItem(SESSION_KEY);
    sessionStorage.setItem(SESSION_KEY, s);
  } catch (e) {}
}

function readSession() {
  try {
    var s = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    if (s) return JSON.parse(s);
  } catch (e) {}
  return null;
}

function clearSession() {
  try { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
}

// adopt a profile (same rules as Step 10's account loader)
function adoptProfile(data) {
  var p = newProfile();
  mergeProfile(p, data && data.profile);
  if (data && data.profile && data.profile.best) p.best = data.profile.best;
  var legacy = data && data.trophies;
  if (legacy && legacy.length) for (var i = 0; i < legacy.length; i++) if (legacy[i] && !p.trophies["lvl" + (i + 1)]) p.trophies["lvl" + (i + 1)] = 1;
  profile = p;
  seenCutscenes = p.seen;
  for (var j = 0; j < LEVELS_TOTAL; j++) trophies[j] = !!p.trophies["lvl" + (j + 1)];
}

function finishLogin(name, token, mode, data, remember) {
  currentAccount = name;
  acct.token = token;
  acct.mode = mode;
  adoptProfile(data);
  storeSession(name, token, mode, remember);
  try { localStorage.setItem("warroom_last_account", name); } catch (e) {}
  if (typeof setAccountStatus === "function") setAccountStatus("Playing as " + name);
}

function playAsGuest() {
  currentAccount = null;
  acct.token = null;
  clearSession();
  var p = newProfile();
  mergeProfile(p, guestProfileSnapshot());
  var g = guestProfileSnapshot();
  if (g && g.best) p.best = g.best;
  profile = p;
  try { var o = JSON.parse(localStorage.getItem(SEEN_KEY)); if (o) mergeProfile(profile, { seen: o }); } catch (e) {}
  seenCutscenes = profile.seen;
  for (var j = 0; j < LEVELS_TOTAL; j++) trophies[j] = !!profile.trophies["lvl" + (j + 1)];
}

function logoutAccount() {
  if (acct.mode === "server" && acct.token) apiCall("logout", { token: acct.token }, function () {});
  playAsGuest();
  openAuthScreen();
}

// ---------------------------------------------------------------------
// saving (replaces Step 10's name-only save)
// ---------------------------------------------------------------------
saveTrophiesIfAccount = function () {
  if (!currentAccount) return;
  profile.seen = seenCutscenes;
  var data = { v: 3, trophies: trophies, profile: profile };
  if (acct.mode === "server" && acct.token) {
    apiCall("save", { token: acct.token, data: data }, function (err, j) {
      if (!err && j && j.ok === false && j.error === "bad_token") { acct.token = null; }
    });
  } else if (acct.mode === "local") {
    var db = localDb(), u = db.users[currentAccount.toLowerCase()];
    if (u) { u.profile = JSON.parse(JSON.stringify(profile)); u.trophies = trophies.slice(); saveLocalDb(db); }
  }
};

// survival best belongs to the profile now
var _s15_loadSurvivalBest = loadSurvivalBest;
loadSurvivalBest = function () {
  if (profile && profile.best && profile.best.wave) return profile.best;
  if (!currentAccount) return _s15_loadSurvivalBest();
  return null;
};

recordSurvival = function () {
  var best = loadSurvivalBest();
  var better = !best || survival.wave > best.wave || (survival.wave === best.wave && survival.ticks > best.ticks);
  survival.newBest = better;
  if (better) {
    profile.best = { wave: survival.wave, ticks: survival.ticks };
    if (!currentAccount) { try { localStorage.setItem(SURVIVAL_BEST_KEY, JSON.stringify(profile.best)); } catch (e) {} }
    profileChanged();
  }
};

function fetchLeaderboard(cb) {
  if (acct.mode !== "server") { cb(null); return; }
  apiCall("leaderboard", {}, function (err, j) { acct.leaderboard = (!err && j && j.ok) ? j.rows : null; if (cb) cb(acct.leaderboard); });
}

// ---------------------------------------------------------------------
// AUTH SCREEN (HTML form over the canvas)
// ---------------------------------------------------------------------
var authUi = null;

function buildAuthUi() {
  if (authUi || typeof document === "undefined" || !document.createElement || !document.body) return;
  var stage = document.getElementById("stage") || (canvas && canvas.parentNode);
  if (!stage) return;
  var css = document.createElement("style");
  css.textContent =
    "#authPanel{position:absolute;left:50%;top:54%;transform:translate(-50%,-50%);width:min(380px,86%);padding:22px 24px 18px;" +
    "background:linear-gradient(180deg,rgba(26,28,38,.94),rgba(10,11,16,.95));border:1px solid rgba(242,201,76,.45);border-radius:12px;" +
    "box-shadow:0 18px 50px rgba(0,0,0,.6),0 0 30px rgba(242,201,76,.12);color:#e8e8ee;line-height:1.3;font-family:Rajdhani,'Arial Narrow',Arial,sans-serif;display:none;z-index:5}" +
    "#authPanel h2{margin:0 0 4px;font-family:'Black Ops One',Arial,sans-serif;font-weight:400;color:#f2c94c;letter-spacing:1px;font-size:24px;text-align:center}" +
    "#authPanel .sub{text-align:center;color:#9aa0ac;font-size:14px;margin-bottom:12px}" +
    "#authPanel .tabs{display:flex;gap:6px;margin-bottom:12px}" +
    "#authPanel .tab{flex:1;padding:7px 0;border-radius:7px;border:1px solid #3a3f4d;background:#15171e;color:#c8ccd4;font:700 15px Rajdhani,Arial;cursor:pointer}" +
    "#authPanel .tab.on{border-color:#f2c94c;color:#f2c94c;background:#2a2412}" +
    "#authPanel label{display:block;font-size:13px;color:#9aa0ac;margin:8px 0 3px;letter-spacing:.5px}" +
    "#authPanel input[type=text],#authPanel input[type=password]{width:100%;box-sizing:border-box;padding:9px 10px;border-radius:7px;border:1px solid #3a3f4d;" +
    "background:#0c0d12;color:#fff;font:600 16px Rajdhani,Arial;outline:none}" +
    "#authPanel input:focus{border-color:#f2c94c;box-shadow:0 0 0 2px rgba(242,201,76,.2)}" +
    "#authPanel .row{display:flex;align-items:center;gap:6px;margin:10px 0 2px;font-size:14px;color:#c8ccd4}" +
    "#authPanel .go{width:100%;margin-top:12px;padding:10px;border:none;border-radius:8px;background:linear-gradient(180deg,#3d9a63,#24683f);color:#fff;" +
    "font:400 18px 'Black Ops One',Arial;letter-spacing:1px;cursor:pointer}" +
    "#authPanel .go:hover{filter:brightness(1.15)}#authPanel .go:disabled{opacity:.5;cursor:wait}" +
    "#authPanel .guest{width:100%;margin-top:8px;padding:8px;border-radius:8px;border:1px solid #56ccf2;background:rgba(20,40,56,.9);color:#cfefff;" +
    "font:700 15px Rajdhani,Arial;cursor:pointer}#authPanel .guest:hover{background:rgba(30,60,84,.95)}" +
    "#authPanel .msg{min-height:18px;margin-top:8px;font-size:14px;text-align:center}" +
    "#authPanel .msg.err{color:#ff8a7a}#authPanel .msg.ok{color:#8ae0b0}" +
    "#authPanel .mode{font-size:12px;color:#7d8494;text-align:center;margin-top:6px}" +
    "#authPanel .close{position:absolute;right:10px;top:8px;background:none;border:none;color:#9aa0ac;font-size:20px;cursor:pointer}";
  document.head.appendChild(css);
  var el = document.createElement("div");
  el.id = "authPanel";
  el.innerHTML =
    '<button class="close" id="authClose" title="Back" type="button">&times;</button>' +
    '<h2>WAR ROOM</h2><div class="sub">Sign in to keep your trophies, story and records</div>' +
    '<div class="tabs"><button class="tab on" id="tabLogin" type="button">Sign in</button><button class="tab" id="tabReg" type="button">Register</button></div>' +
    '<form id="authForm" autocomplete="on">' +
    '<label for="authUser">USERNAME</label><input type="text" id="authUser" maxlength="20" autocomplete="username" spellcheck="false">' +
    '<label for="authPass">PASSWORD</label><input type="password" id="authPass" maxlength="72" autocomplete="current-password">' +
    '<div id="confirmWrap" style="display:none"><label for="authPass2">CONFIRM PASSWORD</label><input type="password" id="authPass2" maxlength="72" autocomplete="new-password"></div>' +
    '<div class="row"><input type="checkbox" id="authRemember" checked><label for="authRemember" style="margin:0;color:#c8ccd4;font-size:14px">Keep me signed in</label></div>' +
    '<button class="go" id="authGo" type="submit">SIGN IN</button>' +
    '</form>' +
    '<button class="guest" id="authGuest" type="button">Play as Guest</button>' +
    '<div class="msg" id="authMsg"></div><div class="mode" id="authMode"></div>';
  stage.appendChild(el);
  authUi = { el: el, mode: "login" };
  var $ = function (id) { return document.getElementById(id); };
  function setTab(m) {
    authUi.mode = m;
    $("tabLogin").className = "tab" + (m === "login" ? " on" : "");
    $("tabReg").className = "tab" + (m === "register" ? " on" : "");
    $("confirmWrap").style.display = m === "register" ? "block" : "none";
    $("authGo").textContent = m === "register" ? "CREATE ACCOUNT" : "SIGN IN";
    $("authPass").setAttribute("autocomplete", m === "register" ? "new-password" : "current-password");
    msg("");
    playSfx("ui_click");
  }
  function msg(t, ok) { var m = $("authMsg"); m.textContent = t; m.className = "msg " + (ok ? "ok" : "err"); }
  authUi.msg = msg;
  $("tabLogin").onclick = function () { setTab("login"); };
  $("tabReg").onclick = function () { setTab("register"); };
  $("authClose").onclick = function () { if (gameState === "auth") { playAsGuest(); closeAuthScreen(); } };
  $("authGuest").onclick = function () { playSfx("ui_click"); playAsGuest(); closeAuthScreen(); };
  $("authForm").onsubmit = function (ev) {
    ev.preventDefault();
    if (acct.busy) return false;
    var u = $("authUser").value.trim(), p = $("authPass").value, rem = $("authRemember").checked;
    if (authUi.mode === "register" && p !== $("authPass2").value) { msg("The passwords do not match."); playSfx("ui_error"); return false; }
    acct.busy = true; $("authGo").disabled = true; msg("...", true);
    var fn = authUi.mode === "register" ? accountRegister : accountLogin;
    fn(u, p, rem, function (err) {
      acct.busy = false; $("authGo").disabled = false;
      if (err) { msg(err); playSfx("ui_error"); return; }
      msg(authUi.mode === "register" ? "Welcome, " + currentAccount + "!" : "Welcome back, " + currentAccount + ".", true);
      playSfx("toast");
      $("authPass").value = ""; $("authPass2").value = "";
      setTimeout(closeAuthScreen, 450);
    });
    return false;
  };
}

function openAuthScreen() {
  buildAuthUi();
  if (!authUi) { gameState = "menu"; return; }
  gameState = "auth";
  paused = false;
  authUi.el.style.display = "block";
  authUi.msg("");
  var last = ""; try { last = localStorage.getItem("warroom_last_account") || ""; } catch (e) {}
  var u = document.getElementById("authUser");
  if (u && !u.value) u.value = last;
  setTimeout(function () { try { (u.value ? document.getElementById("authPass") : u).focus(); } catch (e) {} }, 30);
  var modeEl = document.getElementById("authMode");
  modeEl.textContent = "Checking for the account server...";
  detectServer(function (server) {
    modeEl.textContent = server ? "Online accounts: saved on the game server (users.json)."
                                : "No account server found - accounts are saved in THIS browser only.";
  });
}

function closeAuthScreen() {
  if (authUi) authUi.el.style.display = "none";
  if (gameState === "auth") transition(function () { gameState = "menu"; menuPage = "main"; }, { out: 6, hold: 2, inT: 12 });
  if (typeof canvas !== "undefined" && canvas && canvas.focus) try { canvas.focus(); } catch (e) {}
  if (acct.mode === "server") fetchLeaderboard();
}

STATE_HANDLERS.auth = function () {
  var z = 1.04 + 0.02 * Math.sin(animClock * 0.006);
  if (!drawCover(sceneImg("warroom"), z)) { ctx.fillStyle = "#0b0c10"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); }
  ctx.fillStyle = "rgba(4,5,8,0.55)"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  vignetteFx(0.8);
  drawMotes("#ffdca0", 40);
  titleText("WAR ROOM", CANVAS_W / 2, 74, 50, { theme: "menu", blur: 24 });
  spacedText("ONE DOOR AT A TIME", CANVAS_W / 2, 94, 11, "rgba(246,236,208,0.75)", 4);
  // the six fighters stand guard along the bottom
  for (var i = 0; i < CHARACTERS.length; i++) {
    var x = 70 + i * 100, dir = mouseActive ? angleToDir(Math.atan2(mouseY - 430, mouseX - x)) : 2;
    platformGlow(x, 462, 34, "rgba(242,201,76,0.18)");
    drawHero(CHARACTERS[i].id, "blade", "idle", dir, x, 432, 1.6, i * 3);
  }
};

// ---------------------------------------------------------------------
// LOADING SCREEN
// ---------------------------------------------------------------------
var loader = { total: 0, done: 0, items: [], started: false, finishedAt: -1, t: 0, label: "", tip: 0 };
var FONT_FACES = ['"Black Ops One"', '"Rajdhani"', '"Creepster"', '"Metal Mania"', '"Cinzel"', '"Orbitron"', '"IM Fell English"', '"Special Elite"'];
var LOADING_TIPS = [
  "Guards block hits from the front - get behind them.",
  "Bloaters explode when they get close. Shoot them from range.",
  "Menders heal other enemies. Take them out first.",
  "In Trap rooms the exit stays locked until you find the hidden key.",
  "The key radar gets warmer as you get closer.",
  "Your ultimate charges from damage dealt and XP collected.",
  "Every fighter has a signature move on E.",
  "Sprinting drains stamina - watch the thin amber bar.",
  "Poison pools hurt over time. Fire burns. Ice slows you down.",
  "The Warden regenerates. Keep the pressure on.",
  "Clear a level without a scratch for the Flawless bonus."
];

function loaderAdd(label, starter) {
  loader.total++;
  var item = { label: label, done: false };
  loader.items.push(item);
  var finished = false;
  function fin() { if (finished) return; finished = true; item.done = true; loader.done++; loader.label = label; }
  try { starter(fin); } catch (e) { fin(); }
  setTimeout(fin, 12000);
}

function startLoading() {
  if (loader.started) return;
  loader.started = true;
  var ch = settings.character;
  var imgs = [];
  ["warroom", "ghost", "city", "outpost", "sewer", "ember", "citadel", "space", "lab", "waste", "throne", "dark"].forEach(function (n) { imgs.push("scenes/hd_" + n + ".jpg"); });
  ["l1", "l2", "l3", "l4", "l5", "survival", "training"].forEach(function (n) { imgs.push("halls/hall_" + n + ".jpg"); });
  ["wood", "hatch", "obsid", "ice", "bulk", "spirit"].forEach(function (n) { imgs.push("doors/" + n + "_frame.png"); imgs.push("doors/" + n + "_leaf.png"); });
  ["powerup", "trap", "warroom", "exit", "menu", "retry", "survival", "practice"].forEach(function (n) { imgs.push("doors/emblem_" + n + ".png"); });
  for (var i = 0; i < CHARACTERS.length; i++) imgs.push("hd/players/" + CHARACTERS[i].id + "/blade_idle.png");
  ["gun_idle", "blade_walk", "gun_shoot", "blade_slash"].forEach(function (a) { imgs.push("hd/players/" + ch + "/" + a + ".png"); });
  ["cursor_arrow", "cursor_hand", "cursor_cross"].forEach(function (n) { imgs.push("ui/" + n + ".png"); });
  imgs.push("hd6/players/" + ch + "/blade_idle.png");     // story close-up of your fighter
  imgs.forEach(function (path) {
    loaderAdd(path, function (fin) {
      var im = path.indexOf("hd/") === 0 ? hdImg(path.substring(3, path.length - 4))
             : path.indexOf("hd6/") === 0 && typeof hd6Img === "function" ? hd6Img(path.substring(4, path.length - 4)) : imgCached(path);
      if (imgReady(im) || im.complete) { fin(); return; }
      im.addEventListener("load", fin); im.addEventListener("error", fin);
    });
  });
  if (typeof document !== "undefined" && document.fonts && document.fonts.load) {
    FONT_FACES.forEach(function (f) {
      loaderAdd("font " + f, function (fin) { document.fonts.load("24px " + f).then(fin, fin); });
    });
    ["700 16px \"Rajdhani\"", "600 16px \"Rajdhani\"", "900 16px \"Cinzel\"", "900 16px \"Orbitron\""].forEach(function (f) {
      loaderAdd("font " + f, function (fin) { document.fonts.load(f).then(fin, fin); });
    });
  }
  if (typeof audioPreloadList === "function") {
    audioPreloadList().forEach(function (key) { loaderAdd(key, function (fin) { sndLoad(key, function () { fin(); }); }); });
  }
}

function loaderProgress() { return loader.total ? loader.done / loader.total : 1; }

function leaveLoading() {
  if (gameState !== "loading") return;
  sndUnlock();
  var ses = readSession();
  transition(function () {
    if (ses && ses.name) {
      gameState = "menu"; menuPage = "main";
      resumeSession(ses);
    } else openAuthScreen();
  }, { out: 8, hold: 3, inT: 14 });
}

function resumeSession(ses) {
  if (ses.mode === "local") {
    var u = localDb().users[String(ses.name).toLowerCase()];
    if (u) { finishLogin(u.name, "local", "local", u, !!localStorage.getItem(SESSION_KEY)); return; }
    clearSession(); openAuthScreen(); return;
  }
  playAsGuest();
  detectServer(function (server) {
    if (!server) { openAuthScreen(); return; }
    apiCall("session", { token: ses.token }, function (err, j) {
      if (!err && j && j.ok) { finishLogin(j.name, ses.token, "server", j, !!localStorage.getItem(SESSION_KEY)); fetchLeaderboard(); }
      else { clearSession(); openAuthScreen(); }
    });
  });
}

STATE_HANDLERS.loading = function () {
  loader.t++;
  if (loader.t % 110 === 0) loader.tip = (loader.tip + 1) % LOADING_TIPS.length;
  var p = loaderProgress();
  ctx.fillStyle = "#050507"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  var bg = sceneImg("warroom");
  if (imgReady(bg)) {
    ctx.save(); ctx.globalAlpha = Math.min(0.8, loader.t / 40);
    drawCover(bg, 1.08 - Math.min(0.05, loader.t * 0.0004));
    ctx.restore();
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }
  vignetteFx(0.9);
  drawMotes("#ffdca0", 36);
  var a = Math.min(1, loader.t / 18);
  ctx.save(); ctx.globalAlpha = a;
  titleText("WAR ROOM", CANVAS_W / 2, 200, 64, { theme: "menu", blur: 30 });
  spacedText("ONE DOOR AT A TIME", CANVAS_W / 2, 226, 12, "rgba(246,236,208,0.8)", 5);
  // progress bar
  var bw = 300, bx = CANVAS_W / 2 - bw / 2, by = 300;
  ctx.fillStyle = "rgba(255,255,255,0.08)"; roundRect(ctx, bx, by, bw, 8, 4); ctx.fill();
  var g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  g.addColorStop(0, "#e0a060"); g.addColorStop(1, "#f2c94c");
  ctx.fillStyle = g; roundRect(ctx, bx, by, Math.max(8, bw * p), 8, 4); ctx.fill();
  ctx.shadowColor = "#f2c94c"; ctx.shadowBlur = 12;
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(bx + bw * p, by + 4, 4, 0, TWO_PI); ctx.fill();
  ctx.shadowBlur = 0;
  labelText(p >= 1 ? "READY" : "LOADING  " + Math.round(p * 100) + "%", CANVAS_W / 2, by + 28, 13, "#f2c94c");
  labelText("Tip: " + LOADING_TIPS[loader.tip], CANVAS_W / 2, 372, 13, "#c8ccd4", "center", 600);
  var pulse = 0.55 + 0.45 * Math.sin(loader.t * 0.12);
  ctx.globalAlpha = a * (p >= 1 ? pulse : 0.6);
  labelText(p >= 1 ? "PRESS ANY KEY OR CLICK TO BEGIN" : "press any key or click to skip", CANVAS_W / 2, 440, p >= 1 ? 15 : 12, p >= 1 ? "#ffffff" : "#9aa0ac");
  ctx.restore();
  if (p >= 1 && loader.finishedAt < 0) loader.finishedAt = loader.t;
};

// ---------------------------------------------------------------------
// boot: start in the loading screen
// ---------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", function () {
  var bar = document.getElementById("accountBar");
  if (bar) bar.style.display = "none";
  playAsGuest();
  gameState = "loading";
  startLoading();
  var prevDown = document.onkeydown;
  document.onkeydown = function (event) {
    event = event || window.event;
    if (event.target && (event.target.tagName === "INPUT" || event.target.tagName === "BUTTON")) return;
    if (gameState === "loading") { if (!event.repeat) leaveLoading(); return; }
    if (gameState === "auth") return;
    prevDown(event);
  };
  canvas.addEventListener("click", function () { if (gameState === "loading") leaveLoading(); });
});
