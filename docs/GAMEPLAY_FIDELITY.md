# Gameplay fidelity

How close the feel is to the reference, what was measured, and what differs.

**What "reference" means here.** The reference numbers were read or calculated from the decompiled source at the commits listed in
[REVERSE_ENGINEERING.md](REVERSE_ENGINEERING.md). Nobody ran the original beside this game and compared recordings. Treat a match below as
"does what the source says", not as "verified against a console".

## Measured movement

`npm run measure` drives the real simulation in the diagnostic lab and prints these. One tick is 1/20 s. 36 units are about a metre.

| Test | Measured here | Expected from the source |
|---|---|---|
| Speed on ticks 1 to 4, full stick from rest | 0, 2, 4, 6 | +2.0 per tick up to 6.0 |
| Run speed | 180 units/s | 6.0 × 1.5 × 20 = 180 |
| Stopping distance from a run | 13.5 units in 4 ticks | −1.5 per tick: 13.5 |
| Turning radius at a run | 31.3 units, 16.5° per tick | 2000 × 1.5 binary degrees = 16.5°, so 31.3 |
| Reversing at a run | 2, 4, 6 on ticks 1 to 3 | brake at 8 per tick, then turn on the spot |
| Side hop | 76.5 units in 5 to 6 ticks | 8.5 × 1.5 = 12.75 per tick |
| Backflip | 99 units, 21 high, 10 ticks | not calculated |
| Roll | 156 units in 11 ticks, top speed 9.0 | top speed 1.5 × 6.0 = 9.0 |
| Running jump | 171 units long, 37 high, 20 ticks | not calculated |
| Pushing into a wall | no drift in 40 ticks | none |
| Holding sideways, thumbstick | view turns 88° per second, arc radius 116 units | 90° ÷ 20.4 per tick = 88° per second, radius 117 |
| Holding sideways, keyboard | view turns 53° per second, arc radius 194 units | deliberately slower, see below |

The first tick shows 0 because standing still and moving are separate states: that tick only switches between them. The original does
the same (`Player_Action_Idle`, `z_player.c:8293`).

Partial tilt follows the original's curve: 65% tilt gives a slow walk (1.4), 80% gives 2.7, and only the rim gives 6.0. On a keyboard,
Shift selects a walk because keys cannot tilt.

## What matches the design of the original

- Movement is decided at 20 ticks per second and drawn in between
- Speeding up and slowing down use different rates; turning is rate limited, so running has a radius
- Leaving an edge at speed jumps by itself. Creeping off a tall one hangs from it
- Ledges are sorted by height into step, hop, climb, jump-and-grab
- The camera is dragged behind the hero rather than attached. It swings wide for lock-on, and slides off walls
- Lock-on scores candidates by distance and facing, and lets go at a longer distance than it takes hold
- Sword hits test the surface the blade swept, inside a set window, once per swing
- Three quick cuts end in a finisher. Holding the button charges a spin
- Enemies take turns, back off when crowded, and stop tracking you early in a swing, which is why side-stepping works
- Switches, doors and rooms talk only through named flags

## Deliberate differences

| Difference | Why |
|---|---|
| Free mouse and right-stick camera | Players on a PC expect it. The original's follow camera returns when you stop steering |
| On a keyboard the camera's own turn is cut to 60% | A key is always full tilt, while a thumbstick player eases off. Thumbsticks keep the original rate |
| Look input is drawn at once, not on the next tick | A 50 ms delay on a mouse is noticeable |
| Lock-on toggles by default | Easier on a keyboard. A hold mode exists in the settings |
| Small floor gaps up to 7 units are walked over | Hand-built levels here have hairline seams the original's do not |
| Steep slopes slide you down | Without it, steep banks behaved like invisible walls |
| Lock-on is released with the camera button too | With several foes near, the lock button moves to the next one |
| Attack buttons accept input slightly early | Forgives the gap between ticks |

## Not implemented

- Crouching, stabbing from a crouch, and crawling
- Diving under water
- First-person aiming
- Horse riding, playable instrument, magic, bombs, bow and hookshot
- Carrying and throwing objects
- Day and night

## Open questions

- The roll and jump arcs should be compared with a recording of the original by someone who has one.
- Nobody has play-tested this by hand on a real graphics card yet. The checks so far are scripted.
