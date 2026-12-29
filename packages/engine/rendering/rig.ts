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
  /** Write the blend of two simulated poses, then layer presentation-only motion on top. */
  apply(a: Pose, b: Pose, t: number, o: { lookYaw?: number; lookPitch?: number; leanPitch?: number; leanRoll?: number; blink?: number; sway?: number; /** Seconds, offset for each person, so no two breathe together. */ life?: number; /** 0 to 1: standing with nothing to do. */ rest?: number; /** 0 to 1: talking with nothing in the hands. */ hands?: number } = {}) {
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
    // Breath, a shifting weight and a hand that helps the words. Laid over whatever the clip is doing; the simulation never sees it.
    if (o.life !== undefined && this.def === HUMANOID) {
      const t2 = o.life, b2 = Math.sin(t2 * 1.75), slow = Math.sin(t2 * 0.43) * 0.6 + Math.sin(t2 * 0.71 + 1.3) * 0.4, st = o.rest ?? 0, add = (n: string, x: number, y: number, z: number) => this.bone(n)?.quaternion.premultiply(E(x, y, z));
      add('chest', -0.013 * b2, 0.030 * slow * st, 0.010 * slow * st); add('spine', 0.006 * b2, 0.020 * slow * st, 0.024 * slow * st); add('head', 0.010 * b2 + 0.020 * Math.sin(t2 * 0.9 + 2) * st, 0.045 * Math.sin(t2 * 0.57 + 0.7) * st, -0.028 * slow * st);
      for (const [n, g] of [['armL', 1], ['armR', -1]] as const) add(n, 0.018 * Math.sin(t2 * 1.75 + 0.8) * st, 0, g * (0.012 * b2 + 0.014 * slow * g * st));
      const h = o.hands ?? 0; if (h > 0.01) { const beat = Math.sin(t2 * 3.1) * 0.6 + Math.sin(t2 * 5.3 + 1) * 0.4, turn = 0.5 + 0.5 * Math.sin(t2 * 0.62), right = h * (0.45 + 0.55 * turn), left = h * (1 - turn) * 0.7; add('armR', (-0.34 + 0.08 * beat) * right, 0, -0.10 * right); add('foreR', (-0.92 + 0.22 * beat) * right, 0, 0); add('handR', -0.25 * right + 0.16 * beat * right, 0.5 * right, 0); add('armL', (-0.26 - 0.07 * beat) * left, 0, 0.08 * left); add('foreL', (-0.72 - 0.18 * beat) * left, 0, 0); add('handL', -0.2 * left, -0.4 * left, 0); }
    }
    if (this.extra.lids) this.extra.lids.rotation.x = (o.blink ?? 0) * 0.95;
    if (this.extra.skirtF) this.drape(o.sway ?? 0);
    if (this.extra.hairB) this.extra.hairB.rotation.x = -0.05 - (o.sway ?? 0) * 0.35;
  }
  private leg = new THREE.Vector3();
  /** Long garments: four panels follow whichever thigh pushes them. */
  private drape(sway: number) {
    let f = 0, bk = 0, l = 0, r = 0; const own = { L: 0, R: 0 };
    for (const n of ['L', 'R'] as const) { const b = this.bone('leg' + n)!; const v = this.leg.set(0, -1, 0).applyQuaternion(b.quaternion); const p = Math.atan2(v.z, -v.y), s = Math.atan2(v.x, Math.hypot(v.y, v.z)); own[n] = p; f = Math.max(f, p); bk = Math.min(bk, p); if (n === 'L') l = Math.max(l, s); else r = Math.min(r, s); }
    // The cloth goes nearly as far as the thigh behind it. When it lagged further, the leg came through it at every stride.
    this.extra.skirtF.rotation.x = -f * 0.95; this.extra.skirtB.rotation.x = -bk * 0.97 + sway * 0.12; this.extra.skirtL.rotation.set(-(own.L * 0.62 + (f + bk) * 0.1), 0, l * 0.8 + 0.03); this.extra.skirtR.rotation.set(-(own.R * 0.62 + (f + bk) * 0.1), 0, r * 0.8 - 0.03);
  }
}
const e = new THREE.Euler(), qq = new THREE.Quaternion();
const E = (x: number, y: number, z: number) => qq.setFromEuler(e.set(x, y, z, 'YXZ'));
