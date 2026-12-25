# Matched static geometry diagnostic (Dec 25, 2026)

This is a diagnostic from the actual authored meshes, **not a gameplay screenshot**.
The comparison uses original main `03757092deb5f2f3456553f5fa19acec8f068be5`,
the merged art tree at main `d9db28496bc96c21c86a6e4947af94443a5701e4`,
and the crop-polish candidate in this review branch.

In the first static comparison, the radial plaza floor, embroidered stage,
flat-roof homes, terracotta trim, charpai, and earthen vessels all appear
in the rendered mesh. The first mustard mesh, however, reads as mostly sparse
stalks when viewed from near ground level. The review change broadens leaves and
petals and tilts petals, with unchanged plant placements, vertex counts, and
triangle indices. It does not add GPU draw calls or topology (real frame-time
measurement remains outstanding). The original and changed blossom area sums
are 7.02 vs 40.97 square units projected to XY and 6.31 vs 38.45 to YZ. These
are summed absolute triangle projections, not the silhouette union or pixel
coverage.

## Reproduce

Use separate checkouts at each revision with the repository's locked JS
dependencies installed. Copy `tools/preview/export-karwal-static.ts` and
`tools/preview/karwal-static-blender.py` from this review into each checkout
(temporary files in older worktrees). From each repository root:

```sh
mkdir -p /tmp/karwal-static
# Replace LABEL with baseline, after, or polish, for the three revisions.
npx --no-install esbuild tools/preview/export-karwal-static.ts --bundle --platform=node --format=cjs --outfile=/tmp/karwal-static/export.cjs
node /tmp/karwal-static/export.cjs /tmp/karwal-static/LABEL
blender --background --factory-startup --threads 3 -P tools/preview/karwal-static-blender.py -- LABEL village /tmp/karwal-static/LABEL-village.json "$PWD/apps/web/public" /tmp/karwal-static/captures
blender --background --factory-startup --threads 3 -P tools/preview/karwal-static-blender.py -- LABEL field /tmp/karwal-static/LABEL-field.json "$PWD/apps/web/public" /tmp/karwal-static/captures
```

The export contains exact scene-builder batches, height/splat arrays, authored
sun direction, and mustard geometry/instances when present. The Blender
renderer (4.3.2, CPU Cycles, 16 samples, 960×540, no denoising) remaps the mesh
coordinate system, reads local texture maps, and approximates diffuse lighting
and terrain splat colors. It omits actors, most prop GLBs, trees, grass, water,
private portrait material and native rendering effects/UI. No gameplay
playtest or real frame-rate claim follows from these images. The known
limitations apply equally to both sides. JPEG bytes can vary by Blender build,
threading and platform; recorded checksums identify the supplied outputs,
not a requirement for bitwise identical reproduction on every device.

See `static-diagnostics-hashes.json` for output integrity. The test runner
used during this review is the locally available alternate Vitest 3.2.4;
the project-lock installation was still incomplete. Browser captures need
the actual production entry point and working WebGL browser, as described
in `tools/preview/karwal-captures.mjs`.

The full alternate-runner regression at the candidate completed with 90/90
tests passing across ten test files (34.55 s wall time reported by runner).
The new geometric guard checks both side projection axes while holding
vertex topology and blossom triangle count fixed.
