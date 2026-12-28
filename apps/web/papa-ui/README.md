# PAPA · The Last Light of Karwal

The Session 3 baseline was developed on `art/papa-session-3`, branched at `361bd3f31f8e41d275b66f8fd25b8f22714a30a9` in `rvsin8/ocarina-engine`. Only this directory and `packages/papa-art/` belong to this change. The game’s entry point, gameplay, dialogue scripts, saves, gate and dependency manifests are untouched.

## Run locally

With the repository’s existing Node workspace dependencies available, start the viewer from the repository root.

```sh
node apps/web/papa-ui/serve.mjs
```

Open <http://127.0.0.1:4177/> in a WebGL 2 desktop browser. Set `PORT` for a different loopback port. Restart the server after edits. The server bundles the preview in memory. For a private offline copy, run the following once with a new output filename, then open the HTML file in a browser.

```sh
node apps/web/papa-ui/serve.mjs --offline /tmp/Papa.html
```

The offline file embeds the project’s compiled game, models, textures, portraits and fonts. Keep it private. No network connection or Next startup is needed. Open `review.html` beside `evidence/` for the still-image comparisons.

| Control | Result |
| --- | --- |
| Enter, arrows, Tab and Escape | Choose, move focus or return. Escape on the HUD opens the journal. |
| V | Cycle courtyard, canal and reunion. Each view reloads a fresh in-memory game. |
| B | Toggle the stock renderer at the current stop. The stock pass hides the preview UI. |
| T and P | Return to the courtyard title or toggle Papa’s portrait. |
| M, J and I | Open map, journal or inventory from the HUD. |
| WASD and E | Leave the scenic camera for ordinary movement and interaction. Let the existing opening shot finish. |
| Touch | Drag the movement stick and swipe the right-hand area to look. Movement and action buttons accept separate pointers. |
| Controller | D-pad or left stick for menu focus, A to choose, B to return. Left stick moves Papa and right stick turns the camera during play. Start opens the journal. |

Add `?quality=low` to reduce internal resolution, foliage, detail and shadow cost. `?view=field&clean` frames the canal. `?view=festival&clean` shows the reunion. `?screen=dialogue` previews the host’s first line. `?fixed` pauses the animation loop for inspection. Use `papa.show('map')`, `papa.frame(1/60)`, `papa.info()` or `await papa.profile(60)` in the console on a fixed page.

## Scope

The preview instantiates the repository’s Game, WorldRenderer, collision world, actors, assets and scenes. The canal uses an inspection spawn in a local copy of the field descriptor. The reunion uses the existing festival spawn and won state on a fresh in-memory journey. No saved game is read or written. The album shows a portrait of the current session and two empty print spaces. Slot selection returns to the preview. Inventory is read-only. The illustrated map highlights regions, without a precise location tracker. Dialogue labels and options come from the existing dialogue runner.

The art pass attaches original geometry to Papa’s head and chest. It adds variegated cloth, a handmade mustard atlas, instanced plants with near and far meshes, layered hills, short flights of birds, dust, fireflies, garlands, folded embroidery on the existing charpai, and instanced diya bowls with local glow. Sky and water colors work with the existing reflection shader. Stone and wall shaders vary roughness and wear. The portrait and title have an optional depth-aware lens on supported high quality devices. Walking uses the game camera. The preview disposes its decoration before the engine replaces a scene. Once the next outdoor scene reports ready, it mounts that scene’s decoration. The V key still loads an independent inspection stop.

## Session 1 handoff

The separate `Papa-Opt-In.patch` is an **unapplied** development hook for the 3D layer only. First review or bring in both Session 3 directories. Run `git apply --check /path/to/Papa-Opt-In.patch` against the intended integration checkout. If accepted, apply there and open the development game with `?papaArt`. Without that flag the renderer does not mount the art. It disposes the attachment before scene and quality rebuilds. Recheck the diff if the renderer changed after the base SHA. The patch passed a dry run and development and production esbuild checks in memory. Full Next integration remains untested.

