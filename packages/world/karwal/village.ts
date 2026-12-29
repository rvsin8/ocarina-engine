import type { Env, Mat } from '../scenes/builder';
import { SceneBuilder } from '../scenes/builder';
import { fbm2, garland, mix, noise2, smooth } from '../scenes/kit';
import { Nav } from '@gameplay/papa/nav';
import { Rng } from '@engine/core/rng';
import { CANAL, CORE, CUT, EDGE, EN, M, PLACE, PLOTS, Plot, SPARROW, WAYS, along, inside, lane, toLine, world } from './geo';
import { windbreaks } from './bunds';
import { frontage } from './frontage';
import { threshold } from './threshold';
import { rearWindows } from './lane-details';
import { lived, type Front } from './lived';
import { handpump } from './pump';
import { charpai, gatePanels, haystack, matka, sitLedge, upla, waterTank } from './props';

export type Era = 'now' | 'then';
export type Hour = 'lohri' | 'morning' | 'day' | 'evening' | 'mist' | 'last';
export interface Karwal { b: SceneBuilder; nav: Nav; era: Era; hour: Hour; lit: boolean; plots: Plot[]; tops: { x: number; z: number; w: number; d: number; yaw: number; h: number; id: number }[]; fronts: Front[] }
/** Open ground the story needs. Trees and ricks stay off it; the footprints already do. */
export const KEEP: [number, number, number][] = [[-196, -32, 17], [-36, -127, 7], [-214, -100, 9], [706, 632, 16], [226, 142, 7], [402, 322, 9], [500, 380, 6], [268, 176, 6], [560, 486, 7], [30, -92, 6], [515, -272, 10], [46, -40, 5]];
/** Doors and corners where a chapter happens. Nothing is left standing in front of them. */
const STORY: [number, number, number][] = [[24, -44, 5], [-30, 4, 5], [-18, 77, 5], [62, 75, 5], [6, -80, 5], [4, -84, 5], [28, -97, 5], [-26, -112, 6], [-107, 17.6, 6]];
/** Ground worn bare by people: the pitch, the akhara and its fire, the banyan, the bend, the school, the well and the mill. */
export const BARE: [number, number, number][] = [[-196, -32, 15], [-36, -127, 8.5], [46, -40, 6], [30, -92, 6], [706, 632, 15], [226, 142, 6], [402, 322, 8], [560, 486, 5]];
const worn = (e: number, n: number) => { let k = 0; for (const [a, b, r] of BARE) k = Math.max(k, 1 - smooth(r * 0.72, r * 1.25, Math.hypot(e - a, n - b))); return k; };
export const BOUNDS = { w: -430, e: 800, s: -600, n: 720 };

const ENV: Record<Hour, Env> = {
  // Winter haze over the plain is the look of the place, and also keeps the far fields cheap to draw.
  lohri: { sky: 'dusk', sunset: true, pal: ['#1d2650', '#575480', '#d98d72', '#ffbd86', '#c58f8c', '#474170', 1], clouds: 0.79, sun: { az: -1.35, el: 0.135, color: '#ff9f5e', power: 1.5 }, ambient: { sky: '#9aa6dc', ground: '#8a5a4a', power: 1.0 }, fog: { color: '#906e81', sun: '#ef9964', near: 420, far: 5200 }, exposure: 1.2, music: 'lohri', ambience: 'night', wind: 0.5 },
  morning: { sky: 'gold', pal: ['#7ba3c0', '#bfd2d3', '#eee0bd', '#fff0cc', '#fbf1de', '#d3c8b4', 0], clouds: 0.4, sun: { az: 1.25, el: 0.42, color: '#ffdca0', power: 2.9 }, ambient: { sky: '#c4d8e8', ground: '#a98a5e', power: 0.95 }, fog: { color: '#e6dabd', sun: '#ffe2a8', near: 700, far: 7600 }, exposure: 1.08, music: 'karwal', ambience: 'field', wind: 0.8 },
  day: { sky: 'day', pal: ['#5488b4', '#a9c8d4', '#e6e1cc', '#fff5dd', '#f4f1e8', '#c6ccd0', 0], clouds: 0.55, sun: { az: 0.5, el: 0.78, color: '#fff0cf', power: 3.0 }, ambient: { sky: '#cfe0ec', ground: '#a98f64', power: 1.0 }, fog: { color: '#dddccb', sun: '#f6e6c0', near: 800, far: 7600 }, exposure: 1.02, music: 'karwal', ambience: 'field', wind: 0.9 },
  evening: { sky: 'gold', sunset: true, pal: ['#6a87ae', '#c6b9b2', '#f3c18f', '#ffdba6', '#f7d5b0', '#b0979c', 0], clouds: 0.5, sun: { az: -1.3, el: 0.26, color: '#ffb977', power: 2.4 }, ambient: { sky: '#bfc7dd', ground: '#a4764e', power: 0.92 }, fog: { color: '#e2b98f', sun: '#ffc083', near: 560, far: 6200 }, exposure: 1.1, music: 'karwal', ambience: 'village', wind: 0.6 },
  mist: { sky: 'gold', pal: ['#aab7b8', '#cdd2cc', '#dedac9', '#fff3d6', '#e6e4da', '#c2c5c0', 0], clouds: 0.12, sun: { az: 1.1, el: 0.32, color: '#fbe9c6', power: 1.7 }, ambient: { sky: '#d6dde0', ground: '#a89a80', power: 1.15 }, fog: { color: '#cfd0c6', sun: '#f4e6c6', near: 160, far: 3000 }, exposure: 1.06, music: 'memory', ambience: 'village', wind: 0.3 },
  last: { sky: 'dusk', pal: ['#0b0f2b', '#20274e', '#3c4166', '#9fb2ea', '#3b416a', '#1a1f42', 1], clouds: 0.3, sun: { az: -1.5, el: 0.12, color: '#8fa2e6', power: 0.75 }, ambient: { sky: '#6f7fc0', ground: '#4a4058', power: 0.85 }, fog: { color: '#3d4166', sun: '#6c6a94', near: 90, far: 1900 }, exposure: 1.3, music: 'last', ambience: 'night', wind: 0.2 },
};
const NOW = ['#d9b79a', '#c8d1b4', '#b9c9d6', '#e6d3a6', '#d8a894', '#e9e1d0', '#c9b8d0', '#d4c39a'], THEN = ['#b48d60', '#a67f55', '#c09a6c', '#ad8a62'], BRICKS = ['#e0bfa6', '#d2ab92', '#e6c9ae', '#c99f88'], GATES = ['#2f6f73', '#7a2f2f', '#2e4f86', '#3d6b45', '#8a5a2a'];

