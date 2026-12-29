import { describe, expect, it, vi } from 'vitest';
import * as T from 'three';
import { HUMANOID } from '@engine/animation/skeleton';
import { HUMAN } from '@engine/animation/library/humanoid';
import { bonePoint, newPose } from '@engine/animation/pose';
import { sampleClip } from '@engine/animation/clip';
import { Rng } from '@engine/core/rng';
import { fairWheel } from '@engine/rendering/mela';
import { lightBonfire } from '@engine/rendering/lohri';
import { M, WAYS } from '@world/karwal/geo';
import { dhurries, paving } from '@world/karwal/lane-details';
import { front } from '@world/papa/fronts';
import { ringside } from '@world/papa/pandal';
import { SceneBuilder } from '@world/scenes/builder';
import { DAY } from '@world/scenes/village';
import { winterAir } from '../../packages/papa-art/air.js';

describe('people in the lanes', () => {
  it.each(['sitWarm', 'sitGround'])('keeps knees and feet clear of the earth throughout %s', name => {
    for (const time of [0, 22, 45, 68, 89]) {
      const p = sampleClip(HUMAN[name], time, newPose(HUMANOID));
      const joint = (n: string) => bonePoint(HUMANOID, p, HUMANOID.index[n], { x: 0, y: 0, z: 0 });
      for (const side of ['L', 'R']) {
        const knee = joint('shin' + side), ankle = joint('foot' + side), toe = joint('toe' + side);
        expect(knee.y).toBeGreaterThan(.1);
        expect(Math.abs(knee.x)).toBeGreaterThan(.3);
        expect(Math.abs(ankle.x)).toBeLessThan(.1);
        for (const pt of [ankle, toe]) {
          expect(pt.y).toBeGreaterThan(.045);
          expect(pt.y).toBeLessThan(.16);
          expect(pt.z).toBeGreaterThan(.3);
        }
      }
    }
  });

  it('drapes the three dhurries over a slope without changing the collision map', () => {
    const b = new SceneBuilder();
    b.heightAt = (x, z) => x * .05 + z * .03;
    dhurries(b, { x: -1296, z: 4572 });
    const scene = b.build('k-lohri', '', DAY, false);
    expect(scene.solids).toHaveLength(0);
    const cloth = scene.batches.find(batch => batch.mat === 'cloth')!;
    for (let i = 0; i < cloth.pos.length; i += 3) {
      const height = cloth.pos[i + 1] - scene.height(cloth.pos[i], cloth.pos[i + 2]);
      expect(height).toBeGreaterThan(.3);
      expect(height).toBeLessThan(.8);
    }
  });

  it('matches the present road crown, the older flat road and both canal banks', () => {
    const now = paving(true), then = paving(false);
    const centre = (name: string): [number, number] => {
      const [e, n] = WAYS[name].pts[0];
      return [e * M, -n * M];
    };
    expect(now(...centre('main-road'))).toBeCloseTo(4.4);
    expect(then(...centre('main-road'))).toBeCloseTo(1.6);
    expect(now(...centre('inner-galli'))).toBeCloseTo(4.2);
    for (const lift of [now, then]) {
      for (const bank of ['canal-lane', 'canal-road']) expect(lift(...centre(bank))).toBeCloseTo(1.6);
      expect(lift(-1300 * M, -1300 * M)).toBe(0);
    }
  });
});

