// =====================================================================
// WAR ROOM - STEP 35: PLAY TOGETHER ONLINE + FRIENDS
//   * signed-in players connect to the server's /ws hub automatically, so
//     friends can see who is online, in a lobby or in a match
//   * FRIENDS: add by friend code (or name), accept / decline, remove,
//     invite an online friend to your lobby; invites pop up anywhere
//   * LOBBY: a 5-letter code, both players walk around the arena, pick a
//     fighter, emote (preset emotes only, shown above your head); the host
//     sets Duel / Co-op, arena and rounds; the guest presses Ready
//   * MATCH: the host simulates, the guest sends inputs 20x a second and
//     draws the host's snapshots (Step 34 engine)
//   * PLAY page: a third card, TOGETHER (local or online)
// =====================================================================

var net = { ws: null, state: "off", name: null, friendCode: null, friends: [], lobby: null, invites: [], toasts: [], err: null,
            retryAt: 0, retries: 0, snap: null, lastSnapK: -1, inK: 0, lastPos: 0, pvp: null };
function netAllowed() { return typeof WebSocket !== "undefined" && acct && acct.mode === "server" && !!acct.token && !!currentAccount; }
function netUrl() { var l = typeof location !== "undefined" ? location : { protocol: "http:", host: "localhost" }; return (l.protocol === "https:" ? "wss://" : "ws://") + l.host + "/ws"; }
function netConnect() {
  if (!netAllowed() || (net.ws && net.state !== "off")) return;
  var ws;
  try { ws = new WebSocket(netUrl()); } catch (e) { net.state = "off"; return; }
  net.ws = ws; net.state = "connecting";
  ws.onopen = function () { net.retries = 0; ws.send(JSON.stringify({ t: "hello", token: acct.token })); };
  ws.onmessage = function (e) { var m; try { m = JSON.parse(e.data); } catch (x) { return; } netOnMessage(m); };
  ws.onclose = function () {
    var was = net.state;
    net.ws = null; net.state = "off"; net.friends = net.friends.map(function (f) { return f; });
    net.retryAt = Date.now() + Math.min(30000, 2000 * Math.pow(2, net.retries++));
    if (vs && vs.net) { netToast("Connection lost."); leaveVersus("together"); }
    net.lobby = null;
    if (was === "on") netToast("Offline - reconnecting...");
  };
  ws.onerror = function () {};
}
function netDisconnect() { if (net.ws) { try { net.ws.close(); } catch (e) {} } net.ws = null; net.state = "off"; net.friends = []; net.lobby = null; net.invites = []; }
function netSend(o) { if (net.ws && net.state === "on") { try { net.ws.send(JSON.stringify(o)); } catch (e) {} return true; } return false; }
function netToast(text) { net.toasts.push({ text: text, t: 0 }); if (net.toasts.length > 3) net.toasts.shift(); }
// stay connected while signed in; drop when signed out
var _s35_tick = 0;
PRE_FRAME.push(function () {
  if (++_s35_tick % 20) return;
  if (netAllowed()) { if (net.state === "off" && Date.now() >= net.retryAt) netConnect(); }
  else if (net.ws) netDisconnect();
});
function netLeaveLobby() { if (net.lobby) netSend({ t: "lobby_leave" }); net.lobby = null; }

