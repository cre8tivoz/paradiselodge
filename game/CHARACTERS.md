# Character audit and performance references

## Game cast · 28 December 2026

Joey Moretti, Rosie Lodge, Victor Rakov and Ken Stewart use the approved second facial pass with a wide-angle fit. The full-resolution approval archive is retained separately. Runtime derivatives are gzip-compressed GLBs in `game/public/cast/`, with Meshopt geometry and embedded WebP colour. Each has 18 facial controls. The face and inner lids and lips share the same weight array.

| File | Triangles | Live checks |
|---|---:|---|
| moretti.bin | 68,400 | Step contact, posture at the door and CID, arrest grip and final smile |
| rosie.bin | 72,310 | Click or tap at reception and in the parlour, turn towards Miller, watch the cardigan and glasses |
| victor.bin | 73,636 | Doorway, turn, supporting hand on the fence, landing |
| stewart.bin | 81,186 | Counter contact, reaction to the fight, lock reach |

The men use the game’s existing contact skeleton. Their action controllers drive the body, with the facial tracks sampled separately. Rosie uses her own idle, neck and shoulder rig. The audio clock selects the 43 existing Joey and Rosie cues by filename. Scene-specific expressions take priority outside those lines. No new recordings are included.

Leave the chapter assets in place. Mark, the constables and pool players still use the earlier rigs, which also remain available if a cast file fails to load. Keep the illustrated portraits, interview and epilogue distinct. Graham stays off camera until the ending.

Run `npm test` for decoding, face controls, cue matching and choreography. For visual review, approach reception from both sides, cross 1A’s threshold, circle Joey at CID, watch Victor clear the fence and check Ken’s hand at the bar. Test both pointer and touch selection on Rosie. The older baking scripts below only produce the fallback generation.

## Profile and movement pass · 29 December 2026

The four packed rigs now have fitted profiles and blended shoulder weights. Their original meshes, UV layouts, embedded photographs, expressions and skeletons remain the reference. The fitter edits positions, normals and skinning offline. It keeps the two sides of the face and body join together and checks triangle orientation after quantisation. The game still loads the same files and has no fitting step.

Rebuild from the pre-fit revision at the repository root after installing the locked dependencies. The offline shirt bake also needs FFmpeg with libwebp support. The reviewed packs were built with Node 24 and FFmpeg 7.1.5. The tool rejects an already fitted input. Supply an existing second directory to stage results outside the game.

```sh
scratch=$(mktemp -d)
git archive 470580f game/public/cast | tar -x -C "$scratch"
node game/tools/refine-cast.mjs "$scratch/game/public/cast"
```

During review follow Joey up the marble flight, stop midway, back up and move on to the door. Check the planted boot against the same tread from the side, then watch the far sleeve from behind. Compare the collar and jaw as he turns at the door. At CID check Mark’s hair against his shirt as he turns. At Mahoney’s watch for shoulder separation as the pool players swing. These supporting characters use the procedural portraits and clothing in `src/cid/` and are independent of the four-file bake.

### Opening officers and second profile pass

The two officers on Grey Street have a separate uniform rig. Each keeps the shared fabric and badge atlas. `room/duty.ts` builds their sleeves, forearms and hands around the bind skeleton, and the shirt yoke moves with the lifting shoulder. The tape follows the local grip in the wrist frame. Check both arms at rest, midway through the lift and overhead on entry and departure. Check the jaw, hair and back of the cap as Miller passes each officer. Use 12774be as the comparison for this pass.

The fitter now adjusts the skull, jaw and nape separately, including the fall of Rosie’s hair. The original input for the fitter remains 470580f. The second pass also changes Mark’s tied hair and the pool players’ profiles in the procedural rigs.

### Face, neck and fabric pass

Compare against 2a212d5. The four packed actors have individual cheek, chin, brow, temple, nape and shoulder contours. The fitter reserves a margin around each actor’s measured lip and eyelid openings. The topology, bone hierarchy, UVs, facial targets and cue tracks are unchanged. The shirt pass in `tools/cloth.mjs` projects the open collar, hem and shoulder adjustments from the fitted body onto the existing texture layout. It re-encodes the shared WebP for Joey and Ken. The game does no texture baking for these four actors.