/** Which side of a plot meets a lane, as a frame whose local +Z is the street front. */
export function front(p: Plot) {
  const c = Math.cos(p.a), s = Math.sin(p.a); let best = { d: 1e9, yaw: p.a, w: p.w, dd: p.d };
  for (const [k, half, w, d] of [[0, p.d / 2, p.w, p.d], [1, p.w / 2, p.d, p.w], [2, p.d / 2, p.w, p.d], [3, p.w / 2, p.d, p.w]]) {
    const yaw = p.a + (k * Math.PI) / 2, fe = Math.sin(yaw), fn = -Math.cos(yaw), q = lane(p.e + fe * half, p.n + fn * half); if (q.d < best.d - 0.05) best = { d: q.d, yaw, w, dd: d };
  } void c; void s; return best;
}
/** Buildings standing in each era. The 1970s set is a reconstruction: the ring road strip and outer plots came later. */
export function standing(era: Era): Plot[] {
  if (era === 'now') return PLOTS; const rng = new Rng(1974), school = PLACE.school.plot.id;
  return PLOTS.filter((p) => { const k = rng.next(); if (p.id === PLACE.home.plot.id) return true; if (p.id === school || p.id === PLACE.gurdwara.plot.id) return p.id !== school; return inside(p.e, p.n, CORE) ? k < 0.74 : lane(p.e, p.n).d < 14 && p.n < 40 && k < 0.24; }).map((p) => ({ ...p, h: Math.min(p.h, 3.1) }));
}
const flat = (e: number, n: number) => 1 - smooth(6, 26, Math.min(inside(e, n, EDGE) ? 0 : toLine(e, n, EDGE).d, lane(e, n).d));
/**
 * No open source gives the canal's width. The surveyed road beside it does set a limit: its centre comes within 5.5 m of the canal's, and
 * it needs 2 m of that for itself. So the canal is drawn at the widest the survey allows, 3.5 m from the middle to the lip.
 */
export const LIP = 3.5;
/** The terrain grid is too coarse to cut a channel this narrow, so it drops away under the banks and the banks are laid over it. */
const under = (e: number, n: number) => { const c = toLine(e, n, CANAL).d; return c > 7.4 ? ground(e, n) : mix(ground(e, n), -92, 1 - smooth(5.2, 7.4, c)); };
export function ground(e: number, n: number) {
  const c = toLine(e, n, CANAL).d, bed = 1 - smooth(2.3, LIP, c), bank = smooth(LIP, 5.5, c) * (1 - smooth(14, 22, c)), f = flat(e, n);
  return mix((fbm2(e * 0.02 + 9, n * 0.02) - 0.5) * 16 - 9, 0, f) * (1 - bed) * (1 - bank * 0.6) + bank * 26 * (1 - f * 0.4) - bed * 92;
}
/** Consolidated holdings in this district lie square to north. One killa is 220 by 198 feet. */
export const FIELD_COT: EN = [-211.2,-100.2];
export const KILLA: EN = [67.06, 60.35];
export type Crop = 'wheat' | 'mustard' | 'cane' | 'berseem' | 'plough';
export function crop(e: number, n: number, era: Era = 'now'): Crop { const i = Math.floor(e / KILLA[0]), j = Math.floor(n / KILLA[1]), k = noise2(i * 7.31 + (era === 'now' ? 3 : 40), j * 5.17 + 11); return k < 0.40 ? 'wheat' : k < 0.60 ? 'mustard' : k < 0.72 ? 'plough' : k < 0.86 ? 'berseem' : 'cane'; }
const bund = (e: number, n: number) => { const u = ((e % KILLA[0]) + KILLA[0]) % KILLA[0], v = ((n % KILLA[1]) + KILLA[1]) % KILLA[1]; return Math.min(u, KILLA[0] - u, v, KILLA[1] - v); };

/** A strip that follows a surveyed line. `sec` is a list of [offset m, height units]. */
export function ribbon(b: SceneBuilder, line: EN[], sec: [number, number][], mat: Mat, tint: string, o: { solid?: boolean; lift?: number; uv?: number; follow?: boolean } = {}) {
  const pts = along(line, 5), uv = o.uv ?? 80; let run = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const N = (k: number): EN => { const a = pts[Math.max(0, k - 1)], c = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l]; }, n0 = N(i), n1 = N(i + 1), L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) * M;
    b.region = region(pts[i][0], pts[i][1]); const v: { x: number; y: number; z: number }[] = [], nr: typeof v = [], uvs: number[][] = [], tris: number[][] = [];
    sec.forEach(([off, y], k) => { const q = sec[Math.min(sec.length - 1, k + 1)], r = sec[Math.max(0, k - 1)], sl = (q[1] - r[1]) / Math.max(0.01, (q[0] - r[0]) * M), il = 1 / Math.hypot(1, sl); for (const [p, m, t] of [[pts[i], n0, run], [pts[i + 1], n1, run + L]] as const) { const e = p[0] + m[0] * off, n = p[1] + m[1] * off, w = world(e, n, y + (o.follow === false ? 0 : ground(e, n)) + (o.lift ?? 1.4)); v.push(w); nr.push({ x: -m[0] * sl * il, y: il, z: m[1] * sl * il }); uvs.push([(off * M) / uv, t / uv]); } });
    for (let k = 0; k + 1 < sec.length; k++) { const a = k * 2; tris.push([a, a + 1, a + 2], [a + 2, a + 1, a + 3]); }
    // Normals decide which way is up; flip any triangle wound the other way.
    const up = tris.map(([x, y, z]) => { const p = v[x], q = v[y], r = v[z]; return (q.z - p.z) * (r.x - p.x) - (q.x - p.x) * (r.z - p.z) > 0 ? [x, y, z] : [x, z, y]; });
    b.poly(mat, v, up, { tint, nrm: nr, uvs, solid: o.solid ? { noLedge: true } : false }); run += L;
  } b.region = '';
}
export const region = (e: number, n: number) => `@${Math.floor(e / 55)},${Math.floor(n / 55)}`;

