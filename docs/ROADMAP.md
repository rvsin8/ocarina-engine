# Roadmap

## Done and tested

| Area | Evidence |
|---|---|
| Movement, jumps, ledges, ladders, swimming, rolling, evasion | Simulation tests, `npm run measure` |
| Camera and lock-on | Simulation tests, browser tests |
| Sword, shield, spin, thrown disc | Simulation tests, browser tests |
| Three enemy types and a boss with a phase pattern | Simulation tests; the bot beats all of them |
| Village, field, dungeon with keys, plates, crystals, blocks, lifts, hazards | A bot finishes the whole quest with stick and buttons |
| Optional chests and heart pieces | Ten tests collect each one |
| Dialogue, objectives, saving, defeat, ending | Browser tests with real key presses, including a page reload |
| Sound | 70 effects and 6 tunes rendered and measured for silence and clipping |

## Not verified

| What | Why it is open |
|---|---|
| Frame rate at each quality setting | The build machine has no graphics card |
| How it feels in the hand | No person has played it yet, so difficulty and camera comfort are guesses |
| How the music and effects sound | Levels were measured. Nobody has listened |
| Gamepad | Written against the standard layout, never tried with a real one |
| Safari and Firefox | Only Chromium was used |

## Next, in order

1. Play it on a real computer. Fix what feels wrong. Record the frame rate at each setting.
2. Test with a gamepad.
3. Put real names on the cast and merge people who appear twice, if wanted.
4. Touch controls. The input layer is ready for another device; the menus need work on small screens.
5. Reduce the first load. The site is about 29 MB, most of it characters, and distant villagers could load later.
6. Better faces and expressions, ideally by a character artist.

## Later

- More dungeon rooms, a second dungeon, and side quests for the cast
- Bow, carrying and throwing, underwater diving
- Conversation animations beyond the current gestures
- A level editor. Scenes are written in code today
