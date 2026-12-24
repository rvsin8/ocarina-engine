import { clamp } from '../core/math';

/** Logical buttons. Devices map onto these; gameplay never sees a key code. */
export const Btn = { Attack: 1, Guard: 2, Action: 4, Target: 8, Item: 16, NextItem: 32, Recenter: 64, Snack: 128 } as const;
export type BtnMask = number;

/** Stick magnitude is reported on a 0–60 scale; the walk curve in the player code is defined on it. */
export const STICK_MAX = 60;

export interface InputFrame {
  /** Stick, already dead-zoned: +x right, +y up. */
  x: number; y: number;
  mag: number;
  /** Stick direction relative to the camera: 0 = away from camera, + = left, matching yaw. */
  angle: number;
  held: BtnMask; pressed: BtnMask; released: BtnMask;
  /** Free-look radians accumulated since the previous tick. */
  lookX: number; lookY: number;
}

export const neutralInput = (): InputFrame => ({ x: 0, y: 0, mag: 0, angle: 0, held: 0, pressed: 0, released: 0, lookX: 0, lookY: 0 });

/** Build a frame from a stick direction and buttons (tests, attract mode and AI-driven playthroughs). */
export function makeInput(x: number, y: number, held = 0, pressed = 0): InputFrame {
  const m = Math.hypot(x, y);
  const k = m > 1 ? 1 / m : 1;
  return { ...neutralInput(), x: x * k, y: y * k, mag: clamp(m, 0, 1) * STICK_MAX, angle: m > 0 ? Math.atan2(-x, y) : 0, held: held | pressed, pressed };
}

/**
 * Accumulates raw device state between ticks. Presses are latched so a tap that begins and ends
 * between two 20 Hz ticks is still seen exactly once.
 */
export class InputLatch {
  stickX = 0; stickY = 0;
  private down = 0; private latched = 0; private prevHeld = 0;
  private lx = 0; private ly = 0;
  /** Free-look applied by the renderer immediately, before the next tick consumes it. */
  get pendingLook() { return { x: this.lx, y: this.ly }; }
  setButton(b: BtnMask, on: boolean) {
    if (on) { if (!(this.down & b)) this.latched |= b; this.down |= b; } else this.down &= ~b;
  }
  look(dx: number, dy: number) { this.lx += dx; this.ly += dy; }
  clear() { this.down = this.latched = this.prevHeld = 0; this.stickX = this.stickY = this.lx = this.ly = 0; }
  consume(): InputFrame {
    const held = this.down | this.latched;
    const f = makeInput(this.stickX, this.stickY);
    f.held = held;
    f.pressed = this.latched | (held & ~this.prevHeld);
    f.released = this.prevHeld & ~held;
    f.lookX = this.lx; f.lookY = this.ly;
    this.prevHeld = this.down;
    this.latched = 0; this.lx = this.ly = 0;
    return f;
  }
}
