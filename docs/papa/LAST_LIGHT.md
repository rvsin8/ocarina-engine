# The Last Light visual pass

PAPA runs at `/`. The title illustration, the eight-page reader and the album lead into the same journey. The camera stays with the actors during dialogue. Subtitles give the speaker’s name and lines. The 27 collectible prints are staged with the playable sets and characters.

## The recurring shot

The family home has a mended gate, a worn place to sit and a small sparrow cut with a nail. In Chapter 1 the children fall quiet as they pass. The normal follow camera moves a little closer if the player is already looking towards the step. Turning the camera away or enabling calmer camera leaves the view in the player's hands. In Chapter 8 the son brings the lamp back to the same place. The brass lid turns and the flame settles.

`LEDGE` and `SCRATCHED_BRICK` in `packages/world/karwal/village.ts` locate the two props. The repeated insert in `packages/engine/rendering/conversation.ts` uses that mark in both chapters. Keep the insert, the visible step in `threshold.ts` and the original step collider together when editing the gate.

## What to look for

| Chapter | Check during play | Where to adjust it |
| --- | --- | --- |
| 1 | Follow Preet's raised hands, Papa's reply, the turn past the unlit step and the return on foot. Turn back to look at the clothes and gates from the other side. | `ch1.ts`, `frontage.ts`, `threshold.ts`, `conversation.ts` |
| 2 | At the pump his hands share the crossbar. In the field he braces the shaft of the spade between both hands. On the ride he turns the fork and the crank moves his shoes. | `pumping.ts`, `digging.ts`, `irrigation.ts`, `things.ts`, `contact.ts` |
| 3 | At the canal, watch the shaft of light start at the flame and fall across the planking. After the crossing, Deepo shows her hands and hides them. The boy has the lantern. | `crossing.ts`, `crossing.js`, `ch3.ts`, `performance.ts` |
| 4 | Walk through the occupied shelters. During practice, look at the rival's torso and leading knee. At the fair both wrestlers stand on the capped pit and share a grip. | `pandal.ts`, `spectators.js`, `contact.ts` |
| 5 | Linger in front of the house as the clock advances. Resting speeds the passage of the shadow. Look again at the same plaster in the mist on the morning of the bus. Watch for Bapu's folded blue ticket, the four on the charpai and the lid in the young man's hand. Compare it with the lid on the last night. | `winter.ts`, `environment.ts`, `masonry.js`, `verandah.ts` |
| 6 | Drive, brake and turn. Watch the reflections move across the asphalt and break at the crossing. Watch the other person when Papa answers a fare. At the end of the shift the same window frames an empty seat. Watch the bank twice. In the room, look at the quilt, phone cord and the window across the way. Stir the pan, then check the photograph on the desk. | `city.ts`, `cabin.ts`, `upholstery.ts`, `waterfront.ts`, `river.js`, `lodging.ts`, `telephone.ts`, `stove.ts`, `supper.ts` |
| 7 | Pitch and turn each of the three photographs until its roofline meets the wall. The three faded prints show the boy on the wall, the two wrestlers and Bapu with his spade. The game projects the roofline separately over the posed cast. Sit with Deepo to open the logbook. | `RoofPhoto.tsx`, `prints.ts`, `modes.ts`, `world-mesh.ts`, `verandah.ts` |
| 8 | Approach the cot from both ends. Look for the hand bracing the knee. As the son, find the field by listening and watching for landmarks. Return with the lamp. | `ch8.ts`, `contact.ts`, `mist.js`, `karwal-views.ts` |

## Boundaries

The story runs at 20 ticks per second. A line has a presentation clock independent of the dialogue owner. The renderer samples that clock, the actor channels and the original camera pose. It can change a performed pose or a lens without steering the character. The jaw is timed from the existing line text. Pauses and punctuation close the mouth. There is no recorded voice track.

The rig uses world-space targets and the lengths of its two limb segments for the bicycle, hold, walk and cot. Once the simulation accepts the cot interaction it keeps the established seat mark and crane timing. The renderer uses the preceding position and yaw for the approach and turn. A resumed save already at the cot starts in the seated pose.

