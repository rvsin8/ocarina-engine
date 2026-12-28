import v8 from 'node:v8';
import vm from 'node:vm';
import { beforeAll, describe, expect, it } from 'vitest';
import { neutralInput } from '@engine/input/input';
import { CollisionWorld } from '@engine/physics/collision-world';
import { batchGeometry } from '@engine/rendering/world-mesh';
import { Game } from '@gameplay/game';
import { newCampaign } from '@gameplay/inventory/save';
import { SCENES } from '@world/scenes';

v8.setFlagsFromString('--expose_gc'); const gc = vm.runInNewContext('gc') as () => void;
beforeAll(async () => { await CollisionWorld.init(); });
describe('memory over a long journey', () => {
  it('lets go of every place once it has been left', async () => {
    const g = new Game(SCENES, newCampaign(), null), seen: [string, WeakRef<object>][] = [];
    for (const id of ['k-lohri', 'k-then', 'k-then-eve', 'k-mela', 'k-leave', 'k-leave-eve', 'k-leave-dawn', 'k-cab', 'k-return', 'k-last', 'gate-light', 'village', 'k-room']) {
      g.dialogue.close(); (g as unknown as { pending: null }).pending = null; g.phase = 'play'; g.goTo(id); for (let i = 0; i < 30; i++) g.step(neutralInput()); expect(g.sceneId).toBe(id);
      seen.push([id, new WeakRef(g.scene.batches[0])]); expect(g.scene.solids.every((s) => !s.pos.length && !s.idx.length), 'collision lists are dropped once physics has them').toBe(true);
    }
    for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 5)); gc(); }
    const kept = seen.slice(0, -1).filter(([, w]) => w.deref()).map(([id]) => id); expect(kept, 'places still held after leaving them').toEqual([]);
  }, 60000);
  it('packs a scene once and draws from that same copy', () => {
    const s = SCENES['k-mela'](newCampaign()), b = s.batches[0], want = [...b.pos.slice(0, 30)].map(Math.fround), n = b.idx.length, one = batchGeometry(b), two = batchGeometry(b);
    expect(one.attributes.position.array).toBe(two.attributes.position.array); expect(b.pos).toBe(one.attributes.position.array); expect([...one.attributes.position.array.slice(0, 30)]).toEqual(want); expect(one.index!.count).toBe(n); expect(one.index!.array).toBe(two.index!.array);
  });
});
