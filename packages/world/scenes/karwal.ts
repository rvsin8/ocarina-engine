import { SceneBuilder } from './builder';

// A fictional village's reunion festival, inspired by the craft and agricultural
// landscape of Punjab. These patterns are original, not copied textiles or photos.
// Textiles, inlays and crops are visual-only; the small courtyard bed has a narrow matching collider off the travel line.
const CLOTH = { rust: '#a74434', gold: '#eab645', ivory: '#f5d9a4', indigo: '#294f59', rose: '#ce7254' };
const point = (x: number, y: number, z: number) => ({ x, y, z });

/** An original embroidered-diamond design. Local XY plane, front facing +Z. */
export function wovenPanel(b: SceneBuilder, x: number, y: number, z: number, yaw: number, w: number, h: number, field: 'rust' | 'indigo' = 'rust') {
  b.at(x, y, z, yaw, () => {
    b.box(0, 0, 0, w, h, 1.2, { mat: 'cloth', tint: CLOTH[field], solid: false, bevel: 0.3, uv: 18 });
    // Narrow border and zigzag stitch rhythm, deliberately asymmetrical in colour.
    for (const s of [-1, 1]) {
      b.box(s * (w / 2 - 3.5), 2.5, 0.8, 2, h - 5, 0.4, { mat: 'cloth', tint: CLOTH.gold, solid: false, bevel: 0, uv: 8 });
      b.box(0, s < 0 ? 2.5 : h - 4.5, 0.8, w - 5, 2, 0.4, { mat: 'cloth', tint: CLOTH.gold, solid: false, bevel: 0, uv: 8 });
    }
    const diamond = (cx: number, cy: number, rx: number, ry: number, tint: string) => {
      b.poly('cloth', [point(cx, cy - ry, 1.13), point(cx + rx, cy, 1.13), point(cx, cy + ry, 1.13), point(cx - rx, cy, 1.13)], [[0, 1, 2], [0, 2, 3]], { tint, solid: false, uv: 10 });
    };
    const cellsX = 3, cellsY = 4, dx = (w - 14) / cellsX, dy = (h - 14) / cellsY;
    for (let j = 0; j < cellsY; j++) for (let i = 0; i < cellsX; i++) {
      const px = -w / 2 + 7 + dx * (i + 0.5), py = 7 + dy * (j + 0.5);
      diamond(px, py, dx * .43, dy * .42, (i + j) % 2 ? CLOTH.ivory : CLOTH.gold);
      // The embroidery's contrasting centre is geometry, not texture over a URL.
      b.at(0, 0, .09, 0, () => diamond(px, py, dx * .23, dy * .23, (i + j) % 2 ? CLOTH.indigo : CLOTH.rose));
    }
    // Short fringes folded onto the face; each lies clear of the floor/collision mesh.
    for (let i = 0; i < Math.floor(w / 4); i++) b.box(-w / 2 + 3 + i * 4, -2.5 + Math.sin(i * 1.8) * .4, .8, .8, 3, .6, { mat: 'cloth', tint: CLOTH.ivory, solid: false, bevel: 0, uv: 8 });
    b.box(0, h + 1, 0, w + 7, 2, 2.4, { mat: 'timber', tint: '#886043', solid: false, bevel: .3, uv: 30 });
  });
}

/** A radial floor inlay on the existing plaza tile circle. It leaves a clear route
 * to the lantern and never adds a collision surface. Original textile-inspired geometry. */
export function festivalInlay(b: SceneBuilder) {
  const Y = 5.22, sector = Math.PI / 8;
  const r = (radius: number, a: number, y = Y) => point(Math.cos(a) * radius, y, Math.sin(a) * radius);
  // Quads on XZ, clockwise seen from above, so the top face has +Y normals.
  const ring = (inside: number, outside: number, color: string) => {
    for (let i = 0; i < 64; i++) {
      const a = i * Math.PI / 32, c = a + Math.PI / 32;
      b.poly('tile', [r(inside, a), r(inside, c), r(outside, c), r(outside, a)], [[0, 1, 2], [0, 2, 3]], { tint: color, solid: false, uv: 48 });
    }
  };
  ring(106, 111, CLOTH.indigo); ring(152, 156, CLOTH.rust); ring(157, 160, CLOTH.gold);
  for (let i = 0; i < 16; i++) {
    const a = sector * i, q = sector * .44;
    b.poly('tile', [r(114, a), r(132, a + q), r(149, a), r(132, a - q)], [[0, 1, 2], [0, 2, 3]], { tint: i % 2 ? CLOTH.rust : CLOTH.indigo, solid: false, uv: 48 });
    // A small inset diamond lifts by a fraction of a unit to avoid z-fighting.
    b.poly('tile', [r(124, a, Y + .08), r(132, a + q * .45, Y + .08), r(140, a, Y + .08), r(132, a - q * .45, Y + .08)], [[0, 1, 2], [0, 2, 3]], { tint: i % 2 ? CLOTH.gold : CLOTH.ivory, solid: false, uv: 48 });
  }
}

