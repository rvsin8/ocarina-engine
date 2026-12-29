import { waterfront } from './waterfront';
import { lodging } from './lodging';
import type { Vec3 } from '@engine/core/math';
import { Nav } from '@gameplay/papa/nav';
import type { Env } from '../scenes/builder';
import { SceneBuilder } from '../scenes/builder';
import { M } from '../karwal/geo';
import { Rng } from '@engine/core/rng';
import { front, wallHeight } from './fronts';
import { bags, hydrant, kerbside, postbox, ridge } from './street';

/** New York the way a man remembers the inside of a cab: an invented grid, not a map of anywhere. Metres, blocks of 74 by 52 with 14 m streets. */
export const BX = 88, BZ = 66, NX = 6, NZ = 6, HALF = 7;
/** Inside edge of the western riverfront, in scene units. */
export const QUAY = -(NX / 2 + 0.6) * BX * M + 120;
/** Centre of the crossing of avenue i and street j. */
export const cross = (i: number, j: number): [number, number] => [(i - NX / 2) * BX, (j - NZ / 2) * BZ];
export const C = (e: number, n: number, y = 0): Vec3 => ({ x: e * M, y, z: -n * M });
/** A kerb a third of the way along a block, on the side the traffic keeps to. */
export const kerb = (i: number, j: number, along: 'e' | 'n', t = 0.5): Vec3 => { const [e, n] = cross(i, j); return along === 'e' ? C(e + BX * t, n - 3.4) : C(e + 3.4, n + BZ * t); };
export const TEA = kerb(3, 2, 'e', 0.5), GARAGE = kerb(0, 0, 'n', 0.42), RIVER = kerb(0, 4, 'n', 0.5);
export const BANK=QUAY;
export const night: Env = { sky: 'dusk', pal: ['#0c1030', '#2a2a54', '#8c5c66', '#ffbd90', '#6d4e6a', '#1e1d3e', 1], clouds: 0.5, sun: { az: -1.0, el: 0.32, color: '#8fa4e8', power: 0.8 }, ambient: { sky: '#7d8fd0', ground: '#6a5466', power: 1.0 }, fog: { color: '#4a4a6e', sun: '#b0708a', near: 420, far: 5200 }, exposure: 1.26, music: 'city', ambience: 'street', wind: 0.4 };
export interface City { b: SceneBuilder; nav: Nav }
export function city(seed = 19): City {
  const b = new SceneBuilder(seed), r = b.rng, X = (NX / 2 + 0.6) * BX * M, Z = (NZ / 2 + 0.6) * BZ * M, nav = new Nav(-X, -Z, X, Z, 40);
  b.box(0, -30, 0, X * 2 + 4000, 30, Z * 2 + 4000, { mat: 'dirt', tint: '#55545c', bevel: 0, uv: 300 });
  const trees = new Rng(702);
  const d8 = new Rng(48), d6 = new Rng(61); // the kerb has its own dice and so do the house fronts, so changing one never moves the other
  // Red brick, brownstone, buff, soot, and the odd house somebody painted. No two together need match.
  const WALLS = ['#a14a38', '#7d4436', '#b8956c', '#6a4a42', '#c9b08c', '#8f8378', '#93402f', '#a86a4c', '#5d6470'], STONES = ['#cbbfa9', '#8f6f5c', '#6f7a6c', '#b8ab98', '#5c4a42', '#d8cfbd'];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const [e0, n0] = cross(i, j), e = e0 + BX / 2, n = n0 + BZ / 2, W = BX - HALF * 2, D = BZ - HALF * 2, q = C(e, n); b.region = `@c${i},${j}`;
    b.box(q.x, -4, q.z, W * M, 9, D * M, { mat: 'tile', tint: '#8f8c90', bevel: 2, uv: 90, solid: { noLedge: true } }); nav.rect(q.x, q.z, W * M, D * M, 0, 50);
    if ((i === 3 && j === 3) || (i === 1 && j === 4)) { // A small park: the only dark blocks.
      b.box(q.x, 5, q.z, (W - 8) * M, 3, (D - 8) * M, { mat: 'paint', tint: '#a4aec6', bevel: 0, uv: 260, solid: false }); /* under last night's snow, and not a leaf on anything */ for (let k = 0; k < 16; k++) b.place(k % 2 ? 'tree-birch' : 'tree-oak', q.x + r.range(-0.4, 0.4) * W * M, 6, q.z + r.range(-0.4, 0.4) * D * M, r.range(0, 6), r.range(0.9, 1.3), { tint: r.next(), species: 'plane' }); b.fence(q.x - (W / 2 - 3) * M, q.z - (D / 2 - 3) * M, q.x + (W / 2 - 3) * M, q.z - (D / 2 - 3) * M, 0, 120); b.fence(q.x - (W / 2 - 3) * M, q.z + (D / 2 - 3) * M, q.x + (W / 2 - 3) * M, q.z + (D / 2 - 3) * M, 0, 120); continue;
    }
    // The kerb. People hail from the south side of a street and the east side of an avenue, so the middle of those stays clear; the avenue under the railway has no room at all.
    const S0 = C(e, n0), S1 = C(e, n0 + BZ), A0 = C(e0, n), A1 = C(e0 + BX, n), stop: [number, number][] = [[-12, 12]]; b.region = `@k${i},${j}`;
    kerbside(b, nav, S0.x, S0.z, W, 'x', -1, 6.02, [], d8); if (j < NZ) kerbside(b, nav, S1.x, S1.z, W, 'x', 1, 6.02, stop, d8); if (i !== 4) kerbside(b, nav, A0.x, A0.z, D, 'z', 1, 6.02, stop, d8); if (i !== 3) kerbside(b, nav, A1.x, A1.z, D, 'z', -1, 6.02, [], d8);
    for (const s of [-1, 1]) { const x = q.x + d8.range(-0.36, 0.36) * W * M, z = q.z + s * (D / 2 - 0.9) * M; [hydrant(b, x, z), postbox(b, x + 70, z, s), bags(b, x - 90, z, d8)]; ridge(b, q.x - (W / 2 - 1) * M, q.z + s * (D / 2 + 0.35) * M, q.x - (W / 2 - 1 - d8.range(6, 14)) * M, q.z + s * (D / 2 + 0.35) * M, d8); } b.region = `@c${i},${j}`;
    // Clipped plane trees on the outer strip of pavement. The middle
    // of the kerb stays clear where a passenger raises a hand.
    const plant = (x:number,z:number) => {
      const scale=trees.range(.51,.68);
      b.place('tree-birch',x,5,z,trees.range(0,6),scale,{species:'plane',sy:scale*1.34,tint:trees.next()});
    };
    for(const side of [-1,1]) {
      for(const sign of [-1,1]) {
        if(trees.next()<.79) plant(q.x+sign*trees.range(15,30)*M,q.z+side*(D/2-.52)*M);
        if(trees.next()<.56) plant(q.x+side*(W/2-.52)*M,q.z+sign*trees.range(13,21)*M);
      }
    }
    const cols = r.int(3, 4), cw = (W - 5) / cols, tall = i >= 2 && i <= 4 ? 1.6 : 1;
    for (let c = 0; c < cols; c++) for (const s of [-1, 1]) {
      const w = cw * M - 6, d = ((D - 5) / 2) * M - 8, floors = Math.max(2, Math.min(8, Math.floor(((r.range(9, 20) * tall) * M * 0.62 - 96) / 62) + 1)), h = wallHeight(floors), x = q.x + (-(W - 5) / 2 + cw * (c + 0.5)) * M, z = q.z + (s * (D - 5) * M) / 4, tint = r.pick(WALLS), brick = r.next() < 0.8, stone = d6.pick(STONES);
      b.box(x, 5, z, w, h, d, { mat: brick ? 'brickpale' : 'plaster', tint, bevel: 0, uv: 120, ao: 0.3, solid: { noLedge: true } }); b.box(x, 5 + h, z, w + 8, 7, d + 8, { mat: 'plaster', tint: stone, bevel: 0, solid: false }); b.box(x, 12 + h, z, w - 4, 1.6, d - 4, { mat: 'paint', tint: '#aeb6ca', bevel: 0, solid: false });
      // Shops on the avenues, houses with stoops on the side streets.
      front(b, { x, z: z + (s * d) / 2, nx: 0, nz: s, length: w }, floors, d6.next() < 0.5 ? 'shops' : 'house', stone, d6, i===0 && j===0 && c===1 && s===-1);
      if (c === 0) front(b, { x: x - w / 2, z, nx: -1, nz: 0, length: d }, floors, d6.next() < 0.86 ? 'shops' : 'house', stone, d6); if (c === cols - 1) front(b, { x: x + w / 2, z, nx: 1, nz: 0, length: d }, floors, d6.next() < 0.86 ? 'shops' : 'house', stone, d6);
      if (r.next() < 0.4) { b.cyl(x + w * 0.2, 5 + h, z, 3, 3, 34, { mat: 'timber', seg: 6, solid: false }); b.cyl(x + w * 0.2, 5 + h + 30, z, 26, 26, 50, { mat: 'timber', tint: '#7a5a40', seg: 14, solid: false }); b.cyl(x + w * 0.2, 5 + h + 80, z, 28, 2, 20, { mat: 'timber', tint: '#5f4632', seg: 14, solid: false }); }
    }
  }
  b.region = '';
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const [e, n] = cross(i, j); b.region = `@s${i >> 1},${j >> 1}`;
    // Crossings, lane dashes, lamps on alternate corners.
    for (const s of [-1, 1]) for (let k = -4; k <= 4; k++) { const p = C(e + k * 1.35, n + s * (HALF + 1.2)), q = C(e + s * (HALF + 1.2), n + k * 1.35); b.box(p.x, 0.3, p.z, 24, 0.5, 74, { mat: 'paint', tint: '#cfcac0', bevel: 0, solid: false }); b.box(q.x, 0.3, q.z, 74, 0.5, 24, { mat: 'paint', tint: '#cfcac0', bevel: 0, solid: false }); }
    if (i < NX) for (let k = 2; k < 11; k++) { const p = C(e + (BX * k) / 12.5, n); b.box(p.x, 0.3, p.z, 90, 0.5, 5, { mat: 'paint', tint: '#d6a83c', bevel: 0, solid: false }); } if (j < NZ) for (let k = 2; k < 9; k++) { const p = C(e, n + (BZ * k) / 10.5); b.box(p.x, 0.3, p.z, 5, 0.5, 90, { mat: 'paint', tint: '#d6a83c', bevel: 0, solid: false }); }
    for (const s of [-1, 1]) { const p = C(e + s * (HALF + 0.7), n + s * (HALF + 0.7)); if (i + (s + 1) / 2 > NX || j + (s + 1) / 2 > NZ || i + (s - 1) / 2 < 0 || j + (s - 1) / 2 < 0) continue; b.cyl(p.x, 4, p.z, 4, 3, 196, { mat: 'metal', tint: '#4b5058', seg: 8 }); b.box(p.x - s * 26, 196, p.z, 56, 4, 5, { mat: 'metal', tint: '#4b5058', bevel: 0, solid: false }); b.box(p.x - s * 50, 190, p.z, 20, 6, 10, { mat: 'glow', tint: '#ffd9a0', bevel: 0, solid: false }); b.halo(p.x - s * 50, 186, p.z, 179, '#ffc480', .58); if ((i + j) % 2 === 0) b.light(p.x - s * 50, 170, p.z, '#ffcf92', 1.25, 560); }
    if ((i * 3 + j) % 3 === 0 && i > 0 && j > 0) { const p = C(e - HALF - 0.6, n + HALF + 0.6); b.cyl(p.x, 4, p.z, 3, 3, 130, { mat: 'metal', tint: '#3d434b', seg: 7 }); b.box(p.x + 7, 92, p.z, 11, 36, 11, { mat: 'paint', tint: '#c99a2c', bevel: 1, solid: false }); for (const [y, c] of [[118, '#7a2a26'], [107, '#7a5a26'], [95, '#5fe09a']] as const) b.box(p.x + 13, y, p.z, 1.4, 7, 7, { mat: y === 95 ? 'glow' : 'dark', tint: c, bevel: 0, solid: false }); }
  } b.region = '';
  // The elevated line over the third avenue: iron legs, crossties, and the dark it makes underneath.
  const [el] = cross(4, 0); for (let n = -NZ / 2; n < NZ / 2; n += 0.25) { const p = C(el, n * BZ); b.region = `@el${Math.floor(n)}`; for (const s of [-1, 1]) { b.box(p.x + s * 5.2 * M, 0, p.z, 16, 232, 16, { mat: 'metal', tint: '#3f5a55', bevel: 0 }); } b.box(p.x, 226, p.z, 11.6 * M, 16, 18, { mat: 'metal', tint: '#3f5a55', bevel: 0, solid: false }); for (let k = 0; k < 5; k++) b.box(p.x, 243, p.z - k * (BZ * M * 0.05), 7 * M, 5, 26, { mat: 'timber', tint: '#4a3f38', bevel: 0, solid: false }); for (const s of [-1, 1]) b.box(p.x + s * 90, 247, p.z - BZ * M * 0.125, 8, 9, BZ * M * 0.25, { mat: 'metal', tint: '#7a7f86', bevel: 0, solid: false }); } b.region = '';
  // Water to the west, and the other shore's lights on it.
  waterfront(b,BANK,RIVER.z);
  const w = -X + 0.1 * BX * M;
  b.box(BANK - 1600, -21, 0, 3200, 22, Z * 2 + 3000, { mat: 'glass', tint: '#26304e', bevel: 0, solid: false });
  for (let k=0;k<46;k++) {
    const h=r.range(200,760), z=r.range(-1,1)*(Z+900), x=w-2400-r.range(0,500), width=r.range(110,240);
    const slab={mat:'paint',tint:'#3a3a59',bevel:0,solid:false} as const;
    b.box(x,-10,z,width,h,120,slab);
    const parapet=h-10;
    b.box(x,parapet,z,width*.71,17,84,slab);
    if(k%3===0) b.box(x,parapet+17,z,width*.49,38,55,slab);
    if(k%6===3) b.cyl(x,parapet+53,z,4,1.1,77,{...slab,seg:4});
    for(let y=40;y<h;y+=74) if(r.next()<.7) {
      const offset=r.range(-37,37), span=r.range(12,36);
      if (y+15<parapet) b.box(x+width/2+.4,y,z+offset,2,13,span,
        {mat:'glow',tint:k%5===4?'#a5b1db':'#ffcf8a',bevel:0,solid:false});
    }
  }
  for (const [x0, z0, x1, z1] of [[-X + 120, -Z + 200, X - 120, -Z + 200], [X - 120, -Z + 200, X - 120, Z - 200], [X - 120, Z - 200, -X + 120, Z - 200], [-X + 120, Z - 200, -X + 120, -Z + 200]]) { b.fence(x0, z0, x1, z1, -10, 260); const L = Math.hypot(x1 - x0, z1 - z0); b.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x0 === x1 ? 14 : L, 34, x0 === x1 ? L : 14, { mat: 'metal', tint: '#6d6f7c', bevel: 0, solid: false }); }
  { const t = TEA; b.box(t.x, 5, t.z + 5.4 * M, 90, 58, 44, { mat: 'metal', tint: '#c9ccd2', bevel: 3 }); b.box(t.x, 34, t.z + 4.75 * M, 74, 22, 3, { mat: 'glow', tint: '#fff0c0', bevel: 0, solid: false }); b.poly('cloth', [{ x: t.x - 56, y: 84, z: t.z + 5.4 * M }, { x: t.x + 56, y: 84, z: t.z + 5.4 * M }, { x: t.x + 56, y: 72, z: t.z + 3.9 * M }, { x: t.x - 56, y: 72, z: t.z + 3.9 * M }], [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]], { tint: '#d8632a', solid: false }); b.light(t.x, 54, t.z + 4 * M, '#ffe0a0', 1.4, 320); }
  return { b, nav };
}
/** One room over a laundry. */
export const roomNav = () => { const n = new Nav(-150, -125, 150, 119, 10); for (const [x, z, w, d] of [[-104, -50, 76, 130], [84, -99, 128, 42], [56, 46, 74, 50], [56, 84, 26, 24]]) n.rect(x, z, w, d, 0, 18); n.rect(0, -125, 300, 10, 0, 18); n.rect(0, 125, 300, 12, 0, 18); for (const s of [-1, 1]) n.rect(s * 150, 0, 8, 250, 0, 18); return n; };
export function room(): SceneBuilder {
  const b = new SceneBuilder(3), W = 300, D = 250; b.box(0, -12, 0, W, 12, D, { mat: 'planks', tint: '#8d6a4c', uv: 70 }); for (const s of [-1, 1]) b.box(s * (W / 2 + 5), 0, 0, 10, 132, D + 20, { mat: 'plaster', tint: '#8fa092', bevel: 0 }); b.box(0, 0, -D / 2 - 5, W + 20, 132, 10, { mat: 'plaster', tint: '#98a899', bevel: 0 }); b.fence(-W / 2, D / 2 - 6, W / 2, D / 2 - 6, 0, 130); b.box(0, 0, -D / 2 + 1, W, 9, 3, { mat: 'timber', tint: '#5f4a3a', bevel: 0, solid: false });
  // Window with somebody else's neon in it.
  b.box(-52, 46, -D / 2 + 1, 72, 58, 3, { mat: 'timber', tint: '#e0d6c0', bevel: 0, solid: false }); b.box(-52, 50, -D / 2 + 4, 2.4, 50, 2, { mat: 'timber', tint: '#e0d6c0', bevel: 0, solid: false }); b.box(-52, 42, -D / 2 + 8, 82, 4, 16, { mat: 'timber', tint: '#cfc4ac', bevel: 1, solid: false }); b.lathe(-30, 46, -D / 2 + 9, [[5, 0], [6, 3], [3, 6], [1, 9]], { mat: 'gold', seg: 14, solid: false }); b.light(-52, 74, -D / 2 + 60, '#6896ff', 2, 228);
  b.box(-104, 0, -50, 76, 20, 130, { mat: 'timber', tint: '#6d5140', bevel: 1 }); b.box(-104, 20, -50, 72, 9, 126, { mat: 'cloth', tint: '#b9a98a', bevel: 3, solid: false }); b.box(-104, 27, -104, 52, 8, 22, { mat: 'cloth', tint: '#efe6d2', bevel: 3, solid: false }); b.box(-104, 29, -18, 74, 4, 60, { mat: 'cloth', tint: '#8c2f3a', bevel: 1, solid: false });
  // Harpal sits on the floor at the end of the kitchen. Leave space
  // behind the overhang for him, without moving his original talk spot.
  b.boxCollider(84,0,-99,128,40,42,'paint');
  b.box(93,0,-99,110,40,42,{mat:'paint',tint:'#d9d3c0',bevel:1,solid:false}); b.box(112, 40, -D / 2 + 26, 46, 3, 36, { mat: 'metal', tint: '#3a3d42', bevel: 0, solid: false }); b.box(84, 84, -D / 2 + 12, 126, 34, 22, { mat: 'paint', tint: '#c9c2ac', bevel: 1, solid: false }); b.light(100, 70, -D / 2 + 60, '#ffd293', 1.1, 220);
  lodging(b);
  b.light(0, 108, 20, '#ffdcaf', .95, 290);
  b.spawn('door', 30, 0, 80, Math.PI); return b;
}
export const roomEnv: Env = { sky: 'cave', sun: { az: 0.6, el: 0.9, color: '#ffdbab', power: 0.76 }, ambient: { sky: '#8b9fce', ground: '#826757', power: 1.15 }, fog: { color: '#2b2a38', sun: '#2b2a38', near: 900, far: 3000 }, exposure: 1.2, music: 'memory', ambience: 'street' };
