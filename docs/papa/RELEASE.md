# PAPA release checks

[Play](https://ocarina-engine.vercel.app/) · [Eight photographs](https://ocarina-engine.vercel.app/?photos) · [GitHub checks](https://github.com/rvsin8/ocarina-engine/actions/workflows/papa-checks.yml)

A release must pass all ten checks on the same revision. A failed or missing suite leaves its check open. The table measures reproducible behavior. It cannot assign a score to how a player feels about the ending.

| # | A passing result | Evidence |
|---|---|---|
| 1 | A clean install typechecks, passes the full unit suite and exports the static site. The original scenes, actors and assets pass the preservation checks. | Simulation job, browser builds and `preserve.test.ts` |
| 2 | Three players with different priorities finish the campaign with their expected choices. Interrupted decisions, fares and directions pass their regressions. | `papa-campaign` and `papa-guidance` unit tests |
| 3 | Cold saves collected at each non-gate beat and at intervals between beats reach the next beat. The gate puzzle in the Longhouse memory responds to a controller and closes its gate on release. | `papa-softlock`, `gate` unit and browser tests |
| 4 | A recorded journey visits Chapters 1 through 8 in order and returns to Karwal. Replaying those inputs in Chromium produces the same ending as Node. | `replay` |
| 5 | A damaged slot stays protected. A second tab cannot silently replace a newer save in the tested conflict. A denied write can be retried. Erasing one journey leaves another's photos intact. | `journeys`, `recovery` and save unit tests |
| 6 | The title, Punjabi and English dialogue, walking, pause, keyboard focus, save and resume work in the built page. | `papa` |
| 7 | Three simultaneous touches can move, turn and hold an action. Releasing stops movement. Portrait and landscape controls stay clear of the cab meter and route, and the fifth dialogue answer can be selected. | `phone`, `cab` and `journeys` |
| 8 | Each of the 27 album images is a 1200 × 800 print with visible detail. The eight-page reader shows the full photographs without a game canvas. Speech leaves the picture to the actors in the scene. A WebGL failure offers the reader. The whole canal illustration stays clear of the title and controls after rotation. Short-screen menus keep their exit buttons in reach. Enlarging a journey photograph and returning to play preserves the pause flow. | `album`, `presentation` and `papa-art` |
| 9 | All 12 painted campaign scene variants mount the painted layer at low and high quality. The bicycle handoff and five-rupee shot show daylight on the game canvas at both settings. The fair remains visible after the test injects invalid pixels into the HDR buffer. Checks also cover shaders, groves, the jhula, the river and the cab lights. Unit tests check the first-tick cast, feet, woven mats, Deepo’s braid, the telephone grip, camera sightlines, reduced motion and resource lifetimes. | `art`, `render-lifecycle`, `title-warmup`, `papa-light`, `papa-art`, `papa-rig` and `papa-presentation` |
| 10 | The winter tale retains movement, speech, fighting, doors, retry, the ending and sound. | `story talk combat duel doors ends audio`, `playthrough.test.ts` |

## Reproduce

Use Node 24 from the repository root. The browser tests create fresh contexts. No existing player's progress is needed.

```sh
npm ci
npm run typecheck
npm test
npm run build
npx playwright install --with-deps --only-shell chromium
JOBS=1 npm run test:browser
```

To check a single change, append suite names, for example `npm run test:browser -- journeys recovery`. The full run includes 17 suites. The workflow runs groups in parallel and retains screenshots in its artifacts for five days. Local screenshots go to `tests/browser/output/`.

The recovery test keeps a paused game open while a second tab writes a later checkpoint through the production save code. Run `PAPA_TWO_RENDERERS=1 npm run test:browser -- recovery` to drive the second tab through the 3D title and pause menu as well. This stress test uses two simultaneous WebGL contexts.

## Reading the evidence

The input recording checks game state and skips real-time drawing between inputs. Several interaction tests use the cheaper probe renderer. The artwork test explicitly uses low and high. Chromium uses software rendering, emulated touch and a virtual gamepad. These tests cannot establish frame rate, battery use or stability on a physical iPhone. A full hardware check should include device rotation, backgrounding and resuming Safari, a cold reload after a save, and the busiest part of the fair.

The [earlier evaluation](EVALUATION.md) preserves its original measurements separately.
