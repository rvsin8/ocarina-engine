import { clamp01 } from '@engine/core/math';
import { Mat, SceneBuilder } from './builder';

/** Deterministic value noise so terrain is identical in tests, server and browser. */
const hash = (x: number, z: number) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise2(x: number, z: number) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; }
export function fbm2(x: number, z: number, o = 4) { let t = 0, a = 1, n = 0; for (let i = 0; i < o; i++) { t += a * noise2(x, z); n += a; a *= 0.5; x = x * 2.03 + 17.1; z = z * 2.03 + 5.7; } return t / n; }
export const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Distance from a point to a polyline. */
export function toPath(x: number, z: number, p: [number, number][]) { let d = 1e9; for (let i = 0; i + 1 < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], dx = bx - ax, dz = bz - az, t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; }
/** Catmull-Rom through the control points, so roads bend instead of cornering. */
export function curvePath(p: [number, number][], n = 8): [number, number][] { const o: [number, number][] = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); o.push([f(0), f(1)]); } } o.push(p[p.length - 1]); return o; }

const ring = (r0: number, r1: number, h: number, n = 8) => { const v = [], t: number[][] = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; v.push({ x: Math.cos(a) * r0, y: -12, z: Math.sin(a) * r0 }, { x: Math.cos(a) * r1, y: h, z: Math.sin(a) * r1 }); } for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; t.push([a, a + 1, b], [b, a + 1, b + 1]); } for (let i = 1; i + 1 < n; i++) t.push([1, (i + 1) * 2 + 1, i * 2 + 1]); return { v, t }; };
export type TreeKind = 'oak' | 'birch' | 'pine' | 'blossom';
/** Tree: instanced foliage plus a trunk to bump into. */
export function tree(b: SceneBuilder, kind: TreeKind, x: number, z: number, s = 1, tint = 0) { const y = b.heightAt(x, z); b.place('tree-' + kind, x, y - 3, z, b.rng.range(0, 6.28), s, { sy: s * b.rng.range(0.92, 1.12), tint: tint || b.rng.next() }); b.at(x, y, z, 0, () => { const g = ring((kind === 'oak' ? 15 : 10) * s, (kind === 'oak' ? 12 : 8) * s, 170 * s); b.solid(g.v, g.t, { mat: 'wood', camPass: true, noLedge: true }); }); }
const ROCK = { a: [27, 18, 23], b: [17, 28, 16], c: [18, 9, 16] } as const;
export function rock(b: SceneBuilder, k: 'a' | 'b' | 'c', x: number, z: number, s = 1, yaw = b.rng.range(0, 6.28), y = b.heightAt(x, z)) { b.place('rock-' + k, x, y - 2, z, yaw, s); const [rx, h, rz] = ROCK[k]; b.at(x, y, z, yaw, () => { const g = ring(1, 0.62, h * s, 10); b.solid(g.v.map((p) => ({ x: p.x * rx * s, y: p.y, z: p.z * rz * s })), g.t, { mat: 'stone', noLedge: h * s < 40 }); }); }
export function scatter(b: SceneBuilder, n: number, box: [number, number, number, number], ok: (x: number, z: number) => boolean, put: (x: number, z: number, i: number) => void, gap = 0) { const used: [number, number][] = []; for (let i = 0, k = 0; i < n && k < n * 12; k++) { const x = b.rng.range(box[0], box[2]), z = b.rng.range(box[1], box[3]); if (!ok(x, z) || (gap && used.some(([a, c]) => Math.hypot(a - x, c - z) < gap))) continue; used.push([x, z]); put(x, z, i++); } }

interface HouseOpt { w: number; d: number; h?: number; roof?: string; wall?: string; base?: Mat; chimney?: boolean; door?: string | null; porch?: boolean; shutters?: string; roofH?: number; ivy?: boolean; vernacular?: boolean }
/** Original fantasy homes. The vernacular option replaces the gabled shell with
 * flat roofs, shallow brick relief and painted trim inspired by Punjabi courtyard
 * architecture, while preserving the ground footprint and door placement. */
