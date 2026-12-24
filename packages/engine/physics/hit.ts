import { Vec3, clamp, dot, sub, cross } from '../core/math';

/**
 * Combat volumes. Three roles, registered afresh every tick:
 *   attack – deals damage while an attack window is open
 *   hurt   – receives it (`hard` volumes deflect: shields, armour)
 *   push   – bodies that must not overlap
 */
export type Team = 'player' | 'enemy' | 'neutral' | 'hazard';
export type AttackKind = 'slash' | 'finisher' | 'thrust' | 'jump' | 'spin' | 'blade' | 'slam' | 'bolt' | 'body' | 'hazard' | 'shot';

export interface Cylinder { kind: 'cyl'; x: number; y: number; z: number; r: number; h: number }
export interface Sphere { kind: 'sph'; x: number; y: number; z: number; r: number }
/** The surface a blade swept since last tick: previous base/tip → current base/tip. */
export interface Quad { kind: 'quad'; a: Vec3; b: Vec3; c: Vec3; d: Vec3; r: number }
export type HurtShape = Cylinder | Sphere;
export type Shape = Cylinder | Sphere | Quad;

export interface Attack {
  owner: object; team: Team; shape: Shape; damage: number; type: AttackKind;
  /** Same id = same swing; a target can only be hurt once per id. */
  swing: number;
  from: Vec3;
  /** Filled by the solver. */
  connected: HitResult[];
}
export interface Hurt {
  owner: object; team: Team; shape: HurtShape; hard?: boolean; part?: string;
  taken: HitResult[];
}
export interface HitResult { attack: Attack; hurt: Hurt; point: Vec3; hard: boolean }
export interface Push { owner: object; x: number; y: number; z: number; r: number; h: number; mass: number; shove: Vec3 }
export const IMMOVABLE = Infinity;

const closestOnSeg2 = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l > 0 ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0;
  return { x: ax + dx * t, z: az + dz * t };
};

/** Exact triangle vs upright cylinder: clip to the height slab, then measure the clipped polygon in plan. */
export function triCylinder(t: [Vec3, Vec3, Vec3], cyl: Cylinder, inflate = 0): Vec3 | null {
  let poly: Vec3[] = t;
  const clip = (inside: (p: Vec3) => number) => {
    const out: Vec3[] = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], dp = inside(p), dq = inside(q);
      if (dp >= 0) out.push(p);
      if (dp >= 0 !== dq >= 0) { const k = dp / (dp - dq); out.push({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, z: p.z + (q.z - p.z) * k }); }
    }
    poly = out;
  };
  clip((p) => p.y - (cyl.y - inflate));
  if (poly.length) clip((p) => cyl.y + cyl.h + inflate - p.y);
  if (!poly.length) return null;
  const R = cyl.r + inflate;
  let sign = 0, inside = poly.length >= 3, best = Infinity, bp: Vec3 = poly[0];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const c = closestOnSeg2(cyl.x, cyl.z, p.x, p.z, q.x, q.z);
    const d = Math.hypot(c.x - cyl.x, c.z - cyl.z);
    if (d < best) { best = d; bp = { x: c.x, y: (p.y + q.y) / 2, z: c.z }; }
    const s = Math.sign((q.x - p.x) * (cyl.z - p.z) - (q.z - p.z) * (cyl.x - p.x));
    if (s) { if (sign && s !== sign) inside = false; sign = s; }
  }
  if (inside && sign) { const y = poly.reduce((a, p) => a + p.y, 0) / poly.length; return { x: cyl.x + (bp.x - cyl.x) * 0.5, y, z: cyl.z + (bp.z - cyl.z) * 0.5 }; }
  return best <= R ? bp : null;
}

export function closestOnTri(p: Vec3, a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3 || 1); return { x: a.x + ab.x * v, y: a.y + ab.y * v, z: a.z + ab.z * v }; }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6 || 1); return { x: a.x + ac.x * w, y: a.y + ac.y * w, z: a.z + ac.z * w }; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6) || 1); return { x: b.x + (c.x - b.x) * w, y: b.y + (c.y - b.y) * w, z: b.z + (c.z - b.z) * w }; }
  const dn = 1 / (va + vb + vc || 1), v = vb * dn, w = vc * dn;
  return { x: a.x + ab.x * v + ac.x * w, y: a.y + ab.y * v + ac.y * w, z: a.z + ab.z * v + ac.z * w };
}

