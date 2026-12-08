// War Room - Creator mode maps: save to your account, share by code, browse
// and filter by map name or creator.  Adds actions to the main API.
"use strict";
const crypto = require("crypto");
const { badWords } = require("./names");

const FLOORS = ["outpost", "sewer", "ember", "frost", "jungle", "temple", "deck", "metal", "spire"];
const MAX_PROPS = 80, MAX_MAPS = 30, MAX_ENEMIES = 30;

function cleanMap(raw) {
  let m = raw;
  if (typeof m === "string") { if (m.length > 24000) return null; try { m = JSON.parse(m); } catch (e) { return null; } }
  if (!m || typeof m !== "object" || !FLOORS.includes(m.floor)) return null;
  const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));
  const pt = (p) => (Array.isArray(p) && p.length === 2 ? [num(p[0], 10, 630), num(p[1], 130, 470)] : null);
  const v2 = m.v === 2;                       // v2: every enemy marker is one enemy, optionally typed
  const out = { v: v2 ? 2 : 1, floor: m.floor, props: [], spawn: pt(m.spawn), key: pt(m.key), exitX: num(m.exitX, 60, 580), enemies: [], level: num(m.level || 3, 1, 8) };
  if (v2) out.arrive = m.arrive === "all" ? "all" : "waves";
  if (v2 && Array.isArray(m.pool)) out.pool = m.pool.filter((t) => typeof t === "string" && /^[a-z]{2,16}$/.test(t)).slice(0, 30);
  if (!out.spawn || !out.key) return null;
  if (Array.isArray(m.props)) for (const p of m.props.slice(0, MAX_PROPS)) {
    if (!p || typeof p.k !== "string" || !/^[a-z_]{2,20}$/.test(p.k)) continue;
    out.props.push({ k: p.k, x: num(p.x, 0, 640), y: num(p.y, 118, 480) });
  }
  if (Array.isArray(m.enemies)) for (const e of m.enemies.slice(0, v2 ? MAX_ENEMIES : 9)) {
    if (!Array.isArray(e)) continue;
    const q = pt(e.slice(0, 2)); if (!q) continue;
    if (v2 && typeof e[2] === "string" && /^[a-z]{2,16}$/.test(e[2])) q.push(e[2]);
    out.enemies.push(q);
  }
  return out;
}

function addMapActions(db, api) {
  db.exec(`CREATE TABLE IF NOT EXISTS maps (
             code TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
             name TEXT NOT NULL, floor TEXT, data TEXT NOT NULL, created INTEGER, updated INTEGER, plays INTEGER DEFAULT 0);
           CREATE INDEX IF NOT EXISTS maps_user ON maps (user_id);`);
  const q = {
    get: db.prepare("SELECT m.*, u.name AS author FROM maps m JOIN users u ON u.id = m.user_id WHERE m.code = ?"),
    mine: db.prepare("SELECT code, name, floor, plays, updated FROM maps WHERE user_id = ? ORDER BY updated DESC"),
    count: db.prepare("SELECT COUNT(*) AS n FROM maps WHERE user_id = ?"),
    ins: db.prepare("INSERT INTO maps (code, user_id, name, floor, data, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?)"),
    upd: db.prepare("UPDATE maps SET name = ?, floor = ?, data = ?, updated = ? WHERE code = ? AND user_id = ?"),
    del: db.prepare("DELETE FROM maps WHERE code = ? AND user_id = ?"),
    play: db.prepare("UPDATE maps SET plays = plays + 1 WHERE code = ?"),
    byName: db.prepare("SELECT m.code, m.name, m.floor, m.plays, u.name AS author FROM maps m JOIN users u ON u.id = m.user_id WHERE m.name LIKE ? ESCAPE '\\' ORDER BY m.plays DESC, m.updated DESC LIMIT 30"),
    byUser: db.prepare("SELECT m.code, m.name, m.floor, m.plays, u.name AS author FROM maps m JOIN users u ON u.id = m.user_id WHERE u.name LIKE ? ESCAPE '\\' ORDER BY m.updated DESC LIMIT 30"),
    top: db.prepare("SELECT m.code, m.name, m.floor, m.plays, u.name AS author FROM maps m JOIN users u ON u.id = m.user_id ORDER BY m.plays DESC, m.updated DESC LIMIT 30")
  };
  const newCode = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; for (;;) { let s = "M"; for (let i = 0; i < 6; i++) s += A[crypto.randomInt(A.length)]; if (!q.get.get(s)) return s; } };
  const like = (s) => "%" + String(s || "").replace(/[\\%_]/g, (c) => "\\" + c).slice(0, 30) + "%";
  Object.assign(api.actions, {
    map_save(p) {
      const u = api.userFromToken(p.token);
      if (!u) return { ok: false, error: "auth", message: "Sign in to save maps to your account." };
      const name = String(p.name || "").trim().replace(/\s+/g, " ");
      if (name.length < 3 || name.length > 28) return { ok: false, error: "bad_name", message: "Map names are 3-28 characters." };
      if (badWords(name)) return { ok: false, error: "bad_name", message: "Please choose a different map name." };
      const data = cleanMap(p.data);
      if (!data) return { ok: false, error: "bad_map", message: "That map could not be saved (needs a spawn and a key)." };
      const t = Date.now(), code = String(p.code || "");
      if (code) {
        const r = q.upd.run(name, data.floor, JSON.stringify(data), t, code, u.id);
        if (r.changes) return { ok: true, code: code };
      }
      if (q.count.get(u.id).n >= MAX_MAPS) return { ok: false, error: "full", message: "You can keep " + MAX_MAPS + " maps. Delete one first." };
      const c = newCode();
      q.ins.run(c, u.id, name, data.floor, JSON.stringify(data), t, t);
      return { ok: true, code: c };
    },
    map_mine(p) {
      const u = api.userFromToken(p.token);
      if (!u) return { ok: false, error: "auth" };
      return { ok: true, maps: q.mine.all(u.id) };
    },
    map_get(p) {
      const r = q.get.get(String(p.code || "").toUpperCase().trim());
      if (!r) return { ok: false, error: "not_found", message: "No map with that code." };
      if (p.play) q.play.run(r.code);
      return { ok: true, code: r.code, name: r.name, author: r.author, plays: r.plays, data: JSON.parse(r.data) };
    },
    map_search(p) {
      const s = String(p.q || "").trim();
      const rows = !s ? q.top.all() : p.by === "user" ? q.byUser.all(like(s)) : q.byName.all(like(s));
      return { ok: true, maps: rows };
    },
    map_delete(p) {
      const u = api.userFromToken(p.token);
      if (!u) return { ok: false, error: "auth" };
      return { ok: !!q.del.run(String(p.code || ""), u.id).changes };
    }
  });
}
module.exports = { addMapActions, cleanMap };