export function house(b: SceneBuilder, x: number, z: number, yaw: number, o: HouseOpt, y = b.heightAt(x, z)) {
  const { w, d } = o, h = o.h ?? 128, rh = o.roofH ?? d * 0.46, X = w / 2, Z = d / 2, dk = '#d9b48c';
  b.at(x, y, z, yaw, () => {
    b.box(0, -40, 0, w + 10, 62, d + 10, { mat: 'stone', bevel: 3 }); b.box(0, 22, 0, w, h - 22, d, { mat: o.base ?? 'plaster', tint: o.wall, bevel: 1, ao: 0.32 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (X - 2), 20, sz * (Z - 2), 11, h - 20, 11, { mat: 'timber', solid: false });
    for (const s of [-1, 1]) { b.box(0, h - 9, s * (Z + 0.5), w + 4, 10, 7, { mat: 'timber', solid: false }); b.box(0, 22, s * (Z + 0.5), w, 7, 6, { mat: 'timber', solid: false }); b.box(s * (X + 0.5), h - 9, 0, 7, 10, d, { mat: 'timber', solid: false }); b.box(s * (X + 0.5), 22, 0, 6, 7, d, { mat: 'timber', solid: false }); }
    if (o.vernacular) {
      // Terracotta roof slab and low parapet: the player's ground footprint remains fixed.
      b.box(0, h - 1, 0, w + 18, 11, d + 18, { mat: 'tile', tint: '#d3b582', bevel: 1.4, solid: { noLedge: true }, uv: 50 });
      for (const side of [-1, 1]) {
        b.box(0, h + 9, side * (Z + 4), w + 14, 23, 9, { mat: 'brick', tint: '#c48057', solid: false, bevel: .7, uv: 42 });
        b.box(side * (X + 4), h + 9, 0, 9, 23, d + 14, { mat: 'brick', tint: '#c48057', solid: false, bevel: .7, uv: 42 });
        b.box(0, h + 31, side * (Z + 4), w + 22, 4, 13, { mat: 'tile', tint: '#e0c692', solid: false, bevel: 1, uv: 42 });
        b.box(side * (X + 4), h + 31, 0, 13, 4, d + 22, { mat: 'tile', tint: '#e0c692', solid: false, bevel: 1, uv: 42 });
        // Painted cornice and a repeating stepped-brick relief below the roof.
        for (const [y0, h0, tint] of [[29, 4, '#c39167'], [h - 15, 4, o.roof ?? '#4b807a'], [h - 5, 5, '#dba66a']] as [number, number, string][]) {
          b.box(0, y0, side * (Z + 4.1), w - 8, h0, 1.4, { mat: 'paint', tint, solid: false, bevel: .15, uv: 70 });
          b.box(side * (X + 4.1), y0, 0, 1.4, h0, d - 8, { mat: 'paint', tint, solid: false, bevel: .15, uv: 70 });
        }
        for (let i = -Math.floor((w - 20) / 26); i < Math.floor((w - 20) / 26); i++) {
          const px = i * 13 + 6;
          b.box(px, h + 13, side * (Z + 8.8), 8, 9, .8, { mat: 'tile', tint: i % 2 ? '#e8c58c' : '#bd804d', solid: false, bevel: .15, uv: 20 });
        }
        for (const sz of [-1, 1]) {
          b.box(side * (X + 4), h + 8, sz * (Z + 4), 17, 32, 17, { mat: 'plaster', tint: '#debb8c', solid: false, bevel: 1.5 });
          b.box(side * (X + 4), h + 39, sz * (Z + 4), 22, 5, 22, { mat: 'tile', tint: '#a76144', solid: false, bevel: 1.1 });
        }
      }
    } else {
    // gable ends
    for (const s of [-1, 1]) { b.poly(o.base ?? 'plaster', [{ x: s * (X - 0.5), y: h, z: -Z }, { x: s * (X - 0.5), y: h, z: Z }, { x: s * (X - 0.5), y: h + rh, z: 0 }], s > 0 ? [[0, 2, 1]] : [[0, 1, 2]], { tint: o.wall, solid: false }); b.box(s * (X + 0.5), h, 0, 6, rh - 8, 8, { mat: 'timber', solid: false }); b.box(s * (X + 3), h + rh * 0.36, 0, 5, 25, 25, { mat: 'timber', solid: false, tint: dk }); b.box(s * (X + 4.5), h + rh * 0.36 + 4, 0, 5, 17, 17, { mat: 'glow', solid: false, bevel: 0.5 }); }
    b.gable(0, h - 13, 0, w + 44, d + 48, rh + 24, 9, { tint: o.roof ?? '#b5533c' }); b.box(0, h + rh + 4, 0, w + 48, 9, 13, { mat: 'timber', solid: false });
    }
    // windows: frame, warm pane, shutters, flower box
    const win = (wx: number, face: number, side = false) => b.at(side ? face * X : wx, 58, side ? wx : face * Z, side ? face * Math.PI / 2 : face > 0 ? 0 : Math.PI, () => { b.box(0, 0, 1.5, 46, 44, 5, { mat: 'timber', solid: false, tint: dk }); b.box(0, 4, 3, 38, 36, 4, { mat: 'glow', solid: false, bevel: 0.4 }); b.box(0, 4, 4.5, 3, 36, 3, { mat: 'timber', solid: false }); b.box(0, 21, 4.5, 38, 3, 3, { mat: 'timber', solid: false }); for (const s of [-1, 1]) b.box(s * 33, 1, 2.5, 18, 42, 3.4, { mat: 'planks', solid: false, tint: o.shutters ?? '#6f9aa0', uv: 40 }); if (o.vernacular) {
      // A shallow semicircular coloured arch over each window; decorative, not a new opening.
      const center = 41, rx = 27, ry = 18, zf = 5.8;
      const at = (a: number, inner: boolean) => ({ x: Math.cos(a) * (rx - (inner ? 5 : 0)), y: center + Math.sin(a) * (ry - (inner ? 4 : 0)), z: zf });
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 12, q = (i + 1) * Math.PI / 12;
        b.poly('paint', [at(a, false), at(q, false), at(q, true), at(a, true)], [[0, 1, 2], [0, 2, 3]], { tint: i % 2 ? '#bb7046' : '#e2bc84', solid: false, uv: 30 });
      }
      for (const side of [-1, 1]) for (let j = 0; j < 3; j++) b.box(side * 33, 5 + j * 12, 4.4, 12, 1.8, .9, { mat: 'paint', tint: '#d2b07b', solid: false, bevel: 0 });
    }
    b.box(0, -9, 8, 52, 9, 12, { mat: 'planks', solid: false, uv: 40 }); for (let i = 0; i < 4; i++) b.put('flower', -18 + i * 12, -1, 8, i * 1.7, 0.42, { tint: b.rng.next() }); });
    const dx = o.door === null ? 0 : w > 230 ? -w * 0.14 : 0; if (o.door !== null) { b.box(dx, 4, Z + 0.5, 74, 100, 7, { mat: 'timber', solid: false, tint: dk }); b.box(dx, 4, Z + 2, 58, 92, 7, { mat: 'planks', solid: false, tint: o.door ?? '#7fae9e', uv: 46 }); b.box(dx + 20, 46, Z + 6.5, 5, 5, 5, { mat: 'gold', solid: false }); b.box(dx, -8, Z + 22, 92, 13, 44, { mat: 'stone', bevel: 3 }); b.box(dx, 114, Z + 20, 104, 5, 46, { mat: 'roof', pitch: o.vernacular ? 0.08 : 0.32, tint: o.roof ?? '#b5533c', solid: false, uv: 60 }); for (const s of [-1, 1]) b.box(dx + s * 46, 88, Z + 14, 5, 28, 5, { mat: 'timber', pitch: 0.7, solid: false }); b.put('lantern', dx + 48, 76, Z + 12, 0, 0.8); b.light(dx + 48, 84, Z + 18, '#ffb765', 1, 170); }
    if (w > 230) { win(w * 0.24, 1); win(-w * 0.24, -1); win(w * 0.24, -1); } win(0, 1, true); win(0, -1, true);
    if (!o.vernacular && o.chimney !== false) { b.box(X * 0.55, h, -Z * 0.42, 34, rh + 34, 34, { mat: 'brick', solid: false }); b.box(X * 0.55, h + rh + 32, -Z * 0.42, 42, 8, 42, { mat: 'stone', solid: false }); }
    if (o.ivy) for (let i = 0; i < 46; i++) { const a = b.rng.next(); b.put('ivy', X * (0.98 - a * a * 0.9) , b.rng.range(6, h * (1 - a * 0.6)), Z + 5, b.rng.range(-0.3, 0.3), b.rng.range(0.9, 1.5)); }
  });
}
export function lamp(b: SceneBuilder, x: number, z: number, y = b.heightAt(x, z), power = 1) { b.at(x, y, z, b.rng.range(0, 6), () => { b.cyl(0, -6, 0, 9, 7, 14, { mat: 'stone', seg: 10 }); b.cyl(0, 6, 0, 3.6, 2.8, 98, { mat: 'timber', seg: 8 }); b.box(9, 98, 0, 26, 4, 4, { mat: 'timber', solid: false }); b.put('lantern', 18, 82, 0, 0, 1.05); b.light(18, 88, 0, '#ffb765', power, 260, 0.1); }); }
export function railing(b: SceneBuilder, p: [number, number][], y: (x: number, z: number) => number = b.heightAt, tint = '#e8cfa8') { for (let i = 0; i + 1 < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 62)), yaw = Math.atan2(bx - ax, bz - az); for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, x0 = mix(ax, bx, t0), z0 = mix(az, bz, t0), x1 = mix(ax, bx, t1), z1 = mix(az, bz, t1), y0 = y(x0, z0), y1 = y(x1, z1); b.box(x0, y0 - 8, z0, 7, 48, 7, { mat: 'timber', tint, yaw, solid: false }); for (const h of [15, 30]) b.box((x0 + x1) / 2, (y0 + y1) / 2 + h, (z0 + z1) / 2, 4, 6, L / n, { mat: 'timber', tint, yaw, pitch: -Math.atan2(y1 - y0, L / n), solid: false }); b.solid([{ x: x0, y: y0 - 8, z: z0 }, { x: x1, y: y1 - 8, z: z1 }, { x: x1, y: y1 + 42, z: z1 }, { x: x0, y: y0 + 42, z: z0 }], [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]], { mat: 'wood', noLedge: true, camPass: true }); } const ex = b.world(bx, 0, bz); void ex; b.box(bx, y(bx, bz) - 8, bz, 7, 48, 7, { mat: 'timber', tint, yaw, solid: false }); } }
export function bench(b: SceneBuilder, x: number, z: number, yaw: number, y = b.heightAt(x, z), len = 96) { b.at(x, y, z, yaw, () => { for (let i = 0; i < 3; i++) b.box(0, 15, -8 + i * 8, len, 3, 7, { mat: 'planks', solid: i === 1 ? {} : false, uv: 50 }); for (const h of [24, 32]) b.box(0, h, -14, len, 6, 3, { mat: 'planks', pitch: -0.12, solid: false, uv: 50 }); for (const s of [-1, 1]) { b.box(s * (len / 2 - 10), -3, 0, 5, 19, 22, { mat: 'metal', tint: '#565d62', solid: false }); b.box(s * (len / 2 - 10), 15, -14, 4, 24, 4, { mat: 'metal', tint: '#565d62', solid: false }); } }); }
export function table(b: SceneBuilder, x: number, z: number, yaw: number, w: number, d: number, cloth: string | null, y = b.heightAt(x, z), deco?: () => void) { b.at(x, y, z, yaw, () => { b.box(0, 25, 0, w, 3.4, d, { mat: 'planks', uv: 50 }); for (const i of [-1, 1]) for (const j of [-1, 1]) b.box(i * (w / 2 - 6), -3, j * (d / 2 - 6), 5, 28, 5, { mat: 'timber', solid: false }); if (cloth) { b.box(0, 28, 0, w + 4, 1.1, d + 4, { mat: 'cloth', tint: cloth, solid: false, bevel: 0.4 }); for (const s of [-1, 1]) { b.box(0, 13, s * (d / 2 + 1.8), w + 4, 16, 0.9, { mat: 'cloth', tint: cloth, solid: false, bevel: 0.2 }); b.box(s * (w / 2 + 1.8), 13, 0, 0.9, 16, d + 4, { mat: 'cloth', tint: cloth, solid: false, bevel: 0.2 }); } } b.at(0, 29.4, 0, 0, () => deco?.()); }); }
export const cup = (b: SceneBuilder, x: number, z: number, y = 0, c = '#c8202c') => { b.cyl(x, y, z, 1.7, 2.5, 6.4, { mat: 'paint', tint: c, seg: 10, solid: false, ao: 0 }); b.cyl(x, y + 5.6, z, 2.3, 2.3, 0.3, { mat: 'paint', tint: '#ffffff', seg: 10, solid: false, ao: 0 }); };
/** Sagging rope of flags or bulbs. */
export function garland(b: SceneBuilder, a: [number, number, number], c: [number, number, number], kind: 'flags' | 'bulbs', sag = 26, cols = ['#e4572e', '#f2c14e', '#2a9d8f', '#f4f1de', '#8d5a97'], sockets = false) { const L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), n = Math.max(4, Math.round(L / 15)), yaw = Math.atan2(c[0] - a[0], c[2] - a[2]), P = (t: number) => ({ x: mix(a[0], c[0], t), y: mix(a[1], c[1], t) - sag * 4 * t * (1 - t), z: mix(a[2], c[2], t) }); for (let i = 0; i < n; i++) { const p = P(i / n), q = P((i + 1) / n), m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 }; b.box(m.x, m.y, m.z, 0.9, 0.9, L / n + 0.6, { mat: 'dark', yaw, pitch: -Math.atan2(q.y - p.y, L / n), solid: false, bevel: 0 }); const t = cols[i % cols.length]; if (kind === 'flags') b.at(m.x, m.y, m.z, yaw, () => b.tri('cloth', { x: 0, y: 0, z: -5.6 }, { x: 0, y: 0, z: 5.6 }, { x: b.rng.range(-2, 2), y: -14, z: 0 }, { tint: t, solid: false })); else {
    if (sockets) b.cyl(m.x,m.y-1.8,m.z,1.34,1.1,2.6,{mat:'paint',tint:'#674535',seg:6,solid:false});
    b.halo(m.x, m.y - 3, m.z, 37, t === '#f4f1de' ? '#ffdb96' : t, .56);
    b.lathe(m.x, m.y - 6, m.z, [[0.4, 0], [2.2, 1.6], [2.4, 3.2], [0.9, 5.4]], { mat: 'glow', tint: t === '#f4f1de' ? undefined : t, seg: 7, solid: false });
  } } }