In CID, Mark’s neck and shirt meet along the same edge in the chest frame. Check his turned collar and the single ponytail as he turns. At Mahoney’s the two players now use their own portrait texture down to the shirt opening. Check the singlet armhole and the checked shirt’s turned leaves during the fight. On Grey Street check the sides of both faces, the ears under the caps, the collar returns and the raised sleeves. The two officers keep their own uniform fit. Joey’s fallback keeps the previous triangle count.

## Previous reference and fallback assets

### Joey Moretti · approved 22 December 2026

[e1475a0](https://github.com/cre8tivoz/paradiselodge/commit/e1475a015feabae8747bf074f8ad186879c47495) was the previous Joey across all chapters. Preserve his face, build, uniform, posture and movement when changing shared character code. Compare against this revision if a shared change affects him.

- The Lodge, CID and Mahoney’s load the same fitted model through `rig('moretti')`. Keep the pool players on their separate faces and clothing.
- At CID and in Room 1A the shoulders lead the turn. Joey lets Miller pass behind him without following him backwards. Keep his feet planted, the stair contacts intact and the pub glance blended with the intervention.
- Keep the existing radio and interview portrait in Chapter Three, the off-camera arrest, the illustrated fallbacks and the epilogue photographs and film.
- Run `tests/moretti.test.mjs` and `tests/stride.test.mjs` with the suite. For visual checks, walk from the front past each shoulder and behind him. Look for a clear jawline above the collar and a smooth return to neutral.

### Principal cast · approved

[c2c29fb](https://github.com/cre8tivoz/paradiselodge/commit/c2c29fbc41fe22e6c671e7e3f209852116e6f7b6) locks Rosie, Crystal, Mark, Victor Rakov and Ken Stewart. Preserve their silhouettes, photographic maps, outfits and performances during the world pass. The asset checks in `tests/principal.test.mjs` guard the packed data. Also check the running models when editing shared geometry.

The original counts below describe the earlier build. These counts describe the earlier skinned and batched geometry.

| Character | Triangles | What to check in the game |
|---|---:|---|
| Rosie | 53,310 | Approach reception from the side and return in the parlour. Watch the cardigan, glasses, cigarette and eyelids as her gaze settles. |
| Crystal | 91,472 | Look across both heels from the foot of the bed. Check the piping, calf contact, quilt and the original bedside evidence view. |
| Mark | 36,652 | Walk around the desk at CID. Check the ponytail, beard, shoulder seams and shirt opening. |
| Victor Rakov | 35,804 | Check the jacket and chain at the door, then follow his supporting hand, shoes and landing at the low paling. |
| Ken Stewart | 36,096 | Check the rolled cuffs and collar at the bar, the turn towards the fight and the reach for the lock. |

Rosie retains the original animated rig. Before subdivision, 16 isolated triangles move from the body material back to the face. This gives 920 source triangles and 14,720 after two splits. Coincident vertices share lighting normals across the photographic seam. Subdivision follows the portrait’s separate UV islands and combines influences by joint. The brow, cheeks, nose and mouth have local relief. The knit uses two projections of her side view in bind space. Crystal retains her pose and her original photography. The quilt follows the two heels and calves and the static light bake includes the new shoe seams.

Mark, Rakov and Stewart use the same eye topology as Joey with individual bind shapes and photographic projections. The crown, cheek and jaw sections in `game/src/cid/likeness.ts` drive both the runtime surfaces and the offline atlas projection. When changing those sections, rebake the maps. Check Mark’s swept hair from directly in front, Ken’s outline against the Sterling sheet and Rosie from both sides of reception. The atlas for each character loads with that character. If a map is unavailable the original reconstruction is still available. The three packed rigs and new atlases together weigh 1,370,602 bytes, down from 1,621,612. The larger textures and eyelid shapes still cost GPU memory. A close profile can reveal the low resolution of the original side photographs. Hair and mouths remain largely static.

To reproduce from the repository root with Node 24 and FFmpeg, run `node game/tools/bake-cast.mjs`. Run `node game/tools/pack-cast.mjs` with each of `mark`, `victor` and `stewart` as its argument to repack those rigs. After editing Crystal’s geometry run `node game/tools/bake-crystal.mjs`. The source file named Sterling supplies Stewart. Never rename the character in the story. The generated maps live in the game and have no runtime archive dependency.

Run `npm test` for the mesh, bind, blink, vault and contact checks. The camera comparisons use the running scenes with inspection viewpoints. Those views do not replace the normal investigation or demonstrate hardware frame rates.

## Grey Street and the two constables

The uniformed officers at the tape now have independent skeletons based on the fitted police uniform. The officers share the uniform material, have separate fitted copies of the body mesh and use their own face and cap geometry. The new portrait sheet uses the original two officers as the identity reference. The original cut-outs remain in the repository. The browser loads the new sheet in their place.

Walk from the car towards the steps, look sideways as the line lifts, then turn back from the landing. Test the reverse path after the diary. The tape uses a point in each hand’s bind pose, so the line follows the gestures on both trips. Head movement and the rose hedge use existing movement frames. The approved upper storey and distant street still use photographic projection. The masonry, door surround, marquee, columns, ironwork and planting add foreground depth. The Commodore samples the existing street panorama for reflections.

## Original comparison

The pre-refinement baseline is [9da3985](https://github.com/cre8tivoz/paradiselodge/commit/9da39853c46b52d99ce4dd2ff1b6dff94146a9d0), including the custody fix. The working comparison is in the walkable CID scene. Start Chapter Two, approach Joey by the window, walk round towards the coffee and look back across his shoulder. Check the nape and the weight transfer on the Grey Street steps too.

## What reaches the screen

The counts below come from the index counts of the visible meshes after loading and tailoring in Chromium. They include accessories attached to the figure, exclude contact planes and hidden meshes, and count Crystal’s generated geometry before batching. Head counts for the men include hair and ears. Rosie’s 904 is her face alone.

| Character | Baseline triangles | Finding and most useful next change |
| --- | ---: | --- |
| Joey Moretti | 40,344 | The original face and hair took 11,576 triangles. All 6,191 vertices followed one joint. A 5,760-triangle hair cap met a separate jaw, neck and shirt inset. See the new benchmark below. |
| Rosie | 39,510 | The loaded Mixamo body uses 28 joints. Her 586-vertex face uses a five-joint skin, with separate hair, glasses and cigarette. Keep her idle clip and layered gaze. Give the eyelids, lip line, cheeks and jaw local topology. Check the glasses and cigarette as she turns at both reception and the parlour. |
| Mark | 37,060 | The larger torso and ponytail distinguish him. The beard and cheeks still depend on a front projection. The lean and palm shadows assume desk contact. Fit the beard and sideburns from his own sheet and pin the palms before adding any interview gestures. |
| Victor Rakov | 36,364 | Compare the side view in the record with the moving jaw. The run follows route distance, but the fence arc raises the root without solving hand contact. Match his receding hairline, jacket and profile, then constrain take-off, clearance and landing to the low fence. Preserve the off-camera arrest. |
| Ken Stewart | 36,364 | The legacy rig is named Sterling. Its smiling atlas conflicts with the guarded expression in the publican and custody photos. The original hair cards are hidden. Use his own heavier neck, thinning hair and rolled sleeves. Check palm contact on the latch throughout the turn. |
| Singlet / checks | 44,060 / 44,428 | Two face crops on Joey’s skeleton. Each gets 42 oval curls, costing 8,064 triangles. Singlet still has skin-coloured sleeve geometry. Replace the outline of the armholes and the shared hair shape before adding detail. The scuffle uses oscillating shoves and arm targets. Check foot drift and contact between the three men during separation. |
| Crystal Beckham | 87,328 | Static, with a separate shader and baked contact. The lower legs sample narrow strips of the sheet. The shins clamp at 0.69 m while each pump rolls in its own frame. Check heel, calf and mattress heights together in both bedside views. Preserve her pose and rerun the contact bake if the surfaces change. |
| Grey Street officers | Four photo cut-outs | Each officer is a body and a pivoting arm with a shared moving tape. Side views expose the planes. Use two lightweight rigs with separate silhouettes, keep their positions and make the same hand targets drive the ribbon ends. |
| Graham Miller | First person | Preserve the reveal and the final toast. There is no player head to replace in gameplay. |

The shared men have 15 joints and no embedded animation clips. The arm chain goes from chest to upper arm, with no clavicle joint. The head is a child of the chest, with no independent neck, eye or jaw controls. The rebuilt vertices have at most two active influences. Knees and elbows blend by height. The old shoulder cap followed the upper arm rigidly. The Lodge stair solver already counter-rotates the torso and solves ankle positions against individual treads. The pub run uses a cyclical leg pose. Its reach solver uses nominal segment lengths and targets, so the hands and feet need checking against the deformed mesh in motion.

The loader converts the imported materials to Lambert. The packer removes normal, roughness and occlusion textures from the shared rigs. The new meshes use different UVs, so restoring those maps directly would misplace surface detail. The old shirt uses a 52 × 95 pixel patch and procedural noise. The old face stops sampling horizontally near the temples and carries a strip of skin around the back. Increasing the source GLB density cannot repair either problem. The loaded vertices are replaced by `tailor()`. This also discarded the old `fitUniform()` changes.

## Joey’s approved model

- The new skin runs from crown through chin to chest. The bind-space sections drive the offline UV bake and the live mesh. The front, side and back of the original detail sheet supply the projections. The full-length front supplies the uniform, with separate ear, collar and rear panel regions. The approved doorway portrait in `public/art/moretti.webp` supplies the embroidered shield. Its outline is corrected for perspective and baked into the sleeve panel. The final pub photographs remain the likeness check.
- The neck blends into the chest over 904 vertices. The sleeve tops blend into the torso and the trouser seat into each thigh. The collar folds over a fabric facing that closes the neckline from the side. The sleeves have shaped caps and hems, and each pocket flap has its own fastening. The blank name block, two floating pens and oval sleeve badges were removed from the fitted uniform to match the doorway portrait. The two existing material slots now use restrained Phong highlights with different responses for head and clothing. Hair still shares the head material.
- In CID and Room 1A the eyes track Miller after Joey turns his head. Each curved insert shares the neighbouring lid positions and blink deltas. The original iris moves over the surface by updating 54 UV pairs in one range, with limited convergence at close range. Check the return to neutral as Miller walks behind Joey. The stair walk and pub action keep their forward gaze.
- CID adds a pair of closing lids through one relative shape and a small shift across the shoulders. The blink runs during active movement, opens on the last frame and is disabled for reduced motion. It adds no idle render loop. The Lodge and pub keep their scene-specific movement. Joey’s mesh is shared across all three locations. The pool players keep their own faces.
- The runtime draws 13,504 head and neck triangles and 25,196 body triangles, **38,700 total**. This saves 1,644 triangles against the original build and 92 against the first pass with the same two character draws. The packed rig fell from 522,729 to 353,182 bytes. The new WebP is 123,842 bytes, giving a combined saving of 45,705 bytes against the original build. The larger body texture costs about 3.25 MiB extra with RGBA8 mipmaps. The morph also uses GPU memory. Fewer triangles and smaller transfers alone do not establish a faster frame rate.
- Only the packed copy drops redundant source geometry. It keeps the bone hierarchy, bind matrices, material slots and colour maps. If the new map fails, the previous reconstruction remains available. Rebuild from the repository root with Node 24 using `node game/tools/pack-cast.mjs moretti` and `node game/tools/bake-moretti.mjs`. The latter needs FFmpeg with WebP support. Neither step runs in the player.

## Where to stop and reassess

The biggest gain comes from an individual silhouette, continuous topology and projections matched to each angle. The eye inserts are shallow, with a photographed catchlight. Joey still has a static mouth and a solid hair silhouette. The ears and temples have less source detail than the face. The sleeve join is still visible, especially in raking light. Do not transfer Joey’s facial geometry unchanged to other people.

For the remaining cast, keep each person’s proportions, facial landmarks and movement distinct. Check rigged characters in motion at conversational distance and Crystal from both bedside approaches. Compare desktop and phone performance on hardware before drawing conclusions about frame rates.
