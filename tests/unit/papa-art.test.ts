import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { newSave } from '@gameplay/inventory/save';
import { SCENES } from '@world/scenes';
import { SceneBuilder } from '@world/scenes/builder';
import { init } from './harness';
import { BRIDGE, bridgeLocal, canalAgrees, onBridge } from '../../packages/papa-art/layout.js';
import { growTree, type TreeSpecies } from '../../packages/papa-art/trees.js';
import { bridge } from '../../packages/papa-art/bridge.js';
import { lantern } from '../../packages/papa-art/light.js';

beforeAll(init);
const species: TreeSpecies[] = ['tahli','neem','kikar','safeda','bohr','kachnar','khajoor','plane'];
describe('opt-in Karwal authored art', () => {
  it('checks the canal against the actual field and rejects a changed heightfield', () => {
    const field = SCENES.field(newSave());
    expect(canalAgrees(field)).toBe(true);
    expect(canalAgrees({ height: () => 0 })).toBe(false);
    expect(bridgeLocal(BRIDGE.x, BRIDGE.z)).toEqual([0, 0]);
    expect(onBridge(BRIDGE.x, BRIDGE.deck(.5), BRIDGE.z)).toBe(true);
    expect(onBridge(BRIDGE.x + 1000, 0, BRIDGE.z)).toBe(false);
  });
  it.each(species)('builds deterministic finite %s meshes and a cheaper far geometry', (kind) => {
    const near = growTree(kind, 7), same = growTree(kind, 7), far = growTree(kind, 7, true);
    try {
      expect(near.index!.count).toBeGreaterThan(far.index!.count);
      expect(Array.from(near.attributes.position.array)).toEqual(Array.from(same.attributes.position.array));
      for (const geometry of [near, far]) {
        for (const attribute of Object.values(geometry.attributes)) expect(Array.from(attribute.array).every(Number.isFinite)).toBe(true);
        expect(Math.max(...Array.from(geometry.index!.array))).toBeLessThan(geometry.attributes.position.count);
      }
    } finally { near.dispose(); same.dispose(); far.dispose(); }
  });
  it('places decorative bridge on the existing deck and cleans up without owning shared texture', () => {
    const scene = new THREE.Scene(), texture = new THREE.Texture();
    let sharedDisposed = false, geometryDisposed = false;
    texture.addEventListener('dispose', () => { sharedDisposed = true; });
    const span = bridge(scene, { brick: texture });
    span.mesh.geometry.addEventListener('dispose', () => { geometryDisposed = true; });
    expect(scene.children).toContain(span.mesh);
    expect(span.mesh.position.toArray()).toEqual([BRIDGE.x, 0, BRIDGE.z]);
    expect(span.mesh.rotation.y).toBe(BRIDGE.yaw);
    expect(Array.from(span.mesh.geometry.attributes.position.array).every(Number.isFinite)).toBe(true);
    span.dispose();
    expect(scene.children).not.toContain(span.mesh);
    expect(geometryDisposed).toBe(true);
    expect(sharedDisposed).toBe(false);
    texture.dispose();
  });
  it('reapplies festival light only after engine resets and restores its own changes', () => {
    const light = new THREE.PointLight(0x123456, 2, 1200), small = new THREE.PointLight(0xffffff, 3, 100);
    light.position.y = 250;
    const frames: (() => void)[] = [];
    const dispose = lantern({ lights: { lights: [light, small] } }, frames, 9);
    frames[0](); expect(light.intensity).toBe(18); expect(small.intensity).toBe(3);
    frames[0](); expect(light.intensity).toBe(18);
    light.intensity = 4; frames[0](); expect(light.intensity).toBe(36);
    dispose(); expect(light.intensity).toBe(4); expect(light.color.getHex()).toBe(0x123456); expect(frames).toHaveLength(0);
  });
});

describe('parked cars', () => {
  it('are closed shells: every panel faces outward, so nobody sees through one', () => {
    const cars = [...SCENES['k-cab']!(newSave()).repeats!].filter(([k]) => k.startsWith('car')); expect(cars.length).toBeGreaterThan(3);
    for (const [key, { make }] of cars) {
      const b = new SceneBuilder(1); make(b); let tris = 0, wrong = 0;
      for (const m of b.build('car', '', {} as never, false).batches) for (let i = 0; i < m.idx.length; i += 3) {
        const [p, q, r] = [0, 1, 2].map((k) => m.idx[i + k]! * 3).map((o) => [m.pos[o]!, m.pos[o + 1]!, m.pos[o + 2]!, m.nrm[o]!, m.nrm[o + 1]!, m.nrm[o + 2]!]), u = [0, 1, 2].map((k) => q![k]! - p![k]!), v = [0, 1, 2].map((k) => r![k]! - p![k]!), n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
        if (Math.hypot(...n) < 1e-3) continue; tris++; if (n.reduce((a, x, k) => a + x * (p![k + 3]! + q![k + 3]! + r![k + 3]!), 0) <= 0) wrong++;
      }
      expect(tris, key).toBeGreaterThan(600); expect(wrong / tris, `${key} ${wrong}/${tris}`).toBeLessThan(0.01);
    }
  });
});
