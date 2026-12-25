import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '@engine/core/rng';
import type { Assets } from './assets';
import { leafDepth, patch } from './look';

interface Buf { p: number[]; n: number[]; u: number[]; c: number[]; i: number[] }
const buf = (): Buf => ({ p: [], n: [], u: [], c: [], i: [] });
const geo = (b: Buf) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); g.computeBoundingSphere(); return g; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Two-sided card with a chosen shading normal: foliage lit as a volume rather than as paper. */
function card(b: Buf, at: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, w: number, h: number, n: (p: THREE.Vector3) => THREE.Vector3, col: (p: THREE.Vector3) => number[], pivot = 0.5) { const k = b.p.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = at.clone().addScaledVector(right, (u - 0.5) * w).addScaledVector(up, (v - pivot) * h), m = n(p), c = col(p); b.p.push(p.x, p.y, p.z); b.n.push(m.x, m.y, m.z); b.u.push(u, v); b.c.push(...c); } b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
function limb(b: Buf, pts: THREE.Vector3[], r: number[], seg = 8) { const base = b.p.length / 3; pts.forEach((p, i) => { const t = (pts[i + 1] ?? p).clone().sub(pts[i - 1] ?? p).normalize(), x = V(1, 0, 0.3).cross(t).normalize(), y = t.clone().cross(x); for (let j = 0; j <= seg; j++) { const a = (j / seg) * 6.2832, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); const q = p.clone().addScaledVector(n, r[i] * (1 + 0.10 * Math.sin(a * 3 + i))); b.p.push(q.x, q.y, q.z); b.n.push(n.x, n.y, n.z); b.u.push((j / seg) * Math.max(1, Math.round(r[0] / 6)), q.y / 70); const k = 0.55 + 0.45 * Math.min(1, i / 2); b.c.push(k, k, k); } }); for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j, c = a + seg + 1; b.i.push(a, a + 1, c, c, a + 1, c + 1); } }
export interface Tree { wood: THREE.BufferGeometry; leaf: THREE.BufferGeometry; tex: string; tint: [string, string]; core?: THREE.BufferGeometry }
/** Broadleaf crown: overlapping blobs of leaf cards on real branches. */
function broadleaf(seed: number, o: { h: number; r: number; spread: number; blobs: number; crown: number; cards: number; size: number; tex: string; tint: [string, string]; lean?: number }): Tree {
  const g = new Rng(seed), w = buf(), l = buf(), top = V(g.range(-8, 8) * (o.lean ?? 1), o.h, g.range(-8, 8)); limb(w, [V(0, -10, 0), V(0, 6, 0), V(top.x * 0.3 + 3, o.h * 0.45, top.z * 0.2), top.clone(), top.clone().add(V(4, o.h * 0.35, 0))], [o.r * 1.7, o.r * 1.12, o.r * 0.86, o.r * 0.62, o.r * 0.2], 10);
  const blobs: { c: THREE.Vector3; r: number }[] = [{ c: top.clone().add(V(0, o.crown * 0.62, 0)), r: o.crown * 0.74 }]; for (let i = 0; i < o.blobs; i++) { const a = (i / o.blobs) * 6.2832 + g.range(-0.3, 0.3), d = o.spread * g.range(0.75, 1.1), c = top.clone().add(V(Math.cos(a) * d, g.range(-0.06, 0.5) * o.crown, Math.sin(a) * d)); blobs.push({ c, r: o.crown * g.range(0.48, 0.66) }); limb(w, [V(top.x * 0.3 + 3, o.h * 0.5, top.z * 0.2), V().lerpVectors(top, c, 0.4), c], [o.r * 0.42, o.r * 0.28, o.r * 0.1], 6); }
  const mid = top.clone().add(V(0, o.crown * 0.25, 0)), lo = top.y - o.crown * 0.6, hi = top.y + o.crown * 1.35; const nrm = (c: THREE.Vector3) => (p: THREE.Vector3) => p.clone().sub(c).normalize().multiplyScalar(0.7).add(p.clone().sub(mid).normalize().multiplyScalar(0.6)).add(V(0, 0.25, 0)).normalize();
  const cores: THREE.BufferGeometry[] = []; for (const b of blobs) { const n = Math.round(o.cards * (b.r / o.crown) ** 2 * 1.6), shade = g.range(0.9, 1.08); for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + seed, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q), p = b.c.clone().addScaledVector(d, b.r * g.range(0.72, 1)), rt = V(g.range(-1, 1), g.range(-1, 1), g.range(-1, 1)).cross(d).normalize(), up = d.clone().cross(rt).addScaledVector(d, 0.35).normalize(); card(l, p, rt, up, o.size * g.range(0.8, 1.2), o.size * g.range(0.8, 1.2), nrm(b.c), (v) => { const t = Math.min(1, Math.max(0, (v.y - lo) / (hi - lo))), k = (0.42 + 0.66 * t) * shade; return [k, k, k]; }); } const ico = new THREE.IcosahedronGeometry(b.r * 0.78, 1); ico.translate(b.c.x, b.c.y, b.c.z); cores.push(ico); }
  const core = mergeGeometries(cores)!; core.deleteAttribute('uv'); return { wood: geo(w), leaf: geo(l), tex: o.tex, tint: o.tint, core };
}
/** Conifer: overlapping skirts of drooping boughs around solid dark cones, so it never reads as see-through. */
function pine(seed: number): Tree {
  const g = new Rng(seed), w = buf(), l = buf(), H = 330, T = 9, cores: THREE.BufferGeometry[] = []; limb(w, [V(0, -10, 0), V(0, 20, 0), V(2, H * 0.5, 1), V(0, H, 0)], [15, 10, 6.5, 1], 8);
  for (let i = 0; i < T; i++) {
    const t = i / (T - 1), y = 58 + t * (H - 82), R = 92 * (1 - t) ** 0.9 + 15, n = Math.round(12 - t * 5), h = R * 0.95 + 18; const cone = new THREE.ConeGeometry(R * 0.74, h, 9, 1, true); cone.translate(0, y + h * 0.22, 0); cores.push(cone);
    for (const [ring, out, droop] of [[0, 1, 0.46], [1, 0.72, 0.16]] as const) for (let j = 0; j < n; j++) { const a = ((j + ring * 0.5) / n) * 6.2832 + i * 1.7 + g.range(-0.12, 0.12), d = V(Math.cos(a), -droop + t * 0.35, Math.sin(a)).normalize(), rt = V(-Math.sin(a), g.range(-0.3, 0.3), Math.cos(a)).normalize(); card(l, V(0, y + ring * R * 0.26, 0).addScaledVector(d, R * 0.56 * out), rt, d, R * 1.05 + 9, R * 1.12 * out + 8, (p) => V(p.x, 30 + (p.y - y) * 0.5, p.z).normalize(), (p) => { const k = (0.42 + 0.60 * Math.min(1, Math.hypot(p.x, p.z) / R) ** 1.5) * (0.74 + 0.34 * t); return [k, k, k]; }); }
  }
  const core = mergeGeometries(cores)!; core.deleteAttribute('uv'); return { wood: geo(w), leaf: geo(l), tex: 'c-pine', tint: ['#2f6040', '#5f9450'], core };
}
const TREES: Record<string, () => Tree> = {
  'tree-oak': () => broadleaf(5, { h: 118, r: 13, spread: 74, blobs: 6, crown: 92, cards: 74, size: 62, tex: 'c-leaf', tint: ['#4f8230', '#9dbb45'] }), 'tree-birch': () => broadleaf(9, { h: 138, r: 7.5, spread: 42, blobs: 5, crown: 74, cards: 64, size: 48, tex: 'c-leaf2', tint: ['#7f9f3a', '#d8c552'] }),
  'tree-blossom': () => broadleaf(17, { h: 92, r: 9, spread: 66, blobs: 6, crown: 72, cards: 76, size: 48, tex: 'c-leaf2', tint: ['#f08fa8', '#ffd3dc'] }), 'tree-pine': () => pine(3),
};
function cluster(kind: string): { g: THREE.BufferGeometry; tex: string; tint: [string, string] } {
  const g = new Rng(kind.length * 13), b = buf(), up = V(0, 1, 0), dome = (c: number, s: number) => (p: THREE.Vector3) => V(p.x * s, c + p.y * 0.6, p.z * s).normalize(), sh = (h: number) => (p: THREE.Vector3) => { const k = 0.42 + 0.62 * Math.min(1, Math.max(0, p.y / h)); return [k, k, k]; };
  if (kind === 'bush') { for (let i = 0; i < 46; i++) { const y = 1 - (i + 0.5) / 46, a = i * 2.4, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q), rt = V(g.range(-1, 1), g.range(-1, 1), g.range(-1, 1)).cross(d).normalize(); card(b, V(d.x * 27, 5 + d.y * 24, d.z * 27), rt, d.clone().cross(rt).addScaledVector(d, 0.4).normalize(), 27, 27, (p) => V(p.x, p.y + 4, p.z).normalize(), sh(32)); } return { g: geo(b), tex: 'c-leaf2', tint: ['#4e7f33', '#9fb84a'] }; }
  if (kind === 'ivy') { card(b, V(0, 0, 1.5), V(1, 0, 0), V(0, 1, 0.12).normalize(), 26, 26, () => V(0, 0.45, 0.9).normalize(), () => [0.92, 0.92, 0.92]); return { g: geo(b), tex: 'c-ivy', tint: ['#3f6e2e', '#7fa03c'] }; }
  const P = { fern: [4, 44, 34, 0.42, 'c-fern', ['#4f7f36', '#8fae4a']], flower: [3, 26, 27, 0.08, 'c-flower', ['#ffffff', '#ffffff']], reed: [3, 40, 62, 0.06, 'c-reed', ['#7d9340', '#c9bd66']] }[kind] as [number, number, number, number, string, [string, string]];
  const [n, w, h, tilt, tex, tint] = P; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * (tilt > 0.2 ? 2 : 1) + 0.3, d = V(Math.sin(a), 0, Math.cos(a)); card(b, V().addScaledVector(d, tilt > 0.2 ? 5 : 0), V(Math.cos(a), 0, -Math.sin(a)), up.clone().addScaledVector(d, tilt).normalize(), w, h, dome(14, 0.5), sh(h * 0.8), 0); } return { g: geo(b), tex, tint };
}
/** Brassica-inspired silhouette for the field's ordered crop rows. Small green
 * stalk, alternating leaves, clustered four-petal yellow blossoms; original mesh.
 * It is instanced in cells, with no external model or alpha texture. */
