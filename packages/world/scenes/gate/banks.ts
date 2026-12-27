import { Door, FloorSwitch, PushBlock } from '@gameplay/puzzles/devices';
import type { SceneBuilder } from '../builder';
import { tree, garland, lamp, house } from '../kit';
import { at, cast } from './common';

// Distances measured upstream from each landing. Windbreaks leave a path
// on alternate sides. The last stretch is open so the player can look back.
export const reaches = [
  { name: 'The ferry', gaps: [0], winches: [] },
  { name: 'The dyers', gaps: [-1, 1], winches: [] },
  { name: 'The mill', gaps: [1, -1], winches: [1] },
  { name: 'The orchard', gaps: [-1, 1, -1], winches: [-1] },
  { name: 'The night market', gaps: [1, -1, 1], winches: [1, -1] },
  { name: 'The last window', gaps: [], winches: [] },
];
export const length = 1500;
export const gateZ = (i: number) => -length * i - 1300;
export const rail = (i: number) => at(116, gateZ(i) + 157, 45);
export const windowAt = (i: number) => at(243, gateZ(i) + 70, 54);
export const plateAt = (i: number) => at(243, gateZ(i) + 70);
export const drumZ = (i: number, j: number) => gateZ(i) + 980 - j * 370;
export const gapZ = (i: number, j: number) => gateZ(i) + 940 - j * 290;
export const bank = (i: number, j: number) => at(327, drumZ(i, j));

export function banks(b: SceneBuilder, wall: boolean) {
  const end = -length * reaches.length;
  b.box(0, -100, end / 2, 3800, 36, -end + 4200, { mat: 'rock', tint: '#61546c', bevel: 0, solid: false });
  b.water.push({ minX: -850, maxX: 580, minZ: end - 500, maxZ: 500, y: -26, bottom: -160, kind: 'lake' });
  for (const [x, w] of [
    [0, 244],
    [332, 260],
    [-410, 350],
  ]) {
    b.box(x, -58, end / 2, w, 58, -end + 500, { mat: x === 0 ? 'planks' : 'brick', bevel: 0 });
    for (const s of [-1, 1]) b.fence(x + (s * w) / 2, 120, x + (s * w) / 2, end, -10, 260);
  }
  for (const z of [95, end]) b.fence(-150, z, 500, z, -20, 200);
  const drums: PushBlock[][] = [];
  const doors: Door[] = [];
  for (const [i, r] of reaches.entries()) {
    const g = gateZ(i);
    b.spawn(i ? String(i) : 'start', wall ? 310 : 0, 0, -i * length, Math.PI);
    b.actor(() => new FloorSwitch(plateAt(i), 'foot' + i, { hold: true }));
    const door = new Door(at(0, g), 0, 'gate', { id: 'sluice' + i, w: 250, h: 118, when: (p) => p.temp.has('lift' + i) });
    doors.push(door);
    b.actor(() => door);
    const color = ['#dc663c', '#28819b', '#e1aa44', '#e57589', '#7c5397', '#eac786'][i];
    for (let j = 0; j < 10; j++) {
      const z = g + 1300 - j * 150;
      b.box(205, 0, z, 14, wall ? 18 : 105, 149, { mat: 'brick', bevel: 0, solid: false });
      b.box(205, wall ? 18 : 105, z, 21, 5, 150, { mat: 'tile', solid: false });
      b.box(453, 0, z, 18, 114, 150, { mat: 'brick', solid: false, bevel: 0 });
      if (j % 2 === 0) {
        b.put('lantern', 434, 89, z, 0, 1.4);
        b.light(417, 82, z, '#ffc17a', 1, 270);
        if (i === 3 || j % 4 === 0) tree(b, i % 2 ? 'blossom' : 'birch', -320, z, 0.9);
        else house(b, -467, z, Math.PI / 2, { w: 230, d: 214, h: 125, wall: color, vernacular: true });
      }
      for (const s of [-1, 1]) {
        b.box(s * 119, 0, z, 7, 36, 7, { mat: 'timber', solid: false });
        b.box(s * 119, 31, z, 6, 5, 150, { mat: 'timber', solid: false, bevel: 0 });
      }
    }
    for (let j = 0; j < r.gaps.length; j++) {
      const s = r.gaps[j],
        z = gapZ(i, j);
      if (!s) continue;
      b.box(-s * 49, 0, z, 144, 51, 27, { mat: 'planks', solid: { noLedge: true } });
      b.box(-s * 49, 46, z, 146, 6, 29, { mat: 'cloth', tint: color, solid: false });
      b.put('lantern', s * 23, 52, z, 0, 1.5);
      b.light(s * 23, 68, z, '#ffba6a', 1, 220);
      if (i === 1 || i === 4) garland(b, [-240, 150, z], [118, 175, z], 'flags');
    }
    // A brass pair on the rail, facing a shutter in an otherwise blank wall.
    const z = windowAt(i).z;
    for (const dz of [-14, 14]) b.cyl(116, 29, rail(i).z + dz, 10, 10, 13, { mat: 'gold' });
    b.light(97, 67, rail(i).z, '#ffa53b', 1.55, 192);
    // Cut away the long wall on replay but keep the matching jambs and sill.
    // Their opening frames her when the camera comes around the gate.
    if (wall) {
      for (const dz of [-72, 72]) b.box(205, 18, z + dz, 12, 79, 9, { mat: 'timber', solid: false });
      b.box(205, 21, z, 21, 5, 148, { mat: 'gold', solid: false });
      b.box(205, 95, z, 16, 6, 154, { mat: 'timber', solid: false });
    } else {
      b.box(193, 20, z, 13, 76, 125, { mat: 'dark', solid: false });
      for (const dz of [-66, 66]) b.box(186, 12, z + dz, 12, 92, 10, { mat: 'gold', solid: false });
      for (const y of [18, 94]) b.box(186, y, z, 12, 6, 140, { mat: 'timber', solid: false });
    }
    for (const x of [-122, 122]) {
      b.box(x, 0, g, 13, 138, 18, { mat: 'timber', solid: false });
      b.put('lantern', x, 137, g, 0, 1.6);
    }
    for (let k = -2; k <= 2; k++)
      cast(
        b,
        ['gold-kurta', 'coral-gown', 'striped-dress', 'cream-kurta', 'black-tux'][k + 2],
        -256,
        g + 60 + k * 51,
        Math.PI / 2,
        k % 2 ? 'clap' : 'cheer',
      );
    lamp(b, -282, g + 40);
    garland(b, [-252, 126, g - 156], [-252, 126, g + 230], 'bulbs');
    drums[i] = [];
    if (!wall) continue;
    for (const [j, s] of r.winches.entries()) {
      const start = bank(i, j),
        flag = 'drum' + i + j;
      const block = new PushBlock(start, 44, 32);
      drums[i].push(block);
      b.actor(() => block);
      b.actor(() => new FloorSwitch(at(start.x + s * 64, start.z), flag, { hold: true }));
      b.actor(
        () =>
          new Door(at(332, start.z - 120), 0, 'bars', {
            id: flag,
            w: 265,
            when: (p) => p.flag(flag) && Math.abs(block.pos.x - start.x) >= 39,
          }),
      );
      b.box(start.x + s * 32, 0.2, start.z, 94, 1, 7, { mat: 'gold', solid: false });
    }
  }
  return { doors, drums };
}
