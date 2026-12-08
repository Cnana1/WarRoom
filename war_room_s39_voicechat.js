// =====================================================================
// WAR ROOM - STEP 39: VOICE CHAT (online Duel / Co-op)
//   * OFF by default.  When both players in a lobby turn it on, their
//     browsers connect directly (WebRTC, peer to peer).  The server only
//     passes the connection handshake; no audio goes through it and nothing
//     is recorded or stored.
//   * push-to-talk (default V, remappable; LB on a controller) or open mic
//   * microphone volume, partner volume, mute partner, mute yourself,
//     microphone choice and a live input meter - Options > Voice chat, and
//     quick buttons in the lobby
//   * a speaking indicator above whoever is talking
//   * only with the one other player in your lobby (friends or someone you
//     gave your code to); same-device play doesn't need it
// =====================================================================

if (typeof KEY_ACTIONS !== "undefined" && !KEY_ACTIONS.some(function (a) { return a[0] === "talk"; })) KEY_ACTIONS.push(["talk", "Push to talk", "KeyV"]);
settings.vc = { enabled: false, mode: "ptt", micVol: 0.5, partnerVol: 0.9, mutePartner: false, muteSelf: false, device: "" };
(function () {
  try { var o = JSON.parse(localStorage.getItem("warroom_vc") || "null"); if (o) for (var k in settings.vc) if (o[k] !== undefined && typeof o[k] === typeof settings.vc[k]) settings.vc[k] = o[k]; } catch (e) {}
})();
function saveVc() { try { localStorage.setItem("warroom_vc", JSON.stringify(settings.vc)); } catch (e) {} vcApply(); }

var vc = { state: "off", pc: null, raw: null, dest: null, track: null, gain: null, an: null, ac: null, remote: null, el: null, ran: null,
           partnerReady: false, sentReady: false, talking: false, pttKey: false, pttPad: false, level: 0, partnerLevel: 0, partnerTalking: false,
           pendingIce: [], devices: [], preview: false, err: "" };
function vcSupported() { return typeof navigator !== "undefined" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof RTCPeerConnection !== "undefined"; }
function vcWanted() { return settings.vc.enabled && vcSupported() && net.state === "on" && net.lobby && net.lobby.members.length === 2; }
function vcHost() { return net.lobby && net.lobby.host === net.name; }
function vcSend(d) { netSend({ t: "rtc", d: d }); }
function vcStateText() {
  if (!vcSupported()) return "Voice chat isn't supported in this browser.";
  if (!settings.vc.enabled) return "Voice chat is off.";
  return { off: "Voice chat starts when a partner joins your lobby.", mic: "Starting your microphone...", denied: "Microphone blocked - allow it in the browser's site settings.",
           waiting: "Waiting for your partner to turn voice chat on.", connecting: "Connecting voice...", connected: "Voice connected.",
           failed: "Voice couldn't connect on this network." }[vc.state] || vc.state;
}

// ---------------------------------------------------------------------
// microphone
// ---------------------------------------------------------------------
function vcStartMic(cb) {
  if (vc.raw) { if (cb) cb(true); return; }
  vc.state = "mic";
  var c = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  if (settings.vc.device) c.deviceId = { exact: settings.vc.device };
  navigator.mediaDevices.getUserMedia({ audio: c }).then(function (s) {
    vc.raw = s;
    try {
      vc.ac = vc.ac || new (window.AudioContext || window.webkitAudioContext)();
      var src = vc.ac.createMediaStreamSource(s);
      vc.gain = vc.ac.createGain();
      vc.an = vc.ac.createAnalyser(); vc.an.fftSize = 512;
      vc.dest = vc.ac.createMediaStreamDestination();
      src.connect(vc.gain); vc.gain.connect(vc.an); vc.gain.connect(vc.dest);
      vc.track = vc.dest.stream.getAudioTracks()[0];
    } catch (e) { vc.track = s.getAudioTracks()[0]; }
    vcApply();
    vcListDevices();
    if (cb) cb(true);
  }).catch(function (e) { vc.state = "denied"; vc.err = String(e && e.name || e); if (cb) cb(false); });
}
function vcListDevices() {
  if (!navigator.mediaDevices.enumerateDevices) return;
  navigator.mediaDevices.enumerateDevices().then(function (l) { vc.devices = l.filter(function (d) { return d.kind === "audioinput"; }); }).catch(function () {});
}
function vcStopMic() {
  if (vc.raw) vc.raw.getTracks().forEach(function (t) { t.stop(); });
  vc.raw = null; vc.track = null; vc.dest = null; vc.gain = null; vc.an = null;
}

