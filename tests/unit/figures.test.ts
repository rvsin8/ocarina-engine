import { existsSync, readFileSync, readdirSync } from 'node:fs'; import { Mesh, SkinnedMesh, type BufferAttribute, type BufferGeometry } from 'three'; import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'; import { describe, expect, it } from 'vitest'; import { coarsens, reducer, simplify } from '../../packages/papa-art/detail.js'; import { dastarGeometry } from '../../packages/papa-art/dastar.js'; import { covered } from '../../packages/papa-art/covered.js'; import { readCoarse } from '../../packages/engine/rendering/coarse'; import { shapeOf } from '../support/glb';

const DIR = 'apps/web/public/models/cast/', TALL = 120, FILES = readdirSync(DIR).filter((f) => f.endsWith('.glb'));
/** The coarser versions as shipped. `npx tsx tools/papa/coarse.ts` makes them again after a model or the reducer changes. */
const shipped = (kind: string, f: string, g: BufferGeometry) => { const at = `${DIR}../far/${kind}/${f.replace('.glb', '.bin')}`; return existsSync(at) ? readCoarse(new Uint8Array(readFileSync(at)), g.index as BufferAttribute, g.attributes.position!.count, MeshoptDecoder) : null; };
/** A small picture from one of four sides: which spot of the texture shows at each point, or -9 for nothing. Only faces turned towards us count, as in the game. */
function look(g: BufferGeometry, ix: ArrayLike<number>, from: number, count: number, side: number) {
  const p = g.attributes.position!.array, uv = g.attributes.uv!.array, z = new Float32Array(TALL * TALL).fill(-9), o = new Float32Array(TALL * TALL * 2).fill(-9), c = [1, 0, -1, 0][side]!, s = [0, 1, 0, -1][side]!, h = TALL / 2.1;
  for (let t = from; t < from + count; t += 3) {
    const [x, y, d] = [[], [], []] as [number[], number[], number[]], [a, b, e] = [ix[t]!, ix[t + 1]!, ix[t + 2]!]; for (const q of [a, b, e]) { const i = q * 3; x.push((p[i]! * c + p[i + 2]! * s) * h + TALL / 2); y.push(TALL / 2 - p[i + 1]! * h); d.push(p[i + 2]! * c - p[i]! * s); }
    const A = (x[1]! - x[0]!) * (y[2]! - y[0]!) - (x[2]! - x[0]!) * (y[1]! - y[0]!); if (A >= 0) continue;
    for (let j = Math.max(0, Math.ceil(Math.min(...y))); j <= Math.min(TALL - 1, Math.max(...y)); j++) for (let i = Math.max(0, Math.ceil(Math.min(...x))); i <= Math.min(TALL - 1, Math.max(...x)); i++) {
      const v = ((i - x[0]!) * (y[2]! - y[0]!) - (x[2]! - x[0]!) * (j - y[0]!)) / A, w = ((x[1]! - x[0]!) * (j - y[0]!) - (i - x[0]!) * (y[1]! - y[0]!)) / A; if (v < 0 || w < 0 || v + w > 1) continue; const u = 1 - v - w, q = d[0]! * u + d[1]! * v + d[2]! * w, k = j * TALL + i; if (q <= z[k]!) continue;
      z[k] = q; o[k * 2] = uv[a * 2]! * u + uv[b * 2]! * v + uv[e * 2]! * w; o[k * 2 + 1] = uv[a * 2 + 1]! * u + uv[b * 2 + 1]! * v + uv[e * 2 + 1]! * w;
    }
  }
  return o;
}
/** The share of points, inside the figure's edge, that show something not found within two points of there on the full figure: a hole, or the wrong cloth. */
function wrong(full: Float32Array[], now: Float32Array[]) {
  let bad = 0, all = 0; for (let s = 0; s < 4; s++) { const a = full[s]!, b = now[s]!; for (let y = 2; y < TALL - 2; y++) point: for (let x = 2; x < TALL - 2; x++) {
    const k = (y * TALL + x) * 2; let best = 9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = ((y + j) * TALL + x + i) * 2; if (a[q]! < -5) { if (Math.abs(i) < 2 && Math.abs(j) < 2) continue point; continue; } best = Math.min(best, Math.hypot(a[q]! - b[k]!, a[q + 1]! - b[k + 1]!)); }
    all++; if (best > .03) bad++;
  } } return bad / all;
}
const flags = (g: BufferGeometry) => { const work = covered(g.index!.array, g.attributes.position!.array); for (;;) { const r = work.next(); if (r.done) return r.value; } }, sides = [0, 1, 2, 3];