describe('winter light', () => {
  it.each([.2, .8])('fits two shops and a doorway on their own frontage (roll %s)', roll => {
    const b = new SceneBuilder(), rng = new Rng();
    vi.spyOn(rng, 'next').mockReturnValue(roll);
    front(b, { x: 0, z: 0, nx: 0, nz: 1, length: 540 }, 2, 'shops', '#abbacc', rng);
    const wall = b.build('block', '', DAY, false).batches.find(batch => batch.mat === 'front')!;
    const edges: number[] = [];
    for (let i = 0; i < wall.pos.length; i += 3) {
      if (wall.pos[i + 1] === 5) edges.push(wall.pos[i]);
    }
    expect(edges).toHaveLength(6);
    expect(Math.max(...edges.map(Math.abs))).toBeLessThan(270);
    expect(edges[1] - edges[0]).toBeCloseTo(roll < .5 ? 58 : 206);
  });

  it.each([true, false])('stills the river and hides snow for reduced motion, then releases all three layers (high = %s)', high => {
    const scene = new T.Scene(), b = new SceneBuilder();
    b.halo(1, 2, 3, 89, '#ffbc63', .4);
    const game = { scene: b.build('k-cab', '', DAY, false), sceneId: 'k-cab', camera: { calm: false }, player: { pos: { x: 0, y: 0, z: 0 } } };
    const layer = winterAir(scene, game, high);
    const snow = scene.getObjectByName('New York | river snow')!;
    const river = scene.getObjectByName('New York | west bank') as T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
    const release = vi.fn();
    expect(scene.children).toHaveLength(3);
    for (const m of scene.children as T.Mesh<T.BufferGeometry, T.ShaderMaterial>[]) {
      m.geometry.addEventListener('dispose', release);
      m.material.addEventListener('dispose', release);
    }
    layer.update(1); layer.update(4);
    expect(snow.visible).toBe(true);
    expect(river.material.uniforms.clock.value).toBe(3);
    game.camera.calm = true;
    layer.update(5);
    expect(snow.visible).toBe(false);
    expect(river.material.uniforms.clock.value).toBe(0);
    layer.dispose();
    expect(scene.children).toHaveLength(0);
    expect(release).toHaveBeenCalledTimes(6);
  });

  it('gives the ringside streamers a texture footprint on every triangle', () => {
    const builder = new SceneBuilder();
    ringside(builder);
    const { idx, uv } = builder.batch('cloth');
    expect(idx.length).toBeGreaterThan(0);
    expect(uv.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 2, b = idx[i + 1] * 2, c = idx[i + 2] * 2;
      const area = (uv[b] - uv[a]) * (uv[c + 1] - uv[a + 1]) - (uv[c] - uv[a]) * (uv[b + 1] - uv[a + 1]);
      expect(Math.abs(area)).toBeGreaterThan(0);
    }
  });

  it('keeps the cradles upright and stops the jhula in reduced motion', () => {
    const scene = new T.Scene(), camera = { calm: false };
    const wheel = fairWheel(scene, { piece(_key, make) {
      const b = new SceneBuilder();
      make(b);
      const data = b.build('wheel', '', DAY, false);
      expect(data.batches).toHaveLength(1);
      expect(data.batches[0].pos.every(Number.isFinite)).toBe(true);
      return new T.Group();
    } }, { x: 0, y: 128, z: 0 }, camera);
    const hub = scene.children[0], rest = hub.rotation.z;
    expect(hub.children).toHaveLength(4);
    for (const time of [1, 4, 6, 10, 14, 17]) {
      wheel.update(time);
      expect(hub.rotation.z).not.toBe(rest);
      for (const seat of hub.children) {
        expect(Math.abs(hub.rotation.z + seat.rotation.z)).toBeLessThan(.05);
        expect(seat.getWorldPosition(new T.Vector3()).y).toBeGreaterThan(33);
      }
    }
    camera.calm = true;
    wheel.update(21); wheel.update(24);
    expect(hub.rotation.z).toBe(rest);
    wheel.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('releases the fire, glow and sparks without disposing the shared firewood', () => {
    const logs = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial());
    const fire = lightBonfire(new T.Group().add(logs)), release = vi.fn(), cached = vi.fn();
    logs.geometry.addEventListener('dispose', cached);
    logs.material.addEventListener('dispose', cached);
    for (const o of fire.root.children) {
      if (!(o instanceof T.Mesh || o instanceof T.Points)) continue;
      o.geometry.addEventListener('dispose', release);
      o.material.addEventListener('dispose', release);
    }
    fire.update(null, 1.5);
    fire.dispose();
    expect(release).toHaveBeenCalledTimes(6);
    expect(cached).not.toHaveBeenCalled();
  });
});
