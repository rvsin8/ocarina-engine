import { front } from '@world/papa/fronts';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import * as T from 'three';
import { packCoarse, readCoarse } from '@engine/rendering/coarse';
import { karwalView } from '@engine/rendering/karwal-views';
import { Atmosphere } from '@engine/rendering/environment';
import { MaterialLib, batchMeshes } from '@engine/rendering/world-mesh';
import { SceneBuilder } from '@world/scenes/builder';
import { DAY } from '@world/scenes/village';
import { gatePanels } from '@world/karwal/props';
import { detail } from '../../packages/papa-art/detail.js';
import { mountKarwal } from '../../packages/papa-art/karwal.js';

describe('painted lanes', () => {
  it('identifies masonry, cutaways and silt before any texture has loaded', () => {
    const lib = new MaterialLib({ texture: () => new T.Texture() } as never);
    const b = new SceneBuilder(), scene = new T.Scene(), group = new T.Group();
    for (const mat of ['plaster', 'brick', 'dirt', 'paint'] as const) b.box(0, 0, 0, 30, 30, 30, { mat });
    const data = b.build('k-return', '', DAY, false);
    group.add(...batchMeshes(data.batches, lib));
    scene.add(group);
    const world = { scene, world: { group }, views: { live: new Map(), group: new T.Group() } };
    const plaster = lib.get('plaster'), original = plaster.customProgramCacheKey();
    expect(plaster.map!.image).toBeNull();
    const layer = mountKarwal(world as never, { scene: data, sceneId: data.id } as never, 'low', { brick: new T.Texture() });
    try {
      expect(plaster.customProgramCacheKey()).toContain('karwal-plaster');
      expect(plaster.customProgramCacheKey()).toContain('karwal-cutaway');
      expect(lib.get('brick').customProgramCacheKey()).toContain('karwal-brick');
      expect(lib.get('paint').customProgramCacheKey()).toContain('karwal-cutaway');
      expect(lib.get('dirt').customProgramCacheKey()).toContain('karwal-silt');
    } finally {
      layer.dispose();
    }
    expect(plaster.customProgramCacheKey()).toBe(original);
    expect(scene.children).toEqual([group]);
  });

  it('fits distinct gate designs in the original geometry budget with no change to collision or random draws', () => {
    const designs = new Set<string>();
    for (let plot = 0; plot < 4; plot++) {
      const b = new SceneBuilder(47);
      gatePanels(b, 0, 0, 46, 74, plot);
      const s = b.build('lane', '', DAY, false);
      expect(b.rng.next()).toBe(new SceneBuilder(47).rng.next());
      expect(s.solids).toHaveLength(0);
      expect(s.batches).toHaveLength(1);
      const g = s.batches[0]!;
      expect(g.mat).toBe('paint');
      expect(g.idx.length / 3).toBeLessThanOrEqual(48);
      expect(g.pos.every((v, i) => [Math.abs(v) < 23, v > 0 && v < 74, v > 0 && v < 2][i % 3])).toBe(true);
      for (let i = 0; i < g.idx.length; i += 3) {
        const [a, b, c] = g.idx.slice(i, i + 3).map(q => q * 3);
        const dx = (q: number) => g.pos[q] - g.pos[a], dy = (q: number) => g.pos[q + 1] - g.pos[a + 1];
        expect(dx(b) * dy(c) - dx(c) * dy(b)).toBeGreaterThan(0);
      }
      designs.add(JSON.stringify(g.pos));
    }
    expect(designs.size).toBe(4);
  });
});