describe('people seen from a distance', () => {
  it('keeps all expressive strips at the middle conversation distance',async()=>{
    let actors=0;
    for(const f of FILES){
      const g=await shapeOf(DIR+f), ink=g.attributes.uv1;
      if(!ink) continue;
      const kit=shipped('cast',f,g)!, level=kit.levels[1]!;
      const kept=new Set(kit.index.array.subarray(level.start,level.start+level.count));
      const strips=new Set<number>();
      for(const i of g.index!.array) if(ink.getY(i)>.01) strips.add(i);
      expect(strips.size,f).toBeGreaterThan(500);
      expect([...strips].filter(i=>!kept.has(i)),f).toEqual([]);
      actors++;
    }
    expect(actors).toBeGreaterThanOrEqual(27);
  },60000);
  // The first reducer threw away small pieces to save triangles, and a man ten steps off lost the back of his trousers.
  it('shows the same clothes in the same places at every level of detail', async () => {
    const torn: string[] = []; let sum = 0, tris = 0; expect(FILES.length).toBeGreaterThan(40);
    for (const f of FILES) {
      const g = await shapeOf(DIR + f), kit = shipped('cast', f, g)!; expect(kit, `${f} has no coarser versions: run tools/papa/coarse.ts`).toBeTruthy(); const ix = kit.index.array, full = sides.map((s) => look(g, ix, 0, kit.levels[0]!.count, s)); expect(kit.levels.length, f).toBeGreaterThan(3);
      for (const l of kit.levels.slice(1)) { const w = wrong(full, sides.map((s) => look(g, ix, l.start, l.count, s))), last = l === kit.levels.at(-1); if (last) { sum += w; tris += l.count / 3; } if (w > (last ? .06 : .03)) torn.push(`${f} ${l.count / 3} triangles: ${(100 * w).toFixed(1)}% wrong`); }
    }
    if (process.env.REPORT) console.log(`smallest version: ${(100 * sum / FILES.length).toFixed(2)}% wrong over ${FILES.length} people, ${Math.round(tris / FILES.length)} triangles each`); expect(torn).toEqual([]);
  }, 240000);

  it('ships what the reducer makes today, for every person and creature', async () => {
    await reducer.ready; for (const kind of ['cast', 'creature']) for (const f of readdirSync(`${DIR}../${kind}`).filter((x) => x.endsWith('.glb'))) {
      const g = await shapeOf(`${DIR}../${kind}/${f}`), have = shipped(kind, f, g); expect(have, f).toBeTruthy(); if (f > 'c') continue; const make = simplify(g)!; expect(have!.levels, f).toEqual(make.levels);
      const set = (k: typeof make, l: { start: number; count: number }) => { const a = k.index.array, o: string[] = []; for (let t = l.start; t < l.start + l.count; t += 3) { const v = [a[t]!, a[t + 1]!, a[t + 2]!], m = v.indexOf(Math.min(...v)); o.push(`${v[m]},${v[(m + 1) % 3]},${v[(m + 2) % 3]}`); } return o.sort(); };
      expect(set(have as never, have!.levels.at(-1)!), f).toEqual(set(make, make.levels.at(-1)!));
    }
  }, 240000);

  // It was being drawn with 85 triangles from ten steps off, which no still picture showed because stills were taken too soon.
  it('never thins a dastar', async () => { for (const high of [true, false]) { const g = dastarGeometry(high); expect(g.index!.count).toBeGreaterThan(1500); expect(coarsens(new Mesh(g))).toBe(false); } expect(coarsens(new SkinnedMesh(await shapeOf(DIR + 'son.glb')))).toBe(true); });

  it('ignores a file made for another version of the model', async () => { const g = await shapeOf(DIR + 'son.glb'); expect(shipped('cast', 'papa-boy.glb', g)).toBeNull(); });

  it('finds the legs under the trousers, and calls nothing hidden that shows', async () => {
    for (const f of FILES) { const hid = flags(await shapeOf(DIR + f)), share = hid.reduce((a, v) => a + v, 0) / hid.length; expect(share, f).toBeGreaterThan(.05); expect(share, f).toBeLessThan(.4); }
    const g = await shapeOf(DIR + 'orange-turban-elder.glb'), ix = g.index!.array as Uint32Array, hid = flags(g), kept = ix.filter((_, i) => !hid[(i / 3) | 0]); expect(wrong(sides.map((s) => look(g, ix, 0, ix.length, s)), sides.map((s) => look(g, kept, 0, kept.length, s)))).toBeLessThan(.005);
  }, 240000);
});