// ---------------------------------------------------------------------
// messages
// ---------------------------------------------------------------------
function netOnMessage(m) {
  switch (m.t) {
    case "welcome": net.state = "on"; net.name = m.name; net.friendCode = m.friendCode; netSend({ t: "pvp_stats" }); break;
    case "friends": net.friends = m.list || []; break;
    case "toast": netToast(m.text); break;
    case "error": net.err = m.message; netToast(m.message); if (m.where === "auth") netDisconnect(); break;
    case "invited":
      net.invites = net.invites.filter(function (i) { return i.from !== m.from; });
      net.invites.push({ from: m.from, code: m.code, mode: m.mode, t: 0 });
      playSfx("toast");
      break;
    case "lobby": netOnLobby(m); break;
    case "joined": netToast(m.name + " joined the lobby."); playSfx("card_pick"); break;
    case "left": netToast(m.name + " left."); if (vs && vs.net && vs.phase !== "lobby") netEnterLobbyScene(); break;
    case "lobby_closed": net.lobby = null; netToast(m.reason || "The lobby closed."); if (vs && vs.net) leaveVersus("together"); break;
    case "pos": if (vs && vs.phase === "lobby") { var o = netOther(); if (o) { o.x = m.x; o.y = m.y; o.dir = m.d; o.moving = m.mv; o.animT++; if (!m.dn) o.dance = null; else if (!o.dance || o.dance.id !== m.dn) o.dance = { id: m.dn, t: 0 }; } } break;
    case "emote": if (vs) { var p = netOther(); if (p) { if (m.e.charAt(0) === "d") p.dance = { id: m.e.slice(2), t: 0 }; else p.emote = { e: m.e, t: 0 }; } } break;
    case "start": netOnStart(m); break;
    case "in": if (vs && vs.net === "host") { var g = vs.players[1]; if (g) g.netInput = m.i || vsNoInput(); } break;
    case "snap": if (vs && vs.net === "guest") net.snap = m.s; break;
    case "ended": break;
    case "pvp_stats": net.pvp = m; break;
  }
}
function netOther() { if (!vs) return null; return vs.players[1 - vs.me]; }
function netOnLobby(L) {
  var first = !net.lobby;
  net.lobby = L;
  var meHost = L.host === net.name;
  if (!vs || !vs.net || (vs.phase !== "lobby" && L.state === "lobby")) netEnterLobbyScene();
  else netSyncLobbyPlayers();
  if (first) playSfx("card_pick");
}
function netEnterLobbyScene() {
  var L = net.lobby;
  if (!L) return;
  var meHost = L.host === net.name, players = [];
  for (var i = 0; i < 2; i++) {
    var m = L.members[i];
    players.push({ name: m ? m.name : "Waiting...", char: m ? m.char : "soldier", src: m && m.name === net.name ? "local" : "remote" });
  }
  var mine = 0; for (var k = 0; k < L.members.length; k++) if (L.members[k].name === net.name) mine = k;
  startVersus({ mode: L.cfg.mode, arena: L.cfg.arena, rounds: L.cfg.rounds, phase: "lobby", net: meHost ? "host" : "guest", me: mine, players: players });
  netSyncLobbyPlayers();
}
function netSyncLobbyPlayers() {
  var L = net.lobby;
  if (!vs || !L) return;
  vs.mode = L.cfg.mode; vs.rounds = L.cfg.rounds;
  if (vs.arenaIx !== L.cfg.arena) { vs.arenaIx = L.cfg.arena; vsSetArena(); }
  for (var i = 0; i < 2; i++) {
    var m = L.members[i], p = vs.players[i];
    if (!p) continue;
    p.present = !!m;
    if (m) { p.name = m.name; p.char = m.char; p.ready = m.ready; p.host = m.host; }
    else { p.name = "Waiting..."; p.ready = false; p.host = false; }
  }
}
function netOnStart(m) {
  var L = net.lobby;
  if (!L) return;
  var meHost = m.host === net.name, mine = m.players[0].name === net.name ? 0 : 1;
  startVersus({ mode: m.cfg.mode, arena: m.cfg.arena, rounds: m.cfg.rounds, seed: m.seed, net: meHost ? "host" : "guest", me: mine,
                players: m.players.map(function (p, i) { return { name: p.name, char: p.char, src: i === mine ? "local" : "net" }; }) });
  net.snap = null; net.lastSnapK = -1; net.inK = 0;
  if (typeof showTitleCard === "function") showTitleCard(m.cfg.mode === "coop" ? "ONLINE CO-OP" : "ONLINE DUEL", m.players[0].name.toUpperCase() + "  VS  " + m.players[1].name.toUpperCase(), "menu");
}
function netBackToLobby() {
  if (!vs || vs.net !== "host") return;
  netSend({ t: "end", result: vs.result || {} });
}
// ---------------------------------------------------------------------
// host: send a snapshot every tick
// ---------------------------------------------------------------------
var FOE_IX = Object.keys(VS_FOES);
var STATE_IX = ["spawn", "chase", "wind", "dash"];
function netHostTick() {
  if (!vs || vs.phase === "lobby") return;
  var r1 = function (v) { return Math.round(v * 10) / 10; };
  var s = {
    k: vs.tick, ph: vs.phase, pt: vs.pt, r: vs.round, sc: vs.score, rt: vs.roundT, w: vs.wave, wq: vs.waveQueue.length, rw: vs.roundWinner,
    p: vs.players.map(function (p) {
      return [r1(p.x), r1(p.y), Math.round(p.hp), r1(p.aim), p.dir, p.weapon === "gun" ? 1 : 0, p.ammo, p.nades,
              (p.moving ? 1 : 0) | (p.sprinting ? 2 : 0) | (p.down ? 4 : 0) | (p.dead ? 8 : 0) | (p.inv > 0 ? 16 : 0) | (p.hurtT > 0 ? 32 : 0),
              p.slashT, p.shootT, p.throwT, p.reloadT, p.animT, p.downT, p.revive, p.kills];
    }),
    b: vs.bullets.map(function (b) { return [r1(b.x), r1(b.y), b.o, b.foe ? 1 : 0]; }),
    n: vs.nades.map(function (n) { return [r1(n.cx || n.x), r1(n.cy || n.y), r1(n.tx), r1(n.ty), n.t]; }),
    x: vs.blasts.map(function (b) { return [r1(b.x), r1(b.y), b.t]; }),
    m: vs.meds.map(function (m) { return [r1(m.x), r1(m.y), m.t]; }),
    f: vs.foes.map(function (f) { return [FOE_IX.indexOf(f.foeType), r1(f.x), r1(f.y), Math.round(f.hp), f.maxHp, STATE_IX.indexOf(f.state), f.dir, f.animT, f.dead ? 1 : 0, f.deathT, f.hurtT, f.moving ? 1 : 0, f.st || 0]; }),
    fl: vs.floats.filter(function (f) { return f.t === 0; }).map(function (f) { return [r1(f.x), r1(f.y), f.text, f.col]; }),
    e: vs.events.splice(0, vs.events.length),
    res: vs.phase === "matchEnd" ? vs.result : null
  };
  netSend({ t: "snap", s: s });
}
// ---------------------------------------------------------------------
// guest: send inputs, apply snapshots
// ---------------------------------------------------------------------
function netGuestTick() {
  vs.tick++;
  var me = vs.players[vs.me];
  var I = readInput({ src: "local", x: me.x, y: me.y });
  me.input = I;
  if (I.aim !== null && I.aim !== undefined) me.aim = I.aim;
  netSend({ t: "in", k: vs.tick, i: { mx: +(I.mx || 0).toFixed(2), my: +(I.my || 0).toFixed(2), aim: I.aim === null || I.aim === undefined ? null : +I.aim.toFixed(3), atk: !!I.atk, sprint: !!I.sprint, reload: I.reload, swap: I.swap, nade: I.nade } });
  var s = net.snap;
  if (!s || s.k === net.lastSnapK) return;
  net.lastSnapK = s.k;
  var wasEnd = vs.phase === "matchEnd";
  vs.phase = s.ph; vs.pt = s.pt; vs.round = s.r; vs.score = s.sc; vs.roundT = s.rt; vs.wave = s.w; vs.roundWinner = s.rw;
  vs.waveQueue.length = s.wq;
  for (var i = 0; i < s.p.length; i++) {
    var p = vs.players[i], a = s.p[i];
    p.x = a[0]; p.y = a[1]; p.hp = a[2]; if (i !== vs.me || !mouseActive) p.aim = a[3]; p.dir = i === vs.me ? angleToDir(p.aim) : a[4];
    p.weapon = a[5] ? "gun" : "blade"; p.ammo = a[6]; p.nades = a[7];
    p.moving = !!(a[8] & 1); p.sprinting = !!(a[8] & 2); p.down = !!(a[8] & 4); p.dead = !!(a[8] & 8); p.inv = a[8] & 16 ? 2 : 0; p.hurtT = a[8] & 32 ? 2 : 0;
    p.slashT = a[9]; p.shootT = a[10]; p.throwT = a[11]; p.reloadT = a[12]; p.animT = a[13]; p.downT = a[14]; p.revive = a[15]; p.kills = a[16];
  }
  vs.bullets = s.b.map(function (b) { return { x: b[0], y: b[1], o: b[2], foe: !!b[3] }; });
  vs.nades = s.n.map(function (n) { return { cx: n[0], cy: n[1], x: n[0], y: n[1], tx: n[2], ty: n[3], t: n[4] }; });
  vs.blasts = s.x.map(function (b) { return { x: b[0], y: b[1], t: b[2] }; });
  vs.meds = s.m.map(function (m) { return { x: m[0], y: m[1], t: m[2] }; });
  var old = vs.foes;
  vs.foes = s.f.map(function (f, k) {
    var o = old[k] && old[k].foeType === FOE_IX[f[0]] ? old[k] : { slashT: 0, shootT: 0 };
    o.foeType = FOE_IX[f[0]]; o.x = f[1]; o.y = f[2]; o.hp = f[3]; o.maxHp = f[4]; var st = STATE_IX[f[5]] || "chase";
    if (o.state === "wind" && st !== "wind") o.slashT = 6;
    o.state = st; o.dir = f[6]; o.animT = f[7]; o.dead = !!f[8]; o.deathT = f[9]; o.hurtT = f[10]; o.moving = !!f[11]; o.st = f[12];
    o.boss = !!VS_FOES[o.foeType].boss; o.r = o.boss ? 22 : 13;
    return o;
  });
  for (var j = 0; j < vs.floats.length; j++) vs.floats[j].t++;
  vs.floats = vs.floats.filter(function (f) { return f.t <= 30; });
  for (var q = 0; q < s.fl.length; q++) vs.floats.push({ x: s.fl[q][0], y: s.fl[q][1], text: s.fl[q][2], col: s.fl[q][3], t: 0 });
  for (var e = 0; e < s.e.length; e++) {
    var ev = s.e[e];
    if (/^trophy:/.test(ev[0])) { if (ev[1] === -1 || ev[1] === vs.me) awardIf(ev[0].slice(7)); }
    else playSfx(ev[0], { x: ev[1] });
  }
  if (s.ph === "matchEnd" && !wasEnd && s.res) netGuestMatchEnd(s.res);
}
function netGuestMatchEnd(res) {
  vs.result = res;
  if (res.mode === "duel") {
    var won = res.wi === vs.me;
    if (won) bumpStat("duelWins", 1);
    profile.stats.duelStreakNow = won ? (profile.stats.duelStreakNow || 0) + 1 : 0;
    if (won && profile.stats.duelStreakNow >= 3) awardIf("duel_streak");
    profileChanged();
  } else if ((profile.stats.coopBest || 0) < res.wave) { profile.stats.coopBest = res.wave; profileChanged(); }
  netSend({ t: "pvp_stats" });
}
// lobby: send my avatar's position 10x a second
function netLobbyTick() {
  if (!vs || vs.phase !== "lobby") return;
  var me = vs.players[vs.me];
  if (vs.tick % 2 === 0) netSend({ t: "lobby_pos", x: Math.round(me.x), y: Math.round(me.y), d: me.dir, mv: me.moving, dn: me.dance ? me.dance.id : null });
}
// the remote avatar in the lobby is not simulated here
var _s35_vsUpdatePlayer = vsUpdatePlayer;
vsUpdatePlayer = function (p) {
  if (p.src === "remote") { p.animT++; if (!p.moving) p.animT = p.animT; return; }
  if (vs && vs.phase === "lobby" && p.present === false) return;
  return _s35_vsUpdatePlayer(p);
};
var _s35_drawVsPlayer = drawVsPlayer;
drawVsPlayer = function (p) { if (vs && vs.phase === "lobby" && p.present === false) return; return _s35_drawVsPlayer(p); };

