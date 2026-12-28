# What was checked, and what was not

Base `ac503cc4f95a30f3bdb370f87689a63d410448c1`. Everything below ran on 28 December 2026 in a cloud workspace with 2 × Intel(R) Xeon(R) Processor @ 2.30GHz, no GPU, SwiftShader.
**No phone, no graphics card and no human player has been part of any of it.**

## Results

| Check | Result |
|---|---|
| Unit, preservation and campaign tests | 159 of 159 |
| Original game against a manifest taken at the base commit: scenes, spawns, actors, chests, flags, bosses, lines, colliders | Nothing missing, and no original public asset changed |
| Whole campaign, new journey to the reunion, by three bots who choose differently | All three finish, with stick and buttons only |
| Saves taken at every beat, and every 800 ticks of a full run, then reloaded cold | All continue |
| 60,900 recorded inputs, played in Node and then in the production build in Chromium | Same ending |
| Browser: title, walking, talking, saving, reloading, fighting, doors, sound, the canal gate, campaign, phone | All pass |
| Phone layout, emulated: walk, look and press with three fingers at once; both ways up; target sizes; nothing cut off | Pass |
| Painted layer mounts in all 12 campaign places, at low and high | Pass |
| Twice through seven scene changes, textures held at the end of each round | 100 and 100 |

The first bot's run is 50.8 minutes of game time. A person who reads and looks around will take longer.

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
| Tab closed the pause letter instead of moving through it | Browser test | Fixed |
| "Calmer camera" changed only the pages | Reading the code | It now stops shake and keeps the horizon level, and follows the device's reduced-motion setting |

## Frame cost: a synthetic benchmark

960×540, 13 frames each, median, read back so the clock covers the drawing. This is Chromium's software renderer on two processor cores. **It ranks costs against each other. It does not predict a frame rate on any device.**

| Scene | Low | Medium | High | Triangles, low to high | Draw calls, high |
|---|---|---|---|---|---|
| `k-lohri` | 388 ms | 410 ms | 436 ms | 95,598 to 108,254 | 197 |
| `k-then` | 304 ms | 385 ms | 441 ms | 48,427 to 97,326 | 107 |
| `k-return` | 343 ms | 383 ms | 412 ms | 92,277 to 147,954 | 241 |
| `k-mela` | 447 ms | 472 ms | 492 ms | 563,550 to 161,208 | 128 |
| `k-cab` | 117 ms | 305 ms | 334 ms | 43,924 to 44,043 | 173 |
| `k-last` | 286 ms | 444 ms | 527 ms | 66,941 to 153,898 | 104 |

One thing left out at a time, at high quality:

| Scene | Left out | Median | Triangles | Draw calls |
|---|---|---|---|---|
| `k-return` | nothing | 411 ms | 147,954 | 241 |
| `k-return` | the whole painted layer | 455 ms | 201,040 | 239 |
| `k-return` | groves | 428 ms | 149,676 | 244 |
| `k-return` | crops | 422 ms | 147,954 | 241 |
| `k-return` | masonry | 432 ms | 147,954 | 241 |
| `k-return` | dastar | 429 ms | 147,954 | 241 |
| `k-return` | cut | 423 ms | 147,950 | 241 |
| `k-return` | detail | 435 ms | 204,828 | 241 |
| `k-last` | nothing | 564 ms | 153,902 | 104 |
| `k-last` | the whole painted layer | 657 ms | 212,292 | 97 |
| `k-last` | crops | 553 ms | 153,890 | 104 |
| `k-last` | detail | 720 ms | 222,384 | 104 |

Differences under about 25 ms are within the noise of this machine, so most single layers cannot be told apart from nothing. The painted layer as a whole is not slower here than the plain finish, because it draws trees and people with fewer triangles. Coarser distant people (`detail`) are the one layer with a clear effect: without them the last scene takes 720 ms instead of 564 ms.

The low figure for `k-mela` was taken before its coarser people were ready. Once they are, the same scene draws about 116,000 triangles at low.

One step of the game takes 0.2 ms or less at the median in every campaign scene measured.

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
| Visual craft | 25 | 16 | Houses repeat a small set of parts. Hands and cloth are simple. The city is plainer than the village |
| Gameplay | 25 | 15 | Complete and free of dead ends in every bot run, but no person has played it |
| Graphics engineering | 15 | 10 | Each layer is measured alone, but only on a software renderer |
| Release and accessibility | 10 | 6 | Live, with touch, controller, subtitles, text size and calmer motion. Not tried on a phone or with a screen reader |
| **Total** | **100** | **67** | **Below the target of 90** |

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
node tools/papa/measure.mjs frame-costs.json
```

To open any beat: `/?papa=8.1&debug`. To leave out part of the painted layer: `&off=groves,crops,masonry,dastar,cut,detail`, or `&plain` for all of it.
