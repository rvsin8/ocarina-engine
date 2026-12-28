import type { Mat, SceneBuilder } from '../scenes/builder';
import { Rng } from '@engine/core/rng';
import { M, world, type Plot } from './geo';
import { charpai } from './props';
import type { Nav } from '@gameplay/papa/nav';

/**
 * What people leave outside. The houses stand where the survey puts them; everything here is invented, and is set only on the strip
 * between a wall and its lane, so nothing narrows a surveyed way. It has its own dice: dressing a lane never moves a house.
 */
type P3 = [number, number, number];
const V = (x: number, y: number, z: number) => ({ x, y, z }), TAU = Math.PI * 2;
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** A skin drawn over cross sections along a line: [centre, half width, half height]. Everything soft or alive is made this way. */
export function loft(b: SceneBuilder, mat: Mat, sec: [P3, number, number][], tint: string, o: { seg?: number; up?: P3; shade?: number } = {}) {
  const seg = o.seg ?? 10, v: ReturnType<typeof V>[] = [], n: typeof v = [], t: number[][] = [], cols: number[][] = [], lowY = Math.min(...sec.map(([c, , h]) => c[1] - h)), hiY = Math.max(...sec.map(([c, , h]) => c[1] + h));
  sec.forEach(([c, w, h], i) => {
    const d = unit(sub(sec[Math.min(sec.length - 1, i + 1)][0], sec[Math.max(0, i - 1)][0])), up0 = o.up ?? (Math.abs(d[1]) > 0.8 ? [0, 0, 1] as P3 : [0, 1, 0] as P3), rt = unit(cross(up0, d)), up = cross(d, rt);
    for (let k = 0; k < seg; k++) { const a = (k / seg) * TAU, x = Math.cos(a), y = Math.sin(a), p: P3 = [c[0] + rt[0] * x * w + up[0] * y * h, c[1] + rt[1] * x * w + up[1] * y * h, c[2] + rt[2] * x * w + up[2] * y * h], q = unit([rt[0] * x / Math.max(w, 0.1) + up[0] * y / Math.max(h, 0.1), rt[1] * x / Math.max(w, 0.1) + up[1] * y / Math.max(h, 0.1), rt[2] * x / Math.max(w, 0.1) + up[2] * y / Math.max(h, 0.1)]); v.push(V(...p)); n.push(V(...q)); const s = 1 - (o.shade ?? 0.35) * (1 - (p[1] - lowY) / Math.max(1, hiY - lowY)); cols.push([s, s, s]); }
    if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * seg + k, c1 = (i - 1) * seg + (k + 1) % seg; t.push([a, c1, a + seg], [c1, c1 + seg, a + seg]); }
  });
  for (const [i, s] of [[0, 1], [sec.length - 1, -1]] as const) { const m = v.length, c = sec[i][0], d = unit(sub(sec[i][0], sec[i ? i - 1 : 1][0])); v.push(V(...c)); n.push(V(...d)); cols.push([0.8, 0.8, 0.8]); for (let k = 0; k < seg; k++) { const a = i * seg + k, e = i * seg + (k + 1) % seg; t.push(s > 0 ? [m, e, a] : [m, a, e]); } }
  b.poly(mat, v, t, { tint, nrm: n, cols, solid: false });
}
const rod = (b: SceneBuilder, a: P3, c: P3, r: number, tint: string, mat: Mat = 'paint', seg = 6) => loft(b, mat, [[a, r, r], [c, r, r]], tint, { seg, shade: 0 });
/** A tyre or a hoop, standing in the plane of travel. */
function hoop(b: SceneBuilder, x: number, y: number, z: number, R: number, r: number, wide: number, tint: string, seg = 20) {
  const S = 6, v: ReturnType<typeof V>[] = [], n: typeof v = [], t: number[][] = []; for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU; for (let k = 0; k < S; k++) { const c = (k / S) * TAU, q = R + Math.cos(c) * r; v.push(V(x + Math.sin(c) * wide, y + Math.sin(a) * q, z + Math.cos(a) * q)); n.push(V(Math.sin(c), Math.sin(a) * Math.cos(c), Math.cos(a) * Math.cos(c))); } }
  for (let i = 0; i < seg; i++) for (let k = 0; k < S; k++) { const a = i * S + k, c = i * S + (k + 1) % S, d = ((i + 1) % seg) * S + k, e = ((i + 1) % seg) * S + (k + 1) % S; t.push([a, d, c], [c, d, e]); } b.poly('paint', v, t, { tint, nrm: n, solid: false });
}
const hub = (b: SceneBuilder, x: number, y: number, z: number, r: number, wide: number, tint: string, seg = 14) => b.cyl(x, y - wide / 2, z, r, r, wide, { mat: 'paint', tint, roll: -Math.PI / 2, seg, solid: false });

