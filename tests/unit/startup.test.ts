import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import { SceneBuilder } from '@world/scenes/builder';
import { WorldMesh } from '@engine/rendering/world-mesh';
import { Assets, type Model } from '@engine/rendering/assets';
import { SceneWarmup } from '@engine/rendering/warmup';
import { AutoQuality, QUALITY, type QualityId } from '@engine/rendering/quality';
import { Atmosphere } from '@engine/rendering/environment';
import { ActorViews } from '@engine/rendering/views';
import { FOLIAGE } from '@engine/rendering/foliage';
import { DAY } from '@world/scenes/village';
import { SCENES } from '@world/scenes';
import { Game } from '@gameplay/game';
import { newSave } from '@gameplay/inventory/save';
import RAPIER from '@dimforge/rapier3d-compat';

const deferred = () => {
  let resolve!: () => void, reject!: (e: Error) => void;
  const p = new Promise<void>((a, b) => { resolve = a; reject = b; });
  return { p, resolve, reject };
};
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

describe('scene warmup', () => {
  it('does not pass a scene before model load and three sufficiently prepared frames', async () => {
    const a = deferred(), gate = new SceneWarmup();
    gate.begin([a.p]); gate.drawn(0); expect(gate.phase).toBe('assets');
    a.resolve(); await flush(); expect(gate.phase).toBe('frames');
    gate.drawn(12); gate.drawn(0); gate.drawn(0); expect(gate.phase).toBe('frames');
    gate.drawn(5); expect(gate.phase).toBe('ready');
  });
  it('turns a required model rejection into an actionable failure, not indefinite loading', async () => {
    const a = deferred(), gate = new SceneWarmup();
    gate.begin([a.p]); a.reject(new Error('prop/bridge failed')); await flush();
    expect(gate.phase).toBe('failed'); expect(gate.error).toContain('prop/bridge failed');
    gate.drawn(0); expect(gate.phase).toBe('failed');
  });
  it('rejects stale callbacks from replaced quality/scene builds', async () => {
    const first = deferred(), next = deferred(), gate = new SceneWarmup();
    gate.begin([first.p]); gate.begin([next.p]); first.resolve(); await flush();
    expect(gate.phase).toBe('assets');
    next.resolve(); await flush(); gate.drawn(0); gate.drawn(0); expect(gate.phase).toBe('frames');
    gate.drawn(0); expect(gate.phase).toBe('ready');
    const stale = deferred(), replacement = deferred();
    gate.begin([stale.p]); gate.begin([replacement.p]); stale.reject(new Error('old error')); await flush();
    expect(gate.phase).toBe('assets');
    replacement.resolve(); await flush(); expect(gate.phase).toBe('frames');
  });
  it('has separate model and rendered-frame deadlines and refuses late results', async () => {
    let now = 0;
    const gate = new SceneWarmup(90, 30, () => now), a = deferred();
    gate.begin([a.p]); now = 90; expect(gate.poll()).toBe('failed'); expect(gate.error).toContain('models');
    a.resolve(); await flush(); expect(gate.phase).toBe('failed');
    gate.begin([Promise.resolve()]); await flush(); expect(gate.phase).toBe('frames');
    now += 30; gate.drawn(0); expect(gate.phase).toBe('failed'); expect(gate.error).toContain('rendered frames');
  });
});

describe('scene asset failures and retirement', () => {
  it('names a failed required model and counts the cached request only once', async () => {
    const assets = new Assets();
    (assets as unknown as { gltf: { loadAsync: () => Promise<never> } }).gltf = { loadAsync: () => Promise.reject(new Error('network failed')) };
    const a = assets.model('prop/bridge'), b = assets.model('prop/bridge');
    expect(a).toBe(b);
    await expect(a).rejects.toThrow('Model prop/bridge: network failed');
    expect(assets.pending).toBe(1); expect(assets.loaded).toBe(1); expect(assets.failed).toEqual(['prop/bridge']);
  });
  it('does not add late prop geometry to a disposed world', async () => {
    let resolve!: (m: Model) => void;
    const asset = { model: () => new Promise<Model>(r => { resolve = r; }) };
    const b = new SceneBuilder(); b.place('lantern', 0, 0, 0, 0, 1);
    const w = new WorldMesh(b.build('test', 'test', DAY, false), asset as never, null as never, null as never, { far: 500, trees: 700 });
    w.dispose();
    const scene = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()); scene.add(mesh);
    resolve({ scene, height: 1, extras: {} }); await w.ready;
    expect(w.group.children).toHaveLength(0);
    mesh.geometry.dispose(); mesh.material.dispose();
  });
});

describe('automatic startup graphics', () => {
  it('can create the low/probe sky without a GPU reflection generator', () => {
    // If PMREM is accidentally restored here, the dummy renderer immediately throws.
    for (const q of [QUALITY.probe, QUALITY.low]) {
      const sky = new Atmosphere(DAY, {} as THREE.WebGLRenderer, { size: q.shadow, radius: q.shadowRadius }, q.post);
      const world = new THREE.Scene(); sky.attach(world);
      expect(world.environment).toBeNull(); expect(world.fog).toBeDefined(); expect(sky.dome).toBeDefined(); sky.dispose(world);
    }
  });
  it('earns higher presets only after sustained frames, then caps failed promotions', () => {
    const a = new AutoQuality();
    let q: QualityId = 'low';
    for (let i = 0; i < 290; i++) expect(a.sample(q, 1 / 60)).toBeNull();
    for (let i = 0; i < 20; i++) q = a.sample(q, 1 / 60) ?? q;
    expect(q).toBe('medium'); 
    for (let i = 0; i < 200; i++) q = a.sample(q, 1 / 20) ?? q;
    expect(q).toBe('low');
    for (let i = 0; i < 1000; i++) expect(a.sample(q, 1 / 60)).toBeNull();
    a.reset();
    for (let i = 0; i < 250; i++) expect(a.sample(q, 1 / 60)).toBeNull();
    expect(a.sample(q, 5)).toBeNull(); // suspended tab doesn't force promotion or downgrade
    for (let i = 0; i < 250; i++) expect(a.sample(q, 1 / 60)).toBeNull();
  });
});

describe('required startup files', () => {
  beforeAll(async () => { await RAPIER.init(); });
  it.each([false, true])('has every requested actor and static prop model across scenes (won = %s)', async won => {
    for (const scene of Object.keys(SCENES)) {
      const save = newSave(); save.scene = scene; save.spawn = 'start'; save.won = won;
      const g = new Game(SCENES, save);
      try {
        const ids = new Set<string>();
        const fake = { model: (id: string) => { ids.add(id); return Promise.resolve({}); } };
        const views = new ActorViews(fake as never, null as never, null as never, new THREE.Group());
        await views.preload(g.actors.all() as never, g.save.hero);
        for (const id of g.scene.instances.keys()) if (!FOLIAGE.has(id)) ids.add('prop/' + id);
        expect([...ids].filter(id => !existsSync(`apps/web/public/models/${id}.glb`)), scene).toEqual([]);
      } finally {
        g.col.dispose();
      }
    }
  }, 60_000);
});
