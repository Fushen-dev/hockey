# Architecture

Static site, no build step. `index.html` loads `vendor/three.r128.min.js` (global `THREE`) and one ES module entry, `js/main.js`.

```
index.html
css/
  shell.css        menu design system (tokens, panels, option rows, every screen's layout)
  game.css         in-game HUD from the original build (score bug, banners, modals, touch pad)
  game-skin.css    full-screen game view + restyled pause / intermission / final modals
js/
  main.js          entry: load save, boot sequence, persistent chrome, in-game buttons, touch
  data.js          ORIGINAL LEAGUE: teams, generated rosters, arenas, stick brands, state
  store.js         localStorage: profile, settings, stats, records, custom player, team edits, bindings
  logos.js         procedural SVG crests (shape × emblem × colours)
  stage.js         persistent Three.js menu scene + camera "shots" + artwork capture
  menuaudio.js     generative soundtrack, crowd bed, UI sounds (Web Audio)
  ui.js            router, transitions, spatial focus navigation, option/slider rows, toasts, dialogs
  input.js         menu input + rebindable gameplay keys + gamepad (menus and game)
  app.js           mode catalogue, tile definitions, artwork jobs, uniform dressing, helpers
  flow.js          match flow: intro → engine → result recording → back to menus
  screens/         home, modes, teams, setup, settings, custom, teamedit, tournament, extras
  engine3d.js      game renderer: rink, arena, player model, refs, arena theming   (original build, extended)
  gameplay.js      game simulation: skating, puck, AI, goalies, rules, fights, replays (original build)
  audio.js         in-game sound effects / crowd / commentary   (original build + master bus)
vendor/            three.r128.min.js + licence
assets/fonts/      Saira, Saira Condensed (woff2) + OFL licence
docs/              this file, ROADMAP.md
```

## Key contracts

**Engine ⇄ menus.** The gameplay engine depends only on `data.js` exports (`TM`, `state`, `customPro`, `getLineup`, `BOOKS`, `STICK_MODELS`) and a handful of DOM ids inside `#v-game`. The menus write `state` and the team objects, then call `startGame()`. When a game ends, `gameplay.js` calls `menuCb('menu' | 'season')`, which `flow.js` maps to the router.

**Player model.** `createSkater(team, info, goalie, custom, away)` in `engine3d.js` builds the model used both in game and on the menu stage. Gameplay animates only the pivot groups `userData.legs[]`, `userData.arms[]` and `userData.stick` (rotation, plus `stick.position.z` / `visible`). Geometry inside those groups can change freely without touching gameplay.

**Uniforms.** `app.dress()` temporarily rewrites a team's `c` / `d` / `awayJersey` for the chosen home/away/alternate sets just before a game (and before building stage previews). `undress()` restores them when the game ends.

**Rules.** `state.penalties`, `state.icing`, `state.offside` and `state.fighting` are read directly by `gameplay.js`. Injuries are not simulated yet, and the option is shown locked with a "Phase 3" tag.

**Screens.** `register(name, { title, kicker, hints, tabs, render(el, params), leave() })`. A screen builds its DOM with `h()`, marks focusable elements with class `f`, and can set `ctx.onTab` (Q/E, LB/RB) and `ctx.onAction` (X/Y). Option rows expose `_step(±1)`, so left/right works identically on keyboard, mouse and gamepad.

**Stage.** `setLineup([...actors], [...props])`, `setMood({ a, b, led, board })` and `setShot(name)` tween the camera between named shots (`home`, `modes`, `teams`, `setup`, `custom`, `customHead`, `customGear`, `trophy`, `wide`, `plain`). `captureArt()` renders a composition offscreen at boot to produce the mode/tile artwork.

**Persistence.** A single localStorage key, `blueline27.save.v1`. Everything is local to the browser.

## Online (Phase 6) shape

GitHub Pages serves static files only, so the plan is a separately hosted relay: a Node WebSocket server or Cloudflare Durable Objects. It owns rooms, the matchmaking queue and the leaderboard. Clients exchange inputs at 60 Hz, and the host's simulation is authoritative for puck and score. The client side plugs into `flow.js` as a second input source next to `input.js`.