/** A commuter motorcycle on its side stand, the family's second or third best thing. */
const motorcycle = (paint: string) => (b: SceneBuilder) => {
  const steel = '#b9bec2', black = '#1c1d20', R = 11.4; for (const z of [-23, 24]) { hoop(b, 0, R + 1.6, z, R, 1.9, 1.7, black, 22); hoop(b, 0, R + 1.6, z, R - 2.2, 0.5, 0.9, steel, 18); hub(b, 0, R + 1.6, z, 3, 4, '#7d8286'); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; rod(b, [i % 2 ? 1 : -1, R + 1.6, z], [0, R + 1.6 + Math.sin(a) * (R - 2.4), z + Math.cos(a) * (R - 2.4)], 0.18, steel, 'paint', 3); } }
  loft(b, 'paint', [[[0, 26, 16], 1.6, 1.8], [[0, 28.6, 12], 5.0, 4.4], [[0, 29.6, 5], 5.8, 5.2], [[0, 28.4, -2], 4.4, 3.8], [[0, 27.4, -5], 2.4, 2.0]], paint, { seg: 12 }); loft(b, 'paint', [[[0, 27.4, -3], 3.0, 1.6], [[0, 28.4, -8], 4.6, 2.3], [[0, 28.2, -18], 4.9, 2.4], [[0, 29.8, -28], 4.2, 2.0], [[0, 30.4, -32], 2.4, 1.0]], '#26231f', { seg: 10 });
  loft(b, 'paint', [[[0, 24, -9], 4.2, 3.0], [[0, 24.4, -20], 4.0, 3.2], [[0, 27, -33], 2.4, 1.8]], paint, { seg: 10 }); for (let i = 0; i < 5; i++) b.box(0, 13.6 + i * 2.1, 3, 8.4 - i * 0.5, 1.0, 10 - i * 0.8, { mat: 'paint', tint: '#8c9196', bevel: 0, solid: false }); loft(b, 'paint', [[[0, 11, 9], 3.4, 2.6], [[0, 10.4, 0], 4.8, 3.8], [[0, 11, -8], 3.8, 3.0]], '#6f7479', { seg: 10 });
  for (const s of [-1, 1]) { rod(b, [s * 2.6, 13, 24], [s * 2.6, 34, 15], 0.9, steel); rod(b, [s * 2.4, 13, -23], [s * 3.2, 25, -18], 0.9, black); rod(b, [s * 1.2, 36, 13], [s * 12, 38, 8], 0.55, steel); rod(b, [s * 9.4, 37.6, 9.2], [s * 13.4, 38.2, 7], 0.95, black); rod(b, [s * 7, 38, 10], [s * 9.6, 44.5, 9], 0.25, black, 'paint', 4); loft(b, 'paint', [[[s * 10, 44, 8.4], 2.4, 1.6], [[s * 10, 44.6, 9.4], 2.2, 1.5]], black, { seg: 8 }); }
  rod(b, [4.6, 9, 4], [5.2, 9, -16], 0.9, steel); loft(b, 'paint', [[[5.4, 9, -10], 1.2, 1.2], [[5.6, 9.8, -16], 2.0, 2.0], [[5.8, 11.6, -34], 1.9, 1.9]], steel, { seg: 9 }); loft(b, 'paint', [[[0, 33.4, 14], 2.0, 2.0], [[0, 33.8, 17.4], 4.0, 4.0], [[0, 33.8, 19.4], 4.1, 4.1]], black, { seg: 12 }); loft(b, 'paint', [[[0, 33.8, 19.4], 3.7, 3.7], [[0, 33.8, 20.3], 2.6, 2.6]], '#dfe6ea', { seg: 12 });
  for (let i = 0; i < 6; i++) { const a = 0.5 + (i / 5) * 1.9; b.box(0, R + 1.6 + Math.sin(a) * (R + 3) - 0.3, 24 + Math.cos(a) * (R + 3), 4.4, 0.7, 6.4, { mat: 'paint', tint: paint, pitch: Math.PI / 2 - a, bevel: 0, solid: false }); } b.box(0, 24, -35, 5, 3, 1.4, { mat: 'paint', tint: '#a3201a', bevel: 0.4, solid: false }); rod(b, [-3.4, 9, -4], [-9, 0, -7], 0.6, black);
};
/** Everybody in the district knows whose is whose by the sound. No maker's name on it. */
const tractor = (paint: string) => (b: SceneBuilder) => {
  const black = '#1d1d1f', grey = '#8a8d90', cream = '#e6ddc4'; for (const s of [-1, 1]) {
    hoop(b, s * 26, 25, -26, 19.5, 5.4, 5.6, black, 26); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; b.box(s * 26 + (i % 2 ? 2.6 : -2.6), 25 + Math.sin(a) * 24.6 - 0.9, -26 + Math.cos(a) * 24.6, 6, 1.8, 3.4, { mat: 'paint', tint: '#141416', pitch: Math.PI / 2 - a, bevel: 0, solid: false }); } hub(b, s * 26, 25, -26, 14.4, 5, cream, 18); hub(b, s * 28.6, 25, -26, 6, 3, paint, 12);
    hoop(b, s * 21, 13, 36, 9.6, 3.6, 3.2, black, 20); hub(b, s * 21, 13, 36, 7, 3.4, cream, 14); hub(b, s * 23, 13, 36, 2.6, 2.4, grey, 10);
    // Mudguard, a curved sheet over the tyre.
    const v: ReturnType<typeof V>[] = [], n: typeof v = [], t: number[][] = []; for (let i = 0; i <= 9; i++) { const a = 0.35 + (i / 9) * 2.35, c = Math.cos(a), q = Math.sin(a); for (const x of [s * 17, s * 33]) { v.push(V(x, 25 + q * 29, -26 + c * 29)); n.push(V(0, q, c)); } if (i) { const k = i * 2; t.push([k - 2, k - 1, k], [k, k - 1, k + 1], [k - 2, k, k - 1], [k, k + 1, k - 1]); } } b.poly('paint', v, t, { tint: paint, nrm: n, solid: false });
  }
  loft(b, 'paint', [[[0, 34, -6], 11, 10], [[0, 35, 6], 11.4, 10.6], [[0, 34.4, 30], 10.6, 10], [[0, 33.4, 46], 9.8, 9.2], [[0, 33, 48], 8.6, 8]], paint, { seg: 14, shade: 0.25 }); b.box(0, 24, 47.4, 15, 17, 1.6, { mat: 'paint', tint: '#2a2c2f', bevel: 0.4, solid: false }); for (let i = 0; i < 6; i++) b.box(0, 25.4 + i * 2.6, 48.4, 14, 0.8, 0.8, { mat: 'paint', tint: cream, bevel: 0, solid: false });
  loft(b, 'paint', [[[0, 20, 40], 7, 7], [[0, 20, 8], 8.6, 8], [[0, 21, -14], 9.6, 9], [[0, 23, -34], 10.4, 10]], '#5b5f63', { seg: 10 }); b.box(0, 11.5, 36, 40, 3, 4, { mat: 'paint', tint: '#4a4d50', bevel: 0.6, solid: false }); hub(b, 0, 25, -26, 4.4, 40, '#4a4d50', 10);
  for (const s of [-1, 1]) { loft(b, 'paint', [[[s * 11.6, 37, 43.4], 1.6, 1.6], [[s * 12, 37, 46], 3.4, 3.4], [[s * 12, 37, 47.6], 3.4, 3.4]], '#dfe3e4', { seg: 10 }); }
  rod(b, [6.6, 44, 20], [6.6, 63, 20], 1.2, black); rod(b, [6.6, 50, 20], [6.6, 60, 20], 2.0, '#3a3b3d', 'paint', 9); rod(b, [0, 42, -6], [0, 52, -13], 0.9, black); { const v: P3[] = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU; v.push([Math.cos(a) * 8, 52 + Math.sin(a) * 4.6, -13 - Math.sin(a) * 6.4]); } for (let i = 0; i < 14; i++) rod(b, v[i], v[i + 1], 0.7, black, 'paint', 5); }
  loft(b, 'paint', [[[0, 37, -24], 8.4, 1.8], [[0, 37.4, -32], 9, 2.2], [[0, 40, -38], 8.6, 2.2], [[0, 50, -41], 8, 1.8], [[0, 53, -41.4], 6, 1]], '#2c2a28', { seg: 10 }); rod(b, [0, 24, -30], [0, 36, -31], 2.2, '#4a4d50'); b.box(0, 26, -46, 20, 2.4, 8, { mat: 'paint', tint: '#4a4d50', bevel: 0.6, solid: false });
};
/** The painted trailer that goes behind it, propped on its drawbar. */
const trolley = (b: SceneBuilder) => {
  const wood = '#a8502c', trim = '#e0b23c', q = { mat: 'paint' as Mat, bevel: 0, solid: false as const }; b.box(0, 24, 0, 56, 3, 104, { ...q, tint: '#6b5034' }); for (const s of [-1, 1]) { b.box(s * 27.4, 27, 0, 1.8, 20, 104, { ...q, tint: wood }); b.box(0, 27, s * 51.4, 56, 20, 1.8, { ...q, tint: wood }); b.box(s * 28.6, 43, 0, 1.2, 3, 104, { ...q, tint: trim }); b.box(s * 28.6, 28, 0, 1.2, 3, 104, { ...q, tint: trim }); for (let i = -3; i <= 3; i++) b.box(s * 28.8, 27, i * 16, 1.4, 20, 2.4, { ...q, tint: '#2f5a6a' }); hoop(b, s * 21, 13, -12, 9.4, 3.8, 3.4, '#1d1d1f', 20); hub(b, s * 21, 13, -12, 7, 3.6, '#d9d2ba'); hoop(b, s * 21, 13, 14, 9.4, 3.8, 3.4, '#1d1d1f', 20); hub(b, s * 21, 13, 14, 7, 3.6, '#d9d2ba'); rod(b, [s * 14, 23, 50], [0, 18, 82], 1.6, '#3c3e41'); }
  rod(b, [0, 18, 82], [0, 17, 90], 1.8, '#3c3e41'); rod(b, [0, 18, 78], [0, 0, 78], 1.2, '#3c3e41');
};
/** A water buffalo at rest: deep barrel, high hips, head carried low, horns swept back flat and curling. */
const buffalo = (down: boolean) => (b: SceneBuilder) => {
  const hide = '#3a3432', dark = '#262221', d = down ? -17 : 0; loft(b, 'paint', [[[0, 41 + d, -36], 3, 4], [[0, 40.5 + d, -33], 8.6, 9.4], [[0, 38.6 + d, -26], 11.6, 12.6], [[0, 36 + d, -14], 13.2, 14.4], [[0, 34.6 + d, 0], 14, 15], [[0, 35.4 + d, 13], 12.6, 14], [[0, 37 + d, 22], 10, 12], [[0, 38.6 + d, 28], 7.6, 9.2]], hide, { seg: 14 });
  loft(b, 'paint', [[[0, 38 + d, 24], 7.4, 9.6], [[0, 39.6 + d, 32], 6, 7.8], [[0, 41 + d, 39], 5.6, 6.6], [[0, 41.4 + d, 44], 6.2, 6.4], [[0, 39 + d, 49], 5.4, 5.6], [[0, 34.6 + d, 55], 4.2, 4.2], [[0, 31 + d, 59.4], 4.2, 3.8], [[0, 29.6 + d, 61.6], 2.8, 2.4]], hide, { seg: 12 }); loft(b, 'paint', [[[0, 31.4 + d, 60], 3.6, 2.6], [[0, 30 + d, 62.4], 2.6, 1.8]], '#5a4d49', { seg: 8 });
  for (const s of [-1, 1]) {
    loft(b, 'paint', [[[s * 4.4, 46 + d, 43], 1.9, 1.7], [[s * 9.4, 47.4 + d, 40], 1.8, 1.5], [[s * 13.4, 47 + d, 34], 1.5, 1.2], [[s * 14, 48.4 + d, 28], 1.1, 0.9], [[s * 11.6, 51 + d, 25], 0.6, 0.5], [[s * 9.6, 52.6 + d, 25.6], 0.2, 0.2]], '#6a615a', { seg: 7, shade: 0 }); loft(b, 'paint', [[[s * 5.6, 42 + d, 42], 1, 1.4], [[s * 10, 40.8 + d, 40.4], 1.0, 2.6], [[s * 13.6, 39.4 + d, 39], 0.4, 1.0]], dark, { seg: 7 }); b.box(s * 4.7, 40.6 + d, 49.4, 1.2, 1.6, 1.8, { mat: 'paint', tint: '#0c0a0a', bevel: 0.4, solid: false });
    if (down) { loft(b, 'paint', [[[s * 9, 12, 15], 4, 5], [[s * 13, 5, 24], 3, 3], [[s * 12, 3, 34], 2.4, 2.4], [[s * 8, 2.6, 30], 2.2, 2.2]], hide, { seg: 7 }); loft(b, 'paint', [[[s * 10, 14, -22], 6, 8], [[s * 15.6, 7, -14], 4.4, 5], [[s * 16, 3, -4], 2.4, 2.6], [[s * 13, 2.4, 4], 2, 2]], hide, { seg: 7 }); }
    else { loft(b, 'paint', [[[s * 7.4, 32, 18], 4.6, 5.4], [[s * 7.6, 22, 19], 3.1, 3.5], [[s * 7.6, 15.4, 19.6], 2.9, 3.0], [[s * 7.6, 6, 19], 1.9, 2.1], [[s * 7.6, 2.6, 19.4], 2.5, 2.7], [[s * 7.6, 0, 19.6], 2.8, 3.1]], hide, { seg: 8 }); loft(b, 'paint', [[[s * 7.8, 36, -26], 5, 8], [[s * 8.2, 25, -26], 3.9, 5.6], [[s * 8.2, 16.4, -29.4], 2.5, 3.1], [[s * 8.2, 7, -28], 1.9, 2.1], [[s * 8.2, 2.6, -27.4], 2.5, 2.7], [[s * 8.2, 0, -27], 2.8, 3.1]], hide, { seg: 8 }); }
  }
  loft(b, 'paint', [[[0, 45 + d, -35.6], 1.5, 1.5], [[0, 38 + d, -39], 1.1, 1.1], [[1, 24 + d * 0.8, -39.4], 0.8, 0.8], [[1.6, 14 + d * 0.55, -39], 1.7, 1.7], [[1.8, 8 + d * 0.3, -38.8], 0.5, 0.5]], dark, { seg: 6 }); rod(b, [0, 36 + d, 53], [16, 0, 58], 0.35, '#b99a5a', 'paint', 4);
};
/** The hand-turned fodder cutter: a flywheel with two curved blades and a wooden throat. */
const toka = (b: SceneBuilder) => {
  const iron = '#4c4a47'; for (const x of [-9, 9]) for (const z of [-12, 8]) rod(b, [x, 0, z], [x * 0.7, 30, z * 0.7], 1.3, iron); b.box(0, 29, -14, 14, 8, 44, { mat: 'planks', tint: '#8a6644', bevel: 0.6, solid: false, uv: 40 }); hub(b, 0, 33, 11, 2.4, 26, iron, 10);
  const x = 14; hoop(b, x, 33, 11, 24, 1.5, 1.5, '#7a2f26', 28); for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, pts: [P3, number, number][] = []; for (let k = 0; k <= 6; k++) { const t = k / 6, a = s > 0 ? 1.5 - t * 0.9 : 1.5 + Math.PI - t * 0.9, r = 3 + t * 20; pts.push([[x, 33 + Math.sin(a) * r, 11 + Math.cos(a) * r], 0.8, 2.4 + 2.2 * Math.sin(t * Math.PI)]); } loft(b, 'paint', pts, '#8d9094', { seg: 6, shade: 0 }); } rod(b, [x, 33 + 21, 11], [x + 12, 33 + 21, 11], 1.2, '#a8794a');
  for (const [a, h] of [[-3, 38], [2, 39], [0, 40.6]] as const) loft(b, 'paint', [[[a, h, -38], 1, 1], [[a * 1.2, h - 0.6, -20], 3.4, 1.6], [[a, h - 1, -2], 2.4, 1.2]], '#7f9a45', { seg: 6 });
};
/** Cotton stalks tied and stood against a wall, for the kitchen fire. */
const stalks = (b: SceneBuilder) => { const r = new Rng(5); for (let i = 0; i < 26; i++) { const x = r.range(-17, 17), t = r.range(-5, 5); loft(b, 'paint', [[[x * 0.8, 0, 6 + r.range(0, 5)], 0.8, 0.8], [[x + t, r.range(48, 62), -3 + r.range(-1, 1)], 0.35, 0.35]], ['#8d6f4c', '#7a5f42', '#a2845c'][i % 3], { seg: 3, shade: 0.1 }); } for (const y of [16, 36]) b.box(0, y, 3 - y * 0.12, 37, 1.4, 9, { mat: 'paint', tint: '#c9ad74', bevel: 0, solid: false }); };
/** A dish on the parapet, turned with all the others to the same patch of sky. */
const dish = (b: SceneBuilder) => { rod(b, [0, 0, 0], [0, 16, 0], 1, '#7c8084'); const v: ReturnType<typeof V>[] = [V(0, 19, 2)], n: typeof v = [V(0, 0.5, 0.86)], t: number[][] = [], S = 14; for (const [q, d] of [[6, 1], [12, 4]] as const) for (let k = 0; k < S; k++) { const a = (k / S) * TAU, x = Math.cos(a) * q, u = Math.sin(a) * q; v.push(V(x, 19 + u * 0.86 + d * 0.5, 2 - u * 0.5 + d * 0.86)); n.push(V(-x * 0.04, 0.5, 0.86)); } for (let k = 0; k < S; k++) { const e = (k + 1) % S; t.push([0, 1 + k, 1 + e], [0, 1 + e, 1 + k]); const a = 1 + k, c = 1 + e; t.push([a, a + S, c], [c, a + S, c + S], [a, c, a + S], [c, c + S, a + S]); } b.poly('paint', v, t, { tint: '#b9bcbd', nrm: n, solid: false }); rod(b, [0, 9, 8], [0, 26, 15], 0.4, '#7c8084', 'paint', 4); };
/** Washing on a line: a dupatta, a kurta, a sheet, somebody's school shirt. */
const washing = (k: number) => (b: SceneBuilder) => {
  const r = new Rng(20 + k), L = 130, C = [['#c8452f', '#e2a72e', '#f0e8d8', '#2f6d78'], ['#7b3a6e', '#efe6d4', '#3f7d55', '#d86a3a'], ['#e8dfc8', '#345a92', '#c23b52', '#d9b545']][k]; for (const s of [-1, 1]) rod(b, [s * L / 2, 0, 0], [s * L / 2, 50, 0], 1.1, '#8a6a48'); const Y = (x: number) => 48 - 7 * (1 - (2 * x / L) ** 2); for (let i = 0; i < 8; i++) { const a = -L / 2 + (i / 8) * L, c = a + L / 8; rod(b, [a, Y(a), 0], [c, Y(c), 0], 0.25, '#d9d2c0', 'paint', 3); }
  let x = -L / 2 + 8; for (let i = 0; i < 4; i++) { const w = [30, 22, 34, 18][(i + k) % 4], h = [32, 26, 24, 22][(i + k) % 4], N = 5, v: ReturnType<typeof V>[] = [], n: typeof v = [], t: number[][] = [], ph = r.range(0, 6); for (let a = 0; a <= N; a++) for (const y of [0, 0.5, 1]) { const q = x + (a / N) * w, wv = Math.sin(a * 1.9 + ph) * 2.6 * y; v.push(V(q, Y(q) - y * h, wv + y * 1.5)); n.push(V(-Math.cos(a * 1.9 + ph) * 0.4 * y, 0, 0.92)); } for (let a = 0; a < N; a++) for (let y = 0; y < 2; y++) { const q = a * 3 + y; t.push([q, q + 1, q + 3], [q + 3, q + 1, q + 4]); } b.poly('cloth', v, t, { tint: C[i], nrm: n, uvs: v.map((p) => [p.x / 40, p.y / 40]), solid: false }); x += w + 5; if (x > L / 2 - 20) break; }
};
const pots = (b: SceneBuilder) => { b.box(0, 0, 0, 44, 9, 17, { mat: 'paint', tint: '#a06a4c', bevel: 1, solid: false }); for (const [x, s] of [[-13, 0.8], [2, 0.95], [15, 0.7]]) b.lathe(x, 9, 0, [[4 * s, 0], [10 * s, 5 * s], [11 * s, 11 * s], [7 * s, 17 * s], [4.6 * s, 19 * s], [6 * s, 21 * s]], { mat: 'paint', tint: '#b9643a', seg: 14, solid: false }); };
/** Two bricks' width of fire at somebody's own gate. Lohri is kept at home as well as together. */
const embers = (b: SceneBuilder) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; loft(b, 'timber', [[[Math.sin(a) * 13, 1.4, Math.cos(a) * 13], 1.5, 1.5], [[Math.sin(a) * 2, 9 + (i % 3) * 3, Math.cos(a) * 2], 1.1, 1.1]], '#5a3c28', { seg: 6 }); } for (let i = 0; i < 7; i++) { const a = i * 0.9; loft(b, 'glow', [[[Math.sin(a) * 4, 2, Math.cos(a) * 4], 3.6, 3.0], [[Math.sin(a + 0.6) * 3.4, 11 + (i % 3) * 3, Math.cos(a + 0.6) * 3.4], 2.2, 2.0], [[Math.sin(a + 1.2) * 1.6, 21 + (i % 3) * 6, Math.cos(a + 1.2) * 1.6], 0.2, 0.2]], ['#ff7a24', '#ffb03a', '#ff5a1c'][i % 3], { seg: 6, shade: 0 }); } b.lathe(0, 0, 0, [[17, 0], [14, 1.6], [0.5, 2.2]], { mat: 'paint', tint: '#3a322c', seg: 12, solid: false }); };

