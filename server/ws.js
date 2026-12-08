// War Room - real-time hub on /ws (no npm packages: a small RFC 6455 WebSocket
// implementation on top of Node's http "upgrade" event).
//   * presence: who of your friends is online / in a lobby / in a match
//   * friends: add by friend code or name, accept / decline / remove (SQLite)
//   * lobbies: 2 players, 5-letter code, host picks mode / arena / rounds,
//     lobby emotes (preset only, rate-limited), invites to online friends
//   * matches: the host simulates; the guest sends inputs ("in"), the host
//     sends snapshots ("snap").  The server only relays inside a lobby.
"use strict";
const crypto = require("crypto");

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_MSG = 64 * 1024;
const EMOTE_RE = /^(e:[a-z]{2,12}|t:[0-7]|d:[a-z]{2,12})$/;

// ------------------------------------------------------------- framing
function accept(req, socket) {
  const key = req.headers["sec-websocket-key"];
  if (!key || String(req.headers.upgrade || "").toLowerCase() !== "websocket") { socket.destroy(); return false; }
  const acc = crypto.createHash("sha1").update(key + GUID).digest("base64");
  socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + acc + "\r\n\r\n");
  socket.setNoDelay(true);
  return true;
}
function frame(opcode, payload) {
  const len = payload.length;
  let head;
  if (len < 126) { head = Buffer.alloc(2); head[1] = len; }
  else if (len < 65536) { head = Buffer.alloc(4); head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  head[0] = 0x80 | opcode;
  return Buffer.concat([head, payload]);
}
class Conn {
  constructor(socket, onText, onClose) {
    this.socket = socket; this.buf = Buffer.alloc(0); this.frag = null; this.closed = false;
    this.onText = onText; this.onClose = onClose; this.alive = true;
    socket.on("data", (d) => this.feed(d));
    socket.on("close", () => this.end());
    socket.on("error", () => this.end());
  }
  feed(d) {
    this.buf = Buffer.concat([this.buf, d]);
    if (this.buf.length > MAX_MSG * 2) { this.close(1009); return; }
    for (;;) {
      if (this.buf.length < 2) return;
      const b0 = this.buf[0], b1 = this.buf[1], fin = !!(b0 & 0x80), op = b0 & 0x0f, masked = !!(b1 & 0x80);
      let len = b1 & 0x7f, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      if (len > MAX_MSG) { this.close(1009); return; }
      if (!masked) { this.close(1002); return; }           // clients must mask
      if (this.buf.length < off + 4 + len) return;
      const mask = this.buf.slice(off, off + 4), data = Buffer.from(this.buf.slice(off + 4, off + 4 + len));
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      this.buf = this.buf.slice(off + 4 + len);
      if (op === 0x8) { this.close(1000); return; }
      if (op === 0x9) { this.send(data, 0xA); continue; }
      if (op === 0xA) { this.alive = true; continue; }
      if (op === 0x1 || op === 0x0) {
        this.frag = this.frag ? Buffer.concat([this.frag, data]) : data;
        if (this.frag.length > MAX_MSG) { this.close(1009); return; }
        if (fin) { const t = this.frag.toString("utf8"); this.frag = null; this.onText(t); }
      }
    }
  }
  send(payload, op) {
    if (this.closed) return;
    try { this.socket.write(frame(op || 0x1, Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload)))); } catch (e) { this.end(); }
  }
  json(o) { this.send(JSON.stringify(o)); }
  close(code) {
    if (this.closed) return;
    const p = Buffer.alloc(2); p.writeUInt16BE(code || 1000, 0);
    try { this.socket.write(frame(0x8, p)); } catch (e) {}
    try { this.socket.end(); } catch (e) {}
    this.end();
  }
  end() { if (this.closed) return; this.closed = true; try { this.socket.destroy(); } catch (e) {} this.onClose(); }
}

