import { Vec3, angleDelta, lerp } from '@engine/core/math';
import { Animator } from '@engine/animation/animator';
import { Pose, blendPose, bonePoint, newPose } from '@engine/animation/pose';
import type { Actor } from '@engine/core/actor';
import type { Attack, AttackKind, Team } from '@engine/physics/hit';
import type { Play } from '../context';
import { UNITS_PER_METRE as U } from '../player/constants';

/** Model space (metres) → world for any actor. */
export function toWorld(v: Vec3, pos: Vec3, yaw: number, scale = 1): Vec3 { const c = Math.cos(yaw), s = Math.sin(yaw), k = U * scale; return { x: pos.x + (v.x * c + v.z * s) * k, y: pos.y + v.y * k, z: pos.z + (-v.x * s + v.z * c) * k }; }
const tmp = new Map<number, Pose>();
/**
 * Registers the surface a limb-mounted edge swept since last tick. The simulated skeleton, not the mesh, decides
 * where the edge is, so hits land exactly when and where the animation says they do.
 */
export function sweep(p: Play, a: Actor<Play>, an: Animator, bone: number, base: Vec3, tip: Vec3, o: { team: Team; damage: number; type: AttackKind; swing: number; r?: number; scale?: number; steps?: number }): Attack[] {
  const n = o.steps ?? 3, out: Attack[] = []; let pose = tmp.get(an.pose.length); if (!pose) tmp.set(an.pose.length, (pose = newPose(an.skel)));
  const at = (q: Pose, k: number) => { const pos = { x: lerp(a.prevPos.x, a.pos.x, k), y: lerp(a.prevPos.y, a.pos.y, k), z: lerp(a.prevPos.z, a.pos.z, k) }, yaw = a.prevYaw + angleDelta(a.prevYaw, a.yaw) * k; return [toWorld(bonePoint(an.skel, q, bone, base), pos, yaw, o.scale), toWorld(bonePoint(an.skel, q, bone, tip), pos, yaw, o.scale)] as const; };
  let [b0, t0] = at(an.prevPose, 0);
  for (let i = 1; i <= n; i++) { const [b1, t1] = at(blendPose(an.prevPose, an.pose, i / n, pose), i / n); out.push(p.hits.attack({ owner: a, team: o.team, damage: o.damage, type: o.type, swing: o.swing, from: a.pos, shape: { kind: 'quad', a: b0, b: t0, c: t1, d: b1, r: o.r ?? 3 } })); b0 = b1; t0 = t1; }
  return out;
}
