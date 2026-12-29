import type { Vec3 } from '@engine/core/math';
import { Nav } from '@gameplay/papa/nav';
import { MARQUEES, bazaar, pandal, ringside, shadeTrees } from './pandal';
import { SceneBuilder } from '../scenes/builder';
import { fbm2, garland, smooth } from '../scenes/kit';
import { ENVS } from '../karwal/village';
import { M } from '../karwal/geo';

/** The fair is an invented place: a flat field by a canal, somewhere a morning's walk from Karwal. Metres east and north of the pit. */
export const F = (e: number, n: number, y = 0): Vec3 => ({ x: e * M, y, z: -n * M });
export const PIT = F(0, 0), VAID = F(32, -30.4), GATE = F(-6, -44);
export const WHEEL = F(-30, -16, 128);
export const STALLS = { churi: F(-15.4, -20), photo: F(10.8, -21), jalebi: F(-15.4, -11), dhol: F(13, 7) } as const;
const CLOTHS = ['#b8322c', '#e0a030', '#2f6b4f', '#2f4f86', '#d8632a', '#efe3c4'];
export interface Fair { b: SceneBuilder; nav: Nav }

/** The backs of the cloth stalls catch the sun. A row of small geometric
 * diamonds are visible even from the entrance. No extra collision surfaces. */
function hangings(b: SceneBuilder, w: number, d: number, a: string, c: string) {
  const band = (x: number, y: number, z: number, width: number, height: number, tint: string, roll = 0) =>
    b.box(x, y, z - d / 2, width, height, .6, { mat: 'cloth', tint, bevel: 0, solid: false, roll, ao: 0 });
  band(0, 9, 0, w, 101, a);
  for (const side of [-1, 1]) {
    for (const y of [17, 84]) {
      band(0, y, side * .75, w, 9, c);
      band(0, y + 3, side * 1.5, w, 2.7, '#ffca57');
    }
    for (let i = -2; i <= 2; i++) {
      const x = w * i / 5;
      band(x, 49, side, 16, 16, c, Math.PI / 4);
      band(x, 52, side * 2, 10, 10, i % 2 ? '#db6929' : '#ffca57', Math.PI / 4);
      band(x, 55, side * 3, 4, 4, a, Math.PI / 4);
    }
  }
}

/** An awning on four bamboo poles with a striped roof that sags the way old canvas does. */
function awning(k: Fair, e: number, n: number, yaw: number, w: number, d: number, c0: string, c1: string, inner?: () => void, h = 104) {
  const { b } = k, q = F(e, n); b.at(q.x, 0, q.z, yaw, () => {
    for (const i of [-1, 1]) for (const j of [-1, 1]) b.cyl(i * w / 2, -4, j * d / 2, 2.6, 2.1, h + (j < 0 ? 14 : 0) + 4, { mat: 'timber', tint: '#c9a366', seg: 7, solid: {} });
    const N = 8; for (let i = 0; i < N; i++) { const x0 = -w / 2 - 6 + (i * (w + 12)) / N, x1 = x0 + (w + 12) / N, sag = (x: number) => 7 * (1 - ((2 * x) / (w + 12)) ** 2), v = [{ x: x0, y: h + 14 - sag(x0), z: -d / 2 - 6 }, { x: x1, y: h + 14 - sag(x1), z: -d / 2 - 6 }, { x: x1, y: h - sag(x1), z: d / 2 + 10 }, { x: x0, y: h - sag(x0), z: d / 2 + 10 }]; b.poly('cloth', v, [[0, 2, 1], [0, 3, 2], [0, 1, 2], [0, 2, 3]], { tint: i % 2 ? c0 : c1, solid: false }); const m = (x0 + x1) / 2; b.tri('cloth', { x: x0, y: h - sag(x0), z: d / 2 + 10 }, { x: x1, y: h - sag(x1), z: d / 2 + 10 }, { x: m, y: h - 17 - sag(m), z: d / 2 + 11 }, { tint: i % 2 ? c0 : c1, solid: false }); }
    if (w < 170 && n !== -21) hangings(b, w, d, c0, c1);
    for (const side of [-1, 1]) {
      for (const y of [32, 74, 87]) b.cyl(side * w / 2, y, d / 2, 3, 3, 5, { mat: 'cloth', tint: c0, seg: 7, solid: false });
    }
    inner?.();
  }); k.nav.rect(q.x, q.z, w, d, yaw, 6);
}
const counter = (b: SceneBuilder, w: number, z: number, cloth: string) => { b.box(0, 0, z, w, 32, 24, { mat: 'planks', tint: '#a98050', bevel: 0 }); b.box(0, 32, z, w + 4, 2, 28, { mat: 'cloth', tint: cloth, bevel: 0, solid: false }); b.box(0, 14, z + 13.6, w + 4, 18, 1.4, { mat: 'cloth', tint: cloth, bevel: 0, solid: false }); };

