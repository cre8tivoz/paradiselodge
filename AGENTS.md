# The Paradise Lodge · shared project brief

This is the single working brief for Codex and Claude. Keep changes to direction here. The author’s latest decisions take priority. Work in `game/` and `tests/`. All of `archive/` is historical, including nested assistant files, plans and scripts. Exclude it from searches, prompts and builds. Only retrieve a specific file to recover something deliberately. Keep the snapshot intact. Never import it at runtime.

## The story

A short first-person browser investigation in St Kilda, Melbourne, starting 26 February 1994. Play Detective Graham Miller with Constable Joey Moretti. Crystal Beckham was murdered elsewhere. Someone brought her body back to Room 1A and staged an overdose. This is author knowledge. Let the player discover what happened through evidence. Check the book before treating draft lines, clues, later chapters or suspects as canon. Use Australian English.

## Chapter One route

Miller gets out of the car on Grey Street and looks up at the Lodge. Two uniforms lift the tape for him and Moretti. Climb the marble steps. Speak to Rosie at reception before going upstairs to 1A. File each of the three bedside observations and all four room exhibits individually. Moretti checks the seven entries before Miller can leave. Consultation on individual clues is optional. Follow the French doors round the shared verandah and walk down the rear stairs. File the hammer beside the shed and chook run and the lane gate from ground level.

The ground-floor back door opens into the kitchen. Keep the route through it clear and optional to explore. Facing the front entrance from the kitchen, the stairs to 1A are on the left, then reception on the left and the parlour on the right. Rosie waits in the parlour and points Miller to the diary, the only parlour clue. After filing it, hear Rosie’s final line, walk back down the front steps and confirm the drive to the station at the car. Fade to black, end Chapter One and save the handoff to Chapter Two. Keep clue inspection separate from interruptible walking. Never jump the live camera to a marker.

### Chapter One voices

The author approved the V2 recordings for all 68 cues, including the four-line reception exchange. Keep Graham unseen until the epilogue. Give his questions and instructions the same measured delivery as his thoughts. Joey answers only when prompted or at a checkpoint. Keep the diary and flight note in Crystal’s handwriting, with Graham voicing only his reactions. Preserve text and player control when a recording is muted, skipped or unavailable.

## Chapter Two · St Kilda CID

