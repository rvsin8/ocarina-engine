import { beforeAll, describe, expect, it } from 'vitest';
import { CollisionWorld } from '@engine/physics/collision-world';
import { MemoryStore, newCampaign, SaveStore, type SaveData } from '@gameplay/inventory/save';
import { CHAPTERS } from '@gameplay/papa/stage';
import { PapaBot } from '../support/papa-bot';

beforeAll(async () => { await CollisionWorld.init(); });
/** Exactly what the disk would give back. */
const reload = (s: SaveData) => { const d = new SaveStore(new MemoryStore()); d.write(0, s); return d.read(0)!; };
const at = (s: SaveData) => { const q = s.papa!; return `${q.ch}.${CHAPTERS[q.ch - 1]?.beats[q.beat]?.id ?? 'end'}`; };

describe('no save can strand the player', () => {
  // One full playthrough leaves a save at the start of every beat and every forty seconds in between, as a player closing the tab would.
  const saves: { where: string; tick: number; save: SaveData }[] = [];
  it('collects saves from a whole playthrough', () => {
    const b = new PapaBot(newCampaign()); let last = '', n = 0; for (let i = 0; i < 90000 && b.g.save.papa!.ch < 9; i++) { const w = b.where; if ((w !== last || ++n >= 800) && b.g.phase === 'play' && !b.g.sceneId.startsWith('gate-')) { saves.push({ where: w, tick: b.ticks, save: JSON.parse(JSON.stringify(b.g.save)) }); last = w; n = 0; } b.until(() => false, 1); }
    b.g.col.dispose(); expect(b.g.save.papa!.ch).toBe(9); const beats = CHAPTERS.flatMap((c) => c.beats.filter((q) => !q.scene.startsWith('gate-')).map((q) => `${c.ch}.${q.id}`)); expect(new Set(saves.map((s) => s.where))).toEqual(new Set([...beats])); expect(saves.length).toBeGreaterThan(beats.length);
  }, 200000);
  it('continues from every one of them to the next beat', () => {
    expect(saves.length).toBeGreaterThan(0);
    const stuck: string[] = []; for (const { where, tick, save } of saves) { const s = reload(save), from = at(s), b = new PapaBot(s); if (!b.until((g) => at(g.save) !== from, 9000)) stuck.push(`${where}@${tick}: ${b.report}`); b.g.col.dispose(); }
    expect(stuck).toEqual([]);
  }, 600000);
  it('opens a save whose place no longer exists, and one with nonsense in it', () => {
    for (const papa of [{ ch: 99, beat: 3 }, { ch: 4, beat: 77 }, { ch: -2, beat: -9 }, { ch: 2, beat: 1, bits: 'no', n: { a: 'b' }, album: [1, null] }, { ch: 5.7, beat: 0.2 }]) { const s = reload({ ...newCampaign(), scene: 'k-nowhere', spawn: 'gone', papa: papa as never }), b = new PapaBot(s); expect(b.until((g) => g.phase === 'play' && g.sceneId.startsWith('k-') && !!b.stage?.ready, 200), JSON.stringify(papa) + b.report).toBe(true); b.g.col.dispose(); }
  }, 60000);
});