describe('scene and actor lifetimes', () => {
  it('returns the entire reflection target and shadow map to the renderer, once each', () => {
    const env = new T.WebGLCubeRenderTarget(10), shadow = new T.WebGLRenderTarget(10, 10);
    const returned = vi.spyOn(env, 'dispose'), freed = vi.spyOn(shadow, 'dispose');
    const fromScene = vi.spyOn(T.PMREMGenerator.prototype, 'fromScene').mockReturnValue(env);
    try {
      const sky = new Atmosphere(DAY, {} as never, { size: 10, radius: 420 }), scene = new T.Scene();
      sky.attach(scene);
      sky.sun.shadow.map = shadow;
      expect(scene.environment).toBe(env.texture);
      sky.dispose(scene);
      expect(scene.environment).toBeNull();
      expect(scene.fog).toBeNull();
      expect(returned).toHaveBeenCalledTimes(1);
      expect(freed).toHaveBeenCalledTimes(1);
    } finally {
      fromScene.mockRestore();
    }
  });

  it('frees each car’s tail lights and headlight beam without disposing cached body parts', () => {
    const shared = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
    const piece = () => new T.Group().add(shared.clone());
    const car = karwalView('car', { tint: '#7a3030' }, piece)!;
    const owned = new Set<T.BufferGeometry | T.Material>();
    car.root.traverse(o => {
      if (!(o instanceof T.Mesh) || o.geometry === shared.geometry) return;
      owned.add(o.geometry);
      owned.add(o.material);
    });
    const release = vi.fn(), cached = vi.fn();
    for (const item of owned) item.addEventListener('dispose', release);
    shared.geometry.addEventListener('dispose', cached);
    shared.material.addEventListener('dispose', cached);
    expect(owned.size).toBe(5);
    car.dispose!();
    expect(release).toHaveBeenCalledTimes(owned.size);
    expect(cached).not.toHaveBeenCalled();
  });

  it('picks up a late model immediately and releases its draw hooks when replaced at equal cast size', () => {
    const group = new T.Group(), root = new T.Group(), camera = new T.PerspectiveCamera();
    const frames: ((c: T.Camera) => void)[] = [];
    const world = { world: { group: new T.Group() }, views: { group }, gl: { getDrawingBufferSize: (v: T.Vector2) => v.set(640, 360) } };
    const draw = () => frames.forEach(f => f(camera)), undo = vi.fn(), dress = vi.fn(() => undo);
    const layer = detail(world, { frames, dress, high: false });
    group.add(root);
    draw(); draw();
    const first = new T.SkinnedMesh(new T.BoxGeometry()), second = new T.SkinnedMesh(new T.BoxGeometry());
    const initial = first.onBeforeRender;
    root.add(first);
    draw();
    expect(dress).toHaveBeenCalledTimes(1);
    expect(first.onBeforeRender).not.toBe(initial);
    group.remove(root);
    group.add(new T.Group().add(second));
    draw();
    expect(dress).toHaveBeenCalledTimes(2);
    expect(undo).toHaveBeenCalledTimes(1);
    expect(first.onBeforeRender).toBe(initial);
    layer.dispose();
    expect(second.onBeforeRender).toBe(initial);
    expect(undo).toHaveBeenCalledTimes(2);
  });
});

describe('optional coarse model files', () => {
  const stock = new T.Uint16BufferAttribute([0, 1, 2, 2, 3, 0], 1);
  const packed = packCoarse({
    index: new T.Uint16BufferAttribute([0, 1, 2, 2, 3, 0, 0, 1, 2], 1),
    levels: [{ start: 0, count: 6 }, { start: 6, count: 3 }],
  }, 4, () => new Uint8Array([1, 2, 3]));
  const decode = (bytes: Uint8Array, decodeIndexBuffer: (target: Uint8Array) => void) =>
    readCoarse(bytes, stock, 4, { ready: Promise.resolve(), decodeIndexBuffer });

  it('rejects truncated directories, broken lengths and impossible counts before allocating or decoding', () => {
    const codec = vi.fn();
    for (let i = 0; i < packed.length; i++) expect(decode(packed.subarray(0, i), codec)).toBeNull();
    for (const n of [0, 2, 6, 0xffffffff]) {
      const bytes = packed.slice();
      new DataView(bytes.buffer).setUint32(16, n, true);
      expect(decode(bytes, codec)).toBeNull();
    }
    expect(codec).not.toHaveBeenCalled();
  });

  it('keeps the stock geometry if decoding fails or emits an index outside the model', () => {
    expect(decode(packed, () => { throw new Error('decode failed'); })).toBeNull();
    expect(decode(packed, t => new Uint32Array(t.buffer).set([1, 2, 4]))).toBeNull();
    const kit = decode(packed, t => new Uint32Array(t.buffer).set([0, 1, 2]));
    expect(kit?.stock).toBe(stock);
    expect(Array.from(kit!.index.array)).toEqual([...stock.array, 0, 1, 2]);
  });
});

describe('shader portability', () => {
  it('keeps literal smoothstep edges in ascending order, including negative thresholds', () => {
    // GLSL leaves the result undefined for edge0 >= edge1. A falling ramp is 1 - smoothstep(low, high, x).
    const invalid: string[] = [];
    let ramps = 0;
    for (const folder of ['packages/engine/rendering', 'packages/papa-art']) {
      for (const file of readdirSync(folder).filter(f => /\.[jt]s$/.test(f))) {
        const source = readFileSync(`${folder}/${file}`, 'utf8');
        for (const [match, a, b] of source.matchAll(/\bsmoothstep\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g)) {
          ramps++;
          if (!(Number(a) < Number(b))) invalid.push(`${file} ${match}`);
        }
      }
    }
    expect(ramps).toBeGreaterThan(100);
    expect(invalid).toEqual([]);
  });
});

describe('New York storefronts', () => {
  it('keeps signs and awnings on their own building with the door at either end', () => {
    const length = 615;
    for (let seed = 1; seed <= 24; seed++) {
      const b = new SceneBuilder(seed);
      front(b, { x: 0, z: 0, nx: 0, nz: 1, length }, 2, 'shops', '#888888', b.rng);
      const scene = b.build('k-cab', '', DAY, false);
      for (const batch of scene.batches) {
        if (batch.mat !== 'front' && batch.mat !== 'cloth') continue;
        const ground = batch.pos.filter((_, i) => i % 3 === 0 && batch.pos[i + 1] < 118);
        expect(Math.max(...ground.map(Math.abs))).toBeLessThanOrEqual(length / 2);
      }
    }
  });
});
