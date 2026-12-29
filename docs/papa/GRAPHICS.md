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
The painted layer never replaces an engine shader; it adds to it and can be taken off again, so each part can be measured alone (`&off=`).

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

## The rooftop and the horizon

The opening illustration lives in `public/karwal.webp`. The title, bilingual typography, menu and floating sparks are separate HTML elements. The browser stops drawing the covered 3D scene after warmup and returns to it for Journeys. The illustration is an interpretation of the story. The chapter opening uses the playable village.

The sunset setting in `environment.ts` warms the underside of the clouds toward the sun. The first and last bands of trees in `horizon.js` share one generated texture. They represent distant shelter belts beyond the playable fields. The flock uses one mesh, with wingbeats calculated in the vertex shader. The bonfire uses the existing flame sheets and particle pool.

The cab scene has one cloud of snow points wrapped around the viewer in world space. Calmer motion hides the snow and pauses the flock. Use `&off=horizon,sparrows` in the village or `&off=snow` in the city for comparison. The timings above predate these additions.

| Karwal, on the way to the first gate | New York, the first fare |
|---|---|
| ![Strings of bulbs over the children in the lane](../evidence/papa/first-gate.jpg) | ![The cab at night in a flurry of snow](../evidence/papa/winter-cab.jpg) |
| Low graphics, `?papa=1.1&q=low` | High graphics, `?papa=6&q=high` |
