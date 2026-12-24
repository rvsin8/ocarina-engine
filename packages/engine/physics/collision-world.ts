import RAPIER from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../core/math';

export type SurfaceMat = 'grass' | 'dirt' | 'stone' | 'wood' | 'sand' | 'metal' | 'cloth' | 'water';
export interface Surface {
  mat: SurfaceMat;
  /** Wall can be climbed with the ladder / vine action. */
  climb?: 'ladder' | 'vines';
  /** Wall top cannot be grabbed. */
  noLedge?: boolean;
  /** Touching the floor deals damage or voids out. */
  hazard?: 'void' | 'spikes' | 'ember';
  /** Walking onto the floor leaves the scene (exits are stored on floor polygons in the reference too). */
  exit?: string;
  /** Camera line tests ignore it (railings, foliage). */
  camPass?: boolean;
  /** Invisible blocker: not walkable, only pushes. */
  invisible?: boolean;
}

export const Layer = { Floor: 1, Wall: 2, Ceiling: 4, CamPass: 8, All: 7 } as const;
const MEMBER_ALL = 0xffff;
const groups = (member: number, filter: number) => ((member << 16) | filter) >>> 0;

export interface SurfaceHit { /** Ground too steep to stand on; anything here slides downhill. */ steep?: boolean; point: Vec3; normal: Vec3; surf: Surface; dist: number; mover: Mover | null }
export interface WaterVolume { minX: number; maxX: number; minZ: number; maxZ: number; y: number; bottom: number }

/** A moving collision set (door, block, lift). Same floor/wall/ceiling split as static geometry. */
export class Mover {
  colliders: RAPIER.Collider[] = [];
  pos: Vec3; yaw: number; prevPos: Vec3; prevYaw: number;
  enabled = true;
  constructor(readonly id: string, private world: CollisionWorld, readonly body: RAPIER.RigidBody, pos: Vec3, yaw: number) {
    this.pos = { ...pos }; this.prevPos = { ...pos }; this.yaw = this.prevYaw = yaw;
  }
  moveTo(p: Vec3, yaw = this.yaw) {
    this.prevPos = { ...this.pos }; this.prevYaw = this.yaw;
    this.pos = { ...p }; this.yaw = yaw;
    this.body.setTranslation(p, false);
    this.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, false);
    this.world.dirty = true;
  }
  setEnabled(on: boolean) {
    if (on === this.enabled) return;
    this.enabled = on; for (const c of this.colliders) c.setEnabled(on); this.world.dirty = true;
  }
}

/**
 * World collision built on Rapier queries. Triangles are sorted into floor / wall / ceiling layers by
 * their normal, so "what am I standing on" and "what am I pushing against" are separate questions —
 * the property that makes the reference controller predictable on edges and steps.
 */
export class CollisionWorld {
  private world: RAPIER.World;
  private surf = new Map<number, { surf: Surface; mover: Mover | null }>();
  readonly water: WaterVolume[] = [];
  dirty = true;
  triangles = 0;

  static async init() { await RAPIER.init(); }
  constructor() { this.world = new RAPIER.World({ x: 0, y: 0, z: 0 }); }

