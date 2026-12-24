import type { SkeletonDef } from './skeleton';
import { Pose, bonePoint, eulerQuat, newPose } from './pose';

/** [frame, x°, y°, z°] — frames are on a 30 fps timeline; clips advance 1.5 frames per tick at speed 1. */
export type Key = [number, number, number, number];
export interface ClipData { len: number; loop?: boolean; /** Re-seat the hips so the lowest foot touches y=0 (root.y becomes a hop height). */ ground?: boolean; /** bone → keys; `root` holds metres. */ tracks: Record<string, Key[]> }
export interface Clip { name: string; len: number; loop: boolean; ground: boolean; tracks: { bone: number; keys: Key[] }[]; skel: SkeletonDef }

export function compileClip(skel: SkeletonDef, name: string, d: ClipData): Clip {
  const tracks = Object.entries(d.tracks).map(([b, keys]) => {
    const bone = b === 'root' ? -1 : skel.index[b];
    if (bone === undefined) throw new Error(`clip ${name}: unknown bone ${b}`);
    return { bone, keys: [...keys].sort((p, q) => p[0] - q[0]) };
  });
  return { name, len: d.len, loop: !!d.loop, ground: !!d.ground, tracks, skel };
}

/** Monotone-ish cubic through the keys: smooth arcs, flat at repeated keys, no overshoot on holds. */
function evalKeys(k: Key[], f: number, len: number, loop: boolean, c: 1 | 2 | 3): number {
  const n = k.length;
  if (n === 1) return k[0][c];
  if (!loop) { if (f <= k[0][0]) return k[0][c]; if (f >= k[n - 1][0]) return k[n - 1][c]; }
  let i = 0; while (i < n && k[i][0] <= f) i++;
  const at = (j: number): [number, number] => { const w = Math.floor(j / n), m = ((j % n) + n) % n; return loop ? [k[m][0] + w * len, k[m][c]] : [k[Math.min(n - 1, Math.max(0, j))][0], k[Math.min(n - 1, Math.max(0, j))][c]]; };
  const [t0, p0] = at(i - 1), [t1, p1] = at(i), [ta, pa] = at(i - 2), [tb, pb] = at(i + 1);
  const h = t1 - t0 || 1, s = (p1 - p0) / h;
  const s0 = t0 > ta ? (p0 - pa) / (t0 - ta) : 0, s1 = tb > t1 ? (pb - p1) / (tb - t1) : 0;
  const m0 = s0 * s <= 0 ? 0 : (2 * s0 * s) / (s0 + s), m1 = s1 * s <= 0 ? 0 : (2 * s1 * s) / (s1 + s);
  const u = (f - t0) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * p1 + (u3 - u2) * h * m1;
}

export function sampleClip(c: Clip, frame: number, out: Pose): Pose {
  out.fill(0); for (let i = 6; i < out.length; i += 4) out[i] = 1;
  const f = c.loop ? ((frame % c.len) + c.len) % c.len : Math.min(c.len, Math.max(0, frame));
  for (const { bone, keys } of c.tracks) {
    const x = evalKeys(keys, f, c.len, c.loop, 1), y = evalKeys(keys, f, c.len, c.loop, 2), z = evalKeys(keys, f, c.len, c.loop, 3);
    if (bone < 0) { out[0] = x; out[1] = y; out[2] = z; } else eulerQuat(x, y, z, out, 3 + bone * 4);
  }
  if (c.ground) plantFeet(c.skel, out);
  return out;
}
const SOLES: [string, number][] = [['footL', 0.07], ['toeL', 0.02], ['footR', 0.07], ['toeR', 0.02]];
/** Shift the root vertically until the lowest sole rests on the ground plane. */
export function plantFeet(skel: SkeletonDef, p: Pose) {
  let lo = Infinity;
  const y = p[1]; p[1] = 0;
  for (const [b, h] of SOLES) lo = Math.min(lo, bonePoint(skel, p, skel.index[b], { x: 0, y: 0, z: 0 }).y - h);
  p[1] = y - lo;
}
/** Left/right mirrored copy: one authored slash or stride serves both sides. */
export function mirrorClip(d: ClipData, shift = 0): ClipData {
  const t: ClipData['tracks'] = {};
  for (const [b, ks] of Object.entries(d.tracks)) {
    const n = b.endsWith('L') ? b.slice(0, -1) + 'R' : b.endsWith('R') ? b.slice(0, -1) + 'L' : b;
    t[n] = ks.map(([f, x, y, z]) => [shift ? (f + shift) % d.len : f, b === 'root' ? -x : x, b === 'root' ? y : -y, b === 'root' ? z : -z] as Key);
  }
  return { ...d, tracks: t };
}
export const poseOf = (skel: SkeletonDef) => newPose(skel);
