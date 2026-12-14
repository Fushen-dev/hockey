# CHEL 27

A fan-made, console-style browser hockey game for GitHub Pages. It has a real-time 3D game engine, the 32 NHL clubs with their real players, franchise and career modes, online head-to-head, a highlight library and a merch store.

> **Fan project.** Not affiliated with or endorsed by the NHL, the NHLPA or EA. Team names, player names and colours are used for identification only. Every crest, arena, model, song and sound in the game is original. No EA or NHL artwork or logos are included.

## Skater update

Try Customize → Create Player → Motion to review the skating clips. The [skater guide](docs/SKATER.md) covers the Blender source, rebuild steps and GitHub Pages layout.

## Play

Open `index.html` through any static web server. GitHub Pages works as-is.

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

ES modules don't load from `file://`, so you need a server. There is no build step and no npm install: Three.js and the fonts are vendored in the repo.

**Publish on GitHub Pages:** go to Settings → Pages → *Deploy from a branch*, pick `main` and `/ (root)`, and save.

## Modes

| Mode | What you get |
|---|---|
| **Quick Play** | Any two of the 32 clubs. Pick uniforms, goalie, arena and rules. Includes a pregame show, goal replays, three stars and a box score. |
| **Franchise** | Run a club through 20-, 41- or 82-game seasons. Standings by conference, playoffs, a salary cap, trades judged by AI GMs, ticket pricing and revenue, aging and progression, re-signing, a 70-prospect draft and free agency. Play any game yourself or simulate it. |
| **Player Career** | Your Create-a-Player is drafted (or signs with a team you pick). Earn XP from games and objectives, spend skill points on attributes, climb the depth chart and win awards across seasons. |
| **Player Development** | Spend your career skill points on your pro's attributes. |
| **Online** | Head-to-head over the internet via room codes or quick match, plus a leaderboard. Needs the small server in `server/` (see below). |
| **Chel Cup** | A 16-team knockout bracket. |
| **Shootout / Practice** | Shootout rounds; free skate with goalie and drills. |

There is also Create-a-Player, the Jersey/Team editor, the Arena Creator (5 architectural styles, your colours, name and capacity), the Highlight library (goals saved automatically, with replay cameras and slow motion), Stats and Records, Settings with full key rebinding, and the Merch store.

## Gameplay

- Momentum skating. Turning gets wider at speed, there are hockey stops when you reverse hard, and backwards skating (C).
- Body checks scale with speed. Rub-outs, boarding calls and optional injuries.
- Goalies cut angles, hug posts, drop into butterfly and freeze the puck with the glove. Save chance accounts for shot speed, one-timers, tips, screens and the shooter's angle.
- Shot blocks, deflections and screens. Timed faceoffs. Penalties and the power play, icing and offside. Fights with grabbing and balance.
- Pregame show, goal celebration and broadcast-style replay, jumbotron graphics, organ riffs and three stars.

## Controls

**Menus:** arrows / D-pad to move, Enter / A to select, Esc / B to go back, Q E / LB RB to switch tabs.

**Game (defaults, rebindable in Settings → Controls):**

| Action | Keyboard | Gamepad |
|---|---|---|
| Skate | WASD / arrows | Left stick |
| Skate backwards (hold) | C | — |
| Shoot (hold to charge) | Space | A |
| Pass / poke check | F | X |
| Saucer pass / stick lift | R | B |
| Deke | Q / E | LB / RB |
| Hustle / block | Shift | LT |
| Backhand (hold) | B | RT |
| Lift shot (hold) | Alt | — |
| Faceoff | Shoot key on the drop | A |
| Drop the gloves | G | Y |
| Switch skater | Tab | Back |
| Pause | P / Esc | Start |

## Editing things yourself (in the GitHub website, no tools needed)

| To change… | Edit |
|---|---|
| Merch photos, prices, names, options, shipping, payment links | `merch/merch.json` and the `merch/images/` folder. See [`merch/README.md`](merch/README.md). |
| Rosters, numbers, ratings, ages, team colours | `js/rosters.js`. One line per player; the instructions are at the top of the file. |
| The online server address | `js/online-config.js` |

Rosters were entered by hand for the 2026–27 season and **will drift as real trades happen**. Correct them in `js/rosters.js` at any time.

## Online server

GitHub Pages can only serve files, so online play uses a small WebSocket relay in [`server/`](server/README.md). It can be deployed free on Render (step-by-step guide in `server/README.md`). Then paste its address into `js/online-config.js`. Until you do that, the Online screen says it isn't connected, and every offline mode works normally.

## Selling merch: please read

The store hands checkout to a payment link you create (Stripe Payment Links, Shopify, Ko-fi, etc.). The game never sees card numbers. Before you sell anything, make sure the **products themselves** don't use NHL team names, logos or player names/likenesses unless you're licensed. Selling unlicensed merchandise with those marks can lead to takedowns or legal claims. Original "Chel 27" designs are the safe route.

## Project layout

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the module map and [`docs/ROADMAP.md`](docs/ROADMAP.md) for what's done and ideas for later.

## Credits

- Three.js r128 (MIT), `vendor/`
- Saira & Saira Condensed (SIL Open Font License), `assets/fonts/`
- Music and sound: synthesised live in the browser


