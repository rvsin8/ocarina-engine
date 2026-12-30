# Earlier evaluation of the first eight-chapter build

See [Release checks](RELEASE.md) for current coverage and how to reproduce it. The numbers below belong to the earlier build.

Base `ac503cc4f95a30f3bdb370f87689a63d410448c1`. Everything below ran on 28 December 2026 in a cloud workspace with 2 × Intel(R) Xeon(R) Processor @ 2.30GHz, no GPU, SwiftShader.
**No phone, no graphics card and no human player has been part of any of it.**

## Results

| Check | Result |
|---|---|
| Unit, preservation and campaign tests | 169 of 169 |
| Original game against a manifest taken at the base commit: scenes, spawns, actors, chests, flags, bosses, lines, colliders | Nothing missing, and no original public asset changed |
| Whole campaign, new journey to the reunion, by three bots who choose differently | All three finish, with stick and buttons only |
| Saves taken at every beat, and every 800 ticks of a full run, then reloaded cold | All continue |
| 58,015 recorded inputs, played in Node and then in the production build in Chromium | Same ending |
| Browser: title, walking, talking, saving, reloading, fighting, doors, sound, the canal gate, campaign, phone | All pass |
| Phone layout, emulated: walk, look and press with three fingers at once; both ways up; target sizes; nothing cut off | Pass |
| Painted layer mounts in all 12 campaign places, at low and high | Pass |
| Twice through seven scene changes, textures held at the end of each round | 100 and 100 |

The first bot's run is about 48 minutes of game time. A person who reads and looks around will take longer.

## Faults found by looking, and fixed

| Fault | How it showed | Fix |
|---|---|---|
| In Chapter 8 the view stayed at the gate while the son searched the field | Bots passed it, because they steer by map. A frame from a recorded run did not | The view returns to the player at every beat. The campaign test now fails if the player is off screen or hidden |
| The painted layer crashed on load in every Karwal scene and fell back quietly | No trees in the album pictures | Fixed, and a browser test now fails on the fallback |
| 270 m of the surveyed canal road lay under water | Comparing the built village with the survey | The canal is no wider than the road allows |
| Far houses and ground glowed white at low quality | Frames at low beside high | The haze colour was being converted twice |
| Courtyard walls could hide Papa | Same recorded run | A hole opens in a wall that stands in the way |
| Each scene change kept about 35 small textures | Counting them over two rounds | Freed with the characters |
| Chapters kept old villages in memory | Measuring memory across chapters | See Memory below |
| A cab could be held nose to nose with traffic for good | The bot, once cars were parked along the kerb | Blocked traffic waits a moment, then pulls round. A graze no longer stops the cab |
| Nothing said how to walk or look | Reading the first minute as a newcomer | One line, only until it has been done. After 70 seconds with no progress, a line offers the sparrow |
| Papa's shins showed through his trousers, and the son's shirt through his coat, from a few metres away | The filmed run of Chapter 8 | See People at a distance below |
| Papa's dastar was drawn with 85 of its 1,544 triangles from ten steps away | A second look at the same film. Still pictures missed it, because they were taken before the reduction had run | Dastar, beard and shawl are never reduced, and a test holds that |
| The second line of a note vanished against pale haze | The filmed run of Chapter 7 | Notes stand on a soft dark ground |
| New York was bare brick with square holes for windows, and its park was in full green leaf in January | Looking at the cab chapter on its own | Painted windows, doors and eight kinds of shop on proper storeys; bare plane trees and snow |
| In Chapter 1 the children slowed to a crawl whenever the player got ahead of them. Three of the first five minutes were spent waiting at gates | Stills of the opening, then `tools/papa/pacing.ts`, which counts time spent standing still | They run, wait for someone behind and hurry after someone ahead. Standing still over the whole campaign fell from 281 seconds to 91. A test holds it |
| The lanes were empty on Lohri night, and strings of bulbs hung from nothing | The same stills | Motorbikes, tractors, cots, buffalo, washing and small fires, set only between a wall and its lane. The bulbs have poles |
| Cab directions over the meter, notes over pictures, one note stacked three deep, a technical line in Chapter 3 | A contact sheet of the filmed run | Fixed |
| Tab closed the pause letter instead of moving through it | Browser test | Fixed |
| "Calmer camera" changed only the pages | Reading the code | It now stops shake and keeps the horizon level, and follows the device's reduced-motion setting |