// ---------------------------------------------------------------------
// lobby UI (drawn over the lobby scene)
// ---------------------------------------------------------------------
var lobbyFriends = false;
function drawLobbyUi() {
  var L = net.lobby, meHost = vs.net === "host";
  var me = vs.players[vs.me];
  ctx.save();
  ctx.fillStyle = "rgba(8,10,14,0.86)"; roundRect(ctx, 10, 8, CANVAS_W - 20, 98, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,211,90,0.5)"; ctx.lineWidth = 1; roundRect(ctx, 10, 8, CANVAS_W - 20, 98, 12); ctx.stroke();
  ctx.restore();
  if (!L) { labelText("Connecting...", CANVAS_W / 2, 56, 14, "#c8ccd4", "center", 800); return; }
  labelText("LOBBY", 24, 28, 10, "#9aa0ac", "left", 800);
  labelText(L.code, 24, 50, 22, "#ffd35a", "left", 900);
  labelText("share this code", 24, 64, 8, "#8a909c", "left", 700);
  drawMenuButton("Invite friends", 22, 72, 106, 24, function () { lobbyFriends = !lobbyFriends; playSfx("ui_click"); }, "rgba(36,60,90,0.95)", "#56ccf2");
  // mode / arena / rounds
  var x = 142;
  ["duel", "coop"].forEach(function (m, i) {
    var on = L.cfg.mode === m;
    drawMenuButton(m === "duel" ? "Duel" : "Co-op", x + i * 78, 16, 72, 24, function () { if (meHost) { netSend({ t: "lobby_cfg", cfg: { mode: m, arena: L.cfg.arena, rounds: L.cfg.rounds } }); playSfx("ui_click"); } }, on ? "rgba(60,48,18,0.98)" : "rgba(30,34,46,0.95)", on ? "#ffd35a" : (meHost ? "#9aa0ac" : "rgba(120,120,130,0.4)"));
  });
  drawMenuButton("Arena: " + VS_ARENAS[L.cfg.arena % VS_ARENAS.length].name, x, 46, 228, 24, function () { if (meHost) netSend({ t: "lobby_cfg", cfg: { mode: L.cfg.mode, arena: (L.cfg.arena + 1) % VS_ARENAS.length, rounds: L.cfg.rounds } }); }, "rgba(30,34,46,0.95)", meHost ? "#c8ccd4" : "rgba(120,120,130,0.4)");
  if (L.cfg.mode === "duel") drawMenuButton("Best of " + L.cfg.rounds, x + 156, 16, 72, 24, function () { if (meHost) netSend({ t: "lobby_cfg", cfg: { mode: L.cfg.mode, arena: L.cfg.arena, rounds: L.cfg.rounds === 1 ? 3 : L.cfg.rounds === 3 ? 5 : 1 } }); }, "rgba(30,34,46,0.95)", meHost ? "#c8ccd4" : "rgba(120,120,130,0.4)");
  labelText(meHost ? "You are the host." : "The host picks the mode and arena.", x, 86, 9, "#8a909c", "left", 700);
  // my fighter
  var fx = 392;
  labelText("YOUR FIGHTER", fx + 70, 26, 9, "#9aa0ac", "center", 800);
  drawMenuButton("◀", fx, 32, 26, 26, function () { var c = cycleChar(me.char, -1); me.char = c; netSend({ t: "lobby_me", char: c }); }, "rgba(30,34,46,0.95)", "#9aa0ac");
  labelText(charName(me.char), fx + 70, 50, 12, "#ffffff", "center", 800);
  drawMenuButton("▶", fx + 114, 32, 26, 26, function () { var c = cycleChar(me.char, 1); me.char = c; netSend({ t: "lobby_me", char: c }); }, "rgba(30,34,46,0.95)", "#9aa0ac");
  labelText("T: emotes", fx + 70, 72, 9, "#8a909c", "center", 700);
  // ready / start / leave
  var two = L.members.length === 2, partnerReady = L.members.some(function (m) { return !m.host && m.ready; });
  if (meHost) drawMenuButton(two ? (partnerReady ? "START" : "Waiting: ready?") : "Waiting for a player", 548, 16, 80, 40, function () { if (two && partnerReady) netSend({ t: "start" }); else playSfx("ui_error"); }, two && partnerReady ? "rgba(46,110,70,0.95)" : "rgba(40,44,56,0.95)", two && partnerReady ? "#8ae0b0" : "#6b7280");
  else { var rd = me.ready; drawMenuButton(rd ? "READY ✔" : "Ready?", 548, 16, 80, 40, function () { netSend({ t: "lobby_me", ready: !rd }); playSfx("ui_toggle"); }, rd ? "rgba(46,110,70,0.95)" : "rgba(70,60,20,0.95)", rd ? "#8ae0b0" : "#ffd35a"); }
  drawMenuButton("Leave", 548, 62, 80, 30, function () { leaveVersus("together"); }, "rgba(60,30,30,0.95)", "#ff8a7a");
  if (lobbyFriends) drawFriendsPanel(CANVAS_W - 262, 112, 252, 300, true);
}

