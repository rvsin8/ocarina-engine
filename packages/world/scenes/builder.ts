import type { Vec3 } from '@engine/core/math';
import { Rng } from '@engine/core/rng';
import type { CollisionWorld, Surface, SurfaceMat, WaterVolume } from '@engine/physics/collision-world';
import type { Play, PlayActor } from '@gameplay/context';

/** Material slots; the renderer decides what each one looks like. */
export type Mat = 'plaster' | 'timber' | 'planks' | 'stone' | 'brick' | 'cobble' | 'roof' | 'thatch' | 'metal' | 'gold' | 'brass' | 'tool' | 'pewter' | 'cloth' | 'glass' | 'chimney' | 'glow' | 'paint' | 'crystal' | 'moss' | 'dark' | 'leaf' | 'bark' | 'tile' | 'ember' | 'photo' | 'siblings' | 'rock' | 'dirt' | 'front' | 'brickpale';
const SURF_OF: Partial<Record<Mat, SurfaceMat>> = { timber: 'wood', planks: 'wood', bark: 'wood', metal: 'metal', gold: 'metal', cloth: 'cloth', moss: 'grass', leaf: 'grass', thatch: 'wood' };

export interface Batch { mat: Mat; pos: number[]; nrm: number[]; uv: number[]; col: number[]; idx: number[] }
export interface Solid { surf: Surface; pos: number[]; idx: number[] }
export interface Instance { x: number; y: number; z: number; yaw: number; s: number; sy?: number; tint?: number; tilt?: number; /** A named Punjabi tree for the art layer. */ species?: string }
export interface LightDef { x: number; y: number; z: number; color: string; power: number; radius: number; flicker?: number }
export interface TerrainDef { x0: number; z0: number; cell: number; nx: number; nz: number; h: Float32Array; splat: Float32Array; }
export interface Env {
  sky: 'day' | 'gold' | 'dusk' | 'cave'; /** Own sky colours: zenith, middle, horizon, glow, lit cloud, shaded cloud, stars. */ pal?: readonly [string, string, string, string, string, string, number]; /** 0 clear haze, 1 full cloud. */ clouds?: number; sunset?: boolean; sun: { az: number; el: number; color: string; power: number }; ambient: { sky: string; ground: string; power: number };
  fog: { color: string; sun: string; near: number; far: number; height?: number }; exposure: number; music: string; ambience?: string; wind?: number;
}
/** A point of light visible in the air, without another real-time light or shadow map. */
export interface Halo extends Vec3 { size: number; tint: string; strength: number }
export interface SceneData {
  halos?: Halo[];
  /** Visual lift for the thin, non-colliding road surface. */
  paving?: (x: number, z: number) => number;
  id: string; name: string; env: Env; indoor: boolean;
  batches: Batch[]; solids: Solid[]; instances: Map<string, Instance[]>; lights: LightDef[]; water: (WaterVolume & { kind: 'lake' | 'sea' })[];
  /** Contact shade at the foot of buildings. */ groundEdges?: Float32Array;
  terrain: TerrainDef | null; grass: { density: number; mask: (x: number, z: number) => number; bounds: [number, number, number, number]; tint: [string, string] } | null;
  spawns: Record<string, { pos: Vec3; yaw: number }>; actors: ((p: Play) => PlayActor | PlayActor[])[]; height: (x: number, z: number) => number;
  /** Things built once and set down many times: parked cars, fire escapes. */ repeats?: Map<string, { make: (b: SceneBuilder) => void; list: Instance[]; far: number; shadow: boolean; near?: boolean }>;
  far?: { kind: 'mountains' | 'none' }; /** Models that join later without being on stage at the start. */ preload?: string[]; /** Moving water along a line: a canal, a furrow. */ streams?: { pts: [number, number, number][]; half: number; speed?: number }[]; /** Walkable grid for villagers. */ nav?: import('@gameplay/papa/nav').Nav; /** Looping sounds that live at a place. */ beds?: import('@engine/audio/karwal').Bed[]; onTick?: (p: Play) => void; decals: { x: number; y: number; z: number; w: number; d: number; yaw: number; kind: string }[];
}
interface Opt { mat?: Mat; tint?: string | number[]; yaw?: number; bevel?: number; uv?: number; solid?: boolean | Partial<Surface>; ao?: number; pitch?: number; roll?: number }

export const rgb = (c: string | number[] | undefined): number[] => {
  if (!c) return [1, 1, 1]; if (typeof c !== 'string') return c;
  const n = parseInt(c.slice(1), 16), f = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return [f(n >> 16), f((n >> 8) & 255), f(n & 255)];
};

