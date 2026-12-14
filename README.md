# CHEL 27

A fan-made, console-style browser hockey game for GitHub Pages. It has a real-time 3D game engine, the 32 NHL clubs with their real players, franchise and career modes, online head-to-head, a highlight library and a merch store.

> **Fan project.** Not affiliated with or endorsed by the NHL, the NHLPA or EA. Team names, player names and colours are used for identification only. In-game team crests use original artwork. The store shows the supplied product photographs.

## Menu soundtrack

Select **NHL 26 Soundtrack** under Featured and press Play in Spotify. Use the dropdown to change tracks, the arrows to move the player or × to restore local music. On small screens choose **Music → NHL 26 Soundtrack → Use for menu music**. Your browser remembers your selection. Spotify controls playback and may provide previews. The menu player stops when a match begins.

## Ice crew update

- Choose Dallas and set **Uniform → Neon Black** for the original black and green alternate.
- **Settings → Audio** lets you replace the original menu track Overtime and its arena edit with music from your device. Files remain in this browser. The stoppage cue plays before the next puck drop.
- The ice crew drives a lap between regulation periods while you review the stats. Start the next period at any time.
- Run the browser checks with the --show and --booth options of _studio/tools/check.cjs.

## Broadcast update

- Open **Settings → Audio → Preview commentary** to hear a sample. Adjust the commentary volume or switch off the replay analyst independently.
- The 468 original calls in assets/booth use synthetic [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) voices. They play locally after loading. The game picks clips in response to the play and gives goals priority over routine calls.
- **Shop → CHEL Hanging Crest** shows three Blender renders of the supplied print. The colours illustrate a possible finish. The printable file stays private.

## Arena update

- Use **Music** next to Shop for the [NHL 26 playlist](https://open.spotify.com/playlist/3MmcRDXnOcGUGCefCDwL39) and three stadium tracks. Spotify loads only after a selection. Open the provider link to keep listening when you leave the Music screen.
- Use **Music → Set your tracks** to assign audio files to entrances, goals or whistles. Files stay in this browser using IndexedDB. Reset each cue to return to the house mix.
- **Cam → End zone** looks up the ice. Up skates toward the far goal. The broadcast camera remains the default.
- **Shop** lists one engraved coaster and a decal alongside the hanging crest. The mug and apple illustrate the products in use. Checkout stays disabled while payment links are blank.

## Skater update

Try Customize → Create Player → Motion to review the skating clips. The [skater guide](docs/SKATER.md) covers the Blender source, rebuild steps and GitHub Pages layout.

## Play

Open `index.html` through any static web server. GitHub Pages works as-is.

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

ES modules don't load from `file://`, so you need a server. There is no build step and no npm install: Three.js and the fonts are vendored in the repo.

**Publish on GitHub Pages:** go to Settings → Pages → *Deploy from a branch*, pick `chel27-skater-upgrade` and `/ (root)`, and save.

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

The game uses the WebSocket relay at wss://hockey-spyy.onrender.com. Choose **Play → Online Play → Connect**. Both players should use the same server. Create a private room and share the six-character code, or choose Quick Match. The free service can take a minute to wake up. See [server setup](server/README.md) to host a separate relay.

## Selling merch: please read

The store hands checkout to a payment link you create (Stripe Payment Links, Shopify, Ko-fi, etc.). The game never sees card numbers. Before you sell anything, make sure the **products themselves** don't use NHL team names, logos or player names/likenesses unless you're licensed. Selling unlicensed merchandise with those marks can lead to takedowns or legal claims. Original "Chel 27" designs are the safe route.

## Project layout

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the module map and [`docs/ROADMAP.md`](docs/ROADMAP.md) for what's done and ideas for later.

## Credits

- Three.js r128 (MIT), `vendor/`
- Saira & Saira Condensed (SIL Open Font License), `assets/fonts/`
- Web Audio synthesizes the house mix, including short rink organ arrangements of O Canada and When the Saints Go Marching In. Spotify hosts its own recordings.


