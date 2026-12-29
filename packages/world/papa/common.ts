import { groundEdges } from '../karwal/grounding';
import type { Play } from '@gameplay/context';
import type { SaveData } from '@gameplay/inventory/save';
import type { SceneBuild } from '@gameplay/game';
import { Folk } from '@gameplay/papa/folk';
import { Thing } from '@gameplay/papa/things';
import { Look, Stage, Who, entrances } from '@gameplay/papa/stage';
import type { Vec3 } from '@engine/core/math';
import { ENVS, Era, Hour, Karwal, front, canalStream, ground, karwal, tree } from '../karwal/village';
import { paving } from '../karwal/lane-details';
import { sitLedge } from '../karwal/props';
import { M, Plot, lane, world } from '../karwal/geo';

export const at = (e: number, n: number): Vec3 => world(e, n, ground(e, n));
export const from = (e: number, n: number, face: [number, number]): [number, number, number] => { const a = world(e, n), b = world(...face); return [a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z)]; };
export const yawTo = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z);
/** The front step of the house nearest a point on a lane. */
/** What a chapter may remember of a village after it is built. Never the village itself: that kept a whole old scene alive for every chapter played. */
export type Plan = Pick<Karwal, 'plots' | 'tops'>;
export const plan = (k: Karwal): Plan => ({ plots: k.plots, tops: k.tops });
export function door(k: Plan, e: number, n: number): { at: Vec3; yaw: number; plot: Plot } {
  let best = { d: 1e9, plot: k.plots[0] }; for (const p of k.plots) { const f = front(p); if (f.d > 5) continue; const x = p.e + Math.sin(f.yaw) * (f.dd / 2), y = p.n - Math.cos(f.yaw) * (f.dd / 2), d = Math.hypot(x - e, y - n); if (d < best.d) best = { d, plot: p }; }
  const p = best.plot, f = front(p), out = f.dd / 2 + Math.min(1.15, Math.max(0.75, f.d + 0.4)); return { at: at(p.e + Math.sin(f.yaw) * out, p.n - Math.cos(f.yaw) * out), yaw: f.yaw, plot: p };
}
/** Inside the gap, on the one wall that stands in both eras. */
export const SCRATCH: [number, number] = [-107.1, 17.6];
/** A sparrow is scratched on something. This finds the wall nearest a point and turns the mark to lie on it. */
export function scratched(plots: Plot[], e: number, n: number, y: number, o: { scale?: number; tag?: Record<string, string> } = {}): Thing {
  let best = { d: 1e9, e, n, yaw: 0 };
  for (const p of plots) { if (Math.hypot(p.e - e, p.n - n) > 40) continue; for (let k = 0; k < 4; k++) { const yaw = p.a + (k * Math.PI) / 2, half = (k & 1 ? p.w : p.d) / 2, wide = (k & 1 ? p.d : p.w) / 2 - 0.7, fe = Math.sin(yaw), fn = -Math.cos(yaw), te = Math.cos(yaw), tn = Math.sin(yaw), de = e - p.e, dn = n - p.n, t = Math.max(-wide, Math.min(wide, de * te + dn * tn)), qe = p.e + fe * (half + 0.05) + te * t, qn = p.n + fn * (half + 0.05) + tn * t, d = Math.hypot(qe - e, qn - n); if (d < best.d && de * fe + dn * fn > half - 0.4) best = { d, e: qe, n: qn, yaw }; } }
  return new Thing('sparrow-mark', { ...at(best.e, best.n), y }, best.yaw, o);
}
export interface Set { k: Karwal; person: (w: Who, pos: Vec3, yaw?: number, o?: { scale?: number; clip?: string; key?: string }) => Folk }
/** A Karwal scene: the surveyed village, an hour of the day, and whoever the story needs. */
export function village(id: string, name: string, era: Era, hour: Hour, look: (s: SaveData) => Look, dress: (k: Karwal) => void, extra: (s: Stage, set: Set) => void, models: string[] = []): SceneBuild {
  return (save) => {
    const k = karwal(era, hour); landmarks(k); dress(k); entrances(k.b, id, (x, z) => ground(x / M, -z / M)); k.b.spawn('after', ...(() => { const q = at(-20, -106); return [q.x, q.y, q.z] as const; })(), -2.2);
    k.b.actor((p: Play) => new Stage(p, k.nav, id, look(save), (s) => extra(s, { k, person: (w, pos, yaw = 0, o = {}) => { const f = new Folk(w.face, w.name, pos, yaw, k.nav, o.scale ?? 1); if (o.clip) f.act(o.clip); return s.cast(f, o.key ?? w.face); } })));
    const data = k.b.build(id, name, ENVS[hour], false, { nav: k.nav, paving: paving(era==='now'), streams: [canalStream()], beds: [{ kind: 'water', pts: canalStream().pts.map(([x, y, z]) => ({ x, y, z })), reach: 1250, gain: 0.55 }, ...(hour === 'lohri' || hour === 'last' ? [{ kind: 'fire' as const, pts: [AKHARA], reach: 900, gain: hour === 'last' ? 0.25 : 0.6 }] : [{ kind: 'motor' as const, pts: [at(226, 142)], reach: 2300, gain: 0.5 }]), ...(era === 'then' ? [{ kind: 'motor' as const, pts: [at(402, 324)], reach: 2600, gain: 0.5 }] : [])], preload: [...new Set(models)].map((m) => 'cast/' + m) });
    data.groundEdges = groundEdges(data);
    return data;
  };
}
/** The wrestling ground south of the lane. Half a century on, the Lohri fire burns on the same open earth. */
export const AKHARA = at(-36, -127);
/** The banyan where the lanes meet, and the bend where the bus stops. Neither is recorded; both are stand-ins on ground the footprints show to be open. */
export const BOHR = at(46, -40), BEND = at(30, -92);
function landmarks(k: Karwal) { tree(k, 'bohr', 46, -40, 1.35); sitLedge(k.b, BOHR.x, BOHR.z, 62, BOHR.y); k.nav.rect(BOHR.x, BOHR.z, 120, 120, 0, 8); k.b.box(BEND.x + 40, BEND.y, BEND.z + 30, 90, 15, 24, { mat: 'brick', tint: '#a8674b', bevel: 1, uv: 40 }); k.nav.rect(BEND.x + 40, BEND.z + 30, 90, 24, 0, 8); }
export const laneDist = (e: number, n: number) => lane(e, n).d;
/** An unseen low wall round something nobody should walk into. */
export function around(k: Pick<Karwal, 'b' | 'nav'>, q: { x: number; z: number }, r: number, h = 70) { for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832, c = ((i + 1) / 10) * 6.2832; k.b.fence(q.x + Math.sin(a) * r, q.z + Math.cos(a) * r, q.x + Math.sin(c) * r, q.z + Math.cos(c) * r, -10, h); } k.nav.rect(q.x, q.z, r * 1.8, r * 1.8, 0, 12); }