// ---------------------------------------------------------------------
// the peer connection
// ---------------------------------------------------------------------
function vcNewPc() {
  var pc = new RTCPeerConnection({ iceServers: net.ice || [{ urls: ["stun:stun.l.google.com:19302"] }] });
  if (vc.track) pc.addTrack(vc.track, vc.dest ? vc.dest.stream : vc.raw);
  pc.onicecandidate = function (e) { if (e.candidate) vcSend({ k: "ice", c: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }); };
  pc.ontrack = function (e) {
    var stream = e.streams && e.streams[0] ? e.streams[0] : new MediaStream([e.track]);
    vc.remote = stream;
    if (!vc.el && document.createElement) { vc.el = document.createElement("audio"); vc.el.autoplay = true; vc.el.setAttribute("playsinline", ""); vc.el.style.display = "none"; if (document.body) document.body.appendChild(vc.el); }
    if (vc.el) { vc.el.srcObject = stream; var pr = vc.el.play && vc.el.play(); if (pr && pr.catch) pr.catch(function () {}); }
    try { var s2 = vc.ac.createMediaStreamSource(stream); vc.ran = vc.ac.createAnalyser(); vc.ran.fftSize = 512; s2.connect(vc.ran); } catch (x) {}
    vcApply();
  };
  pc.onconnectionstatechange = function () {
    var st = pc.connectionState;
    if (st === "connected") { if (vc.state !== "connected") { vc.state = "connected"; if (typeof netToast === "function") netToast("Voice chat connected - " + (settings.vc.mode === "ptt" ? "hold " + kn("talk") + " to talk" : "open mic")); } }
    else if (st === "failed") vc.state = "failed";
    else if (st === "disconnected" && vc.state === "connected") vc.state = "connecting";
  };
  vc.pc = pc;
  return pc;
}
function vcCall() {
  if (vc.pc || !vc.track) return;
  vc.state = "connecting";
  var pc = vcNewPc();
  pc.createOffer().then(function (o) { return pc.setLocalDescription(o).then(function () { vcSend({ k: "offer", sdp: pc.localDescription.sdp }); }); }).catch(function () { vc.state = "failed"; });
}
function vcClosePc() {
  if (vc.pc) { try { vc.pc.close(); } catch (e) {} }
  vc.pc = null; vc.remote = null; vc.ran = null; vc.pendingIce = [];
  if (vc.el) { try { vc.el.srcObject = null; } catch (e) {} }
}
function vcOnSignal(from, d) {
  if (!settings.vc.enabled || !vcSupported()) { if (d.k === "ready") vcSend({ k: "bye" }); return; }
  if (d.k === "ready") {
    vc.partnerReady = true;
    if (!vc.track) return;
    if (vcHost()) { if (!vc.pc) vcCall(); }
    else if (!vc.sentReady) { vc.sentReady = true; vcSend({ k: "ready" }); }
  } else if (d.k === "offer" && vc.track) {
    var early = vc.pendingIce;                  // candidates can arrive before the offer
    vcClosePc(); vc.pendingIce = early;
    vc.state = "connecting";
    var pc = vcNewPc();
    pc.setRemoteDescription({ type: "offer", sdp: d.sdp }).then(function () { vcFlushIce(); return pc.createAnswer(); })
      .then(function (a) { return pc.setLocalDescription(a); }).then(function () { vcSend({ k: "answer", sdp: pc.localDescription.sdp }); })
      .catch(function () { vc.state = "failed"; });
  } else if (d.k === "answer" && vc.pc) {
    vc.pc.setRemoteDescription({ type: "answer", sdp: d.sdp }).then(vcFlushIce).catch(function () { vc.state = "failed"; });
  } else if (d.k === "ice" && d.c) {
    if (vc.pc && vc.pc.remoteDescription) vc.pc.addIceCandidate(d.c).catch(function () {}); else vc.pendingIce.push(d.c);
  } else if (d.k === "bye") {
    vc.partnerReady = false; vc.sentReady = false; vcClosePc();
    if (vc.track) vc.state = "waiting";
  }
}
function vcFlushIce() { var l = vc.pendingIce; vc.pendingIce = []; for (var i = 0; i < l.length; i++) vc.pc.addIceCandidate(l[i]).catch(function () {}); }
var _s39_netOnMessage = netOnMessage;
netOnMessage = function (m) {
  if (m.t === "rtc") { vcOnSignal(m.from, m.d || {}); return; }
  if (m.t === "welcome" && m.ice) net.ice = m.ice;
  return _s39_netOnMessage(m);
};
function vcStop(sayBye) {
  if (sayBye && net.lobby) vcSend({ k: "bye" });
  vcClosePc(); if (!vc.preview) vcStopMic();
  vc.partnerReady = false; vc.sentReady = false; vc.partnerTalking = false;
  vc.state = "off";
}

