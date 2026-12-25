import { describe, expect, it } from 'vitest';
import { SceneBuilder } from '@world/scenes/builder';
import { charpai, courtyardVessels, festivalInlay, MUSTARD_PLOTS, mustardRows, wovenPanel } from '@world/scenes/karwal';
import { mustardGeometry } from '@engine/rendering/foliage';
import { house } from '@world/scenes/kit';
import { newSave } from '@gameplay/inventory/save';
import { buildField } from '@world/scenes/field';
import { buildLonghouse, buildVillage, DAY } from '@world/scenes/village';

const finiteBatch = (s: ReturnType<SceneBuilder['build']>) => {
  for (const b of s.batches) {
    const count = b.pos.length / 3;
    expect(b.nrm.length).toBe(b.pos.length);
    expect(b.col.length).toBe(b.pos.length);
    expect(b.uv.length).toBe(count * 2);
    expect(b.pos.every(Number.isFinite) && b.nrm.every(Number.isFinite) && b.col.every(Number.isFinite)).toBe(true);
    expect(b.idx.every((i) => Number.isInteger(i) && i >= 0 && i < count)).toBe(true);
    expect(b.idx.length % 3).toBe(0);
  }
};

describe('Karwal-inspired original environment art', () => {
  it('makes deterministic cloth and floor details with no collision or RNG side effects', () => {
    const b = new SceneBuilder(99), reference = new SceneBuilder(99);
    festivalInlay(b); wovenPanel(b, 0, 0, 0, 0, 78, 88);
    courtyardVessels(b, 0, 0, 0, 0);
    const s = b.build('test', 'test', DAY, false);
    expect(s.solids).toHaveLength(0);
    expect(s.actors).toHaveLength(0);
    expect(b.rng.next()).toBe(reference.rng.next());
    finiteBatch(s);
    const tile = s.batches.find((x) => x.mat === 'tile')!;
    expect(tile.idx.length).toBeGreaterThan(900);
    expect(tile.nrm.filter((_, i) => i % 3 === 1).every((n) => n > 0.99)).toBe(true);
  });

  it('matches the charpai woven surface with one narrow low collider', () => {
    const b = new SceneBuilder(); charpai(b, 0, 0, 0, 0);
    const s = b.build('test', 'test', DAY, false);
    expect(s.solids).toHaveLength(1);
    expect(s.solids[0].surf.noLedge).toBe(true);
    expect(Math.max(...s.solids[0].pos.filter((_, i) => i % 3 === 1))).toBeCloseTo(21.2);
    finiteBatch(s);
  });

  it('authors bounded instanced crop geometry, with per-vertex colour and no external assets', () => {
    const g = mustardGeometry(), pos = g.getAttribute('position'), color = g.getAttribute('color');
    expect(pos.count).toBeGreaterThan(100);
    expect(pos.count).toBeLessThan(450);
    expect(color.count).toBe(pos.count);
    expect(Array.from(pos.array).every(Number.isFinite)).toBe(true);
    expect(Array.from(color.array).every(Number.isFinite)).toBe(true);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeGreaterThanOrEqual(-.1);
    expect(g.boundingBox!.max.y).toBeLessThan(42);
    expect(g.boundingBox!.max.y).toBeGreaterThan(29);
    g.dispose();
  });

  it('keeps mustard blossoms readable from a low camera without adding mesh topology', () => {
    const g = mustardGeometry(), p = g.getAttribute('position'), c = g.getAttribute('color'), index = g.getIndex()!;
    const petal = (i: number) => c.getX(i) > .7 && c.getY(i) > .3 && c.getZ(i) < .15;
    let count = 0, xy = 0, yz = 0;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), d = index.getX(i + 2);
      if (![a, b, d].every(petal)) continue;
      const ux = p.getX(b) - p.getX(a), uy = p.getY(b) - p.getY(a), uz = p.getZ(b) - p.getZ(a);
      const vx = p.getX(d) - p.getX(a), vy = p.getY(d) - p.getY(a), vz = p.getZ(d) - p.getZ(a);
      xy += Math.abs(ux * vy - uy * vx) / 2;
      yz += Math.abs(uy * vz - uz * vy) / 2;
      count++;
    }
    // Former nearly-horizontal petals projected only 7.02 and 6.31 square units.
    // Require area for a low side view from either major axis, not just above.
    expect(p.count).toBe(222);
    expect(count).toBe(80);
    expect(xy).toBeGreaterThan(30);
    expect(yz).toBeGreaterThan(30);
    g.dispose();
  });

  it('clamps crop rows to named plots, honours clearance and retains seeded layout', () => {
    const b = new SceneBuilder(15), c = new SceneBuilder(15);
    const clear = (x: number) => x > 200;
    mustardRows(b, clear); mustardRows(c, clear);
    const list = b.instances.get('mustard')!;
    expect(list.length).toBeGreaterThan(100);
    expect(list.length).toBeLessThan(500);
    expect(list).toEqual(c.instances.get('mustard'));
    expect(b.rng.next()).toBe(new SceneBuilder(15).rng.next());
    for (const i of list) {
      expect(i.x).toBeGreaterThan(200);
      expect(MUSTARD_PLOTS.some((p) => i.x >= p.minX && i.x <= p.maxX && i.z >= p.minZ && i.z <= p.maxZ)).toBe(true);
    }
  });

  it('changes the roof silhouette without shifting the ground footprint or original window RNG', () => {
    const old = new SceneBuilder(19), next = new SceneBuilder(19);
    house(old, 0, 0, 0, { w: 250, d: 190, ivy: true });
    house(next, 0, 0, 0, { w: 250, d: 190, ivy: true, vernacular: true });
    const a = old.build('old', 'old', DAY, false), b = next.build('new', 'new', DAY, false);
    const footprint = (scene: typeof a) => scene.solids.flatMap((mesh) => {
      const low = [];
      for (let i = 0; i < mesh.pos.length; i += 3) if (mesh.pos[i + 1] < 105) low.push(mesh.pos.slice(i, i + 3).join(','));
      return low;
    });
    const maxY = (scene: typeof a) => scene.batches.reduce((limit, mesh) => Math.max(limit, ...mesh.pos.filter((_, i) => i % 3 === 1)), -Infinity);
    expect(footprint(b)).toEqual(footprint(a));
    expect(maxY(b)).toBeLessThan(maxY(a) - 30);
    expect(old.rng.next()).toBe(next.rng.next());
    finiteBatch(b);
  });

  it('integrates authored crops and textiles into existing playable scenes', () => {
    const field = buildField(newSave()), village = buildVillage(newSave()), room = buildLonghouse(newSave());
    const plants = field.instances.get('mustard')!;
    expect(plants.length).toBeGreaterThan(40);
    expect(plants.length).toBeLessThan(500);
    expect(plants).toEqual(buildField(newSave()).instances.get('mustard'));
    for (const i of plants) expect(i.y).toBeCloseTo(field.height(i.x, i.z) - 1.4);
    expect(field.spawns.south).toBeDefined();
    expect(field.spawns.hollow).toBeDefined();
    expect(village.spawns.start).toBeDefined();
    expect(village.spawns.north).toBeDefined();
    expect(room.spawns.door).toBeDefined();
    expect(field.id).toBe('field');
    expect(village.id).toBe('village');
    expect(room.id).toBe('longhouse');
  });
});
