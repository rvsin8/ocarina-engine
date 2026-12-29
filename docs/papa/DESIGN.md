# PAPA — The Last Light of Karwal · design record

Base: `main` @ `ac503cc4f95a30f3bdb370f87689a63d410448c1`. Branch: `claude/karwal-campaign`.
Baseline before any change: typecheck clean, 115/115 tests, build green.

**The family, its history and every line of dialogue are fiction.** Present-day geography is sourced (see `docs/KARWAL_GEODATA.md`);
the 1970s village is a labelled reconstruction; the canal memory, the fair and New York are invented places.

## Search for an earlier campaign
PR #10 mentions a "private eight-chapter campaign". It is not on any branch, in Vercel's history, Drive or Notion. What exists is *Who Held the Gate?*
(four `gate-*` scenes) and it is kept whole as Chapter 3.

## Nothing is lost
*Ember of Lantern Cove* is kept complete, as the winter tale Papa tells. It opens from the Lohri fire in Chapter 1, from the title screen, and from any old save.
`tests/unit/preserve.test.ts` compares every scene, spawn, actor, chest, flag, boss, line and collider with a manifest taken at the base commit.

## Motif
His boyhood name is **Chirra** (ਚਿੜਾ, cock sparrow). He scratched a sparrow wherever he found a way through. His sister is **Deepo** (ਦੀਪੋ, little lamp).

| # | Scene | Challenge | Carries forward |
|---|---|---|---|
| 1 | `k-lohri` | Follow the children, notice the gate they skip | knock / leave sweets / call out |
| 2 | `k-then` | Run errands, collect photographs and sounds on the ride to Talibpur, play cricket and find the way through | what he scratched, the ball |
| 3 | `gate-*` | Record the crossing, then be his sister while it replays | who he says held the gate |
| 4 | `k-mela` | Kushti: read, counter, pin | win the final, or carry Bittu out |
| 5 | `k-leave` | Villagers keep schedules and pass on what you tell them; then dusk: secrets against time at home | how the fare was paid, the promise |
| 6 | `k-cab`, `k-room` | Drive a cab: fares, tiredness, calls, money home; rebuild Bebe's saag from a smudged letter | the logbook |
| 7 | `k-return` | Line old photographs up with rooflines; settle three memories with evidence | whose version stands |
| 8 | `k-last` | As his son, in fog, with no markers: use what Papa taught | what you ask; the reunion |

Design references, each a required scene: The Palace on the Hill (2, errands), SEASON (2, ride), A Highland Song (7, rooflines), Elsinore (5, day), Dredge (5, dusk),
Neo Cab (6, passengers), Venba (6, recipe). Mechanics are re-created from scratch; no code, art, names or text from those games is used.

## Structure
A chapter is a list of beats. The save stores chapter + beat, and a beat rebuilds its whole stage from the save, so loading can never strand the player.
Every beat of every chapter is loaded cold and finished by a bot in `tests/unit/papa-softlock.test.ts`.

What was tested and what was not: [EVALUATION.md](EVALUATION.md). Where every asset came from: [ASSETS.md](ASSETS.md).