/**
 * Authoring surface for scenes. One call emits render geometry and matching collision, so what you see
 * is exactly what you stand on. Everything is plain arrays: scenes load headlessly in tests.
 */
export class SceneBuilder {
  private batches = new Map<Mat, Batch>(); private solids = new Map<string, Solid>();
  readonly instances = new Map<string, Instance[]>(); readonly lights: LightDef[] = []; readonly water: SceneData['water'] = [];
  readonly halos: Halo[] = [];
  readonly spawns: SceneData['spawns'] = {}; readonly actors: SceneData['actors'] = []; readonly decals: SceneData['decals'] = [];
  terrain: TerrainDef | null = null; grass: SceneData['grass'] = null; heightAt: (x: number, z: number) => number = () => 0;
  onTick?: (p: Play) => void;
  readonly rng: Rng;
  private ox = 0; private oy = 0; private oz = 0; private oyaw = 0; private stack: number[][] = [];
  constructor(seed = 7) { this.rng = new Rng(seed); }

  /** Author children in a local frame. */
  at(x: number, y: number, z: number, yaw: number, fn: () => void) {
    this.stack.push([this.ox, this.oy, this.oz, this.oyaw]); const w = this.world(x, y, z); [this.ox, this.oy, this.oz] = [w.x, w.y, w.z]; this.oyaw += yaw; fn(); [this.ox, this.oy, this.oz, this.oyaw] = this.stack.pop()!;
  }
  world(x: number, y: number, z: number): Vec3 { const c = Math.cos(this.oyaw), s = Math.sin(this.oyaw); return { x: this.ox + x * c + z * s, y: this.oy + y, z: this.oz - x * s + z * c }; }
  get yaw() { return this.oyaw; }
  /** Neighbourhood label: big maps split their meshes by it, so what is out of sight is not drawn. */ region = '';
  batch(m: Mat): Batch { const k = (m + this.region) as Mat; let b = this.batches.get(k); if (!b) this.batches.set(k, (b = { mat: m, pos: [], nrm: [], uv: [], col: [], idx: [] })); return b; }