Chapter Two is approved and locked at [#13](https://github.com/cre8tivoz/paradiselodge/pull/13). Leave character polish across all chapters until the full game is built.

Saturday afternoon, 26 February. Hand the hammer to Forensics. Joey interrupts twice via dialogue cards. The tox screen will take a day or two. The prints on the handle identify Victor Rakov. Keep the result available on Miller’s desk if the player closes the card. Graham can pour a coffee while he waits.

Miller must file three person enquiries on the terminal. Crystal Beckham has a history of drug use. The prints unlock Rakov’s record and Prahran address. The man in the framed photo has to be identified first. Mark is Crystal’s ex and the M in her diary. He works the door at the Espy and has no criminal record. His occupation comes from the interview. Keep Tuesday’s lunch at three at Mahoney’s, his departure at seven and Crystal staying on. Separately, Mark says he was on the door at the Espy on Friday night. This is his account. The bar staff have yet to confirm it. Crystal was due to fly out on 6 April. Leave the destination open. Mahoney’s is fictional and near the Espy.

## Chapter Three · Rakov

Chapter Three is locked at [#14](https://github.com/cre8tivoz/paradiselodge/pull/14).

Miller steps out of the car at 14 Regent Street, Prahran. Follow Rakov down the side passage and round the back. He clears the fence. Hold on the apparently empty lane through Graham’s eyes before Joey radios in. Let Graham look down and right to find Joey kneeling beside Rakov, holding him down. Keep manual and guided looking available with no countdown, failure or forced restart. Return to CID with Rakov in custody and the existing case file intact. Give the radio cue before showing Joey’s card. Once both men are in view, let Joey deliver his quip. “Good work, Joey.” leads to a slow zoom and a small smile. “Bring him in.” goes straight into Interview Room 1. No chapter break at the fence. Keep the existing scene3 and scene4 save boundaries inside Chapter Three.

**Interview Room 1.** Rakov owns the hammer. When he says Crystal was already dead when he arrived, Miller immediately challenges him. Someone sent him to find her diary. He dodges the question of who she was writing about with “The Prime Minister, Detective.” Miller pushes back with the prints, the partial boot print (a suspicion, still unconfirmed) and Rakov’s admission he was there. Let the player turn over the five photographs in any order. Only then does Rakov fear being called a snitch. He names Ken Stewart, the publican at Mahoney’s, and says Crystal was blackmailing him. Keep the staging, killer, murder location and transport out of his admission.

File the statement. Cut to Joey at CID on 27 February offering to pull the car around. End Chapter Three on Graham’s line about a nice day for the pub and fade to black.

## Chapter Four and epilogue · locked outline

Use the approved Mahoney’s day and evening photographs. Keep the pool fight separate from the investigation. The revised toast and wide image set the likenesses for Graham and off-duty Joey. Scene 5 covers the pub and epilogue. Complete the case on the toast.

- **Four, Mahoney’s.** On 27 February, Miller tells Stewart why he’s there before sitting down. Stewart knew Crystal and saw her in the pub that night. Keep him in 3D and show the full questions before selection. Miller confronts Stewart about Crystal blackmailing him over selling gear at the bar. When he asks to see the office, a loud fight breaks out behind him. Keep movement and look controls live throughout questioning, the fight and the chase. Turn to see Joey run between two men by the pool table. Move towards them or choose to stand up to help. Joey has it under control and warns Miller that Stewart is running. Turn back and chase Stewart to the office before he locks the door. Getting within reach triggers the arrest without another prompt or countdown. Miller pins him against the wall. Stewart protests. Miller gives him the choice of ruin now or later. Stewart admits Crystal was fleecing him for a grand a month and she had to go. Miller arrests him for Crystal’s murder. Fade to black. Fade up on Stewart in custody. Slide the cell bars across his face, hear the lock catch and fade out.
- **Epilogue, some days later.** Graham alone with Rosie on the Lodge steps. The tox screen came back clean. Rosie knew. She thanks Graham, has work to do in 1A and sends him off to the pub. Use cards and keep Miller in first person.
- **Last shot.** Someone else is serving at Mahoney’s. Reveal Graham’s face for the first time over a beer with Joe off duty. Players have heard him since Chapter One. Graham remembers Crystal. St Kilda eats people for breakfast. Joey’s learnt to read between the lines and be grubbier himself. He raises his glass. “To Crystal.” Pull back on the pair and fade out. Keep epilogue voice production for later.

## The look

The author approved the walkable Room 1A in [56884b7](https://github.com/cre8tivoz/paradiselodge/commit/56884b72b1cf7e9e8422a72cbb1388a896d26931) as the visual reference for Chapter One. The author approved Crystal Beckham in [#11](https://github.com/cre8tivoz/paradiselodge/pull/11). Keep her likeness, dress, pose and bedside inspection as the baseline for the chapter polish pass. Preserve the room’s lighting, materials, French doors and touch direction. Swiping right turns Miller right. Chapter One and its mechanics are locked at [#12](https://github.com/cre8tivoz/paradiselodge/pull/12). Defer the overall polish pass until the game is complete.

Use the approved images in `game/public/art/` as the visual targets.

- `lodge.webp` sets the silhouette, depth from the street, gate, garden, worn marble approach and failing iron verandahs of a once grand, almost Gothic Victorian mansion. Keep the neon local to the entrance.
- `room.webp` sets the raking amber light, flowered wallpaper, worn timber and clear opening to the dark hall. Keep the chest to the right, clear of the door swing. Check its footprint, the approach and the view from the bed in 3D. A pair of glazed French doors, open between the curtains, faces the shared iron verandah over Grey Street.
- `moretti.webp` sets Joey’s face, hair, build and uniform. Treat characters as individuals. Preserve Miller’s first-person view.

## How to judge the game

The goal is freely explorable 3D. Separate reference stills, live geometry and measured results in every review. Show the running scene from the reference angle and a second position, including motion across the doorway. Check for occlusion, collision, scale, face continuity and light on moving objects. A single matched still cannot establish any of these. Keep an approved comparison before changing a scene.

Provide keyboard-only, mouse and touch paths through the same investigation. Include loading feedback, focus visibility, reduced motion, phone portrait and landscape, iPad and desktop layouts. Keep text and evidence legible. Reuse the case file, save and dialogue systems. Load rooms as needed and release unused assets.

Initial targets are under 10 MB transferred to first play, sustained 30 fps on phone and 60 fps on capable desktops. Report cold transfer size, device, browser and frame times during a sustained walk and repeated room changes. Mark missing measurements as untested. Desktop emulation checks layout and input only. Avoid idle rendering, full-scene glass passes and unnecessary lights. Run builds and profiling away from the author’s Mac. Do not use paid generation, API keys, external uploads of source art or local Blender jobs without the author’s explicit go-ahead.

Run `npm test`, `npm run build` and `npm run test:browser` after changes. Keep the public game and existing saves intact until release is requested.

## Pull requests

Open pull requests ready for review by default. Only use a draft if the author asks for one. Verify the actual GitHub state and preview after opening. Report skipped checks separately from passed checks. Leave merging to the author.
