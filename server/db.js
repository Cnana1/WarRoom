// War Room - SQLite storage (built-in node:sqlite, no native modules).
// Everything lives in one file: DATA_DIR/warroom.db  (Railway: mount a volume at DATA_DIR).
"use strict";
const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const SCHEMA_VERSION = 3;

function open(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, "warroom.db"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      hash TEXT,
      email TEXT UNIQUE COLLATE NOCASE,
      google_sub TEXT UNIQUE,
      created TEXT, last_login TEXT, logins INTEGER DEFAULT 0,
      profile TEXT DEFAULT '{}',
      stars TEXT DEFAULT '[]',
      run_save TEXT,
      friend_code TEXT UNIQUE,
      saved_at TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, exp INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS resets (hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, exp INTEGER NOT NULL, used INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS recovery (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, hash TEXT NOT NULL, used INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS daily (
      date TEXT NOT NULL, who TEXT NOT NULL, name TEXT NOT NULL, user_id INTEGER,
      score INTEGER NOT NULL, kills INTEGER, secs INTEGER, complete INTEGER, fighter TEXT, ts INTEGER,
      PRIMARY KEY (date, who)
    );
    CREATE INDEX IF NOT EXISTS daily_rank ON daily (date, score DESC);
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);
  `);
  db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('schema', ?)").run(String(SCHEMA_VERSION));
  return db;
}

// one-time import of the old JSON files (data/users.json, data/daily.json)
function importLegacy(db, dataDir, normalizeProfile) {
  const n = db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
  const usersFile = path.join(dataDir, "users.json");
  if (n === 0 && fs.existsSync(usersFile)) {
    try {
      const old = JSON.parse(fs.readFileSync(usersFile, "utf8"));
      const ins = db.prepare("INSERT OR IGNORE INTO users (name, hash, created, last_login, logins, profile, stars) VALUES (?, ?, ?, ?, ?, ?, ?)");
      let k = 0;
      for (const u of Object.values(old.users || {})) {
        ins.run(u.name, u.hash, u.created || null, u.lastLogin || null, u.logins || 0, JSON.stringify(normalizeProfile(u.profile)), JSON.stringify(u.trophies || []));
        k++;
      }
      console.log("imported", k, "accounts from users.json");
    } catch (e) { console.error("users.json import failed:", e.message); }
  }
  const dailyFile = path.join(dataDir, "daily.json");
  const d = db.prepare("SELECT COUNT(*) AS n FROM daily").get().n;
  if (d === 0 && fs.existsSync(dailyFile)) {
    try {
      const old = JSON.parse(fs.readFileSync(dailyFile, "utf8"));
      const ins = db.prepare("INSERT OR IGNORE INTO daily (date, who, name, score, kills, secs, complete, fighter, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
      for (const date of Object.keys(old)) for (const r of old[date]) ins.run(date, String(r.name).toLowerCase(), r.name, r.score, r.kills || 0, r.secs || 0, r.complete ? 1 : 0, r.fighter || "", r.ts || 0);
    } catch (e) { console.error("daily.json import failed:", e.message); }
  }
}

// nightly copy: DATA_DIR/backups/warroom-YYYY-MM-DD.db (7 kept)
function backup(db, dataDir) {
  const dir = path.join(dataDir, "backups");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "warroom-" + new Date().toISOString().slice(0, 10) + ".db");
  if (!fs.existsSync(file)) {
    try { db.exec("VACUUM INTO '" + file.replace(/'/g, "''") + "'"); } catch (e) { console.error("backup failed:", e.message); }
  }
  const all = fs.readdirSync(dir).filter((f) => /^warroom-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort();
  while (all.length > 7) fs.unlinkSync(path.join(dir, all.shift()));
}

module.exports = { open, importLegacy, backup, SCHEMA_VERSION };
