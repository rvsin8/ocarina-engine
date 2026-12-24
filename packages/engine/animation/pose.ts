import type { Vec3 } from '../core/math';
import type { SkeletonDef } from './skeleton';

/** root xyz offset (metres) followed by one xyzw quaternion per bone. */
export type Pose = Float32Array;
export const poseSize = (s: SkeletonDef) => 3 + s.names.length * 4;
export function newPose(s: SkeletonDef): Pose { const p = new Float32Array(poseSize(s)); for (let i = 6; i < p.length; i += 4) p[i] = 1; return p; }

const D = Math.PI / 180;
/** Degrees, applied yaw (Y) then pitch (X) then roll (Z). */
export function eulerQuat(rx: number, ry: number, rz: number, out: Float32Array | number[], o = 0) {
  const cx = Math.cos(rx * D / 2), sx = Math.sin(rx * D / 2), cy = Math.cos(ry * D / 2), sy = Math.sin(ry * D / 2), cz = Math.cos(rz * D / 2), sz = Math.sin(rz * D / 2);
  out[o] = sx * cy * cz + cx * sy * sz; out[o + 1] = cx * sy * cz - sx * cy * sz;
  out[o + 2] = cx * cy * sz - sx * sy * cz; out[o + 3] = cx * cy * cz + sx * sy * sz;
}
export function mulQuat(a: ArrayLike<number>, ao: number, b: ArrayLike<number>, bo: number, out: Float32Array | number[], o: number) {
  const ax = a[ao], ay = a[ao + 1], az = a[ao + 2], aw = a[ao + 3], bx = b[bo], by = b[bo + 1], bz = b[bo + 2], bw = b[bo + 3];
  out[o] = aw * bx + ax * bw + ay * bz - az * by; out[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out[o + 2] = aw * bz + ax * by - ay * bx + az * bw; out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function rotate(q: ArrayLike<number>, o: number, v: Vec3): Vec3 {
  const x = q[o], y = q[o + 1], z = q[o + 2], w = q[o + 3];
  const tx = 2 * (y * v.z - z * v.y), ty = 2 * (z * v.x - x * v.z), tz = 2 * (x * v.y - y * v.x);
  return { x: v.x + w * tx + (y * tz - z * ty), y: v.y + w * ty + (z * tx - x * tz), z: v.z + w * tz + (x * ty - y * tx) };
}
/** out = blend(a → b). `mask` optionally scales the weight per bone (upper-body layers). */
export function blendPose(a: Pose, b: Pose, t: number, out: Pose, mask?: Float32Array): Pose {
  const m0 = mask ? 0 : t;
  for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * m0;
  for (let i = 3, k = 0; i < a.length; i += 4, k++) {
    const w = mask ? t * mask[k] : t;
    const s = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0 ? -w : w, u = 1 - w;
    const x = a[i] * u + b[i] * s, y = a[i + 1] * u + b[i + 1] * s, z = a[i + 2] * u + b[i + 2] * s, q = a[i + 3] * u + b[i + 3] * s;
    const l = 1 / (Math.hypot(x, y, z, q) || 1);
    out[i] = x * l; out[i + 1] = y * l; out[i + 2] = z * l; out[i + 3] = q * l;
  }
  return out;
}
/** Post-multiply an extra rotation (degrees) onto a bone. */
export function twist(p: Pose, bone: number, rx: number, ry: number, rz: number) {
  const q = [0, 0, 0, 1], r = [0, 0, 0, 1]; eulerQuat(rx, ry, rz, q); mulQuat(q, 0, p, 3 + bone * 4, r, 0); p.set(r, 3 + bone * 4);
}
/** Model-space position of a point attached to `bone`. Used by the simulation to place weapons without a renderer. */
export function bonePoint(s: SkeletonDef, p: Pose, bone: number, local: Vec3): Vec3 {
  let v = local, b = bone;
  while (b >= 0) {
    v = rotate(p, 3 + b * 4, v);
    const o = s.offset[b];
    v = { x: v.x + o.x, y: v.y + o.y, z: v.z + o.z };
    if (s.parent[b] < 0) v = { x: v.x + p[0], y: v.y + p[1], z: v.z + p[2] };
    b = s.parent[b];
  }
  return v;
}
