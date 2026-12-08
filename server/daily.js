// Daily Challenge: the server's copy of the date seed (identical to the
// game's dailySetup), optional hand-made overrides, and score sanity checks.
//   Override a day by editing DATA_DIR/daily_overrides.json:
//     { "2026-10-31": { "levels": [2, 5, 8], "mutators": ["cursed", "swift"], "fighter": "phantom", "note": "Halloween" } }
"use strict";
const fs = require("fs");
const path = require("path");

const MUTATORS = ["glass", "elites", "scarce", "swift", "cursed", "vampire", "arsenal", "elemental"];
const FIGHTERS = ["soldier", "ranger", "phantom", "crimson", "arctic", "engineer"];

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seeded(date) {
  const rng = mulberry32(hashStr("warroom|daily|" + date));
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const a = pick([1, 2, 3]);
  const b = pick([3, 4, 5].filter((x) => x > a));
  const c = pick([6, 7, 8]);
  const muts = [];
  while (muts.length < 2) { const k = pick(MUTATORS); if (!muts.includes(k)) muts.push(k); }
  return { date, levels: [a, b, c], mutators: muts, fighter: pick(FIGHTERS), seed: hashStr(date), note: "" };
}
function overrides(dataDir) {
  try { return JSON.parse(fs.readFileSync(path.join(dataDir, "daily_overrides.json"), "utf8")) || {}; } catch (e) { return {}; }
}
function config(date, dataDir) {
  const c = seeded(date), o = overrides(dataDir)[date];
  if (o && typeof o === "object") {
    if (Array.isArray(o.levels) && o.levels.length === 3 && o.levels.every((l) => l >= 1 && l <= 8)) c.levels = o.levels.map(Number);
    if (Array.isArray(o.mutators) && o.mutators.length === 2 && o.mutators.every((m) => MUTATORS.includes(m))) c.mutators = o.mutators.slice();
    if (FIGHTERS.includes(o.fighter)) c.fighter = o.fighter;
    if (typeof o.note === "string") c.note = o.note.slice(0, 80);
    c.custom = true;
  }
  return c;
}
// generous upper bound for an honest run (tallies + kills + flawless + time bonus)
function plausible(cfg, r) {
  const maxKills = cfg.levels.reduce((s, l) => s + 60 + 20 * l, 0);
  if (r.kills < 0 || r.kills > maxKills) return "kills";
  const tallyMax = cfg.levels.reduce((s, l) => s + 2500 + 900 * l, 0);
  const max = tallyMax + r.kills * 10 + 3 * 200 + 900 * 2;
  if (r.score > max) return "score";
  if (r.complete && r.secs < 150) return "time";
  if (r.secs > 6 * 3600) return "time";
  if (r.fighter && r.fighter !== cfg.fighter) return "fighter";
  if (r.levels && r.levels !== cfg.levels.join(",")) return "levels";
  return null;
}
module.exports = { config, plausible, seeded, MUTATORS, FIGHTERS };
