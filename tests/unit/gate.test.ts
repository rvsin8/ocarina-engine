import { beforeAll, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { Game } from '@gameplay/game';
import { HERO, MemoryStore, newSave, SaveStore } from '@gameplay/inventory/save';
import { SCENES } from '@world/scenes';
import { bank, gapZ, gateZ, plateAt, rail, reaches } from '@world/scenes/gate/banks';
import { signal, stride, strike } from '@world/scenes/gate/tape';
import { Bot } from '../support/bot';
import { init, Btn } from './harness';

beforeAll(init);

it('plays the portrait with sticks and buttons, including releases and extra knocks', () => {
  const store = new SaveStore(new MemoryStore());
  const save = {
    ...newSave(),
    scene: 'longhouse',
    spawn: 'portrait',
    flags: { quest: ['started'], hollow: ['warden'] },
    won: true,
  };
  const g = new Game(SCENES, save, store);
  const b = new Bot(g);
  const frames: number[][] = [];
  if (process.env.GATE_LOG) {
    const step = g.step.bind(g);
    g.step = (input) => {
      frames.push([input.x, input.y, input.held, input.pressed]);
      step(input);
    };
  }
  const go = (x: number, z: number) => {
    b.go(x, z, { tol: 8 });
    b.wait(5);
  };
  const check = (scene: string) => {
    b.settle();
    expect(g.sceneId).toBe(scene);
    b.note(scene);
  };
  b.wait(6);
  expect(b.p.prompt).toBe('Remember');
  b.tap(Btn.Action);
  b.wait(22);
  expect(g.dialogue.line?.text).toBe('Papa, if you carried the lantern, who held the gate?');
  b.wait(120);
  check('gate-court');
  go(0, 0);
  expect(g.flag('weight')).toBe(true);
  b.wait(25);
  go(0, -85);
  expect(g.flag('weight')).toBe(false);
  b.wait(156);
  go(125, -68);
  expect(b.p.prompt).toBe('Remember');
  b.tap(Btn.Action);
  check('gate-light');
  for (const [i, r] of reaches.entries()) {
    for (const [j, side] of r.gaps.entries()) {
      const z = gapZ(i, j);
      go(side * 76, z + 60);
      go(side * 76, z - 65);
    }
    go(77, rail(i).z);
    expect(b.p.prompt).toBe('Knock');
    b.tap(i % 2 ? Btn.Attack : Btn.Guard);
    b.tap(Btn.Action);
    b.wait(10);
    expect(g.temp.has('lift' + i)).toBe(false);
    b.tap(Btn.Action);
    b.wait(9);
    b.tap(Btn.Action);
    b.wait(30);
    expect(g.temp.has('lift' + i)).toBe(true);
    b.go(0, gateZ(i) - 143, { tol: 6 });
    b.settle();
    expect(save.gateWalks).toHaveLength(i + 1);
    const track = g.save.gateWalks![i];
    const beats = track.filter((v, k) => k % stride === 4 && v);
    expect(beats).toEqual([strike, signal, strike]);
    b.note(r.name);
    if (i === 1) {
      const reload = new Game(SCENES, store.read(0)!);
      expect(reload.player.pos.z).toBe(-3000);
      expect(reload.save.gateWalks).toEqual(save.gateWalks);
    }
  }
  check('gate-wall');
  expect(b.p.view!.model).toBe('cast/teal-salwar');
  const ghost = b.find('npc', { x: 0, z: 0 });
  const beam = b.find('canal-beam');
  for (const [i, r] of reaches.entries()) {
    for (const [j, s] of r.winches.entries()) {
      const { x, z } = bank(i, j);
      go(x, z + 58);
      for (let k = 0; k < 2; k++) {
        expect(b.p.prompt).toBe('Slide');
        b.tap(Btn.Action);
        b.wait(28);
      }
      expect(g.flag('drum' + i + j)).toBe(true);
      go(x, z - 155);
    }
    const { x, z } = plateAt(i);
    go(x, z);
    b.until(() => ghost.pos.z < gateZ(i) + 80, 'crossing', 1600);
    // The same recorded gesture should light her face only on window walks.
    expect(beam.pos.x + beam.view!.ch.x).toBeCloseTo(i % 2 ? -250 : x);
    const knocks = g.events.peek().filter((e) => e.t === 'sfx' && e.id === 'canal.knock');
    expect(knocks.length).toBeGreaterThanOrEqual(3);
    if (!i) {
      go(x + 74, z);
      const stopped = { ...ghost.pos };
      b.wait(60);
      expect(ghost.pos).toEqual(stopped);
      go(x, z);
    }
    g.events.drain();
    b.until(() => g.save.spawn === String(i + 1) || g.sceneId === 'gate-home', 'fade', 500);
    const cheers = g.events.peek().flatMap((e) => (e.t === 'sfx' && e.id === 'canal.cheer' ? [e.gain!] : []));
    expect(cheers.length).toBeGreaterThan(3);
    expect(cheers.at(-1)).toBeLessThan(cheers[0]);
    if (i === 2) {
      const reload = new Game(SCENES, store.read(0)!);
      expect(reload.player.view!.model).toBe('cast/teal-salwar');
      expect(reload.save.spawn).toBe('3');
      // With no one on the switch, the restored tape must wait at its
      // original call even if the player takes longer to work the winch.
      const resumed = new Bot(reload);
      const walker = resumed.find('npc', { x: 0, z: -4500 });
      resumed.wait(1200);
      const call = { ...walker.pos };
      expect(Math.abs(call.z - rail(3).z)).toBeLessThan(12);
      resumed.wait(80);
      expect(walker.pos).toEqual(call);
      const drum = bank(3, 0);
      resumed.go(drum.x, drum.z + 58, { tol: 7 });
      for (let j = 0; j < 2; j++) {
        resumed.tap(Btn.Action);
        resumed.wait(30);
      }
      resumed.go(plateAt(3).x, plateAt(3).z, { tol: 7 });
      resumed.until(() => reload.save.spawn === '4', 'resume the call', 500);
    }
    b.note('wall ' + i);
  }
  check('gate-home');
  b.wait(60);
  go(0, 0);
  b.wait(43);
  go(90, 0);
  b.wait(80);
  expect(g.save.spawn).toBe('start');
  go(0, 0);
  b.until(() => g.save.spawn === 'together', 'wedge', 550);
  const reload = new Game(SCENES, store.read(0)!);
  expect(reload.actors.find((a) => a.type === 'push-block')?.pos.z).toBe(-185);
  const walkHome = new Bot(reload);
  walkHome.wait(10);
  walkHome.go(0, -1760, { tol: 5 });
  walkHome.settle();
  expect(reload.sceneId).toBe('longhouse');
  expect(reload.save.flags.quest).toContain('who-held-the-gate');
  b.go(0, -1760, { tol: 5 });
  check('longhouse');
  expect(g.save.flags).toMatchObject({ quest: ['started', 'who-held-the-gate'], hollow: ['warden'] });
  expect(g.save.gateWalks).toBeUndefined();
  expect(g.save.hero).toBe(HERO);
  expect(b.p.view!.model).toBe('player');
  if (process.env.GATE_LOG) writeFileSync(process.env.GATE_LOG, JSON.stringify({ frames, notes: b.log }));
}, 60000);

it('reaches the portrait before the quest and leaves from a checkpoint without taking the lantern', () => {
  const store = new SaveStore(new MemoryStore());
  const legacy = { ...newSave(), scene: 'longhouse', spawn: 'door', coins: 27 };
  store.write(2, legacy);
  const g = new Game(SCENES, store.read(2)!, store, 2),
    b = new Bot(g);
  b.wait(6);
  b.path(
    [
      [122, 113],
      [122, -150],
      [0, -152],
    ],
    { tol: 10 },
  );
  b.toward(0, -175);
  b.wait(8);
  expect(b.p.prompt).toBe('Remember');
  b.tap(Btn.Action);
  b.wait(150);
  expect(g.sceneId).toBe('gate-court');
  expect(g.dialogue.open).toBe(false);
  b.tap(Btn.Recenter);
  b.wait(40);
  b.step(0, 1);
  b.wait(3);
  expect(g.dialogue.choice).toBe(2);
  b.tap(Btn.Action);
  b.settle();
  expect(g.sceneId).toBe('longhouse');
  expect(store.read(2)).toMatchObject({ ...legacy, spawn: 'portrait', ticks: expect.any(Number) });
});

it('can restart the memory, and a lone old knock cannot lift a gate', () => {
  const g = new Game(SCENES, { ...newSave(), scene: 'gate-light' }),
    b = new Bot(g);
  b.wait(10);
  b.go(78, rail(0).z, { tol: 5 });
  b.tap(Btn.Action);
  b.wait(100);
  b.tap(Btn.Action);
  b.wait(28);
  expect(g.flag('lift0')).toBe(false);
  b.tap(Btn.Recenter);
  b.wait(36);
  b.step(0, -1);
  b.wait(2);
  b.tap(Btn.Action);
  b.settle();
  expect(b.p.pos.z).toBeCloseTo(0);
  expect(g.save.gateWalks).toHaveLength(0);
});
