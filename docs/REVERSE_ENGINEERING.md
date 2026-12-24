# Reverse engineering notes

What the original does, why it feels the way it does, and what we built instead.

| Reference | Branch | Commit studied |
|---|---|---|
| [zeldaret/oot](https://github.com/zeldaret/oot) | `main` | `9c488d1fc73b1706eeabaf6cda76798161ca1ede` |
| [HarbourMasters/Shipwright](https://github.com/HarbourMasters/Shipwright) | `develop` | `426b6115476505916ba7a707e68aee3f6489d20d` |

Both were read as technical references only. Neither repository carries an open-source licence for its game code
(oot has no licence file; Shipwright's `ASSETS-LICENSE.md` covers contributor assets under CC BY-NC 4.0 and says it does not
cover source or original-game content). So this project **copies no code and no assets** from either. We reuse measured
behaviour — rates, thresholds, ordering — and write our own implementation. `npm run references` re-clones the exact
revisions into the git-ignored `references/` folder.

File references below are `path:line` at the commits above.

---

## 0. Units and time — read this first

| Fact | Source | Consequence |
|---|---|---|
| Gameplay runs at 20 Hz (`R_UPDATE_RATE = 3` over 60 Hz) | `z_play.c`, Shipwright `OTRGlobals.cpp:1792` | Every tuning number is *per 1/20 s tick* |
| Position advances by `velocity × 1.5` per tick | `z_actor.c:986` | Speed 6.0 = 9 units/tick = 180 units/s |
| Gravity is added to vertical speed once per tick, unscaled | `z_actor.c:997` | Jump arcs must be reproduced at 20 Hz to match |
| Angles are 16-bit (65536 = 360°); angular steps are ×1.5, scalar steps are not | `z_lib.c:53,101,208` | "2000 per tick" is really 16.5° per tick |
| Animation frames also advance ×1.5 per tick | `z_skelanime.c:1230` | A "frame 1–4" hit window lasts two to three ticks |

**Ours:** `packages/engine/core/math.ts` keeps the 20 Hz tick and the 1.5 factor (`MOVE_SCALE`), works in radians and converts
with `bin()`. `core/loop.ts` accumulates real time, runs whole ticks and hands the renderer the leftover fraction.

---

## 1. Player movement and acceleration

**Original.** `z_player.c:2202` turns the stick into a world heading relative to the camera and a quadrant relative to facing.
`:4052` maps magnitude to a target speed: free movement uses a `1 − cos` curve squared (soft start, steep middle, flat rim) with a
20/60 dead zone; lock-on and air use a linear map. Steep ground subtracts `8·sin²(slope)`. `:7166` then approaches that target with
*different* steps for gaining and losing speed (2.0 up, 1.5 down) while heading turns at a constant rate. A request more than 135°
away is a special case: brake at 8.0 per tick, and only then snap the heading.

**State.** `speedXZ`, movement yaw, *separate* body yaw, target speed, target yaw, floor pitch.

**Why it feels good.** Full speed arrives in three ticks, so it is responsive, but turning is rate-limited, so running has a radius.
Movement yaw and body yaw being separate lets the body lag and lean, which reads as weight without costing control.

**Ours.** `gameplay/player/constants.ts` (`stickToSpeed`, `hillPenalty`, tuning table) and `player.ts` (`aMove`, `readStick`).

## 2. State machine

**Original.** One function pointer (`actionFunc`) per activity plus a separate upper-body action. On each tick an activity calls an
ordered list of *action handlers*; the first that accepts wins (`z_player.c`, handler tables near the top). List order therefore
*is* the priority table, and each activity chooses its own list.

**Ours.** `Player.act` + `Handler[]`. `groundHandlers` = offer → attack → ladder → ledge → evade → item → guard. States are plain
methods; there is no transition graph to keep consistent.

## 3. Third-person camera

**Original.** `z_camera.c` is a table of settings × modes × parameters (`z_camera_data.inc.c`). In the normal mode (`:1603`) the
*focus point* chases the player. The eye keeps its old position for *distance*, which is then eased into a 200–300 band, but its heading
is taken from the last frame, so nothing drags it round. Yaw correction (`:1473`) passes the angle error through a response curve (`:214`)
that falls to zero when the player is within about 34° of facing the lens. Its rate looks like 1/12 in the data table but is really 1/20.4: a clamp
meant to limit an acceleration term to ±1 always yields −1, which adds 70% to the divisor.
`:378` casts eye rays and slides the eye off walls. The conversation, battle (`:2883`) and lock-on (`:3237`) modes swing off-axis.

**Why it feels good.** Running toward the camera does not spin it. Running sideways turns it at a steady 88° per second. Nothing is parented, so nothing snaps.

**Ours.** `engine/camera/camera.ts`: a mode table, the same split between dragged distance and kept heading, `softResponse` for yaw, off-axis framing with a remembered
shoulder side, five-ray obstacle test that pulls in at once and eases out. Free look is added at display rate (see §16).

## 4. Z-targeting

**Original.** `z_actor.c:1656–1726, 3472–3531` and `z_player.c:3880`. Candidates must be on screen, in line of sight and within a per-actor
range class. With no target: plain distance in a ±60° cone. With one: ±90°, and facing an actor can shave up to 40% off its squared
distance, so pressing again moves to the one you are looking at. Enemies are searched before anyone else. A lock breaks at a *longer*
leash than it was made at. Pressing with no candidate locks facing ("parallel").

**Ours.** `gameplay/player/targeting.ts`: `focusScore`, `pickTarget`, `LockOn`. Pure functions, unit-tested without a world.

## 5. Sword attacks and collision

**Original.** `z_player.c:4453` picks a swing from stick quadrant × lock state × chain count, the third consecutive swing becoming a finisher.
Each swing has a start and end frame (`:1570`) in which `z_player_lib.c:1525` builds a **quad from last tick's blade to this tick's
blade**. `z_collision_check.c` keeps three lists — attack, hurt, push — emptied and refilled each tick, and solved before actors
update, so everyone reacts to the same snapshot.

**Why it feels good.** The active window starts almost immediately (frame 0–1). Because the *swept surface* is tested, a fast swing
cannot pass through something between ticks. Hitting armour or a wall recoils the player (`:9042`), so position matters.

**Ours.** `engine/physics/hit.ts` (`HitSystem`, exact triangle-vs-cylinder and triangle-vs-sphere tests), `combat/attacks.ts` (move table),
`Player.registerVolumes`. The blade position comes from forward kinematics on the *simulated* pose, not the rendered one, and each tick
is subdivided into three quads to hold the arc. A `swing` id guarantees one hit per target per swing.

## 6. Shield and damage

**Original.** The raised shield is its own *hard* hurt volume. If both shield and body are touched, the shield wins (`:4625`). Shielding
brakes to a stop and the stick aims it (`:9157`). Damage picks a reaction by strength and situation (`:4816`), grants 20 ticks of
protection, and does not interrupt a full sprint unless locked on.

**Ours.** `Player.receiveHits` / `damage`. Shield = sphere volume ahead of the body plus a front-arc check on the attack's origin.

## 7. Enemies and the actor system

**Original.** Every entity is an actor in a category list, updated in category order; far actors sleep. The armoured skeleton
(`ovl_En_Test/z_en_test.c`) is a set of small actions chosen by `ChooseAction` (`:377`) from distance, facing, the player's current
swing and randomness. It keeps a preferred ring (backs off under 80, closes over 110); the ring is **150 wider if the player is locked
on to someone else**, so groups take turns. It blocks or hops away when it sees a swing (`:584`, `:1042`). The slash tracks the player
only for its first four frames (`:925`) — that is what makes side-stepping work. After a hit lands it retreats.

**Ours.** `engine/core/actor.ts` (`Actor`, `ActorManager`), `gameplay/enemies/thornguard.ts`. Same decision inputs, original creature.

## 8. Animation

**Original.** `z_skelanime.c`: frame-counted playback; changing animation freezes the current joint table and *morphs* out of it at a constant
rate (`:1191`). Walk and run are two clips sampled at the same phase and blended by speed (`z_player.c:8029`).

**Ours.** `engine/animation/`: `animator.ts` (freeze-and-morph, masked upper layer), `clip.ts` (sparse key poses, automatic foot planting),
`library/humanoid.ts` (original clips). One library drives every character, including armoured enemies and the boss.

## 9. Environment collision

**Original.** Static polygons are sorted into floor, wall and ceiling lists. The player asks three separate questions: ray down for floor,
a sphere at one height for walls, a check up for ceilings. Being grounded sticks to floors up to 11 units lower. Moving geometry is a
second set with the same split. Floors carry surface data, including *exits* (`z_player.c:5187`).

**Why it feels good.** No capsule sliding over edges, no bouncing down slopes. Steps lower than the wall probe simply do not exist.

**Ours.** `engine/physics/collision-world.ts` does the same triage at load time, but stores the lists as Rapier trimesh layers and uses
Rapier ray and shape queries. `Mover` is the moving set. `Surface` carries material, ladder, hazard and exit data.

## 10. Ledges, climbing, swimming

**Original.** On touching a wall the player probes for a floor above it and classifies the height (`:11076`): ignore, auto-hop after 3 ticks,
climb after 6, jump-and-grab. Leaving an edge faster than 3 with more than 20 units below **jumps automatically** (`:5703`); creeping off a
tall one turns round and hangs (`:5744`). Rungs are 15 units. Swimming floats at depth 44.8 and thrusts only during the stroke (`:12395`).

**Ours.** `probeLedge`, `leaveGround`, `tryGrab`, `aLadder`, `aSwim` in `player.ts`; heights are in the constants table.

## 11. Context actions

**Original.** Actors *offer* interactions every frame; the action button takes whichever is best, and the HUD shows its word.
**Ours.** `Actor.offer()` returns `{label, priority, run}`. `Player.prompt` falls back to movement verbs.

## 12. Scenes

**Original.** A scene is a command list (`z_scene.c`): spawns, exits, lights, actors, music. Leaving is decided by the floor you stand on.
**Ours.** `world/scenes/*.ts` build a `SceneData`: render batches, matching collision, spawns, lights, actor factories. `Game.goTo` fades and swaps.

## 13. Inventory and equipment

**Original.** Bitfields and small counters in the save context; keys are counted per dungeon.
**Ours.** `gameplay/inventory/save.ts` (`Inventory`), plain data, no UI knowledge.

## 14. Switches, puzzles, triggers

**Original.** `z_obj_switch.c`, `z_en_door.c:206`, `z_door_shutter.c:405`. Nothing references anything else directly: a switch sets **flag N**, a door
watches **flag N**. A room-clear flag is just another flag. That is why puzzles can be authored as data.
**Ours.** `Play.flag/setFlag` with names; `gameplay/puzzles/`.

## 15. Dialogue and saves

**Original.** `z_message.c` reveals text, waits, then branches. `z_sram.c` writes a checksummed main copy and a backup; loading falls back to the backup.
Progress is stored as per-scene flags, and position as the last entrance.
**Ours.** `interactions/dialogue.ts`; `SaveStore` (checksum + two copies in `localStorage`, same fallback, same entrance rule).

## 16. Shipwright: what a modern port changes, and what it refuses to

| Area | Decompilation | Shipwright | Ours |
|---|---|---|---|
| Frame timing | logic = display = 20 Hz | logic stays 20 Hz; each tick's display list is drawn several times with **interpolated matrices** (`OTRGlobals.cpp:1792–1874`, `frame_interpolation.cpp`) | 20 Hz simulation, renderer interpolates poses, positions and camera |
| Camera cuts | n/a | explicit "do not interpolate" marker | `CameraController.cut`, `Actor.teleport` |
| Rendering | N64 display lists | libultraship translates them to modern GPU APIs | Three.js / R3F reading simulation views |
| Input | controller port read | device abstraction with remapping | `InputLatch` + `DeviceInput`; presses latched between ticks |
| Camera extras | fixed behaviours | optional free look with sensitivity and invert (`FreeLook.cpp`) | free look on mouse / right stick, applied at display rate |
| Assets | ROM segments | archive with typed resource factories (`OTRGlobals.cpp:891`) | GLB + textures fetched per scene |
| Saves | 32 KB SRAM | named sections written on a worker (`SaveManager.cpp`) | versioned JSON |
| Resolution | 320×240 | independent of logic | device pixel ratio with quality presets |

**The lesson that shaped this project:** the port did *not* raise the logic rate. Every tuning value assumes 20 Hz, so it renders between
ticks instead. We made the same choice, which is why reference numbers can be used directly and why results are deterministic.

**One thing we do differently.** Interpolation adds up to 50 ms of latency. For mouse look that is noticeable, so look input is applied to
the displayed camera immediately and reconciled when the next tick consumes it (`CameraController.view`).
