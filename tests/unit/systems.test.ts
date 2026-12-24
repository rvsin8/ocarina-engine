import { beforeAll, describe, expect, it } from 'vitest';
import { distXZ } from '@engine/core/math';
import { Chest, CrystalSwitch, Door, FloorSwitch, PushBlock, Platform, RoomClear, Breakable } from '@gameplay/puzzles/devices';
import { Pickup } from '@gameplay/interactions/pickups';
import { Npc } from '@gameplay/npcs/npc';
import { Burr } from '@gameplay/enemies/burr';
import { Inventory, MemoryStore, SaveStore, newSave } from '@gameplay/inventory/save';
import { buildLab } from '@world/scenes/lab';
import { Btn, hold, init, lab, makeInput, place, tap } from './harness';
beforeAll(init);
const settle = (g: ReturnType<typeof lab>, n: number) => { for (let i = 0; i < n; i++) g.step(makeInput(0, 0)); };

describe('puzzle devices', () => {
  it('a plate opens a door, and stays solved', () => {
    const g = lab(), d = new Door({ x: 0, y: 0, z: 200 }, 0, 'bars', { id: 'a', when: 'plate' }); g.actors.add(new FloorSwitch({ x: 0, y: 0, z: 80 }, 'plate')); g.actors.add(d); hold(g, 0, 1, 5); expect(d.view!.ch.open).toBe(0); hold(g, 0, 1, 14); expect(g.flag('plate')).toBe(true); settle(g, 15); expect(d.view!.ch.open).toBe(1);
  });
  it('a shut door blocks, an open one does not', () => { const g = lab(); g.actors.add(new Door({ x: 0, y: 0, z: 120 }, 0, 'bars', { id: 'b', when: 'never', w: 200 })); hold(g, 0, 1, 40); expect(g.player.pos.z).toBeLessThan(120); g.setFlag('never'); settle(g, 14); hold(g, 0, 1, 25); expect(g.player.pos.z).toBeGreaterThan(130); });
  it('hold-type plates release without weight and accept a pushed block', () => {
    const g = lab(), b = new PushBlock({ x: 0, y: 0, z: 70 }); g.actors.add(b); g.actors.add(new FloorSwitch({ x: 0, y: 0, z: 126 }, 'w', { hold: true })); for (let i = 0; i < 160 && !g.flag('w'); i++) hold(g, 0, 1, 1); expect(b.pos.z).toBeGreaterThan(98); expect(g.flag('w')).toBe(true); expect(b.pos.x).toBeCloseTo(0); b.teleport({ x: 0, y: 0, z: 400 }); settle(g, 3); expect(g.flag('w')).toBe(false);
  });
  it('crystals answer to steel, and timed ones go dark', () => { const g = lab(); g.actors.add(new CrystalSwitch({ x: 0, y: 0, z: 40 }, 'c', { timer: 30 })); g.step(makeInput(0, 0)); tap(g, Btn.Attack); hold(g, 0, 0, 8); expect(g.flag('c')).toBe(true); settle(g, 40); expect(g.flag('c')).toBe(false); });
  it('the disc trips a distant crystal and returns', () => { const g = lab({}, 0, {}, { items: ['disc'], equipped: 'disc' }); g.actors.add(new CrystalSwitch({ x: 0, y: 0, z: 260 }, 'far')); g.step(makeInput(0, 0)); tap(g, Btn.Target); tap(g, Btn.Item); let out = false; for (let i = 0; i < 90; i++) { g.step(makeInput(0, 0)); out ||= g.temp.has('disc-out'); } expect(out).toBe(true); expect(g.flag('far')).toBe(true); expect(g.temp.has('disc-out')).toBe(false); });
  it('locked doors need a key and spend it', () => { const g = lab(); g.actors.add(new Door({ x: 0, y: 0, z: 50 }, 0, 'locked', { id: 'k' })); g.step(makeInput(0, 0)); g.step(makeInput(0, 0)); expect(g.player.prompt).toBe('Unlock'); tap(g, Btn.Action); expect(g.flag('door:k')).toBe(false); settle(g, 20); Inventory.addKey(g.save, 'hollow'); tap(g, Btn.Action); expect(g.flag('door:k')).toBe(true); expect(g.save.keys.hollow).toBe(0); });
  it('chests give their prize once', () => { const g = lab(); g.actors.add(new Chest({ x: 0, y: 0, z: 48 }, Math.PI, { item: 'disc' }, { id: 'd', big: true })); settle(g, 24); expect(g.player.prompt).toBe('Open'); tap(g, Btn.Action); settle(g, 60); expect(g.dialogue.open).toBe(true); expect(g.save.items).toContain('disc'); for (let i = 0; i < 80 && g.dialogue.open; i++) g.step(makeInput(0, 0, 0, i % 4 === 0 ? Btn.Action : 0)); settle(g, 6); expect(g.player.state).toBe('idle'); expect(g.player.prompt).not.toBe('Open'); });
  it('clearing a room raises its flag', () => { const g = lab(), b = new Burr({ x: 0, y: 0, z: 300 }); g.actors.add(new RoomClear({ x: 0, y: 0, z: 0 }, 'clear', () => [b])); settle(g, 5); expect(g.flag('clear')).toBe(false); b.dead = true; settle(g, 3); expect(g.flag('clear')).toBe(true); });
  it('platforms carry the player', () => { const g = lab(); g.actors.add(new Platform({ x: 0, y: 40, z: 0 }, { x: 0, y: 40, z: 300 }, [90, 12, 90], 160)); g.step(makeInput(0, 0)); place(g, { x: 0, y: 40, z: 4 }); settle(g, 78); expect(g.player.pos.z).toBeGreaterThan(240); expect(g.player.pos.y).toBeCloseTo(40, 0); });
});
describe('inventory and pickups', () => {
  it('four fragments become a heart', () => { const d = newSave(); expect([0, 1, 2, 3].map(() => Inventory.addHeartBit(d))).toEqual([false, false, false, true]); expect(d.maxHealth).toBe(20); expect(d.heartBits).toBe(0); });
  it('cycles only items that are owned', () => { const d = newSave(); expect(Inventory.cycle(d)).toBeNull(); Inventory.give(d, 'disc'); expect(d.equipped).toBe('disc'); expect(Inventory.cycle(d)).toBe('disc'); });
  it('walking over a coin collects it once and it stays collected', () => { const g = lab(); g.actors.add(new Pickup({ x: 0, y: 0, z: 60 }, 'coin5', { flag: 'c1' })); hold(g, 0, 1, 20); expect(g.save.coins).toBe(5); g.actors.add(new Pickup({ ...g.player.pos }, 'coin5', { flag: 'c1' })); settle(g, 5); expect(g.save.coins).toBe(5); });
  it('pots break and can hide things', () => { const g = lab(); g.actors.add(new Breakable({ x: 0, y: 0, z: 40 }, 'pot', 'coin5', 'p')); g.step(makeInput(0, 0)); tap(g, Btn.Attack); settle(g, 12); expect(g.flag('p')).toBe(true); });
});
describe('people', () => {
  it('talking opens dialogue, freezes play, and hands control back', () => { const g = lab(), n = new Npc('corgi-dad', { x: 0, y: 0, z: 45 }, Math.PI, { name: 'Test', talk: () => [{ text: 'Hello there.' }, { text: 'Pick.', choices: [{ label: 'A' }, { label: 'B', to: [{ text: 'B it is.' }] }] }] }); g.actors.add(n); settle(g, 3); expect(g.player.prompt).toBe('Talk'); tap(g, Btn.Action); expect(g.dialogue.open).toBe(true); expect(g.dialogue.speaker).toBe(n); const z = g.player.pos.z; for (let i = 0; i < 10; i++) g.step(makeInput(0, 1)); expect(g.player.pos.z).toBeCloseTo(z, 0); for (let i = 0; i < 120 && g.dialogue.open; i++) g.step(makeInput(0, 0, 0, i % 5 === 0 ? Btn.Action : 0)); expect(g.dialogue.open).toBe(false); settle(g, 2); expect(g.player.state).toBe('idle'); expect(g.save.met).toContain('corgi-dad'); });
});
describe('save data', () => {
  it('round-trips, survives a corrupted main copy, and rejects garbage', () => { const kv = new MemoryStore(), s = new SaveStore(kv), d = { ...newSave('coral-gown'), coins: 42 }; expect(s.write(0, d)).toBe(true); expect(s.read(0)).toEqual(d); kv.m.set('ocarina-engine/save/0/a', 'deadbeef{"v":3}'); expect(s.read(0)!.coins).toBe(42); kv.m.set('ocarina-engine/save/0/a', 'x'); kv.m.set('ocarina-engine/save/0/b', 'y'); expect(s.read(0)).toBeNull(); });
  it('a scene change saves, and a new game resumes there with flags intact', () => {
    const kv = new MemoryStore(), store = new SaveStore(kv), g = lab({}, 0, { second: () => ({ ...buildLab(), id: 'second' }) }, {}, store); g.setFlag('x'); g.save.coins = 7; g.goTo('second'); settle(g, 30); expect(g.sceneId).toBe('second'); expect(g.phase).toBe('play'); const back = store.read(0)!; expect(back.scene).toBe('second'); expect(back.coins).toBe(7); expect(back.flags.lab).toContain('x');
    expect(distXZ(g.player.pos, { x: 0, y: 0, z: 0 })).toBeLessThan(5);
  });
});
