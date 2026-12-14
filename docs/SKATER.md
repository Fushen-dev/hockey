# Skater update

## Play and inspect the model

Open Customize → Create Player → Motion. Choose a move, change playback speed or pause, and rotate the player using drag or the rotate button. The saved player retains their name, number, shooting side, height, build, hair and equipment settings. Preview speed has no effect on a match.

Open Practice for input-driven skating. Build up speed, change direction for a crossover, reverse direction for a stop, or hold the backwards-skating control for C-cuts. The default control is C. The ice simulation drives the player's travel, and the animation follows local speed and turn direction.

## GitHub Pages

Extract the ZIP. Keep index.html at the root alongside assets, js, css, merch and vendor. Upload the contents to a review branch or a fresh repository and select the branch root as the Pages source. No installation or site build is required. Test over HTTP, including when working locally. The browser fetches assets/skater.glb relative to js/skater.js.

The full archive includes editable work and a preview movie under _studio. Including that directory in a public repository makes those sources public. You may leave out _studio, docs, server and README.md for a static-only upload. The optional multiplayer relay runs separately and is not deployed by GitHub Pages. See the server README.

## Blender source

Open _studio/art/Skater.blend in Blender 5.2. Select Skater in the Outliner and use the Action Editor to switch clips. The default timeline plays Stride from frame 1 to 31 at 30 fps. The endpoint repeats the first frame. Set the playback range to the duration of the selected action for the longer loops. Material Preview shows the packed example kit. The browser replaces the patches with each team's design and adjusts the gear.

The skater has one weighted mesh and 32 bones, including spine, hips, neck, jaw, shoulders, elbows, gloves, digits, knees, skate pivots and a stick. The authoring script solves two-link limbs, slides the lower grip along the shaft and bakes the results into local bone transforms. These are original procedural clips, without captured athlete data. Hair and facial hair variants share the rig. Goalies and officials keep their separate models and behaviour.

| Use | Blender actions |
| --- | --- |
| Menu and faceoff | Idle, Ready |
| Locomotion | Stride, Reverse, CrossLeft, CrossRight, Brake |
| Upper body | Handle, Windup, Release, Reach, Check |
| Other poses | Salute, Guard |

The engine reads uncompressed indexed glTF triangles with a single skin and baked transforms. It shares geometry across the team and allocates an independent skeleton per actor. Preserve the original bone and material names, metres, identity mesh transform, Y-up glTF export, packed attributes, action names and 30 fps sampling. Replays store pose metadata alongside position frames. Older highlights estimate skating speed from the positions. If the GLB is missing or invalid, the game falls back to the prior procedural player.

## Rebuild and test

For source work, run the following from the extracted root in PowerShell 7. The first command creates a fresh sibling folder called CHEL27-work and refuses an existing destination.

    ./_studio/unpack-studio.ps1
    Set-Location ../CHEL27-work
    ./tools/workflow.ps1 play

The launcher prints a local address. Close it with Ctrl+C. The following commands use Blender 5.2, Node, Playwright and Chrome. Run from CHEL27-work in the Codex environment or with Node and Playwright installed.

    ./tools/workflow.ps1 player
    ./tools/workflow.ps1 test
    ./tools/workflow.ps1 package

The player command verifies the limb solver and regenerates art/Skater.blend and site/assets/skater.glb from art/player.py and the skate data. Save manual Blender edits to a separate file first. To use a hand-edited rig, export the GLB directly to the working site and run test without running player. Package runs the checks before creating a timestamped archive. To regenerate the optional review clip, run node tools/showcase.cjs site and then run Blender in background with tools/encode.py from the workspace root. The clip shows a rotating in-engine preview at a fixed 30 fps.

## Test scope

The Chrome test uses a local /chel27/ prefix. It opens the editor, tests preview controls and renders menus for team selection, setup, settings, franchise, career, online, highlights, arena editing and shop. It checks a match after 300 fixed steps, verifies independent skeletons and samples every clip at 61 points. It also exercises practice, shootout, host and guest snapshots in one local browser, and a saved-format highlight. It does not simulate an entire season, test live internet matchmaking, or measure frame rates on mobile hardware.
