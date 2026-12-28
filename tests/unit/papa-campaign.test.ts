import { appendFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CollisionWorld } from '@engine/physics/collision-world';
import { MemoryStore, newCampaign, SaveStore } from '@gameplay/inventory/save';
import { CHAPTERS } from '@gameplay/papa/stage';
import { PapaBot, type Pick } from '../support/papa-bot';

beforeAll(async () => { await CollisionWorld.init(); });
/** Three people who would not make the same choices. All of them play with a stick and buttons only. */
const like = (...want: RegExp[]): Pick => (labels) => { for (const w of want) { const i = labels.findIndex((l) => w.test(l)); if (i >= 0) return i; } return 0; };
const PLAYERS: Record<string, { pick: Pick; expect: Record<string, string> }> = {
  'first answers': { pick: () => 0, expect: { gate: 'knock', truth: 'deepo', final: 'fight', fare: 'village', promise: 'lohri', harpal: 'room', record: 'hers' } },
  'the friend': { pick: like(/Leave the sweets/, /High up/, /Keep it/, /Say nothing$/, /Pick Bittu/, /Take the sticks/, /send for you/, /quiet|Drive softly/, /Let him choose/, /Next year/, /gurdwara in Queens/, /Both, and/, /Ask nothing/, /Go to the pit/, /Look into/), expect: { gate: 'sweets', mark: 'high', truth: 'silent', mela: 'helped', promise: 'send', name: 'jack', harpal: 'gurdwara', record: 'both' } },
  'the proud one': { pick: like(/Call her name/, /carried the lantern/, /fight Kala/, /Do not keep a lamp/, /five dollars and go/, /Nothing this week/, /money reach/, /Mine, the way/, /Go to the pit/, /Look into/), expect: { gate: 'call', truth: 'mine', final: 'fight', promise: 'free', harpal: 'left', record: 'his' } },
};
describe('PAPA — The Last Light of Karwal, start to finish', () => {
  for (const [name, who] of Object.entries(PLAYERS)) it(`can be played to the reunion by ${name}`, () => {
    const store = new SaveStore(new MemoryStore()), b = new PapaBot(newCampaign(), who.pick, store), t0 = Date.now(), ok = b.until((g) => g.save.papa!.ch > 8, 90000);
    if (process.env.PAPA_LOG) appendFileSync(process.env.PAPA_LOG, JSON.stringify({ name, ticks: b.ticks, wall: Date.now() - t0, log: b.log, papa: b.g.save.papa }) + '\n');
    expect(ok, b.report).toBe(true); const p = b.g.save.papa!; for (const [k, v] of Object.entries(who.expect)) expect(p.bits, k).toContain(`${k}:${v}`);
    // Every chapter was visited in order, and the finished game settles by the Lohri fire.
    const order = [...new Set(b.log.map((l) => Number(l.split('.')[0])))]; expect(order).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]); expect(b.until((g) => g.sceneId === 'k-lohri' && g.phase === 'play', 400), b.report).toBe(true); expect(store.read(0)?.papa?.ch).toBe(9);
  }, 240000);
  it('has eight chapters, each with its own idea of what a beat is', () => { expect(CHAPTERS.map((c) => c.ch)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); for (const c of CHAPTERS) { expect(c.pa).toMatch(/[\u0A00-\u0A7F]/); expect(new Set(c.beats.map((b) => b.id)).size).toBe(c.beats.length); } });
});
