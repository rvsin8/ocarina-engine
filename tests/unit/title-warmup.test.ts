import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Assets, type Model } from '@engine/rendering/assets';
import { FOLIAGE } from '@engine/rendering/foliage';
import { QUALITY } from '@engine/rendering/quality';
import { WorldRenderer } from '@engine/rendering/world-renderer';
import { ActorViews } from '@engine/rendering/views';
import { Game } from '@gameplay/game';
import { neutralInput } from '@engine/input/input';
import { newCampaign, newSave } from '@gameplay/inventory/save';
import { SCENES } from '@world/scenes';

const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const makeGame = () => new Game(SCENES, newSave());
const empty = (): Model => ({ scene: new THREE.Group(), height: 1.7, extras: {} });

/** Exercise real scene creation, request routing, readiness and draw submission
 * without a browser/GPU. Models and draw calls are deliberately stubbed; this is
 * not visual or frame-time evidence. */
function harness(requiredStatic: Set<string>) {
  const requests = new Set<string>();
  const cache = new Map<string, Promise<Model>>();
  const waiting = new Map<string, { resolve: (m: Model) => void; reject: (e: Error) => void }>();
  const assets = {
    model(id: string) {
      const prior = cache.get(id); if (prior) return prior;
      requests.add(id);
      const p = requiredStatic.has(id) ? Promise.resolve(empty()) : new Promise<Model>((resolve, reject) => { waiting.set(id, { resolve, reject }); });
      cache.set(id, p);
      return p;
    },
    texture: () => new THREE.Texture(),
    instance: () => ({ root: new THREE.Group(), mats: [] }),
  };
  let drawn = 0;
  const gl = {
    shadowMap: { enabled: false, type: THREE.PCFShadowMap },
    info: { autoReset: true, reset() {}, render: { calls: 0, triangles: 0 } },
    render() { drawn++; },
  };
  const world = new WorldRenderer(gl as unknown as THREE.WebGLRenderer, new THREE.Scene(), new THREE.PerspectiveCamera(), assets as unknown as Assets, QUALITY.probe);
  return { world, requests, waiting, drawn: () => drawn };
}

const staticIds = (g: Game) => new Set([...g.scene.instances.keys()].filter(k => !FOLIAGE.has(k)).map(k => 'prop/' + k));
const frame = (h: ReturnType<typeof harness>, game: Game, menu: boolean) => h.world.render(game, 1, 1 / 60, {x: 0, y: 0}, menu);
const drawMenu = async (h: ReturnType<typeof harness>, game: Game) => {
  frame(h, game, true); await settle();
  for (let n = 0; n < 3; n++) frame(h, game, true);
};

describe('title and slot critical path', () => {
  it('draws the actual static village before requesting the cast, then retains the same demo when moving to slots', async () => {
    await RAPIER.init();
    const game = makeGame(), requiredStatic = staticIds(game), h = harness(requiredStatic);
    frame(h, game, true);
    expect(h.requests).toEqual(requiredStatic); expect(h.drawn()).toBe(0); expect(h.world.warmup.phase).toBe('assets');
    await settle();
    for (let n = 0; n < 3; n++) frame(h, game, true);
    expect(h.drawn()).toBe(3); expect(h.world.ready).toBe(true); expect(h.requests).toEqual(requiredStatic);
    // Menu / slot cameras are presentation choices, not a new simulation.
    h.world.view = () => ({eye: {x: 150,y: 66,z: -300}, at: {x: 0,y: 30,z: 0}, fov: 34, roll: 0});
    frame(h, game, true);
    expect(h.world.ready).toBe(true);
    expect([...h.requests].some(id => id.startsWith('cast/'))).toBe(true);
    expect(h.drawn()).toBe(4);
    h.world.dispose();
  }, 30_000);

  it('a new playable journey still requires every actor and prop, and fails rather than opening with a required missing actor', async () => {
    await RAPIER.init();
    const game = makeGame(), requiredStatic = staticIds(game), h = harness(requiredStatic);
    const actorIds = new Set<string>();
    const audit = new ActorViews({ model: (id: string) => { actorIds.add(id); return Promise.resolve(empty()); } } as never, null as never, null as never, new THREE.Group());
    await audit.preload(game.actors.all() as never, game.save.hero);
    frame(h, game, false); await settle();
    expect(h.requests).toEqual(new Set([...requiredStatic, ...actorIds]));
    expect(h.world.ready).toBe(false); expect(h.world.warmup.phase).toBe('assets');
    expect(h.drawn()).toBe(0);
    h.waiting.get('cast/' + game.save.hero)!.reject(new Error('required hero missing'));
    await settle(); frame(h, game, false);
    expect(h.world.warmup.phase).toBe('failed'); expect(h.world.warmup.error).toContain('required hero missing'); expect(h.drawn()).toBe(0);
    h.world.dispose();
  }, 30_000);

  it('waits for the crowd created by the first tick before revealing the mela', async () => {
    await RAPIER.init();
    const save = newCampaign();
    save.scene = 'k-mela'; save.spawn = 'fair';
    save.papa!.ch = 4; save.papa!.beat = 1;
    const game = new Game(SCENES, save), h = harness(staticIds(game));
    try {
      frame(h, game, false);
      for (const request of h.waiting.values()) request.resolve(empty());
      await settle();
      expect(h.world.canStep).toBe(true);
      expect(h.world.ready).toBe(false);
      expect(h.waiting.has('cast/pehlwan')).toBe(false);
      game.step(neutralInput()); frame(h, game, false);
      expect(h.waiting.has('cast/pehlwan')).toBe(true);
      expect(h.world.canStep).toBe(false);
      expect(h.world.ready).toBe(false);
      expect(h.drawn()).toBe(0);
      h.waiting.get('cast/pehlwan')!.reject(new Error('Bittu is missing'));
      await settle(); frame(h, game, false);
      expect(h.world.warmup.error).toContain('Bittu is missing');
    } finally {
      h.world.dispose();
    }
  }, 30_000);

  it('a retired playable request cannot fail a replacement title and a fresh retry can ready its static scene', async () => {
    await RAPIER.init();
    const play = makeGame(), requiredStatic = staticIds(play), h = harness(requiredStatic);
    frame(h, play, false); await settle();
    expect(h.world.warmup.phase).toBe('assets');
    const title = makeGame();
    frame(h, title, true); await settle();
    // An old required actor rejects before the replacement title needs actors.
    h.waiting.get('cast/' + play.save.hero)!.reject(new Error('retired actor'));
    await settle();
    for (let n = 0; n < 3; n++) frame(h, title, true);
    expect(h.world.ready).toBe(true); expect(h.world.warmup.error).toBe('');
    h.world.dispose();
    // Retry is a page reload: new asset cache, no stale failure or generation.
    const retry = harness(requiredStatic); await drawMenu(retry, title);
    expect(retry.requests).toEqual(requiredStatic); expect(retry.world.ready).toBe(true); expect(retry.drawn()).toBe(3);
    retry.world.dispose();
  }, 30_000);
});
