import { Group, Scene } from 'three';
import { Assets } from '@engine/rendering/assets';
import { Cabin } from '@engine/rendering/cabin';
import type { ActorViews } from '@engine/rendering/views';
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { Btn, makeInput, neutralInput } from '@engine/input/input';
import { CollisionWorld } from '@engine/physics/collision-world';
import { MemoryStore, newCampaign, SaveStore } from '@gameplay/inventory/save';
import { Riding, Roof } from '@gameplay/papa/modes';
import { CHAPTERS } from '@gameplay/papa/stage';
import { objective } from '@gameplay/quest';
import { pages } from '@world/papa/ch7';
import { epilogue } from '@world/papa/ch8';
import { PapaBot } from '../support/papa-bot';

beforeAll(async () => { await CollisionWorld.init(); });

function at(ch: number, id: string, bits: string[] = [], n: Record<string, number> = {}, album: string[] = []) {
  const save = newCampaign();
  const beat = CHAPTERS[ch - 1].beats.findIndex((q) => q.id === id);
  expect(beat).toBeGreaterThanOrEqual(0);
  Object.assign(save.papa!, { ch, beat, bits: ['in:' + ch + '.' + id, ...bits], n, album });
  const store = new SaveStore(new MemoryStore()), bot = new PapaBot(save, () => 0, store);
  onTestFinished(() => bot.g.col.dispose());
  bot.g.step(neutralInput());
  return { bot, g: bot.g, s: bot.stage!, store };
}

describe('the sparrow and the words on screen agree', () => {
  it('points to the channel after Bapu takes the roti, including a cold start', () => {
    const { bot, g, s } = at(2, 'errands', ['nakka'], {}, ['pump', 'lassi']);
    expect(objective(g.save)).toContain('channel');
    expect(bot.until(() => s.action?.label === 'Open the channel', 2200), bot.report).toBe(true);
  });

  it('uses the correct journey for dynamic objectives', () => {
    const a = at(2, 'errands', ['lassi-carry']);
    const b = at(2, 'errands', ['roti-carry']);
    expect(objective(a.g.save)).toContain('Bhabi');
    expect(objective(b.g.save)).toContain('Bapu');
  });

  it('answers the whistle on the bicycle and guides the rider to a missing picture', () => {
    const { bot, g, s } = at(2, 'ride', [], {}, ['s-tubewell', 's-chakki', 's-safeda']);
    expect(bot.until(() => s.mode instanceof Riding, 120), bot.report).toBe(true);
    expect(objective(g.save)).toMatch(/picture/i);
    g.events.drain();
    g.step(makeInput(0, 0, 0, Btn.Recenter));
    expect(s.mode).toBeInstanceOf(Riding);
    expect(g.events.peek()).toContainEqual(expect.objectContaining({ t: 'fx', id: 'sparkle' }));
  });

  it('removes the fair invitation when Bittu leads you into the first pairing', () => {
    const { bot, s } = at(4, 'fair', ['mela:dhol']);
    expect(bot.until(() => s.beat?.id === 'round', 1600), bot.report).toBe(true);
    expect(s.folk.pehlwan.talk).toBeNull();
    expect(s.has('beat-jeeta')).toBe(false);
  });

  it.each([1, -1])('turns a photograph closer when the player follows the signed stick hint (%i)', (sign) => {
    const { g, s } = at(7, 'photos');
    const roof = new Roof(s, 'wall', { ...g.player.pos }, g.camera.cur.yaw - sign * 0.6, [], () => {});
    s.mode = roof;
    g.step(neutralInput());
    if (g.panel?.kind !== 'roof') throw Error('Expected a roof panel');
    const turn = g.panel.turn;
    expect(Math.sign(turn)).toBe(sign);
    g.step(makeInput(sign, 0));
    expect(Math.abs(g.panel.turn)).toBeLessThan(Math.abs(turn));
  });
});

