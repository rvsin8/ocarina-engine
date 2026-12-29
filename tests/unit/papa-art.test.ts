import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { MEMORIES } from '@web/lib/memories';
import { SHOTS } from '@world/papa/ch7';
import { canalBeam } from '@engine/rendering/canal-beam';
import { BANK, RIVER } from '@world/papa/city';
import { waterfront } from '@world/papa/waterfront';
import { SceneBuilder } from '@world/scenes/builder';
import { groundEdges } from '@world/karwal/grounding';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { newSave } from '@gameplay/inventory/save';
import { SCENES } from '@world/scenes';
import { init } from './harness';
import { BRIDGE, bridgeLocal, canalAgrees, onBridge } from '../../packages/papa-art/layout.js';
import { growTree, type TreeSpecies } from '../../packages/papa-art/trees.js';
import { bridge } from '../../packages/papa-art/bridge.js';
import { litterRelief } from '../../packages/papa-art/ground.js';
import { coatWeights } from '../../packages/papa-art/spectators.js';
import { lantern } from '../../packages/papa-art/light.js';
import { contactShade } from '../../packages/papa-art/fields.js';

beforeAll(init);
const species: TreeSpecies[] = ['tahli','neem','kikar','safeda','bohr','kachnar','khajoor','plane'];
describe('opt-in Karwal authored art', () => {
  it('dyes a ringside sweater without colouring skin, hair, turbans, eyes or hems', () => {
    const mesh = new THREE.BufferGeometry();
    // Several regions at the same height, plus two vertices at the bounds.
    const tags = [6, 5, 1, 2, 3, 4, 5, 5, 3];
    for (const [offset, scale] of [[0, 1], [.59, .59]]) {
      const points = [-1, -.5, .3, .3, .3, .3, .3, .3, 1].flatMap(y => [0, offset + y * scale, 0]);
      mesh.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      mesh.setAttribute('uv1', new THREE.Float32BufferAttribute(tags.flatMap((n,i) => [n/16, i === 7 ? .19 : 0]), 2));
      mesh.computeBoundingBox();
      const mask = coatWeights(mesh);
      expect(tags.map((_, i) => mask.getX(i))).toEqual([0,0,0,0,0,0,1,0,0]);
    }
    mesh.deleteAttribute('uv1');
    expect(coatWeights(mesh).array.every((w: number) => w === 0)).toBe(true);
    mesh.dispose();
  });
  it('starts the shaft of light at the moving flame without changing where the child aims', () => {
    const original = new THREE.Vector3(0,40,0), target = new THREE.Vector3(188,55,-67);
    const ray = target.clone().sub(original);
    const beam = canalBeam(axis=>ray[axis as 'x'|'y'|'z'],true);
    const flame = new THREE.Group();
    const [cone] = beam.root.children;
    beam.root.position.copy(original);
    for (const t of [0,.4,.7,1]) {
      flame.rotation.z=.13*t;
      flame.position.set(-10*t,12+3*t,4);
      beam.update(null,{alpha:t});
      beam.aimFrom!(flame);
      const source=flame.localToWorld(new THREE.Vector3(0,2.38,0));
      expect(cone.localToWorld(new THREE.Vector3()).distanceTo(source)).toBeLessThan(.001);
      expect(cone.localToWorld(new THREE.Vector3(0,1,0)).distanceTo(target)).toBeLessThan(.001);
    }
    beam.dispose();
    const earlier = canalBeam(()=>0);
    expect(earlier.aimFrom).toBeUndefined();
    earlier.dispose();
  });
  it.each(Object.keys(MEMORIES))('ships a full-size album print for %s', async (id) => {
    const print = sharp(`apps/web/public/memories/${id}.webp`);
    expect(await print.metadata()).toMatchObject({ format: 'webp', width: 1200, height: 800 });
    const { channels } = await print.stats();
    expect(channels.slice(0, 3).some(({ mean, stdev }) => mean >= 12 && stdev >= 8)).toBe(true);
  });
  it('ships a transparent period print for each roof projection', () => {
    for (const {id} of SHOTS) {
      const file = readFileSync(`apps/web/public/tex/print-${id}.webp`);
      expect(file.toString('ascii',8,16)).toBe('WEBPVP8X');
      expect(file[20] & 0x10).toBeTruthy(); // alpha flag
      expect([file.readUIntLE(24,3)+1, file.readUIntLE(27,3)+1]).toEqual([896,560]);
    }
  });
  it('keeps the waterfront outside the street barrier and out of collision',()=>{
    const b=new SceneBuilder(23);
    b.region='street';
    waterfront(b,BANK,RIVER.z);
    expect(b.region).toBe('street');
    const scene=b.build('k-cab','',null as never,false);
    expect(scene.solids).toHaveLength(0);
    let maxX=-Infinity,lowest=Infinity,count=0;
    for(const batch of scene.batches) for(let i=0;i<batch.pos.length;i+=3) {
      maxX=Math.max(maxX,batch.pos[i]);
      lowest=Math.min(lowest,batch.pos[i+1]);
      count++;
    }
    expect(count).toBeGreaterThan(100);
    expect(lowest).toBeLessThan(0);
    expect(maxX).toBeLessThanOrEqual(BANK+7);
  });

  it('grounds a diagonal wall without closing the passage or overwriting orchard shade', () => {
    const n = 1024, mask = new Uint8Array(2*n*n);
    for (let i=0; i<mask.length; i+=2) mask[i]=111;
    const test = (x:number,z:number) => {
      const i=2*((n/2+z)*n+n/2+x);
      expect(mask[i]).toBe(111);
      return mask[i+1];
    };
    const wall = [-240,-2,-240, 240,-2,240, -240,138,-240];
    const gate = [300,0,0, 0,0,300, 0,110,300];
    contactShade({groundEdges:groundEdges({terrain:null, solids:[
      {surf:{mat:'stone'},pos:wall,idx:[2,1,0]},
      {surf:{mat:'stone',invisible:true},pos:gate,idx:[0,1,2]},
    ]})},mask,n);
    expect(test(0,0)).toBe(255);
    expect(test(4,4)).toBeGreaterThan(test(1,-1));
    expect(test(1,-1)).toBeGreaterThan(test(3,-3));
    expect(test(0,22)).toBe(0);
    expect(test(-24,-24)).toBe(0);
  });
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
        const uv = geometry.attributes.uv, ids = geometry.index!.array;
        let minArea = Infinity;
        for (let i = 0; i < ids.length; i += 3) {
          const a = ids[i], b = ids[i+1], c = ids[i+2];
          const u = uv.getX(a), v = uv.getY(a);
          const twiceArea = (uv.getX(b)-u)*(uv.getY(c)-v) - (uv.getY(b)-v)*(uv.getX(c)-u);
          minArea = Math.min(minArea, Math.abs(twiceArea));
        }
        expect(minArea, 'every triangle covers a patch of the atlas').toBeGreaterThan(0);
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

it('the close detail of village ground tiles without a seam, and holds both stones and straw', () => {
  const n = 128, t = litterRelief(n).image.data as Uint8Array, h = (x: number, y: number) => t[(y * n + x) * 4 + 2]!; let edge = 0, inside = 0; for (let y = 0; y < n; y++) { edge += Math.abs(h(0, y) - h(n - 1, y)); inside += Math.abs(h(64, y) - h(63, y)); }
  expect(edge / n).toBeLessThan((inside / n) * 2 + 4); const lies = Array.from({ length: n * n }, (_, i) => t[i * 4 + 3]!); expect(lies.some((v) => v < 90)).toBe(true); expect(lies.some((v) => v > 180)).toBe(true);
});