## Frame cost: a synthetic benchmark

960×540, 13 frames each, median, read back so the clock covers the drawing. This is Chromium's software renderer on two processor cores. **It ranks costs against each other. It does not predict a frame rate on any device.**

| Scene | Low | Medium | High | Triangles, low to high | Draw calls, high |
|---|---|---|---|---|---|
| `k-lohri` | 403 ms | 431 ms | 458 ms | 135,540 to 148,246 | 221 |
| `k-then` | 307 ms | 405 ms | 450 ms | 48,427 to 97,330 | 107 |
| `k-return` | 377 ms | 400 ms | 436 ms | 110,561 to 169,529 | 258 |
| `k-mela` | 438 ms | 448 ms | 457 ms | 120,977 to 175,814 | 128 |
| `k-cab` | 199 ms | 367 ms | 391 ms | 99,798 to 102,931 | 253 |
| `k-last` | 299 ms | 468 ms | 535 ms | 72,371 to 163,138 | 106 |

One thing left out at a time, at high quality. These were taken before the lanes were dressed, so the `k-return` counts are lower than above:

| Scene | Left out | Median | Triangles | Draw calls |
|---|---|---|---|---|
| `k-return` | nothing | 432 ms | 149,070 | 241 |
| `k-return` | the whole painted layer | 476 ms | 201,040 | 239 |
| `k-return` | groves | 429 ms | 150,796 | 244 |
| `k-return` | crops | 438 ms | 149,070 | 241 |
| `k-return` | masonry | 438 ms | 149,070 | 241 |
| `k-return` | dastar | 433 ms | 149,070 | 241 |
| `k-return` | cut | 433 ms | 149,070 | 241 |
| `k-return` | detail | 444 ms | 204,828 | 241 |
| `k-last` | nothing | 577 ms | 152,988 | 104 |
| `k-last` | the whole painted layer | 649 ms | 212,284 | 97 |
| `k-last` | crops | 565 ms | 152,988 | 104 |
| `k-last` | detail | 564 ms | 222,392 | 104 |

The city costs more than it did: about 55 ms more at low here, for its house fronts, shops and winter trees. It is still the lightest outdoor place at low.

Differences under about 25 ms are within the noise of this machine, so no single layer can be told apart from nothing. The painted layer as a whole is not slower here than the plain finish.

**Correction.** An earlier version of this page said coarser distant people (`detail`) saved time in the last scene, 720 ms down to 564 ms. Two later runs did not repeat it (563 against 558, and 564 against 577). What does repeat is the count: 31% fewer triangles in `k-last`, 27% fewer in `k-return`. This software renderer spends its time on pixels, so it cannot show whether that helps. A real phone could.

One step of the game takes 0.2 ms or less at the median in every campaign scene measured.

## People at a distance

People further away are drawn with fewer triangles. The filmed run showed what no test had: the coarsest version lost whole panels of clothing, and skin came through where a knee bent. Two causes. The reducer threw away small pieces to save triangles. And every body has a second surface under its clothes, which pushes through once the cloth is coarse.

![Father and son ten steps off, before and after](../evidence/papa/distance-before-after.jpg)

Measured on all 60 people from four sides at 120 points tall. "Wrong" means a point inside the figure that shows a hole, or cloth not found within two points of there on the full figure.

| Coarsest version | Wrong, average | Triangles each |
|---|---|---|
| Before | 9.67% | 1,029 |
| After | 0.73% | 1,263 |