export interface Front { plot: Plot; x: number; z: number; yaw: number; W: number; D: number; gate: number; wide: number; room: number; body: number }
interface Item { key: string; make: (b: SceneBuilder) => void; w: number; d: number; turn: number; solid: boolean; now: number; then: number }
const cot = (b: SceneBuilder) => charpai(b, 0, 0, 0, 0, false);
const ITEMS: Item[] = [
  ...['#7a1f1c', '#1d2b4a', '#23262a'].map((c, i) => ({ key: 'motorcycle' + i, make: motorcycle(c), w: 78, d: 24, turn: Math.PI / 2, solid: true, now: 3, then: 0 })),
  { key: 'tractor-red', make: tractor('#a5281f'), w: 104, d: 66, turn: Math.PI / 2, solid: true, now: 3, then: 0 }, { key: 'tractor-blue', make: tractor('#28548a'), w: 104, d: 66, turn: Math.PI / 2, solid: true, now: 3, then: 0 }, { key: 'trolley', make: trolley, w: 150, d: 60, turn: Math.PI / 2, solid: true, now: 3, then: 0 },
  { key: 'buffalo', make: buffalo(false), w: 104, d: 34, turn: Math.PI / 2, solid: true, now: 4, then: 7 }, { key: 'buffalo-down', make: buffalo(true), w: 104, d: 38, turn: Math.PI / 2, solid: true, now: 3, then: 5 },
  { key: 'cot', make: cot, w: 68, d: 38, turn: 0, solid: true, now: 6, then: 8 }, { key: 'toka', make: toka, w: 60, d: 46, turn: Math.PI / 2, solid: true, now: 3, then: 4 }, { key: 'stalks', make: stalks, w: 44, d: 18, turn: 0, solid: false, now: 6, then: 8 }, { key: 'pots', make: pots, w: 46, d: 20, turn: 0, solid: false, now: 5, then: 7 },
];
/** Lays it all out. `quiet` are places in metres that the story needs clear. */
export function lived(b: SceneBuilder, nav: Nav, fronts: Front[], now: boolean, lohri: boolean, quiet: [number, number, number][]) {
  const r = new Rng(now ? 311 : 312), fires: { x: number; z: number }[] = []; let last = '';
  for (const f of fronts) {
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw), put = (lx: number, lz: number) => ({ x: f.x + lx * c + lz * s, z: f.z - lx * s + lz * c }), Z = f.D / 2;
    const busy = (q: { x: number; z: number }, m: number) => quiet.some(([e, n, k]) => { const w = world(e, n); return Math.hypot(w.x - q.x, w.z - q.z) < (k + m) * M; });
    if (now) { if (r.next() < 0.4) { const q = put(r.range(-0.36, 0.36) * f.W, r.range(-0.3, 0.3) * f.D); b.repeat('dish', dish, q.x, f.body, q.z, 2.4, 1, { far: 2400, near: true }); } }
    if (f.W > 170 && f.D > 90 && r.next() < 0.34) { const q = put(0, r.range(-0.1, 0.3) * f.D), k = r.int(0, 2); b.repeat('washing' + k, washing(k), q.x, f.body, q.z, f.yaw + r.range(-0.12, 0.12), 1, { far: 3200, near: true }); }
    let dry = false; // stalks or a full tank on the side where the fire would go
    for (const side of [-1, 1]) {
      if (r.next() < 0.3) continue; const from = f.gate + side * (f.wide / 2 + 16), to = side * (f.W / 2 - 6), span = Math.abs(to - from) * (Math.sign(to - from) === side ? 1 : 0), fit = ITEMS.filter((i) => (now ? i.now : i.then) > 0 && i.w <= span && i.d + 8 <= f.room && !(i.key === last)); if (!fit.length) continue;
      let k = r.next() * fit.reduce((a, i) => a + (now ? i.now : i.then), 0), it = fit[0]; for (const i of fit) { k -= now ? i.now : i.then; if (k <= 0) { it = i; break; } }
      const lx = from + side * (it.w / 2 + r.range(0, Math.max(0, span - it.w))), lz = Z + 5 + it.d / 2 + (it.key === 'stalks' ? -4 : 1), q = put(lx, lz); if (busy(q, 1.2)) continue; last = it.key; if (side > 0) dry = /motor|stalks|tractor/.test(it.key); const yaw = f.yaw + it.turn * (it.turn ? r.pick([-1, 1]) : 1) + r.range(-0.05, 0.05);
      b.repeat(it.key, it.make, q.x, 0, q.z, yaw, 1, { far: it.w > 90 ? 2900 : 1800, shadow: it.d > 22, near: true }); if (it.solid) { nav.rect(q.x, q.z, it.w, it.d, f.yaw, 10); b.at(q.x, 0, q.z, f.yaw, () => { const X = it.w / 2 - 2, D = it.d / 2 - 1; for (const [x0, z0, x1, z1] of [[-X, -D, X, -D], [X, -D, X, D], [X, D, -X, D], [-X, D, -X, -D]]) b.fence(x0, z0, x1, z1, -10, it.key === 'cot' ? 18 : 46); }); }
    }
    // A small fire of their own on Lohri night, out from the step and to one side of it.
    if (lohri && !dry && f.room > 66 && r.next() < 0.5) { const q = put(f.gate + f.wide / 2 + 20, Z + 52); if (!busy(q, 2) && !fires.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 1150)) { fires.push(q); b.repeat('embers', embers, q.x, 0, q.z, r.range(0, 6), 1, { far: 3600, near: true }); nav.rect(q.x, q.z, 34, 34, 0, 10); b.light(q.x, 34, q.z, '#ff9242', 1.1, 300, 0.25); } }
  }
  return fires;
}
