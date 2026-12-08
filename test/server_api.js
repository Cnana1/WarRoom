// Server API tests: runs the real API against a temporary database.
const os = require("os"), fs = require("fs"), path = require("path");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wr-api-"));
process.env.RESEND_API_KEY = "test"; process.env.MAIL_FROM = "War Room <noreply@example.com>"; process.env.PUBLIC_URL = "https://game.example";
const sent = [];
global.fetch = async (url, opt) => { sent.push({ url, body: JSON.parse(opt.body) }); return { ok: true, status: 200, json: async () => ({}) }; };
const store = require("../server/db"), { makeApi } = require("../server/api");
const db = store.open(dir), api = makeApi(db, dir).actions;
let fails = 0; const assert = (c, m) => { if (!c) { fails++; console.log("FAIL", m); } else console.log("ok  ", m); };
(async () => {
  let r = api.register({ name: "Tester", pass: "secret12", email: "t@example.com", age13: "1" });
  assert(r.ok && r.token && r.recovery.length === 8 && r.friendCode, "register returns token, 8 recovery codes, friend code");
  const tok = r.token, codes = r.recovery;
  assert(!api.register({ name: "tester", pass: "secret12", age13: "1" }).ok, "usernames unique (case-insensitive)");
  assert(api.register({ name: "Other1", pass: "secret12" }).error === "age", "13+ confirmation required");
  assert(api.register({ name: "sh1thead", pass: "secret12", age13: "1" }).error === "bad_name", "offensive names blocked");
  assert(api.register({ name: "Admin", pass: "secret12", age13: "1" }).error === "bad_name", "reserved names blocked");
  assert(api.register({ name: "Other2", pass: "secret12", email: "T@example.com", age13: "1" }).error === "email_taken", "emails unique");
  assert(api.login({ name: "t@example.com", pass: "secret12" }).ok, "login by email");
  assert(api.login({ name: "Tester", pass: "nope123" }).error === "bad_login", "wrong password rejected");
  assert(api.session({ token: tok }).name === "Tester", "session restores");
  // profile + run save survive sign out / in
  api.save({ token: tok, data: JSON.stringify({ profile: { stats: { kills: 5 }, trophies: { lvl1: 1 } }, trophies: [true] }) });
  api.save_run({ token: tok, run: JSON.stringify({ v: 1, level: 4, character: "crimson" }) });
  api.logout({ token: tok });
  assert(!api.session({ token: tok }).ok, "logout kills the session");
  r = api.login({ name: "Tester", pass: "secret12" });
  assert(r.profile.stats.kills === 5 && r.run && r.run.level === 4, "profile and run save come back after signing in again");
  // forgot / reset
  r = await api.forgot({ name: "Tester" });
  assert(r.ok && sent.length === 1 && sent[0].body.to[0] === "t@example.com", "forgot sends one email");
  const link = /https:\/\/game\.example\/reset\.html\?t=([0-9a-f]+)/.exec(sent[0].body.text);
  assert(!!link, "email has a reset link to PUBLIC_URL");
  r = await api.forgot({ name: "nobody@example.com" });
  assert(r.ok && sent.length === 1, "unknown email: same answer, no email (no account probing)");
  assert(api.reset({ t: link[1], pass: "newpass1" }).ok, "reset link sets a new password");
  assert(api.reset({ t: link[1], pass: "again12" }).error === "bad_link", "reset link works only once");
  assert(api.login({ name: "Tester", pass: "newpass1" }).ok, "new password works");
  // recovery code
  r = api.recover({ name: "Tester", code: codes[0], pass: "fromcode1" });
  assert(r.ok && r.codesLeft === 7, "recovery code resets password");
  assert(!api.recover({ name: "Tester", code: codes[0], pass: "x123456" }).ok, "recovery codes are single use");
  // account update + delete
  const t2 = api.login({ name: "Tester", pass: "fromcode1" }).token;
  assert(api.account_update({ token: t2, pass: "wrong", email: "" }).error === "bad_login", "changes need the current password");
  r = api.account_update({ token: t2, pass: "fromcode1", email: "new@example.com", newCodes: "1" });
  assert(r.ok && r.hasEmail && r.recovery.length === 8, "change email + new recovery codes");
  // daily
  const cfg = api.daily_config({ date: new Date().toISOString().slice(0, 10) });
  assert(cfg.levels.length === 3 && cfg.mutators.length === 2, "daily config from the server");
  fs.writeFileSync(path.join(dir, "daily_overrides.json"), JSON.stringify({ [cfg.date]: { levels: [2, 5, 8], fighter: "phantom", note: "Test day" } }));
  const c2 = api.daily_config({ date: cfg.date });
  assert(c2.levels.join() === "2,5,8" && c2.fighter === "phantom" && c2.note === "Test day", "daily overrides file");
  let s = api.daily_submit({ date: c2.date, score: 999999, kills: 10, secs: 900, complete: "1", fighter: "phantom", levels: "2,5,8", token: t2 });
  assert(s.error === "rejected", "impossible score rejected");
  s = api.daily_submit({ date: c2.date, score: 5000, kills: 80, secs: 900, complete: "1", fighter: "phantom", levels: "2,5,8", token: t2 });
  assert(s.ok && s.rank === 1, "plausible score accepted");
  assert(api.daily_submit({ date: c2.date, score: 5000, kills: 80, secs: 900, complete: "1", fighter: "ranger", levels: "2,5,8" }).error === "rejected", "wrong fighter rejected");
  const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  db.prepare("INSERT INTO daily (date, who, name, score, kills, secs, complete, fighter, ts) VALUES (?, 'g:x', 'Champ (guest)', 4321, 50, 700, 1, 'ranger', 0)").run(y);
  const h = api.daily_history({});
  assert(h.days.length === 7 && h.days[0].winner && h.days[0].winner.name === "Champ (guest)", "past winners: yesterday's champion");
  // creator maps
  const mapApi = { actions: api, userFromToken: makeApi(db, dir).userFromToken };
  require("../server/maps").addMapActions(db, mapApi);
  const md = { floor: "jungle", spawn: [320, 430], key: [100, 200], exitX: 320, props: [{ k: "crate", x: 200, y: 260 }, { k: "<bad>", x: 1, y: 1 }], enemies: [[60, 160]] };
  assert(api.map_save({ token: "nope", name: "Ruins", data: JSON.stringify(md) }).error === "auth", "saving maps needs an account");
  let ms = api.map_save({ token: t2, name: "Jungle Gauntlet", data: JSON.stringify(md) });
  assert(ms.ok && /^M[A-Z0-9]{6}$/.test(ms.code), "map saved with a share code");
  assert(api.map_save({ token: t2, name: "sh1t map", data: JSON.stringify(md) }).error === "bad_name", "map names are filtered");
  assert(api.map_save({ token: t2, name: "No key", data: JSON.stringify({ floor: "jungle", spawn: [1, 1] }) }).error === "bad_map", "maps need a spawn and a key");
  let mg = api.map_get({ code: ms.code.toLowerCase(), play: 1 });
  assert(mg.ok && mg.data.props.length === 1 && mg.author === "Tester", "share code loads the map (bad props dropped)");
  assert(api.map_search({ q: "gaunt" }).maps.length === 1 && api.map_search({ q: "test", by: "user" }).maps.length === 1 && api.map_search({ q: "zzz" }).maps.length === 0, "browse by map name or creator");
  assert(api.map_mine({ token: t2 }).maps[0].plays === 1, "plays counted");
  assert(api.map_save({ token: t2, name: "Jungle Gauntlet 2", code: ms.code, data: JSON.stringify(md) }).code === ms.code, "re-saving keeps the code");
  assert(api.map_delete({ token: t2, code: ms.code }).ok && !api.map_get({ code: ms.code }).ok, "delete a map");
  // deletion
  assert(api.account_delete({ token: t2, pass: "nope" }).error === "bad_login", "delete needs password");
  assert(api.account_delete({ token: t2, pass: "fromcode1" }).ok, "account deleted");
  assert(!api.login({ name: "Tester", pass: "fromcode1" }).ok && api.daily_board({ date: c2.date }).rows.length === 0, "account and its scores are gone");
  // legacy import
  const d2 = fs.mkdtempSync(path.join(os.tmpdir(), "wr-legacy-"));
  fs.writeFileSync(path.join(d2, "users.json"), JSON.stringify({ users: { old: { name: "OldTimer", hash: require("../server/api").hashPassword("legacy1"), profile: { stats: { kills: 9 } }, trophies: [true] } } }));
  const db2 = store.open(d2); store.importLegacy(db2, d2, require("../server/api").normalizeProfile);
  assert(makeApi(db2, d2).actions.login({ name: "OldTimer", pass: "legacy1" }).ok, "old users.json accounts are imported");
  store.backup(db, dir);
  assert(fs.readdirSync(path.join(dir, "backups")).length === 1, "nightly backup file written");
  console.log(fails ? "FAILED " + fails : "ALL PASSED"); process.exitCode = fails ? 1 : 0;
})();
