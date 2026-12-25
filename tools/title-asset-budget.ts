/** Exact local model dependency/payload accounting, not a browser speed result. */
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Game } from '@gameplay/game';
import { SCENES } from '@world/scenes';
import { newSave } from '@gameplay/inventory/save';
import { ActorViews } from '@engine/rendering/views';
import { FOLIAGE } from '@engine/rendering/foliage';

const filename = (id: string) => 'apps/web/public/models/' + id + '.glb';
const size = (ids: Set<string>) => ({ models: ids.size, bytes: [...ids].reduce((sum, id) => sum + statSync(filename(id)).size, 0) });

async function main() {
  await RAPIER.init();
  const g = new Game(SCENES, newSave());
  const staticProps = new Set([...g.scene.instances.keys()].filter(id => !FOLIAGE.has(id)).map(id => 'prop/' + id));
  const actor = new Set<string>();
  const fake = { model(id: string) { actor.add(id); return Promise.resolve({}); } };
  const views = new ActorViews(fake as never, null as never, null as never, new THREE.Group());
  await views.preload(g.actors.all() as never, g.save.hero);
  const union = new Set([...staticProps, ...actor]);
  const onlyActors = new Set([...actor].filter(id => !staticProps.has(id)));
  let images = 0, embeddedImageBytes = 0;
  for (const id of union) {
    const b = readFileSync(filename(id));
    if (b.toString('ascii', 0, 4) !== 'glTF' || b.readUInt32LE(4) !== 2) throw new Error('Unexpected GLB header: ' + id);
    const jsonLength = b.readUInt32LE(12);
    if (b.readUInt32LE(16) !== 0x4e4f534a || jsonLength + 20 > b.length) throw new Error('Invalid JSON chunk: ' + id);
    const gltf = JSON.parse(b.toString('utf8', 20, 20 + jsonLength)) as { images?: { bufferView?: number }[]; bufferViews?: { byteLength: number }[] };
    for (const image of gltf.images ?? []) { images++; if (image.bufferView !== undefined) embeddedImageBytes += gltf.bufferViews?.[image.bufferView]?.byteLength ?? 0; }
  }
  console.log(JSON.stringify({ staticBackdrop: size(staticProps), additionalActorDependencies: size(onlyActors), playableUnion: size(union), embeddedImages: images, embeddedImageBytes }, null, 2));
}
void main();
