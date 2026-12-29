// Works out the coarser versions of every person and creature once, so no player's phone has to.
//   npx tsx tools/papa/coarse.ts        writes apps/web/public/models/far/<kind>/<name>.bin beside the untouched models
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'; import { MeshoptEncoder } from 'meshoptimizer'; import { reducer, simplify } from '../../packages/papa-art/detail.js'; import { packCoarse } from '../../packages/engine/rendering/coarse'; import { shapeOf } from '../../tests/support/glb';

const ROOT = 'apps/web/public/models/'; await reducer.ready; await MeshoptEncoder.ready; let bytes = 0, n = 0;
/** Neighbouring triangles next to each other: smaller files, and less repeated work for the graphics chip. The vertices keep their numbers. */
export const encode = (list: Uint32Array) => { const ids = list.slice(), [remap] = MeshoptEncoder.reorderMesh(ids, true, true), back = new Uint32Array(remap.length); remap.forEach((to, from) => { if (to !== 0xffffffff) back[to] = from; }); const sorted = ids.map((i) => back[i]!); return MeshoptEncoder.encodeIndexBuffer(new Uint8Array(sorted.buffer), sorted.length, 4); };
const only = new Set(process.argv.slice(2));
for (const kind of ['cast', 'creature']) {
  mkdirSync(`${ROOT}far/${kind}`, { recursive: true });
  for (const f of readdirSync(ROOT + kind).filter((x) => x.endsWith('.glb'))) {
    if (only.size && !only.has(f.slice(0, -4))) continue;
    const g = await shapeOf(`${ROOT}${kind}/${f}`), kit = simplify(g); if (!kit) { console.log('left whole:', f); continue; } const out = packCoarse(kit, g.attributes.position!.count, encode); writeFileSync(`${ROOT}far/${kind}/${f.replace('.glb', '.bin')}`, out); bytes += out.length; n++; }
}
console.log(n, 'models,', (bytes / 1024).toFixed(0), 'KB in all,', (bytes / 1024 / n).toFixed(1), 'KB each');
