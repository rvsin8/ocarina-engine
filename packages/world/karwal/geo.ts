import DATA from './karwal.json';
import { clamp01 } from '@engine/core/math';

/**
 * Karwal (Abadi Talibpur), Gurdaspur, Punjab, at one to one. Source frame: metres east and north of 32.0542 N, 75.4945 E.
 * World frame: 36 units to the metre, +x is true east and -z is true north. Sources and gaps: docs/KARWAL_GEODATA.md.
 */
export const M = 36;
export type EN = [number, number];
export const ORIGIN = { lat: DATA.origin[0], lon: DATA.origin[1] };
export interface Way { kind: 'tertiary' | 'lane' | 'galli' | 'path'; w: number; pts: EN[] }
/** A footprint fitted to the open building raster: centre, size, angle anticlockwise from east, height, source confidence. */
export interface Plot { id: number; e: number; n: number; w: number; d: number; a: number; h: number; c: number }
export const WAYS = DATA.ways as unknown as Record<string, Way>;
export const CANAL = DATA.canal as EN[];
export const SCHOOL = DATA.school as EN;
export const EDGE = DATA.edge as EN[];
export const PLOTS: Plot[] = (DATA.buildings as number[][]).map(([e, n, w, d, a, h, c], id) => ({ id, e, n, w, d, a, h, c }));
export const world = (e: number, n: number, y = 0) => ({ x: e * M, y, z: -n * M });
export const survey = (x: number, z: number): EN => [x / M, -z / M];
export const lonlat = (e: number, n: number) => ({ lat: ORIGIN.lat + n / 110900, lon: ORIGIN.lon + e / (111319.49 * Math.cos((ORIGIN.lat * Math.PI) / 180)) });

export function toLine(e: number, n: number, p: EN[]) {
  let d = 1e9, at: EN = p[0], dir: EN = [1, 0];
  for (let i = 0; i + 1 < p.length; i++) {
    const [ax, ay] = p[i], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay, L = dx * dx + dy * dy, t = clamp01(((e - ax) * dx + (n - ay) * dy) / L), x = ax + dx * t, y = ay + dy * t, k = Math.hypot(e - x, n - y);
    if (k < d) { d = k; at = [x, y]; dir = [dx / Math.sqrt(L), dy / Math.sqrt(L)]; }
  }
  return { d, at, dir };
}
/** Nearest documented lane, measured to its edge. */
export function lane(e: number, n: number, kinds: Way['kind'][] = ['tertiary', 'lane', 'galli']) {
  let best = { d: 1e9, at: [0, 0] as EN, dir: [1, 0] as EN, name: '' };
  for (const [name, w] of Object.entries(WAYS)) if (kinds.includes(w.kind)) { const q = toLine(e, n, w.pts), d = q.d - w.w / 2; if (d < best.d) best = { d, at: q.at, dir: q.dir, name }; }
  return best;
}
export function inside(e: number, n: number, poly: EN[]) { let k = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [x, y] = poly[i], [u, v] = poly[j]; if (y > n !== v > n && e < ((u - x) * (n - y)) / (v - y) + x) k = !k; } return k; }
export function along(p: EN[], step: number): EN[] { const o: EN[] = []; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = p[i], [c, d] = p[i + 1], k = Math.max(1, Math.round(Math.hypot(c - a, d - b) / step)); for (let j = 0; j < k; j++) o.push([a + ((c - a) * j) / k, b + ((d - b) * j) / k]); } o.push(p[p.length - 1]); return o; }
export const length = (p: EN[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
/** The ring the four documented lanes make: the old core of the settlement. */
export const CORE: EN[] = [[-137, 67], [-135, 0], [-141, -105], [-9, -111], [15, -59], [37, -21], [64, -14], [105, 43], [130, 71], [-93, 78]];

/** Places the story uses. `src` says whether the spot itself is documented. */
export const PLACE = {
  /** Fiction: the family courtyard stands on a real 15 m plot at the corner of the north lane and the cross galli. */
  home: { plot: PLOTS.reduce((b, p) => (Math.hypot(p.e + 66.4, p.n - 66.9) < Math.hypot(b.e + 66.4, b.n - 66.9) ? p : b)), src: 'fiction' },
  /** Documented twice: school record (DIGIPIN) and building raster. */
  school: { plot: PLOTS.reduce((b, p) => (Math.hypot(p.e - SCHOOL[0], p.n - SCHOOL[1]) < Math.hypot(b.e - SCHOOL[0], b.n - SCHOOL[1]) ? p : b)), src: 'verified' },
  /** Stand-in: no open source marks the gurdwara. The tallest documented footprint carries it until the family says otherwise. */
  gurdwara: { plot: PLOTS.reduce((b, p) => (p.h > b.h ? p : b)), src: 'stand-in' },
} as const;
/** A gap the footprints really leave: from the west lane, between the houses, up into the inner galli. */
export const SPARROW: EN[] = [[-137, -45], [-122, -30.8], [-107, -20.5], [-107.2, -5.5], [-107.2, 9.5], [-107, 25.6]];
/** The second gap, west lane to the school corner. */
export const CUT: EN[] = [[-138, -55], [-131, -60], [-120.5, -75], [-109, -83], [-104.5, -94], [-97, -105]];
