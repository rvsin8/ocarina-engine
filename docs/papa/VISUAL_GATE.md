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

**Status: not achieved.** A blind review scores this build 6.2 of the 9.7 asked for. The gate needs people, a phone and a graphics card (rule 7), and none has been used yet.

### Blind screening

One reviewer, an AI model that had not seen the work, was given both builds as unlabelled sets in random order: 32 stills, 8 conversations and 10 motion strips each. It was not told the target. Under rule 6 it can fail the gate and cannot pass it.

| Category | Target | Before | After |
|---|---|---|---|
| Lighting | 9.8 | 6.4 | 6.8 |
| Environments | 9.7 | 5.3 | 6.1 |
| Characters | 9.7 | 4.9 | 6.0 |
| Animation (low confidence, judged from strips) | 9.6 | 5.5 | 5.7 |
| Cinematography | 9.7 | 4.8 | 6.3 |
| **Average** | **9.7** | **5.4** | **6.2** |

| Chapter | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Before | 5.6 | 5.0 | 5.6 | 5.6 | 4.9 | 5.7 | 4.7 | 5.5 |
| After | 6.2 | 6.0 | **5.9** | 6.0 | 6.2 | 6.4 | 6.6 | 6.4 |

Chapter 3 is now the lowest. Its gameplay frames are the same in both builds; only the carried lantern and its conversation changed.

Two faults it found in the new build were corrected after it scored: parked cars whose bodies stopped too high, and a standing listener shown without a head. The scores above are from before those corrections. The Chapter 6 stills and all eight conversations below were filmed again afterwards.

![Matched stills, all eight chapters](../evidence/papa/gate-stills.jpg)
![Matched conversations](../evidence/papa/gate-conversations.jpg)

### Performance

Chromium's software renderer, 960 by 540, the two builds measured in turn for each place. It ranks costs. It is not a frame rate on any device.

| Place | Low, ms | Medium, ms | High, ms | Draw calls, high | Triangles, high |
|---|---|---|---|---|---|
| Lohri lane | 411 → 298 | 434 → 405 | 454 → 430 | 221 → 221 | 147,126 → 145,576 |
| Old Karwal | 308 → 212 | 404 → 343 | 439 → 387 | 107 → 107 | 97,330 → 97,456 |
| The return | 367 → 267 | 398 → 372 | 427 → 397 | 258 → 258 | 168,421 → 164,535 |
| The fair | 344 → 256 | 447 → 399 | 471 → 416 | 128 → 130 | 175,826 → 177,242 |
| New York | 199 → 199 | 355 → 351 | 393 → 400 | 253 → 232 | 102,931 → 121,095 |
| The last evening | 301 → 201 | 485 → 392 | 551 → 459 | 106 → 106 | 163,134 → 162,258 |

New York draws 18% more triangles in 8% fewer calls, for the same time. The site grew from 41.9 to 43.0 MB.

### What a senior reviewer would still send back

1. Beards read as hard shells standing off the jaw.
2. Young Deepo looks like a doll: moulded hair, thin lids, a long neck. She carries three chapters.
3. The New York room is unfinished: no ceiling, blank window, plain blocks for a kitchen.
4. Chapter 3's walkway ends in a straight cut in view, its canal has no water surface, and the lantern beam is a flat cone.
5. Buildings are plain boxes with one brick pattern; gutters are black ribbons; the fair is mostly open ground.
6. Trees and walls dissolve into dots in the middle of the picture, and in New York a shopfront can slide across the cab.
7. The lantern lights the field but hardly the faces in Chapter 8's conversation.
8. In Chapter 2 the boy goes from riding to standing with no dismount.
9. Photographs in the album still show the old character models.

### What is needed to pass

Footage of these same moments from a real phone and a real graphics card, scored by at least three people who did not work on the game and are not told the target.
