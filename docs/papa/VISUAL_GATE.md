# Visual quality gate

Written and committed before any change on this branch, so the marks cannot be moved to fit the work. Base: `c557c7c`.
No earlier five-part visual rubric exists in this repository, its branches or its pull requests. This one sets the scale. Later edits may add results. They may not soften an anchor, a target or an evidence rule.

## Target

| Category | Target |
|---|---|
| Lighting | 9.8 |
| Environments | 9.7 |
| Characters | 9.7 |
| Animation | 9.6 |
| Cinematography | 9.7 |
| **Average** | **9.7 or higher** |

Every category must meet its own target. A high score in one does not pay for a low one in another.

## What a score means

The scale is absolute. It compares the game with the best finished stylised 3D games on any platform, not with other browser games and not with the last build.

| Score | Meaning |
|---|---|
| 5 | Works. Reads as a prototype or a student project |
| 6 | Coherent style, but simple parts are obvious in most frames |
| 7 | A good small independent game. Faults are easy to list without looking for them |
| 8 | A strong commercial independent game. Faults need a second look |
| 9 | Among the best in the field that year. An art director would argue about taste, not craft |
| 9.7 | Nothing in any chapter would be sent back by a senior reviewer at a top studio |
| 10 | Sets the standard others are measured against |

### Lighting
Is there a clear source in every frame? Do faces keep form in shadow? Do people sit on the ground through contact shadow and bounce? Do night scenes keep depth without going grey? Does colour temperature carry the time of day and the mood?

### Environments
Do places look built and used, without repeated parts showing? Do near surfaces hold up at walking distance? Are silhouettes varied? Is there depth from foreground to horizon? Does the place look like this village and no other?

### Characters
Do faces read as particular people at conversation distance? Are eyes, eyelids, mouth, ears and hands well formed? Does cloth fold where a body bends it? Is hair or beard more than a painted lump? Are there open seams, clipping, flat patches or blurred textures?

### Animation
Do feet hold the ground? Is there weight in starting, stopping and turning? Do people breathe, blink, look at each other and use their hands when they talk? Do blends pop? Do cloth and hair follow?

### Cinematography
Does the camera frame faces and action with purpose? Is the subject clear? Are walls, people and text kept off the subject? Do conversation shots vary? Are moves smooth?

## Evidence rules

1. **Gameplay only.** Footage comes from the game being played, through the camera a player has, with its interface on. No staged render, album picture, beauty camera or edited frame counts.
2. **Matched.** Before and after use the same recorded inputs, the same tick, size, quality setting and renderer.
3. **Not chosen by eye.** Four stills a chapter at 1/8, 3/8, 5/8 and 7/8 of that chapter's ticks in recorded run 0, and one clip a chapter that starts at its midpoint. If a still lands on a loading or fade frame in either build, both move 40 ticks later.
4. **All eight chapters.** The lowest chapter is reported beside the average.
5. **Performance holds.** Triangles, draw calls, download size and measured frame cost at each quality level are reported beside the scores.
6. **Independent.** The builder's own score never counts. A model that has not seen the work may be used to find faults, compare unlabelled pairs and fail the gate. It cannot pass it.
7. **To pass**, at least three people who did not work on the game each score this footage, recorded on a real phone and a real graphics card, without being told the target. The median in each category must meet the target.

Until rule 7 is met the status is **not achieved**, whatever any other number says.

## Results, 29 December 2026

**Status: not achieved.** A blind review scores the game 6.2 of the 9.7 asked for. Passing needs people, a phone and a graphics card (rule 7), and none has been used yet.

### Blind screening

