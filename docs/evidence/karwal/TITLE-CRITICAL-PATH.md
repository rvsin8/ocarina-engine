# Title scene dependency budget — Dec 25, 2026

This follow-up depends on startup repair **PR #4**, commit
`3e7abe53dd2abf701234c0b1152b235138c5289b`. It does not replace it.

## Evidence

The title and playable village previously use the same warmup gate. The
actual demo's scene-builder static model requests and ActorViews preload
requests were independently enumerated from one real Game instance. The
union is:

| Required GLB dependency group | Distinct models | Local bytes |
| --- | ---: | ---: |
| Static backdrop | 9 | 855,036 |
| Additional actor/gear dependencies | 39 | 14,754,348 |
| Full playable village | 48 | 15,609,384 |

The union contains 144 embedded images (9,821,036 bytes). The preceding
startup repair therefore still placed all 48 models on the title's mandatory
load path, even though the player is not yet playing. These are exact local
counts, not measured network transfers or GPU frame times.

## Change

- The title and journey-slot menu now require the nine static models for
  warmup. After three qualifying static draw submissions, the same original
  actor views begin their normal cached asynchronous model loading. Nothing
  is removed from the authored scene; the cast can appear progressively
  while the title is interactive. A loading status announces the gathering
  cast without holding the curtain closed.
- A new playable journey still requires the entire original actor/prop union.
  Missing required models keep gameplay unready and surface a named failure.
  Switching from title to play triggers a new generation, even with the
  same simulation identity. Slot camera changes remain in menu mode.
- A retired play load cannot fail the replacement title; a page retry creates
  a new asset cache as before. No gameplay behavior, rules, collision,
  characters, scene assets or saves are changed.

This shortens the **mandatory title GLB dependency bytes** by 94.5%; it
does not remove those bytes from the game, guarantee faster wall-clock
startup, measure FPS, or make a claim about the prior cloud browser stall.
Textures, terrain/shader/JS costs, HTTP caching, decoding, and browser/runtime
performance are separate. The full playable load remains 48 GLBs.

## Reproduce

```sh
npm ci --no-audit --no-fund
npm run typecheck
npm test
npm run build
npx --no-install esbuild tools/title-asset-budget.ts --bundle --platform=node --format=cjs --outfile=/tmp/title-asset-budget.cjs
node /tmp/title-asset-budget.cjs
```

The three new integration tests instantiate the real Game and WorldRenderer
using stub GLTF models and stub draw submissions (no browser/GPU). They check
that only the actual static dependency set is requested before the first
three title frames, title/slot camera behavior, the exact full playable
dependency union, missing required actor refusal, generation cancellation,
and fresh retry. This is request/readiness correctness, **not screenshot
or frame-time evidence**.

Vercel preview of PR #4 remains protected by authentication, the local
Chromium executable is missing, and the documented browser shared-files mount
is not available in this execution host. Actual title-to-gameplay WebGL QA
remains outstanding; no production deployment or merge is initiated.

Final locked verification at 18:04 ET: TypeScript no-emit exit 0,
Vitest 5.1.2 102/102 across 12 files (19.00 s), Next.js 16.5.3 static
production export exit 0, budget CLI reproduced all six table counts
and image counts exactly. These are local build and stub-render tests,
not a played browser session.