function house(k: Karwal, p: Plot, r: Rng) {
  const { b, era } = k, f = front(p), W = f.w * M, D = f.dd * M, now = era === 'now', h = Math.max(now ? 104 : 96, Math.min(p.h * M, now ? 208 : 112)), two = now && h > 168 && W > 200 && D > 200, body = two ? h * 0.56 : h, w = world(p.e, p.n), y0 = 0;
  const brick = r.next() < (now ? 0.42 : 0.38), wall: Mat = brick ? 'brick' : 'plaster', tint = brick ? BRICKS[r.int(0, 3)] : (now ? NOW : THEN)[r.int(0, now ? 7 : 3)], trim = now ? r.pick(['#e8dcc2', '#a65a44', '#7c8f9a', '#d9b24a']) : '#8d6a46', gate = r.pick(GATES), open = f.d < 9, solid = { noLedge: true, camPass: false };
  b.region = region(p.e, p.n); k.nav.rect(w.x, w.z, W, D, f.yaw, 13); k.tops.push({ x: w.x, z: w.z, w: W, d: D, yaw: f.yaw, h: body + 22, id: p.id });
  b.at(w.x, y0, w.z, f.yaw, () => {
    const Z = D / 2, X = W / 2, q = { bevel: 0, solid: false } as const;
    b.box(0, -24, 0, W, body + 24, D, { mat: wall, tint, bevel: 0, uv: brick ? 64 : 110, ao: 0.42, solid }); b.box(0, -10, 0, W + 7, 24, D + 7, { mat: 'brick', tint: '#b98e78', ...q, uv: 52, ao: 0.5 });
    // Flat roof, parapet with a coping. Mud roofs of the older village have a rounded lip instead.
    if (now) { const P = 25; for (const s of [-1, 1]) { b.box(0, body, s * (Z - 4), W, P, 8, { mat: wall, tint, ...q, uv: 64, ao: 0 }); b.box(s * (X - 4), body, 0, 8, P, D - 16, { mat: wall, tint, ...q, uv: 64, ao: 0 }); b.box(0, body + P, s * (Z - 4), W + 5, 4, 12, { mat: 'plaster', tint: trim, ...q }); b.box(s * (X - 4), body + P, 0, 12, 4, D + 5, { mat: 'plaster', tint: trim, ...q }); } b.box(0, body - 7, Z + 3, W + 6, 5, 9, { mat: 'plaster', tint: trim, ...q }); }
    else { b.box(0, body - 3, 0, W + 13, 11, D + 13, { mat: 'plaster', tint: '#a88257', bevel: 4, solid: false, ao: 0 }); for (let i = 0, n = Math.floor(W / 34); i < n; i++) b.cyl(-X + 20 + i * 34, body - 13, Z - 2, 3.6, 3.2, 15, { mat: 'timber', pitch: Math.PI / 2, seg: 6, solid: false }); }
    if (two) { const uw = W * r.range(0.5, 0.8), ud = D * r.range(0.45, 0.7), ux = (W - uw) / 2 * r.pick([-1, 1]), uz = -(D - ud) / 2; b.box(ux, body, uz, uw, h - body, ud, { mat: wall, tint, bevel: 0, uv: 80, ao: 0.2, solid }); b.box(ux, h, uz, uw + 16, 6, ud + 16, { mat: 'plaster', tint: trim, ...q }); b.box(ux + uw * 0.2, body + 20, uz + ud / 2 + 1, 34, 34, 3, { mat: k.lit && r.next() < 0.6 ? 'glow' : 'dark', ...q }); b.box(ux - uw * 0.2, body, uz + ud / 2 + 1, 32, 64, 3, { mat: 'planks', tint: gate, ...q }); k.tops.push({ x: b.world(ux, 0, uz).x, z: b.world(ux, 0, uz).z, w: uw, d: ud, yaw: f.yaw, h: h + 6, id: p.id }); }
    else if (now && W > 170 && r.next() < 0.45) b.box((X - 34) * r.pick([-1, 1]), body, -Z + 34, 56, 62, 56, { mat: wall, tint, ...q, uv: 70 });
    if (now && r.next() < 0.42) waterTank(b, (X - 40) * r.pick([-1, 1]), body, r.range(-0.3, 0.3) * D, r);
    if (now) rearWindows(b, p.id, W, D, body, f.yaw, k.lit, k.hour === 'lohri');
    if (open) { // The lane side: an iron gate or plank door under a painted arch, and barred windows.
      const windows: number[] = [];
      const gw = W > 220 && now ? 84 : 46, gx = W > 150 ? r.range(-0.25, 0.25) * W : 0, gh = gw > 60 ? 86 : 74;
      b.box(gx, 0, Z + 1, gw + 14, gh + 9, 6, { mat: 'plaster', tint: trim, ...q }); b.box(gx, 0, Z + 3.4, gw, gh, 4, { mat: now ? 'paint' : 'planks', tint: now ? gate : '#7c5a3a', ...q, uv: 50 }); b.box(gx, 0, Z + 5.6, 1.6, gh, 1.2, { mat: 'dark', ...q });
      if (now) gatePanels(b, gx, Z + 5.4, gw, gh, p.id);
      else for (const s of [-1, 1]) for (const yy of [22, 52]) b.box(gx + s * gw * 0.25, yy, Z + 5.6, gw * 0.34, 3, 1.2, { mat: 'paint', tint: '#5a4028', ...q });
      k.fronts.push({ plot: p, x: w.x, z: w.z, yaw: f.yaw, W, D, gate: gx, wide: gw + 24, room: f.d * M - 14, body: body + 4 });
      if (gw > 60) { b.box(gx, gh + 9, Z + 1, gw + 26, 12, 12, { mat: 'plaster', tint: trim, ...q }); b.lathe(gx, gh + 21, Z, [[15, 0], [13, 6], [5, 11], [1, 15]], { mat: 'plaster', tint: trim, seg: 10, solid: false }); }
      b.box(gx, -4, Z + 15, gw + 24, 9, 26, { mat: 'brick', tint: '#9c6249', bevel: 0, uv: 40, solid: { noLedge: true } });
      for (const s of [-1, 1]) { const wx = s * W * 0.36; if (Math.abs(wx - gx) < gw / 2 + 30) continue; windows.push(wx); const lit = k.lit && r.next() < 0.5; b.box(wx, 40, Z + 1, 36, 38, 5, { mat: 'timber', tint: now ? trim : '#8a6644', ...q }); b.box(wx, 43, Z + 2.6, 29, 31, 3.6, { mat: lit ? 'glow' : 'dark', tint: lit ? '#ffb664' : '#b89c7c', ...q }); for (let i = -2; i <= 2; i++) b.box(wx + i * 6, 43, Z + 5, 1.3, 31, 1.3, { mat: 'metal', tint: now ? gate : '#4a4038', ...q }); b.box(wx, 80, Z + 9, 46, 4, 18, { mat: 'plaster', tint: trim, ...q }); if (lit && r.next() < 0.5) { const v = b.world(wx, 60, Z + 26); b.lights.push({ x: v.x, y: v.y, z: v.z, color: '#ffb765', power: 0.7, radius: 190, flicker: 0 }); } }
      frontage(b,p.id,W,D,body,f.yaw,now,{x:gx,w:gw,h:gh},windows,k.hour==='lohri');
      if (r.next() < 0.2) upla(b, gx > 0 ? -X + 30 : X - 30, Z + 13, r);
    } else frontage(b,p.id,W,D,body,f.yaw,now);
  }); b.region = '';
}

