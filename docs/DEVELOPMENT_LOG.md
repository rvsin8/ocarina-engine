# Development log

Newest first. Each entry says what changed, what was checked, and what was found.

## Deployment, picture quality and documentation

- Linked the repository to Vercel. The first build failed: only the web app's own dependencies are installed there, and the TypeScript
  tools were listed at the root. The web app now declares them. The next build passed.
- Medium and higher settings looked washed out next to Low. Haze was mixed in before tone mapping on one path and after it on the other. Both
  now blend the same way.
- The boss slam clipped. A soft ceiling now sits after the compressor. Two clean audio runs since.
- A browser check for "the enemy lands a blow" failed in one run of two. It waited a number of frames, not game time. The enemy was fine:
  it attacks every three to four seconds in simulation. The check now waits by game time.
- **One hero could not start the quest.** Whoever you played as was taken out of the village, and the festival host is the only person who opens
  the north gate, so playing as the host left the gate shut for good. This went away for good when the game settled on a single hero, Illari.
- **The hero's clothes tore.** Being on screen all the time showed flaws nobody sees on a villager. His shirt was a fraction too short to count
  as long, so its hem ignored his thighs; his loose trouser legs merged into one mesh and ripped when he stepped wide; and his ankles swung
  through the cloth. Beards also stopped dead at the jaw, because the code that opens the mouth erased everything behind it. All four are
  fixed for him. The beard fix is not applied to the other bearded villagers yet.
- **The camera turned twice as fast as it should.** Holding D swung the view a full circle in two seconds. Two misreadings of the original
  caused it: its turn divisor is 20.4, not 12, because a clamp slip in its code pins one term at −1 (`z_camera.c:1690-1714`), and it drags
  only the *distance* of the eye, never its heading. Thumbsticks now turn at the original's 88° per second. Keyboards get 60% of that, since a
  key is always full tilt. The camera also got its first tests for ordinary running; it had none, which is how this lasted so long.
- The scripted walker sometimes wandered off when several browsers ran at once, because the game moved many ticks between its decisions. The
  test-only quality mode now runs at most two ticks per frame, and the helpers wait for game time instead of counting frames.
- The deployed copy passed the walking, talking, saving and combat scripts (`SITE=<address> npm run test:browser story talk combat`).
- Added direct tests for the side hop and backflip, and `npm run measure`.

## Browser tests and audio levels (`2245561`)

- Seven scripts press real keys in headless Chromium: walking, talking, saving and reloading, doors and plates, lock-on and combat, defeat and
  retry, the ending, and audio.
- Effects were too quiet. Raised overall level and the faintest sounds.

## A bot plays the whole quest (`650d533`)

Writing a bot that finishes the game with only a stick and buttons found real faults that unit tests had missed:

- Solid rock stood in front of the dungeon entrance, so **the dungeon could not be entered**.
- Steep banks behaved as invisible walls.
- Four dungeon doorways were missing a strip of floor.
- A 3-unit seam between a lift and its ledge dropped the player.
- Battlements blocked the top of the tower climb.
- Lock-on could not be released with several targets nearby.

## Presentation pass (`621011d`)

- Light on characters in dark rooms, a calmer stride in long gowns, brighter portraits, a lighter quality preset.

## Playable web app (`73be823`)

- Renderer, three areas, the full cast, menus, HUD, dialogue, synthesised music and effects.

## Combat and characters (`63fd183`)

- Swept-blade hits, shield, combos, three enemies, the Warden, puzzle devices, villagers, and the character sculptor.

## Engine core (`054e008`)

- Cloned and studied both references and wrote the reverse-engineering notes.
- Fixed-tick loop, input, collision, player controller, camera and lock-on, with tests.
