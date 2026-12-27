# Local Hand Cricket

A mobile-first multiplayer **Hand Cricket** web application built with Node.js, vanilla HTML/CSS/JS/SVG, real-time **Server-Sent Events (`SSE`)**, and **Neon Postgres** storage (with automatic local JSON fallback when `DATABASE_URL` is unset).

## Features

- **Mobile-First App Shell** — Full-screen `100dvh` layout (`480px` centered frame on desktop, edge-to-edge on phones) with safe-area insets, crisp dark/light theme support, and cache-revalidated static assets (`Cache-Control: no-cache`).
- **Authentication & Role Restrictions**
  - Sign up, log in, and log out with async `scrypt`-salted password hashing and `HttpOnly` session cookies (`SameSite=Lax`, auto-`Secure` behind HTTPS proxies).
  - New accounts strictly default to the **`player`** role (server-enforced; players cannot self-promote).
  - Dedicated role promotion endpoint: `GET /api/updaterole?role=organiser&email=<email>` (requires either an authenticated **Organiser** session or `ROLE_UPDATE_SECRET`).
- **Global Bottom Navigation (`Home` · `Challenge` · `Records` · `Players` · `Profile`)**
  - **Home** — Live **`1v1`** and **`TEAM FIGHT`** matches with read-only **Spectate** mode (plus **Decide** / **Cancel** controls for Organisers). Active participants redirect straight into their live room.
  - **Challenge** — Three match formats:
    - **`1v1`** — Challenge available online players not currently in a room.
    - **`Team Fight`** — Create custom-named **8v8** team rooms, browse/join open slots, and invite players. Slot 1 is automatically **Captain** (toss, next batter after wickets, bowler selection after every 6-ball over with `OK`/`Deny` confirmation, and live selection visibility for all players & spectators).
    - **`Tournament`** — Organisers create tournaments (`1v1` or `Team Fight`), schedule ongoing fixtures (matches remain **In Progress** even after all scheduled fixtures end so knockouts/finals can be added), start/cancel fixtures, and manually **Mark Tournament as Completed** (displaying a golden **Tournament Champion** banner based on the last completed match winner). Tournament 1v1 matches disable direct **Play Again** rematches.
  - **Records (Merged Records & History)** — Four tabs (`1 vs 1` · `Teams` · `Tourney` · `History`) featuring Top 3 rankings, **Captain Stats** (runs, avg, economy), unified format filters, and tappable **Cricbuzz-style over-by-over & ball-by-ball scorecards**.
  - **Players Directory** — Lists all registered users (Organisers first, then alphabetical) with avatars, emails, role badges, online/in-match status, role filter pills, and Organiser-only **Delete** (with confirmation dialog).
  - **Profile** — Read-only account card with **Profile Photo** (`Change Photo` / `Remove`, auto-compressed to `160×160` JPEG and persisted immediately across devices), **Name**, **Email**, **Role**, **Log out**, **My Stats** sub-tab (total runs across all modes, matches, avg, bowling economy, wins, and captain stats), and the Organiser-only **App Timer** control.
- **Synchronized Live Gameplay & Organiser App Timer**
  - Animated coin toss (`Flip Coin` → `Heads`/`Tails` → `Bat First`/`Bowl First`).
  - Broadcast-style **Live Score Strip** separated from the open **Batter vs Bowler Face-Off Arena** with enlarged `84px` circular profile pictures, emerald **bat** badge, and red stitched **ball** badge.
  - **Server-synchronized `ball-ready` handshake** (`POST .../game/ball-ready`): both active Batter and Bowler receive the 1–6 pad together before the shared `selectionDeadlineAt` countdown starts (with a `500ms` grace buffer fallback).
  - **Global App Timer presets (Organiser Profile):** **`10 sec`**, **`15 sec`**, **`20 sec`**, or **`30 sec`** saved persistently in Postgres/`data/settings.json` and broadcast live to all users. The **warning / lock & ball-result display window remains fixed at 3 seconds**.
  - **3 consecutive default picks** forfeit the match to the opponent.
  - Anti-cheat pick masking for opponents and spectators until each ball resolves.
