# How it is drawn

```mermaid
flowchart LR
  subgraph data [Survey]
    osm[OpenStreetMap lines] --> json[karwal.json]
    gob[Open building raster] --> ex[extract.py] --> json
  end
  subgraph sim [Simulation, 20 steps a second, no screen]
    json --> vill[village.ts] --> scene[Scene data]
    ch[ch1 to ch8: beats] --> stage[Stage] --> game[Game.step]
    save[(Save: chapter, beat, choices)] --> stage
    scene --> game
  end
  subgraph view [Drawing]
    game -->|two states and an alpha| wr[WorldRenderer]
    scene --> wr
    art[papa-art/karwal.js] -->|extends materials, replaces trees| wr
    wr --> post[Occlusion, bloom, tone map, grade]
    game --> hud[Store] --> ui[React: Story, Letter, Front]
    game --> snd[Audio: effects, tunes, placed loops]
  end
```

The simulation never reads the picture. That is what lets one recorded list of inputs give the same ending in Node and in a browser.
The optional painted layer can be removed for comparisons with `?plain`. Individual layers can be measured with `&off=`.

## Opening a scene

The entire 4∶3 canal illustration sits beside the title and menu in landscape, and between them in portrait. The lettering stays live in both orientations. The cover is opaque, so after the title view is ready the production menu can rest the renderer. The introduction reuses the album photographs and can open without allocating a WebGL canvas.

The cover reappears at the fair. The photographer’s cloth in `fair.ts` leaves room for two people between the sun and the tree. The river and bridge sit just beyond Bittu’s shoulder. The album camera uses that same stall.

The campaign creates its cast on its first simulation tick. During a scene change the renderer lets the stage run that tick behind the curtain, collects its model requests, then waits for the required assets and three drawn frames. This keeps the bicycle handoff and the entrance to the fair populated from the moment the player sees them. The title and save slots retain the lighter menu loading path.

The camera checks the space beside the listener’s head before committing to a close-up. When Deepo opens her hands, the insert ends on Bebe’s next line, even if the reader advances quickly. In the lanes, `lane-camera.ts` looks over a shoulder when the collision arm is short and slides away from a wall beside the lens. Movement keeps the heading the player chose.

The family’s narrow texture strips use trilinear filtering. A strip can shrink to one point in profile and some drivers return a non-finite colour when sampling it anisotropically. The highlight extraction in `post.ts` also drops invalid samples before blurring. One bad pixel can otherwise spread through the whole frame.

## Light and motion

- `winter-sky.ts` shades the campaign sky after opaque surfaces so walls and roofs mask the more expensive clouds. The scene palette supplies the sun, cloud cover and fog colours.
- `papa-art/air.js` batches glows into one depth-tested draw. A small flock flies over the village. In the city, snow moves in world space and `river.js` draws the luminous bank and the water together. Reduced motion hides the flock and snow and stills the river and wooden wheel.
- `lohri.ts` builds the fire from tapered volumes and a rising field of sparks. The contact shadow batch also draws the fire shadows. `lane-details.ts` samples the terrain under each woven mat and matches the visual road crown under feet and bicycle tyres.
- `mela.ts` rotates the painted beams about the axle, counter-rotating the four cradles about their hanging pins. `taxi.ts` gives the working cab its enamel, plate, brake lights and reflected spill.
- `frameDialogue` uses existing lines to hold the camera, then returns control with the previous viewing direction. The shots add no extra steps to dismiss.


## Shaders

**Skin and wall light** (`look.ts`). The hard edge between lit and unlit is wrapped by `w`, then eased a little toward a smooth step:

`d = saturate((N·L + w) / (1 + w))`, then `d = mix(d, d²(3 − 2d), 0.35)`, with `w` = 0.18 for the world and 0.30 for people.

The highlight keeps the unwrapped `N·L`, so a soft shadow side never shines.

**Haze** (`look.ts`). `a = 1 − exp(−(1.7 · (D − 0.35n) / (f − n))^1.35)`, coloured toward the sun by `(ray·sun)⁵`. It is mixed in display colour on both paths: at low quality straight to the screen,
and at medium and above by inverting the tone curve, mixing, and going back. The two match because of a fix on this branch: three.js already converts the fog colour when it draws to the screen, so doing it again turned far houses white.

**Fields** (`fields.js`). One texel per killa (67.06 × 60.35 m) says what grows there. Soil and blades read the same texel, so the edge of a crop is one edge. Rows are a sine across the field that fades out by its own screen-space width instead of shimmering.

**Moving water** (`stream.ts`). Two noise fields slide along the surveyed line at different speeds, slower toward the banks by `1 − 0.45x²`. Their slope bends the reflected sky. A front that advances along the line is what the player lets into the field in Chapter 2.

