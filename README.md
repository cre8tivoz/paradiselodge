# The Paradise Lodge

A browser detective game set in St Kilda in 1994. [AGENTS.md](AGENTS.md) holds the shared creative and engineering brief.

## What runs today

Enter Room 1A, examine the photograph and note, speak to Moretti and reopen the case file. Evidence survives a reload. The opening, room and conversation use the approved still artwork. The framed photograph is a live mesh with a brass profile, glass reflection, backing, hinge, clips and stand. Only this object is currently 3D. It renders on input or resize and falls back to the print without WebGL. The walkable Lodge, animated cast, sound and remaining chapters are outside this build.

Use the arrows or A and D to look, F to examine, Q for Moretti, N for notes and Escape to return or pause. Use Tab and Enter for buttons. On a touchscreen, swipe between subjects and use the on-screen actions. Drag the frame or use its arrow controls.

## Run locally

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. The app root is `game/`. Run `npm test` for game logic and `npm run build` for the production bundle in `dist/`. Run `npm run test:browser` against that bundle with Playwright Chromium installed or `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` set to a Chromium executable. The browser test uses desktop, phone and tablet viewports, including a WebGL fallback. Real device results are outstanding.

## Recovery and provenance

All 375 tracked paths from [f42d3a7](https://github.com/cre8tivoz/paradiselodge/commit/f42d3a7f46b29df0a2ebe94d9666cc5ee4cb7d7d) are preserved under `archive/v1`. To check identical files, permissions and symlinks, compare `git rev-parse HEAD:archive/v1` with `ca2a5892dbbfba82b159696eebba792b7d8b3c3f`. The original commit remains available in Git history. Untracked files, local caches and hosted services are outside this snapshot.

The game reuses the original photograph and note textures, case file, event system, dialogue runner and save logic. The previous scene scripts, goals, models, audio and build configuration stay in the archive for selective recovery. V2 uses a separate save key. Visual references were supplied or created for this project. Fonts and Three.js have licence files in `game/public/`.

[Design by Sergio’s collection](https://designbysergio.notion.site/Claude-skills-for-designers-429c399136fd81ee8b9ac78d3928e49d) led to [Three.js performance and materials](https://github.com/CloudAI-X/threejs-skills) and [Emil Kowalski’s interaction guidance](https://github.com/emilkowalski/skills). No global skills or agent configurations were installed.