export function overlap(a: Shape, h: HurtShape): Vec3 | null {
  if (a.kind === 'quad') {
    const tris: [Vec3, Vec3, Vec3][] = [[a.a, a.b, a.c], [a.a, a.c, a.d]];
    for (const t of tris) {
      if (h.kind === 'cyl') { const p = triCylinder(t, h, a.r); if (p) return p; }
      else { const p = closestOnTri(h, ...t); if (Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z) <= h.r + a.r) return p; }
    }
    return null;
  }
  if (a.kind === 'cyl' && h.kind === 'cyl') {
    const d = Math.hypot(a.x - h.x, a.z - h.z);
    if (d > a.r + h.r || a.y > h.y + h.h || h.y > a.y + a.h) return null;
    const k = d > 0 ? h.r / d : 0;
    return { x: h.x + (a.x - h.x) * k, y: (Math.max(a.y, h.y) + Math.min(a.y + a.h, h.y + h.h)) / 2, z: h.z + (a.z - h.z) * k };
  }
  if (a.kind === 'sph' && h.kind === 'sph') {
    const d = Math.hypot(a.x - h.x, a.y - h.y, a.z - h.z);
    return d <= a.r + h.r ? { x: (a.x + h.x) / 2, y: (a.y + h.y) / 2, z: (a.z + h.z) / 2 } : null;
  }
  const s = (a.kind === 'sph' ? a : h) as Sphere, c = (a.kind === 'cyl' ? a : h) as Cylinder;
  const y = clamp(s.y, c.y, c.y + c.h), d = Math.hypot(s.x - c.x, s.z - c.z), k = d > c.r ? c.r / d : 1;
  const q = { x: c.x + (s.x - c.x) * k, y, z: c.z + (s.z - c.z) * k };
  return Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z) <= s.r ? q : null;
}

export class HitSystem {
  attacks: Attack[] = []; hurts: Hurt[] = []; pushes: Push[] = [];
  /** Kept one tick for the debug overlay. */
  lastAttacks: Attack[] = []; lastHurts: Hurt[] = [];
  private swings = 1;
  newSwing() { return this.swings++; }

  attack(a: Omit<Attack, 'connected'>): Attack { const r: Attack = { ...a, connected: [] }; this.attacks.push(r); return r; }
  hurt(h: Omit<Hurt, 'taken'>): Hurt { const r: Hurt = { ...h, taken: [] }; this.hurts.push(r); return r; }
  push(p: Omit<Push, 'shove'>): Push { const r: Push = { ...p, shove: { x: 0, y: 0, z: 0 } }; this.pushes.push(r); return r; }

  /** Runs before actors update, so everybody reacts to contacts made with last tick's volumes. */
  solve() {
    for (const a of this.attacks) for (const h of this.hurts) {
      if (a.owner === h.owner || (a.team === h.team && a.team !== 'neutral')) continue;
      const p = overlap(a.shape, h.shape);
      if (!p) continue;
      const r: HitResult = { attack: a, hurt: h, point: p, hard: !!h.hard };
      a.connected.push(r); h.taken.push(r);
    }
    for (let i = 0; i < this.pushes.length; i++) for (let j = i + 1; j < this.pushes.length; j++) {
      const a = this.pushes[i], b = this.pushes[j];
      if (a.owner === b.owner || a.y > b.y + b.h || b.y > a.y + a.h) continue;
      let dx = b.x - a.x, dz = b.z - a.z; let d = Math.hypot(dx, dz);
      const over = a.r + b.r - d;
      if (over <= 0 || (a.mass === IMMOVABLE && b.mass === IMMOVABLE)) continue;
      if (d < 1e-4) { dx = 0; dz = 1; d = 1; }
      const share = a.mass === IMMOVABLE ? 0 : b.mass === IMMOVABLE ? 1 : b.mass / (a.mass + b.mass);
      dx /= d; dz /= d;
      a.shove.x -= dx * over * share; a.shove.z -= dz * over * share;
      b.shove.x += dx * over * (1 - share); b.shove.z += dz * over * (1 - share);
    }
    this.lastAttacks = this.attacks; this.lastHurts = this.hurts;
  }
  clear() { this.attacks = []; this.hurts = []; this.pushes = []; }
}
export const triNormal = (a: Vec3, b: Vec3, c: Vec3) => cross(sub(b, a), sub(c, a));
