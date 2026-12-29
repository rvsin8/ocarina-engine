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

**The same material in the next chapter** (`extend` in `shade.js`). three.js keeps every program a material has used, but only one table of what they read. After the canal, walls in Chapters 5, 7 and 8 looked for their brick in a table that never had it and were drawn bare. Each new place now writes into every table the material has. This affected anyone who played straight through, and never showed when a chapter was opened by itself.

**Ground people have walked on** (`ground.js`). When a place opens, every upright face that stands on the ground is drawn into a small map, and each cell is given its distance `d` to the nearest one. The earth shader reads it to darken and dirty the strip along a wall, `1 - .34 exp(-d / 7.5)` at the foot and a softer band out to about a metre, and to let straw gather there. Grit, stones and straw come from one tile painted at start-up; the same tile, read wide and blurred, gives clods and packed patches. It replaces noise the ground used to work out for each pixel. The stock shader also read grass, sand and rock everywhere and then gave them no weight on bare earth; they are read only where they show. Village scenes come out cheaper than before the detail was added.

**Which way a wall faces** (`findFace` in `masonry.js`). Brick is laid from the world position along the wall, so the wall's direction has to be exact. It was taken from neighbouring pixels, whose rounding error is multiplied by the distance from the origin. Three hundred metres out, close brick broke up into speckle. The shape's own normal is used now wherever the two agree.

**Conversations** (`coverage.ts`). While someone speaks in Karwal the picture leaves the player's camera and frames the speaker: over the listener's shoulder first, then closer, always from the same side of the two of them. Ten to twelve positions are tried in order. One is refused if a wall, an animal, a vehicle or another head is in the way, and if none is clear the player's own camera stays. The simulated camera runs on underneath, so steering, saves and recorded replays are the same with it or without. `?nofilm` turns it off. "Calmer camera" removes its slow drift.

**A lamp that lights** (`LightPool`). The lantern in someone's hand takes one of the scene's pooled lights along, so the number of lights, and the cost of a pixel, does not change.

## Shape and motion

**Dastar** (`dastar.js`). Seven wraps, each low over one ear and high over the other, alternating, so they cross at the brow and the nape. Only the part of each wrap that shows is modelled. One mesh serves eleven characters, two of them boys, scaled from the head joint and the eyelid joint.

**Faces without new assets** (`face.ts`). Every head was sculpted to the same proportions, so brows, mouth and jaw can be found from two joints. The vertex shader moves them before skinning. A mood is four numbers: brow height, brow slant, mouth corners, resting lids. No morph target is stored, so a new villager gets all seven moods for nothing.

**A finer finish for Karwal's people** (`tools/sculpt/fine.py`). Same sculptor, skeleton and texture size as the original cast, spent differently. Each part gets its share of the texture sheet by how closely it is looked at: a face now has about twice the texels across that it had, taken from hems and hidden skin. A triangle buried more than 12 mm inside another garment is left out of the model, which removes 2,600 to 8,200 per person and keeps the total near what it was. Cloth is displaced by pleats below the waist, pulls from the armpit and gathers at elbow and wrist, and the same height darkens the folds in the texture. Trousers are cut to stay inside a kurta, and what is worn under a jacket stays under it.

**How other people take light** (`people` in `skin.js`). The sculptor gives skin, hair, cloth and eyes different roughness, so one texture read tells them apart. An earlier version cleaned gold flecks out of black hair by looking at nearby texels. On the sheet a face can lie beside hair, and faces were left with dark smudges. It now touches hair only.

**Long clothes** (`drape` in `rig.ts`). Four panels turn with the thighs. They used to go 72% as far as the leg behind them, and the leg came through the cloth on every stride. They now go 95 to 97%.

**Breath and hands** (`apply` in `rig.ts`). Breathing, a slow shift of weight and a hand that moves while someone speaks are laid over whatever the clip is doing. The simulation never sees them.

**People at a distance** (`detail.js`, `covered.js`). Coarser versions are extra index ranges over the same vertices. Skinning, texture and tone do not change when one takes over. Nobody outside the view is drawn, and nobody outside the sun's box casts a shadow.

The reducer minimises error in outline, texture position and surface direction together, so clothing keeps its panels. Every body also has a hidden surface under its clothes. A triangle counts as covered when a ray along its normal, and four more leaning about 42° from it, all meet the *back* of another surface within 8% of the figure's height. Meeting a front face is only an arm beside a chest. The two coarsest versions drop a triangle when all three of its corners touch nothing but covered triangles. Reducing first and dropping second matters: the other way round leaves ragged edges, and wrong surface was 8.9% instead of 0.9% on a 20-person sample. `tools/papa/coarse.ts` does this once and ships the result.

**Repeated things** (`SceneBuilder.repeat`, `street.ts`). Parked cars, stoops, fire escapes and hydrants are one shape each, drawn many times in one call. The cab, the cars that move, their wheels and the inside of the cab are sculpted (`tools/sculpt/city_props.py`), with paint kept as its own piece so one body can be any colour.

**New York fronts** (`fronts.ts`, `tools/papa/fronts.py`). Every window, door, shop and cornice in the city is a piece of one painted sheet, so a whole block of fronts is one draw. A second, half-size sheet holds only what gives off light. The fronts, the kerb and the buildings each draw from their own random sequence, so redressing one never moves another.

**Trees** (`groves.js`). Grown mesh, then a coarser mesh, then a card photographed from that same tree. Distances scale with the lens.

## What each part buys, and what it costs

![Without the painted layer, and with it](../evidence/papa/layer-off-on-lane.jpg)

*Same camera and moment. Left: engine finish. Right: with the painted layer. Mortar, kiln colour, silt for gravel, and the paving's wear.*

The numbers are in [EVALUATION.md](EVALUATION.md). In short: on a software renderer the layer is not slower than the plain finish, and no single part's cost or saving stands clear of the noise.
**The cost on a real graphics card is unknown.** The perceptual benefit has been judged by eye from matched pictures and not by a study.