/** The photographer's painted cloth. Keep the centre quiet for the two
 * sitters and repeat the canal from the cover just over their shoulders.
 * All the flat shapes share one cloth batch and the weave of the backing. */
function photoCloth(b: SceneBuilder) {
  b.box(0, 0, -40, 140, 104, 3, { mat: 'cloth', tint: '#c1dbd6', bevel: 0, uv: 32 });
  type Point = [number, number];
  function paint(depth: number, tint: string, xy: Point[]) {
    const v = xy.map(([x,y]) => ({ x, y, z: -38.5 + depth * .065 }));
    const triangles = [];
    for (let i = 1; i + 1 < xy.length; i++) triangles.push([0, i, i+1]);
    b.poly('cloth', v, triangles, { tint, solid: false, uv: 32 });
  }
  function oval(depth: number, tint: string, x: number, y: number, w: number, h: number, n = 16) {
    paint(depth, tint, Array.from({ length:n }, (_,i) => {
      const a = i * Math.PI * 2 / n;
      return [x + w*Math.cos(a), y + h*Math.sin(a)];
    }));
  }
  const gold = '#f8c543', ink = '#31415b', water = '#318986';
  oval(1, gold, -35, 59, 6.2, 6.2, 32);
  for (const [x,y,w] of [[-55,36,31],[-22,35,26],[20,34,31],[49,35,26]]) {
    oval(2,'#8fa6ac',x,y,Math.min(w,70-Math.abs(x)),13);
  }
  // Fine stands of poplar above the mustard.
  for (const [x,h] of [[-56,18],[-51,12],[-43,14],[-40,11],[-27,9],[20,13],[24,16],[29,12],[56,17]]) {
    paint(3,'#53687a',[[x-.24,35],[x+.24,35],[x+.1,38+h],[x-.1,38+h]]);
    oval(4,'#53687a',x,39+.62*h,1.5,.5*h,9);
  }
  paint(5,gold,[[-70,0],[70,0],[70,38],[-70,38]]);
  for (let row = 0; row < 4; row++) {
    const y = 35-row*(2.5+row*.55);
    paint(6,'#bc812f',[[-70,y],[70,y],[70,y+.28],[-70,y+.28]]);
  }
  paint(7,water,[[11,0],[55,0],[31,38],[25,38]]);
  for (const [x,y,w] of [[25,33,4],[26,32,6],[24,26,4],[25,25,9],[30,15,12]]) {
    paint(8,'#adcfc2',[[x,y],[x+w,y+.46],[x+w,y+.68],[x,y+.25]]);
  }
  oval(9,'#ab4939',28,37.5,10.7,4.7,24);
  paint(10,gold,[[17,32],[39,32],[39,36],[17,36]]);
  for (const x of [25.6,30.4]) oval(11,water,x,35,2.3,3.4,18);
  paint(12,water,[[22.8,30],[33,30],[32,34.5],[23.5,34.5]]);
  // The spreading tree makes a frame along the right edge of the print.
  paint(13,ink,[[38,13],[42,13],[41,54],[39.6,52]]);
  for (const [x,y,w] of [[34,54,7],[39,58,6],[45,60,7],[49,54,6],[55,58,6],[43,52,5]]) {
    paint(14,ink,[[39.7,45],[41,45],[x+.6,y],[x-.5,y]]);
    oval(15,ink,x,y,w,4.8,11);
  }
  for (const [x,y] of [[-44,68],[-40,69.7],[-32,67]]) {
    paint(16,ink,[[x-2.2,y+.9],[x,y],[x,y+.42]]);
    paint(16,ink,[[x,y],[x+2.2,y+1.25],[x,y+.42]]);
  }
}

