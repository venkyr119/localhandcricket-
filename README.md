# Local Hand Cricket

A multiplayer **Hand Cricket** web application with zero external npm dependencies — built with Node.js, vanilla HTML/CSS/JS, and an in-memory cached JSON file store.

## Features

- **Authentication** — Sign up, log in, and log out with `scrypt`-salted password hashing (async) and `HttpOnly` session cookies (`SameSite=Lax`, auto-`Secure` behind HTTPS proxies like ngrok).
- **Global Navigation (`Home` · `Challenge` · `Records` · `My Stats`)**
  - **Home** — Lists all live matches (`player1 vs player2`, live score, innings, ball, target) with **Spectate** mode. Participants in a live match are automatically redirected straight into their battle room.
  - **Challenge** — Shows active players who are **not** currently in a battle room, with **Challenge**, **Cancel**, and incoming **Accept** / **Decline** invite controls (plus an unread invite badge in the nav bar).
  - **Records** — Displays the **Top 3 Players** ranked by average runs per match and the full **Match History** (match number, players, scores, winner).
  - **My Stats** — Displays your **Total Runs**, **Matches Played**, **Average Runs**, **Wins**, a **Runs of Each Player** table, and your personal match log.
- **Hand Cricket Battle Room**
  - Animated coin toss (`Flip Coin` → `Heads`/`Tails` → `Bat First`/`Bowl First`).
  - Ready check for both players before the match starts.
  - Synchronized **10s ball timer** (`serverNow` offset) where picks (`1`–`6`) lock at **3.0s remaining**; missed picks receive a random default digit.
  - **3 consecutive default picks** from one player forfeits the match immediately to the opponent.
  - Anti-cheat pick masking for both opponents and **spectators** until each ball resolves.
  - **Play Again** rematch button (swaps coin flipper/caller when both agree).
- **Internet Sharing via ngrok** — Built-in `npm run ngrok` launcher with `.env` support and `ngrok-skip-browser-warning` header on API calls.

## Quick start

Requires **Node.js >= 16**.

```powershell
cd localhandcricket
npm start
```

Then open <http://localhost:3000> (or your LAN URL, e.g. `http://<your-local-ip>:3000`).

To test with two players locally, open the app in two different browsers, an incognito window, or a phone on the same Wi-Fi network.

## Deploy free on Render + Neon (recommended for mobile)

This repo includes `render.yaml`, `db.js` (Neon Postgres with local JSON fallback), `GET /health`, and real-time **Server-Sent Events (`GET /api/events`)** so mobile players get instant updates without polling lag.

1. **Create a free Neon Postgres DB** at <https://neon.tech> and copy the **Connection String** (`DATABASE_URL`).
2. **Deploy on Render** at <https://render.com>:
   - **New + → Web Service** (or Blueprint using `render.yaml`) → connect this GitHub repo.
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
   - **Health Check Path:** `/health`
   - **Environment Variables:** `HOST=0.0.0.0`, `DATABASE_URL=<your-neon-connection-string>`, `APP_URL=https://<your-service>.onrender.com`
3. *(Optional)* Import existing local `data/users.json` and `data/matches.json` into Neon once:
   ```powershell
   $env:DATABASE_URL="<your-neon-connection-string>"; node scripts/migrate-to-db.js
   ```

When `DATABASE_URL` is **not** set locally, the app automatically falls back to local JSON files in `data/`.

## Share on the internet (ngrok)