The reducer now weighs texture position and surface direction as well as outline, then leaves out what rays show to be under cloth. That took too long to do while playing: a first attempt spread it over many frames, and the fair ran with 543,000 triangles until it caught up. So the versions are now made once by `tools/papa/coarse.ts` and shipped beside the models, 33 KB each. The fair now draws about 121,000 triangles at low and 176,000 at high, from the first frame. `tests/unit/figures.test.ts` checks what is shipped.

These figures were checked standing with arms out. Bent poses were checked by eye in recorded frames.

## Memory

Chromium, low quality, drawn as in real play, going from chapter to chapter for several rounds.

| | Before the fix | After |
|---|---|---|
| Script memory still in use at the end, after a forced collection | 152 MB | 26 MB |
| Buffers still in use | 124 MB | 48 MB |
| Highest the page process reached | 940 MB (three rounds) | 741 MB (two rounds) |
| Highest with script memory capped at 160 MB | not run | 610 MB (two rounds) |

Two causes. Four chapters each remembered the whole village they last built. And every scene was held as plain lists after it had been copied for drawing and for physics.
`tests/unit/memory.test.ts` now fails if any place is still held after it has been left. The 60,900-tick recorded run is unchanged.

Memory was never climbing without limit: the browser collected most of it when it got round to it. Skipping through a whole campaign in half a minute without drawing still outruns it, before and after.
How a phone behaves has not been measured.

## Playtest findings

There has been no human playtest, blind or otherwise. What the bots and the recorded frames did show:

- A bot that follows the stated goal can finish every beat, so no goal is missing or false.
- Bots cannot tell whether a goal is *understood*. The places to watch first with real people are the skipped gate in Chapter 1, lining up a photograph in Chapter 7, and finding Papa in the fog without a marker in Chapter 8.
- Before the camera fix a person would have been stuck in Chapter 8. The bots were not. Treat any bot result here as proof that the game *can* be finished, and nothing more.

## Score

Marked against the brief's own scale. Points are given only for what is shown in this repository. This is the builder's own marking, not a review.

| | Out of | Given | Why not more |
|---|---|---|---|
| Artistic originality | 25 | 20 | Nobody outside has judged it. The Punjabi is unread by a native speaker |
| Visual craft | 25 | 17 | Houses repeat a small set of parts, in the village and the city. Hands and cloth are simple |
| Gameplay | 25 | 15 | Complete and free of dead ends in every bot run, but no person has played it |
| Graphics engineering | 15 | 10 | Each layer is measured alone, but only on a software renderer |
| Release and accessibility | 10 | 6 | Live, with touch, controller, subtitles, text size and calmer motion. Not tried on a phone or with a screen reader |
| **Total** | **100** | **68** | **Below the target of 90** |

The quickest points are outside the code: an hour on a real phone, three people who have never seen it, and one reader from Majha.

## Known gaps

- **Tariq, Rahul, Malik, Jalal, Haris and Sam are not in this game.** Their names appear nowhere in any branch or in the history. They are not counted as preserved.
- The private eight-chapter campaign mentioned in PR #10 was not found. This campaign was written new.
- The Punjabi has not been read by a native speaker.
- No blind playtest. Whether the puzzles are understood without help is unknown.
- No frame times from a phone or a graphics card.
- The gurdwara's place is a stand-in. See [KARWAL_GEODATA.md](../KARWAL_GEODATA.md).

## Reproduce

```sh
npm ci && npm run typecheck && npm test && npm run build
npm run test:browser
npx tsx tools/papa/record.ts run.json 0 && node tools/papa/film.mjs check run.json
# every spoken line: is the speaker's face in the picture? (about 20 minutes; add 270x584 for a phone)
npx tsx tools/papa/record.ts talk.json 0 36 && node tools/papa/faces.mjs talk.json faces.json
node tools/papa/measure.mjs frame-costs.json
```

To open any beat: `/?papa=8.1&debug`. To leave out part of the painted layer: `&off=groves,crops,masonry,dastar,cut,detail`, or `&plain` for all of it.
