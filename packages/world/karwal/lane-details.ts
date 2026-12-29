import type { SceneBuilder } from '../scenes/builder';
import { garland } from '../scenes/kit';
import { M, WAYS } from './geo';

/** The crowned paving is a thin skin over the collision mesh. Return its
 * extra height in world units for feet and bicycle tyres only. */
export function paving(now: boolean) {
  const segments: Record<'e' | 'n' | 'x' | 'z' | 'r' | 'lift' | 'crown' | 'length2' | 'west' | 'east' | 'south' | 'north', number>[] = [];
  for (const [name, w] of Object.entries(WAYS)) {
    const path = w.kind === 'path', main = w.kind === 'tertiary', bank = name === 'canal-lane' || name === 'canal-road';
    const lift = path ? 1.2 : bank ? 1.6 : main ? (now ? 2.4 : 1.6) : now ? 1.8 : 1.6;
    const crown = path || bank || (main && !now) ? 0 : main ? 2 : now ? 2.4 : 1.4;
    for (let i = 1; i < w.pts.length; i++) {
      const [e, n] = w.pts[i - 1], x = w.pts[i][0] - e, z = w.pts[i][1] - n;
      const r = w.w * .5, range = r + .22;
      if (x || z) segments.push({ e, n, x, z, r, lift, crown, length2: x*x + z*z,
        west: e + Math.min(0, x) - range, east: e + Math.max(0, x) + range,
        south: n + Math.min(0, z) - range, north: n + Math.max(0, z) + range });
    }
  }
  return (x: number, z: number) => {
    const e = x / M, n = -z / M;
    let height = 0;
    for (const line of segments) {
      if (e < line.west || e > line.east || n < line.south || n > line.north) continue;
      const de = e - line.e, dn = n - line.n;
      const t = Math.min(1, Math.max(0, (de * line.x + dn * line.z) / line.length2));
      const d = Math.hypot(de - t * line.x, dn - t * line.z);
      const edge = Math.min(1, Math.max(0, (line.r + .22 - d) / .25));
      height = Math.max(height, edge * (line.lift + line.crown * Math.max(0, 1 - d / line.r)));
    }
    return height;
  };
}

/** The street seen from the bus is lined with the backs of houses.
 * A pair of shutters, iron grille and limewashed lintel sit proud of the brick. */
function windowFrame(lit: boolean) {
  return (b: SceneBuilder) => {
    const q = { mat: 'paint', tint: '#27635f', bevel: 0, solid: false } as const;
    b.box(0, -3, .6, 54, 50, 3, { ...q, tint: '#dec397' });
    b.box(0, 0, 2.5, 48, 44, 3, { ...q, tint: '#764c35' });
    b.box(0, 3, 4.2, 43, 38, 1, { ...q, mat: lit ? 'glow' : 'dark', tint: lit ? '#ffc16c' : '#322329' });
    for (let i = -3; i <= 3; i++) b.box(i * 6, 3, 5, i === 0 ? 2.2 : .82, 38, 1.6, { ...q, tint: '#393336' });
    b.box(0, 31, 5, 44, 1.5, 1, { ...q, tint: '#393336' });
    for (const side of [-1, 1]) {
      const x = 34 * side;
      b.box(x, 0, 3.3, 19.5, 43, 3.5, q);
      for (const y of [4, 24]) b.box(x, y, 5.4, 13.4, 15, 1.5, { ...q, tint: '#38847d' });
      for (const y of [6, 35]) b.box(x - 6 * side, y, 6.1, 8, 2, 1, { ...q, tint: '#372f26' });
    }
    b.box(0, -5, 4, 57, 4, 11, { ...q, tint: '#bc865b' });
    b.box(0, 46, 7, 63, 3, 17, { ...q, tint: '#d5a56a' });
  };
}

const vent = (b: SceneBuilder) => {
  const q = { mat: 'paint', tint: '#ca9b70', bevel: 0, solid: false } as const;
  b.box(0, 0, 0, 44, 18, 2.4, q);
  b.box(0, 2, 1, 40, 14, 1, { ...q, tint: '#2f2427' });
  for (let i = -2; i <= 2; i++) {
    for (const sign of [-1, 1]) b.box(i * 8, 1.7, 2.1, 1.6, 14.5, 1.6, { ...q, roll: sign * .5 });
  }
};

export function rearWindows(b: SceneBuilder, plot: number, width: number, depth: number, wall: number,
  yaw: number, night: boolean, festival: boolean) {
  const z = -depth / 2, canOpen = width >= 154 && plot % 3 !== 0;
  const options = { near: true, far: 2120 };
  if (canOpen) {
    const count = width > 318 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const x = width * (count === 2 ? (i ? -.25 : .25) : .09 * (plot % 3 === 1 ? 1 : -1));
      const point = b.world(x, 36, z), lit = night && (plot + i) % 3 !== 1;
      b.repeat('shutters-' + lit, windowFrame(lit), point.x, point.y, point.z, yaw + Math.PI, 1, options);
      if (lit) b.halo(x, 57, z - 8, 141, '#ffaf53', .45);
    }
  }
  if (depth > 160 && plot % 5 !== 1) {
    for (const side of [-1, 1]) {
      const point = b.world(width / 2, wall - 31, depth * .24 * side);
      b.repeat('air-bricks', vent, point.x, point.y, point.z, yaw + Math.PI / 2, 1, options);
    }
  }
  // Several little strings along the eaves, never on the dark family gate.
  if (festival && width > 218 && plot % 8 === 0) {
    const x = width / 2 - 12;
    garland(b, [-x, wall, z - 8], [x, wall, z - 8], 'bulbs', 24, ['#ffbc60', '#f4f1de', '#ec6b37', '#ffd568']);
  }
}

/** Each woven mat follows the ground under its four corners. The ring of
 * children sits on a slope, with a different floor height at each place. */
export function dhurries(b: SceneBuilder, fire: { x: number; z: number }) {
  const previous = b.region;
  b.region = '@lohri';
  for (const [a, width, colour] of [[.3, 68, '#772737'], [3.1, 68, '#233a53'], [5.2, 64, '#235452']] as const) {
    b.at(fire.x + Math.sin(a) * 102, 0, fire.z + Math.cos(a) * 102, a, () => {
      const corner = (x: number, z: number, lift: number) => {
        const world = b.world(x, 0, z);
        return { x, y: b.heightAt(world.x, world.z) + lift, z };
      };
      function strip(x: number, z: number, w: number, d: number, tint: string, lift = .46) {
        const l = x - w / 2, r = x + w / 2, back = z - d / 2, front = z + d / 2;
        b.poly('cloth', [corner(l, back, lift), corner(r, back, lift), corner(r, front, lift), corner(l, front, lift)],
          [[0, 2, 1], [0, 3, 2]], { tint, solid: false, uv: 48 });
      }
      strip(0, 0, width, 43, colour);
      for (const side of [-1, 1]) {
        for (const [inset, w, tint] of [[2, 2.7, '#df873a'], [5, 1.5, '#f4dca5'], [10, 3, '#a73829']] as const) {
          strip(side * (width / 2 - inset), 0, w, 43, tint, .75);
        }
        for (let j = -7; j <= 7; j++) strip(side * (width / 2 + 1.2), j * 2.85, 3.6 + Math.sin(j * 14), 1.6, '#dbb885', .38);
      }
    });
  }
  b.region = previous;
}