// ---------------------------------------------------------------------
// friends panel (Together page + lobby)
// ---------------------------------------------------------------------
var STATUS_COL = { online: "#6fcf97", lobby: "#ffd35a", playing: "#56ccf2", offline: "#5a5f6b" };
var STATUS_TXT = { online: "online", lobby: "in a lobby", playing: "in a match", offline: "offline" };
function addFriendDialog() {
  dialog("Add a friend", [{ label: "Their friend code (like ABC-123) or username" }], { text: "Send request" }, function (v, done) {
    var c = (v[0] || "").trim();
    if (!c) { done("Type a code or a name."); return; }
    netSend({ t: "friend_add", code: c }); done();
  }, "Your friend code: <b style='color:#ffe08a'>" + (net.friendCode || "-") + "</b>");
}
function drawFriendsPanel(x, y, w, h, inviting) {
  drawPanel(x, y, w, h, 12);
  labelText("FRIENDS", x + 12, y + 20, 12, "#ffd35a", "left", 900);
  labelText("your code: " + (net.friendCode || "-"), x + w - 12, y + 20, 9, "#c8ccd4", "right", 800);
  if (!netAllowed()) {
    labelText("Sign in to add friends and play online.", x + w / 2, y + 60, 11, "#c8ccd4", "center", 700);
    if (typeof openAuthScreen === "function") drawMenuButton("Sign in", x + w / 2 - 60, y + 74, 120, 26, function () { openAuthScreen(); }, "rgba(46,110,70,0.95)", "#8ae0b0");
    return;
  }
  if (net.state !== "on") { labelText(net.state === "connecting" ? "Connecting..." : "Offline - retrying...", x + w / 2, y + 60, 11, "#c8ccd4", "center", 700); return; }
  drawMenuButton("+ Add friend", x + 12, y + 30, w - 24, 22, addFriendDialog, "rgba(36,60,90,0.95)", "#56ccf2");
  var list = net.friends.slice().sort(function (a, b) {
    var rank = function (f) { return f.state === "incoming" ? 0 : f.state === "friend" ? (f.status === "offline" ? 2 : 1) : 3; };
    return rank(a) - rank(b) || a.name.localeCompare(b.name);
  });
  if (!list.length) labelText("No friends yet - share your code.", x + w / 2, y + 80, 10, "#8a909c", "center", 700);
  var rowH = 30, max = Math.floor((h - 64) / rowH);
  for (var i = 0; i < Math.min(max, list.length); i++) (function (f, yy) {
    ctx.fillStyle = "rgba(255,255,255,0.04)"; roundRect(ctx, x + 8, yy, w - 16, rowH - 4, 6); ctx.fill();
    var col = f.state === "friend" ? STATUS_COL[f.status] : "#c9b6ff";
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + 20, yy + 13, 4, 0, TWO_PI); ctx.fill();
    labelText(f.name, x + 30, yy + 12, 11, "#ffffff", "left", 800);
    labelText(f.state === "friend" ? STATUS_TXT[f.status] : f.state === "incoming" ? "wants to be friends" : "request sent", x + 30, yy + 23, 8, "#9aa0ac", "left", 700);
    if (f.state === "incoming") {
      drawMenuButton("Accept", x + w - 122, yy + 3, 56, 20, function () { netSend({ t: "friend_accept", name: f.name }); }, "rgba(46,110,70,0.95)", "#8ae0b0");
      drawMenuButton("No", x + w - 62, yy + 3, 46, 20, function () { netSend({ t: "friend_remove", name: f.name }); }, "rgba(60,30,30,0.95)", "#ff8a7a");
    } else if (f.state === "friend") {
      if (inviting && net.lobby && f.status === "online") drawMenuButton("Invite", x + w - 70, yy + 3, 56, 20, function () { netSend({ t: "invite", name: f.name }); }, "rgba(36,60,90,0.95)", "#56ccf2");
      else drawMenuButton("✕", x + w - 34, yy + 3, 20, 20, function () {
        dialog("Remove " + f.name + "?", [], { text: "Remove", danger: true }, function (v, done) { netSend({ t: "friend_remove", name: f.name }); done(); }, "You can add each other again later.");
      }, "rgba(40,44,56,0.95)", "#9aa0ac");
    } else drawMenuButton("Cancel", x + w - 70, yy + 3, 56, 20, function () { netSend({ t: "friend_remove", name: f.name }); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  })(list[i], y + 58 + i * rowH);
}

// ---------------------------------------------------------------------
// the TOGETHER page
// ---------------------------------------------------------------------
MENU_PAGES.together = function () {
  titleText("PLAY TOGETHER", CANVAS_W / 2, 40, 30, { theme: "menu", blur: 16 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { menuPage = "play"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  // local
  drawPanel(16, 70, 340, 160, 12);
  labelText("SAME DEVICE", 30, 92, 13, "#ffd35a", "left", 900);
  labelText("Two controllers, or a controller + keyboard and mouse.", 30, 110, 10, "#c8ccd4", "left", 600);
  drawMenuButton("Local Duel", 30, 124, 150, 34, function () { openLocalTogether("duel"); playSfx("ui_click"); }, "rgba(110,40,36,0.95)", "#ff8a7a");
  drawMenuButton("Local Co-op", 192, 124, 150, 34, function () { openLocalTogether("coop"); playSfx("ui_click"); }, "rgba(46,110,70,0.95)", "#8ae0b0");
  labelText("Duel: best of 1, 3 or 5 rounds. Co-op: endless waves,", 30, 180, 9.5, "#9aa0ac", "left", 600);
  labelText("a boss every fifth wave, revive each other.", 30, 194, 9.5, "#9aa0ac", "left", 600);
  labelText(padCount() + " controller(s) connected", 30, 216, 9.5, padCount() ? "#8ae0b0" : "#8a909c", "left", 700);
  // online
  drawPanel(16, 240, 340, 230, 12);
  labelText("ONLINE", 30, 262, 13, "#56ccf2", "left", 900);
  if (!netAllowed()) {
    labelText("Online play needs an account (it's free).", 30, 282, 10, "#c8ccd4", "left", 600);
    if (typeof openAuthScreen === "function") drawMenuButton("Sign in or create an account", 30, 296, 312, 30, function () { openAuthScreen(); }, "rgba(46,110,70,0.95)", "#8ae0b0");
  } else {
    labelText(net.state === "on" ? "Connected as " + net.name : net.state === "connecting" ? "Connecting..." : "Offline - retrying...", 30, 282, 10, net.state === "on" ? "#8ae0b0" : "#c8ccd4", "left", 700);
    drawMenuButton("Create a lobby", 30, 296, 150, 34, function () { if (!netSend({ t: "lobby_create", char: settings.character })) playSfx("ui_error"); }, "rgba(36,60,90,0.95)", "#56ccf2");
    drawMenuButton("Join with a code", 192, 296, 150, 34, function () {
      dialog("Join a lobby", [{ label: "Lobby code (5 letters)" }], { text: "Join" }, function (v, done) {
        var c = (v[0] || "").trim().toUpperCase();
        if (!/^[A-Z0-9]{5}$/.test(c)) { done("Codes are 5 letters / numbers."); return; }
        netSend({ t: "lobby_join", code: c, char: settings.character }); done();
      });
    }, "rgba(36,60,90,0.95)", "#56ccf2");
    var P = net.pvp;
    labelText("Online record: " + (P ? P.wins + " wins, " + P.losses + " losses, co-op best wave " + P.coopBest : "-"), 30, 350, 10, "#c8ccd4", "left", 700);
    labelText("Lobby emotes are preset only (no free text).", 30, 368, 9, "#8a909c", "left", 600);
  }
  labelText("Local best co-op wave: " + (profile.stats.coopBest || 0) + "   •   duel wins: " + (profile.stats.duelWins || 0), 30, 456, 9.5, "#9aa0ac", "left", 600);
  drawFriendsPanel(368, 70, 256, 400, false);
};
// PLAY page: three cards (Campaign, Hardcore, Together)
var _s35_playPage = MENU_PAGES.play;
MENU_PAGES.play = function () {
  var o = trainingCard, col = 0;
  trainingCard = function (x, y, w, h, title, lines, buttons, accent) {
    var cw = 196, gap = 10, x0 = (CANVAS_W - 3 * cw - 2 * gap) / 2;
    return o.call(this, x0 + (col++) * (cw + gap), y, cw, h, title, lines, buttons, accent);
  };
  try { _s35_playPage(); } finally { trainingCard = o; }
  var cw2 = 196, gap2 = 10, x2 = (CANVAS_W - 3 * cw2 - 2 * gap2) / 2 + 2 * (cw2 + gap2);
  o(x2, 80, cw2, 360, "TOGETHER", ["Duel or co-op with a friend - on this device (two controllers, or controller + keyboard) or online.", "Add friends with your friend code."],
    [["Play Together", function () { menuPage = "together"; playSfx("ui_click"); }, "rgba(36,60,90,0.95)", "#56ccf2"]], "#56ccf2");
};

// ---------------------------------------------------------------------
// toasts + invites (drawn on top of everything)
// ---------------------------------------------------------------------
var inviteRects = [];
function drawNetOverlay() {
  var y = CANVAS_H - 40;
  for (var i = net.toasts.length - 1; i >= 0; i--) {
    var t = net.toasts[i];
    t.t++;
    if (t.t > 140) { net.toasts.splice(i, 1); continue; }
    var a = Math.min(1, t.t / 8, (140 - t.t) / 20);
    ctx.save(); ctx.globalAlpha = a; ctx.font = ufont(11, 700);
    var w = ctx.measureText(t.text).width + 24;
    ctx.fillStyle = "rgba(8,10,14,0.9)"; roundRect(ctx, CANVAS_W / 2 - w / 2, y, w, 22, 11); ctx.fill();
    ctx.strokeStyle = "#56ccf2"; ctx.lineWidth = 1; roundRect(ctx, CANVAS_W / 2 - w / 2, y, w, 22, 11); ctx.stroke();
    ctx.fillStyle = "#e8f6ff"; ctx.textAlign = "center"; ctx.fillText(t.text, CANVAS_W / 2, y + 15);
    ctx.restore();
    y -= 26;
  }
  // invites: only where accepting makes sense (menus, door halls), never mid-fight
  if (!net.invites.length) return;
  var calm = gameState === "menu" || gameState === "doors" || (gameState === "versus" && vs && vs.phase === "lobby");
  if (!calm) return;
  var inv = net.invites[0];
  inv.t++;
  if (inv.t > 600) { net.invites.shift(); return; }
  var x = CANVAS_W - 262, yy = 112, w = 250, h = 70;
  ctx.save(); ctx.fillStyle = "rgba(10,14,22,0.96)"; roundRect(ctx, x, yy, w, h, 10); ctx.fill();
  ctx.strokeStyle = "#56ccf2"; ctx.lineWidth = 1.5; roundRect(ctx, x, yy, w, h, 10); ctx.stroke(); ctx.restore();
  labelText(inv.from + " invites you", x + 12, yy + 18, 12, "#ffffff", "left", 800);
  labelText((inv.mode === "coop" ? "Co-op" : "Duel") + "  •  lobby " + inv.code, x + 12, yy + 33, 9, "#9aa0ac", "left", 700);
  drawMenuButton("Join", x + 12, yy + 42, 110, 22, function () { net.invites.shift(); netSend({ t: "lobby_join", code: inv.code, char: settings.character }); }, "rgba(46,110,70,0.95)", "#8ae0b0");
  if (menuButtons.length) menuButtons[menuButtons.length - 1]._net = true;
  drawMenuButton("Not now", x + 128, yy + 42, 110, 22, function () { net.invites.shift(); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  if (menuButtons.length) menuButtons[menuButtons.length - 1]._net = true;
}
POST_FRAME.push(function () { if (net.toasts.length || net.invites.length) drawNetOverlay(); });
// sign out: leave everything
if (typeof clearSession === "function") { var _s35_clearSession = clearSession; clearSession = function () { netDisconnect(); return _s35_clearSession.apply(this, arguments); }; }
// clicks on canvas buttons in the versus scene / over the door hall (invites) must not fire a weapon
document.addEventListener("DOMContentLoaded", function () {
  if (!window.addEventListener) return;
  window.addEventListener("mousedown", function (evt) {
    if (!(gameState === "versus" || gameState === "doors" || gameState === "encounter" || gameState === "exitReady")) return;
    if (typeof canvasPoint !== "function") return;
    var p = canvasPoint(evt);
    if (p.x < 0 || p.y < 0 || p.x > CANVAS_W || p.y > CANVAS_H) return;
    for (var i = 0; i < menuButtons.length; i++) {
      var b = menuButtons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        if (gameState !== "versus" && !b._net) continue;
        evt.stopPropagation(); evt.preventDefault();
        if (evt.button === 0) b.onClick();
        return;
      }
    }
  }, true);
});