// ---------------------------------------------------------------------
// every frame: lifecycle, push-to-talk, levels, volumes
// ---------------------------------------------------------------------
function vcApply() {
  if (vc.gain) vc.gain.gain.value = settings.vc.micVol * 2;
  var inLobbyOrMatch = !!(gameState === "versus" && vs && vs.net);
  vc.talking = !!vc.track && !settings.vc.muteSelf && (settings.vc.mode === "open" ? true : (vc.pttKey || vc.pttPad)) && (inLobbyOrMatch || vc.preview);
  if (vc.track) vc.track.enabled = vc.talking || vc.preview;
  if (vc.el) { vc.el.volume = Math.max(0, Math.min(1, settings.vc.partnerVol * (settings.volMaster === undefined ? 1 : settings.volMaster))); vc.el.muted = !!settings.vc.mutePartner; }
}
function vcLevel(an) {
  if (!an) return 0;
  var a = new Uint8Array(an.fftSize); an.getByteTimeDomainData(a);
  var s = 0; for (var i = 0; i < a.length; i++) { var v = (a[i] - 128) / 128; s += v * v; }
  return Math.sqrt(s / a.length);
}
PRE_FRAME.push(function () {
  var want = vcWanted();
  if (want && vc.state === "off") {
    vcStartMic(function (ok) {
      if (!ok || !vcWanted()) return;
      vc.state = "waiting"; vc.sentReady = true; vcSend({ k: "ready" });
      if (vc.partnerReady && vcHost()) vcCall();
    });
  } else if (!want && vc.state !== "off" && vc.state !== "denied") vcStop(!!(net.lobby && settings.vc.enabled === false));
  else if (!want && vc.state === "denied" && !settings.vc.enabled) vc.state = "off";
  var g = typeof readPad === "function" ? readPad() : null;
  vc.pttPad = !!(g && btnDown(g, 4) && gameState === "versus");
  vcApply();
  // peak-hold so the meters and speaking icons don't flicker between syllables
  vc.level = Math.max(vc.track && (vc.talking || vc.preview) ? vcLevel(vc.an) : 0, vc.level * 0.9);
  vc.partnerLevel = Math.max(vcLevel(vc.ran), vc.partnerLevel * 0.9);
  vc.partnerTalking = vc.state === "connected" && !settings.vc.mutePartner && vc.partnerLevel > 0.012;
});
document.addEventListener("DOMContentLoaded", function () {
  var down = document.onkeydown, up = document.onkeyup;
  document.onkeydown = function (e) { e = e || window.event; if (e.code === keyFor("talk") && !(e.target && e.target.tagName === "INPUT") && gameState === "versus") { vc.pttKey = true; return; } return down(e); };
  document.onkeyup = function (e) { e = e || window.event; if (e.code === keyFor("talk")) { vc.pttKey = false; if (gameState === "versus") return; } return up ? up(e) : undefined; };
});