The game keeps its own camera and overlays. To adopt UI separately, mount `mountUI` on an empty overlay, feed `readState(game, slotSummaries)`, handle its action events in the host, and call `destroy()` on teardown. Choose one menu input owner. Load the scoped interface CSS and fonts. The preview’s body grade, lens and inspection poses are optional. Keep the main game’s save authority and scene transitions in the host.

## Canal crossing review

The opt-in viewer dresses the existing bridge deck with one instanced batch of brick rings, spandrels and coping. It uses one 128 × 128 cutout for broadleaf color and shadows. The low preset removes every third leaf card above the existing crown cores. The elder’s head-weighted roughness adjustment is scoped to his rig and keeps the existing hit and fade shaders.

To compare this revision with its baseline, start each checkout’s viewer on a different port. Open the same path on each, such as `/?fixed&clean&view=field&quality=low`. Compare the reported camera, tick, player position and internal canvas dimensions before profiling. For a crossing from the south bank, use `/?view=field&screen=hud&quality=low&x=-11&z=-654&yaw=-0.25` and walk forward.

## Session 3 baseline measurements

The 19 JPEGs are unretouched browser captures, converted at original viewport dimensions. The canal and reunion pairs use the same eye, player pose, tick 7, view and quality per pair. Both use the preview camera with UI hidden. The base side renders through the original WorldRenderer. Preview high starts from the same non-postprocessed engine preset on both sides, with 1536 shadow size, antialiasing and 1× device scale. Low uses 512 shadow size, 0.66× and no antialiasing. These are preview presets.

| Canal view | Buffer | Median ms | p95 ms | Draw calls | Triangles | Web process RSS MiB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Original | 1920 × 1080 | 1541.5 | 1644 | 342 | 847,585 | 1072.2 |
| Art | 1920 × 1080 | 1557.5 | 1625 | 379 | 900,631 | 1091.2 |
| Art low | 1267 × 712 | 223.5 | 240 | 297 | 746,540 | 1147.6 |

The **60 fps target was missed**. These sequential Linux WebKitGTK 2.54.3 runs used software WebGL 2 on a virtual display. The browser exposed a masked Apple GPU string. Each run had two warm-up draws and ten timed draws at the canal with a fixed simulation and advancing art clock. A one-pixel readback waits for rendering. Timings include that synchronization and exclude CSS composition, loading and presentation. RSS is process-wide sampled memory. GPU bytes and JS heap were unavailable. See `evidence/measurements.json` for sorted samples and geometry and texture counts. The ten-sample p95 is the maximum. Small differences cannot establish performance on hardware.

I inspected 1920 × 1080 and 2560 × 1080 views and moved the camera to clear a doorway and a partially obscuring rock. The left edge retains foreground rock and foliage. The reunion has a dense crowd and over two million rendered triangles. Asset and shader checks passed. A WebKit keyboard run verified focus, album, journal, map, inventory, increased subtitles, reduced motion and player movement after the opening shot. Controller navigation was checked using simulated inputs. A physical pad, extended play, performance on a real GPU and all dialogue branches remain unverified. This is a stylized art pass on the existing models.

To repeat captures with the project’s Playwright and an installed Chromium browser, start the viewer, then run the command below. The evidence here was collected with native WebKitGTK because the installed Chromium launcher lacked a working engine. This alternate runner has been syntax-checked. Use `HEADED=1` for a desktop benchmark and confirm the actual GPU in the result.

```sh
FRAMES=60 node apps/web/papa-ui/capture.mjs /tmp/papa-captures
```

### Mobile controls

On touch devices the preview selects Low quality by default; use `?quality=high` to opt in. Start the journey and use the left joystick to walk, drag the right side of the view to turn, and tap Interact, Attack, Guard or Item. Menu opens the journal. Next view switches between the three review stops. Controls release on cancellation, focus loss or menu changes. Keyboard controls remain available.
