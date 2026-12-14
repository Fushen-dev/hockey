# Roadmap

| Phase | Scope | Status |
|---|---|---|
| 1 | Presentation shell: title, menus, 3D stage, team select, setup, CAP, jersey editor, settings, stats | ✅ Done |
| 2 | Gameplay feel: momentum skating, hockey stops, backwards; goalie AI and save model; blocks, tips, screens; timed faceoffs; speed-based hits; injuries | ✅ Done |
| 3 | Rosters and rules: 32 real clubs and players, editable `rosters.js`, injuries option unlocked | ✅ Done |
| 4 | Presentation in game: pregame show, replays, jumbotron, organ, three stars, highlight library, arena creator | ✅ Done |
| 5 | Franchise and Career: seasons, playoffs, cap, trades, finances, draft, free agency; Be-a-Pro with XP, skill points, awards | ✅ Done |
| 6 | Online: WebSocket relay, rooms, quick match, leaderboard, host-authoritative play | ✅ Done (needs the server deployed) |
| — | Merch store driven by `merch/merch.json` | ✅ Done (needs payment links) |

## Known limits

- Online is 1v1 (one human per side), with no pause or fights. It needs `server/` deployed and `js/online-config.js` set.
- Franchise sims use team ratings plus a scoring model, not a full engine simulation. Played games use the real engine.
- Rosters are a hand-entered snapshot and will go out of date.
- Skaters use the new 32-bone Blender rig. Goaltenders and officials retain their procedural models.

## Ideas for later

- Online 2v2 / 3v3 and spectators.
- Line changes and fatigue in franchise games.
- Real-time contract negotiation and in-season injuries in franchise sims.
- Uploading custom crest images.

