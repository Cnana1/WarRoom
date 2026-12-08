# Deploying War Room on Railway

One Node server runs everything: the game files, accounts, saves, leaderboards, Creator maps, friends and online multiplayer (WebSocket on `/ws`, no extra packages). Data lives in a single SQLite file on a Railway **volume**, so it survives restarts and redeploys.

Cost: Railway **Hobby** plan, $5/month (includes $5 of usage and 5 GB of volume storage). A small game like this normally stays inside that.

## 1. Put the game on GitHub
1. Create a new GitHub repository (private is fine).
2. Upload the contents of this folder (everything except `data/`, which is already in `.gitignore`).

## 2. Create the Railway service
1. Sign in at railway.com, choose the **Hobby** plan.
2. **New Project → Deploy from GitHub repo** and pick your repository.
3. Railway sees `package.json` and runs `npm start` (= `node server.js`). Node 22.13 or newer is used automatically (`engines` in package.json).
4. Keep the service at **1 replica** (SQLite is one file on one volume).

## 3. Add the volume (your permanent disk)
1. In the project canvas: **+ New → Volume** (or right-click the service → Attach volume).
2. Attach it to the War Room service with mount path **`/data`**.

## 4. Variables (service → Variables)
| Variable | Required | Value |
|---|---|---|
| `DATA_DIR` | yes | `/data` |
| `PUBLIC_URL` | yes | your public address, e.g. `https://warroom.up.railway.app` (used in reset emails) |
| `SECRET` | recommended | any long random string (signs Google sign-up tickets) |
| `CONTACT_EMAIL` | recommended | shown on the privacy page |
| `HOST_NAME` | optional | defaults to "Railway (railway.app)" on the privacy page |
| `RESEND_API_KEY` | for email reset | from resend.com → API Keys |
| `MAIL_FROM` | for email reset | e.g. `War Room <noreply@yourdomain.com>` (must be a domain you verified in Resend) |
| `GOOGLE_CLIENT_ID` | for Google sign-in | from Google Cloud, see below |

`PORT` is set by Railway automatically.

## 5. Get a public address
Service → **Settings → Networking → Generate Domain** (or add your own domain). Put that address in `PUBLIC_URL`.

## Optional: password-reset emails (Resend, free up to 3,000/month)
1. Sign up at resend.com, **Domains → Add Domain**, add the DNS records it shows at your domain registrar, wait for "Verified".
2. **API Keys → Create** and copy the key into `RESEND_API_KEY`; set `MAIL_FROM` to an address on that domain.
Without these, "Forgot password?" tells players to use a recovery code instead (every account gets 8 at sign-up).

## Optional: Sign in with Google (free)
1. console.cloud.google.com → create a project → **APIs & Services → OAuth consent screen**: External, app name "War Room", your support email; add the scopes `email`, `profile`, `openid`.
2. **Credentials → Create credentials → OAuth client ID → Web application**.
3. **Authorized JavaScript origins**: your `PUBLIC_URL` (and `http://localhost:8080` for testing).
4. Copy the client ID into `GOOGLE_CLIENT_ID`. The button appears on the sign-in screen automatically.

## Daily Challenge
Every day's run is generated from the date (no code changes needed). To hand-make a day, create `/data/daily_overrides.json` on the volume (Railway → service → volume → file browser, or a one-off shell):
```json
{ "2026-10-31": { "levels": [2, 5, 8], "mutators": ["cursed", "swift"], "fighter": "phantom", "note": "Halloween" } }
```
Mutators: glass, elites, scarce, swift, cursed, vampire, arsenal, elemental. Fighters: soldier, ranger, phantom, crimson, arctic, engineer.

## Multiplayer
The real-time hub runs inside the same server on `/ws` - nothing to configure. Railway supports WebSockets on the generated domain. Keep **1 replica** (lobbies live in memory).

**Voice chat** (online Duel / Co-op, off by default for every player) is peer-to-peer WebRTC: the server only relays the connection handshake, no audio touches it. It needs HTTPS (Railway's domain is fine) and works for most home and mobile networks with the built-in public STUN servers. Players behind very strict networks (some offices, schools, carrier-grade NAT) also need a TURN relay. Optional variables:

| Variable | Example | Meaning |
|---|---|---|
| `STUN_URLS` | `stun:stun.l.google.com:19302` | Comma-separated STUN servers. Default: Google's two public ones. Set to empty to use none. |
| `TURN_URLS` | `turn:turn.example.com:3478,turns:turn.example.com:5349` | Your TURN relay (e.g. a Cloudflare Calls / Twilio / metered.ca account, or your own coturn). |
| `TURN_USERNAME` | `warroom` | TURN username |
| `TURN_CREDENTIAL` | `secret` | TURN password |

TURN relays carry the audio when used, so they cost bandwidth (~30 kbit/s per talking player); without one, those few players simply see "Voice couldn't connect on this network" and can still play.

## Backups
The server copies the database to `/data/backups/warroom-YYYY-MM-DD.db` every day and keeps 7. Download one from the volume to keep an off-site copy now and then.

## Running locally
```
node server.js        # http://localhost:8080, data in ./data
sh test/run_all.sh    # all automated tests (headless, no browser)
```
Browser end-to-end tests (need Playwright: `npm i -g playwright && npx playwright install chromium`) run against a live server:
```
PORT=8095 node server.js &
BASE=http://localhost:8095 sh test/e2e/run_e2e.sh
```
They open two real browsers: register, friend, lobby, emote, an online duel, **voice chat with fake microphones** (connect, push-to-talk, mute, volume, open mic in a match, leave), and the Creator (placing, moving, enemies, play test).
Opening `war_room.html` directly (no server) still works: accounts and scores stay in that browser.