The family meshes include a second UV channel. Off the face it tags surfaces. On three fitted strips it identifies the local coordinates of the eyes, lips and brows. Expression and eye direction are per actor. Colour, normals and skinning still live in the single packed body mesh. The orange dastar, silver beard and embroidered shoulder cloth are fitted separately. Older casts continue to load without the second UV channel.

When the children call at each of the four houses, the serving dish carries the treats in that household's dialogue. A row of fanlights above the doors and a stripe of light below repeat at each visit.

In Chapter 2 the beat panels drive the lever, blade, elbows and fingers. `PUMP_PERIOD` and `DIG_PERIOD` keep the rendered stroke aligned with the input window. Both angles use view-only marks. They never move the player in the simulation. The handle material stays opaque when a wall fades between the player and the camera. The irrigation channel and the moving water share the same subdivisions so the bed stays below the surface through the bend.

The Chapter 3 finish is selected only for the campaign crossing. The frame holds a print of the same two children who cross the canal, and three lines at the entrance have Gurmukhi captions. Replaying the gate from the original adventure keeps its own environment. Geometry for spectators, clothes, door repairs and vegetation never adds gameplay actors or alters the survey. The roof overlay projects the pitch of the puzzle lens. It leaves the input, tolerance and hold duration to the existing mode.

The active Karwal scene retains only a strip of vertices from the foot of each solid wall for contact shade. These are captured before the game releases the input meshes to physics. `fields.js` writes their falloff to the spare channel of the tree mask. The dimmest part of the soil follows the wall in both eras. Chimney smoke is attached to the same instanced flues and kitchen fires as the architecture.

During a cab shift the dialogue runner still owns stops and pay. `cabin.ts` briefly replaces the exterior model with an interior at the same world coordinates. Nearby shopfronts and traffic remain visible through the frosted glass. The fare id selects the passenger. Only that shift's cast is preloaded. The driver and rider have separate skeletons, hand targets, blinks and glances. The street lights are reassigned during the exchange and restored by their usual update on the next driving frame. The two views across the river share the same physical bank. The crossing and shoreline are inventions within the city's fictional grid.

The evening cut to the charpai uses the physical cot built by `village.ts`. All four seated views use its rope height. The shared khes hangs over their knees. On the return the brother and sister take the same two middle places under a folded cover. The hands reach for the ledger's margins. The full text still comes from the saved journey. Closing the dialogue or leaving the chapter releases the seat marks immediately.

In the room, the fixed burner and grip come from `stove.ts`. The right hand follows the spoon and the left steadies the pan. A turn on the cooking display moves the spoon around the pot. The quieter movements while reading Bebe's letter cannot advance a recipe. The print on the table and the one by the canal use the same texture.

## Rebuilding the family

The packed assets are included. A normal web build requires no sculpting tools. For an intentional asset change, use Node 24, the repository dependencies, Chromium and a Python environment with `tools/sculpt/requirements.txt`. From the repository root, this Bash example rebuilds all 27. Select a subset in the array to iterate on a single figure.

```bash
set -e
family=(papa-elder kid-red kid-patka kid-shawl kid-court papa-boy papa-young papa-cab sis-elder sis-girl son bebe bapu aunty farmer granthi shopkeeper masterji pehlwan challenger rival fare-nurse fare-suit fare-old fare-harpal fare-father bittu-elder)
export CAST_OUT="$(mktemp -d)"
python3 tools/sculpt/family.py "${family[@]}"
node tools/pack-models.mjs "$CAST_OUT"
cp "$CAST_OUT"/*.glb apps/web/public/models/cast/
npx tsx tools/papa/coarse.ts "${family[@]}"
CHROMIUM_PATH=/usr/bin/chromium node tools/preview/sheet.mjs portraits 224 "${family[@]}"
CHROMIUM_PATH=/usr/bin/chromium node tools/preview/sheet.mjs children
CHROMIUM_PATH=/usr/bin/chromium node tools/preview/sheet.mjs prints
npx vitest run tests/unit/figures.test.ts tests/unit/papa-rig.test.ts
```