- **Anime-Style Ball Animations** — Lightweight 1.8s non-blocking SVG + Web Audio synth overlay (`public/animations/`) for all 6 wicket deliveries (`1=1`..`6=6`: Yorker, Leg Spin, Off Spin, Inswing, Outswing, Middle Stump Cracked) and 6 batting shots (Mid-On Tap → Pull Shot SIX!), with Skip/Mute controls and `prefers-reduced-motion` support.
- **Profile Pictures Synced Everywhere** — Uploaded avatars display across Topbar, Profile, Players Directory, Challenges, Invites, Team Fight lobby slots & captain pickers, Records Top 3, live Batter/Bowler tiles, Tournament Champion banners, and Global Live Chat, with live room broadcasts on photo updates.
- **Compact Floating Global Live Chat** — Small translucent chat button docked high on the right edge (never blocking the `1–6` number pad during matches) with unread badge, compact small-text window (`Close` button / `Escape`), avatars, timestamps, `ORG` badge, and real-time SSE delivery backed by a 100-message in-memory buffer.
- **Organiser Administrative Controls** — Cancel matches or manually declare a winner/tie (with optional reason) across live `1v1` rooms, `Team Fight` rooms (open or live), and `Tournament` fixtures.
- **Internet Sharing via ngrok** — Built-in `npm run ngrok` launcher reading `.env`.

## Quick start

Requires **Node.js >= 16**.

```powershell
cd localhandcricket
npm install
npm start
```

Open <http://localhost:3000> (or your LAN URL, e.g. `http://<your-local-ip>:3000`).

To test with two players locally, open the app in two browsers, an incognito window, or a phone on the same Wi-Fi network.

## Deploy free on Render + Neon

This repo includes `render.yaml`, `db.js` (Neon Postgres with automatic local JSON fallback), `GET /health`, and real-time **Server-Sent Events (`GET /api/events`)**.

1. **Create a free Neon Postgres DB** at <https://neon.tech> and copy the **Connection String** (`DATABASE_URL`).
2. **Deploy on Render** at <https://render.com>:
   - **New + → Web Service** (or Blueprint using `render.yaml`) → connect this GitHub repo.
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
   - **Health Check Path:** `/health`
   - **Environment Variables:**
     - `HOST=0.0.0.0`
     - `DATABASE_URL=<your-neon-connection-string>`
     - `APP_URL=https://<your-service>.onrender.com`
     - `ROLE_UPDATE_SECRET=<optional-random-secret>` *(lets you call `/api/updaterole` without logging in as an organiser)*
3. *(Optional)* Migrate existing local `data/users.json` and `data/matches.json` into Neon once:
   ```powershell
   $env:DATABASE_URL="<your-neon-connection-string>"; node scripts/migrate-to-db.js
   ```

When `DATABASE_URL` is **not** set locally, the app automatically falls back to local JSON files in `data/`.

## Share on the internet (ngrok)

1. Install ngrok and ensure it is up to date:
   ```powershell
   winget install --id Ngrok.Ngrok -e
   ngrok update
   ```
   *(Fixes `ERR_NGROK_121` on older agents.)*
