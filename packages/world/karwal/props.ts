import type { SceneBuilder } from '../scenes/builder';
import type { Rng } from '@engine/core/rng';

/** Woven cot. Rope is drawn both ways so it reads as weave from any side. */
export function charpai(b: SceneBuilder, x: number, z: number, yaw: number, y = 0, solid = true) {
  b.at(x, y, z, yaw, () => {
    for (const i of [-1, 1]) for (const j of [-1, 1]) b.lathe(i * 30, 0, j * 15, [[2.6, 0], [3.6, 5], [2.4, 9], [3.4, 13], [2.6, 17], [3.0, 20]], { mat: 'timber', tint: '#b9723c', seg: 9, solid: false });
    for (const j of [-1, 1]) b.cyl(0, 14.2 - 62 / 2, j * 15, 1.9, 1.9, 62, { mat: 'timber', tint: '#c98a50', roll: Math.PI / 2, seg: 8, solid: false }); for (const i of [-1, 1]) b.cyl(i * 30, 14.2 - 32 / 2, 0, 1.9, 1.9, 32, { mat: 'timber', tint: '#c98a50', pitch: Math.PI / 2, seg: 8, solid: false });
    for (let i = 0; i < 17; i++) b.box(-26 + i * 3.3, 15.4, 0, 1.5, 1.2, 29, { mat: 'cloth', tint: i % 4 === 2 ? '#b8452f' : '#e3d2a8', bevel: 0, solid: false, roll: 0.02 }); for (let j = 0; j < 9; j++) b.box(0, 15.9, -13 + j * 3.3, 57, 1.1, 1.5, { mat: 'cloth', tint: j % 3 === 1 ? '#2f6f73' : '#d8c494', bevel: 0, solid: false });
    if (solid) b.solid([[-32, 0, -17], [32, 0, -17], [32, 0, 17], [-32, 0, 17], [-32, 17, -17], [32, 17, -17], [32, 17, 17], [-32, 17, 17]].map(([px, py, pz]) => ({ x: px, y: py, z: pz })), [[4, 6, 5], [4, 7, 6], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]], { mat: 'cloth', noLedge: true });
  });
}
export function handpump(b: SceneBuilder, x: number, z: number, yaw: number) { b.at(x, 0, z, yaw, () => { b.cyl(0, 0, 0, 34, 34, 3, { mat: 'plaster', tint: '#b8ab92', seg: 20, solid: false }); b.lathe(0, 3, 0, [[5, 0], [4, 4], [4, 34], [6, 36], [6, 44], [3, 48]], { mat: 'metal', tint: '#3f6b63', seg: 10 }); b.cyl(0, 36 - 16 / 2, 8, 2.4, 2.2, 16, { mat: 'metal', tint: '#3f6b63', pitch: Math.PI / 2 + 0.3, seg: 8, solid: false }); b.box(0, 46, -12, 3, 3, 40, { mat: 'metal', tint: '#6b5a48', pitch: -0.35, bevel: 1, solid: false }); }); }
export function matka(b: SceneBuilder, x: number, z: number, s = 1, y = 0) { b.lathe(x, y, z, [[5 * s, 0], [12 * s, 6 * s], [13.5 * s, 13 * s], [9 * s, 20 * s], [5.4 * s, 23 * s], [7.4 * s, 26 * s]], { mat: 'dirt', tint: '#c06a3e', seg: 16 }); }
export function sitLedge(b: SceneBuilder, x: number, z: number, r: number, y = 0) { b.lathe(x, y, z, [[r + 5, 0], [r + 5, 13], [r + 3, 16]], { mat: 'brick', tint: '#a8674b', seg: 18, uv: 40 }); }
/** Dung cakes stacked to dry, the way every lane has them. */
export function upla(b: SceneBuilder, x: number, z: number, r: Rng) { for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - j; i++) b.cyl(x - 24 + i * 10 + j * 5, j * 8, z, 7, 6.4, 3, { mat: 'dirt', tint: r.next() < 0.5 ? '#7d6243' : '#8b6e4b', seg: 9, pitch: 1.25, solid: false }); }
export function haystack(b: SceneBuilder, x: number, y: number, z: number, r: Rng) { const s = r.range(0.8, 1.2); b.lathe(x, y - 4, z, [[38 * s, 0], [46 * s, 26 * s], [42 * s, 56 * s], [24 * s, 88 * s], [5 * s, 108 * s], [1, 114 * s]], { mat: 'thatch', tint: '#d2b16a', seg: 16, uv: 60 }); }
/** Rooftop tanks. Now and then a family has theirs cast as something it is proud of. */
export function waterTank(b: SceneBuilder, x: number, y: number, z: number, r: Rng) {
  const k = r.next(); b.box(x, y, z, 34, 16, 34, { mat: 'brick', tint: '#a8674b', bevel: 0, solid: false, uv: 40 });
  if (k > 0.93) { b.lathe(x, y + 16, z, [[5, 0], [17, 7], [23, 20], [23, 28], [17, 40], [5, 47]], { mat: 'paint', tint: '#f2efe6', seg: 14, solid: false }); for (let i = 0; i < 7; i++) { const a = i * 0.9; b.box(x + Math.cos(a) * 21, y + 30 + (i % 3) * 7, z + Math.sin(a) * 21, 10, 9, 10, { mat: 'paint', tint: '#1d1d20', bevel: 3, solid: false }); } return; }
  b.lathe(x, y + 16, z, [[16, 0], [17, 4], [16, 8], [17, 12], [16, 16], [17, 20], [16, 25], [11, 30], [5, 32], [5, 35]], { mat: 'paint', tint: k < 0.6 ? '#1c1d20' : k < 0.8 ? '#e9e6dc' : '#d9b13c', seg: 14, solid: false });
}
/** Rough stone or brick stubs with names scratched away. */
export const cloth = (b: SceneBuilder, x: number, y: number, z: number, w: number, h: number, yaw: number, tint: string) => b.box(x, y, z, w, h, 1, { mat: 'cloth', tint, yaw, bevel: 0, solid: false });