/** Fence and frame of the story's home. A real plot; the house on it is invented. */
export const HOME = (() => { const p = PLACE.home.plot, half = { e: p.d / 2, n: p.w / 2 }, east = p.e + half.e; return { e: p.e, n: p.n, half, east, gate: [east, p.n - 1.5] as EN, court: [p.e + 1.6, p.n - 1.4] as EN, cot: [p.e - 1.2, p.n - 4.6] as EN, chulha: [p.e + 4.6, p.n + 4.4] as EN, door: [p.e - 3.4, p.n + 0.4] as EN, step: [east + 1.5, p.n - 1.5] as EN }; })();
/** Both timelines share the brick seat, the mark and the burn ring. */
export const LEDGE = { ...world(HOME.east+.55,HOME.gate[1]+3.4), y:18.06 };
export const SCRATCHED_BRICK = { ...LEDGE, x:LEDGE.x+14.9, y:7.9 };
function family(k: Karwal) {
  const { b, era } = k, now = era === 'now', H = HOME, wallT = 0.34, tint = now ? '#cfb48e' : '#b18a5e', mat: Mat = now ? 'brick' : 'plaster', q = { mat, tint: now ? '#dcb79e' : tint, bevel: 0, uv: 62, ao: 0.4, solid: { noLedge: true, camPass: true } } as const;
  b.region = region(H.e, H.n); const box = (e0: number, n0: number, e1: number, n1: number, h: number, o: object = q) => { const w = world((e0 + e1) / 2, (n0 + n1) / 2); b.box(w.x, -20, w.z, Math.abs(e1 - e0) * M, h * M + 20, Math.abs(n1 - n0) * M, o as never); k.nav.rect(w.x, w.z, Math.abs(e1 - e0) * M, Math.abs(n1 - n0) * M, 0, 13); };
  const W = H.e - H.half.e, E = H.east, S = H.n - H.half.n, N = H.n + H.half.n, g = H.gate[1], gw = 1.35;
  box(W, S, E, S + wallT, 1.9); box(E - wallT, S, E, g - gw, 1.9); box(E - wallT, g + gw, E, N, 1.9); for (const s of [-1, 1]) { const w = world(E - 0.2, g + s * (gw + 0.25)); b.box(w.x, 0, w.z, 24, 96, 24, { ...q, solid: false }); b.box(w.x, 96, w.z, 30, 6, 30, { mat: 'plaster', tint: '#e3d2ac', bevel: 1, solid: false }); }
  { const w = world(E - 0.2, g); b.box(w.x, 98, w.z, 26, 15, (gw * 2 + 1.1) * M, { mat: 'plaster', tint: '#d8c08c', bevel: 2, solid: false }); }
  const door = world(E,g); threshold(b,door.x,door.z,now);
  // Rooms along the west side and a kitchen in the north-east corner, all under one flat roof.
  const room = { mat: (now ? 'plaster' : 'plaster') as Mat, tint: now ? '#d9c39c' : '#b9935f', bevel: 0, uv: 110, ao: 0.4, solid: { noLedge: true } }; box(W, S, W + 4.6, N, 3.2, room); box(W + 4.6, N - 2.6, E - wallT, N, 3.0, room);
  const roof = (e0: number, n0: number, e1: number, n1: number, y: number) => { const w = world((e0 + e1) / 2, (n0 + n1) / 2); b.box(w.x, y * M, w.z, (e1 - e0) * M + 16, 7, (n1 - n0) * M + 16, { mat: 'plaster', tint: now ? '#c9a77a' : '#a88257', bevel: 1, solid: false }); }; roof(W, S, W + 4.6, N, 3.2); roof(W + 4.6, N - 2.6, E, N, 3.0);
  for (const [n, lit] of [[H.door[1], true], [H.n - 4.4, false]] as const) { const w = world(W + 4.6, n); b.box(w.x + 2, 0, w.z, 6, 76, 40, { mat: 'planks', tint: now ? '#3f6a70' : '#7c5a3a', bevel: 0, solid: false, uv: 46 }); b.box(w.x + 1, 0, w.z, 5, 83, 50, { mat: 'timber', tint: '#a98058', bevel: 0, solid: false }); if (lit) { const v = world(W + 4.75, n + 2.2); b.box(v.x + 1, 44, v.z, 5, 34, 32, { mat: k.lit ? 'glow' : 'dark', bevel: 0, solid: false }); } }
  // Verandah on brick piers.
  for (let i = 0; i < 4; i++) { const w = world(W + 6.7, S + 2.4 + i * 3.1); if (S + 2.4 + i * 3.1 < N - 2.8) b.cyl(w.x, 0, w.z, 6, 5.4, 102, { mat: 'timber', tint: '#a5805a', seg: 8 }); } { const w = world(W + 5.8, (S + N - 2.6) / 2); b.box(w.x, 102, w.z, 2.6 * M, 6, (N - S - 2.6) * M, { mat: 'thatch', tint: '#b99a66', bevel: 0, solid: false, roll: -0.09 }); }
  k.tops.push({ x: world(W + 2.3, H.n).x, z: world(0, H.n).z, w: 4.6 * M, d: (N - S) * M, yaw: 0, h: 124, id: PLACE.home.plot.id });
  { const w = world(...H.cot); charpai(b, w.x, w.z, 0.1); handpump(b, !now && k.hour==='morning'); const c = world(...H.chulha); b.lathe(c.x, 0, c.z, [[15, 0], [16, 12], [13, 17], [10, 17.5]], { mat: 'dirt', tint: '#a8764c', seg: 14 }); b.lathe(c.x + 26, 0, c.z - 4, [[12, 0], [13, 10], [10, 14]], { mat: 'dirt', tint: '#a8764c', seg: 12 }); matka(b, c.x - 26, c.z + 14, 1.1); matka(b, c.x - 44, c.z + 8, 0.85); const t = world(H.e + 1.0, S + 3.4); tree(k, 'neem', H.e + 1.0, S + 3.4, 0.62); sitLedge(b, t.x, t.z, 26); const L = world(E + 0.55, g + 3.4); b.box(L.x, 0, L.z, 28, 17, 110, { mat: 'brick', tint: '#a8674b', bevel: 2, uv: 48 }); }
  b.region = '';
}

export function tree(k: Karwal, species: string, e: number, n: number, s = 1) {
  const w = world(e, n), y = ground(e, n), kind = species === 'safeda' ? 'tree-pine' : species === 'kachnar' ? 'tree-blossom' : species === 'kikar' ? 'tree-birch' : 'tree-oak'; k.b.place(kind, w.x, y - 3, w.z, k.b.rng.range(0, 6.28), species === 'safeda' ? s * 1.5 : s, { sy: s * (species === 'safeda' ? 1.5 : 1) * k.b.rng.range(0.92, 1.1), tint: k.b.rng.next(), species });
  const r = (species === 'bohr' ? 34 : 12) * s, v: { x: number; y: number; z: number }[] = [], t: number[][] = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; v.push({ x: Math.cos(a) * r, y: -12, z: Math.sin(a) * r }, { x: Math.cos(a) * r * 0.8, y: 170 * s, z: Math.sin(a) * r * 0.8 }); } for (let i = 0; i < 8; i++) { const a = i * 2, c = ((i + 1) % 8) * 2; t.push([a, a + 1, c], [c, a + 1, c + 1]); } k.b.at(w.x, y, w.z, 0, () => k.b.solid(v, t, { mat: 'wood', camPass: true, noLedge: true })); k.nav.rect(w.x, w.z, r * 1.6, r * 1.6, 0, 10);
}

