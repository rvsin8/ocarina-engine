import type { Rng } from '@engine/core/rng';
import type { SceneBuilder } from '../scenes/builder';
import { STOREY, fireEscape, stoop } from './street';

/** The street side of a New York house, laid from one painted sheet (tools/papa/fronts.py): windows, a door, shopfronts, stonework. */
const V = (x: number, y: number, z: number) => ({ x, y, z }), SHEET = [2048, 1024] as const;
/** The ground floor is taller than the rest; above it every storey is the same. */
export const GROUND = 132, CAP = 44;
export const wallHeight = (floors: number) => GROUND + floors * STOREY + CAP;
type Cell = [x: number, y: number, w: number, h: number];
const pane = (i: number): Cell => [(i % 16) * 128, Math.floor(i / 16) * 192, 128, 192], shop = (i: number): Cell => [(i % 4) * 512, 384 + Math.floor(i / 4) * 288, 512, 288], strip = (i: number): Cell => [i * 512, 960, 512, 64];
const DOOR = 9, LIT = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29], TV = [30, 31];
/** 0 laundromat, 1 diner, 2 grocery, 3 pharmacy, 4 barber, 5 wines, 6 tailor (shuttered), 7 shoe repair (closed). */
const SHOPS = 8, SHOP_W = 206, SHOP_H = 116;
const AWNING = ['#8c2f2f', '#2f5f52', '#33507c', '#a8702c', '#5b3a5e'];

/** A wall seen from the street: its middle at the foot, the way it faces, how long it is. */
export interface Wall { x: number; z: number; nx: number; nz: number; length: number }
export function front(b: SceneBuilder, w: Wall, floors: number, style: 'shops' | 'house', stone: string, r: Rng, occupied=false) {
  const rx = w.nz, rz = -w.nx, N = V(w.nx, 0, w.nz), at = (t: number, y: number, o: number) => V(w.x + rx * t + w.nx * o, y, w.z + rz * t + w.nz * o);
  /** One picture from the sheet on the wall, `t` along it, foot at `y`. */
  const lay = (c: Cell, t: number, y: number, wide: number, tall: number, out = 0.8, tint = '#ffffff', part = 1) => {
    const e = 1.5, u0 = (c[0] + e) / SHEET[0], u1 = (c[0] + (c[2] - e) * part) / SHEET[0], v0 = 1 - (c[1] + c[3] - e) / SHEET[1], v1 = 1 - (c[1] + e) / SHEET[1];
    b.poly('front', [at(t - wide / 2, y, out), at(t + wide / 2, y, out), at(t + wide / 2, y + tall, out), at(t - wide / 2, y + tall, out)], [[0, 1, 2], [0, 2, 3]], { tint, nrm: [N, N, N, N], uvs: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], solid: false });
  };
  /** A band of stone that stands out from the wall: the painted face, and a real top and underside to catch the light. */
  const band = (i: number, y: number, tall: number, out: number, unit: number, tint = stone) => {
    const n = Math.max(1, Math.round(w.length / unit)), each = (w.length + out * 2) / n; for (let k = 0; k < n; k++) lay(strip(i), (k + 0.5) * each - w.length / 2 - out, y, each, tall, out, tint);
    const L = w.length / 2 + out; for (const [h, up] of [[y, -1], [y + tall, 1]] as const) b.poly('plaster', [at(-L, h, 0), at(L, h, 0), at(L, h, out), at(-L, h, out)], up > 0 ? [[0, 2, 1], [0, 3, 2]] : [[0, 1, 2], [0, 2, 3]], { tint: up > 0 ? '#aab2c6' : stone, nrm: Array(4).fill(V(0, up, 0)), solid: false });
  };
  const cols = Math.max(2, Math.floor((w.length - 16) / 86)), gap = w.length / cols, col = (k: number) => (k + 0.5) * gap - w.length / 2;
  // Upstairs. Most people are out or asleep.
  for (let y = 0; y < floors; y++) for (let k = 0; k < cols; k++) {
    const q = r.next(), i = q < 0.03 ? r.pick(TV) : q < 0.33 ? r.pick(LIT) : r.int(0,8);
    // Hold one silhouette in the first block, keeping the same random
    // sequence for every other window, shop and escape.
    const cell = occupied && y===0 ? (k===Math.floor(cols/2) ? 20 : i%9) : i;
    lay(pane(cell), col(k), GROUND + 16 + y * STOREY, 48, 74);
  }
  if (style === 'shops') {
    const n = Math.max(1, Math.floor((w.length - 70) / (SHOP_W + 8))), rest = (w.length - 58 - n * SHOP_W) / (n + 2);
    const door = r.next() < 0.5 ? 0 : n;
    let t = -w.length / 2 + rest, last = -1;
    for (let k = 0; k <= n; k++) {
      if (k === door) {
        lay(pane(DOOR), t + 29, 5, 58, 104, 1.2);
        t += 58 + rest;
        continue;
      }
      let i = r.int(0, SHOPS - 1); if (i === last) i = (i + 3) % SHOPS; last = i; const c = t + SHOP_W / 2; lay(shop(i), c, 5, SHOP_W, SHOP_H, 1.6); t += SHOP_W + rest;
      if (i < 6 && r.next() < 0.5) { const h = SHOP_W / 2 - 6, tint = r.pick(AWNING), v = [at(c - h, 93, 1.8), at(c + h, 93, 1.8), at(c + h, 78, 30), at(c - h, 78, 30), at(c + h, 70, 30), at(c - h, 70, 30)], up = V(w.nx * 0.45, 0.89, w.nz * 0.45); b.poly('cloth', v, [[0, 2, 1], [0, 3, 2], [3, 5, 4], [3, 4, 2]], { tint, nrm: [up, up, up, up, N, N], solid: false }); }
    }
  } else {
    band(2, 5, 28, 2.4, 208); const step = r.int(0, cols - 1); for (let k = 0; k < cols; k++) { if (k === step) continue; const q = r.next(); lay(pane(q < 0.35 ? r.pick(LIT) : r.int(0, 8)), col(k), 44, 46, 70); }
    if (Math.abs(w.nz) > 0) { stoop(b, at(col(step), 0, 0).x, w.z, w.nz); lay(pane(DOOR), col(step), 34, 40, 66, 3.2); } else lay(pane(DOOR), col(step), 5, 58, 104, 2.8);
  }
  band(3, GROUND - 8, 12, 3.4, 300); const top = GROUND + floors * STOREY; band(r.next() < 0.6 ? 0 : 1, top + 10, 30, 9, 230);
  // Iron stairs go between two windows, so a landing serves both.
  if (w.nz && floors >= 3 && r.next() < 0.55) { const k = r.int(0, cols - 2); fireEscape(b, at((k + 1) * gap - w.length / 2, 0, 0).x, w.z, w.nz, Math.min(6, floors), GROUND + 6); }
}
