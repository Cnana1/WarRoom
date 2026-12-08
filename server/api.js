// War Room - account + game API (POST /api.php, action=...).  Same actions
// as the old JSON-file server, plus email, password reset, recovery codes,
// Google sign-in, account deletion, run saves, daily config and history.
"use strict";
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const names = require("./names");
const mail = require("./mail");
const google = require("./google");
const daily = require("./daily");

const PBKDF2_ITER = 120000;
const TOKEN_DAYS = 30;
const RESET_MIN = 45;
const LEVEL_STARS = 8;

const sha256 = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const now = () => Math.floor(Date.now() / 1000);
const iso = () => new Date().toISOString();
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const cleanId = (k) => String(k).toLowerCase().replace(/[^a-z0-9_]/g, "");
const validEmail = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[A-Za-z]{2,}$/.test(e);

function hashPassword(pass) {
  const salt = crypto.randomBytes(16).toString("hex");
  return "pbkdf2_sha256$" + PBKDF2_ITER + "$" + salt + "$" + crypto.pbkdf2Sync(pass, salt, PBKDF2_ITER, 32, "sha256").toString("hex");
}
function verifyPassword(pass, stored) {
  const p = String(stored || "").split("$");
  if (p.length !== 4 || p[0] !== "pbkdf2_sha256") return false;
  const h = crypto.pbkdf2Sync(pass, p[2], parseInt(p[1], 10), p[3].length / 2, "sha256").toString("hex");
  return h.length === p[3].length && crypto.timingSafeEqual(Buffer.from(h), Buffer.from(p[3]));
}

function normalizeProfile(p) {
  const out = { v: 3, stats: {}, trophies: {}, seen: {} };
  if (typeof p === "string") { try { p = JSON.parse(p); } catch (e) { p = null; } }
  if (!p || typeof p !== "object") return out;
  for (const sec of ["stats", "trophies", "seen"]) {
    if (!p[sec] || typeof p[sec] !== "object") continue;
    for (const k of Object.keys(p[sec])) {
      const id = cleanId(k), v = p[sec][k];
      if (!id) continue;
      if (sec === "stats" && isFinite(v)) out.stats[id] = Math.max(0, Math.floor(v));
      if (sec === "trophies" && v) out.trophies[id] = isFinite(v) ? Math.floor(v) : 1;
      if (sec === "seen" && v) out.seen[id] = 1;
    }
  }
  if (p.best && isFinite(p.best.wave)) out.best = { wave: Math.max(0, Math.floor(p.best.wave)), ticks: Math.max(0, Math.floor(p.best.ticks || 0)) };
  // later phases keep extra sections here (emotes, pets, locker...) - stored as given, size-capped
  for (const extra of ["emotes", "locker", "pets", "settings"]) if (p[extra] && typeof p[extra] === "object") out[extra] = p[extra];
  return out;
}
function mergeProfiles(a, b) {
  const out = JSON.parse(JSON.stringify(a));
  for (const k of Object.keys(b.stats)) out.stats[k] = Math.max(out.stats[k] || 0, b.stats[k]);
  for (const k of Object.keys(b.trophies)) if (!out.trophies[k]) out.trophies[k] = b.trophies[k];
  for (const k of Object.keys(b.seen)) out.seen[k] = 1;
  const best = (!a.best) ? b.best : (!b.best) ? a.best : ((b.best.wave > a.best.wave || (b.best.wave === a.best.wave && b.best.ticks > a.best.ticks)) ? b.best : a.best);
  if (best) out.best = best;
  for (const extra of ["emotes", "locker", "pets", "settings"]) if (a[extra] || b[extra]) out[extra] = a[extra] || b[extra];
  return out;
}
const stars = (t) => Array.from({ length: LEVEL_STARS }, (_, i) => !!(Array.isArray(t) && t[i]));