/** The gurdwara stand-in: white, open, with a tank of light and the Nishan Sahib. Nobody jumps, fights or puzzles here. */
function gurdwara(k: Karwal) {
  const p = PLACE.gurdwara.plot, { b } = k, f = front(p), w = world(p.e, p.n), W = f.w * M, D = f.dd * M, q = { mat: 'paint' as Mat, tint: '#fbf7ec', bevel: 1, solid: false as const }; b.region = region(p.e, p.n); k.nav.rect(w.x, w.z, W, D, f.yaw, 13); k.tops.push({ x: w.x, z: w.z, w: W, d: D, yaw: f.yaw, h: 210, id: p.id });
  const dome = (x: number, y: number, z: number, r: number) => { b.lathe(x, y, z, [[r * 0.86, 0], [r, r * 0.35], [r * 0.98, r * 0.7], [r * 0.7, r * 1.12], [r * 0.3, r * 1.38], [r * 0.1, r * 1.5]], { mat: 'plaster', tint: '#fbf8ee', seg: 20, solid: false }); b.lathe(x, y + r * 1.5, z, [[r * 0.16, 0], [r * 0.05, r * 0.12], [r * 0.12, r * 0.2], [r * 0.03, r * 0.34], [0.4, r * 0.62]], { mat: 'gold', seg: 10, solid: false }); };
  b.at(w.x, 0, w.z, f.yaw, () => {
    b.box(0, -10, 0, W + 30, 18, D + 30, { mat: 'tile', tint: '#e9e2d2', bevel: 2, solid: { noLedge: true } }); b.box(0, 8, 0, W, 150, D, { ...q, solid: { noLedge: true } }); b.box(0, 158, 0, W + 14, 7, D + 14, { ...q, tint: '#e4c36a' }); b.box(0, 165, 0, W, 20, D, q);
    for (const s of [-1, 0, 1]) { b.box(s * W * 0.3, 8, D / 2 + 2, 48, 92, 6, { ...q, tint: '#e9dfc4' }); b.box(s * W * 0.3, 8, D / 2 + 4, 36, 78, 5, { mat: k.lit ? 'glow' : 'planks', tint: k.lit ? '#ffe2ae' : '#7a5636', bevel: 0, solid: false }); b.lathe(s * W * 0.3, 98, D / 2 + 2, [[24, 0], [20, 9], [9, 16], [1, 21]], { ...q, tint: '#f7f2e4', seg: 14 }); }
    dome(0, 185, 0, Math.min(W, D) * 0.27); for (const i of [-1, 1]) for (const j of [-1, 1]) dome(i * (W / 2 - 16), 185, j * (D / 2 - 16), 14);
    // Nishan Sahib: the saffron-wrapped mast that tells you where you are from any field.
    const x = W / 2 + 34, z = D / 2 + 10; b.box(x, 0, z, 40, 14, 40, { mat: 'tile', tint: '#f0e8d4', bevel: 2 }); b.cyl(x, 14, z, 4.2, 3.2, 330, { mat: 'cloth', tint: '#e88a1e', seg: 10, solid: false }); b.lathe(x, 344, z, [[1.2, 0], [4.5, 7], [1, 17]], { mat: 'metal', tint: '#e8e8ea', seg: 8, solid: false }); b.tri('cloth', { x: x + 3, y: 336, z }, { x: x + 3, y: 296, z }, { x: x + 62, y: 312, z: z + 7 }, { tint: '#e88a1e', solid: false });
    if (k.lit) b.light(0, 70, D / 2 + 60, '#ffe0a8', 1.3, 420);
  }); b.region = '';
}
function school(k: Karwal) {
  const p = PLACE.school.plot, { b } = k, w = world(p.e, p.n), W = p.w * M, D = p.d * M; b.region = region(p.e, p.n); k.nav.rect(w.x, w.z, W, D, p.a, 13); k.tops.push({ x: w.x, z: w.z, w: W, d: D, yaw: p.a, h: 128, id: p.id });
  // The record lists one good government block: four classrooms, two other rooms, a pucca wall and a playground.
  b.at(w.x, 0, w.z, p.a, () => { b.box(0, -10, 0, W, 122, D, { mat: 'plaster', tint: '#e8cf8f', bevel: 0, uv: 110, ao: 0.4, solid: { noLedge: true } }); b.box(0, 0, 0, W + 2, 30, D + 2, { mat: 'paint', tint: '#a4453a', bevel: 0, solid: false }); b.box(0, 112, 0, W + 34, 8, D + 34, { mat: 'plaster', tint: '#cfc2a4', bevel: 1, solid: false }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = -W / 2 + (i + 0.5) * (W / 6); b.box(x + 26, 0, s * (D / 2 + 1), 34, 78, 4, { mat: 'planks', tint: '#3f6f88', bevel: 0, solid: false }); b.box(x - 22, 40, s * (D / 2 + 1), 40, 34, 4, { mat: 'dark', bevel: 0, solid: false }); b.cyl(-W / 2 + i * (W / 5), 0, s * (D / 2 + 15), 4, 4, 112, { mat: 'plaster', tint: '#f1e7cd', seg: 8, solid: false }); } }); b.region = '';
}

// Drain covers and rough edging recur hundreds of times. Build each
// profile once, and let the local scatter draw only the nearest ones.
function cover(b:SceneBuilder) {
  for(let i=-1;i<=1;i++) b.box(0,2.56,i*9.6,15.7,1.16,9.2,
    {mat:'brick',tint:'#a48662',bevel:0,solid:false,yaw:i*.024});
}
function edging(b:SceneBuilder,now=true){
  for(let i=0;i<(now?3:2);i++) b.box(0,now?2:1.45,i*10-13,4.5,1.4+i*.2,9.8,
    {mat:'paint',tint:i===1?'#8f654b':'#a07955',solid:false,bevel:0});
}
const dirtEdge=(b:SceneBuilder)=>edging(b,false);

// Little islands of winter grass where silt has gathered at the
// outside of a drain. Use one instanced surface for the dry blades and
// curled leaves. The narrow inner edge remains clear for the children.
function verge(b:SceneBuilder) {
  const v=(x:number,y:number,z:number)=>({x,y,z});
  for(let j=0;j<19;j++) {
    const x=3.18*Math.sin(j*1.81),z=16*Math.cos(6.9*j),a=2.39*j;
    const c=Math.cos(a),s=Math.sin(a), d=1.24+j%4*.97;
    const k=.78+.39*Math.sin(j*7.9), h=2.5+1.16*(j%5);
    const top=v(x-s*d,h,z+c*d);
    const left=v(x-.08*c,0,z-.08*s),right=v(x+c*k,0,z+s*k);
    const mid=v(x+c*k-s*d*.29,1.48+h*.31,z+c*d*.29+s*k);
    b.poly('paint',[left,right,mid,top],[[0,1,2],[0,2,3],[2,1,0],[3,2,0]],
      {nrm:[v(0,.21,0),v(0,.42,0),v(-s*.52,.8,c*.52),v(0,1,0)],solid:false,
        tint:['#938042','#78824a','#a59959','#988242','#665637'][j%5]});
  }
  for(let i=0;i<12;i++){
    const a=i*2.4,s=Math.sin(a),c=Math.cos(a),r=1.46+.45*(i%3);
    const x=8*Math.cos(3.2*i),z=33*Math.cos(6.89*i);
    const h=.43+(i%3)*.13;
    const base=v(x-c*r,h,z-s*r);
    const tip=v(x+c*r,h+.34,z+s*r);
    b.poly('paint',[base,tip,v(x-s*.96,h,z+c*.96),v(x+s*1.13,h+.44,z-c*1.13)],
      [[0,2,1],[0,1,3]],{solid:false,tint:['#925e32','#ca8638','#b59e53','#725133'][i%4]});
  }
}