  private addLayers(body: RAPIER.RigidBody, pos: ArrayLike<number>, idx: ArrayLike<number>, surf: Surface, mover: Mover | null) {
    const out: [number, number[]][] = [[Layer.Floor, []], [Layer.Wall, []], [Layer.Ceiling, []]];
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-6) continue;
      const y = ny / l;
      out[surf.invisible ? 1 : y > 0.5 ? 0 : y < -0.8 ? 2 : 1][1].push(idx[i], idx[i + 1], idx[i + 2]);
    }
    for (const [layer, tri] of out) {
      if (!tri.length) continue;
      const remap = new Map<number, number>(); const vs: number[] = []; const is = new Uint32Array(tri.length);
      tri.forEach((v, i) => { let n = remap.get(v); if (n === undefined) { n = vs.length / 3; remap.set(v, n); vs.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } is[i] = n; });
      const member = layer | (surf.camPass || surf.invisible ? Layer.CamPass : 0);
      const c = this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(vs), is).setCollisionGroups(groups(member, MEMBER_ALL)), body);
      this.surf.set(c.handle, { surf, mover });
      mover?.colliders.push(c);
      this.triangles += tri.length / 3;
    }
    this.dirty = true;
  }

  addStatic(pos: ArrayLike<number>, idx: ArrayLike<number>, surf: Surface) {
    this.addLayers(this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed()), pos, idx, surf, null);
  }
  addMover(id: string, pos: ArrayLike<number>, idx: ArrayLike<number>, surf: Surface, at: Vec3, yaw = 0): Mover {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const m = new Mover(id, this, body, at, yaw);
    this.addLayers(body, pos, idx, surf, m);
    m.moveTo(at, yaw);
    return m;
  }
  /** Refresh Rapier's acceleration structure after geometry moved. */
  sync() { if (this.dirty) { this.world.timestep = 1e-4; this.world.step(); this.dirty = false; } }

  ray(from: Vec3, to: Vec3, layers: number = Layer.All, forCamera = false): SurfaceHit | null {
    this.sync();
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const l = Math.hypot(d.x, d.y, d.z);
    if (l < 1e-6) return null;
    d.x /= l; d.y /= l; d.z /= l;
    const h = this.world.castRayAndGetNormal(new RAPIER.Ray(from, d), l, false, undefined, groups(MEMBER_ALL, layers), undefined, undefined,
      forCamera ? (c) => { const s = this.surf.get(c.handle)!.surf; return !(s.camPass || s.invisible); } : undefined);
    if (!h) return null;
    const s = this.surf.get(h.collider.handle)!;
    const n = { x: h.normal.x, y: h.normal.y, z: h.normal.z };
    if (n.x * d.x + n.y * d.y + n.z * d.z > 0) { n.x = -n.x; n.y = -n.y; n.z = -n.z; }
    const t = h.timeOfImpact;
    return { point: { x: from.x + d.x * t, y: from.y + d.y * t, z: from.z + d.z * t }, normal: n, surf: s.surf, dist: t, mover: s.mover };
  }
  /** Highest floor at or below `fromY`. */
  floor(x: number, fromY: number, z: number, depth = 4000): SurfaceHit | null {
    const a = { x, y: fromY, z }, b = { x, y: fromY - depth, z }, f = this.ray(a, b, Layer.Floor);
    if (f) return f;
    // Banks and cliff faces are sorted as walls. With no floor under them they are still ground, just not footing.
    const w = this.ray(a, b, Layer.Wall); return w && w.normal.y > 0.08 && !w.surf.invisible ? { ...w, steep: true } : null;
  }
  ceiling(x: number, fromY: number, z: number, height: number): SurfaceHit | null {
    return this.ray({ x, y: fromY, z }, { x, y: fromY + height, z }, Layer.Ceiling);
  }

  /** Push a sphere horizontally out of wall triangles. Mutates `p`; returns the deepest wall touched. */
  pushOut(p: Vec3, height: number, radius: number, stepUp = 0): SurfaceHit | null {
    this.sync();
    const ball = new RAPIER.Ball(radius);
    const rot = { x: 0, y: 0, z: 0, w: 1 };
    let best: SurfaceHit | null = null, depth = 0;
    for (let iter = 0; iter < 5; iter++) {
      const c = { x: p.x, y: p.y + height, z: p.z };
      let push: { n: Vec3; d: number } | null = null;
      this.world.intersectionsWithShape(c, rot, ball, (col) => {
        const k = col.contactShape(ball, c, rot, 0);
        if (!k || k.distance >= 0) return true;
        const q = k.point1; // on the wall
        if (q.y < p.y + stepUp) return true; // low enough to step onto
        let nx = c.x - q.x, nz = c.z - q.z; const ny = c.y - q.y;
        const h = Math.hypot(nx, nz);
        if (h < 1e-4) { nx = k.normal1.x; nz = k.normal1.z; } else { nx /= h; nz /= h; }
        // Horizontal travel needed for the sphere surface to clear the contact height.
        const need = Math.sqrt(Math.max(0, radius * radius - ny * ny)) - h;
        if (need > 0.001 && (!push || need > push.d)) {
          push = { n: { x: nx, y: 0, z: nz }, d: need };
          if (need > depth) { depth = need; const s = this.surf.get(col.handle)!; best = { point: { ...q }, normal: { x: nx, y: 0, z: nz }, surf: s.surf, dist: h, mover: s.mover }; }
        }
        return true;
      }, undefined, groups(MEMBER_ALL, Layer.Wall));
      const r = push as { n: Vec3; d: number } | null;
      if (!r) break;
      p.x += r.n.x * (r.d + 0.01); p.z += r.n.z * (r.d + 0.01);
    }
    return best;
  }
  waterAt(x: number, z: number, y = Infinity): WaterVolume | null {
    for (const w of this.water) if (x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ && y >= w.bottom - 1) return w;
    return null;
  }
  dispose() { this.world.free(); this.surf.clear(); }
}