// ---------------------------------------------------------------------
// drawing: speaking indicator + lobby quick controls
// ---------------------------------------------------------------------
var _s39_drawVsPlayer = drawVsPlayer;
drawVsPlayer = function (p) {
  _s39_drawVsPlayer(p);
  if (!vs || !vs.net || vc.state !== "connected") return;
  var me = p.i === vs.me, on = me ? vc.talking && vc.level > 0.02 : vc.partnerTalking;
  var muted = me ? settings.vc.muteSelf : settings.vc.mutePartner;
  if (!on && !muted) return;
  var x = p.x + 26, y = p.y - 52;
  ctx.save();
  ctx.fillStyle = "rgba(8,10,14,0.85)"; ctx.beginPath(); ctx.arc(x, y, 8, 0, TWO_PI); ctx.fill();
  ctx.strokeStyle = muted ? "#ff8a7a" : "#8ae0b0"; ctx.lineWidth = 1.5;
  roundRect(ctx, x - 2.5, y - 5, 5, 7, 2.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 4.5, 0.2, Math.PI - 0.2); ctx.stroke();
  if (muted) { ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.stroke(); }
  else { var lv = me ? vc.level : vc.partnerLevel; ctx.globalAlpha = Math.min(1, lv * 8); ctx.beginPath(); ctx.arc(x, y, 11, -0.7, 0.7); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 11, Math.PI - 0.7, Math.PI + 0.7); ctx.stroke(); }
  ctx.restore();
};
var _s39_drawLobbyUi = drawLobbyUi;
drawLobbyUi = function () {
  _s39_drawLobbyUi();
  if (!vs || vs.phase !== "lobby") return;
  var x = 12, y = 418, V = settings.vc;
  ctx.save(); ctx.fillStyle = "rgba(8,10,14,0.86)"; roundRect(ctx, x, y, 616, 52, 10); ctx.fill(); ctx.restore();
  drawMenuButton("Voice: " + (V.enabled ? "ON" : "OFF"), x + 8, y + 6, 86, 20, function () { V.enabled = !V.enabled; saveVc(); playSfx("ui_toggle"); }, V.enabled ? "rgba(46,110,70,0.95)" : "rgba(40,44,56,0.95)", V.enabled ? "#8ae0b0" : "#9aa0ac");
  drawMenuButton(V.mode === "ptt" ? "Push to talk: " + kn("talk") : "Open mic", x + 100, y + 6, 116, 20, function () { V.mode = V.mode === "ptt" ? "open" : "ptt"; saveVc(); playSfx("ui_toggle"); }, "rgba(30,34,46,0.95)", "#c8ccd4");
  drawMenuButton(V.muteSelf ? "Unmute me" : "Mute me", x + 222, y + 6, 80, 20, function () { V.muteSelf = !V.muteSelf; saveVc(); }, V.muteSelf ? "rgba(90,30,30,0.95)" : "rgba(30,34,46,0.95)", V.muteSelf ? "#ff8a7a" : "#c8ccd4");
  drawMenuButton(V.mutePartner ? "Unmute partner" : "Mute partner", x + 308, y + 6, 104, 20, function () { V.mutePartner = !V.mutePartner; saveVc(); }, V.mutePartner ? "rgba(90,30,30,0.95)" : "rgba(30,34,46,0.95)", V.mutePartner ? "#ff8a7a" : "#c8ccd4");
  labelText("Partner " + Math.round(V.partnerVol * 100) + "%", x + 462, y + 20, 9, "#c8ccd4", "center", 800);
  drawMenuButton("-", x + 418, y + 6, 20, 20, function () { V.partnerVol = Math.max(0, Math.round((V.partnerVol - 0.1) * 10) / 10); saveVc(); }, "rgba(30,34,46,0.95)", "#9aa0ac");
  drawMenuButton("+", x + 486, y + 6, 20, 20, function () { V.partnerVol = Math.min(1, Math.round((V.partnerVol + 0.1) * 10) / 10); saveVc(); }, "rgba(30,34,46,0.95)", "#9aa0ac");
  labelText("Mic " + Math.round(V.micVol * 200) + "%", x + 560, y + 20, 9, "#c8ccd4", "center", 800);
  drawMenuButton("-", x + 512, y + 6, 20, 20, function () { V.micVol = Math.max(0, Math.round((V.micVol - 0.05) * 20) / 20); saveVc(); }, "rgba(30,34,46,0.95)", "#9aa0ac");
  drawMenuButton("+", x + 586, y + 6, 20, 20, function () { V.micVol = Math.min(1, Math.round((V.micVol + 0.05) * 20) / 20); saveVc(); }, "rgba(30,34,46,0.95)", "#9aa0ac");
  var ok = vc.state === "connected";
  labelText(vcStateText() + (ok && V.mode === "ptt" ? "  Hold " + kn("talk") + " (LB) to talk." : ""), x + 10, y + 42, 9, ok ? "#8ae0b0" : (vc.state === "denied" || vc.state === "failed" ? "#ff8a7a" : "#9aa0ac"), "left", 700);
  // input meter
  ctx.fillStyle = "rgba(255,255,255,0.1)"; ctx.fillRect(x + 516, y + 36, 90, 6);
  ctx.fillStyle = vc.level > 0.25 ? "#eb5757" : "#6fcf97"; ctx.fillRect(x + 516, y + 36, Math.min(90, vc.level * 360), 6);
};
// toasts sit above the voice bar in the lobby
var _s39_drawNetOverlay = drawNetOverlay;
drawNetOverlay = function () {
  if (gameState === "versus" && vs && vs.phase === "lobby") { ctx.save(); ctx.translate(0, -56); try { _s39_drawNetOverlay(); } finally { ctx.restore(); } return; }
  return _s39_drawNetOverlay();
};
// leaving the lobby always ends voice
var _s39_leaveVersus = leaveVersus;
leaveVersus = function (page) { vcStop(true); return _s39_leaveVersus(page); };