/** Roads, lanes and drains, exactly on the surveyed lines. */
function ways(k: Karwal) {
  const { b, era } = k, now = era === 'now';
  for (const [name, w] of Object.entries(WAYS)) {
    const h = w.w / 2, clip = w.pts.filter(([e, n]) => e > BOUNDS.w - 60 && e < BOUNDS.e + 60 && n > BOUNDS.s - 330 && n < BOUNDS.n + 60);
    if (w.kind === 'path') { ribbon(b, clip, [[-h, 0], [h, 0]], 'dirt', '#c2a274', { lift: 1.2 }); continue; }
    if (w.kind === 'tertiary') { ribbon(b, clip, [[-h - 1.6, -1], [-h, 0.6], [h, 0.6], [h + 1.6, -1]], 'dirt', '#b99a70', { lift: 1.0 }); if (now) ribbon(b, clip, [[-h, 0], [0, 2], [h, 0]], 'paint', '#77736f', { lift: 2.4, uv: 220 }); continue; }
    if (name === 'canal-lane' || name === 'canal-road') { ribbon(b, clip, [[-h, 0], [h, 0]], 'dirt', '#c4a578', { lift: 1.6 }); continue; }
    // Brick on edge, a crown in the middle and a drain down each side.
    if (now) { ribbon(b, clip, [[-h, 0], [0, 2.4], [h, 0]], 'brick', '#e2c8b0', { lift: 1.8, uv: 46 }); for (const s of [-1, 1]) { const run = (from: number, to: number): [number, number][] => (s < 0 ? [[-h - to, 0], [-h - from, 0]] : [[h + from, 0], [h + to, 0]]); ribbon(b, clip, run(-0.04, 0.34), 'plaster', '#9a917d', { lift: 2.2, uv: 60 }); ribbon(b, clip, run(0.065, 0.237), 'dirt', '#806852', { lift: 2.75, uv:50 }); } }
    else ribbon(b, clip, [[-h, 0], [0, 1.4], [h, 0]], 'dirt', '#b89468', { lift: 1.6, uv: 100 });
    // Brick covers bridge the open run where people cross it. The gaps
    // expose the silt. Stagger the edges lightly, following the survey.
    const samples = along(clip,2.15);
    for (let j=0;j<samples.length;j++) {
      const [e,n]=samples[j];
      if(Math.abs(e)>194 || Math.abs(n)>135) continue;
      const [a,c]=toLine(e,n,clip).dir, yaw=Math.atan2(a,-c);
      b.region=region(e,n);
      for(const side of [-1,1]){
        const o = side*(h+(now?.16:.05));
        const x=e-o*c,z=n+o*a, p=world(x,z), y=ground(x,z);
        if((j+3*side+29)%7===0 && Math.abs(y)<.2){
          const dx=side*(now ? 19.8 : 15.1);
          b.repeat('siltside',verge,p.x+Math.cos(yaw)*dx,y,p.z-Math.sin(yaw)*dx,
            yaw+j%3*.22,.78+.077*(j%7),{near:true,far:890});
        }
        if(now && (j+side)%4===0) {
          b.repeat('drain-cover', cover,p.x,y,p.z,yaw,1,{near:true,far:1300});
        } else if ((j*3+side)%5!==0) {
          const u=Math.sin(j*12.367+side),dx=side*(6.8+1.5*u);
          b.repeat('drain-edge', now?edging:dirtEdge,p.x+Math.cos(yaw)*dx,y,p.z-Math.sin(yaw)*dx,
            yaw+u*.09,1,{near:true,far:1150});
        }
      }
    }
    b.region='';
  }
  // The distributary: lined slopes, a trodden bank each side.
  ribbon(b, CANAL.filter(([e]) => e < BOUNDS.e + 40), [[-LIP - 0.3, 3], [-2.9, 4], [-2.2, -34], [-1.8, -52], [1.8, -52], [2.2, -34], [2.9, 4], [LIP + 0.3, 3]], 'brick', '#a7765a', { lift: 0, follow: false, solid: true, uv: 60 });
  for (const s of [-1, 1]) ribbon(b, CANAL.filter(([e]) => e < BOUNDS.e + 40), ([[12.6, -3], [11, 0.6], [8.5, 0.6], [6.5, 0.6], [5, 0.6], [4.2, 0.6], [LIP, 0.6]] as [number, number][]).map(([o, y]) => [o * s, y] as [number, number]).sort((p, q) => p[0] - q[0]), 'dirt', '#bd9c70', { lift: 0, solid: true, uv: 110 });
}
function poles(k: Karwal) {
  if (k.era === 'then') return; const { b } = k;
  for (const [name, side] of [['north-lane', -1], ['south-lane', 1], ['west-lane', -1], ['main-road', 1]] as const) {
    const w = WAYS[name], p = along(w.pts, 34).filter(([e, n]) => n > -240 && n < 300 && e < 330); let last: [number, number, number] | null = null;
    p.forEach((q, i) => { const d = toLine(q[0], q[1], w.pts).dir, o = w.w / 2 + 0.9, e = q[0] - d[1] * o * side, n = q[1] + d[0] * o * side; if (k.nav.free(world(e, n).x, world(e, n).z) === false) { last = null; return; } const v = world(e, n), y = ground(e, n); b.region = region(e, n); b.cyl(v.x, y - 8, v.z, 4, 2.8, 236, { mat: 'plaster', tint: '#b9b3a6', seg: 7 }); b.box(v.x, y + 214, v.z, 46, 4, 4, { mat: 'metal', bevel: 0, solid: false, yaw: Math.atan2(d[0], -d[1]) + Math.PI / 2 }); const top: [number, number, number] = [v.x, y + 218, v.z]; if (last) for (const s of [-14, 14]) wire(b, [last[0] + s * -d[1], last[1], last[2] - s * d[0]], [top[0] + s * -d[1], top[1], top[2] - s * d[0]]); last = top; void i; }); }
  b.region = '';
}
function wire(b: SceneBuilder, a: [number, number, number], c: [number, number, number]) { const n = 5, P = (t: number) => [mix(a[0], c[0], t), mix(a[1], c[1], t) - 26 * 4 * t * (1 - t), mix(a[2], c[2], t)]; for (let i = 0; i < n; i++) { const p = P(i / n), q = P((i + 1) / n), L = Math.hypot(q[0] - p[0], q[2] - p[2]); b.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0.8, 0.8, L, { mat: 'dark', bevel: 0, solid: false, yaw: Math.atan2(q[0] - p[0], q[2] - p[2]), pitch: -Math.atan2(q[1] - p[1], L) }); } }

