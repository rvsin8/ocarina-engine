# Startup reliability audit — Dec 25, 2026

Base `361bd3f31f8e41d275b66f8fd25b8f22714a30a9`.
The public production build was seen in a cloud browser showing the title and
an indefinite Loading label; input and later page evaluation timed out. No
scene rendered in that observation and it does **not** identify the root cause
of the cloud browser stall.

## Concrete source defects

- Required static prop rejection used a Promise.all without a handled
  rejection in WorldRenderer, leaving readiness false. Actor preload
  discarded rejected results. Invisible required geometry is not a success.
- The old readiness callback used only game identity / scene version, so
  a previous quality rebuild of the same scene could unlock a replacement.
  Retired world prop callbacks could also append meshes after disposal.
- Desktop Auto started high, including synchronous PMREM reflection generation
  and postprocessing; adaptation only started after the game was both in
  play and ready. A slow machine therefore could not reduce startup work.
- There was no deadline or actionable failure state for a pending required
  asset, first rendered frames, or physics initialization.

The change starts Auto at Low, leaves explicit graphics preferences available,
skips the synchronous reflection bake in Low/Probe, and doesn't spend GPU
draws on a scene whose required models have not loaded. Low is 0.85 DPR and
1024 shadow-map size versus High at 1.5 DPR and 3072. These constants describe
work settings, not measured speedups. Auto may then advance one step after
five sustained seconds of responsive gameplay; sustained slow frames cap
future promotions, avoiding repeated oscillation. A suspended-tab gap is
not treated as a performance measurement.

A generation-scoped warmup gate now distinguishes required models, first
rendered frames, ready, and failure. A failure leaves the scene unready with a
retry and Low-graphics retry. The asset deadline is 90 s, first-frame deadline
30 s, simulation initialization deadline 60 s. A synchronous GPU or browser
stall cannot be preempted by JavaScript; these deadlines apply once the browser
can execute callbacks. The loading text counts settled asset requests (not
a guaranteed percentage of the entire scene). Static and actor model failures
are named explicitly. No gameplay rules, collisions, saves or art assets change.

## Reproduce

```sh
npm ci --no-audit --no-fund
npm run typecheck
npm test
npm run build
# With a working local Chromium/WebGL runtime:
npm run test:browser
node tools/preview/karwal-captures.mjs
```

The initial village has 48 distinct required GLB files
(15,609,384 bytes in the repository). The asset audit found no absent
required file in five default scene states; the regression suite checks both
ordinary and reunion states. This establishes local presence, not remote
request success.

Locked dependency install (112 packages) took 31 minutes on this host.
Baseline pinned suite: 90/90. Candidate pinned Vitest 5.1.2 checks:
99/99, including stale load refusal, failure and timeout, retirement,
model name, graphics budget, no PMREM in low mode, and required asset audit.
Pinned typecheck and Next.js 16.5.3 static export passed. The build produced
66 GLB files and 12 JavaScript chunks (29 MB total). A production WebGL
playtest and same-device frame-time comparison are still required. The
browser binary is missing from this host and the distinct cloud Chrome
cannot reach its loopback server. This is a review branch, not a confirmed
deployment fix.

Final repeated locked validation completed at 17:08 ET: typecheck exit 0,
99/99 across 11 files (16.01 s), static build exit 0. The identical exact
baseline also built with the same locked dependencies copied inside its
checkout. A prior attempt using a node_modules symlink outside the Turbopack
root failed hermetic package resolution; that was a local setup artifact,
not a project build defect.