/** Straight wall between two points with openings. */
export function wall(b: SceneBuilder, ax: number, az: number, bx: number, bz: number, y: number, h: number, o: { mat?: Mat; thick?: number; tint?: string; gaps?: [number, number, number][]; trim?: boolean } = {}) {
  const L = Math.hypot(bx - ax, bz - az), T = o.thick ?? 28, mat = o.mat ?? 'stone';
  b.at(ax, y, az, Math.atan2(bx - ax, bz - az) - Math.PI / 2, () => { // local +X runs from a to b
    let at = 0; const seg = (x0: number, x1: number, y0: number, y1: number) => { if (x1 - x0 < 1) return; b.box((x0 + x1) / 2, y0, 0, x1 - x0, y1 - y0, T, { mat, tint: o.tint, bevel: 1, ao: y0 > 0 ? 0 : 0.45 }); if (o.trim && y0 === 0) b.box((x0 + x1) / 2, 0, 0, x1 - x0, 14, T + 10, { mat: 'tile', solid: false, bevel: 3 }); };
    for (const [c, w, gh] of [...(o.gaps ?? [])].sort((p, q) => p[0] - q[0])) { seg(at, c - w / 2, 0, h); seg(c - w / 2, c + w / 2, gh, h); at = c + w / 2; if (o.trim) { for (const s of [-1, 1]) b.box(c + s * (w / 2 + 7), 0, 0, 16, gh + 8, T + 14, { mat: 'tile', bevel: 2.5 }); b.box(c, gh, 0, w + 34, 18, T + 16, { mat: 'tile', bevel: 3 }); } } seg(at, L, 0, h);
  });
}
/** Invisible floor that leaves the scene. */
export function exitPad(b: SceneBuilder, x: number, z: number, w: number, d: number, to: string, y = b.heightAt(x, z), yaw = 0) { b.at(x, y + 1.5, z, yaw, () => b.solid([{ x: -w / 2, y: 0, z: -d / 2 }, { x: w / 2, y: 0, z: -d / 2 }, { x: w / 2, y: 0, z: d / 2 }, { x: -w / 2, y: 0, z: d / 2 }], [[0, 2, 1], [0, 3, 2]], { mat: 'dirt', exit: to })); }
export function brazier(b: SceneBuilder, x: number, y: number, z: number, color = '#ff9a45', power = 1.4) { b.at(x, y, z, 0, () => { b.lathe(0, 0, 0, [[15, 0], [15, 5], [6, 9], [5, 34], [17, 43], [18, 49]], { mat: 'metal', tint: '#7d7468', seg: 10 }); b.lathe(0, 46, 0, [[14, 0], [10, 8], [4, 18], [0.5, 30]], { mat: 'ember', seg: 9, solid: false, tint: color === '#ff9a45' ? undefined : color }); b.light(0, 74, 0, color, power, 380, 0.25); }); }
export function column(b: SceneBuilder, x: number, y: number, z: number, h: number, r = 18, broken = false) { b.at(x, y, z, b.rng.range(0, 1), () => { b.box(0, -14, 0, r * 2.9, 24, r * 2.9, { mat: 'stone', bevel: 3 }); b.cyl(0, 10, 0, r, r * 0.88, h - 20, { mat: 'stone', seg: 14, uv: 90, roll: broken ? 0.03 : 0 }); if (!broken) b.box(0, h - 12, 0, r * 2.8, 14, r * 2.8, { mat: 'stone', bevel: 3 }); }); }