export function mustardGeometry(): THREE.BufferGeometry {
  const b = buf();
  const green = new THREE.Color('#69913c'), deep = new THREE.Color('#426729'), yellow = new THREE.Color('#eebf28'), bright = new THREE.Color('#ffdf53');
  const face = (v: THREE.Vector3[], colors: THREE.Color[], up = V(0, 1, 0)) => {
    const k = b.p.length / 3;
    v.forEach((p, i) => { const c = colors[i]; b.p.push(p.x, p.y, p.z); b.n.push(up.x, up.y, up.z); b.u.push(i % 2, Math.max(0, p.y / 40)); b.c.push(c.r, c.g, c.b); });
    for (let i = 1; i + 1 < v.length; i++) b.i.push(k, k + i, k + i + 1);
  };
  for (const [sx, sz, h, bend] of [[-3, -1, 33, -2.8], [3, 1, 39, 2.1]]) {
    const before = b.p.length / 3;
    limb(b, [V(sx, 0, sz), V(sx + bend * .35, h * .5, sz + 1), V(sx + bend, h, sz + 1.8)], [.68, .45, .21], 4);
    for (let i = before; i < b.p.length / 3; i++) {
      const f = Math.min(1, Math.max(0, b.p[i * 3 + 1] / h)), c = deep.clone().lerp(green, f);
      b.c[i * 3] = c.r; b.c[i * 3 + 1] = c.g; b.c[i * 3 + 2] = c.b; b.u[i * 2 + 1] = f;
    }
    for (let j = 0; j < 4; j++) {
      const t = .22 + j * .15, angle = j * 2.37 + sx * .4, base = V(sx + bend * t, h * t, sz + t * 1.8), d = V(Math.cos(angle), .30, Math.sin(angle)), side = V(-Math.sin(angle), 0, Math.cos(angle));
      const len = 9.5 * (1 - t * .46), width = 3.3 * (1 - t * .35), mid = base.clone().addScaledVector(d, len * .50);
      face([base, mid.clone().addScaledVector(side, width), base.clone().addScaledVector(d, len), mid.clone().addScaledVector(side, -width)], [deep, green, green, deep]);
    }
    // Five tapered inflorescence florets at distinct heights/angles.
    for (let j = 0; j < 5; j++) {
      const a = j * 2.39996, r = (j < 3 ? 2.8 : 1.1), cy = h - 6 + j * 1.55, center = V(sx + bend * (cy / h) + Math.cos(a) * r, cy, sz + 1.8 + Math.sin(a) * r);
      for (let k = 0; k < 4; k++) {
        const u = a + k * Math.PI / 2, d = V(Math.cos(u), .28 + .22 * (k % 2), Math.sin(u)).normalize(), side = V(-Math.sin(u), 0, Math.cos(u));
        const root = center.clone().addScaledVector(d, .3), mid = center.clone().addScaledVector(d, 2.05), tip = center.clone().addScaledVector(d, 3.25);
        face([root, mid.clone().addScaledVector(side, 1.55), tip, mid.clone().addScaledVector(side, -1.55)], [yellow, bright, bright, yellow]);
      }
    }
  }
  return geo(b);
}