  /** Convex or arbitrary polygon soup in the local frame. */
  poly(mat: Mat, verts: Vec3[], tris: number[][], o: Opt & { nrm?: Vec3[]; uvs?: number[][]; cols?: number[][] } = {}) {
    const b = this.batch(mat), base = b.pos.length / 3, t = rgb(o.tint), c = Math.cos(this.oyaw), s = Math.sin(this.oyaw);
    if (o.nrm) {
      // Smooth meshes share vertices across faces. Project along the local diagonal
      // when the artist supplied no UVs. A constant UV can yield NaNs in anisotropic
      // texture lookups on some GPUs, which bloom then spreads across the frame.
      const u = o.uv ?? 72;
      verts.forEach((v, i) => {
        const w = this.world(v.x, v.y, v.z), n = o.nrm![i], k = o.cols?.[i] ?? [1, 1, 1];
        b.pos.push(w.x, w.y, w.z);
        b.nrm.push(n.x * c + n.z * s, n.y, -n.x * s + n.z * c);
        const uv = o.uvs?.[i];
        if (uv) b.uv.push(uv[0], uv[1]);
        else b.uv.push((v.x - v.z) * Math.SQRT1_2 / u, (2 * v.y - v.x - v.z) / (Math.sqrt(6) * u));
        b.col.push(t[0] * k[0], t[1] * k[1], t[2] * k[2]);
      });
      for (const f of tris) b.idx.push(base + f[0], base + f[1], base + f[2]);
    } else {
      const u = o.uv ?? 72; let k = base;
      for (const f of tris) {
        const [p, q, r] = f.map((i) => verts[i]);
        const ux = q.x - p.x, uy = q.y - p.y, uz = q.z - p.z, vx = r.x - p.x, vy = r.y - p.y, vz = r.z - p.z;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        for (const v of [p, q, r]) {
          const w = this.world(v.x, v.y, v.z); b.pos.push(w.x, w.y, w.z); b.nrm.push(nx * c + nz * s, ny, -nx * s + nz * c);
          if (Math.abs(ny) > 0.75) b.uv.push(v.x / u, v.z / u); else if (Math.abs(nx) > Math.abs(nz)) b.uv.push(v.z / u, v.y / u); else b.uv.push(v.x / u, v.y / u);
          b.col.push(t[0], t[1], t[2]);
        }
        b.idx.push(k, k + 1, k + 2); k += 3;
      }
    }
    if (o.solid !== false) this.solid(verts, tris, this.surfFor(mat, o.solid));
  }
  private surfFor(mat: Mat, s?: boolean | Partial<Surface>): Surface { return { mat: SURF_OF[mat] ?? 'stone', ...(typeof s === 'object' ? s : {}) }; }
  /** Collision only. */
  solid(verts: Vec3[], tris: number[][], surf: Surface) {
    const key = JSON.stringify(surf); let s = this.solids.get(key); if (!s) this.solids.set(key, (s = { surf, pos: [], idx: [] }));
    const base = s.pos.length / 3; for (const v of verts) { const w = this.world(v.x, v.y, v.z); s.pos.push(w.x, w.y, w.z); } for (const f of tris) s.idx.push(base + f[0], base + f[1], base + f[2]);
  }
  /** Original rectangular collision volume for a prop with open legs. */
  boxCollider(x:number,y:number,z:number,w:number,h:number,d:number,mat:Mat) {
    const corners = [-1,1].flatMap(i => [-1,1].flatMap(j => [-1,1].map(k =>
      ({x:x+i*w/2,y:y+h/2+j*h/2,z:z+k*d/2}))));
    this.solid(corners,BOX_TRIS,this.surfFor(mat));
  }
  /** Box centred on x/z, sitting on y. Edges are chamfered so they catch light. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, o: Opt = {}) {
    const mat = o.mat ?? 'stone', b = Math.min(o.bevel ?? 1.4, w * 0.3, h * 0.3, d * 0.3);
    this.at(x, y, z, o.yaw ?? 0, () => {
      const rot = this.tilt(o.pitch ?? 0, o.roll ?? 0, h / 2);
      const X = w / 2, Z = d / 2, ch = this.chamfer(X, h / 2, Z, b, o.uv ?? 72, h, o.ao ?? 0.22);
      if (mat === 'timber' && Math.max(w, d) > h * 1.3) { const u = o.uv ?? 72, lx = w >= d; ch.v.forEach((p, i) => { const a = lx ? p.x : p.z, c = Math.abs(ch.n[i].y) > 0.6 ? (lx ? p.z : p.x) : p.y; ch.uv[i] = [c / u, a / u]; }); } // grain follows the beam
      this.poly(mat, ch.v.map((p) => rot(p, true)), ch.t, { ...o, nrm: ch.n.map((p) => rot(p, false)), uvs: ch.uv, cols: ch.c, solid: false });
      if (o.solid !== false) { const c = [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) => rot({ x: i * X, y: h / 2 + j * h / 2, z: k * Z }, true)))); this.solid(c, BOX_TRIS, this.surfFor(mat, o.solid)); }
    });
  }
  private tilt(pitch: number, roll: number, cy: number) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    return (p: Vec3, point: boolean): Vec3 => { if (!pitch && !roll) return p; let y = p.y - (point ? cy : 0); const z1 = p.z * cp + y * sp; y = y * cp - p.z * sp; const x1 = p.x * cr - y * sr; y = p.x * sr + y * cr; return { x: x1, y: y + (point ? cy : 0), z: z1 }; };
  }
  private chamfer(X: number, Y: number, Z: number, b: number, u: number, h: number, ao: number) {
    const v: Vec3[] = [], n: Vec3[] = [], uv: number[][] = [], c: number[][] = [], t: number[][] = [], q = Math.SQRT1_2;
    const push = (ps: number[][], nn: number[] | number[][], uvAxis: 0 | 1 | 2) => {
      const base = v.length; ps.forEach((p, i) => { const m = (Array.isArray(nn[0]) ? (nn as number[][])[i] : nn) as number[]; v.push({ x: p[0], y: p[1] + Y, z: p[2] }); n.push({ x: m[0], y: m[1], z: m[2] }); uv.push(uvAxis === 0 ? [p[2] / u, (p[1] + Y) / u] : uvAxis === 1 ? [p[0] / u, p[2] / u] : [p[0] / u, (p[1] + Y) / u]); const k = 1 - ao * Math.max(0, 1 - (p[1] + Y) / Math.min(h, 40)); c.push([k, k, k]); });
      const [A, B, C] = ps, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], m0 = (Array.isArray(nn[0]) ? (nn as number[][])[0] : nn) as number[];
      const f = (e1[1] * e2[2] - e1[2] * e2[1]) * m0[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * m0[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * m0[2];
      for (let i = 1; i + 1 < ps.length; i++) t.push(f > 0 ? [base, base + i, base + i + 1] : [base, base + i + 1, base + i]);
    };
    const S = [-1, 1], x = X - b, y = Y - b, z = Z - b;
    for (const s of S) { push([[s * X, -y, -z], [s * X, y, -z], [s * X, y, z], [s * X, -y, z]], [s, 0, 0], 0); push([[-x, s * Y, -z], [x, s * Y, -z], [x, s * Y, z], [-x, s * Y, z]], [0, s, 0], 1); push([[-x, -y, s * Z], [x, -y, s * Z], [x, y, s * Z], [-x, y, s * Z]], [0, 0, s], 2); }
    if (b > 0.05) for (const i of S) for (const j of S) {
      push([[i * X, j * y, -z], [i * X, j * y, z], [i * x, j * Y, z], [i * x, j * Y, -z]], [i * q, j * q, 0], 0);
      push([[-x, i * Y, j * z], [x, i * Y, j * z], [x, i * y, j * Z], [-x, i * y, j * Z]], [0, i * q, j * q], 2);
      push([[i * X, -y, j * z], [i * X, y, j * z], [i * x, y, j * Z], [i * x, -y, j * Z]], [i * q, 0, j * q], 0);
      for (const k of S) push([[i * X, j * y, k * z], [i * x, j * Y, k * z], [i * x, j * y, k * Z]], [i * 0.577, j * 0.577, k * 0.577], 0);
    }
    return { v, n, uv, c, t };
  }
  /** Upright cylinder / cone frustum with smooth sides. */
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, o: Opt & { seg?: number; caps?: boolean; open?: boolean } = {}) {
    const n = o.seg ?? 16, vs: Vec3[] = [], ns: Vec3[] = [], uv: number[][] = [], cs: number[][] = [], t: number[][] = [], u = o.uv ?? 72, sl = (r0 - r1) / h, il = 1 / Math.hypot(1, sl);
    this.at(x, y, z, o.yaw ?? 0, () => {
      const rot = this.tilt(o.pitch ?? 0, o.roll ?? 0, h / 2);
      for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (const j of [0, 1]) { const r = j ? r1 : r0; vs.push(rot({ x: c * r, y: j * h, z: s * r }, true)); ns.push(rot({ x: c * il, y: sl * il, z: s * il }, false)); uv.push([(i / n) * Math.max(1, Math.round((Math.PI * 2 * r0) / u)), (j * h) / u]); const k = j ? 1 : 1 - (o.ao ?? 0.22); cs.push([k, k, k]); } }
      for (let i = 0; i < n; i++) { const a = i * 2; t.push([a, a + 1, a + 2], [a + 2, a + 1, a + 3]); }
      if (!o.open) for (const j of [0, 1]) { const r = j ? r1 : r0; if (r < 0.01) continue; const base = vs.length; vs.push(rot({ x: 0, y: j * h, z: 0 }, true)); ns.push(rot({ x: 0, y: j ? 1 : -1, z: 0 }, false)); uv.push([0, 0]); cs.push([1, 1, 1]); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; vs.push(rot({ x: Math.cos(a) * r, y: j * h, z: Math.sin(a) * r }, true)); ns.push(rot({ x: 0, y: j ? 1 : -1, z: 0 }, false)); uv.push([(Math.cos(a) * r) / u, (Math.sin(a) * r) / u]); cs.push([1, 1, 1]); } for (let i = 1; i <= n; i++) t.push(j ? [base, base + i + 1, base + i] : [base, base + i, base + i + 1]); }
      this.poly(o.mat ?? 'stone', vs, t, { ...o, nrm: ns, uvs: uv, cols: cs });
    });
  }
  /** Lathe profile [radius, height] pairs around Y. */
  lathe(x: number, y: number, z: number, prof: [number, number][], o: Opt & { seg?: number } = {}) { for (let i = 0; i + 1 < prof.length; i++) { const [r0, h0] = prof[i], [r1, h1] = prof[i + 1]; if (Math.abs(h1 - h0) < 0.01) continue; this.cyl(x, y + h0, z, r0, r1, h1 - h0, { ...o, ao: 0, open: i > 0 && i + 2 < prof.length }); } }
  /** Gabled roof prism with overhang; ridge along local X. */
  gable(x: number, y: number, z: number, w: number, d: number, h: number, thick: number, o: Opt = {}) {
    this.at(x, y, z, o.yaw ?? 0, () => {
      const len = Math.hypot(d / 2, h), a = Math.atan2(h, d / 2);
      for (const s of [1, -1]) this.box(0, h / 2 - thick / 2, (s * d) / 4, w, thick, len, { mat: o.mat ?? 'roof', tint: o.tint, pitch: s * a, bevel: 2, uv: o.uv ?? 60, ao: 0, solid: { noLedge: true } });
    });
  }
  tri(mat: Mat, a: Vec3, b: Vec3, c: Vec3, o: Opt = {}) { this.poly(mat, [a, b, c], [[0, 1, 2], [0, 2, 1]], o); }
  /** Flight of steps rising toward local +Z. */
  stairs(x: number, y: number, z: number, w: number, rise: number, run: number, n: number, o: Opt = {}) {
    this.at(x, y, z, o.yaw ?? 0, () => {
      for (let i = 0; i < n; i++) this.box(0, 0, (i + 0.5) * run, w, (i + 1) * rise, run, { ...o, yaw: 0, solid: false, ao: 0 });
      const R = rise * n, L = run * n, X = w / 2; // smooth ramp for feet, steps for eyes
      this.solid([{ x: -X, y: 0, z: -run * 0.6 }, { x: X, y: 0, z: -run * 0.6 }, { x: X, y: R, z: L - run * 0.6 }, { x: -X, y: R, z: L - run * 0.6 }, { x: X, y: R, z: L }, { x: -X, y: R, z: L }, { x: X, y: 0, z: L }, { x: -X, y: 0, z: L }], [[0, 2, 1], [0, 3, 2], [3, 4, 2], [3, 5, 4], [1, 2, 4], [1, 4, 6], [0, 5, 3], [0, 7, 5], [5, 6, 4], [5, 7, 6]], this.surfFor(o.mat ?? 'stone', { noLedge: true, ...(typeof o.solid === 'object' ? o.solid : {}) }));
    });
  }
  ladder(x: number, y: number, z: number, h: number, yaw: number, kind: 'ladder' | 'vines' = 'ladder', w = 30) {
    this.at(x, y, z, yaw, () => {
      if (kind === 'ladder') { for (const s of [-1, 1]) this.box((s * w) / 2.4, 0, 2, 3, h + 10, 3, { mat: 'timber', solid: false, uv: 40, tint: '#d8b48a' }); for (let i = 1; i * 15 < h + 6; i++) this.box(0, i * 15 - 2, 2, w * 0.8, 2.6, 2.6, { mat: 'timber', solid: false, tint: '#e2c39c' }); }
      else { const w0 = this.world(0, 0, 0); const n = Math.round((w * h) / 260); for (let i = 0; i < n; i++) { const q = this.world(this.rng.range(-w / 2, w / 2), this.rng.range(4, h), this.rng.range(0.5, 3)); this.place('ivy', q.x, q.y, q.z, this.oyaw + this.rng.range(-0.4, 0.4), this.rng.range(0.8, 1.4)); } void w0; }
      const X = w / 2 + 2; this.solid([{ x: -X, y: 0, z: 1 }, { x: X, y: 0, z: 1 }, { x: X, y: h, z: 1 }, { x: -X, y: h, z: 1 }], [[0, 1, 2], [0, 2, 3]], { mat: kind === 'ladder' ? 'wood' : 'grass', climb: kind });
    });
  }
  /** Invisible blocker. */
  fence(x0: number, z0: number, x1: number, z1: number, y: number, h: number) { this.solid([{ x: x0, y, z: z0 }, { x: x1, y, z: z1 }, { x: x1, y: y + h, z: z1 }, { x: x0, y: y + h, z: z0 }], [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]], { mat: 'stone', invisible: true }); }
  private repeats = new Map<string, { make: (b: SceneBuilder) => void; list: Instance[]; far: number; shadow: boolean; near?: boolean }>();
  /** Draw `make` here as one of many copies. Give the same key the same maker. It has no collision: add a fence where one is needed. */
  repeat(key: string, make: (b: SceneBuilder) => void, x: number, y: number, z: number, yaw = 0, s = 1, o: { far?: number; shadow?: boolean; /** Only those within `far` of the eye are drawn, chosen again as it moves. For small things scattered over a wide place. */ near?: boolean } = {}) { let q = this.repeats.get(key); if (!q) this.repeats.set(key, (q = { make, list: [], far: o.far ?? 3600, shadow: o.shadow ?? false, near: o.near })); q.list.push({ x, y, z, yaw, s }); }
  place(model: string, x: number, y: number, z: number, yaw = 0, s = 1, extra: Partial<Instance> = {}) { let l = this.instances.get(model); if (!l) this.instances.set(model, (l = [])); l.push({ x, y, z, yaw, s, ...extra }); }
  /** Same as place but in the local frame. */
  put(model: string, x: number, y: number, z: number, yaw = 0, s = 1, extra: Partial<Instance> = {}) { const w = this.world(x, y, z); this.place(model, w.x, w.y, w.z, yaw + this.oyaw, s, extra); }
  halo(x: number, y: number, z: number, size: number, tint: string, strength: number) {
    this.halos.push({ ...this.world(x, y, z), size, tint, strength });
  }
  light(x: number, y: number, z: number, color: string, power: number, radius: number, flicker = 0) { const w = this.world(x, y, z); this.lights.push({ x: w.x, y: w.y, z: w.z, color, power, radius, flicker }); }
  spawn(name: string, x: number, y: number, z: number, yaw: number) { const w = this.world(x, y, z); this.spawns[name] = { pos: w, yaw: yaw + this.oyaw }; }
  actor(make: (p: Play) => PlayActor | PlayActor[]) { this.actors.push(make); }
  /** Heightfield terrain; `splat` returns [path, rock, sand, tint] weights. */
  ground(x0: number, z0: number, x1: number, z1: number, cell: number, h: (x: number, z: number) => number, splat: (x: number, z: number, y: number, ny: number) => [number, number, number, number], surf: (x: number, z: number, s: number[]) => SurfaceMat) {
    const nx = Math.round((x1 - x0) / cell) + 1, nz = Math.round((z1 - z0) / cell) + 1, H = new Float32Array(nx * nz), S = new Float32Array(nx * nz * 4);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = h(x0 + i * cell, z0 + j * cell);
    const pos: number[] = [], by = new Map<SurfaceMat, number[]>();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + i * cell, z = z0 + j * cell, y = H[j * nx + i], e = (a: number, b: number) => H[Math.min(nz - 1, Math.max(0, b)) * nx + Math.min(nx - 1, Math.max(0, a))];
      const gx = (e(i + 1, j) - e(i - 1, j)) / (2 * cell), gz = (e(i, j + 1) - e(i, j - 1)) / (2 * cell); S.set(splat(x, z, y, 1 / Math.hypot(1, gx, gz)), (j * nx + i) * 4); pos.push(x, y, z);
    }
    for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1, m = surf(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell, [...S.subarray(a * 4, a * 4 + 4)]); let l = by.get(m); if (!l) by.set(m, (l = []));
      l.push(a, c, b, b, c, d);
    }
    for (const [mat, idx] of by) this.solids.set('terrain:' + mat, { surf: { mat, noLedge: true }, pos, idx });
    this.terrain = { x0, z0, cell, nx, nz, h: H, splat: S };
    this.heightAt = (x, z) => {
      const fx = Math.min(nx - 1.001, Math.max(0, (x - x0) / cell)), fz = Math.min(nz - 1.001, Math.max(0, (z - z0) / cell)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = H[j * nx + i], b = H[j * nx + i + 1], c = H[(j + 1) * nx + i], d = H[(j + 1) * nx + i + 1];
      return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
    };
  }
  build(id: string, name: string, env: Env, indoor: boolean, extra: Partial<SceneData> = {}): SceneData {
    return { id, name, env, indoor, ...(this.halos.length ? { halos: this.halos } : {}), batches: [...this.batches.values()], solids: [...this.solids.values()], instances: this.instances, lights: this.lights, water: this.water, terrain: this.terrain, grass: this.grass, spawns: this.spawns, actors: this.actors, height: this.heightAt, onTick: this.onTick, decals: this.decals, ...(this.repeats.size ? { repeats: this.repeats } : {}), ...extra };
  }
}
export const BOX_TRIS = [[0, 1, 3], [0, 3, 2], [4, 7, 5], [4, 6, 7], [0, 5, 1], [0, 4, 5], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]];
export function loadCollision(s: SceneData, col: CollisionWorld) { for (const k of s.solids) col.addStatic(k.pos, k.idx, k.surf); col.water.push(...s.water); col.sync(); }
/** Axis-aligned box as raw arrays, for movers. */
export function boxMesh(w: number, h: number, d: number, y0 = 0) { const p: number[] = []; for (const i of [-1, 1]) for (const j of [0, 1]) for (const k of [-1, 1]) p.push((i * w) / 2, y0 + j * h, (k * d) / 2); return { pos: p, idx: BOX_TRIS.flat() }; }
