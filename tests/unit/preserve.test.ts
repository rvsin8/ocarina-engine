import { beforeAll, describe, expect, it } from 'vitest';
import baseline from '../fixtures/baseline-manifest.json';
import { inventory } from '../../tools/papa/inventory';
import { CollisionWorld } from '@engine/physics/collision-world';
import { Game } from '@gameplay/game';
import { MemoryStore, SaveStore, newCampaign, newSave, type SaveData } from '@gameplay/inventory/save';
import { mend } from '@gameplay/papa/stage';
import { SCENES } from '@world/scenes';
import { neutralInput } from '@engine/input/input';

/** The manifest was taken at main ac503cc, before any campaign code. Nothing in it may change or go missing; new things may be added beside it. */
let now: Awaited<ReturnType<typeof inventory>>; const was = baseline as unknown as typeof now;
beforeAll(async () => { await CollisionWorld.init(); now = await inventory(); }, 120000);
describe('Ember of Lantern Cove and Who Held the Gate? are still whole', () => {
  for (const id of Object.keys(was.scenes)) it(`${id}: same ground, walls, people, chests, foes, exits and music`, () => { expect(now.scenes[id]).toEqual(was.scenes[id]); });
  it('everybody still says what they said, before and after the ending', () => { expect(now.lines).toEqual(was.lines); });
  it('scores are note for note the same', () => { for (const [k, v] of Object.entries(was.scores)) expect(now.scores[k], k).toBe(v); });
  it('no clip, sound, model, texture, button or save field has gone', () => {
    for (const k of ['clips', 'dog', 'sounds', 'models', 'textures', 'saveKeys', 'routes'] as const) expect(new Set(now[k]), k).toEqual(new Set([...now[k], ...was[k]])); expect(now.buttons).toMatchObject(was.buttons); expect(now.saveVersion).toBe(was.saveVersion);
  });
});
describe('old saves', () => {
  const old = (over: Partial<SaveData>): SaveData => ({ ...newSave(), ...over }), open = (s: SaveData) => { const d = new SaveStore(new MemoryStore()); d.write(0, s); const r = d.read(0)!, g = new Game(SCENES, mend(r, SCENES), d); for (let i = 0; i < 30; i++) g.step(neutralInput()); return g; };
  const HALFWAY = { scene: 'hollow', spawn: 'start', health: 9, maxHealth: 20, coins: 143, heartBits: 2, items: ['sword', 'shield', 'disc'], equipped: 'disc', snacks: 3, keys: { hollow: 1 }, flags: { quest: ['started', 'field', 'hollow'], hollow: ['door1'] }, playtime: 5120 } as unknown as Partial<SaveData>;
  it('a journey in the Hollow resumes in the Hollow with everything it carried', () => { const a = old(HALFWAY), g = open(a); expect(g.sceneId).toBe('hollow'); for (const k of ['health', 'maxHealth', 'coins', 'heartBits', 'items', 'equipped', 'snacks', 'keys', 'flags'] as const) expect(g.save[k], k).toEqual(a[k]); expect(g.save.papa).toBeUndefined(); });
  it('a recorded canal crossing survives', () => { const walks = [[0, 0, 1, 0, 0]], g = open(old({ scene: 'gate-light', spawn: '1', gateWalks: walks } as Partial<SaveData>)); expect(g.sceneId).toBe('gate-light'); expect(g.save.gateWalks).toEqual(walks); });
  it('every old scene opens from an old save, and none of them turns into the campaign', () => { for (const scene of ['village', 'longhouse', 'field', 'hollow', 'lab', 'gate-court', 'gate-light', 'gate-home']) { const g = open(old({ scene })); expect(g.sceneId).toBe(scene); expect(g.save.papa).toBeUndefined(); } });
  it('a campaign that has stepped into the old tale comes back to its fire', () => { const s = newCampaign(); s.papa!.beat = 7; s.papa!.back = ['k-lohri', 'fire']; s.scene = 'hollow'; s.spawn = 'start'; const g = open(s); expect(g.sceneId).toBe('hollow'); expect(g.save.papa!.back).toEqual(['k-lohri', 'fire']); });
  it('a new save written before the campaign existed has no trace of it', () => { expect('papa' in newSave()).toBe(false); });
});
