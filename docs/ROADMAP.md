# Development roadmap

Status key: ✅ done · 🟡 partly there (usually from the original engine) · ⬜ not started

## Phase 1: Presentation ✅
- ✅ Original identity: BLUELINE 27, the Continental Ice League, 16 fictional clubs with crests, rosters, arenas, equipment brands
- ✅ Persistent cinematic 3D menu stage, film grain / grade / vignette, camera shots per screen
- ✅ Title screen, main menu (4 tabs, featured rail, ticker, profile with XP/levels)
- ✅ Game mode select, team select, match setup, settings (incl. key rebinding)
- ✅ Matchup intro before puck drop; full-screen game view; restyled pause / final modals
- ✅ Create-a-Player, Team Customization / Jersey Creator, Tournament, Statistics, Records, Credits
- ✅ Roadmap screens for every not-yet-built mode, so there are no dead buttons
- ✅ Fixed two bugs that broke the live site (missing `js/preview.js` import; missing brace in `audio.js`)

## Phase 2: Core hockey 🟡
Existing engine: 3D rink, skating, puck physics, shooting (wrist/slap/backhand/lift), passing (normal/saucer), one-timers, goalies, scoring, clock, four cameras.
- ⬜ Skating model rewrite: momentum + edge physics (crossovers, tight turns, stops, pivots, backwards skating) with stick-relative controls
- ⬜ Puck: proper rebound model off pads and boards, deflections off sticks/bodies, puck-on-stick dribble
- ⬜ Shooting: snap shot, shot-aim cone UI, quick-release one-timer window
- ⬜ Passing: through-pass leading, one-touch chains, pass-target cone
- ⬜ Goalie: butterfly / post-to-post state machine, glove/blocker/pad save selection, recovery
- ⬜ Fixed-timestep simulation (60 Hz) decoupled from render, as groundwork for replays and netcode

## Phase 3: Physical game 🟡
Existing: checking, fighting, faceoffs, penalties (late hits, fighting majors), icing, offside, power play.
- ⬜ Skeletal rig + animation blending (replace rotation-only limbs); stride, stop, shot, check, save, celebration clips
- ⬜ AI: role-based positioning (forecheck, neutral-zone trap, D-zone coverage), line changes, difficulty profiles
- ⬜ Stick checks, poke-check timing, shot blocking, puck protection
- ⬜ Fighting depth: grabs, balance, dodges, stamina, knockdowns
- ⬜ Injuries (unlocks the locked Match Setup row)

## Phase 4: Broadcast 🟡
Existing: instant replay after goals, goal horn, procedural goal riff, crowd bed, spoken play-by-play.
- ⬜ Pregame show: arena establishing shot, starting-lineup cards, goalie intros, spotlight sequence, flyover to ice level
- ⬜ Arenas with unique architecture (per-arena bowl, LED, video board, lighting rig); Arena Creator
- ⬜ Jumbotron content (replays, crowd cams, scores), between-whistle music, intermission and three-stars screens
- ⬜ Replay system: buffer, scrubbing, slow motion, goal-line / overhead / follow / free cameras, automatic highlight reel in IndexedDB
- ⬜ Expanded original sound library (bodies, boards, posts, skates, crowd reactions by event)

## Phase 5: Depth ⬜
- Franchise: schedule, simulated league days, standings, playoffs, trades (AI valuation), contracts / cap / finances, draft, free agency, development, injuries
- Player Career: draft day, coach objectives, ice time, awards, milestones, season stat lines
- Player Development: earned skill points, training drills in Practice, specialisations
- Roster and line editing (unlocks the read-only roster tab)
- Storage: move season data to IndexedDB

## Phase 6: Online ⬜
- Hosted relay (Node WebSocket or Cloudflare Durable Objects); GitHub Pages stays the client host
- Private rooms with codes, public matchmaking, 1v1 then team-vs-team
- Input-sync netcode with host-authoritative puck; reconnects
- Online profiles and leaderboards

## Working agreements
- Never claim a system works unless it does. Unbuilt options are shown locked with the phase that delivers them.
- Keep `gameplay.js` contracts stable (see ARCHITECTURE.md) so each phase ships without breaking the last.
- Test every stage in a real browser: every menu destination, plus one full game per mode.
