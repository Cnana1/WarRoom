#!/usr/bin/env node
// =====================================================================
// War Room - game server (one process does everything):
//   * serves the game files
//   * POST /api.php  accounts, profiles, run saves, password reset,
//                    Google sign-in, daily challenge + leaderboards
//   *                 + Creator mode maps (save / share codes / browse)
//   * /ws             real-time hub: presence, friends, lobbies, PvP / co-op relay
// Storage: SQLite file DATA_DIR/warroom.db (built into Node 22.13+).
//
//   node server.js                    -> http://localhost:8080
//   PORT=3000 DATA_DIR=/data node server.js
//
// Environment (all optional): PORT, DATA_DIR, PUBLIC_URL, SECRET,
//   RESEND_API_KEY + MAIL_FROM (reset emails), GOOGLE_CLIENT_ID (Google
//   sign-in), CONTACT_EMAIL + HOST_NAME (privacy page).  See DEPLOY.md.
// =====================================================================
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const store = require("./server/db");
const { makeApi, normalizeProfile } = require("./server/api");
const { makeHub } = require("./server/ws");
const { addMapActions } = require("./server/maps");

const ROOT = __dirname;
const DATA = path.resolve(process.env.DATA_DIR || path.join(ROOT, "data"));
const PORT = parseInt(process.env.PORT || "8080", 10);

const db = store.open(DATA);
store.importLegacy(db, DATA, normalizeProfile);
store.backup(db, DATA);
setInterval(() => store.backup(db, DATA), 6 * 3600 * 1000).unref();
const api = makeApi(db, DATA);
addMapActions(db, api);
const hub = makeHub(db, api);

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".svg": "image/svg+xml", ".ico": "image/x-icon", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav",
  ".woff2": "font/woff2", ".woff": "font/woff", ".txt": "text/plain; charset=utf-8"
};
const BLOCKED_DIRS = ["data", "server", "tools", "test", "node_modules"];

// ---------------------------------------------------------------- rate limits
const LIMITS = { map_save: 20, map_search: 60, login: 12, register: 6, forgot: 4, reset: 8, recover: 8, google_login: 12, google_register: 6, daily_submit: 10, account_update: 10, account_delete: 5 };
const buckets = new Map();
function limited(ip, action) {
  const max = LIMITS[action];
  if (!max) return false;
  const k = ip + "|" + action, t = Date.now();
  let b = buckets.get(k);
  if (!b || b.reset < t) { b = { n: 0, reset: t + 60000 }; buckets.set(k, b); }
  b.n++;
  return b.n > max;
}
setInterval(() => { const t = Date.now(); for (const [k, b] of buckets) if (b.reset < t) buckets.delete(k); }, 60000).unref();

function parseBody(req, cb) {
  let raw = "";
  req.on("data", (c) => { raw += c; if (raw.length > 1e6) req.destroy(); });
  req.on("end", () => {
    const type = String(req.headers["content-type"] || "");
    if (type.includes("application/json")) { try { cb(JSON.parse(raw)); } catch (e) { cb({}); } return; }
    const o = {};
    new URLSearchParams(raw).forEach((v, k) => { o[k] = v; });
    cb(o);
  });
}
function clientIp(req) { return String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim(); }

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/api.php" || rel === "/api") {
    const q = {};
    url.searchParams.forEach((v, k) => { q[k] = v; });
    const done = async (params) => {
      const p = Object.assign(q, params), action = String(p.action || "");
      let out;
      if (limited(clientIp(req), action)) out = { ok: false, error: "slow_down", message: "Too many tries - wait a minute." };
      else if (!api.actions[action]) out = { ok: false, error: "unknown_action" };
      else { try { out = await api.actions[action](p); } catch (e) { console.error(e); out = { ok: false, error: "server", message: "Server error." }; } }
      const fail = out && (out.error === "bad_login" || out.error === "bad_code");
      setTimeout(() => {
        res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        res.end(JSON.stringify(out));
      }, fail ? 400 : 0);
    };
    if (req.method === "POST") parseBody(req, done); else done({});
    return;
  }
  if (rel === "/") rel = "/war_room.html";
  const file = path.normalize(path.join(ROOT, rel));
  const top = path.relative(ROOT, file).split(path.sep)[0];
  if (!file.startsWith(ROOT + path.sep) || BLOCKED_DIRS.includes(top) || file.startsWith(DATA) || path.basename(file).startsWith(".") ||
      /\.(md|sh|py|db|key|log)$/.test(file) || path.basename(file) === "package.json" || file.endsWith("server.js")) {
    res.writeHead(403); res.end("forbidden"); return;
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end("not found"); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { "Content-Type": TYPES[ext] || "application/octet-stream", "Content-Length": st.size,
                         "Cache-Control": (ext === ".html" || ext === ".js") ? "no-cache" : "max-age=3600",
                         "X-Content-Type-Options": "nosniff" });
    fs.createReadStream(file).pipe(res);
  });
});
hub.attach(server, "/ws");
server.listen(PORT, () => console.log("War Room running at http://localhost:" + PORT + "   (data: " + DATA + ")"));
module.exports = { server, db, hub };
