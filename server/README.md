# Chel 27 online server

GitHub Pages can only host static files, so online play needs this small server running somewhere else. It handles:

- **Private rooms:** 6-character codes you share with a friend
- **Public matchmaking:** pairs the next two players in the queue
- **Message relay:** the host's browser runs the game simulation; the guest's inputs and the host's game snapshots pass through here
- **Leaderboard:** wins, losses and goals per gamertag, saved to `leaderboard.json`

## Run it locally

```bash
cd server
npm install
npm start            # listens on port 8787
```

In the game: **Play → Online Play → Server address** = `ws://localhost:8787` → Connect.

## Deploy for free on Render (about 5 minutes)

1. Push this repo to GitHub (it already is).
2. Go to https://render.com → **New → Web Service** → connect the repo.
3. **Root directory:** `server` · **Build command:** `npm install` · **Start command:** `npm start` · **Instance type:** Free.
4. Deploy. Render gives you a URL like `https://chel27-server.onrender.com`.
5. In the game, set the server address to `wss://chel27-server.onrender.com` (use `wss://` instead of `https://`).

To bake the address in for every player, put it in `js/online-config.js`:

```js
export const ONLINE_SERVER = 'wss://chel27-server.onrender.com';
```

Notes:

- Render's free tier sleeps when idle, so the first connection can take about 30 seconds while it wakes up.
- The free tier's disk resets on redeploy, so the leaderboard resets too. For a permanent leaderboard, attach a Render disk and set `LEADERBOARD_FILE=/var/data/leaderboard.json`.
- Optional: set `ALLOWED_ORIGINS=https://fushen-dev.github.io` so only your site can connect.

Fly.io, Railway and Glitch also work: it's a plain Node 18+ app that reads the `PORT` environment variable.

## How the netcode works

- The **host** runs the full simulation at 60 Hz and sends a compact snapshot (puck, every player's position and facing, score, clock) about 30 times a second.
- The **guest** renders those snapshots and sends its stick and button inputs about 30 times a second. Button presses (shoot, pass, deke…) are sent the moment they happen.
- The guest controls the away team. Fights are off in online games, and the game can't be paused.
