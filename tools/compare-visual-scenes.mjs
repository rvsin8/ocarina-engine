// Compare exact scene-audit JSON generated from the two Git revisions.
// Run: node tools/compare-visual-scenes.mjs before.json after.json
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const [before, after] = process.argv.slice(2);
assert(before && after, 'provide before and after JSON paths');
const a = JSON.parse(await readFile(before, 'utf8')), b = JSON.parse(await readFile(after, 'utf8'));
assert.equal(a.length, 9); assert.equal(b.length, 9);
const exact = ['scene', 'spawn', 'won', 'actorCount', 'spawns', 'actorHash', 'terrainHash', 'existingInstancesHash', 'lightsHash', 'waterHash', 'grounded', 'playerHealth'];
const report = a.map((x, i) => {
  const y = b[i];
  for (const k of exact) assert.deepEqual(x[k], y[k], `${x.scene}/${x.spawn}: ${k}`);
  if (x.scene !== 'village') assert.equal(x.collisionHash, y.collisionHash, `${x.scene}: collision geometry`);
  if (x.scene !== 'field') assert.equal(x.splatHash, y.splatHash, `${x.scene}: visual splat`);
  return { scene: x.scene, spawn: x.spawn, won: x.won, actorCount: x.actorCount, collisionIdentical: x.collisionHash === y.collisionHash, visualSplatIdentical: x.splatHash === y.splatHash, staticTrianglesBefore: x.staticTriangles, staticTrianglesAfter: y.staticTriangles, staticVerticesBefore: x.staticVertices, staticVerticesAfter: y.staticVertices, plants: y.plants };
});
console.log(JSON.stringify(report, null, 2));
