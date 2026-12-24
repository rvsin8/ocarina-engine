import { beforeAll, describe, expect, it } from 'vitest';
import { Game } from '@gameplay/game';
import { HERO, MemoryStore, SaveStore, newSave } from '@gameplay/inventory/save';
import { CAST } from '@world/npcs/cast';
import { SCENES } from '@world/scenes';
import { Cat } from '@engine/core/actor';
import { init, makeInput } from './harness';
beforeAll(init);
const start = (scene: string, spawn = 'start', save = {}) => { const g = new Game(SCENES, { ...newSave(), scene, spawn, ...save }); for (let i = 0; i < 90; i++) g.step(makeInput(0, 0)); return g; };
describe.each([['village', ['start', 'longhouse', 'north', 'festival']], ['longhouse', ['door']], ['field', ['south', 'hollow']], ['hollow', ['entry']]] as const)('%s', (scene, spawns) => {
  it('loads; every entrance stands on open ground and every actor on something', () => {
    for (const s of spawns) { const g = start(scene, s), at = g.scene.spawns[s].pos; expect(g.player.grounded, s).toBe(true); expect(Math.hypot(g.player.pos.x - at.x, g.player.pos.z - at.z), s).toBeLessThan(30); expect(g.sceneId).toBe(scene); expect(g.player.health).toBe(16); }
    const g = start(scene, spawns[0]); for (const c of [Cat.Npc, Cat.Chest, Cat.Enemy, Cat.Prop]) for (const a of g.actors.in(c)) { const f = g.col.floor(a.pos.x, a.pos.y + 30, a.pos.z); expect(f, `${a.type} ${(a as { who?: string }).who ?? ''} at ${JSON.stringify(a.pos)}`).toBeTruthy(); if (a.type !== 'corgi' && a.type !== 'sign' && a.type !== 'burr' && a.type !== 'chest') expect(Math.abs(f!.point.y - a.pos.y), `${a.type} ${(a as { who?: string }).who ?? ''} ${JSON.stringify(a.pos)}`).toBeLessThan(26); }
  });
});
it('there is one hero: he is never also a villager, and journeys begun as somebody else carry on as him', () => {
  for (const won of [false, true]) for (const s of ['village', 'longhouse', 'field']) { const g = start(s, Object.keys(SCENES[s](newSave()).spawns)[0], { won }), who = g.actors.in(Cat.Npc).map((a) => (a as { who?: string }).who).filter(Boolean); expect(who).not.toContain(HERO); expect(new Set(who).size).toBe(who.length); }
  const st = new SaveStore(new MemoryStore()); st.write(0, { ...newSave(), hero: 'coral-gown', coins: 7 }); expect(st.read(0)).toMatchObject({ hero: HERO, coins: 7 });
});
it('everyone has a different name, since the dialogue box finds a portrait by name', () => { const n = Object.values(CAST).map((c) => c.name); expect(new Set(n).size).toBe(n.length); });
it('everyone in the cast appears somewhere, before and after the ending', () => {
  for (const won of [false, true]) { const seen = new Set([HERO]); for (const s of ['village', 'longhouse', 'field']) { const g = start(s, Object.keys(SCENES[s](newSave()).spawns)[0], { won }); for (const a of g.actors.in(Cat.Npc)) if ('who' in a) seen.add(a.who as string); } expect(Object.keys(CAST).filter((k) => !seen.has(k)), `won=${won}`).toEqual([]); }
});