/** Fields, trees and the things people leave at the edge of them. */
function country(k: Karwal) {
  const { b, era } = k, r = b.rng, clear = (e: number, n: number, m: number) => lane(e, n, ['tertiary', 'lane', 'galli', 'path']).d > m && toLine(e, n, CANAL).d > m + 9 && k.nav.free(world(e, n).x, world(e, n).z) && !KEEP.some(([a, c, q]) => Math.hypot(a - e, c - n) < q + m * 0.4);
  // Eucalyptus and sheesham stand along the canal and the road, as they do across the district.
  for (const [line, off, step, kinds] of [[CANAL, 14.5, 19, ['safeda', 'tahli', 'safeda']], [CANAL, -16, 23, ['tahli', 'safeda', 'kikar']], [WAYS['talibpur-road'].pts, 7.5, 26, ['tahli', 'safeda', 'neem']], [WAYS['talibpur-road'].pts, -8, 31, ['tahli', 'kikar', 'safeda']], [WAYS['canal-lane'].pts, 6, 30, ['tahli', 'neem']], [WAYS['main-road'].pts, -7.5, 33, ['neem', 'tahli', 'safeda']]] as [EN[], number, number, string[]][])
    along(line, step).forEach(([e, n], i, all) => { const q = all[Math.min(all.length - 1, i + 1)], p = all[Math.max(0, i - 1)], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = e - ((q[1] - p[1]) / L) * off + r.range(-1.5, 1.5), y = n + ((q[0] - p[0]) / L) * off + r.range(-1.5, 1.5); if (x < BOUNDS.w || x > BOUNDS.e || y < BOUNDS.s || y > BOUNDS.n || r.next() < 0.18 || !clear(x, y, 2.2) || inside(x, y, EDGE)) return; tree(k, kinds[i % kinds.length], x, y, r.range(0.85, 1.25)); });
  for (let i = 0; i < 46; i++) { const e = r.range(-260, 260), n = r.range(-240, 200); if (clear(e, n, 3.2) && (inside(e, n, EDGE) || bund(e, n) < 2.5)) tree(k, r.pick(['neem', 'tahli', 'neem', 'kikar']), e, n, r.range(0.7, 1.05)); }
  // Mustard close to where people walk; the splat map carries the colour further out.
  const seen = new Set<string>(); for (const w of [WAYS['talibpur-road'], WAYS['canal-lane'], WAYS['west-path'], WAYS['west-lane'], WAYS['north-path'], WAYS['main-road']]) for (const [e0, n0] of along(w.pts, 9)) for (let i = 0; i < 15; i++) { const e = Math.round((e0 + r.range(-26, 26)) / 1.1) * 1.1, n = Math.round((n0 + r.range(-26, 26)) / 0.8) * 0.8, key = e.toFixed(1) + n.toFixed(1); if (seen.has(key) || crop(e, n, era) !== 'mustard' || !clear(e, n, 2) || inside(e, n, EDGE) || bund(e, n) < 1.2 || Math.abs(e) > 790 || n < -330) continue; seen.add(key); const v = world(e, n); b.place('mustard', v.x, ground(e, n) - 1.4, v.z, r.range(0, 6.28), r.range(0.95, 1.25), { tint: r.next() }); }
  for (let i = 0; i < 9; i++) { const e = r.range(-230, 60), n = r.range(-190, 160); if (!inside(e, n, EDGE) && clear(e, n, 5)) { const v = world(e, n); b.region = region(e, n); haystack(b, v.x, ground(e, n), v.z, r); k.nav.rect(v.x, v.z, 90, 90, 0, 10); } } b.region = '';
}

