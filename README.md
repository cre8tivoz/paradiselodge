# The Paradise Lodge

A browser detective game set in St Kilda in 1994. [AGENTS.md](AGENTS.md) holds the shared creative and engineering brief.

## What runs today

Start on Grey Street as Detective Graham Miller. Two constables lift the tape for Miller and Moretti. Walk up the marble steps, turn right to speak to Rosie at reception and take the main stairs to 1A. Use **Add to case file** on all three bedside details, the framed photograph, the note, the lighter and the partial print. Moretti checks the seven entries before Miller can leave. Asking him about an exhibit is optional. Step out through the French doors and follow the shared verandah round to the back stairs.

In the yard, look beside the shed and the chook run for the hammer. File the hammer and the lane gate before coming back in. Return through the back door and walk through the kitchen. Coming from the kitchen the main stairs and reception are on the left, the parlour on the right. Speak to Rosie there and file the diary page. After her closing line, walk down the front steps and select the car. Confirm the drive to the station to save Chapter One as complete and fade to black. The station is the next chapter and is not playable yet. Dialogue and clue interpretations are draft game text. Filed observations survive a reload. A new walk starts outside. Replays have a separate save to protect the completed chapter.

- **Desktop** — WASD to walk, arrows or drag to look. F uses the displayed action. E walks to the next point. Steer, click the scene or press F to interrupt. Home levels the view. Q asks Moretti, N opens the case file and Escape closes a panel or pauses. Use numbers or Tab and Enter for choices.
- **Touch** — move with the left stick and swipe right to turn right. Tap a nearby clue to inspect it. A distant marker selects a destination. Use the action button to approach it, or Walk to next for the guided route. Tap Stop to take over.
- **Fallback** — when WebGL 2 is unavailable, use the same actions, swipes or arrows to follow an illustrated sequence. The photograph also has a static fallback.

The chapter uses a single walkable set in metres. Manual and guided walking share collision bounds and stair transitions. The static sunlight is baked into shadow maps at load. The scene uses a fixed pixel budget per viewport and stops drawing when idle. The facade and distant scenery use projected photographs. The stairs, interiors, verandah, shed, chicken run and hammer are geometry. The two officers lifting the tape are photographic stand-ins. Moretti and Rosie use archived rigs, repacked with `node game/tools/pack-cast.mjs`. Moretti’s steps are driven by the marble tread spacing. Rosie turns her head and uses her idle animation. Crystal remains a static 3D character. The illustrated route uses captures of the game. No claim of physical phone frame rate has been made.

## Run locally

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. The app root is `game/`. Run `npm test` for game logic and `npm run build` for the production bundle in `dist/`. Run `npm run test:browser` against that bundle with Playwright Chromium installed or `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` set to a Chromium executable. The browser test uses desktop, phone and tablet viewports, including a WebGL fallback. Real device results are outstanding.

## Recovery and provenance

All 375 tracked paths from [f42d3a7](https://github.com/cre8tivoz/paradiselodge/commit/f42d3a7f46b29df0a2ebe94d9666cc5ee4cb7d7d) are preserved under `archive/v1`. To check identical files, permissions and symlinks, compare `git rev-parse HEAD:archive/v1` with `ca2a5892dbbfba82b159696eebba792b7d8b3c3f`. The original commit remains available in Git history. Untracked files, local caches and hosted services are outside this snapshot.

Crystal uses the original closed-eye portrait and full-length character sheet. The reclining pose follows the Room 1A concept painting. The face, jewellery, clothing and hair are mapped onto static geometry. Run `node game/tools/bake-crystal.mjs` after changing the geometry to update the contact shadows. The bake needs Node 24 and runs outside the browser. The bedside clues come from the earlier game catalogue. The dialogue and descriptions are draft game text.

The game reuses the original photograph and note textures, case file, event system, dialogue runner and save logic. The previous scene scripts, goals, models, audio and build configuration stay in the archive for selective recovery. V2 uses a separate save key. Visual references were supplied or created for this project. Fonts and Three.js have licence files in `game/public/`.

[Design by Sergio’s collection](https://designbysergio.notion.site/Claude-skills-for-designers-429c399136fd81ee8b9ac78d3928e49d) led to [Three.js performance and materials](https://github.com/CloudAI-X/threejs-skills) and [Emil Kowalski’s interaction guidance](https://github.com/emilkowalski/skills). No global skills or agent configurations were installed.
