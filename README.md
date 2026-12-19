# The Paradise Lodge

A browser detective game set in St Kilda in 1994. [AGENTS.md](AGENTS.md) holds the shared creative and engineering brief.

## What runs today

Enter Room 1A as Miller facing Crystal Beckham on the bed. Examine the syringe, rubber tie and left temple, then ask Moretti who has moved her. The photograph and note are on the dresser. Evidence survives a reload. The French doors open onto the shared verandah. Walk through, turn right and follow the iron railing round to the timber stairs. Examine the lane gate from the landing to record a second route into 1A and ask Moretti about it. The walk ends at the top of the stairs. The deck, railings, house exterior and stair flight are geometry. Grey Street and the yard use photographic backdrops, with the path projected onto the ground. The entrance artwork and conversation portrait are stills. Moretti is a stationary photographic cutout in the hall. Crystal is a stationary 3D character. The bedside inspection uses stills rendered from the same model. The rest of the Lodge, animated cast and later chapters remain outside this build.

- **Desktop** — WASD to walk, arrow keys or drag to look, E to focus on clues and exits, F to follow or examine, Q for Moretti, N for the case file and Escape to return or pause. Home faces the dresser. Use the number keys to choose an observation. Tab and Enter operate buttons.
- **Touch** — move with the left stick and swipe right to look right, left to look left, up to look up and down to look down. Tap Crystal or use Next clue and Examine. The pause menu also provides a shortcut between Room 1A and the verandah.
- **Fallback** — if WebGL 2 is unavailable players can swipe between views of the bed, dresser, French doors, verandah and back stairs, use the arrows or click the evidence. The photo inspector also has a static print fallback.

The set is built from geometry in metres with separate collision bounds. The renderer batches by texture and surface response, captures the static sunlight depth once per area, caps resolution and stops requesting frames when idle. The room uses the original wallpaper, timber, floor, bedspread, plaster, rug, magazine and framed verandah photograph. The approved art supplies UV patches on individual surfaces. The whole room image is only displayed as a fallback. The illustrated route uses stills from the game. The new yard backdrop was generated for this scene. The open gate and Moretti’s response are draft game details.

## Run locally

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. The app root is `game/`. Run `npm test` for game logic and `npm run build` for the production bundle in `dist/`. Run `npm run test:browser` against that bundle with Playwright Chromium installed or `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` set to a Chromium executable. The browser test uses desktop, phone and tablet viewports, including a WebGL fallback. Real device results are outstanding.

## Recovery and provenance

All 375 tracked paths from [f42d3a7](https://github.com/cre8tivoz/paradiselodge/commit/f42d3a7f46b29df0a2ebe94d9666cc5ee4cb7d7d) are preserved under `archive/v1`. To check identical files, permissions and symlinks, compare `git rev-parse HEAD:archive/v1` with `ca2a5892dbbfba82b159696eebba792b7d8b3c3f`. The original commit remains available in Git history. Untracked files, local caches and hosted services are outside this snapshot.

Crystal uses the original closed-eye portrait and full-length character sheet. The reclining pose follows the Room 1A concept painting. The face, jewellery, clothing and hair are mapped onto static geometry. Run `node game/tools/bake-crystal.mjs` after changing the geometry to update the contact shadows. The bake needs Node 24 and runs outside the browser. The bedside clues come from the earlier game catalogue. The dialogue and descriptions are draft game text.

The game reuses the original photograph and note textures, case file, event system, dialogue runner and save logic. The previous scene scripts, goals, models, audio and build configuration stay in the archive for selective recovery. V2 uses a separate save key. Visual references were supplied or created for this project. Fonts and Three.js have licence files in `game/public/`.

[Design by Sergio’s collection](https://designbysergio.notion.site/Claude-skills-for-designers-429c399136fd81ee8b9ac78d3928e49d) led to [Three.js performance and materials](https://github.com/CloudAI-X/threejs-skills) and [Emil Kowalski’s interaction guidance](https://github.com/emilkowalski/skills). No global skills or agent configurations were installed.