One reviewer, an AI model that had not seen the work, was given `c557c7c` (28 December) and this version (29 December, all of that day's art merged) as unlabelled sets in random order: 32 stills, 8 conversations and 10 motion strips each. It was not told the target. Under rule 6 it can fail the gate and cannot pass it.

| Category | Target | 28 December | 29 December |
|---|---|---|---|
| Lighting | 9.8 | 5.9 | 6.9 |
| Environments | 9.7 | 5.2 | 6.4 |
| Characters | 9.7 | 4.8 | 5.9 |
| Animation | 9.6 | 5.5 | 5.7 |
| Cinematography | 9.7 | 4.5 | 5.9 |
| **Average** | **9.7** | **5.2** | **6.2** |

| Chapter | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| 28 December | 5.6 | 5.0 | 5.2 | 5.2 | 5.2 | 5.3 | 4.8 | 5.0 |
| 29 December | 6.3 | 6.0 | 5.9 | 6.4 | **5.6** | 7.1 | 6.2 | 6.4 |

Chapter 5 is the lowest. Another reviewer gave the same 28 December footage 5.4, so differences of about 0.2 mean nothing. Leave the animation row out of any comparison: the two sets of motion strips were sampled at different steps, and strips cannot show foot sliding or blends.

The layout changed between the two versions, so rule 2 is met by the same scripted player making the same choices, photographed at the same fraction of each chapter, and not by one set of recorded inputs. No matched clips of this version were filmed, so rule 3 is met for stills only.

The two comparison sheets contained the retired portrait artwork. They have been removed. These scores describe the build reviewed on 29 December.

### Performance

Chromium's software renderer, 960 by 540, median milliseconds a frame. `main` is `89bf6cb`, timed in turn with this version; the 28 December column was timed earlier the same night. This ranks costs. It is not a frame rate on any device.

| Place | Quality | 28 December | `main` before this change | This version | Triangles, 28 December → now |
|---|---|---|---|---|---|
| Old Karwal | low | 305 | 318 | 218 | 48,427 → 48,569 |
| | high | 430 | 471 | 426 | 97,326 → 97,902 |
| The return | low | 370 | 407 | 293 | 109,593 → 136,772 |
| | high | 430 | 451 | 416 | 168,425 → 189,954 |
| The fair | low | 344 | 499 | 405 | 120,981 → 317,771 |
| | high | 475 | 551 | 509 | 175,818 → 368,196 |
| The last evening | low | 300 | 349 | 243 | 72,371 → 69,408 |
| | high | 547 | 642 | 560 | 163,138 → 153,413 |

The fair costs more than on 28 December, 18% at low and 7% at high, because its tents and crowd more than double the triangles. The other three places are cheaper, or within 3%. The site is 49.8 MB, from 41.9.

### What a senior reviewer would still send back

1. Ringside children at the fair have pink, green and blue faces: the dye meant for their clothes reaches the skin.
2. Distant trees are flat white or lilac shapes, brighter than the fog in front of them.
3. In Chapter 1's conversation two men stand nose to nose and the listener's head covers Papa's face.
4. In Chapter 5 the camera sits so close that a plain white back fills a third of the picture.
5. In Chapter 3's conversation Bebe speaks from behind the boy's head.
6. Young Deepo reads as a short-haired young man beside her painted portrait.
7. The last page photograph still shows the old models.
8. The telephone in New York is oversized and his fingers do not hold it.
9. In Chapter 2 one near wall fills half the frame, and the yard beyond is bare.
10. Text sits over people in Chapters 2, 4 and 5.

### Since the screening

Not scored again, so the numbers above stand.

- Faults 1 and 5 are corrected. The dye on the crowd reaches cloth only, and Bebe is in clear view.
- `tools/papa/faces.mjs` plays a recorded run and counts, in pixels, how much of each speaker's face is in the picture. Of 167 lines with a speaker to show, the face was missing or turned away on 7 in landscape and 4 on an upright phone. Both are now 0, leaving out three close-ups that are meant to show the gate and the book. Men thrown in a bout had been filmed as if they were standing.
- Five lines in landscape, four of them Bhabi's by the fire, still have standing neighbours cropped at the shoulders.

### What is needed to pass

Footage of these same moments from a real phone and a real graphics card, scored by at least three people who did not work on the game and are not told the target.
