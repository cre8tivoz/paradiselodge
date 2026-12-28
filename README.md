# The Paradise Lodge

A browser detective game set in St Kilda in 1994. [AGENTS.md](AGENTS.md) holds the shared creative and engineering brief.

## Opening and playback

Choose **Begin Chapter One** to start the music. A brief, skippable content advisory fades into the prologue. The advisory and controls respect reduced motion. While walking, the location, hints and secondary controls fade away. Stop, pause and dialogue remain available.

The score follows audible recordings. A 15 dB reduction holds between speakers for 300 ms, then lifts gradually. The final toast retains its quieter mix and the evening music continues through long reading pauses. Use **Pause** to resume a line or replay the last one. During Victor’s interview, **Skip question** goes straight to his reply. The credits include a link to [the novel](https://billyhaddad.com/books/the-paradise-lodge/).

## What runs today

Start on Grey Street as Detective Graham Miller. Two constables lift the tape for Miller and Moretti. Walk up the marble steps, turn right to speak to Rosie at reception and take the main stairs to 1A. Use **Add to case file** on all three bedside details, the framed photograph, the note, the lighter and the partial print. Moretti checks the seven entries before Miller can leave. Asking him about an exhibit is optional. Step out through the French doors and follow the shared verandah round to the back stairs.

In the yard, look beside the shed and the chook run for the hammer. File the hammer and the lane gate before coming back in. Return through the back door and walk through the kitchen. Coming from the kitchen the main stairs and reception are on the left, the parlour on the right. Speak to Rosie there and file the diary page. After her closing line, walk down the front steps and select the car. Confirm the drive to the station to save Chapter One as complete and fade to black. Choose **Continue to Chapter Two** there or on the title screen. Chapter One uses the approved dialogue recordings. The Audio menu has separate controls for voices, music and sound effects. Filed observations survive a reload. A new walk starts outside. Replays have a separate save to protect the completed chapter.

- **Desktop** — WASD to walk, arrows or drag to look. F uses the displayed action. E walks to the next point. Steer, click the scene or press F to interrupt. Home levels the view. Q asks Moretti, N opens the case file and Escape closes a panel or pauses. Use numbers or Tab and Enter for choices.
- **Touch** — move with the left stick and swipe right to turn right. Tap a nearby clue to inspect it. A distant marker selects a destination. Use the action button to approach it, or Walk to next for the guided route. Tap Stop to take over.
- **Fallback** — when WebGL 2 is unavailable, use the same actions, swipes or arrows to follow an illustrated sequence. The photograph also has a static fallback.

The chapter uses a single walkable set in metres. Manual and guided walking share collision bounds and stair transitions. The static sunlight is baked into shadow maps at load. The scene uses a fixed pixel budget per viewport and stops drawing when idle. The facade and distant scenery use projected photographs. The stairs, interiors, verandah, shed, chicken run and hammer are geometry. The two officers lifting the tape are photographic stand-ins. Moretti and Rosie use archived rigs, repacked with `node game/tools/pack-cast.mjs`. Moretti’s steps are driven by the marble tread spacing. Rosie turns her head and uses her idle animation. Crystal remains a static 3D character. The illustrated route uses captures of the game. No claim of physical phone frame rate has been made.

## Chapter Two · The station

Open `/?chapter=2` for a direct walkthrough. Use `/?chapter=2&preview=interview` to walk directly to Interview 2 with the earlier enquiries filed. The interview preview keeps its progress in memory and never writes a save. On a device without a completed first chapter the preview supplies the ten Lodge exhibits in a separate slot. A completed Chapter One save continues the campaign. After Chapter Two, a replay uses a separate slot. Returning to a chapter starts you at the entrance with the evidence intact.

Hand the hammer to Forensics. Walk to the beige terminal and use **F** or the touch action. Type a name or number and press Enter, or select an available row. File each result. Have a coffee and take Joey’s print report to unlock Rakov. If you close his card the report is on the desk. Inspect the local board, ring Rosie about the photo and take Mark’s statement in Interview 2. Run his history. Leave through the CID door to save the handoff to Chapter Three.

**E** or **Next lead** walks to the suggested stop. **F** or **Stop** interrupts walking. **N** opens the file. Joey volunteers the two updates. The station loads separately, with illustrated views if WebGL 2 is unavailable. The room, furniture, props, Moretti and Mark use live geometry. The terminal switches to an accessible HTML enquiry screen for close work.

The [Port Phillip Heritage Review](https://www.portphillip.vic.gov.au/media/f4rjmw2n/pphr-v30-volume-3-c-e-part-1.pdf#page=117) informed the Chapel Street setting. The CID floor plan, terminal records and dialogue are fictional. The street backdrop, board photographs and Mark’s portrait are new interpretations for the game. The Mark rig and Rakov reference come from the archive. The Prince of Wales, Luna Park, Palais and Beaconsfield Parade appear on the local board.

## Chapter Three · Rakov

Continue from Chapter Two or the title screen. For a direct visit use `/?chapter=3`. The preview supplies earlier evidence if needed and leaves unfinished campaigns alone. Replaying a completed chase also leaves the campaign save intact.

Step out on Regent Street. Approach Rakov and follow him through the passage and across the yard. Use **E**, **F**, a click or the touch action for a guided run. Steer to take over, or use the action again to stop or resume. **N** opens the file. Reach the low section of the fence and look into the lane. When Joey says “You can stop looking now, sir.”, look down and right by dragging, using the arrows or moving the touch stick. **Look** guides the turn. Joey is holding Rakov down just beyond the fence. His call waits while the game is paused. Once you find him, Joey’s card appears. Tap Joey or choose **Good work, Joey** for his reaction, then **Bring him in** to return to Interview Room 1. Reduced motion cuts to the close-up. There’s no time limit. The arrest is a checkpoint within the chapter.

Present the hammer and the injury. Press Rakov on what he saw when he arrived and why he wanted the diary. Choose a photograph by thumbnail or number, then tap the top print, swipe or drag it sideways, or press **F** to turn it over. Work through all five in any order. Ask for a name, confirm the publican, file the statement and answer Joey to end Chapter Three. The next chapter is Mahoney’s. Use numbered choices, Tab and Enter or touch. The case file includes Rakov’s answers. The campaign saves each answer and each turned photo. Existing scene IDs remain unchanged. Scenes 3 and 4 make up Chapter Three. For an interview-only walkthrough use `/?chapter=3&scene=interview`. If an interview is already active, this resumes it.

The fictional cottage, neighbouring garages and paving use original generated textures. The sedan returns from Grey Street. Victor uses his repacked rig and a distance-driven running and vaulting animation. Illustrated mode uses five views captured from this set. Joey’s radio call plays over the lane with its caption. Rakov sits with his arms folded until the fifth photograph. The interview uses dedicated close-ups of the hammer and partial print. The original wide shots stay in the case file. A WebGL print slides over the fixed photographic desk, with a still fallback. The five loose prints work with or without WebGL.

## Chapter Four · Mahoney’s

Continue from Joey’s offer to bring the car round or open `/?chapter=4`. The direct link resumes an active Chapter Four, previews without overwriting an earlier save and replays without changing a completed case.

Walk with WASD or the stick. Drag or use the arrows to look. Tap the floor to move to a visible spot. Press **F** or **E**, click or tap **Approach** for guided walking. Use the same control to stop. Open **N** for the file. At the bar, speak to Stewart about Crystal before sitting down. Choose Miller’s questions about the diary, lighter and Rakov’s statement in any order with numbers, Tab and Enter or touch. The question stays above Stewart’s reply. You can walk away and come back mid-conversation. Confront Stewart about the blackmail and ask to see the office.

Turn towards the noise. Move towards Joey to help, then turn back and run down the aisle after Stewart. Getting within reach at the office triggers the grab. Answer Stewart, hear his admission, then arrest him. There’s no countdown. **F** or the on-screen action can assist with the turn, offer to help or guide the chase. Looking overrides the camera. Pause to switch off automatic turns. Reduced motion starts with manual camera control.

The two regulars in the back booth react to the fight. They have no evidence to give. The room loads its material and character textures on entry to Mahoney’s.

New visits start at the street door. Older fight preview links also start at the entrance and leave saves untouched. The interview and pursuit run in the same 3D set. If WebGL is unavailable, retry or choose illustrated mode, which uses short captures and stills. The arrest and epilogue dialogue keep the approved stills. The watchhouse scene slides a steel gate over Stewart’s portrait, with a synchronised slam and deadbolt. It fills the upper 68% on portrait phones and uses a still with a manual return to the Lodge for reduced motion or loading failure. Choosing “To Crystal” saves the case and plays the approved six-second toast inline with the clink and pullback. The credits follow playback. Reduced motion or unavailable video keeps the final wide shot on screen until the player advances. Graham, Joey and Rosie have recorded dialogue. Mark, Victor and Ken have recorded replies. The old publican model can be repacked with `node game/tools/pack-cast.mjs stewart`.

## Dialogue after Chapter One

The first 56 approved cues for Chapters Two to Four and the epilogue live in `game/src/dialogue/stage1.ts`. Each ID maps to a single level-matched MP3 in `game/public/voices/stage1/`. The player can advance without waiting for speech. The radio, phone and still portraits retain captions. Joey’s visible 3D jaw follows the recording during his two station reports, his lane reply and his warning at the pool table. Reduced motion disables that movement. Chapter One keeps its original tracks.

The 22 approved replies for Mark, Victor and Ken live in `game/src/dialogue/stage2.ts`, with separate files in `game/public/voices/stage2/`. Miller and the selected reply share an interruptible queue. Victor breaks the silence after the fifth photograph, regardless of order. Ken’s bar dialogue uses his own recording for jaw movement. Mark and Victor keep their still interview portraits. Run `node tests/stage2-browser.mjs` against the production build for cue ordering and decoding.

## Run locally

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. The app root is `game/`. Run `npm test` for game logic and `npm run build` for the production bundle in `dist/`. Run `npm run test:browser` against that bundle with Playwright Chromium installed or `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` set to a Chromium executable. Run `node tests/voices-browser.mjs` to check speech playback and interruption in Chapter One. Run `npm run test:browser:station` for the second chapter, `npm run test:browser:prahran` for the third and `npm run test:browser:pub` for Chapter Four and the epilogue. The browser tests use desktop, phone and tablet viewports, including a WebGL fallback. Real device results are outstanding.

For launch checks, run `node tests/launch-browser.mjs` for caption timing, replay and the four chapter mixes, `node tests/score-browser.mjs` for transitions and preferences, and `node tests/movement-browser.mjs` for the mobile controls.

## Recovery and provenance

All 375 tracked paths from [f42d3a7](https://github.com/cre8tivoz/paradiselodge/commit/f42d3a7f46b29df0a2ebe94d9666cc5ee4cb7d7d) are preserved under `archive/v1`. To check identical files, permissions and symlinks, compare `git rev-parse HEAD:archive/v1` with `ca2a5892dbbfba82b159696eebba792b7d8b3c3f`. The original commit remains available in Git history. Untracked files, local caches and hosted services are outside this snapshot.

Crystal’s static Room 1A model lives in `game/public/cast/crystal.bin` with [source credits](game/public/cast/crystal-credits.txt). The gzip-compressed GLB contains the posed figure, jewellery and evidence in room coordinates. Its atlas and vertex colours include the contact shading. The original portrait and character sheet load only if that model fails. Run `node game/tools/bake-crystal.mjs` under Node 24 after changing the fallback geometry in `crystal.ts`. The bedside clues come from the earlier game catalogue. The dialogue and descriptions are draft game text.

The game reuses the original photograph and note textures, case file, event system, dialogue runner and save logic. The previous scene scripts, goals, models, audio and build configuration stay in the archive for selective recovery. V2 uses a separate save key. Visual references were supplied or created for this project. Fonts and Three.js have licence files in `game/public/`.

[Design by Sergio’s collection](https://designbysergio.notion.site/Claude-skills-for-designers-429c399136fd81ee8b9ac78d3928e49d) led to [Three.js performance and materials](https://github.com/CloudAI-X/threejs-skills) and [Emil Kowalski’s interaction guidance](https://github.com/emilkowalski/skills). No global skills or agent configurations were installed.