/** Four wood posts and a woven bed surface beside an existing patio. The charpai
 * is placed off the travel line; its woven top is the only solid surface. */
export function charpai(b: SceneBuilder, x: number, z: number, yaw: number, y: number) {
  b.at(x, y, z, yaw, () => {
    const wood = { mat: 'timber' as const, tint: '#98603d', solid: false, bevel: .6, uv: 24 };
    for (const s of [-1, 1]) {
      b.box(s * 33, 16, 0, 4.4, 5, 103, wood);
      b.box(0, 16, s * 49, 69, 5, 4.4, wood);
      for (const t of [-1, 1]) {
        b.lathe(s * 33, 0, t * 49, [[3, 0], [4, 3], [3.1, 7], [4.6, 12], [3, 16], [3.8, 24]], { mat: 'timber', tint: '#a76240', seg: 7, solid: false });
      }
    }
    // A low backing and visible cross-woven stripes rather than a flat brown slab.
    b.box(0, 20, 0, 62, 1.2, 94, { mat: 'cloth', tint: '#aa814d', solid: { noLedge: true }, bevel: .2, uv: 8 });
    for (let i = -14; i <= 14; i++) b.box(i * 2.1, 21.25, 0, 1.2, .65, 93, { mat: 'cloth', tint: i % 5 === 0 ? CLOTH.rust : '#e6c88d', solid: false, bevel: 0, uv: 8 });
    for (let i = -22; i <= 22; i++) b.box(0, 21.85, i * 2.05, 61, .5, .82, { mat: 'cloth', tint: i % 7 === 0 ? CLOTH.indigo : '#b18d59', solid: false, bevel: 0, uv: 8 });
    b.box(0, 22.4, -35, 43, 5, 15, { mat: 'cloth', tint: CLOTH.rust, solid: false, bevel: 1.8, uv: 12 });
  });
}

/** Clay storage vessels and an enamel cup, authored as original silhouettes. */
export function courtyardVessels(b: SceneBuilder, x: number, z: number, yaw: number, y: number) {
  b.at(x, y, z, yaw, () => {
    for (const [px, pz, k] of [[-12, 0, 1], [7, 13, .72], [13, -7, .54]]) {
      const prof: [number, number][] = [[5, 0], [8, 3], [11, 12], [10, 20], [6, 25], [6, 27], [7, 29]];
      b.lathe(px, 0, pz, prof.map(([r, h]) => [r * k, h * k]), { mat: 'dirt', tint: '#b96b46', seg: 16, solid: false, uv: 32 });
      b.cyl(px, 28.7 * k, pz, 5.3 * k, 5.3 * k, .2, { mat: 'dark', seg: 12, solid: false });
      for (const yy of [17, 19.5]) b.cyl(px, yy * k, pz, 10.65 * k, 10.65 * k, .6 * k, { mat: 'paint', tint: '#daae76', seg: 16, solid: false });
    }
  });
}

export type FarmPlot = { minX: number; maxX: number; minZ: number; maxZ: number };
export const MUSTARD_PLOTS: readonly FarmPlot[] = [
  { minX: 170, maxX: 490, minZ: -2020, maxZ: -1660 },
  { minX: -570, maxX: -220, minZ: -2020, maxZ: -1820 },
  { minX: 580, maxX: 950, minZ: -2070, maxZ: -1800 },
];
const rand = (a: number, c: number, salt: number) => { const n = Math.imul(a + 47, 73856093) ^ Math.imul(c + 71, 19349663) ^ Math.imul(salt + 9, 83492791); return ((Math.imul(n ^ (n >>> 13), 1274126177) ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Ordered crop rows with minor spacing variation, separated by earthen strips.
 * A separate hash avoids advancing the existing scene RNG and moving any props. */
export function mustardRows(b: SceneBuilder, clear: (x: number, z: number) => boolean) {
  for (let p = 0; p < MUSTARD_PLOTS.length; p++) {
    const q = MUSTARD_PLOTS[p];
    for (let i = 0; q.minX + 12 + i * 26 < q.maxX - 12; i++) for (let j = 0; q.minZ + 12 + j * 25 < q.maxZ - 12; j++) {
      const x = q.minX + 12 + i * 26 + (rand(i, j, p) - .5) * 6, z = q.minZ + 12 + j * 25 + (rand(j, p, i) - .5) * 8;
      if (!clear(x, z)) continue;
      const s = .77 + rand(p, i, j) * .45;
      b.place('mustard', x, b.heightAt(x, z) - 1.4, z, rand(j, i, p + 3) * Math.PI * 2, s, { sy: s * (.94 + rand(i, j, p + 4) * .14), tint: rand(i, p, j + 2) });
    }
  }
}
