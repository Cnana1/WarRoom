// Real-time hub tests: a real HTTP server + Node's built-in WebSocket client.
const os = require("os"), fs = require("fs"), path = require("path"), http = require("http");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wr-ws-"));
process.env.TURN_URLS = "turn:turn.test:3478"; process.env.TURN_USERNAME = "u"; process.env.TURN_CREDENTIAL = "pw";
const store = require("../server/db"), { makeApi } = require("../server/api"), { makeHub } = require("../server/ws");
const db = store.open(dir), api = makeApi(db, dir), hub = makeHub(db, api);
let fails = 0; const assert = (c, m) => { if (!c) { fails++; console.log("FAIL", m); } else console.log("ok  ", m); };
const server = http.createServer((q, r) => { r.writeHead(404); r.end(); });
hub.attach(server, "/ws");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function client(port, token) {
  const ws = new WebSocket("ws://127.0.0.1:" + port + "/ws");
  const c = { ws, got: [], wait: null };
  ws.onmessage = (e) => { const m = JSON.parse(e.data); c.got.push(m); };
  c.open = new Promise((res) => { ws.onopen = () => { ws.send(JSON.stringify({ t: "hello", token })); res(); }; });
  c.send = (o) => ws.send(JSON.stringify(o));
  c.last = (t) => { for (let i = c.got.length - 1; i >= 0; i--) if (c.got[i].t === t) return c.got[i]; return null; };
  c.count = (t) => c.got.filter((m) => m.t === t).length;
  return c;
}
server.listen(0, async () => {
  const port = server.address().port;
  const A = api.actions.register({ name: "Alpha", pass: "secret12", age13: "1" });
  const B = api.actions.register({ name: "Bravo", pass: "secret12", age13: "1" });
  const a = client(port, A.token), b = client(port, B.token);
  await a.open; await b.open; await sleep(150);
  assert(a.last("welcome") && a.last("welcome").name === "Alpha", "hello with a session token -> welcome");
  const ice = a.last("welcome").ice;
  assert(Array.isArray(ice) && ice[0].urls.some((u) => /^stun:/.test(u)) && ice.length === 2 && ice[1].urls[0] === "turn:turn.test:3478" && ice[1].credential === "pw", "welcome lists STUN + the configured TURN relay");
  a.send({ t: "rtc", d: { k: "ready" } }); await sleep(100);
  assert(!b.last("rtc"), "voice signals need a shared lobby");
  const bad = client(port, "nope"); await bad.open; await sleep(150);
  assert(bad.last("error") && bad.last("error").where === "auth", "bad token rejected");
  // friends
  a.send({ t: "friend_add", code: B.friendCode.replace("-", "") }); await sleep(150);
  let fb = b.last("friends");
  assert(fb && fb.list.some((f) => f.name === "Alpha" && f.state === "incoming"), "friend request by friend code arrives");
  assert(b.last("toast") && /friend request/.test(b.last("toast").text), "request toast");
  b.send({ t: "friend_accept", name: "Alpha" }); await sleep(150);
  let fa = a.last("friends");
  assert(fa && fa.list.some((f) => f.name === "Bravo" && f.state === "friend" && f.status === "online"), "accepted: friends + online status");
  a.send({ t: "friend_add", code: "Alpha" }); await sleep(100);
  assert(a.last("error") && /own code/.test(a.last("error").message), "cannot add yourself");
  // lobby + invite
  a.send({ t: "lobby_create", char: "crimson" }); await sleep(150);
  const L = a.last("lobby");
  assert(L && /^[A-Z0-9]{5}$/.test(L.code) && L.members.length === 1, "lobby created with a 5-letter code");
  a.send({ t: "invite", name: "Bravo" }); await sleep(150);
  assert(b.last("invited") && b.last("invited").code === L.code, "invite reaches the online friend");
  fb = b.last("friends");
  assert(fb.list.some((f) => f.name === "Alpha" && f.status === "lobby"), "presence shows 'in a lobby'");
  b.send({ t: "lobby_join", code: L.code.toLowerCase(), char: "ranger" }); await sleep(150);
  assert(a.last("lobby").members.length === 2 && b.last("lobby").members[1].char === "ranger", "friend joins by code");
  // lobby emotes: preset only + rate limit
  const before = b.count("emote");
  a.send({ t: "emote", e: "e:happy" }); a.send({ t: "emote", e: "t:1" }); a.send({ t: "emote", e: "<script>" });
  await sleep(150);
  assert(b.count("emote") - before === 1, "emotes are relayed, rate-limited and preset-only");
  a.send({ t: "lobby_pos", x: 100, y: 200, d: 2 }); await sleep(100);
  assert(b.last("pos") && b.last("pos").x === 100, "lobby positions relayed");
  // config + start needs the guest ready
  a.send({ t: "lobby_cfg", cfg: { mode: "coop", arena: 3, rounds: 5 } }); await sleep(100);
  assert(b.last("lobby").cfg.mode === "coop" && b.last("lobby").cfg.rounds === 5, "host sets the mode");
  b.send({ t: "lobby_cfg", cfg: { mode: "duel" } }); await sleep(100);
  assert(a.last("lobby").cfg.mode === "coop", "only the host can change it");
  a.send({ t: "start" }); await sleep(100);
  assert(a.last("error") && /not ready/.test(a.last("error").message), "start waits for the partner");
  b.send({ t: "lobby_me", ready: true }); await sleep(100);
  a.send({ t: "start" }); await sleep(150);
  const st = b.last("start");
  assert(st && st.seed > 0 && st.players.length === 2 && st.host === "Alpha", "match starts for both with one seed");
  // relay
  b.send({ t: "in", k: 7, i: { mx: 1 } }); a.send({ t: "snap", s: { tick: 7 } }); await sleep(150);
  assert(a.last("in") && a.last("in").k === 7, "guest inputs reach the host");
  assert(b.last("snap") && b.last("snap").s.tick === 7, "host snapshots reach the guest");
  b.send({ t: "snap", s: { tick: 99 } }); await sleep(100);
  assert(!(a.last("snap")), "only the host can send snapshots");
  a.send({ t: "lobby_cfg", cfg: { mode: "duel" } });
  a.send({ t: "end", result: { wave: 12 } }); await sleep(150);
  assert(b.last("ended") && b.last("lobby").state === "lobby", "match ends back in the lobby");
  a.send({ t: "pvp_stats" }); await sleep(100);
  assert(a.last("pvp_stats").coopBest === 12, "co-op best wave recorded");
  // voice chat signalling: relayed only to the other lobby member, size-capped, never echoed
  a.send({ t: "rtc", d: { k: "offer", sdp: "v=0 test" } }); await sleep(120);
  assert(b.last("rtc") && b.last("rtc").from === "Alpha" && b.last("rtc").d.sdp === "v=0 test", "voice offer relayed to the partner");
  assert(!a.last("rtc"), "signals are not echoed back");
  b.send({ t: "rtc", d: { k: "answer", sdp: "v=0 ans" } }); b.send({ t: "rtc", d: { k: "ice", c: { candidate: "c1" } } }); await sleep(120);
  assert(a.count("rtc") === 2 && a.last("rtc").d.c.candidate === "c1", "answer + ICE relayed back");
  const n0 = b.count("rtc");
  a.send({ t: "rtc", d: { k: "offer", sdp: "x".repeat(13000) } }); a.send({ t: "rtc", d: "nope" }); a.send({ t: "rtc" }); await sleep(120);
  assert(b.count("rtc") === n0, "oversized or malformed signals dropped");
  assert(a.last("lobby"), "hub still alive after bad signals");
  const n1 = b.count("rtc");
  for (let i = 0; i < 160; i++) { a.send({ t: "rtc", d: { k: "ice", c: { candidate: "f" + i } } }); if (i % 20 === 19) await sleep(260); }   // under the 90/s flood guard
  await sleep(200);
  assert(b.count("rtc") - n1 <= 120 && b.count("rtc") - n1 >= 100, "signal flooding is rate-limited (" + (b.count("rtc") - n1) + ")");
  // host leaves -> lobby closes
  a.send({ t: "lobby_leave" }); await sleep(150);
  assert(b.last("lobby_closed"), "host leaving closes the lobby");
  // disconnect -> offline
  a.ws.close(); await sleep(300);
  fb = b.last("friends");
  assert(fb.list.some((f) => f.name === "Alpha" && f.status === "offline"), "disconnect shows offline");
  b.send({ t: "friend_remove", name: "Alpha" }); await sleep(150);
  assert(!b.last("friends").list.length, "remove friend");
  b.ws.close(); bad.ws.close();
  console.log(fails ? "FAILED " + fails : "ALL PASSED");
  server.close(); process.exit(fails ? 1 : 0);
});
