import type { Vec3 } from '@engine/core/math';
import { Nav } from '@gameplay/papa/nav';
import type { Env } from '../scenes/builder';
import { SceneBuilder } from '../scenes/builder';
import { M } from '../karwal/geo';
import { Rng } from '@engine/core/rng';
import { bags, fireEscape, hydrant, kerbside, postbox, ridge, stoop } from './street';

/** New York the way a man remembers the inside of a cab: an invented grid, not a map of anywhere. Metres, blocks of 74 by 52 with 14 m streets. */
export const BX = 88, BZ = 66, NX = 6, NZ = 6, HALF = 7;
/** Centre of the crossing of avenue i and street j. */
export const cross = (i: number, j: number): [number, number] => [(i - NX / 2) * BX, (j - NZ / 2) * BZ];
export const C = (e: number, n: number, y = 0): Vec3 => ({ x: e * M, y, z: -n * M });
/** A kerb a third of the way along a block, on the side the traffic keeps to. */
export const kerb = (i: number, j: number, along: 'e' | 'n', t = 0.5): Vec3 => { const [e, n] = cross(i, j); return along === 'e' ? C(e + BX * t, n - 3.4) : C(e + 3.4, n + BZ * t); };
export const TEA = kerb(3, 2, 'e', 0.5), GARAGE = kerb(0, 0, 'n', 0.42), RIVER = kerb(0, 4, 'n', 0.5);
export const night: Env = { sky: 'dusk', pal: ['#0c1030', '#2a2a54', '#8c5c66', '#ffbd90', '#6d4e6a', '#1e1d3e', 1], clouds: 0.5, sun: { az: -1.0, el: 0.32, color: '#8fa4e8', power: 0.8 }, ambient: { sky: '#7d8fd0', ground: '#6a5466', power: 1.0 }, fog: { color: '#4a4a6e', sun: '#b0708a', near: 420, far: 5200 }, exposure: 1.26, music: 'city', ambience: 'street', wind: 0.4 };
export interface City { b: SceneBuilder; nav: Nav }
export function city(seed = 19): City {
  const b = new SceneBuilder(seed), r = b.rng, X = (NX / 2 + 0.6) * BX * M, Z = (NZ / 2 + 0.6) * BZ * M, nav = new Nav(-X, -Z, X, Z, 40);
  b.box(0, -30, 0, X * 2 + 4000, 30, Z * 2 + 4000, { mat: 'dirt', tint: '#55545c', bevel: 0, uv: 300 });
  const d8 = new Rng(48); // the street's own dice, so dressing it never moves a building
  const WALLS = ['#a4503f', '#8d5a48', '#b79a7e', '#7c6a66', '#9a8472', '#6f5a55', '#c0a58a'];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const [e0, n0] = cross(i, j), e = e0 + BX / 2, n = n0 + BZ / 2, W = BX - HALF * 2, D = BZ - HALF * 2, q = C(e, n); b.region = `@c${i},${j}`;
    b.box(q.x, -4, q.z, W * M, 9, D * M, { mat: 'tile', tint: '#8f8c90', bevel: 2, uv: 90, solid: { noLedge: true } }); nav.rect(q.x, q.z, W * M, D * M, 0, 50);
    if ((i === 3 && j === 3) || (i === 1 && j === 4)) { // A small park: the only dark blocks.
      b.box(q.x, 5, q.z, (W - 8) * M, 3, (D - 8) * M, { mat: 'moss', tint: '#4c6140', bevel: 0, solid: false }); for (let k = 0; k < 16; k++) b.place(k % 2 ? 'tree-birch' : 'tree-oak', q.x + r.range(-0.4, 0.4) * W * M, 6, q.z + r.range(-0.4, 0.4) * D * M, r.range(0, 6), r.range(0.9, 1.3), { tint: r.next(), species: 'tahli' }); b.fence(q.x - (W / 2 - 3) * M, q.z - (D / 2 - 3) * M, q.x + (W / 2 - 3) * M, q.z - (D / 2 - 3) * M, 0, 120); b.fence(q.x - (W / 2 - 3) * M, q.z + (D / 2 - 3) * M, q.x + (W / 2 - 3) * M, q.z + (D / 2 - 3) * M, 0, 120); continue;
    }
    // The kerb. People hail from the south side of a street and the east side of an avenue, so the middle of those stays clear; the avenue under the railway has no room at all.
    const S0 = C(e, n0), S1 = C(e, n0 + BZ), A0 = C(e0, n), A1 = C(e0 + BX, n), stop: [number, number][] = [[-12, 12]]; b.region = `@k${i},${j}`;
    kerbside(b, nav, S0.x, S0.z, W, 'x', -1, 6.02, [], d8); if (j < NZ) kerbside(b, nav, S1.x, S1.z, W, 'x', 1, 6.02, stop, d8); if (i !== 4) kerbside(b, nav, A0.x, A0.z, D, 'z', 1, 6.02, stop, d8); if (i !== 3) kerbside(b, nav, A1.x, A1.z, D, 'z', -1, 6.02, [], d8);
    for (const s of [-1, 1]) { const x = q.x + d8.range(-0.36, 0.36) * W * M, z = q.z + s * (D / 2 - 0.9) * M; [hydrant(b, x, z), postbox(b, x + 70, z, s), bags(b, x - 90, z, d8)]; ridge(b, q.x - (W / 2 - 1) * M, q.z + s * (D / 2 + 0.35) * M, q.x - (W / 2 - 1 - d8.range(6, 14)) * M, q.z + s * (D / 2 + 0.35) * M, d8); } b.region = `@c${i},${j}`;
    const cols = r.int(3, 4), cw = (W - 5) / cols, tall = i >= 2 && i <= 4 ? 1.6 : 1;
    for (let c = 0; c < cols; c++) for (const s of [-1, 1]) {
      const w = cw * M - 6, d = ((D - 5) / 2) * M - 8, h = (r.range(9, 20) * tall) * M * 0.62, x = q.x + (-(W - 5) / 2 + cw * (c + 0.5)) * M, z = q.z + (s * (D - 5) * M) / 4, tint = r.pick(WALLS), brick = r.next() < 0.7;
      b.box(x, 5, z, w, h, d, { mat: brick ? 'brick' : 'plaster', tint, bevel: 0, uv: 120, ao: 0.3, solid: { noLedge: true } }); b.box(x, 5 + h, z, w + 10, 10, d + 10, { mat: 'plaster', tint: '#8f7c70', bevel: 0, solid: false }); b.box(x, 5, z + s * (d / 2 + 0.6), w - 8, 74, 1.4, { mat: 'dark', bevel: 0, solid: false });
      if (r.next() < 0.75) { const col = r.pick(['#ffcf87', '#ff9d6a', '#8fd6d0', '#f0e0b0', '#e8839a']); b.box(x, 16, z + s * (d / 2 + 1.6), w * 0.72, 40, 1.4, { mat: 'glow', tint: col, bevel: 0, solid: false }); b.poly('cloth', [{ x: x - w * 0.4, y: 68, z: z + s * (d / 2 + 1) }, { x: x + w * 0.4, y: 68, z: z + s * (d / 2 + 1) }, { x: x + w * 0.4, y: 56, z: z + s * (d / 2 + 30) }, { x: x - w * 0.4, y: 56, z: z + s * (d / 2 + 30) }], [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]], { tint: r.pick(['#8c2f2f', '#2f5f52', '#33507c', '#a8702c']), solid: false }); }
      { const f = z + s * (d / 2), floors = Math.min(6, Math.floor((h - 96) / 62)); if (brick && floors >= 3 && d8.next() < 0.5) fireEscape(b, x + d8.range(-0.18, 0.18) * w, f, s, floors); if (d8.next() < 0.3) stoop(b, x + w * 0.3, f, s); }
      // Windows: most dark, some lit, a few with the blue of a television.
      const wins = (ax: number, az: number, nx: number, nz: number, len: number) => { const cn = Math.max(2, Math.floor(len / 58)), rows = Math.floor((h - 96) / 62); for (let a = 0; a < cn; a++) for (let y = 0; y < rows; y++) { const k = r.next(), lit = k < 0.3, t = (a + 0.5) / cn - 0.5, px = ax + (nz ? t * len : 0), pz = az + (nx ? t * len : 0), y0 = 104 + y * 62, u = nz ? { x: 11, z: 0 } : { x: 0, z: 11 }, o = { x: nx * 0.9, z: nz * 0.9 }; const v = [{ x: px - u.x + o.x, y: y0, z: pz - u.z + o.z }, { x: px + u.x + o.x, y: y0, z: pz + u.z + o.z }, { x: px + u.x + o.x, y: y0 + 34, z: pz + u.z + o.z }, { x: px - u.x + o.x, y: y0 + 34, z: pz - u.z + o.z }]; b.poly(lit ? 'glow' : 'dark', v, (nz > 0 || nx < 0) ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]], { tint: k < 0.03 ? '#8fb6ff' : lit ? '#ffd394' : '#3a3f55', solid: false, nrm: Array(4).fill({ x: nx, y: 0, z: nz }) }); } };
      wins(x, z + (s * d) / 2, 0, s, w); if (c === 0) wins(x - w / 2, z, -1, 0, d); if (c === cols - 1) wins(x + w / 2, z, 1, 0, d);
      if (r.next() < 0.4) { b.cyl(x + w * 0.2, 5 + h, z, 3, 3, 34, { mat: 'timber', seg: 6, solid: false }); b.cyl(x + w * 0.2, 5 + h + 30, z, 26, 26, 50, { mat: 'timber', tint: '#7a5a40', seg: 14, solid: false }); b.cyl(x + w * 0.2, 5 + h + 80, z, 28, 2, 20, { mat: 'timber', tint: '#5f4632', seg: 14, solid: false }); }
    }
  }
  b.region = '';
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const [e, n] = cross(i, j); b.region = `@s${i >> 1},${j >> 1}`;
    // Crossings, lane dashes, lamps on alternate corners.
    for (const s of [-1, 1]) for (let k = -4; k <= 4; k++) { const p = C(e + k * 1.35, n + s * (HALF + 1.2)), q = C(e + s * (HALF + 1.2), n + k * 1.35); b.box(p.x, 0.3, p.z, 24, 0.5, 74, { mat: 'paint', tint: '#cfcac0', bevel: 0, solid: false }); b.box(q.x, 0.3, q.z, 74, 0.5, 24, { mat: 'paint', tint: '#cfcac0', bevel: 0, solid: false }); }
    if (i < NX) for (let k = 2; k < 11; k++) { const p = C(e + (BX * k) / 12.5, n); b.box(p.x, 0.3, p.z, 90, 0.5, 5, { mat: 'paint', tint: '#d6a83c', bevel: 0, solid: false }); } if (j < NZ) for (let k = 2; k < 9; k++) { const p = C(e, n + (BZ * k) / 10.5); b.box(p.x, 0.3, p.z, 5, 0.5, 90, { mat: 'paint', tint: '#d6a83c', bevel: 0, solid: false }); }
    for (const s of [-1, 1]) { const p = C(e + s * (HALF + 0.7), n + s * (HALF + 0.7)); if (i + (s + 1) / 2 > NX || j + (s + 1) / 2 > NZ || i + (s - 1) / 2 < 0 || j + (s - 1) / 2 < 0) continue; b.cyl(p.x, 4, p.z, 4, 3, 196, { mat: 'metal', tint: '#4b5058', seg: 8 }); b.box(p.x - s * 26, 196, p.z, 56, 4, 5, { mat: 'metal', tint: '#4b5058', bevel: 0, solid: false }); b.box(p.x - s * 50, 190, p.z, 20, 6, 10, { mat: 'glow', tint: '#ffd9a0', bevel: 0, solid: false }); if ((i + j) % 2 === 0) b.light(p.x - s * 50, 170, p.z, '#ffcf92', 1.25, 560); }
    if ((i * 3 + j) % 3 === 0 && i > 0 && j > 0) { const p = C(e - HALF - 0.6, n + HALF + 0.6); b.cyl(p.x, 4, p.z, 3, 3, 130, { mat: 'metal', tint: '#3d434b', seg: 7 }); b.box(p.x + 7, 92, p.z, 11, 36, 11, { mat: 'paint', tint: '#c99a2c', bevel: 1, solid: false }); for (const [y, c] of [[118, '#7a2a26'], [107, '#7a5a26'], [95, '#5fe09a']] as const) b.box(p.x + 13, y, p.z, 1.4, 7, 7, { mat: y === 95 ? 'glow' : 'dark', tint: c, bevel: 0, solid: false }); }
  } b.region = '';
  // The elevated line over the third avenue: iron legs, crossties, and the dark it makes underneath.
  const [el] = cross(4, 0); for (let n = -NZ / 2; n < NZ / 2; n += 0.25) { const p = C(el, n * BZ); b.region = `@el${Math.floor(n)}`; for (const s of [-1, 1]) { b.box(p.x + s * 5.2 * M, 0, p.z, 16, 232, 16, { mat: 'metal', tint: '#3f5a55', bevel: 0 }); } b.box(p.x, 226, p.z, 11.6 * M, 16, 18, { mat: 'metal', tint: '#3f5a55', bevel: 0, solid: false }); for (let k = 0; k < 5; k++) b.box(p.x, 243, p.z - k * (BZ * M * 0.05), 7 * M, 5, 26, { mat: 'timber', tint: '#4a3f38', bevel: 0, solid: false }); for (const s of [-1, 1]) b.box(p.x + s * 90, 247, p.z - BZ * M * 0.125, 8, 9, BZ * M * 0.25, { mat: 'metal', tint: '#7a7f86', bevel: 0, solid: false }); } b.region = '';
  // Water to the west, and the other shore's lights on it.
  const w = -X + 0.1 * BX * M; b.box(w - 1600, -26, 0, 3200, 22, Z * 2 + 3000, { mat: 'glass', tint: '#26304e', bevel: 0, solid: false }); for (let k = 0; k < 46; k++) { const h = r.range(200, 760), z = r.range(-1, 1) * (Z + 900); b.box(w - 2400 - r.range(0, 500), -10, z, r.range(110, 240), h, 120, { mat: 'dark', tint: '#4a4f70', bevel: 0, solid: false }); for (let y = 40; y < h; y += 74) if (r.next() < 0.7) b.box(w - 2330, y, z + r.range(-40, 40), 2, 14, r.range(16, 70), { mat: 'glow', tint: '#ffcf8a', bevel: 0, solid: false }); }
  for (const [x0, z0, x1, z1] of [[-X + 120, -Z + 200, X - 120, -Z + 200], [X - 120, -Z + 200, X - 120, Z - 200], [X - 120, Z - 200, -X + 120, Z - 200], [-X + 120, Z - 200, -X + 120, -Z + 200]]) { b.fence(x0, z0, x1, z1, -10, 260); const L = Math.hypot(x1 - x0, z1 - z0); b.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x0 === x1 ? 14 : L, 34, x0 === x1 ? L : 14, { mat: 'metal', tint: '#6d6f7c', bevel: 0, solid: false }); }
  { const t = TEA; b.box(t.x, 5, t.z + 5.4 * M, 90, 58, 44, { mat: 'metal', tint: '#c9ccd2', bevel: 3 }); b.box(t.x, 34, t.z + 4.75 * M, 74, 22, 3, { mat: 'glow', tint: '#fff0c0', bevel: 0, solid: false }); b.poly('cloth', [{ x: t.x - 56, y: 84, z: t.z + 5.4 * M }, { x: t.x + 56, y: 84, z: t.z + 5.4 * M }, { x: t.x + 56, y: 72, z: t.z + 3.9 * M }, { x: t.x - 56, y: 72, z: t.z + 3.9 * M }], [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]], { tint: '#d8632a', solid: false }); b.light(t.x, 54, t.z + 4 * M, '#ffe0a0', 1.4, 320); }
  return { b, nav };
}
/** One room over a laundry. */
export const roomNav = () => { const n = new Nav(-150, -125, 150, 119, 10); for (const [x, z, w, d] of [[-104, -50, 76, 130], [84, -99, 128, 42], [56, 46, 74, 50], [56, 84, 26, 24]]) n.rect(x, z, w, d, 0, 18); n.rect(0, -125, 300, 10, 0, 18); n.rect(0, 125, 300, 12, 0, 18); for (const s of [-1, 1]) n.rect(s * 150, 0, 8, 250, 0, 18); return n; };
export function room(): SceneBuilder {
  const b = new SceneBuilder(3), W = 300, D = 250; b.box(0, -12, 0, W, 12, D, { mat: 'planks', tint: '#8d6a4c', uv: 70 }); for (const s of [-1, 1]) b.box(s * (W / 2 + 5), 0, 0, 10, 132, D + 20, { mat: 'plaster', tint: '#8fa092', bevel: 0 }); b.box(0, 0, -D / 2 - 5, W + 20, 132, 10, { mat: 'plaster', tint: '#98a899', bevel: 0 }); b.fence(-W / 2, D / 2 - 6, W / 2, D / 2 - 6, 0, 130); b.box(0, 0, -D / 2 + 1, W, 9, 3, { mat: 'timber', tint: '#5f4a3a', bevel: 0, solid: false });
  // Window with somebody else's neon in it.
  b.box(-52, 46, -D / 2 + 1, 72, 58, 3, { mat: 'timber', tint: '#e0d6c0', bevel: 0, solid: false }); b.box(-52, 50, -D / 2 + 2, 62, 50, 3, { mat: 'glow', tint: '#5c6fb8', bevel: 0, solid: false }); b.box(-52, 50, -D / 2 + 4, 2.4, 50, 2, { mat: 'timber', tint: '#e0d6c0', bevel: 0, solid: false }); b.box(-52, 42, -D / 2 + 8, 82, 4, 16, { mat: 'timber', tint: '#cfc4ac', bevel: 1, solid: false }); b.lathe(-30, 46, -D / 2 + 9, [[5, 0], [6, 3], [3, 6], [1, 9]], { mat: 'gold', seg: 14, solid: false }); b.light(-52, 74, -D / 2 + 60, '#7f8fff', 1.3, 260);
  b.box(-104, 0, -50, 76, 20, 130, { mat: 'timber', tint: '#6d5140', bevel: 1 }); b.box(-104, 20, -50, 72, 9, 126, { mat: 'cloth', tint: '#b9a98a', bevel: 3, solid: false }); b.box(-104, 27, -104, 52, 8, 22, { mat: 'cloth', tint: '#efe6d2', bevel: 3, solid: false }); b.box(-104, 29, -18, 74, 4, 60, { mat: 'cloth', tint: '#8c2f3a', bevel: 1, solid: false });
  b.box(84, 0, -D / 2 + 26, 128, 40, 42, { mat: 'paint', tint: '#d9d3c0', bevel: 1 }); b.box(112, 40, -D / 2 + 26, 46, 3, 36, { mat: 'metal', tint: '#3a3d42', bevel: 0, solid: false }); b.cyl(112, 43, -D / 2 + 26, 13, 14, 17, { mat: 'metal', tint: '#b8bcc2', seg: 18, solid: false }); b.box(84, 84, -D / 2 + 12, 126, 34, 22, { mat: 'paint', tint: '#c9c2ac', bevel: 1, solid: false }); b.light(100, 70, -D / 2 + 60, '#ffb060', 1.5, 260);
  b.box(56, 0, 46, 74, 30, 50, { mat: 'planks', tint: '#a07a52', bevel: 1 }); b.box(50, 30, 46, 22, 2.4, 16, { mat: 'cloth', tint: '#3f5f8a', bevel: 0.6, solid: false }); b.box(76, 30, 40, 16, 1, 11, { mat: 'paint', tint: '#f3ecd8', bevel: 0, solid: false }); b.box(56, 0, 84, 26, 17, 24, { mat: 'timber', tint: '#7d5f42', bevel: 1 });
  b.box(142, 58, 40, 8, 26, 17, { mat: 'paint', tint: '#23262b', bevel: 2, solid: false }); b.box(136, 62, 40, 6, 20, 6, { mat: 'dark', bevel: 2, solid: false }); b.light(40, 104, 20, '#ffd9a0', 1.6, 340);
  b.spawn('door', 30, 0, 80, Math.PI); return b;
}
export const roomEnv: Env = { sky: 'cave', sun: { az: 0.6, el: 0.9, color: '#ffd8a6', power: 0.9 }, ambient: { sky: '#8f97c0', ground: '#7a5a4a', power: 0.95 }, fog: { color: '#2b2a38', sun: '#2b2a38', near: 900, far: 3000 }, exposure: 1.2, music: 'memory', ambience: 'street' };