**Asphalt and street lamps** (`fields.js`). The city's lamps stand on a regular grid, so the road works out its distance to the nearest one and lights itself: `1.7·e^(−d²/34) + 0.55·e^(−d²/210)`. Every lamp has a pool of light, and none uses a real light.

**Walls that open** (`fields.js`). A courtyard wall may stand between the view and Papa. A pixel is dropped if it lies between them, close to the line joining them, and on a face that lies across that line. The last test is what keeps a lane wall whole while he walks beside it.

![A wall opens](../evidence/papa/cutaway.jpg)

**In range** (`post.ts`). Saturated red went out of range between two grading steps and came back as black patches. A clamp between them fixes it. This fault was in the engine before this branch.

**Ground seen from close by** (`ground.js`, `land.js`). Grit, stones and broken straw come from one tile painted at start-up; the same tile, read wide and blurred, gives clods and packed patches in place of noise worked out for each pixel. The stock shader also read grass, sand and rock everywhere and then gave them no weight on bare earth. They are read only where they show. Four village and fair scenes draw 15% faster on average in the software renderer than before the detail was added. See [the gate's results](VISUAL_GATE.md).

## Shape and motion

**Dastar** (`dastar.js`). Seven wraps, each low over one ear and high over the other, alternating, so they cross at the brow and the nape. Only the part of each wrap that shows is modelled. One mesh serves nine characters, scaled from the head joint and the eyelid joint.

**Faces without new assets** (`face.ts`). Every head was sculpted to the same proportions, so brows, mouth and jaw can be found from two joints. The vertex shader moves them before skinning. A mood is four numbers: brow height, brow slant, mouth corners, resting lids. No morph target is stored, so a new villager gets all seven moods for nothing.

**People at a distance** (`detail.js`, `covered.js`). Coarser versions are extra index ranges over the same vertices. Skinning, texture and tone do not change when one takes over. Nobody outside the view is drawn, and nobody outside the sun's box casts a shadow.

The reducer minimises error in outline, texture position and surface direction together, so clothing keeps its panels. Every body also has a hidden surface under its clothes. A triangle counts as covered when a ray along its normal, and four more leaning about 42° from it, all meet the *back* of another surface within 8% of the figure's height. Meeting a front face is only an arm beside a chest. The two coarsest versions drop a triangle when all three of its corners touch nothing but covered triangles. Reducing first and dropping second matters: the other way round leaves ragged edges, and wrong surface was 8.9% instead of 0.9% on a 20-person sample. `tools/papa/coarse.ts` does this once and ships the result.

**Repeated things** (`SceneBuilder.repeat`, `street.ts`). Parked cars, stoops, fire escapes and hydrants are one shape each, drawn many times in one call.

**New York fronts** (`fronts.ts`, `tools/papa/fronts.py`). Every window, door, shop and cornice in the city is a piece of one painted sheet, so a whole block of fronts is one draw. A second, half-size sheet holds only what gives off light. The fronts, the kerb and the buildings each draw from their own random sequence, so redressing one never moves another.

**Trees** (`groves.js`). Grown mesh, then a coarser mesh, then a card photographed from that same tree. Distances scale with the lens.

## What each part buys, and what it costs

![Without the painted layer, and with it](../evidence/papa/layer-off-on-lane.jpg)

*Same camera and moment. Left: engine finish. Right: with the painted layer. Mortar, kiln colour, silt for gravel, and the paving's wear.*

The numbers are in [EVALUATION.md](EVALUATION.md). In short: on a software renderer the layer is not slower than the plain finish, and no single part's cost or saving stands clear of the noise.
**The cost on a real graphics card is unknown.** The perceptual benefit has been judged by eye from matched pictures and not by a study.

## The horizon

The sunset setting in `environment.ts` warms the underside of the clouds toward the sun. The first and last bands of trees in `horizon.js` share one generated texture. They represent distant shelter belts beyond the playable fields. The flock uses one mesh, with wingbeats calculated in the vertex shader. The bonfire uses the existing flame sheets and particle pool.

The cab scene has one cloud of snow points wrapped around the viewer in world space. Calmer motion hides the snow and pauses the flock. Use `&off=horizon,sparrows` in the village or `&off=snow` in the city for comparison. The timings above predate these additions.

| Karwal, on the way to the first gate | New York, the first fare |
|---|---|
| ![Strings of bulbs over the children in the lane](../evidence/papa/first-gate.jpg) | ![The cab at night in a flurry of snow](../evidence/papa/winter-cab.jpg) |
| Low graphics, `?papa=1.1&q=low` | High graphics, `?papa=6&q=high` |
