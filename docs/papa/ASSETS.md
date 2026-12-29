# Where everything came from

Nothing was bought, and no model, texture, sound, tune, line or picture was taken from another game, film or library. Checked 28 December 2026.

| Asset | Made by | Rights |
|---|---|---|
| 41 villagers and Papa already in the game | `tools/sculpt/` (signed-distance sculpting in Python), before this branch | This project |
| 19 new people: Papa as a boy, a young man and a cab driver; Deepo as a girl, a woman and an elder; Bebe, Bapu, his son, Master ji and the rest | `tools/sculpt/karwal_cast.py`, same method, finished by `fine.py`. `papa-elder.glb` is the same Papa in that finish, used only in Karwal. The Cove's own file is unchanged | This project. **Sculpted from written descriptions of invented characters, not from any photograph** |
| Turbans | Pleated cloth built wrap by wrap in `packages/papa-art/dastar.js` | This project |
| The cab, moving cars, wheels, the cab's inside and its driver: `prop/cab-*.glb`, `prop/sedan-*.glb`, `prop/car-wheel.glb` | `tools/sculpt/city_props.py`. A saloon of the period with no maker, badge or real cab company | This project |
| Trees, crops, bicycle, bonfire, sparrows, bat, dhol, everything in the fair and the city, parked cars, fire escapes and snow included | Geometry in code (`groves.js`, `fields.js`, `karwal-views.ts`, `props.ts`, `fair.ts`, `city.ts`, `street.ts`) | This project |
| Surface textures | Generated in code | This project |
| 27 album pictures, `public/memories/` | Staged in the game by `tools/papa/memories.mjs`, painted by `tools/papa/paint.c` | This project |
| Coarser versions of people and creatures, `public/models/far/` | Made from the models by `tools/papa/coarse.ts`. The models themselves are unchanged | This project |
| New York house fronts, `tex/front.webp`, `front-l.webp` | Drawn by `tools/papa/fronts.py`. The shops are kinds of shop, not real businesses. Lettering set in Poppins and Gelasio, both under the SIL Open Font Licence | This project |
| `tex/brick-pale.webp` | This project's own brick texture with its colour taken out | This project |
| What stands outside the houses: motorbikes, tractors, trolleys, cots, buffalo, fodder cutters, washing, dishes, small fires | Geometry in code, `packages/world/karwal/lived.ts`. Invented, with no maker's name | This project |
| Portraits | Rendered from the models by `tools/preview/sheet.mjs` | This project |
| Sound effects, ambience, the tubewell and the flour mill | Synthesised when heard, `packages/engine/audio/karwal.ts`. **No recording was made in Karwal** | This project |
| Music: `karwal`, `lohri`, `mela`, `memory`, `city`, `last`, `home` | Written as note grids in `karwal-scores.ts`. The tune is new. It is not a folk song and is not presented as one | This project |
| Dialogue, Punjabi and English | Written for this game. **Not yet read by a native speaker from Majha.** That review should happen before release | This project |
| Village lanes and canal | OpenStreetMap | ODbL 1.0. Credit shown in the game's settings and in `KARWAL_GEODATA.md` |
| Village footprints and heights | Google Open Buildings 2.5D Temporal | CC BY 4.0. Credited in the same places |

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