describe('choices and their consequences checkpoint together', () => {
  it('preserves the family memory when the clock is close to ten', () => {
    const { bot, s, store } = at(5, 'dusk', [], { clock: 21.6 });
    expect(bot.until(() => s.has('home:all'), 350), bot.report).toBe(true);
    expect(store.read(0)!.papa!.album).toContain('cot');
  });

  it('collects the lamp cap before the bus after a mid-promise checkpoint', () => {
    const { bot, g, s, store } = at(5, 'promise', ['promise:free']);
    expect(objective(g.save)).toContain('Deepo');
    expect(bot.until(() => s.papa.album.includes('cap'), 300), bot.report).toBe(true);
    expect(store.read(0)!.papa!.album).toContain('cap');
    expect(objective(g.save)).toContain('bus');
  });

  it('uses the actual evening and bout when assembling the logbook and last pages', () => {
    const { s } = at(6, 'room1');
    expect(pages(s).at(-1)!.lines.join(' ')).not.toMatch(/green thread/);
    s.mark('home:deepo');
    expect(pages(s).at(-1)!.lines.join(' ')).toMatch(/green thread/);
    for (const [result, art] of [['helped', 'carried'], ['lost', 'dust'], ['won', 'mala']]) {
      s.choose('mela', result);
      expect(epilogue(s)[3].art).toBe(art);
    }
  });

  it('does not reopen a settled envelope after a reload', () => {
    const { bot, s, store } = at(6, 'room1', [], { cash: 24 });
    expect(bot.until(() => s.has('env1'), 150), bot.report).toBe(true);
    const saved = store.read(0)!;
    expect(saved.papa!.bits).toContain('env1');
    expect(saved.papa!.n.sent1).toBe(18);
    const resumed = new PapaBot(saved);
    onTestFinished(() => resumed.g.col.dispose());
    expect(resumed.until(() => resumed.stage!.has('call1'), 200), resumed.report).toBe(true);
    expect(resumed.stage!.num('sent')).toBe(18);
  });

  it('repairs a previous build’s envelope receipt without double counting', () => {
    const { bot, s } = at(6, 'room1', [], { cash: 24, sent: 9, sent1: 9, kept1: 9 });
    expect(s.has('env1')).toBe(true);
    expect(bot.until(() => s.has('call1'), 200), bot.report).toBe(true);
    expect(s.num('sent')).toBe(9);
  });

  it('continues to the room after a save taken on the last paid fare', () => {
    const { bot, g } = at(6, 'shift1', [], { fare: 2, fares: 2, cash: 27 });
    expect(bot.until(() => g.sceneId === 'k-room', 30), bot.report).toBe(true);
    expect(g.save.papa!.n).toMatchObject({ fares: 2, cash: 27 });
  });

  it('holds the same river view at first light when the memory replaces the meter', () => {
    const { bot, g } = at(6, 'shift3', [], { fare: 1 });
    const scene = new Scene();
    const cabin = new Cabin(scene, new Assets(), { piece: () => new Group() } as unknown as ActorViews);
    onTestFinished(() => cabin.dispose());
    expect(bot.until(game => game.dialogue.line?.focus === 'shore', 5500), bot.report).toBe(true);
    const night = cabin.frame(g, 16 / 9, 0, 0, true);
    expect(night).not.toBeNull();
    expect(bot.until(game => game.dialogue.line?.focus === 'dawn', 250), bot.report).toBe(true);
    expect(g.panel?.kind).toBe('memory');
    expect(cabin.frame(g, 16 / 9, 0, 0, true)).toEqual(night);
    expect(cabin.group.visible).toBe(false);
    expect(cabin.frame(g, 16 / 9, 0, 0, false)).toBeNull();
  });

  it.each([-1, 0.5])('starts a valid fare when a malformed slot holds %s', (fare) => {
    const { g } = at(6, 'shift2', [], { fare });
    expect(g.panel?.kind).toBe('cab');
    expect(g.save.papa!.n.fare).toBe(0);
  });

  it.each([
    ['shift1','nurse','suit'], ['shift2','old','harpal'], ['shift3','father','river'],
  ])('seats only the passengers from %s, even when resuming at the second fare', (beat,first,second) => {
    const riders=[first,second];
    for (const fare of [0,1]) {
      const {bot,g}=at(6,beat,[],{ fare });
      expect(g.scene.preload).toEqual(riders.filter(id=>id!=='river').map(id=>'cast/fare-'+id));
      expect(bot.until(game=>!!game.dialogue.line,4200),bot.report).toBe(true);
      expect(g.player.view!.hidden).toBe(true);
      expect(g.panel).toMatchObject({kind:'cab', rider:riders[fare], speed:0});
      const portrait=g.dialogue.line!.face;
      if(riders[fare]==='river') expect(portrait).toBeFalsy();
      else expect(portrait).toBe('fare-'+riders[fare]);
      expect(bot.until(game=>!game.dialogue.open,200),bot.report).toBe(true);
      expect(g.panel?.kind).toBe('cab');
      expect(g.camera.inShot).toBe(true);
    }
  });

  it('keeps the hour of the shift across a reload', () => {
    const { g, store } = at(6, 'shift2', [], { fare: 1 });
    for (let t = 0; t < 60; t++) g.step(neutralInput());
    if (g.panel?.kind !== 'cab') throw Error('Expected a running meter');
    g.saveQuiet();
    const resumed = new PapaBot(store.read(0)!);
    onTestFinished(() => resumed.g.col.dispose());
    resumed.g.step(neutralInput());
    const meter = resumed.g.panel;
    if (meter?.kind !== 'cab') throw Error('Expected the meter after reloading');
    expect(meter.clock).toBeGreaterThanOrEqual(g.panel.clock);
    expect(meter.clock - g.panel.clock).toBeLessThan(0.01);
  });

  it.each([['room1', 'env1', 'call1'], ['room2', 'env2', 'call:truth']])('directs you to bed once the phone call ends in %s', (room, paid, call) => {
    const { g } = at(6, room, [paid, call]);
    expect(objective(g.save)).toMatch(/^Sleep/);
  });

  it('does not charge the five dollars twice if Harpal is interrupted', () => {
    const { g, store } = at(6, 'shift2', [], { fare: 1, cash: 10 });
    const driver = new PapaBot(structuredClone(g.save), (options) => Math.max(0, options.findIndex((o) => o.includes('five dollars'))), store);
    onTestFinished(() => driver.g.col.dispose());
    expect(driver.until((game) => game.dialogue.line?.text === 'Thank you, Bhaji.', 4500), driver.report).toBe(true);
    driver.g.saveQuiet();
    expect(store.read(0)!.papa!.n.cash).toBe(10);
    expect(driver.until((game) => game.sceneId === 'k-room', 100), driver.report).toBe(true);
    expect(store.read(0)!.papa!.n.cash).toBe(5);
    expect(store.read(0)!.papa!.bits).toContain('harpal:left');
  });

  it('keeps room behind Papa when the gate title gives way to the walk to Deepo', () => {
    const save = newCampaign();
    Object.assign(save.papa!, { ch: 7, beat: 0 });
    const { g } = new PapaBot(save);
    onTestFinished(() => g.col.dispose());
    g.step(neutralInput());
    expect(g.panel?.kind).toBe('card');
    for (let i = 0; i < 110; i++) g.step(neutralInput());
    expect(g.panel).toBeNull();
    const start = { ...g.player.pos };
    for (let i = 0; i < 16; i++) {
      expect(g.camera.view(1).dist).toBeGreaterThan(120);
      g.step(makeInput(0, 1));
    }
    expect(Math.hypot(g.player.pos.x - start.x, g.player.pos.z - start.z)).toBeGreaterThan(60);
  });

  it('keeps Deepo’s first answer available if the conversation is interrupted', () => {
    const { bot, s, g, store } = at(7, 'settle', ['read-book']);
    expect(bot.until(() => !!g.dialogue.line?.text.includes('You found it.'), 400), bot.report).toBe(true);
    g.saveQuiet();
    expect(store.read(0)!.papa!.bits).not.toContain('settled:canal');
    expect(bot.until(() => s.has('settled:canal'), 100), bot.report).toBe(true);
    expect(store.read(0)!.papa!.bits).toContain('settled:canal');
  });

  it('keeps Papa’s answer available until he finishes speaking', () => {
    const { bot, s, g, store } = at(8, 'ask');
    expect(bot.until(() => !!g.dialogue.line?.text.startsWith('Your aunt did'), 350), bot.report).toBe(true);
    g.saveQuiet();
    expect(store.read(0)!.papa!.bits).not.toContain('ask:gate');
    expect(bot.until(() => s.has('ask:gate'), 100), bot.report).toBe(true);
    expect(store.read(0)!.papa!.bits).toContain('ask:gate');
  });
});