// ---------------------------------------------------------------------
// Options > Voice chat
// ---------------------------------------------------------------------
MENU_PAGES.voicechat = function () {
  var V = settings.vc;
  titleText("VOICE CHAT", CANVAS_W / 2, 40, 28, { theme: "menu", blur: 14 });
  drawMenuButton("◀ Back", 10, 10, 76, 26, function () { vc.preview = false; if (vc.state === "off") vcStopMic(); menuPage = "options"; playSfx("ui_back"); }, "rgba(40,44,56,0.95)", "#9aa0ac");
  drawPanel(16, 64, 608, 406, 12);
  labelText("For online Duel and Co-op. Off until you turn it on. Voice goes straight between you and the one", 32, 86, 10, "#c8ccd4", "left", 600);
  labelText("other player in your lobby - it never passes through or is stored on the game server.", 32, 100, 10, "#c8ccd4", "left", 600);
  if (!vcSupported()) { labelText("This browser can't do voice chat.", CANVAS_W / 2, 200, 14, "#ff8a7a", "center", 800); return; }
  drawMenuButton("Voice chat: " + (V.enabled ? "ON" : "OFF"), 32, 114, 200, 28, function () { V.enabled = !V.enabled; saveVc(); playSfx("ui_toggle"); }, V.enabled ? "rgba(46,110,70,0.95)" : "rgba(40,44,56,0.95)", V.enabled ? "#8ae0b0" : "#9aa0ac");
  ["ptt", "open"].forEach(function (m, i) {
    var on = V.mode === m;
    drawMenuButton(m === "ptt" ? "Push to talk" : "Open mic", 248 + i * 128, 114, 120, 28, function () { V.mode = m; saveVc(); playSfx("ui_toggle"); }, on ? "rgba(60,48,18,0.98)" : "rgba(30,34,46,0.95)", on ? "#ffd35a" : "#9aa0ac");
  });
  var cap2 = typeof keyCapture !== "undefined" && keyCapture === "talk";
  labelText("Talk key", 512, 108, 9, "#9aa0ac", "left", 800);
  drawMenuButton(cap2 ? "press a key..." : kn("talk") + "  /  LB", 506, 114, 104, 28, function () { keyCapture = "talk"; playSfx("ui_click"); }, cap2 ? "rgba(60,48,18,0.98)" : "rgba(20,22,30,0.96)", cap2 ? "#ffd35a" : "rgba(255,255,255,0.25)");
  drawSlider("vcmic", "Microphone volume (50% = normal)", 40, 178, 260, V.micVol, function (v) { V.micVol = v; saveVc(); });
  drawSlider("vcpar", "Partner volume", 340, 178, 260, V.partnerVol, function (v) { V.partnerVol = v; saveVc(); });
  drawMenuButton(V.muteSelf ? "You are muted - unmute" : "Mute myself", 32, 206, 280, 26, function () { V.muteSelf = !V.muteSelf; saveVc(); }, V.muteSelf ? "rgba(90,30,30,0.95)" : "rgba(30,34,46,0.95)", V.muteSelf ? "#ff8a7a" : "#c8ccd4");
  drawMenuButton(V.mutePartner ? "Partner muted - unmute" : "Mute my partner", 328, 206, 280, 26, function () { V.mutePartner = !V.mutePartner; saveVc(); }, V.mutePartner ? "rgba(90,30,30,0.95)" : "rgba(30,34,46,0.95)", V.mutePartner ? "#ff8a7a" : "#c8ccd4");
  // microphone + test meter
  labelText("MICROPHONE", 32, 258, 11, "#ffd35a", "left", 900);
  var dev = vc.devices.filter(function (d) { return d.deviceId === V.device; })[0];
  drawMenuButton("Device: " + (dev ? (dev.label || "microphone").slice(0, 34) : "system default") + "  ▶", 32, 266, 380, 26, function () {
    if (!vc.devices.length) { vcStartMic(function () {}); return; }
    var ids = [""].concat(vc.devices.map(function (d) { return d.deviceId; })), k = ids.indexOf(V.device);
    V.device = ids[(k + 1) % ids.length]; saveVc();
    var was = vc.preview; vcStopMic(); if (was || vc.state !== "off") vcStartMic(function () {});
  }, "rgba(30,34,46,0.95)", "#c8ccd4");
  drawMenuButton(vc.preview ? "Stop mic test" : "Test my mic", 424, 266, 186, 26, function () {
    vc.preview = !vc.preview;
    if (vc.preview) vcStartMic(function (ok) { if (!ok) vc.preview = false; });
    else if (vc.state === "off") vcStopMic();
  }, vc.preview ? "rgba(46,110,70,0.95)" : "rgba(36,60,90,0.95)", vc.preview ? "#8ae0b0" : "#56ccf2");
  ctx.fillStyle = "rgba(255,255,255,0.1)"; roundRect(ctx, 32, 304, 578, 12, 6); ctx.fill();
  var mw = Math.min(578, vc.level * 2300);
  if (mw > 1) { ctx.fillStyle = vc.level > 0.25 ? "#eb5757" : "#6fcf97"; roundRect(ctx, 32, 304, Math.max(12, mw), 12, 6); ctx.fill(); }
  labelText(vc.preview ? (vc.level > 0.01 ? "Picking you up. If the bar turns red, lower the microphone volume." : "Say something...") : (vc.state === "denied" ? "Microphone blocked - allow it in the browser's site settings, then try again." : "Press Test my mic to check your level."), 32, 332, 10, vc.state === "denied" ? "#ff8a7a" : "#c8ccd4", "left", 600);
  labelText("STATUS: " + vcStateText(), 32, 362, 10, "#9aa0ac", "left", 700);
  labelText("Echo cancellation and noise suppression are on. A speaking icon shows above whoever is talking.", 32, 388, 9, "#8a909c", "left", 600);
  labelText("On very strict networks a relay (TURN) server is needed - the game owner can add one (DEPLOY.md).", 32, 402, 9, "#8a909c", "left", 600);
};
var _s39_drawOptionsPage = drawOptionsPage;
drawOptionsPage = function () {
  var o = drawMenuButton;
  drawMenuButton = function (label, x, y, w, h, onClick, color, border, disabled) {
    if (label === "Remap keys  •  colour assist  •  touch controls") {
      o("Controls & accessibility", x - 30, y, 196, h, onClick, color, border, disabled);
      return o("Voice chat", x + 172, y, 196, h, function () { menuPage = "voicechat"; playSfx("ui_click"); }, "rgba(36,60,90,0.95)", "#56ccf2", disabled);
    }
    return o.apply(this, arguments);
  };
  try { _s39_drawOptionsPage(); } finally { drawMenuButton = o; }
};
