# Where everything came from

Nothing was bought, and no model, texture, sound, tune, line or picture was taken from another game, film or library. The entries below cover the original build and the Last Light visual pass.

| Asset | Made by | Rights |
|---|---|---|
| Earlier rooftop study, `public/karwal.webp` | Generated for Papa with OpenAI image generation and encoded as WebP. See the [rooftop study](../evidence/papa/rooftop.jpg). | Generated for this project |
| 41 villagers and Papa already in the game | `tools/sculpt/` (signed-distance sculpting in Python), before this branch | This project |
| 19 new people: Papa as a boy, a young man and a cab driver; Deepo as a girl, a woman and an elder; Bebe, Bapu, his son, Master ji and the rest | `tools/sculpt/karwal_cast.py`, same method | This project. **Sculpted from written descriptions of invented characters, not from any photograph** |
| 27 models for the family, children, neighbours, wrestlers and five fares | `tools/sculpt/family.py` builds on the original `cast.py` and `karwal_cast.py` recipes. The new head shapes, eyelids, lips, knit patterns and winter clothes use the original skeletons. | This project |
| Cab upholstery, condensation, knitted bundle, note, iron bridge and water | Original meshes and shaders in `upholstery.ts`, `cabin.ts`, `waterfront.ts` and `river.js`. The waterfront is fictional. | This project |
| Studio print beside the canal gate | `tools/preview/children.ts` poses the childhood models and tones the print. The grain and crease are generated. No personal photograph is used. | This project |
| Lantern, brass lid, blue ticket, scratched bird, sweet dishes, courtyard fittings, fair stalls and New York lodging | Procedural meshes in `karwal-views.ts`, `threshold.ts`, `frontage.ts`, `pandal.ts` and `lodging.ts` | This project |
| Hand pump, copper pot, wooden spade and irrigation channel | Built in `pump.ts`, `pumping.ts`, `digging.ts` and `irrigation.ts`. The wrists and ankles are posed by `contact.ts`. | This project |
| Fields, ground haze, spectators and rooftop photographs | Procedural stem drawings, noise, cast poses and silver prints in `harvest.js`, `mist.js`, `spectators.js` and `tools/preview/prints.ts` | This project |
| Turbans | Pleated cloth built wrap by wrap in `packages/papa-art/dastar.js` | This project |
| Trees, crops, bicycle, taxi, bonfire, sparrows, bat, dhol, everything in the fair and the city, parked cars, fire escapes and snow included | Geometry in code (`groves.js`, `fields.js`, `karwal-views.ts`, `props.ts`, `fair.ts`, `city.ts`, `street.ts`) | This project |
| Surface textures | Generated in code | This project |
| 27 album pictures, `public/memories/` | Staged in the game by `tools/papa/memories.mjs`, painted by `tools/papa/paint.c` | This project |
| Canal cover and link preview | Adapted from the upper-left panel of the four village scenes supplied for the cover. See the illustration notes below. | Supplied artwork adapted with OpenAI image generation |
| Square Home Screen icon, 20 dialogue portraits, eight introductory illustrations | References came from this project’s character designs and staged game images. | AI-generated for this project |
| Title lettering, ink stroke, paper fibre, sparrow, lantern, controls and postmark | Typeset text, SVG and CSS in the web app | Project artwork and the fonts below |
| Clouds, lights, birds, snow, river reflections, woven mats, wheel and hanging cradles | Original geometry, materials and shaders in the renderer and world builders | This project |
| Coarser versions of people and creatures, `public/models/far/` | Made from the models by `tools/papa/coarse.ts`. The models themselves are unchanged | This project |
| New York house fronts, `tex/front.webp`, `front-l.webp` | Drawn by `tools/papa/fronts.py`. The shops are kinds of shop, not real businesses. Lettering set in Poppins and Gelasio, both under the SIL Open Font Licence | This project |
| `tex/brick-pale.webp` | This project's own brick texture with its colour taken out | This project |
| What stands outside the houses: motorbikes, tractors, trolleys, cots, buffalo, fodder cutters, washing, dishes, small fires | Geometry in code, `packages/world/karwal/lived.ts`. Invented, with no maker's name | This project |
| Original portrait set and fallback faces | Rendered from the models by `tools/preview/sheet.mjs` | This project |
| Sound effects, ambience, the tubewell and the flour mill | Synthesised when heard, `packages/engine/audio/karwal.ts`. **No recording was made in Karwal** | This project |
| Music: `karwal`, `lohri`, `mela`, `memory`, `city`, `last`, `home` | Written as note grids in `karwal-scores.ts`. The tune is new. It is not a folk song and is not presented as one | This project |
| Dialogue, Punjabi and English | Written for this game. **Not yet read by a native speaker from Majha.** That review should happen before release | This project |
| Village lanes and canal | OpenStreetMap | ODbL 1.0. Credit shown in the game's settings and in `KARWAL_GEODATA.md` |
| Village footprints and heights | Google Open Buildings 2.5D Temporal | CC BY 4.0. Credited in the same places |

The detailed fittings, clothes, crops and interiors are artistic interpretations. The geography credits apply to the original surveyed data. See [Rebuilding the family](LAST_LIGHT.md#rebuilding-the-family) for the model, portrait and reduced mesh steps.

## Illustration notes

The supplied panel shows a boy facing a red bridge where the canal winds through mustard fields. OpenAI image generation redrew that panel as a standalone illustration. The game uses `apps/web/public/paintings/canal.webp` in both orientations. The link preview, `papa.jpg`, pairs the same illustration with the game's Punjabi and English title. The square Home Screen icon keeps the earlier close-up of Papa at 180, 192 and 512 pixels.

The twenty miniatures in `portraits.webp` are matched to characters by `Portrait.tsx`. The reader draws the eight illustrated plates from two sheets, `summer.webp` and `winter.webp`. These miniatures, plates and the icon were created with OpenAI image generation and encoded for web delivery. No private family photographs were supplied to the image generator for these illustrations.

The 27 collectible prints still use the original staged game captures. Opening the illustrated reader leaves every saved journey untouched.

## Fonts

| Font | Use | Licence |
|---|---|---|
| Tiro Gurmukhi | Punjabi titles and speech | OFL 1.1 |
| Anek Gurmukhi | Punjabi interface and all campaign English | OFL 1.1 |
| Marcellus, Figtree | The original tale of the Hollow, unchanged | OFL 1.1 |

## Code

| Package | Licence |
|---|---|
| three, @react-three/fiber, react, next, zustand | MIT |
| @dimforge/rapier3d-compat | Apache 2.0 |
| postprocessing | Zlib |
| n8ao | CC0 1.0 |

The two Gurmukhi fonts are the only packages this branch adds.

## What was looked at and not used

Seven games named in the brief set the *kind* of thing a scene should do. They were not opened, decompiled, measured or copied for this work: no code, layout, name, line, sound or image from them is here.
