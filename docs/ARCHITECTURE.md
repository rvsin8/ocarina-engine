# Architecture

## The one idea

The game is a **simulation that knows nothing about the screen**. It takes input, advances 1/20 of a second, and can run in Node
without a browser. The renderer reads two ticks and draws the moment between them.

```
devices → InputLatch → Game.step()  (20 Hz, deterministic)  → actors, player, camera
                                                                 │ previous + current state
                       requestAnimationFrame → WorldRenderer.render(alpha) → Three.js
                                             → HUD store (Zustand) → React
```

That split is why the whole quest can be played by a test in a few seconds, and why the frame rate cannot change how far you jump.

## Layers

Each layer may import from those above it in this table, never below.

| Folder | Holds |
|---|---|
| `packages/engine` | Things any game needs: loop, input, physics, camera, animation, rendering, audio |
| `packages/gameplay` | Rules: player, combat, enemies, pickups, puzzles, inventory, dialogue, `Game` |
| `packages/world` | Content: scenes, the cast and their lines |
| `apps/web` | Next.js shell: canvas host, HUD, menus, settings |

Terrain and scenery helpers live in `world/scenes/builder.ts` and `kit.ts`, not in separate `terrain` and `environment` folders.

## Inside a tick

`Game.step` does this in order:

1. Take the input latched since the last tick. A quick tap between ticks is never lost.
2. Solve the attack, hurt and push volumes registered last tick, so every actor reacts to the same snapshot.
3. Update every actor, category by category. Each one moves, registers fresh volumes and may offer an interaction. The best offer
   becomes the prompt on screen. During dialogue and cutscenes the fighting categories are frozen.
4. Move the camera.

Along the way actors push events (sounds, effects, shakes, toasts). The presentation layer reads them and never writes back.

`FixedLoop` runs at most four catch-up ticks per frame. Below 5 frames per second the game slows down instead of skipping.

## Where to look

| System | File | Note |
|---|---|---|
| Player states | `gameplay/player/player.ts` | One method per state. Ordered handler lists are the priority table |
| Tuning numbers | `gameplay/player/constants.ts` | Every movement value in one place |
| Lock-on | `gameplay/player/targeting.ts` | Pure functions |
| Camera | `engine/camera/camera.ts` | Mode table. Mouse look is applied at display rate |
| Terrain collision | `engine/physics/collision-world.ts` | Rapier trimeshes split into floor, wall and ceiling layers |
| Hit detection | `engine/physics/hit.ts` | Swept blade surfaces against cylinders and spheres |
| Enemies | `gameplay/enemies/*.ts` | Explicit states. `Foe` is the shared body |
| Puzzles | `gameplay/puzzles/devices.ts` | A switch sets a named flag. A door watches it. They never reference each other |
| Saves | `gameplay/inventory/save.ts` | Two checksummed copies in `localStorage`. A damaged one falls back to the other |
| Drawing | `engine/rendering/world-renderer.ts` | Imperative Three.js inside one React Three Fiber canvas |
| Surface look | `engine/rendering/look.ts` | One shader patch shared by every material |
| Sound | `engine/audio/audio.ts`, `scores.ts` | Everything is synthesised with Web Audio. There are no audio files |

## Units

36 units are about a metre. Speeds are per tick and move the body by 1.5 times their value. Yaw 0 faces +Z.
Both conventions come from the original, so its numbers can be compared directly.

## Adding things

- **A scene:** write a builder in `world/scenes`, register it in `index.ts`, point an exit at `scene:spawn`. A unit test checks that
  every entrance and actor stands on something.
- **An enemy:** extend `Foe`, give it states, add it with `b.actor(...)`. F3 shows its state with no extra work.
- **A puzzle:** pick a flag name, place a device that sets it, and give a door `when: (p) => p.flag('name')`.
- **A character:** add a row to `tools/sculpt/cast.py`, run it, run `node tools/pack-models.mjs`, and add lines in `world/npcs/cast.ts`.
- **Touch input:** write to `InputLatch`, as the keyboard and gamepad already do.

## Quality settings

| Preset | Pixel ratio cap | Shadows | Ambient occlusion and post effects | Grass reach |
|---|---|---|---|---|
| Low | 0.85 | 1024 | off | 520 |
| Medium | 1 | 2048 | half resolution | 780 |
| High | 1.5 | 3072 | half resolution | 1050 |
| Ultra | 2 | 4096 | full resolution | 1400 |

## Performance, as measured

| What | Result | Where |
|---|---|---|
| One tick in the lab | about 0.14 ms | Node, this project's build machine |
| One tick in the full scenes | about 0.7 to 1.9 ms of a 50 ms budget | headless Chromium |
| Village at High | about 410 draw calls, 1.4 million triangles | headless Chromium |
| Field at High | about 490 draw calls, 1.1 million triangles | headless Chromium |
| **Frame rate on a real graphics card** | **not measured** | the build machine has no GPU |

The 60 FPS target is therefore unconfirmed. F3 shows the frame time on your machine.

## Debug addresses

`?debug` exposes `window.game`. `?scene=lab` opens the diagnostic room, `?scene=lab&spawn=duel` a sparring ring. Also `spawn=`, `hero=`,
`q=low|medium|high|ultra` and `won`. `q=probe` is the bare mode the browser tests use. Starting with `?scene=` turns saving off so tests cannot touch a real save.
