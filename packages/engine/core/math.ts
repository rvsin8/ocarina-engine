/**
 * Scalar / angle helpers shared by the whole simulation.
 *
 * Tuning numbers studied in the reference are expressed per 20 Hz logic tick and in "binary angles"
 * (65536 = one turn). We keep the tick rate, work in radians, and convert with `bin()`.
 */
export interface Vec3 { x: number; y: number; z: number }

export const TICK_RATE = 20;
export const TICK_DT = 1 / TICK_RATE;
/** Positions advance by velocity * MOVE_SCALE each tick (the reference halves its 3-VI frame count). */
export const MOVE_SCALE = 1.5;
export const TAU = Math.PI * 2;

export const bin = (b: number) => (b * Math.PI) / 32768;
export const deg = (d: number) => (d * Math.PI) / 180;
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v: number) => clamp(v, 0, 1);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, v: number) => clamp01((v - a) / (b - a));
export const smooth01 = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };

export function wrapAngle(a: number): number {
  a = (a + Math.PI) % TAU;
  return a < 0 ? a + Math.PI : a - Math.PI;
}
/** Shortest signed rotation that takes `from` to `to`. */
export const angleDelta = (from: number, to: number) => wrapAngle(to - from);
export const lerpAngle = (a: number, b: number, t: number) => a + angleDelta(a, b) * t;

/** Linear approach; never overshoots. */
export function stepTo(cur: number, target: number, step: number): number {
  return cur < target ? Math.min(cur + step, target) : Math.max(cur - step, target);
}
/** Linear approach whose step differs when gaining and losing magnitude (accelerate vs brake). */
export function stepAsym(cur: number, target: number, gain: number, lose: number): number {
  const growing = target >= cur ? cur >= 0 : cur <= 0;
  return stepTo(cur, target, growing ? gain : lose);
}
/** Constant-rate turn. Angular steps are scaled by MOVE_SCALE exactly like positional ones. */
export function turnTo(cur: number, target: number, step: number): number {
  const d = angleDelta(cur, target);
  const s = step * MOVE_SCALE;
  return wrapAngle(Math.abs(d) <= s ? target : cur + Math.sign(d) * s);
}
/** Eased approach: a fraction of the remaining gap, clamped between a minimum and maximum step. */
export function easeTo(cur: number, target: number, fraction: number, maxStep: number, minStep = 0): number {
  const gap = target - cur;
  if (gap === 0) return target;
  let s = clamp(gap * fraction, -maxStep, maxStep);
  if (Math.abs(s) < minStep) s = Math.sign(gap) * minStep;
  return Math.abs(s) >= Math.abs(gap) ? target : cur + s;
}
export function easeAngle(cur: number, target: number, fraction: number, maxStep: number, minStep = 0): number {
  return wrapAngle(easeTo(0, angleDelta(cur, target), fraction, maxStep * MOVE_SCALE, minStep) + cur);
}

export const v3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
export const copy = (d: Vec3, s: Vec3) => { d.x = s.x; d.y = s.y; d.z = s.z; return d; };
export const clone = (s: Vec3): Vec3 => ({ x: s.x, y: s.y, z: s.z });
export const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
export const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const distXZ = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) });
/** Yaw 0 looks down +Z, increasing toward +X. */
export const yawTo = (from: Vec3, to: Vec3) => Math.atan2(to.x - from.x, to.z - from.z);
export const fromYaw = (yaw: number, d: number, y = 0): Vec3 => ({ x: Math.sin(yaw) * d, y, z: Math.cos(yaw) * d });
export const offsetYaw = (p: Vec3, yaw: number, d: number, up = 0): Vec3 => ({ x: p.x + Math.sin(yaw) * d, y: p.y + up, z: p.z + Math.cos(yaw) * d });
