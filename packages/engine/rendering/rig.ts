import * as THREE from 'three';
import { HUMANOID, QUADRUPED, SkeletonDef } from '../animation/skeleton';
import { Pose, mulQuat } from '../animation/pose';

const D = Math.PI / 180;
const ARM = /^(arm|fore|hand|fing)([LR])$/;

/**
 * Maps a simulated pose onto a GLB skeleton. Poses are authored with arms hanging, models are bound with arms
 * raised (cleaner shoulders), so arm bones are conjugated by the bind angle. Proportions come from the model.
 */
export class Rig {
  readonly def: SkeletonDef; readonly bones: (THREE.Bone | null)[]; readonly extra: Record<string, THREE.Bone> = {};
  private hipRest = new THREE.Vector3(); private legScale: number; private fix: ({ q: number[]; inv: number[]; root: boolean } | null)[];
  /** Below 1, legs swing less: floor-length gowns would otherwise be kicked through. */ stride = 1; private legs: Set<number>;
  private q = [0, 0, 0, 1]; private r = [0, 0, 0, 1];
  constructor(readonly root: THREE.Object3D, kind: 'humanoid' | 'quadruped' = 'humanoid', armBind = 42) {
    this.def = kind === 'humanoid' ? HUMANOID : QUADRUPED;
    const by = new Map<string, THREE.Bone>(); root.traverse((o) => { if ((o as THREE.Bone).isBone) by.set(o.name, o as THREE.Bone); });
    this.bones = this.def.names.map((n) => by.get(n) ?? null);
    for (const n of ['lids', 'hairB', 'skirtF', 'skirtB', 'skirtL', 'skirtR', 'jaw', 'cape']) { const b = by.get(n); if (b) this.extra[n] = b; }
    this.legs = new Set(this.def.names.flatMap((n, i) => (/^(leg|shin)[LR]$/.test(n) ? [i] : [])));
    const hips = this.bones[0]!; this.hipRest.copy(hips.position); this.legScale = hips.position.y / this.def.offset[0].y;
    this.fix = this.def.names.map((n) => { const m = ARM.exec(n); if (!m || kind !== 'humanoid') return null; const a = (m[2] === 'L' ? -1 : 1) * armBind * D / 2; return { q: [0, 0, Math.sin(a), Math.cos(a)], inv: [0, 0, -Math.sin(a), Math.cos(a)], root: m[1] === 'arm' }; });
  }
  bone(n: string) { const i = this.def.index[n]; return i === undefined ? this.extra[n] ?? null : this.bones[i]; }
  private sockets = new Map<string, THREE.Group>();
  /** Attachment point in the simulation's bone frame, so gear sits where the hit volumes say it is. */
  socket(n: string): THREE.Group {
    let g = this.sockets.get(n); if (g) return g; g = new THREE.Group(); const i = this.def.index[n], f = i === undefined ? null : this.fix[i]; if (f) g.quaternion.set(f.inv[0], f.inv[1], f.inv[2], f.inv[3]); (this.bone(n) ?? this.root).add(g); this.sockets.set(n, g); return g;
  }
  /** Layer an authored turn, in the parent space. */
  add(name: string, pitch: number, yaw: number, roll: number) {
    this.bone(name)?.quaternion.premultiply(E(pitch,yaw,roll));
  }
  /** Angles in the animation library's unbound arm convention (degrees). */
  arm(side: 'L' | 'R', mix: number, pitch: number, elbow: number, spread: number, twist: number, fingers: number) {
    const g = side === 'L' ? 1 : -1;
    const fix = this.fix[this.def.index['arm'+side]];
    if (!fix) return;
    bind.fromArray(fix.q);
    unbind.fromArray(fix.inv);
    this.bone('arm'+side)?.quaternion.slerp(E(pitch*D,twist*g*D,spread*g*D).multiply(bind),mix);
    this.bone('fore'+side)?.quaternion.slerp(E(elbow*D,0,0).premultiply(unbind).multiply(bind),mix);
    this.bone('hand'+side)?.quaternion.slerp(E(0,0,0),mix);
    this.curl(side,-fingers,mix);
  }
  /** Fingers curl across the palm, about an axis running from the
   * little knuckle to the index knuckle. Scale the grip with the hand. */
  curl(side: 'L' | 'R', degrees:number, mix=1) {
    const knuckle=this.bone('fing'+side);
    knuckle?.quaternion.slerp(E(0,0,(side==='L'?-1:1)*D*degrees),mix);
    return knuckle?.position.length() ?? .085;
  }
  /** Write the blend of two simulated poses, then layer presentation-only motion on top. */
  apply(a: Pose, b: Pose, t: number, o: { lookYaw?: number; lookPitch?: number; leanPitch?: number; leanRoll?: number; blink?: number; sway?: number } = {}) {
    const hips = this.bones[0]!, k = this.legScale;
    hips.position.set(this.hipRest.x + (a[0] + (b[0] - a[0]) * t) * k, this.hipRest.y + (a[1] + (b[1] - a[1]) * t) * k, this.hipRest.z + (a[2] + (b[2] - a[2]) * t) * k);
    const q = this.q, r = this.r;
    for (let i = 0; i < this.bones.length; i++) {
      const bone = this.bones[i]; if (!bone) continue;
      const j = 3 + i * 4, s = a[j] * b[j] + a[j + 1] * b[j + 1] + a[j + 2] * b[j + 2] + a[j + 3] * b[j + 3] < 0 ? -t : t, u = 1 - t;
      let x = a[j] * u + b[j] * s, y = a[j + 1] * u + b[j + 1] * s, z = a[j + 2] * u + b[j + 2] * s, w = a[j + 3] * u + b[j + 3] * s; const l = 1 / (Math.hypot(x, y, z, w) || 1); x *= l; y *= l; z *= l; w *= l;
      if (this.stride < 1 && this.legs.has(i)) { const g = w < 0 ? -this.stride : this.stride; x *= g; y *= g; z *= g; w = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)); }
      const f = this.fix[i];
      if (f) { q[0] = x; q[1] = y; q[2] = z; q[3] = w; mulQuat(q, 0, f.q, 0, r, 0); if (!f.root) { const c = r.slice(); mulQuat(f.inv, 0, c, 0, r, 0); } bone.quaternion.set(r[0], r[1], r[2], r[3]); } else bone.quaternion.set(x, y, z, w);
    }
    if (o.lookYaw || o.lookPitch) { for (const [n, m] of [['neck', 0.35], ['head', 0.55], ['chest', 0.1]] as const) { const b2 = this.bone(n); if (b2) b2.quaternion.premultiply(E(o.lookPitch! * m, o.lookYaw! * m, 0)); } }
    if (o.leanPitch || o.leanRoll) this.bone('spine')?.quaternion.premultiply(E(o.leanPitch ?? 0, 0, o.leanRoll ?? 0));
    if (this.extra.lids) this.extra.lids.rotation.x = (o.blink ?? 0) * 0.95;
    if (this.extra.skirtF) this.drape(o.sway ?? 0);
    if (this.extra.hairB) this.extra.hairB.rotation.x = -0.05 - (o.sway ?? 0) * 0.35;
  }
  private leg = new THREE.Vector3();
  /** Long garments: four panels follow whichever thigh pushes them. */
  private drape(sway: number) {
    let f = 0, bk = 0, l = 0, r = 0;
    for (const n of ['L', 'R'] as const) { const b = this.bone('leg' + n)!; const v = this.leg.set(0, -1, 0).applyQuaternion(b.quaternion); const p = Math.atan2(v.z, -v.y), s = Math.atan2(v.x, Math.hypot(v.y, v.z)); f = Math.max(f, p); bk = Math.min(bk, p); if (n === 'L') l = Math.max(l, s); else r = Math.min(r, s); }
    this.extra.skirtF.rotation.x = -f * 0.72; this.extra.skirtB.rotation.x = -bk * 0.72 + sway * 0.25; this.extra.skirtL.rotation.set(-(f + bk) * 0.3, 0, l * 0.8 + 0.02); this.extra.skirtR.rotation.set(-(f + bk) * 0.3, 0, r * 0.8 - 0.02);
  }
}
const bind = new THREE.Quaternion(), unbind = new THREE.Quaternion();
const e = new THREE.Euler(), qq = new THREE.Quaternion();
const E = (x: number, y: number, z: number) => qq.setFromEuler(e.set(x, y, z, 'YXZ'));
