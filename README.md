# BLUELINE 27

A cinematic browser hockey game built for GitHub Pages: an original 16-club league, a real-time 3D game engine, and a console-style menu experience with a live 3D stage behind every screen.

Everything in it is original: teams, players, crests, arenas, equipment brands, music and sound effects. No third-party game assets are used.

## Play

Open `index.html` through any static web server (GitHub Pages works as-is):

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

ES modules don't load from `file://`, so a server is required. No build step and no npm install are needed: Three.js and the fonts are vendored in the repo.

## What works today (Phase 1 complete)

| Area | Status |
|---|---|
| Title screen, main menu with PLAY / CAREER / CUSTOMIZE / EXTRAS tabs, featured rail, league ticker, profile with XP/level | ✅ |
| Persistent 3D menu stage: arena bowl, sweeping volumetric beams, crowd, video board, reflective ice, posed players | ✅ |
| Mode artwork rendered at boot from the game's own 3D models | ✅ |
| Game mode select (7 modes) | ✅ |
| Team select: crests, ratings, roster, uniforms (home/away/alt), starting goalie, arena, 3D matchup | ✅ |
| Match setup: rules (penalties, icing, offside, fighting), period length, difficulty, speed, camera, audio | ✅ |
| Broadcast-style matchup intro before puck drop | ✅ |
| Quick Play, Shootout, Practice, Tournament (16-team bracket): fully playable | ✅ |
| Create-a-Player with live 3D preview (body, look, hair/beard, equipment, ratings) | ✅ |
| Team Customization / Jersey Creator (names, colours, crest, live 3D uniforms) | ✅ |
| Settings: gameplay, video quality, audio buses, key rebinding, accessibility, profile | ✅ |
| Statistics & Records from games you actually finish | ✅ |
| Original generative menu soundtrack, UI sounds, crowd bed (Web Audio) | ✅ |
| Keyboard, mouse, gamepad (menus + gameplay) and touch | ✅ |
| Franchise, Player Career, Player Development, Online, Arena Creator, Highlight library | 🗺️ Roadmap screens with a real preview of their data and an honest "works today / planned" list |

No menu item is a dead button. Items scheduled for later phases open a screen that says what exists now and what's planned, and links to the closest working feature.

## Controls

**Menus:** arrows / D-pad to move, Enter / A to select, Esc / B to go back, Q E / LB RB to switch tabs. The bottom bar always shows the keys for the current screen.

**Game (defaults, rebindable in Settings → Controls):**

| Action | Keyboard | Gamepad |
|---|---|---|
| Skate | WASD / arrows | Left stick |
| Shoot (hold to charge) | Space | A |
| Pass / poke check | F | X |
| Saucer pass | R | B |
| Deke | Q / E | LB / RB |
| Hustle / block | Shift | LT |
| Backhand (hold) | B | RT |
| Lift shot (hold) | Alt | — |
| Drop the gloves | G | Y |
| Switch skater | Tab | Back |
| Pause | P / Esc | Start |

## Project layout

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the module map, and [`docs/ROADMAP.md`](docs/ROADMAP.md) for the development plan for Phases 2–6.

## Credits

- Three.js r128 (MIT), `vendor/`
- Saira & Saira Condensed (SIL Open Font License), `assets/fonts/`
- Music and sound: synthesised live in the browser