2. Add your authtoken once (from <https://dashboard.ngrok.com/get-started/your-authtoken>):
   ```powershell
   ngrok config add-authtoken <YOUR_AUTHTOKEN>
   ```
3. Run `npm start` in **Terminal 1** and `npm run ngrok` in **Terminal 2**, then share the printed `https://...` URL.

## Configuration (`.env`)

Copy `.env.example` to `.env`. Existing shell/platform environment variables always take precedence over `.env`.

| Variable | Default | Description |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | Network interface to bind the server to. |
| `PORT` | `3000` | Port the server listens on. |
| `APP_URL` | `http://localhost:3000` | Public URL logged at startup and exposed via `/config.js`. |
| `API_BASE_URL` | *(empty)* | Optional API origin for the frontend; leave empty for same-origin requests. |
| `CORS_ORIGIN` | *(empty)* | Optional comma-separated allowed origin(s) for cross-origin deployments. |
| `DATABASE_URL` | *(empty)* | Neon Postgres connection string; omit for local JSON fallback. |
| `ROLE_UPDATE_SECRET` | *(empty)* | Optional secret key allowing `/api/updaterole?role=organiser&email=...&key=...` without an organiser session. |
| `NGROK_DOMAIN` | *(empty)* | Optional static domain claimed in ngrok (leave empty for random URL). |
| `ROUND_DURATION_MS` | `10000` | Fallback total ball timer duration in ms before an organiser saves a preset. |
| `PICK_WINDOW_MS` | `7000` | Fallback pick window before the fixed 3s lock/warning zone. |
| `REVEAL_EARLY_MS` | `3000` | Fixed ball-result reveal pause in ms (minimum `500`). |
| `SYNC_START_BUFFER_MS` | `500` | Pre-countdown sync buffer in ms while waiting for both players' `ball-ready` acks. |

## Game rules

1. **Coin Toss:** Player 1 (or Team A Captain) flips the coin; Player 2 (or Team B Captain) calls **Heads** or **Tails**. Toss winner picks **Bat First** or **Bowl First**.
2. **Ready Check (1v1):** Both players click **I'm Ready!** to start.
3. **Synchronized Selection:** Each ball sends the `1`–`6` pad to both active players together. The countdown uses the Organiser's global **App Timer** (`10` / `15` / `20` / `30 sec`) with picks locking at **3.0s remaining**; missed picks get a random digit tagged `DEFAULT`.
4. **Default Streak Forfeit:** **3 consecutive default picks** forfeit the match to the opponent (simultaneous 3rd default ends in a draw).
5. **Scoring:** Different digits add the batter's digit to their score. Matching digits are **OUT** (wicket, innings switch with `target = score + 1`, or match end).
6. **Team Fight Captains:** Slot 1 on each team is Captain. On wickets (when >1 batter remains), the batting captain chooses the next batter. After every 6-ball over (when >1 bowler exists), the bowling captain picks a bowler who taps **OK (Accept)** or **Deny (Decline)**.

## Project structure

- `.env` / `.env.example` — Environment configuration.
- `render.yaml` — Render blueprint configuration.
- `server.js` — HTTP server, SSE hub, auth, lobby, 1v1 engine, Team Fight/Tournament/Admin/Chat/Settings/Players APIs, and debounced JSON fallback store.
- `teamFight.js` — 8v8 Team Fight game engine, captain controls, anti-cheat sanitization, and live avatar payloads.
- `db.js` — Neon Postgres connection pool (`users`, `sessions`, `matches`, `tournaments`, `settings`).
- `scripts/ngrok.js` — Cross-platform launcher for `npm run ngrok`.
- `scripts/migrate-to-db.js` — One-time import from local `data/*.json` to Postgres.
- `public/` — Frontend:
  - `index.html`, `styles.css`, `app.js` — Core UI, nav, auth, 1v1 room, Players Directory, Records & History, Profile, App Timer, Organiser modal.
  - `teamFight.js` — Team Fight lobby, invites, captain decision views, and live room UI.
  - `tournaments.js` — Tournament list, scheduling, manual completion, and Champion banner.
  - `chat.js` — Compact floating Global Live Chat widget.
  - `animations/` — Anime-style SVG ball/wicket rigs, CSS effects, and Web Audio sound effects.
- `data/` — Local fallback JSON files (`users.json`, `sessions.json`, `challenges.json`, `rooms.json`, `team_rooms.json`, `tournaments.json`, `settings.json`, `matches.json`).

## API endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Health status (`storage`, `activeRooms`, `onlineUsers`, `sseClients`). |
| `GET` | `/config.js` | Exposes `appUrl` and `apiBaseUrl` from `.env` to the frontend. |
| `GET` | `/api/events` | Real-time SSE stream (`lobby`, `room`, `team_room`, `records`, `chat`, `settings`). |
| `POST` | `/api/signup` | Register a new account (always defaults to `player`). |
| `POST` | `/api/login` / `/api/logout` | Authenticate or sign out and clear session/room state. |
| `GET` | `/api/me` | Return current signed-in user (`401` if logged out). |
| `GET` | `/api/updaterole` | Promote an existing Player to Organiser (`?role=organiser&email=...`; Organiser session or `ROLE_UPDATE_SECRET` required). |
| `GET` / `POST` | `/api/profile` | Get user or update `avatarUrl` only (role self-promotion blocked with `403`). |
| `GET` | `/api/settings` | Get global `selectionTimerSec`, fixed `warningSec` (`3`), and `presets`. |
| `POST` | `/api/settings/timer` | Organiser-only: set global selection timer (`10`, `15`, `20`, or `30`). |
| `GET` | `/api/players` | Directory of all registered users with roles, avatars, and online/in-match status. |
| `DELETE` | `/api/players/:id` | Organiser-only: permanently delete a player account and clean up active sessions/rooms. |
| `GET` / `POST` | `/api/chat` | Fetch latest 100 global chat messages or send a message (max 300 chars). |
| `GET` | `/api/lobby` | Available players, invites, live `1v1` & `Team Fight` matches, open team rooms, and active room redirects. |
| `GET` | `/api/records` | Separate `1v1`, `Team Fight`, and `Tournament` rankings, Captain Stats, and histories. |
| `GET` | `/api/history?type=...` | Unified history filterable by `all`, `1v1`, `team`, or `tournament`. |
| `GET` | `/api/matches/:matchNumber` | Cricbuzz-style match scorecard (batting/bowling summary, over-by-over, ball-by-ball). |
| `GET` | `/api/mystats` | Personal stats across all modes, captain stats, player runs leaderboard, and match log. |
| `POST` | `/api/challenges` & `/:id/(accept\|decline\|cancel)` | Manage 1v1 challenge invites. |
| `GET` | `/api/rooms/:id` | 1v1 room state (participants & spectators; picks masked until reveal). |
| `POST` | `/api/rooms/:id/game/(flip\|call\|choose\|ready\|ball-ready\|pick\|rematch)` | 1v1 match actions (`rematch` blocked on tournament fixtures). |
| `POST` | `/api/rooms/:id/leave` | Leave and close a 1v1 room. |
| `POST` | `/api/rooms/:id/admin/(cancel\|decide)` | Organiser-only: cancel a 1v1 match or declare a winner/tie. |
| `POST` | `/api/team-rooms` & `/:id/(join\|invite\|dismiss-invite\|start\|leave)` | Create and manage 8v8 Team Fight rooms. |
| `POST` | `/api/team-rooms/:id/game/(flip\|call\|choose\|ball-ready\|pick\|select-batter\|select-bowler\|respond-bowler)` | Team Fight gameplay and captain actions. |
| `POST` | `/api/team-rooms/:id/admin/(cancel\|decide)` | Organiser-only: cancel or declare a Team Fight result. |
| `GET` / `POST` | `/api/tournaments` | List tournaments or create a tournament (Organiser-only). |
| `POST` | `/api/tournaments/:id/matches` | Schedule a `1v1` or `Team Fight` fixture (Organiser-only). |
| `POST` | `/api/tournaments/:id/matches/:matchId/(start\|cancel)` | Start or cancel a tournament fixture (Organiser-only). |
| `POST` | `/api/tournaments/:id/complete` | Manually mark a tournament as completed (Organiser-only). |

## Capacity on Render Free + Neon Free

- **Comfortable concurrent capacity:** **~40–60 active players** simultaneously (~20–30 concurrent `1v1` rooms or ~3–4 active `8v8` Team Fight rooms).
- **Neon Free Postgres** is not the bottleneck (live gameplay, presence, SSE, and chat run in RAM; Postgres handles boot, auth, settings, tournaments, and match history).
- **Main limits to watch:** Render Free's **0.1 vCPU** and **5 GB/month outbound bandwidth** (keep avatars small and note that base64 avatars are currently sent inline in room/lobby payloads; serving avatars via a cached image endpoint and adding gzip/ETag are the next best optimizations if scaling past ~60 active players).
- **Cold starts:** Render Free sleeps after 15 minutes of inactivity (~50s wake-up) and clears local ephemeral `data/` files on restarts (durable data stays safe in Neon Postgres).
