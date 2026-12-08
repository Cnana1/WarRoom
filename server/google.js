// "Sign in with Google": verifies the ID token Google hands the browser
// (RS256, Google's published keys) - no extra packages.  Needs GOOGLE_CLIENT_ID.
"use strict";
const crypto = require("crypto");
let keys = null, keysExp = 0;
function enabled() { return !!process.env.GOOGLE_CLIENT_ID; }
async function googleKeys() {
  if (keys && Date.now() < keysExp) return keys;
  const r = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  const j = await r.json();
  const cc = String(r.headers.get("cache-control") || ""), m = /max-age=(\d+)/.exec(cc);
  keys = {}; for (const k of j.keys) keys[k.kid] = k;
  keysExp = Date.now() + (m ? parseInt(m[1], 10) : 3600) * 1000;
  return keys;
}
const b64 = (s) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
async function verify(idToken) {
  if (!enabled()) throw new Error("google_disabled");
  const parts = String(idToken || "").split(".");
  if (parts.length !== 3) throw new Error("bad_token");
  const head = JSON.parse(b64(parts[0]).toString()), body = JSON.parse(b64(parts[1]).toString());
  if (head.alg !== "RS256") throw new Error("bad_token");
  const jwk = (await googleKeys())[head.kid];
  if (!jwk) throw new Error("bad_token");
  const ok = crypto.verify("RSA-SHA256", Buffer.from(parts[0] + "." + parts[1]), crypto.createPublicKey({ key: jwk, format: "jwk" }), b64(parts[2]));
  if (!ok) throw new Error("bad_token");
  if (body.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error("bad_token");
  if (body.iss !== "accounts.google.com" && body.iss !== "https://accounts.google.com") throw new Error("bad_token");
  if (!body.exp || body.exp * 1000 < Date.now()) throw new Error("expired");
  return { sub: String(body.sub), email: body.email_verified ? String(body.email || "").toLowerCase() : null, name: body.given_name || "" };
}
module.exports = { enabled, verify };