export function fair(hour: 'day' | 'evening', seed = 5): Fair {
  const b = new SceneBuilder(seed), nav = new Nav(-58 * M, -58 * M, 58 * M, 58 * M, 24), k: Fair = { b, nav }, r = b.rng, evening = hour === 'evening';
  const inFair = (e: number, n: number) => Math.hypot(e / 1.15, n) < 47;
  b.ground(-150 * M, -150 * M, 150 * M, 150 * M, 200, (x, z) => (fbm2(x * 0.0011 + 4, z * 0.0011) - 0.5) * 60 * smooth(46 * M, 90 * M, Math.hypot(x / 1.15, z)), (x, z) => { const e = x / M, n = -z / M, f = Math.hypot(e / 1.15, n), w = fbm2(e * 0.12, n * 0.12); return [f < 46 ? 0.72 + w * 0.28 : f < 52 ? 1 - smooth(46, 52, f) : 0, 0, 0, f > 52 ? (Math.floor(e / 67) + Math.floor(n / 60)) % 2 ? 0.95 : 0.2 : 0.3]; }, (x, z) => (inFair(x / M, -z / M) ? 'dirt' : 'grass'));
  ringside(b);
  // Peaks of canvas across the fair. Leave the vendors and fight camera free.
  MARQUEES.forEach(([e,n,s],i)=>{
    const q=F(e,n), c=i%4, yaw=Math.atan2(-e,n)+.17*Math.sin(i*1.47);
    b.repeat('pandal-'+c, v=>{
      pandal(v,CLOTHS[c],CLOTHS[5],evening);
      bazaar(v,CLOTHS[c],c);
    },q.x,0,q.z,yaw,s,{near:true,far:3350,shadow:true});
  });
  shadeTrees(b);
  // The pit: turned earth, oiled and sieved, with a raised lip the crowd sits on.
  b.lathe(PIT.x, -3, PIT.z, [[212, 0], [208, 13], [190, 15], [176, 4]], { mat: 'dirt', tint: '#a9774b', seg: 40, solid: { noLedge: true } }); b.cyl(PIT.x, 0.4, PIT.z, 180, 180, 2, { mat: 'dirt', tint: '#c98f5c', seg: 40, solid: false }); nav.rect(PIT.x, PIT.z, 396, 396, 0, 8); nav.rect(PIT.x, PIT.z, 396, 396, Math.PI / 4, 0);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832, q = { x: PIT.x + Math.sin(a) * 300, z: PIT.z + Math.cos(a) * 300 }; if (i % 3 === 0) { b.cyl(q.x, 0, q.z, 4, 3, 172, { mat: 'timber', tint: '#c9a366', seg: 8 }); nav.rect(q.x, q.z, 10, 10, 0, 8); } const c = ((i + 3) / 12) * 6.2832; if (i % 3 === 0) garland(b, [q.x, 168, q.z], [PIT.x + Math.sin(c) * 300, 168, PIT.z + Math.cos(c) * 300], evening ? 'bulbs' : 'flags', 24); }
  awning(k, -15.4, -20, Math.PI / 2, 150, 84, '#b8322c', '#efe3c4', () => { counter(b, 130, 20, '#7a2f2f'); for (let i = 0; i < 5; i++) { b.cyl(-52 + i * 26, 36 - 18 / 2, 20, 1.4, 1.4, 18, { mat: 'timber', roll: Math.PI / 2, seg: 6, solid: false }); for (let j = 0; j < 7; j++) b.cyl(-60 + i * 26 + j * 2.6, 36 - 1.6 / 2, 20, 5, 5, 1.6, { mat: 'glass', tint: CLOTHS[(i + j) % 6], roll: Math.PI / 2, seg: 14, open: true, solid: false }); } });
  awning(k, -15.4, -11, Math.PI / 2, 130, 84, '#e0a030', '#efe3c4', () => { counter(b, 110, 20, '#d8a24a'); b.lathe(-26, 34, 18, [[4, 0], [18, 3], [21, 8]], { mat: 'metal', tint: '#4a4038', seg: 18, solid: false }); for (let i = 0; i < 9; i++) b.cyl(16 + (i % 3) * 9, 34 + Math.floor(i / 3) * 2.4, 14 + ((i * 5) % 9), 4.6, 4.6, 2.2, { mat: 'gold', tint: '#e8902a', seg: 10, solid: false }); b.light(-26, 46, 18, '#ff9a48', 1.0, 160, 0.3); });
  awning(k, 10.8, -21, -Math.PI / 2, 150, 90, '#2f4f86', '#efe3c4', () => {
    photoCloth(b);
    b.box(0, 0, 34, 20, 30, 20, { mat: 'timber', bevel: 0 });
    b.box(0, 30, 34, 15, 13, 18, { mat: 'dark', bevel: 1, solid: false });
    b.cyl(0, 36 - 8 / 2, 22, 4, 4, 8, { mat: 'metal', pitch: Math.PI / 2, seg: 12, solid: false });
  });
  // More stalls nobody needs but everybody walks past, on both sides of the way in.
  ([[-15.4, -29], [-15.4, -38], [10.8, -31], [10.8, -39], [24, -14], [24, -2], [-26, 6], [-24, 17], [20, 22], [33, 12]] as const).forEach(([e, n], i) => awning(k, e, n, e < 0 ? Math.PI / 2 : -Math.PI / 2, 120 + (i % 3) * 16, 80, CLOTHS[i % 6], CLOTHS[(i + 2) % 6], () => { counter(b, 100, 18, CLOTHS[(i + 1) % 6]); for (let j = 0; j < 6; j++) b.lathe(-42 + j * 16, 34, 18, [[3, 0], [6 + (j % 2) * 2, 4], [5, 8], [1.5, 11]], { mat: j % 2 ? 'dirt' : 'paint', tint: CLOTHS[(i + j) % 6], seg: 10, solid: false }); }));
  // The vaid's tent stands at the far corner, by the road.
  awning(k, 32, -33, Math.PI, 170, 110, '#efe3c4', '#d9cba4', () => { b.box(0, 0, 52, 164, 100, 3, { mat: 'cloth', tint: '#d9cba4', bevel: 0 }); for (let i = 0; i < 8; i++) b.lathe(-60 + i * 17, 0, 40, [[5, 0], [7, 8], [4, 15], [5, 18]], { mat: 'dirt', tint: '#a8764c', seg: 10, solid: false }); }); b.box(VAID.x - 44, 0, VAID.z + 6, 60, 15, 26, { mat: 'timber', tint: '#a5805a', bevel: 1 }); nav.rect(VAID.x - 44, VAID.z + 6, 60, 26, 0, 8);
  // A hand-turned wooden wheel with four cradles, and carts at the edge.
  const w = WHEEL;
  nav.rect(w.x, w.z, 210, 80, 0, 14);
  for (const side of [-1, 1]) {
    for (const foot of [-1, 1]) {
      b.cyl(w.x + foot * 42, -4, w.z + side * 28, 5, 4, 138, { mat: 'timber', tint: '#9a6f42', seg: 8, roll: foot * .31 });
    }
    b.box(w.x, w.y - 6, w.z + side * 28, 58, 12, 7, { mat: 'timber', tint: '#7f4122', solid: false });
  }
  b.cyl(w.x, w.y - 34, w.z, 4, 4, 68, { mat: 'metal', pitch: Math.PI / 2, seg: 10, solid: false });
  for (const [e, n, yaw] of [[-38, -34, 0.4], [-44, -24, 1.0], [36, 26, 2.2], [48, -20, -0.6]] as const) { const q = F(e, n); b.at(q.x, 0, q.z, yaw, () => { b.box(0, 26, 0, 58, 5, 104, { mat: 'planks', tint: '#9c7244', bevel: 0 }); for (const s of [-1, 1]) { b.box(s * 28, 31, 0, 3, 15, 100, { mat: 'planks', tint: '#8a6238', bevel: 0, solid: false }); b.cyl(s * 34, 22 - 4 / 2, 8, 22, 22, 4, { mat: 'timber', tint: '#7a5230', roll: Math.PI / 2, seg: 18, solid: false }); } b.box(0, 20, 84, 5, 5, 74, { mat: 'timber', bevel: 0, solid: false }); }); nav.rect(q.x, q.z, 74, 110, yaw, 10); }
  for (let i = 0; i < 5; i++) {
    const z = F(0, -8 - i * 8).z;
    const left = -13 * M, right = 8.4 * M;
    garland(b, [left, 120, z], [right, 120, z], evening ? 'bulbs' : 'flags', 30);
    for (const x of [left, right]) {
      b.cyl(x, 0, z, 3, 2, 174, { mat: 'timber', tint: '#ac7944', seg: 6, solid: false });
      const flag = { tint: CLOTHS[(i + (x < 0 ? 2 : 0)) % 5], solid: false };
      b.tri('cloth', { x, y: 171, z }, { x, y: 132, z }, { x: x + 55, y: 158, z: z - 12 }, flag);
      b.cyl(x, 173, z, 4, .5, 6, { mat: 'gold', seg: 7, solid: false });
    }
  }
  if (evening) for (const [e, n] of [[-6, -10], [-3, -28], [10, 8], [31, -28], [18, -20], [-22, 4]]) { const q = F(e, n); b.light(q.x, 96, q.z, '#ffbe78', 1.2, 420); }
  for (let i = 0; i < 46; i++) { const a = r.next() * 6.2832, d = r.range(56, 128), e = Math.sin(a) * d * 1.1, n = Math.cos(a) * d, y = b.heightAt(e * M, -n * M), kind = ['tree-pine', 'tree-oak', 'tree-birch'][i % 3], species = ['safeda', 'tahli', 'kikar'][i % 3], s = r.range(0.9, 1.4) * (i % 3 ? 1 : 1.4); b.place(kind, e * M, y - 3, -n * M, r.range(0, 6), s, { sy: s, tint: r.next(), species }); }
  b.grass = { density: 0.9, mask: (x, z) => { const f = Math.hypot(x / M / 1.15, z / M); return f < 44 ? 0.05 : smooth(44, 54, f); }, bounds: [-90 * M, -90 * M, 90 * M, 90 * M], tint: ['#6f9440', '#b3c85c'] };
  // The edge is a rope with flags; people come and go, but the story stays inside.
  // Lift the string above the arrival camera at the south gate.
  const pennantHeight = (post: number) => post === 12 || post === 13 ? 172 : 68;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 6.2832, c = ((i + 1) / 24) * 6.2832;
    const p = F(Math.sin(a) * 54, Math.cos(a) * 47), q = F(Math.sin(c) * 54, Math.cos(c) * 47);
    b.fence(p.x, p.z, q.x, q.z, -20, 200);
    b.cyl(p.x, -4, p.z, 2.4, 2, pennantHeight(i) + 6, { mat: 'timber', tint: '#c9a366', seg: 6, solid: false });
    garland(b, [p.x, pennantHeight(i), p.z], [q.x, pennantHeight(i + 1), q.z], 'flags', 12);
    nav.rect((p.x + q.x) / 2, (p.z + q.z) / 2, 10, Math.hypot(q.x - p.x, q.z - p.z), Math.atan2(q.x - p.x, q.z - p.z), 12);
  }
  return k;
}
export const fairEnv = (hour: 'day' | 'evening') => ({ ...ENVS[hour], fog: { ...ENVS[hour].fog, near: 1300, far: 6200 }, music: 'mela', ambience: 'village' });