export function karwal(era: Era, hour: Hour, seed = 11): Karwal {
  const b = new SceneBuilder(seed), nav = new Nav(BOUNDS.w * M, -BOUNDS.n * M, BOUNDS.e * M, -BOUNDS.s * M, 24), lit = hour === 'lohri' || hour === 'last', k: Karwal = { b, nav, era, hour, lit, plots: standing(era), tops: [], fronts: [] };
  const wet = (e: number, n: number) => toLine(e, n, CANAL).d;
  b.ground(BOUNDS.w * M, -BOUNDS.n * M, BOUNDS.e * M, -BOUNDS.s * M, 240, (x, z) => under(x / M, -z / M), (x, z) => { const e = x / M, n = -z / M, l = lane(e, n, ['tertiary', 'lane', 'galli', 'path']).d, town = inside(e, n, EDGE), c = crop(e, n, era), edge = bund(e, n) < 2.6 ? 0.6 : 0; return [Math.min(1, Math.max(worn(e, n), town ? 0.86 + 0.14 * noise2(e * 0.2, n * 0.2) : 0, 1 - smooth(1, 7, l), c === 'plough' ? 0.95 : edge)), 0, wet(e, n) < 12 ? 0.7 : 0, town ? 0.3 : c === 'mustard' ? 1 : c === 'cane' ? 0.75 : c === 'wheat' ? 0.12 : c === 'plough' ? 0.5 : 0.3]; }, (x, z) => { const e = x / M, n = -z / M, q = lane(e, n); return q.d < 0.4 && era === 'now' ? 'stone' : inside(e, n, EDGE) || q.d < 2 ? 'dirt' : 'grass'; });
  { const c = CANAL.map(([e, n]) => { const w = world(e, n); return { x: w.x, z: w.z }; }); nav.line(c, LIP * M, false); for (let i = 0; i + 1 < c.length; i++) nav.rect((c[i].x + c[i + 1].x) / 2, (c[i].z + c[i + 1].z) / 2, LIP * 2 * M, Math.hypot(c[i + 1].x - c[i].x, c[i + 1].z - c[i].z), Math.atan2(c[i + 1].x - c[i].x, c[i + 1].z - c[i].z), 0, true); }
  const r = new Rng(era === 'now' ? 77 : 1974), special = new Set([PLACE.home.plot.id, PLACE.gurdwara.plot.id, PLACE.school.plot.id]);
  for (const p of k.plots) if (!special.has(p.id)) house(k, p, r); family(k); gurdwara(k); if (era === 'now') school(k);
  // Keep the two documented gaps open whatever a turned rectangle rounds to.
  ways(k); poles(k); country(k); lived(b, nav, k.fronts, era === 'now', hour === 'lohri', [...KEEP, ...STORY]);
  windbreaks(b,ground,KEEP,KILLA);
  b.grass = { density: 1, mask: (x, z) => { const e = x / M, n = -z / M;
    if (hour==='last' && Math.hypot((e-FIELD_COT[0])*.82,n-FIELD_COT[1])<3.2) return 0;
    if (inside(e, n, EDGE)) return lane(e, n, ['tertiary', 'lane', 'galli', 'path']).d < 0.5 ? 0 : 0.06; const bare = worn(e, n); if (bare > 0.5) return 0.02; const l = lane(e, n, ['tertiary', 'lane', 'galli', 'path']).d, c = crop(e, n, era), w = wet(e, n); if (l < 0.8 || w < 12.4) return 0; if (c === 'plough') return bund(e, n) < 1.2 ? 0.6 : 0.03; return (c === 'wheat' ? 1 : c === 'berseem' ? 0.9 : c === 'mustard' ? 0.55 : 0.8) * smooth(0.6, 2.4, l); }, bounds: [BOUNDS.w * M, -BOUNDS.n * M, BOUNDS.e * M, -BOUNDS.s * M], tint: hour === 'last' || hour === 'lohri' ? ['#4f6b3a', '#7d9a4e'] : ['#5f8f3a', '#a3c257'] };
  // Edge of the drawn country.
  const B = BOUNDS, m = 8, c = [world(B.w + m, B.n - m), world(B.e - m, B.n - m), world(B.e - m, B.s + m), world(B.w + m, B.s + m)]; for (let i = 0; i < 4; i++) { const a = c[i], d = c[(i + 1) % 4]; b.fence(a.x, a.z, d.x, d.z, -200, 700); }
  const banks = along(CANAL.filter(([e]) => e < B.e + 30), 14); for (let i = 0; i + 1 < banks.length; i++) for (const s of [-1, 1]) { const [p, q] = [banks[i], banks[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ox = (-(q[1] - p[1]) / L) * 3.35 * s, oy = ((q[0] - p[0]) / L) * 3.35 * s, A = world(p[0] + ox, p[1] + oy), D = world(q[0] + ox, q[1] + oy); b.fence(A.x, A.z, D.x, D.z, -20, 150); }
  if (hour === 'lohri') festive(k); void SPARROW; void CUT; return k;
}
/** Cut cane from the harvest, bound with two scraps of red cloth. A few
 * pieces of husk trail down the shoulder beyond the paving. */
function canes(b:SceneBuilder) {
  const skin=['#a67547','#835239','#af8750','#935547'];
  const stalk={mat:'paint' as const,seg:7,solid:false as const};
  // The bundle is stacked in the ground, level with the post's tether.
  for(let i=0;i<7;i++) {
    const a=i*2.41,l=12+i%3*3.85;
    const d=3.1+i%2*1.64,x=d*Math.cos(a),z=d*Math.sin(a);
    const tilt=.049*Math.cos(5.6*i),h=l+14.2*(i%2);
    b.cyl(x,0,z,1.42,1.14,h,{...stalk,tint:skin[i%4],roll:tilt});
    for(let j=5;j<h-.71;j+=8.7) b.cyl(x-(j-h*.5)*tilt,j,z,1.37,1.36,.57,{...stalk,tint:'#c3935b',roll:tilt});
    b.cyl(x-h*.5*tilt,h-.16,z,1.06,1.04,.22,{...stalk,tint:'#efd097',roll:tilt});
  }
  for(const h of [5,7,9.32]) b.cyl(0,h,0,6.2,6.21,1.48,{...stalk,open:true,seg:12,tint:h===7?'#de7537':'#a53822'});
  for(let j=0;j<25;j++) {
    const a=j*2.38, k=j%5, r=8.8+.045*j*j;
    const x=Math.sin(a)*r, z=Math.cos(a)*r, dx=Math.cos(a+.9),dz=Math.sin(a+.9);
    const p=(l:number,w:number,y:number)=>({x:x+dx*l-dz*w,y,z:z+dz*l+dx*w});
    const h=.28+(j%7)*.013;
    b.poly('paint',[p(-3-k,0,h),p(0,.78,h+.12),p(0,-.72,h+.61),p(k*1.4+3,0,h)],
      [[0,1,2],[2,1,3]],{solid:false,tint:['#c18e49','#b99a61','#a98648','#98713c'][j%4]});
  }
}

/** Strings of bulbs across the lanes for Lohri. */
function festive(k: Karwal) {
  const { b } = k;
  for (const name of ['inner-galli', 'south-lane', 'north-lane']) {
    const w = WAYS[name];
    along(w.pts, 26).forEach(([e, n], i, a) => {
      if (i % 2 || i + 1 >= a.length) return;
      const d = toLine(e, n, w.pts).dir, o = w.w / 2 + .4;
      const p = world(e - d[1] * o, n + d[0] * o), q = world(e + d[1] * o, n - d[0] * o);
      b.region = region(e, n);
      garland(b, [p.x, 128, p.z], [q.x, 128, q.z], 'bulbs', 14, ['#ffc369','#f99848','#ffe7a0','#e85f37','#ffe3a0'], true);
      for (const c of [p, q]) {
        for(const y of [0,124,128]) b.cyl(c.x,y,c.z,y ? 2.6 : 4.9,y ? 2.5 : 3.4,y ? 2 : 31,{mat:'paint',tint:y ? '#614533':'#a78967',seg:7,solid:false});
        b.cyl(c.x, -8, c.z, 2.2, 1.5, 142, { mat: 'timber', tint: '#c2a062', seg: 7 });
        k.nav.rect(c.x, c.z, 6, 6, 0, 8);
      }
      const v = world(e, n);
      b.light(v.x, 104, v.z, '#ffbe78', .8, 300);
    });
  }

  // Warm pools lead from the children's meeting place to the first gate.
  // The temporary bamboo canes sit outside the paving and leave navigation alone.
  const lane = WAYS['south-lane'], colours = ['#ffe8ae', '#ffaf57', '#fff4d3', '#fb673b', '#fff1be'];
  for (const [e, n] of [[7, -75], [12, -66], [15, -58], [20, -50]]) {
    const { at: [x, z], dir: [dx, dz] } = toLine(e, n, lane.pts);
    b.region = region(x, z);
    const cane = (side: number): [number, number, number] => {
      // The first span crosses the little patch of open ground. Keeping
      // its eastern post back clears the children from the trailing camera.
      const first = side===1 && e===7;
      const offset = side * (lane.w / 2 + (first ? 2.65 : .28));
      const p = world(x + dz * offset, z - dx * offset);
      if(first || side===-1 && e===15) {
        b.at(p.x,0,p.z,Math.atan2(dx,-dz),()=>canes(b));
      }
      // The canes are wrapped from foot to tip. They are too thin to
      // block a character, so keep them out of the wall cutaway pass.
      b.cyl(p.x, -6, p.z, 1.7, 1.2, 141, { mat: 'cloth', tint: '#ae7444', seg: 6, solid: false });
      b.cyl(p.x,.6,p.z,4,2.2,14,{mat:'cloth',seg:7,tint:'#9a6348',solid:false});
      for (const y of [130,132]) b.cyl(p.x,y,p.z,1.9,1.95,1.6,{mat:'cloth',seg:7,tint:'#68432a',solid:false});
      for (const y of [77, 86, 95]) b.cyl(p.x, y, p.z, 2.2, 2.2, 5, { mat: 'cloth', tint: '#dc4c27', seg: 6, solid: false });
      return [p.x, 132, p.z];
    };
    garland(b, cane(-1), cane(1), 'bulbs', e===7?28:22, colours, true);
    const mid = world(x, z);
    b.light(mid.x, 94, mid.z, '#ffb05c', 1.52, 315);
  }
  b.region = '';
}
export const ENVS = ENV;
/** The distributary, running west to east at rather under a walking pace. */
export const canalStream = () => ({ pts: along(CANAL.filter(([e]) => e < BOUNDS.e + 60), 9).map(([e, n]) => { const w = world(e, n, -21); return [w.x, w.y, w.z] as [number, number, number]; }), half: 2.35 * M, speed: 34 });
