import { bin, deg } from '@engine/core/math';

/**
 * Movement tuning on the reference's scale: world units per logic tick at 20 Hz, with positions
 * advancing by velocity × 1.5. 36 units ≈ 1 metre, so full speed 6.0 = 180 u/s ≈ 5 m/s.
 */
export const UNITS_PER_METRE = 36;
export const P = {
  height: 62, radius: 12,
  runCap: 6.0, runCapIndoor: 5.0,
  accel: 2.0, ease: 1.5, brake: 8.0,
  turnStep: bin(2000), faceStep: bin(2000), faceStepLock: bin(4000),
  reverseAngle: bin(0x6000),
  gravity: -1.0, gravityLocked: -1.2, terminal: -20,
  airAccel: 0.05, airDrag: 0.1, airTurn: bin(200), airReverse: 1.0,
  // Leaving a ledge at speed
  jumpMinDrop: 20, jumpMinSpeed: 3, jumpVy: 7.5, jumpFullSpeed: 5.9, jumpVyBase: 1.25, jumpVyPerSpeed: 0.2,
  // Landing
  softFall: 80, hurtFall: 400, crushFall: 800,
  // Roll
  rollBoost: 1.5, rollMin: 3.0, rollFps: 1.25, rollSwordFrame: 15, rollEndFrame: 20, rollSafeFrame: 8, rollSafeTicks: 10, bonkSpeed: 7,
  // Lock-on evasions
  hopVy: 3.5, hopSpeed: 8.5, flipVy: 5.8, flipSpeed: 6.0, leapVy: 5.0, leapSpeed: 5.0, airSlashVy: 4.5, airSlashSpeed: 3.0,
  attackDrag: 5.0, lungeSpeed: 15.0,
  // Walls and ledges
  wallHeight: 26, wallRadius: 18, ceiling: 56, stepUp: 17, /** Widest gap that still counts as continuous ground. */ seam: 7, snapDown: 11,
  ledgeProbe: 111, ledgeIgnore: 18, ledgeHop: 41, ledgeVault: 59, ledgeClimb: 79.4, ledgeReach: 150, hangDrop: 70, hangArms: 71,
  hopDelay: 3, climbDelay: 6,
  // Water
  floatDepth: 44.8, swimCap: 0.8, swimTurn: bin(1600),
  // Damage
  hurtSafe: 20, rung: 15,
  shieldArc: deg(75),
} as const;

/** Walk curve: soft near the dead zone, steep in the middle, flat at the rim. `mag` is 0–60. */
export function stickToSpeed(mag: number, linear: boolean): number {
  let s: number;
  if (linear) s = mag * 0.8;
  else { const m = mag - 20; if (m <= 0) return 0; const t = 1 - Math.cos(bin(m * 450)); s = t * t * 30 + 7; }
  return s * 0.14;
}
/** Uphill penalty subtracted from the target speed. `slopeSin` > 0 when climbing. */
export const hillPenalty = (slopeSin: number) => { const s = Math.min(0.6, Math.max(0, slopeSin)); return 8 * s * s; };