/**
 * Painted leaves on the steel gates along the lane. Borrow the lozenges and split colours of
 * Papa's shoulder cloth. Each plot keeps the same design every time the family comes home.
 * These sit in the existing paint batch and use at most the 48 triangles of the four old panels.
 */
export function gatePanels(b: SceneBuilder, x: number, z: number, width: number, height: number, plot: number) {
  const style = plot % 4, gold = ['#ddae59', '#e2c883', '#d99950'][Math.floor(plot / 4) % 3];
  const ivory = '#edd8ac', ink = ['#403037', '#183d46', '#72392e'][Math.floor(plot / 12) % 3];
  const X = width * .18, Y = height * .135;
  for (const side of [-1, 1]) for (const row of [.31, .69]) {
    const cx = x + side * width * .25, cy = height * row;
    const face = (path: number[][], tint: string, depth: number) => {
      const points = path.map(([u, v]) => ({ x: cx + X * u, y: cy + Y * v, z: z + depth }));
      b.poly('paint', points, path.slice(2).map((_, i) => [0, i + 1, i + 2]), {
        tint, solid: false, nrm: path.map(() => ({ x: 0, y: 0, z: 1 })),
        uvs: points.map(p => [p.x / 50, p.y / 50]),
      });
    };
    const diamond = (k: number, colour: string, depth: number) => face([[0, -k], [k, 0], [0, k], [-k, 0]], colour, depth);
    const square = (k: number, colour: string, depth: number) => face([[-k, -k], [k, -k], [k, k], [-k, k]], colour, depth);
    if (style === 0) {
      diamond(1, ivory, .6);
      diamond(.80, ink, .9);
      diamond(.54, gold, 1.2);
    } else if (style === 1) {
      square(1, gold, .6);
      square(.86, ink, .9);
      diamond(.71, ivory, 1.2);
      diamond(.46, gold, 1.5);
    } else if (style === 2) {
      for (const k of [-1, 1]) {
        face([[0, 0], [k, k * .5], [k * .5, k]], gold, .6);
        face([[0, 0], [-k * .5, k], [-k, k * .5]], ivory, .6);
      }
      diamond(.28, ink, .9);
    } else {
      square(1, ink, .6);
      for (const k of [-1, 1]) {
        face([[0, 0], [k * .84, k * .84], [0, k * .6]], gold, .9);
        face([[0, 0], [0, k * .6], [-k * .84, k * .84]], ivory, .9);
        face([[0, 0], [k * .6, -k * .42], [k * .6, k * .42]], gold, .9);
      }
      diamond(.26, ivory, 1.2);
    }
  }
}
