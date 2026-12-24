import { Dummy } from '@gameplay/puzzles/devices';
import { Thornguard } from '@gameplay/enemies/thornguard';
import type { SaveData } from '@gameplay/inventory/save';
import { SceneBuilder, SceneData } from './builder';

/** Diagnostic course: every movement rule has a dedicated, measured obstacle. */
export function buildLab(save?: SaveData): SceneData {
  const b = new SceneBuilder(3), t = (n: number) => ['#c8d4d8', '#d9c9a8', '#c9d8b6', '#d8bcb0'][n % 4];
  b.box(0, -20, 0, 6000, 20, 6000, { mat: 'tile', tint: '#aeb8bd', bevel: 0, ao: 0 });
  // Ledge row: ignored step, auto-hop, two climbs, jump-and-hang, too tall.
  [12, 30, 52, 70, 110, 190].forEach((h, i) => b.box(-500 + i * 170, 0, 700, 150, h, 200, { mat: 'stone', tint: t(i) }));
  // Slopes 15 / 30 / 45 degrees
  [15, 30, 45].forEach((a, i) => { const L = 320, r = (a * Math.PI) / 180, h = Math.tan(r) * L, x = 700 + i * 220; b.poly('stone', [{ x: x - 90, y: 0, z: 200 }, { x: x + 90, y: 0, z: 200 }, { x: x + 90, y: h, z: 200 + L }, { x: x - 90, y: h, z: 200 + L }, { x: x + 90, y: 0, z: 200 + L }, { x: x - 90, y: 0, z: 200 + L }], [[0, 2, 1], [0, 3, 2], [3, 5, 4], [3, 4, 2], [1, 2, 4], [0, 5, 3]], { tint: t(i) }); });
  // Platforms for drop / jump tests
  b.box(-900, 0, 0, 300, 60, 300, { mat: 'planks' }); b.box(-900, 0, 450, 200, 60, 200, { mat: 'planks' });
  b.box(-1500, 0, 0, 300, 420, 300, { mat: 'brick' }); b.ladder(-1500, 0, 151, 420, 0);
  // Long wall for bonks, corridor for the camera
  b.box(0, 0, -900, 900, 200, 40, { mat: 'brick' }); b.box(500, 0, -500, 40, 180, 500, { mat: 'brick' }); b.box(620, 0, -500, 40, 180, 500, { mat: 'brick' });
  // Pool
  b.box(1500, 0, -400, 20, 90, 620, { mat: 'tile' }); b.box(2100, 0, -400, 20, 90, 620, { mat: 'tile' }); b.box(1800, 0, -700, 620, 90, 20, { mat: 'tile' }); b.box(1800, 0, -100, 620, 90, 20, { mat: 'tile' });
  b.water.push({ minX: 1510, maxX: 2090, minZ: -690, maxZ: -110, y: 74, bottom: 0, kind: 'lake' });
  b.stairs(1420, 0, -400, 120, 15, 18, 6, { yaw: Math.PI / 2 });
  b.spawn('start', 0, 0, 0, 0);
  // Sparring ring, populated only when you enter by it, so the movement course stays empty.
  b.spawn('duel', 0, 0, 2000, 0); b.cyl(0, -0.5, 2200, 330, 330, 1.2, { mat: 'dirt', seg: 40, solid: false }); if (save?.spawn === 'duel') b.actor(() => [new Thornguard({ x: 0, y: 0, z: 2330 }, 0, false, [{ x: -120, y: 0, z: 2330 }, { x: 120, y: 0, z: 2330 }]), new Dummy({ x: -260, y: 0, z: 2080 }, 0)]);
  return b.build('lab', 'Movement Lab', { sky: 'day', sun: { az: 0.7, el: 0.9, color: '#fff1d6', power: 3 }, ambient: { sky: '#bcd6ff', ground: '#8a8070', power: 1 }, fog: { color: '#cfe0ea', sun: '#ffe9c4', near: 1500, far: 9000 }, exposure: 1, music: 'village' }, false);
}