1. Install ngrok (if not installed) and update to the latest agent version:
   ```powershell
   winget install --id Ngrok.Ngrok -e
   ngrok update
   ```
   *(If you hit `ERR_NGROK_121`, running `ngrok update` upgrades the agent to ngrok's required version.)*
2. Add your authtoken once (from <https://dashboard.ngrok.com/get-started/your-authtoken>):
   ```powershell
   ngrok config add-authtoken <YOUR_AUTHTOKEN>
   ```
3. Start the server in **Terminal 1**:
   ```powershell
   npm start
   ```
4. Start the tunnel in **Terminal 2**:
   ```powershell
   npm run ngrok
   ```
5. Share the printed `https://...` forwarding URL with friends. Because `API_BASE_URL` defaults to empty, the UI automatically uses the same ngrok origin for all `/api/*` requests.

## Configuration (`.env`)

Copy `.env.example` to `.env` to configure host, port, URLs, and optional game timings. Existing shell/platform environment variables always take precedence over `.env`.

| Variable | Default | Description |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | Network interface to bind the server to. |
| `PORT` | `3000` | Port the server listens on. |
| `APP_URL` | `http://localhost:3000` | Public URL logged at startup and exposed via `/config.js`. |
| `API_BASE_URL` | *(empty)* | Optional API origin for the frontend; leave empty for same-origin `/api` requests. |
| `CORS_ORIGIN` | *(empty)* | Optional comma-separated allowed origin(s) when frontend runs on a different URL/port. |
| `NGROK_DOMAIN` | *(empty)* | Optional static domain claimed in ngrok (leave empty for a random URL). |
| `ROUND_DURATION_MS` | `10000` | Optional total ball timer duration in ms (minimum `2000`). |
| `PICK_WINDOW_MS` | `7000` | Optional pick window before lock in ms (defaults to locking at `3.0s` left). |
| `REVEAL_EARLY_MS` | `2500` | Optional reveal pause in ms when both players pick early. |

Override a setting for a single run:

```powershell
$env:PORT=4000; npm start
```

## Game rules

1. **Coin Toss:** Player 1 (challenger) clicks **Flip Coin** and sees a flipping coin spinner until Player 2 (invitee) selects **Heads** or **Tails**.
2. **Bat or Bowl:** If the random flip matches Player 2's call, Player 2 chooses **Bat First** or **Bowl First**; otherwise Player 1 chooses.
3. **Ready Check:** Both players click **I'm Ready!** to start the match.
4. **Playing:** Each ball runs a **10.0s timer**. Players may select a digit (`1`–`6`) until **3.0s remain**; otherwise a random digit (`1`–`6`) is assigned and tagged `DEFAULT`.
5. **Default Streak Forfeit:** If a player gets **3 default picks in a row**, the opponent wins immediately (if both reach 3 on the same ball, the match is drawn).
6. **Scoring:** Different digits add the batter's digit to their score. Matching digits mean **OUT** — switching to Innings 2 with `target = score + 1`, or ending the match in Innings 2.

## Project structure

- `.env` / `.env.example` — Environment configuration for host, port, URLs, ngrok, and optional timers.
- `server.js` — Built-in Node.js HTTP server, `.env` loader, `/config.js`, in-memory JSON store with debounced disk flushing & retry, auth, lobby, game engine, spectator view, records, and stats APIs.
- `scripts/ngrok.js` — Cross-platform launcher for `npm run ngrok` reading `PORT` and `NGROK_DOMAIN` from `.env`.
- `public/` — Frontend (`index.html`, `styles.css`, `app.js`).
- `data/` — Runtime JSON storage:
  - `users.json` — Registered accounts (salted `scrypt` hashes, never plaintext).
  - `sessions.json` — Active sessions (SHA-256 token hashes; ignored in git).
  - `challenges.json` — Pending/recent challenge invites (auto-pruned; ignored in git).
  - `rooms.json` — Active & recent closed battle rooms (auto-pruned; ignored in git).
  - `matches.json` — Completed match history for **Records** and **My Stats**.

## API endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/config.js` | Exposes `appUrl` and `apiBaseUrl` from `.env` to the frontend. |
| `POST` | `/api/signup` | Create an account (`{ name, email, password }`) and start a session. |
| `POST` | `/api/login` | Authenticate (`{ email, password }`) and start a session. |
| `POST` | `/api/logout` | Close any active room, clear presence/session, and remove cookie. |
| `GET` | `/api/me` | Return the currently signed-in user (`401` if logged out). |
| `GET` | `/api/lobby` | Active users (`inRoom` flag), incoming/outgoing challenges, `liveMatches`, and participant's `activeRoom`. |
| `GET` | `/api/records` | Top 3 players ranked by average runs plus full match history. |
| `GET` | `/api/mystats` | Current user's total runs, matches played, wins, average, each player's runs list, and personal match log. |
| `POST` | `/api/challenges` | Send a challenge invite (`{ toUserId }`). |
| `POST` | `/api/challenges/:id/accept` | Accept an invite and open a battle room for both players. |
| `POST` | `/api/challenges/:id/decline` | Decline an incoming invite. |
| `POST` | `/api/challenges/:id/cancel` | Cancel an outgoing invite. |
| `GET` | `/api/rooms/:id` | Fetch a battle room and live game state (participants & spectators; picks hidden until reveal). |
| `POST` | `/api/rooms/:id/game/flip` | Flip the coin to start the toss (flipper only). |
| `POST` | `/api/rooms/:id/game/call` | Call `heads` or `tails` (caller only). |
| `POST` | `/api/rooms/:id/game/choose` | Toss winner chooses `bat` or `bowl`. |
| `POST` | `/api/rooms/:id/game/ready` | Mark player ready; starts the match when both are ready. |
| `POST` | `/api/rooms/:id/game/pick` | Pick a digit `1`–`6` before the 3s lock window. |
| `POST` | `/api/rooms/:id/game/rematch` | Request a rematch after a match finishes (swaps toss roles). |
| `POST` | `/api/rooms/:id/leave` | Leave and close a battle room (participants only). |

## Performance & scale

The server caches all JSON data in RAM (zero disk reads per poll), coalesces rapid `rooms.json` / `challenges.json` / `matches.json` writes with a `300ms` debounce and Windows/OneDrive lock retries, runs `scrypt` asynchronously, and prunes expired sessions, resolved challenges (10m TTL), and old closed rooms (max 50 / 1h TTL) every 30 seconds.

Load-tested locally with **120 concurrent users** and **60 simultaneous live battle rooms** (1,020 requests, 0 errors; 480 concurrent polls + picks finished in `302 ms`).

## Moving beyond JSON storage

When deploying to an always-on cloud host without a persistent disk (or scaling well past a few hundred concurrent users), replace the `read*` / `save*` helpers for `users`, `sessions`, `challenges`, `rooms`, and `matches` in `server.js` with SQLite, PostgreSQL, or MongoDB queries.
