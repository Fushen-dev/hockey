# Architecture

Static site, no build step. `index.html` loads `vendor/three.r128.min.js` (global `THREE`) and one ES module entry, `js/main.js`. The only server-side piece is the optional online relay in `server/`.

```
index.html
css/
  shell.css        menu design system and every screen's layout (shop, franchise, highlights…)
  game.css         in-game HUD (score bug, banners, modals, touch pad)
  game-skin.css    full-screen game view, pause / final modals, pregame card, highlight HUD
js/
  main.js          entry: load save, boot sequence, persistent chrome, in-game buttons, touch
  rosters.js       THE 32 CLUBS: city, name, colours, crest style, arena, players (hand-editable)
  data.js          league built from rosters.js, derived ratings, arenas + styles, shared state
  store.js         localStorage profile/settings/stats/records/custom player/team edits/bindings/arena
  logos.js         procedural SVG crests (original designs)
  stage.js         persistent Three.js menu scene + camera shots + artwork capture
  menuaudio.js     generative soundtrack, crowd bed, UI sounds
  ui.js            router, transitions, spatial focus navigation, rows, toasts, dialogs
  input.js         menu + gameplay input, gamepad, online-guest routing
  app.js           mode catalogue, tiles, artwork jobs, uniform dressing
  flow.js          match flow + match context (franchise/career games return their result)
  franchise.js     season engine: schedule, sim, standings, playoffs, cap, trades, finances, offseason
  career.js        Be-a-Pro: draft, XP, skill points, objectives, milestones, awards
  highlights.js    IndexedDB highlight store + 3D replay viewer
  online.js        WebSocket client: rooms, queue, host snapshots / guest inputs, leaderboard
  online-config.js the relay server URL (empty = offline)
  screens/         home, modes, teams, setup, settings, custom, teamedit, tournament, extras,
                   franchise, career, online, highlights, arenaedit, shop
  engine3d.js      game renderer: rink, arena + style decor, player model, refs
  gameplay.js      simulation: skating, puck, AI, goalies, contacts, rules, faceoffs, fights,
                   injuries, pregame, replay, three stars, online host/guest hooks
  audio.js         in-game SFX, crowd, commentary, organ riffs (master bus)
merch/             merch.json + images/ + README (store content)
server/            Node WebSocket relay (rooms, matchmaking, leaderboard) + deploy guide
vendor/            three.r128.min.js
assets/fonts/      Saira, Saira Condensed + OFL licence
```

## Key contracts

**Engine ⇄ menus.** The engine reads `data.js` (`TM`, `state`, `customPro`, `getLineup`…) and a handful of DOM ids inside `#v-game`. The menus write `state`, then call `startGame()`. At the end the engine calls `game.onFinal` and then `menuCb(...)`. When `flow.setMatchContext({ onResult, returnTo, cleanup })` is active, the final modal shows a single *Continue* button. The result goes back to the franchise or career screen that started the game.

**Simulation.** Fixed 60 Hz step (`STEP`), up to 6 steps per frame. Skater actions take a `who` argument, so the same code serves the local player, the AI and the online guest (`game.human2`).

**Rosters.** `rosters.js` is plain data: `[abbr, city, nickname, primary, secondary, crestShape, emblem, arena]` followed by `[name, number, position, overall, age?]` lines. `data.js` derives detail ratings, team off/def/goalie ratings and ages. Franchise mode swaps rosters in and out with `applyRosters()`, which returns a restore function.

**Online.** The host runs the real simulation and sends `netSnapshot()` 30×/s. The guest sends inputs and actions 30×/s, and its view applies snapshots (`applySnapshot` / `netAnimate`). The server only relays messages and keeps the leaderboard.

**Highlights.** Each goal stores ~2 s of position frames to IndexedDB (`chel27` / `highlights`, newest 40 kept). The viewer rebuilds the scene from those frames.

**Merch.** `screens/shop.js` fetches `merch/merch.json` at runtime. Checkout opens the configured `checkoutUrl` (https only) in a new tab. No payment data is entered inside the game.

**Persistence.** localStorage keys `chel27.save.v1`, `chel27.franchise.v1`, `chel27.career.v1` and `chel27.server`; IndexedDB for highlights.
