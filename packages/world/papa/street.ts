import type { Rng } from '@engine/core/rng';
import type { Mat, SceneBuilder } from '../scenes/builder';
import type { Nav } from '@gameplay/papa/nav';
import { M } from '../karwal/geo';

/** What stands along a New York kerb in January. Everything here is invented and built from the scene builder's own parts. */
const V = (x: number, y: number, z: number) => ({ x, y, z });
/** A convex side view pushed across, leaning in toward the top. Outline in [z, y]. */
function slab(b: SceneBuilder, mat: Mat, pts: [number, number][], half: number, tint: string, inset = 0) {
  const n = pts.length, low = Math.min(...pts.map((p) => p[1])), top = Math.max(...pts.map((p) => p[1])), W = (y: number) => half - (inset * (y - low)) / Math.max(1, top - low), mz = pts.reduce((s, p) => s + p[0] / n, 0), my = pts.reduce((s, p) => s + p[1] / n, 0);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1; let ny = -dz / l, nz = dy / l; if (nz * ((p[0] + q[0]) / 2 - mz) + ny * ((p[1] + q[1]) / 2 - my) < 0) { ny = -ny; nz = -nz; } const N = V(0, ny, nz); b.poly(mat, [V(-W(p[1]), p[1], p[0]), V(W(p[1]), p[1], p[0]), V(W(q[1]), q[1], q[0]), V(-W(q[1]), q[1], q[0])], [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]], { tint, nrm: [N, N, N, N], solid: false }); }
  for (const s of [-1, 1]) { const ix: number[][] = []; for (let i = 1; i + 1 < n; i++) ix.push([0, i, i + 1], [0, i + 1, i]); b.poly(mat, pts.map((p) => V(s * W(p[1]), p[1], p[0])), ix, { tint, nrm: pts.map(() => V(s, 0.08, 0)), solid: false }); }
}
const PAINTS = ['#7a3330', '#31506d', '#8c8676', '#2e3238', '#4a6350'], SNOW = '#c9cfde';
/** A rounded hull drawn through sections along its length: [z, half width, bottom, top]. `square` near 0 is a box, 1 is an oval. */
function hull(b: SceneBuilder, mat: Mat, at: [number, number, number, number][], square: number, tint: string, lean = 0, N = 6) {
  const p = (q: number) => Math.sign(q) * Math.abs(q) ** square, ring = (z: number, w: number, y0: number, y1: number) => Array.from({ length: N + 1 }, (_, k) => { const a = Math.PI * (k / N), s = p(Math.sin(a)); return V(-p(Math.cos(a)) * (w - lean * s), y0 + (y1 - y0) * s, z); }), rows = at.map((q) => ring(...q)), v: ReturnType<typeof V>[] = [], nr: typeof v = [], ix: number[][] = [];
  rows.forEach((row, i) => row.forEach((q, k) => { const u = rows[Math.max(0, i - 1)]![k]!, w = rows[Math.min(rows.length - 1, i + 1)]![k]!, c = row[Math.max(0, k - 1)]!, d = row[Math.min(N, k + 1)]!, ax = w.x - u.x, ay = w.y - u.y, az = w.z - u.z, bx = d.x - c.x, by = d.y - c.y, n = V(-az * by, az * bx, ax * by - ay * bx), l = Math.hypot(n.x, n.y, n.z) || 1, f = n.y + (q.x * n.x) / 40 < 0 ? -1 : 1; v.push(q); nr.push(V((f * n.x) / l, (f * n.y) / l, (f * n.z) / l)); if (i && k) { const e = i * (N + 1) + k; ix.push([e, e - N - 2, e - 1], [e, e - N - 1, e - N - 2]); } }));
  // Nose and tail are closed flat.
  for (const i of [0, rows.length - 1]) { const c = v.length, z = at[i]![0], n = V(0, 0.1, i ? 1 : -1); v.push(V(0, at[i]![2], z)); nr.push(n); for (const q of rows[i]!) { v.push(q); nr.push(n); } for (let k = 1; k <= N; k++) ix.push(i ? [c, c + k + 1, c + k] : [c, c + k, c + k + 1]); } b.poly(mat, v, ix, { tint, nrm: nr, solid: false });
}
/** A flat round face standing on edge, looking along x. */
function disc(b: SceneBuilder, mat: Mat, x: number, y: number, z: number, r: number, tint: string, out: number, N = 12) {
  const v = Array.from({ length: N }, (_, k) => V(x, y + Math.cos((k / N) * 2 * Math.PI) * r, z + Math.sin((k / N) * 2 * Math.PI) * r)); b.poly(mat, v, Array.from({ length: N - 2 }, (_, k) => (out > 0 ? [0, k + 1, k + 2] : [0, k + 2, k + 1])), { tint, nrm: v.map(() => V(out, 0, 0)), solid: false });
}
/** A parked car: long bonnet, raked glass, last night's snow on the flat parts. Two materials, so a whole row of them is two draws. */
const car = (paint: string, wagon: boolean, snow: boolean) => (b: SceneBuilder) => {
  const q = (tint: string) => ({ mat: 'paint' as const, tint, bevel: 0, solid: false }), back = wagon ? 35 : 34;
  hull(b, 'paint', [[-91, 27, 16, 30], [-88, 31, 13, back - 1], [-72, 32.6, 12, back], [-40, 33, 12, 35], [30, 33, 12, 35], [52, 32.8, 12, 34], [74, 32, 12, 32.4], [87, 30.5, 13, 30], [91, 27, 16, 26]], 0.34, paint);
  hull(b, 'dark', wagon ? [[-86, 27, 33, 38], [-78, 27.4, 33, 53], [10, 27.4, 33, 54.5], [18, 27.8, 33, 51], [36, 29, 33, 35]] : [[-60, 28.6, 33, 35], [-40, 27.6, 33, 53], [-34, 27.4, 33, 54.5], [10, 27.4, 33, 54.5], [18, 27.8, 33, 51], [36, 29, 33, 35]], 0.42, '#7f90a6', 3.4);
  hull(b, 'paint', wagon ? [[-81, 23, 53, 55.4], [-74, 24, 53, 57.6], [4, 24, 53, 57.6], [14, 22.6, 52, 55]] : [[-41, 22.6, 52, 54.6], [-34, 24, 53, 57.4], [4, 24, 53, 57.6], [14, 22.6, 52, 55]], 0.5, paint);
  for (const s of [-1, 1]) { b.box(0, 13, s * 93, 64, 6.4, 5, q('#aeb3b8')); b.box(0, 21.4, s * 90.6, 32, 7, 1.6, q(s > 0 ? '#3d4146' : '#a9a796')); for (const a of [-1, 1]) { b.box(a * 22.6, 21.8, s * 90.8, s > 0 ? 11 : 13, 5.4, 1.6, q(s > 0 ? '#d8dcd8' : '#6d1a16')); disc(b, 'dark', a * 33.3, 12, s * 57, 15, '#55575c', a); b.cyl(a * 29.4, 12 - 4.5, s * 57, 12, 12, 9, { mat: 'dark', roll: -Math.PI / 2, seg: 12, solid: false }); disc(b, 'paint', a * 34.1, 12, s * 57, 6.4, '#9da2a8', a); } }
  for (const s of [-1, 1]) { b.box(s * 33.1, 26.4, 0, 0.7, 1.1, 166, q('#a7acb2')); b.box(s * 34, 36.4, 25, 4.4, 3.2, 2, q('#a7acb2')); for (const z of wagon ? [-10, -46] : [-10]) b.box(s * 27, 35, z, 1.2, 18.6, 2.6, { ...q(paint), roll: s * 0.17 }); }
  if (snow) { hull(b, 'paint', wagon ? [[-80, 19, 56, 57.6], [-70, 23, 56, 61.4], [-6, 22, 56, 61], [8, 17, 55, 57.6]] : [[-38, 18, 55.6, 57.4], [-30, 22.6, 56, 61.4], [-6, 22, 56, 60.6], [8, 17, 55, 57.6]], 0.7, SNOW, 0, 4); hull(b, 'paint', [[36, 24, 32, 34.6], [44, 28.6, 32, 37.4], [66, 27.6, 31, 35.6], [80, 22, 30, 31.6]], 0.7, SNOW, 0, 4); if (!wagon) hull(b, 'paint', [[-86, 22, 31, 33.8], [-78, 27, 32, 37], [-66, 26, 32, 36.6], [-58, 22, 32, 34.8]], 0.7, SNOW, 0, 4); }
};
const FLEET = PAINTS.map((c, i) => ({ key: `car${i}`, make: car(c, i === 2, i % 3 !== 1) }));
/** Solid, so the cab can be a nuisance to it. */
export function parked(b: SceneBuilder, nav: Nav, x: number, z: number, yaw: number, r: Rng) {
  const f = r.pick(FLEET); b.repeat(f.key, f.make, x, 0, z, yaw, 1, { shadow: true }); nav.rect(x, z, 66, 186, yaw, 38); const o: [number, number][] = [[-33, -62], [-15, -93], [15, -93], [33, -62], [33, 62], [15, 93], [-15, 93], [-33, 62]]; /* blunt corners: a cab that clips one slides by instead of stopping dead */ b.at(x, 0, z, yaw, () => o.forEach(([ax, az], i) => { const [bx, bz] = o[(i + 1) % 8]; b.fence(ax, az, bx, bz, 0, 60); }));
}
/** Ploughed snow: a low, grey, uneven ridge thrown up against the kerb. */
export function ridge(b: SceneBuilder, x0: number, z0: number, x1: number, z1: number, r: Rng) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 34)), ux = (x1 - x0) / L, uz = (z1 - z0) / L, v: ReturnType<typeof V>[] = [], ix: number[][] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, e = Math.min(1, Math.min(t, 1 - t) * 6), w = (9 + r.range(0, 9)) * (0.25 + 0.75 * e), h = (4 + r.range(0, 9)) * e, o = r.range(-3, 3), cx = x0 + (x1 - x0) * t - uz * o, cz = z0 + (z1 - z0) * t + ux * o; for (const [a, y] of [[-w, 0], [-w * 0.45, h * 0.86], [w * 0.2, h], [w, 0]]) v.push(V(cx - uz * a, y + 0.4, cz + ux * a)); if (i) for (let k = 0; k < 3; k++) { const q = (i - 1) * 4 + k; ix.push([q, q + 1, q + 4], [q + 1, q + 5, q + 4], [q, q + 4, q + 1], [q + 1, q + 4, q + 5]); } }
  b.poly('paint', v, ix, { tint: r.pick(['#aab0c0', '#b9bfce', '#9ea3b1']), nrm: v.map((_, i) => { const k = i % 4; return k === 0 ? V(uz * 0.7, 0.7, -ux * 0.7) : k === 3 ? V(-uz * 0.7, 0.7, ux * 0.7) : V(0, 1, 0); }), solid: false });
}
/** Floor to floor in a walk-up, 2.9 metres. */
export const STOREY = 104;
/** One landing of iron, its rail, and the stair to the next. Local z points away from the wall. */
const landing = (stair: number) => (b: SceneBuilder) => {
  const iron = { mat: 'metal' as const, tint: '#2f3338', bevel: 0, solid: false }, D = 30, W = 92, rise = STOREY; b.box(0, 0, D / 2 + 1, W, 1.8, D, iron); for (const h of [12, 25]) { b.box(0, h, D, W, 1.3, 1.3, iron); for (const s of [-1, 1]) b.box((s * W) / 2, h, D / 2 + 1, 1.3, 1.3, D, iron); } for (let k = -4; k <= 4; k++) b.box(k * (W / 8), 0, D, 1, 26, 1, iron); for (const s of [-1, 1]) b.box(s * (W / 2 - 4), -14, 9, 1.6, 15, 1.6, iron);
  if (stair) { for (let k = 0; k < 12; k++) b.box(stair * (-26 + (52 * k) / 11), 4 + (rise * (k + 0.5)) / 12, D / 2 + 1, 7, 1.1, 13, iron); for (const s of [-1, 1]) b.box(0, rise / 2, D / 2 + 1 + s * 7, Math.hypot(56, rise), 2, 1.1, { ...iron, roll: stair * Math.atan2(rise, 56) }); }
  else { for (const o of [12, 24]) b.box(-W / 2 + o, -54, D, 1.2, 56, 1.2, iron); for (let k = 0; k < 6; k++) b.box(-W / 2 + 18, -52 + k * 9.4, D, 12, 1, 1, iron); }
};
const UP = landing(1), BACK = landing(-1), DROP = landing(0);
/** Iron stairs bolted to the front of the building, a landing to each floor. The one thing that makes a brick wall this city and no other. */
export function fireEscape(b: SceneBuilder, x: number, z: number, out: number, floors: number, y0: number, rise = STOREY) {
  const yaw = out > 0 ? 0 : Math.PI; b.repeat('escape-drop', DROP, x, y0, z, yaw, 1, { far: 2800 }); for (let f = 0; f + 1 < floors; f++) b.repeat(f % 2 ? 'escape-back' : 'escape-up', f % 2 ? BACK : UP, x, y0 + f * rise, z, yaw, 1, { far: 2800 });
}
/** Four steps up to somebody's door, with a lamp over it. */
export function stoop(b: SceneBuilder, x: number, z: number, out: number) {
  for (let k = 0; k < 4; k++) b.box(x, 5, z + out * (6 + k * 9), 50, 30 - k * 7.5, 12, { mat: 'stone', tint: '#7d6b60', bevel: 0, solid: false }); for (const s of [-1, 1]) { b.box(x + s * 28, 5, z + out * 20, 6, 38, 38, { mat: 'stone', tint: '#6f5e55', bevel: 0, solid: false }); }
  b.box(x, 34, z + out * 1.2, 34, 66, 3, { mat: 'planks', tint: '#40302c', bevel: 0, solid: false }); b.box(x, 100, z + out * 5, 46, 6, 12, { mat: 'plaster', tint: '#8f7c70', bevel: 0, solid: false }); b.box(x + 22, 84, z + out * 6, 5, 8, 5, { mat: 'glow', tint: '#ffd9a0', bevel: 0.6, solid: false });
}
const HYDRANT = (b: SceneBuilder) => { b.lathe(0, 0, 0, [[7, 0], [7, 2], [4.6, 3], [4.6, 17], [6, 18], [6, 20], [4, 23], [1.6, 26]], { mat: 'paint', tint: '#7b2a24', seg: 10, solid: false }); for (const s of [-1, 1]) b.cyl(s * 5, 12 - 2.5, 0, 2.2, 2.2, 5, { mat: 'paint', tint: '#8b8f94', roll: -s * Math.PI / 2, seg: 8, solid: false }); };
const BAGS = (b: SceneBuilder) => { for (const [x, z, s] of [[-16, 2, 12], [2, -4, 13], [18, 3, 10], [-4, 9, 9]]) b.lathe(x, 0, z, [[s * 0.8, 0], [s, s * 0.5], [s * 0.7, s * 1.1], [1.6, s * 1.45], [3, s * 1.7]], { mat: 'cloth', tint: '#22242a', seg: 9, solid: false }); };
const POSTBOX = (b: SceneBuilder) => { const q = { mat: 'paint' as const, tint: '#2c4166', bevel: 0, solid: false }; b.box(0, 6, 0, 20, 26, 18, q); b.cyl(0, 32 - 10, 0, 9, 9, 20, { ...q, roll: -Math.PI / 2, seg: 14 }); for (const s of [-1, 1]) b.box(s * 8, 0, 0, 2.4, 7, 14, q); };
export const hydrant = (b: SceneBuilder, x: number, z: number) => b.repeat('hydrant', HYDRANT, x, 5, z, 0, 1, { far: 1500 });
export const bags = (b: SceneBuilder, x: number, z: number, r: Rng) => b.repeat('bags', BAGS, x, 5, z, r.range(0, 6.28), r.range(0.8, 1.15), { far: 1500 });
export const postbox = (b: SceneBuilder, x: number, z: number, out: number) => b.repeat('postbox', POSTBOX, x, 5, z, out > 0 ? 0 : Math.PI, 1, { far: 1700 });
/** One side of one block: cars nose to tail with room left where people hail and where streets cross. `free` names stretches, in metres from the middle, that must stay open. */
export function kerbside(b: SceneBuilder, nav: Nav, cx: number, cz: number, length: number, along: 'x' | 'z', side: number, offset: number, free: [number, number][], r: Rng) {
  const at = (t: number, off: number) => (along === 'x' ? V(cx + t * M, 0, cz + side * off * M) : V(cx + side * off * M, 0, cz + t * M)), half = length / 2 - 5.5;
  for (let t = -half; t < half; t += 5.9) { const mid = t + 2.95; if (mid + 2.95 > half || free.some(([a, c]) => mid + 3.6 > a && mid - 3.6 < c)) continue; if (r.next() < 0.3) { if (r.next() < 0.7) { const p = at(t + 0.5, offset + 0.8), q = at(t + 5.4, offset + 0.8); ridge(b, p.x, p.z, q.x, q.z, r); } continue; } const p = at(mid + r.range(-0.2, 0.2), offset - 0.12 + r.range(-0.08, 0.08)); parked(b, nav, p.x, p.z, (along === 'x' ? Math.PI / 2 : 0) + (side > 0 ? 0 : Math.PI) + r.range(-0.025, 0.025), r); }
}