// ICE servers for voice chat: free public STUN, plus an optional TURN relay
// (TURN_URLS="turn:host:3478,turns:host:5349", TURN_USERNAME, TURN_CREDENTIAL)
function iceServers() {
  const stun = (process.env.STUN_URLS === undefined ? "stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302" : process.env.STUN_URLS).split(",").map((u) => u.trim()).filter(Boolean);
  const list = stun.length ? [{ urls: stun }] : [];
  if (process.env.TURN_URLS) list.push({ urls: process.env.TURN_URLS.split(",").map((u) => u.trim()), username: process.env.TURN_USERNAME || "", credential: process.env.TURN_CREDENTIAL || "" });
  return list;
}

// ------------------------------------------------------------- the hub
function makeHub(db, api) {
  db.exec(`CREATE TABLE IF NOT EXISTS friends (
             a INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
             b INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
             status TEXT NOT NULL, created INTEGER, PRIMARY KEY (a, b));
           CREATE INDEX IF NOT EXISTS friends_b ON friends (b);
           CREATE TABLE IF NOT EXISTS pvp (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
             wins INTEGER DEFAULT 0, losses INTEGER DEFAULT 0, coop_best INTEGER DEFAULT 0);`);
  const q = {
    byCode: db.prepare("SELECT id, name FROM users WHERE friend_code = ?"),
    byName: db.prepare("SELECT id, name FROM users WHERE name = ?"),
    rel: db.prepare("SELECT * FROM friends WHERE a = ? AND b = ?"),
    put: db.prepare("INSERT OR REPLACE INTO friends (a, b, status, created) VALUES (?, ?, ?, ?)"),
    del: db.prepare("DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)"),
    mine: db.prepare("SELECT f.a, f.b, f.status, ua.name AS an, ub.name AS bn FROM friends f JOIN users ua ON ua.id = f.a JOIN users ub ON ub.id = f.b WHERE f.a = ? OR f.b = ?"),
    countMine: db.prepare("SELECT COUNT(*) AS n FROM friends WHERE a = ? OR b = ?"),
    pvpGet: db.prepare("SELECT * FROM pvp WHERE user_id = ?"),
    pvpPut: db.prepare("INSERT INTO pvp (user_id, wins, losses, coop_best) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET wins = excluded.wins, losses = excluded.losses, coop_best = excluded.coop_best")
  };
  const online = new Map();      // user id -> Set of clients
  const lobbies = new Map();     // code -> lobby
  const clients = new Set();

  function status(uid) {
    const set = online.get(uid);
    if (!set || !set.size) return "offline";
    for (const c of set) if (c.lobby) return c.lobby.state === "playing" ? "playing" : "lobby";
    return "online";
  }
  function friendList(uid) {
    return q.mine.all(uid, uid).map((r) => {
      const other = r.a === uid ? { id: r.b, name: r.bn } : { id: r.a, name: r.an };
      const state = r.status === "accepted" ? "friend" : (r.a === uid ? "outgoing" : "incoming");
      return { name: other.name, state: state, status: state === "friend" ? status(other.id) : "offline", id: other.id };
    });
  }
  function pushFriends(uid) {
    const set = online.get(uid);
    if (!set) return;
    const list = friendList(uid).map((f) => ({ name: f.name, state: f.state, status: f.status }));
    for (const c of set) c.conn.json({ t: "friends", list: list });
  }
  function notifyFriendsOf(uid) { for (const f of friendList(uid)) if (f.state === "friend" || f.state === "incoming" || f.state === "outgoing") pushFriends(f.id); }
  function toUser(uid, msg) { const set = online.get(uid); if (set) for (const c of set) c.conn.json(msg); }

  function lobbyView(L) {
    return { t: "lobby", code: L.code, host: L.host.user.name, state: L.state, cfg: L.cfg,
             members: L.members.map((m) => ({ name: m.user.name, char: m.char || "soldier", ready: !!m.ready, host: m === L.host })) };
  }
  function lobbyBroadcast(L, msg, except) { for (const m of L.members) if (m !== except) m.conn.json(msg); }
  function newCode() {
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    for (;;) { let s = ""; for (let i = 0; i < 5; i++) s += A[crypto.randomInt(A.length)]; if (!lobbies.has(s)) return s; }
  }
  function leaveLobby(c) {
    const L = c.lobby;
    if (!L) return;
    c.lobby = null; c.ready = false;
    L.members = L.members.filter((m) => m !== c);
    if (!L.members.length || L.host === c) {
      lobbies.delete(L.code);
      for (const m of L.members) { m.lobby = null; m.ready = false; m.conn.json({ t: "lobby_closed", reason: "The host left." }); notifyFriendsOf(m.user.id); }
    } else {
      L.state = "lobby";
      lobbyBroadcast(L, { t: "left", name: c.user.name });
      lobbyBroadcast(L, lobbyView(L));
    }
    notifyFriendsOf(c.user.id);
  }

  const H = {
    friends(c) { pushFriends(c.user.id); },
    friend_add(c, m) {
      const key = String(m.code || "").trim();
      const raw = key.toUpperCase().replace(/[^A-Z0-9]/g, "");
      const u = (/^[A-Z0-9]{3}-?[A-Z0-9]{3}$/i.test(key) && q.byCode.get(raw.slice(0, 3) + "-" + raw.slice(3))) || q.byName.get(key);
      if (!u) return c.conn.json({ t: "error", where: "friends", message: "No player with that friend code or name." });
      if (u.id === c.user.id) return c.conn.json({ t: "error", where: "friends", message: "That's your own code." });
      if (q.countMine.get(c.user.id, c.user.id).n >= 100) return c.conn.json({ t: "error", where: "friends", message: "Friend list is full (100)." });
      const back = q.rel.get(u.id, c.user.id), fwd = q.rel.get(c.user.id, u.id);
      if ((back && back.status === "accepted") || (fwd && fwd.status === "accepted")) return c.conn.json({ t: "error", where: "friends", message: "You are already friends." });
      if (back) { q.put.run(u.id, c.user.id, "accepted", Date.now()); toUser(u.id, { t: "toast", text: c.user.name + " accepted your friend request." }); }
      else q.put.run(c.user.id, u.id, "pending", Date.now());
      if (!back) toUser(u.id, { t: "toast", text: c.user.name + " sent you a friend request." });
      pushFriends(c.user.id); pushFriends(u.id);
    },
    friend_accept(c, m) {
      const u = q.byName.get(String(m.name || ""));
      if (!u) return;
      const r = q.rel.get(u.id, c.user.id);
      if (!r) return;
      q.put.run(u.id, c.user.id, "accepted", Date.now());
      toUser(u.id, { t: "toast", text: c.user.name + " accepted your friend request." });
      pushFriends(c.user.id); pushFriends(u.id);
    },
    friend_remove(c, m) {      // also declines / cancels
      const u = q.byName.get(String(m.name || ""));
      if (!u) return;
      q.del.run(u.id, c.user.id, c.user.id, u.id);
      pushFriends(c.user.id); pushFriends(u.id);
    },
    invite(c, m) {
      const u = q.byName.get(String(m.name || ""));
      if (!u || !c.lobby) return;
      const a = q.rel.get(u.id, c.user.id), b = q.rel.get(c.user.id, u.id);
      if (!((a && a.status === "accepted") || (b && b.status === "accepted"))) return c.conn.json({ t: "error", where: "invite", message: "You can only invite friends." });
      if (status(u.id) === "offline") return c.conn.json({ t: "error", where: "invite", message: u.name + " is offline." });
      toUser(u.id, { t: "invited", from: c.user.name, code: c.lobby.code, mode: c.lobby.cfg.mode });
      c.conn.json({ t: "toast", text: "Invite sent to " + u.name + "." });
    },
    lobby_create(c, m) {
      leaveLobby(c);
      const L = { code: newCode(), host: c, members: [c], state: "lobby", cfg: { mode: "duel", arena: 0, rounds: 3 }, created: Date.now() };
      lobbies.set(L.code, L);
      c.lobby = L; c.char = String(m.char || "soldier").slice(0, 16); c.ready = false;
      c.conn.json(lobbyView(L));
      notifyFriendsOf(c.user.id);
    },
    lobby_join(c, m) {
      const L = lobbies.get(String(m.code || "").toUpperCase().trim());
      if (!L) return c.conn.json({ t: "error", where: "lobby", message: "No lobby with that code." });
      if (L.members.includes(c)) return c.conn.json(lobbyView(L));
      if (L.members.length >= 2) return c.conn.json({ t: "error", where: "lobby", message: "That lobby is full." });
      if (L.state !== "lobby") return c.conn.json({ t: "error", where: "lobby", message: "That match already started." });
      if (L.members.some((x) => x.user.id === c.user.id)) return c.conn.json({ t: "error", where: "lobby", message: "You are already in that lobby in another tab." });
      leaveLobby(c);
      c.lobby = L; c.char = String(m.char || "soldier").slice(0, 16); c.ready = false;
      L.members.push(c);
      lobbyBroadcast(L, lobbyView(L));
      lobbyBroadcast(L, { t: "joined", name: c.user.name }, c);
      notifyFriendsOf(c.user.id);
    },
    lobby_leave(c) { leaveLobby(c); },
    lobby_cfg(c, m) {
      const L = c.lobby;
      if (!L || L.host !== c || L.state !== "lobby" || !m.cfg) return;
      const cfg = m.cfg;
      L.cfg = { mode: cfg.mode === "coop" ? "coop" : "duel", arena: Math.max(0, Math.min(40, cfg.arena | 0)), rounds: [1, 3, 5].includes(cfg.rounds | 0) ? cfg.rounds | 0 : 3 };
      for (const x of L.members) x.ready = false;
      lobbyBroadcast(L, lobbyView(L));
    },
    lobby_me(c, m) {       // fighter / ready flag
      const L = c.lobby;
      if (!L) return;
      if (m.char) c.char = String(m.char).slice(0, 16);
      if (m.ready !== undefined) c.ready = !!m.ready;
      lobbyBroadcast(L, lobbyView(L));
    },
    lobby_pos(c, m) {
      const L = c.lobby;
      if (!L || L.state !== "lobby") return;
      lobbyBroadcast(L, { t: "pos", name: c.user.name, x: +m.x || 0, y: +m.y || 0, d: m.d | 0, mv: !!m.mv, dn: m.dn ? String(m.dn).slice(0, 12) : null }, c);
    },
    emote(c, m) {
      const L = c.lobby, e = String(m.e || "");
      if (!L || !EMOTE_RE.test(e)) return;
      const t = Date.now();
      if (t - (c.lastEmote || 0) < 1200) return;      // rate limit
      c.lastEmote = t;
      lobbyBroadcast(L, { t: "emote", name: c.user.name, e: e }, c);
    },
    start(c, m) {
      const L = c.lobby;
      if (!L || L.host !== c || L.members.length !== 2 || L.state !== "lobby") return;
      if (!L.members.every((x) => x === L.host || x.ready)) return c.conn.json({ t: "error", where: "lobby", message: "Your partner is not ready yet." });
      L.state = "playing";
      const seed = crypto.randomInt(1, 2 ** 31 - 1);
      lobbyBroadcast(L, { t: "start", cfg: L.cfg, seed: seed, host: L.host.user.name,
                          players: L.members.map((x) => ({ name: x.user.name, char: x.char || "soldier" })) });
      for (const x of L.members) notifyFriendsOf(x.user.id);
    },
    in(c, m) { const L = c.lobby; if (L && L.state === "playing" && L.host !== c) L.host.conn.json({ t: "in", k: m.k | 0, i: m.i }); },
    snap(c, m) { const L = c.lobby; if (L && L.state === "playing" && L.host === c) lobbyBroadcast(L, { t: "snap", s: m.s }, c); },
    end(c, m) {
      const L = c.lobby;
      if (!L || L.host !== c || L.state !== "playing") return;
      L.state = "lobby";
      for (const x of L.members) x.ready = false;
      const r = m.result || {};
      // record online results (the host reports; both sides see the same outcome)
      if (L.cfg.mode === "duel" && r.winner) {
        for (const x of L.members) {
          const row = q.pvpGet.get(x.user.id) || { wins: 0, losses: 0, coop_best: 0 };
          if (x.user.name === r.winner) row.wins++; else row.losses++;
          q.pvpPut.run(x.user.id, row.wins, row.losses, row.coop_best);
        }
      } else if (L.cfg.mode === "coop" && r.wave) {
        for (const x of L.members) {
          const row = q.pvpGet.get(x.user.id) || { wins: 0, losses: 0, coop_best: 0 };
          q.pvpPut.run(x.user.id, row.wins, row.losses, Math.max(row.coop_best, r.wave | 0));
        }
      }
      lobbyBroadcast(L, { t: "ended", result: r }, c);
      lobbyBroadcast(L, lobbyView(L));
      for (const x of L.members) notifyFriendsOf(x.user.id);
    },
    pvp_stats(c) { const row = q.pvpGet.get(c.user.id) || { wins: 0, losses: 0, coop_best: 0 }; c.conn.json({ t: "pvp_stats", wins: row.wins, losses: row.losses, coopBest: row.coop_best }); },
    // voice chat signalling (WebRTC offer / answer / ICE) - only to the other lobby member
    rtc(c, m) {
      const L = c.lobby;
      if (!L || !m.d || typeof m.d !== "object") return;
      const raw = JSON.stringify(m.d);
      if (raw.length > 12000) return;
      const t = Date.now();                              // at most 120 signals per 10 s (a call needs ~20)
      if (!c.rtcWin || t - c.rtcWin > 10000) { c.rtcWin = t; c.rtcN = 0; }
      if (++c.rtcN > 120) return;
      lobbyBroadcast(L, { t: "rtc", from: c.user.name, d: m.d }, c);
    },
    ping(c) { c.conn.json({ t: "pong" }); }
  };

  function attach(server, path) {
    server.on("upgrade", (req, socket) => {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname !== path) { socket.destroy(); return; }
      if (!accept(req, socket)) return;
      const c = { user: null, lobby: null, msgs: 0, window: Date.now(), conn: null };
      c.conn = new Conn(socket, (text) => onMessage(c, text), () => onClose(c));
      clients.add(c);
      c.authTimer = setTimeout(() => { if (!c.user) c.conn.close(4001); }, 10000);
    });
    setInterval(() => {
      for (const c of clients) {
        if (!c.conn.alive) { c.conn.close(1001); continue; }
        c.conn.alive = false;
        c.conn.send(Buffer.alloc(0), 0x9);
      }
      const t = Date.now();
      for (const [code, L] of lobbies) if (!L.members.length || t - L.created > 6 * 3600 * 1000) lobbies.delete(code);
    }, 25000).unref();
  }
  function onMessage(c, text) {
    const t = Date.now();
    if (t - c.window > 1000) { c.window = t; c.msgs = 0; }
    if (++c.msgs > 90) return;                          // flood guard (inputs + snapshots run at 20 Hz)
    let m;
    try { m = JSON.parse(text); } catch (e) { return; }
    if (!m || typeof m.t !== "string") return;
    if (!c.user) {
      if (m.t !== "hello") return;
      const u = api.userFromToken(String(m.token || ""));
      if (!u) { c.conn.json({ t: "error", where: "auth", message: "Please sign in again." }); c.conn.close(4003); return; }
      clearTimeout(c.authTimer);
      c.user = { id: u.id, name: u.name };
      if (!online.has(u.id)) online.set(u.id, new Set());
      online.get(u.id).add(c);
      c.conn.json({ t: "welcome", name: u.name, friendCode: u.friend_code, ice: iceServers() });
      pushFriends(u.id);
      notifyFriendsOf(u.id);
      return;
    }
    const h = H[m.t];
    if (h) { try { h(c, m); } catch (e) { console.error("ws", m.t, e.message); } }
  }
  function onClose(c) {
    clients.delete(c);
    clearTimeout(c.authTimer);
    if (!c.user) return;
    leaveLobby(c);
    const set = online.get(c.user.id);
    if (set) { set.delete(c); if (!set.size) online.delete(c.user.id); }
    notifyFriendsOf(c.user.id);
  }
  return { attach, lobbies, online, H };
}

module.exports = { makeHub, Conn, frame };
