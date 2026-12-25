# Karwal-inspired visual direction

This pass gives the fictional reunion festival a personal visual language inspired by Punjabi village life and family gatherings. It is **not** a geographically or historically exact reconstruction of Karwal. The coast, story, cast, and quest geography of Lantern Cove remain fictional. No real names, source photos, franchise assets, or newly sourced music are used.

## What changed

- **Village houses:** six homes use lower flat roofs, terracotta parapets and low brick relief, painted cornices, shutter trim and arch motifs rather than alpine-style gables. The existing ground footprints, door locations and flower/ivy random sequence are retained. The roof collision matches the revised slab. No route or quest logic changes.
- **Festival court:** a 16-point original geometric inlay sits in the Great Lantern's existing tiled platform. Separate embroidered-style textile panels dress the stage and frame the portrait in the Long House. The patterns are original coloured geometry, not copied art.
- **Domestic detail:** a woven charpai and clay vessels sit near the home courtyard. The charpai has one low, narrow collider; its individual legs and weave are decorative.
- **Amber Downs:** three considered plots on the southern approach have deterministic rows of an original two-stalk mustard plant mesh, with bare earthen plot interiors and retained travel-space clearance. Crop placement does not advance the scene RNG or add collision. Terrain heights and collision triangles are not changed by the separate visual splat painting.
- **Title:** a restrained original stitch ornament and a homecoming caption connect the menu to the new design language without renaming the game or altering its controls.

## Reproduce and verify

```sh
npm ci
npm run typecheck
npm test
npm run build
CHROMIUM_PATH=/usr/bin/chromium CAPTURE_DIR=/tmp/karwal-captures node tools/preview/karwal-captures.mjs
```

Omit `CHROMIUM_PATH` to use an installed Playwright browser. The capture harness opens the built game through its actual application entry point; it uses the documented debug camera to freeze identical viewpoints for comparison. It does not replace or edit game models. Captures include the plaza, home courtyard, stage, field approach and Long House. It records scene ID, render readiness, quality, draw calls and triangle counts, and exits nonzero on captured console errors. Default quality is medium; `CAPTURE_QUALITY=low` is available for slower software rendering. These are controlled screenshots, **not** an estimate of physical-device frame rate.

## Scope and current validation

Independent pure-geometry preflight passed in Node 24.24.0 during development: finite attribute/index arrays, upward plaza-floor normals, 448 inlay triangles, 5,628 architecture-art triangles for a representative house, unchanged 20 low-footprint collider-coordinate records, unchanged placement RNG, bounded plot placement, and a 222-vertex original crop mesh. This preflight was not a complete app build or browser playthrough; the committed Vitest tests are the portable checks. Full-suite, production build, and visual capture evidence will be recorded separately when available.

The existing complete quest bot body was also compiled and run independently against both the pinned baseline (`03757092`) and this art pass using Rapier's executable CJS package, with strict assertions for the original test. Both completed and the milestone trace was byte-identical. This establishes one matched headless route regression, not complete browser or physical-device validation. The Chromium wrapper in the current runner has no browser binary; a real render capture remains pending.

The game is intended to preserve the existing hero and companions, narrative, controls, saves and original maps. This pass does not claim literal Zelda graphics, historical accuracy, native-device performance, or commercial quality. Next steps: inspect before/after captures, fix any clipping or shader defects, and then improve focused route vistas rather than adding arbitrary map area.