function makeApi(db, dataDir) {
  const q = {
    userByName: db.prepare("SELECT * FROM users WHERE name = ?"),
    userByEmail: db.prepare("SELECT * FROM users WHERE email = ?"),
    userById: db.prepare("SELECT * FROM users WHERE id = ?"),
    userByGoogle: db.prepare("SELECT * FROM users WHERE google_sub = ?"),
    insUser: db.prepare("INSERT INTO users (name, hash, email, google_sub, created, last_login, logins, profile, stars, friend_code) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)"),
    touch: db.prepare("UPDATE users SET last_login = ?, logins = logins + 1 WHERE id = ?"),
    insSession: db.prepare("INSERT INTO sessions (hash, user_id, exp) VALUES (?, ?, ?)"),
    session: db.prepare("SELECT user_id FROM sessions WHERE hash = ? AND exp > ?"),
    delSession: db.prepare("DELETE FROM sessions WHERE hash = ?"),
    trimSessions: db.prepare("DELETE FROM sessions WHERE user_id = ? AND hash NOT IN (SELECT hash FROM sessions WHERE user_id = ? ORDER BY exp DESC LIMIT 8)"),
    expired: db.prepare("DELETE FROM sessions WHERE exp < ?"),
    saveProfile: db.prepare("UPDATE users SET profile = ?, stars = ?, saved_at = ? WHERE id = ?"),
    setRun: db.prepare("UPDATE users SET run_save = ? WHERE id = ?"),
    setEmail: db.prepare("UPDATE users SET email = ? WHERE id = ?"),
    setHash: db.prepare("UPDATE users SET hash = ? WHERE id = ?"),
    setGoogle: db.prepare("UPDATE users SET google_sub = ? WHERE id = ?"),
    delUser: db.prepare("DELETE FROM users WHERE id = ?"),
    insReset: db.prepare("INSERT INTO resets (hash, user_id, exp) VALUES (?, ?, ?)"),
    reset: db.prepare("SELECT * FROM resets WHERE hash = ?"),
    useReset: db.prepare("UPDATE resets SET used = 1 WHERE hash = ?"),
    killSessions: db.prepare("DELETE FROM sessions WHERE user_id = ?"),
    delRecovery: db.prepare("DELETE FROM recovery WHERE user_id = ?"),
    insRecovery: db.prepare("INSERT INTO recovery (user_id, hash) VALUES (?, ?)"),
    recovery: db.prepare("SELECT rowid AS rid FROM recovery WHERE user_id = ? AND hash = ? AND used = 0"),
    useRecovery: db.prepare("UPDATE recovery SET used = 1 WHERE rowid = ?"),
    leftRecovery: db.prepare("SELECT COUNT(*) AS n FROM recovery WHERE user_id = ? AND used = 0"),
    best: db.prepare("SELECT name, profile FROM users"),
    dailyGet: db.prepare("SELECT * FROM daily WHERE date = ? AND who = ?"),
    dailyPut: db.prepare("INSERT OR REPLACE INTO daily (date, who, name, user_id, score, kills, secs, complete, fighter, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"),
    dailyTop: db.prepare("SELECT name, score, complete, secs, fighter FROM daily WHERE date = ? ORDER BY score DESC, secs ASC LIMIT ?"),
    dailyRank: db.prepare("SELECT COUNT(*) AS n FROM daily WHERE date = ? AND (score > ? OR (score = ? AND secs < ?))"),
    dailyDelUser: db.prepare("DELETE FROM daily WHERE user_id = ?"),
    dailyPrune: db.prepare("DELETE FROM daily WHERE date < ?")
  };

  function friendCode() {
    for (;;) {
      const c = Array.from(crypto.randomBytes(6)).map((b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
      if (!db.prepare("SELECT 1 FROM users WHERE friend_code = ?").get(c)) return c.slice(0, 3) + "-" + c.slice(3);
    }
  }
  function issueToken(uid) {
    const tok = crypto.randomBytes(32).toString("hex");
    q.insSession.run(sha256(tok), uid, now() + TOKEN_DAYS * 86400);
    q.trimSessions.run(uid, uid);
    return tok;
  }
  function userFromToken(tok) {
    if (!tok) return null;
    const s = q.session.get(sha256(tok), now());
    return s ? q.userById.get(s.user_id) : null;
  }
  function recoveryCodes(uid) {
    q.delRecovery.run(uid);
    const codes = [];
    for (let i = 0; i < 8; i++) {
      const c = Array.from(crypto.randomBytes(8)).map((b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
      const code = c.slice(0, 4) + "-" + c.slice(4);
      codes.push(code);
      q.insRecovery.run(uid, sha256(code));
    }
    return codes;
  }
  function publicUser(u, tok, extra) {
    const r = { ok: true, name: u.name, profile: JSON.parse(u.profile || "{}"), trophies: stars(JSON.parse(u.stars || "[]")),
                email: u.email ? maskEmail(u.email) : null, hasEmail: !!u.email, google: !!u.google_sub, hasPassword: !!u.hash,
                friendCode: u.friend_code, run: u.run_save ? JSON.parse(u.run_save) : null };
    if (tok) r.token = tok;
    return Object.assign(r, extra || {});
  }
  function maskEmail(e) { const [a, b] = e.split("@"); return a.slice(0, 2) + "***@" + b; }
  function newUser(name, pass, email, gsub, profile) {
    const t = iso();
    const info = q.insUser.run(name, pass ? hashPassword(pass) : null, email || null, gsub || null, t, t,
                               JSON.stringify(normalizeProfile(profile)), JSON.stringify(stars([])), friendCode());
    return q.userById.get(Number(info.lastInsertRowid));
  }
  function ticket(payload) {
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    return body + "." + crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  }
  function readTicket(t) {
    const [body, mac] = String(t || "").split(".");
    if (!body || !mac) return null;
    const good = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
    if (good.length !== mac.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(mac))) return null;
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    return p.exp > now() ? p : null;
  }
  let _secret = null;
  function secret() {
    if (_secret) return _secret;
    if (process.env.SECRET) return (_secret = process.env.SECRET);
    const f = path.join(dataDir, "secret.key");
    if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
    return (_secret = fs.readFileSync(f, "utf8").trim());
  }
  const publicUrl = () => String(process.env.PUBLIC_URL || "http://localhost:" + (process.env.PORT || 8080)).replace(/\/$/, "");

  const actions = {
    ping: () => ({ ok: true, v: 4, server: "node", googleClientId: google.enabled() ? process.env.GOOGLE_CLIENT_ID : null, mail: mail.enabled() }),

    site_info: () => ({ ok: true, contact: process.env.CONTACT_EMAIL || null, host: process.env.HOST_NAME || "Railway (railway.app)",
                        mailProvider: mail.enabled() ? "Resend (resend.com)" : null, google: google.enabled() }),

    register: (p) => {
      const name = String(p.name || "").trim(), pass = String(p.pass || ""), email = String(p.email || "").trim().toLowerCase();
      const bad = names.checkName(name);
      if (bad) return { ok: false, error: "bad_name", message: bad };
      if (pass.length < 6 || pass.length > 72) return { ok: false, error: "bad_pass", message: "Passwords need 6-72 characters." };
      if (String(p.age13) !== "1") return { ok: false, error: "age", message: "You must be 13 or older to make an account." };
      if (email && !validEmail(email)) return { ok: false, error: "bad_email", message: "That email address does not look right." };
      if (q.userByName.get(name)) return { ok: false, error: "taken" };
      if (email && q.userByEmail.get(email)) return { ok: false, error: "email_taken", message: "That email is already linked to an account." };
      const u = newUser(name, pass, email, null, p.profile);
      return publicUser(u, issueToken(u.id), { recovery: recoveryCodes(u.id) });
    },

    login: (p) => {
      const who = String(p.name || "").trim(), pass = String(p.pass || "");
      const u = who.includes("@") ? q.userByEmail.get(who.toLowerCase()) : q.userByName.get(who);
      if (!u || !u.hash || !verifyPassword(pass, u.hash)) return { ok: false, error: "bad_login" };
      q.touch.run(iso(), u.id);
      return publicUser(u, issueToken(u.id));
    },

    session: (p) => { const u = userFromToken(p.token); return u ? publicUser(u) : { ok: false, error: "bad_token" }; },

    logout: (p) => { if (p.token) q.delSession.run(sha256(p.token)); return { ok: true }; },

    save: (p) => {
      const u = userFromToken(p.token);
      if (!u) return { ok: false, error: "bad_token" };
      let d = p.data;
      if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { d = {}; } }
      d = d || {};
      const merged = mergeProfiles(normalizeProfile(d.profile), normalizeProfile(u.profile));
      const s = stars(d.trophies), old = stars(JSON.parse(u.stars || "[]"));
      const js = JSON.stringify(merged);
      if (js.length > 200000) return { ok: false, error: "too_big" };
      q.saveProfile.run(js, JSON.stringify(s.map((v, i) => v || old[i])), iso(), u.id);
      return { ok: true, profile: merged };
    },

    save_run: (p) => {
      const u = userFromToken(p.token);
      if (!u) return { ok: false, error: "bad_token" };
      const run = typeof p.run === "string" ? p.run : JSON.stringify(p.run || null);
      if (run.length > 30000) return { ok: false, error: "too_big" };
      q.setRun.run(run === "null" ? null : run, u.id);
      return { ok: true };
    },

    leaderboard: () => {
      const rows = q.best.all().map((u) => ({ name: u.name, best: (JSON.parse(u.profile || "{}").best) || null }))
        .filter((r) => r.best && r.best.wave > 0).map((r) => ({ name: r.name, wave: r.best.wave, ticks: r.best.ticks }))
        .sort((a, b) => (b.wave - a.wave) || (b.ticks - a.ticks)).slice(0, 10);
      return { ok: true, rows };
    },

    // ---- password help ----
    forgot: async (p) => {
      const who = String(p.name || "").trim();
      const u = who.includes("@") ? q.userByEmail.get(who.toLowerCase()) : q.userByName.get(who);
      // same answer whether or not the account exists (nobody can probe for emails)
      const answer = { ok: true, sent: true, mail: mail.enabled() };
      if (!mail.enabled()) return { ok: false, error: "mail_disabled", message: "Email reset is not set up on this server - use a recovery code." };
      if (!u || !u.email) return answer;
      const tok = crypto.randomBytes(32).toString("hex");
      q.insReset.run(sha256(tok), u.id, now() + RESET_MIN * 60);
      const link = publicUrl() + "/reset.html?t=" + tok;
      await mail.send(u.email, "Reset your War Room password",
        "Hi " + u.name + ",\n\nSomeone (hopefully you) asked to reset your War Room password.\nOpen this link within " + RESET_MIN + " minutes to choose a new one:\n" + link +
        "\n\nThe link works once. If you did not ask for this, ignore this email - your password stays the same.",
        "<p>Hi " + u.name + ",</p><p>Someone (hopefully you) asked to reset your War Room password.</p><p><a href=\"" + link + "\">Choose a new password</a> (valid for " + RESET_MIN +
        " minutes, works once).</p><p>If you did not ask for this, ignore this email - your password stays the same.</p>");
      return answer;
    },

    reset: (p) => {
      const pass = String(p.pass || "");
      if (pass.length < 6 || pass.length > 72) return { ok: false, error: "bad_pass", message: "Passwords need 6-72 characters." };
      const r = q.reset.get(sha256(String(p.t || "")));
      if (!r || r.used || r.exp < now()) return { ok: false, error: "bad_link", message: "This reset link has expired or was already used." };
      q.useReset.run(r.hash);
      q.setHash.run(hashPassword(pass), r.user_id);
      q.killSessions.run(r.user_id);
      return { ok: true };
    },

    recover: (p) => {
      const u = q.userByName.get(String(p.name || "").trim());
      const pass = String(p.pass || "");
      if (pass.length < 6 || pass.length > 72) return { ok: false, error: "bad_pass", message: "Passwords need 6-72 characters." };
      const row = u && q.recovery.get(u.id, sha256(String(p.code || "").trim().toLowerCase()));
      if (!row) return { ok: false, error: "bad_code", message: "That username and recovery code do not match." };
      q.useRecovery.run(row.rid);
      q.setHash.run(hashPassword(pass), u.id);
      q.killSessions.run(u.id);
      return publicUser(q.userById.get(u.id), issueToken(u.id), { codesLeft: q.leftRecovery.get(u.id).n });
    },

    // ---- account settings (password required for anything sensitive) ----
    account: (p) => {
      const u = userFromToken(p.token);
      if (!u) return { ok: false, error: "bad_token" };
      return publicUser(u, null, { codesLeft: q.leftRecovery.get(u.id).n });
    },
    account_update: (p) => {
      const u = userFromToken(p.token);
      if (!u) return { ok: false, error: "bad_token" };
      if (u.hash && !verifyPassword(String(p.pass || ""), u.hash)) return { ok: false, error: "bad_login", message: "Your current password is not right." };
      if (p.email !== undefined) {
        const e = String(p.email).trim().toLowerCase();
        if (e && !validEmail(e)) return { ok: false, error: "bad_email", message: "That email address does not look right." };
        const other = e && q.userByEmail.get(e);
        if (other && other.id !== u.id) return { ok: false, error: "email_taken", message: "That email is already linked to an account." };
        q.setEmail.run(e || null, u.id);
      }
      if (p.newPass !== undefined) {
        const np = String(p.newPass);
        if (np.length < 6 || np.length > 72) return { ok: false, error: "bad_pass", message: "Passwords need 6-72 characters." };
        q.setHash.run(hashPassword(np), u.id);
      }
      const out = publicUser(q.userById.get(u.id));
      if (String(p.newCodes) === "1") out.recovery = recoveryCodes(u.id);
      return out;
    },
    account_delete: (p) => {
      const u = userFromToken(p.token);
      if (!u) return { ok: false, error: "bad_token" };
      if (u.hash ? !verifyPassword(String(p.pass || ""), u.hash) : String(p.confirm || "") !== u.name)
        return { ok: false, error: "bad_login", message: u.hash ? "Your password is not right." : "Type your username to confirm." };
      q.dailyDelUser.run(u.id);
      q.delUser.run(u.id);                 // sessions, resets and recovery codes go with it
      return { ok: true };
    },

    // ---- Google ----
    google_login: async (p) => {
      let g;
      try { g = await google.verify(p.credential); } catch (e) { return { ok: false, error: String(e.message || e) }; }
      let u = q.userByGoogle.get(g.sub);
      if (!u && g.email) { u = q.userByEmail.get(g.email); if (u) q.setGoogle.run(g.sub, u.id); }   // link by verified email
      if (u) { q.touch.run(iso(), u.id); return publicUser(q.userById.get(u.id), issueToken(u.id)); }
      return { ok: false, error: "need_name", ticket: ticket({ sub: g.sub, email: g.email, exp: now() + 900 }), suggest: String(g.name || "").replace(/[^A-Za-z0-9_\-]/g, "").slice(0, 20) };
    },
    google_register: (p) => {
      const t = readTicket(p.ticket);
      if (!t) return { ok: false, error: "bad_ticket", message: "That took too long - sign in with Google again." };
      if (String(p.age13) !== "1") return { ok: false, error: "age", message: "You must be 13 or older to make an account." };
      const name = String(p.name || "").trim(), bad = names.checkName(name);
      if (bad) return { ok: false, error: "bad_name", message: bad };
      if (q.userByName.get(name)) return { ok: false, error: "taken" };
      if (q.userByGoogle.get(t.sub)) return { ok: false, error: "exists", message: "That Google account already has a player." };
      const email = t.email && !q.userByEmail.get(t.email) ? t.email : null;
      const u = newUser(name, null, email, t.sub, p.profile);
      return publicUser(u, issueToken(u.id), { recovery: recoveryCodes(u.id) });
    },

    // ---- daily challenge ----
    daily_config: (p) => {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(p.date || "")) ? String(p.date) : day(Date.now());
      return Object.assign({ ok: true }, daily.config(date, dataDir));
    },
    daily_board: (p) => {
      const date = String(p.date || "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: "bad_date" };
      return { ok: true, date, rows: q.dailyTop.all(date, 10).map((r) => Object.assign({}, r, { complete: !!r.complete })) };
    },
    daily_history: () => {
      const out = [];
      for (let k = 1; k <= 7; k++) {
        const d = day(Date.now() - k * 86400000), top = q.dailyTop.all(d, 1)[0];
        out.push({ date: d, winner: top ? Object.assign({}, top, { complete: !!top.complete }) : null, cfg: daily.config(d, dataDir) });
      }
      return { ok: true, days: out };
    },
    daily_submit: (p) => {
      const date = String(p.date || ""), t = Date.now();
      if (![day(t - 86400000), day(t), day(t + 86400000)].includes(date)) return { ok: false, error: "bad_date" };
      const r = { score: Math.floor(Number(p.score)), kills: Math.floor(Number(p.kills) || 0), secs: Math.floor(Number(p.secs) || 0),
                  complete: String(p.complete) === "1", fighter: cleanId(p.fighter || "").slice(0, 12), levels: p.levels ? String(p.levels) : null };
      if (!isFinite(r.score) || r.score < 0) return { ok: false, error: "bad_score" };
      const why = daily.plausible(daily.config(date, dataDir), r);
      if (why) return { ok: false, error: "rejected", reason: why };
      const u = userFromToken(p.token);
      let name, who;
      if (u) { name = u.name; who = "u" + u.id; }
      else {
        const g = String(p.name || "Guest").replace(/[^A-Za-z0-9_\-]/g, "").slice(0, 16) || "Guest";
        if (names.badWords(g)) return { ok: false, error: "bad_name" };
        name = g + " (guest)"; who = "g:" + g.toLowerCase();
      }
      const old = q.dailyGet.get(date, who);
      if (!old || r.score > old.score) q.dailyPut.run(date, who, name, u ? u.id : null, r.score, r.kills, r.secs, r.complete ? 1 : 0, r.fighter, t);
      const mine = q.dailyGet.get(date, who);
      q.dailyPrune.run(day(t - 30 * 86400000));
      const rank = q.dailyRank.get(date, mine.score, mine.score, mine.secs).n + 1;
      return { ok: true, date, rank, name, rows: q.dailyTop.all(date, 10).map((x) => Object.assign({}, x, { complete: !!x.complete })) };
    }
  };

  // housekeeping
  q.expired.run(now());
  return { actions, userFromToken, normalizeProfile };
}

module.exports = { makeApi, normalizeProfile, hashPassword, verifyPassword };
