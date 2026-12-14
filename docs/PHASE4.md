# Phase 4 broadcast update

- Settings → Audio → Arena DJ saves local entrance, goal and stoppage files in IndexedDB. Files stay in the browser. If storage is unavailable, selections only last for this session. Use Music to hear the house mix or access Spotify.
- Original synthesized cues remain the default. Entrance music stops when pregame is skipped or the match exits.
- Shared procedural player model gains fabric bump mapping, skate laces and toe caps, glove segmentation, facial details and goalie pad seams. Existing animation pivots are preserved. This is not a scanned or Blender-authored model.
- Broadcast lower thirds and replay badge refreshed; replay buffer includes the scoring frame; reduced-flash setting also suppresses jumbotron flashing.
- Run the static site through GitHub Pages or a local HTTP server. With Chrome and Playwright available, run `node _studio/tools/check.cjs .` for the game and `node _studio/tools/check.cjs . --arena` for lighting, camera, local audio and shop checks. Set `CHECK_PLAYER=1` to include the online Spotify player.
