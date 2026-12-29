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