export const FOLIAGE = new Set(['mustard', 'tree-oak', 'tree-birch', 'tree-blossom', 'tree-pine', 'bush', 'ivy', 'fern', 'flower', 'reed']);
interface Part { g: THREE.BufferGeometry; m: THREE.Material; depth?: THREE.Material; shadow: boolean; tint?: [THREE.Color, THREE.Color] }
/** Geometry and materials for each plant; built once, shared by every scene. */
export class FoliageKit {
  private parts = new Map<string, Part[]>(); constructor(private a: Assets) {}
  get(id: string): Part[] {
    let p = this.parts.get(id); if (p) return p; const leaf = (tex: string, rough = 0.85, side: THREE.Side = THREE.DoubleSide) => { const map = this.a.texture(tex, { repeat: false }); const m = patch(new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side, vertexColors: true, roughness: rough, envMapIntensity: 0.5 }), { wind: id === 'ivy' ? 'none' : 'leaf', wrap: 0.45, rim: 0.1, key: 'leaf', normal: '#ifdef DOUBLE_SIDED\nnormal *= faceDirection;\n#endif', pars: '', emissive: 'float thru = pow(saturate(dot(normalize(vWPos - cameraPosition), uSunDir)), 3.); totalEmissiveRadiance += diffuseColor.rgb * uFogSun * thru * .55;' }); m.shadowSide = THREE.DoubleSide; return { m, depth: leafDepth(map, id !== 'ivy') }; }; const C = (t: [string, string]): [THREE.Color, THREE.Color] => [new THREE.Color(t[0]), new THREE.Color(t[1])];
    if (id === 'mustard') {
      const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, envMapIntensity: .45 }), { key: 'mustard', wind: 'leaf', wrap: .34, rim: .04 });
      // Small nearby plants do not cast animated shadows, keeping the draw cost bounded.
      p = [{ g: mustardGeometry(), m, shadow: false }];
    } else if (TREES[id]) { const t = TREES[id](), bark = patch(new THREE.MeshStandardMaterial({ map: this.a.texture('bark'), normalMap: this.a.texture('bark-n', { srgb: false }), vertexColors: true, roughness: 0.95, color: id === 'tree-birch' ? '#e9e2d4' : id === 'tree-blossom' ? '#b9937f' : '#c9ad93' }), { key: 'bark' }), L = leaf(t.tex); p = [{ g: t.wood, m: bark, shadow: true }, { g: t.leaf, ...L, shadow: true, tint: C(t.tint) }]; if (t.core) { const c = t.core, n = c.getAttribute('position').count; c.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(0.30), 3)); p.push({ g: c, m: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.2 }), { key: 'core', rim: 0 }), shadow: false, tint: C(t.tint) }); } }
    else { const c = cluster(id), L = leaf(c.tex); p = [{ g: c.g, ...L, shadow: id === 'bush', tint: C(c.tint) }]; } this.parts.set(id, p); return p;
  }
}