Use the packed models before computing detail ranges. Packing changes vertex order. If topology changes between versions, the loader rejects stale ranges. A different texture toolchain or mesh simplifier version can change the resulting bytes.

## Contact sheets and the family album

Use the same Node and Chromium as for the web checks. The studies include four angles per face, a common camera height for the costume and silhouette rows, and seven expressions. The portrait camera checks the crown of the posed model so the top of a dastar or a patka knot stays in frame. Read the expressions from left to right as calm, glad, sad, stern, shy, tired and awed.

```bash
export CHROMIUM_PATH=/usr/bin/chromium
node tools/preview/ensemble.mjs /tmp/karwal-cast
npm run build
ALBUM_RAW=/tmp/karwal-negatives node tools/papa/memories.mjs
npm run build
```

The middle step poses the characters in the game and captures each scene at 1200 × 800. Sharp encodes those frames as WebP without painting over the faces or the lighting. A blank frame fails the export and leaves the previous print in place. Pass individual memory names after the command to replace selected prints. Use `ALBUM_OUT` for a proof directory. The existing player's optional photographs are stored separately. These staged pictures are never used as evidence of real-time play.

## Replaying a shot

Run the [release checks](RELEASE.md) and serve the static export. The review command starts a local server itself. Use the same tape for both versions. The extra 46-tick hold on lines without choices gives the cast time to finish a performance. Ordinary recordings keep their previous pace.

```bash
export CHROMIUM_PATH=/usr/bin/chromium
npx tsx tools/papa/record.ts /tmp/karwal.json 0 46
node tools/papa/review.mjs /tmp/karwal.json /tmp/stills 132,202,375,3157,5884,7785,9430,29346,31486,36212,39068,41487,41750,43240,55731,55990,56858,60055,60099,61922,67048
SIZE=390x844 TOUCH=1 Q=low node tools/papa/review.mjs /tmp/karwal.json /tmp/portrait 132,202,3157,5884,7785,31486,43240,56858,67048
WALK_STOP=402 CLEAN=1 SIZE=768x432 node tools/papa/review.mjs /tmp/karwal.json /tmp/stride 353-424
```

Tick numbers refer to this particular recorded route. Check the recording's `marks` and `script` when changing choices. A range is inclusive. Saved frames play back at 20 fps. The simulation advances normally through omitted intervals, but those intervals are skipped by the renderer. For the parent export at `98bef17` set `SNAPSHOT=/absolute/path/to/out` and `EARLIER=1`. Its canal has no campaign paint layer.

`CALM=1` tests the calmer camera. `CLEAN=1` hides interface elements for inspection. `TURN_AT` releases the stick at a tick, then sends ordinary look input and walks back. `HOLD_AT` releases all input from that tick. `WALK_STOP` and `SIDE_STOP` use a side camera for gait study. The first also reduces the stick magnitude. Keep these camera studies separate from ordinary gameplay comparisons.

For a controlled timing run, set `SAMPLES=25`. Use one browser at a time. After four warm-up draws the tool times a fixed moment, including the readback of a pixel to finish each draw. The report includes raw milliseconds, the median and the nearest-rank 95th percentile, calls, triangles and resource counts. Download numbers come from same-origin Resource Timing entries on the local, uncompressed static server. These timings do not measure phone frame rate.

For a separate resource check, run `node tools/papa/residency.mjs /tmp/visits.json`. This starts five checkpoints four times, using one WebGL context and temporary saves. Compare counts for the same scene across rounds after the caches warm up. The counts are Three.js allocations, not VRAM bytes.

Use `CAB_SEATS=1` with the residency tool to visit three pickups in succession and then leave the city. This separate test uses the real passenger rigs and deliberately parks at each pickup. The normal pass drives there.

If software rendering exhausts the initial frame budget during an offline image sequence, `FRAME_LIMIT_MS=180000` extends only that deadline in the capture tab. The recording includes this setting. Timed samples, browser checks and the shipping game use the normal budget.
