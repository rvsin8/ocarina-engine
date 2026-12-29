import * as T from 'three';
import type { Vec3 } from '../core/math';
import type { ActorViews } from './views';
import type { SceneBuilder } from '@world/scenes/builder';

const RADIUS = 84;
const paint = (tint: string) => ({ mat: 'paint', tint, solid: false, bevel: 0 } as const);
const marigold = '#f9b534', vermilion = '#ba311d', teal = '#147579', cream = '#ffedb6', iron = '#433439';
const colours = [vermilion, teal, marigold, '#2e4c88'];
const axle = (b: SceneBuilder, x: number, y: number, z: number, r: number, length: number, tint: string) =>
  b.cyl(x, y - length / 2, z, r, r, length, { ...paint(tint), seg: 12, pitch: Math.PI / 2 });

function spokes(b: SceneBuilder) {
  for (const side of [-1, 1]) {
    const z = side * 21;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, dx = Math.cos(a), dy = Math.sin(a);
      b.box(dx * 44, dy * 44 - 3, z, 91, 6, 3.8, { ...paint(vermilion), roll: a });
      b.box(dx * 45, dy * 45 - 1, z + side * 2, 84, 2, .6, { ...paint(marigold), roll: a });
      axle(b, dx * RADIUS, dy * RADIUS, z, 6.4, 5, teal);
      axle(b, dx * RADIUS, dy * RADIUS, z, 3.6, 7, cream);
      axle(b, dx * RADIUS, dy * RADIUS, z, 1.8, 8, iron);
      // The square of timber braces keeps the two crossed beams from racking.
      const x = (dx - dy) * 37, y = (dx + dy) * 37;
      b.box(x, y - 1.65, z, Math.sqrt(2) * 74, 3.3, 2.4, { ...paint(teal), roll: a - Math.PI / 4 });
      for (const t of [16, 27, 58, 69]) b.box(dx * t, dy * t - 2.8, z + side * 2.4, 5.6, 5.6, .7, { ...paint(cream), roll: Math.PI / 4 });
    }
    axle(b, 0, 0, z, 15, 3.8, vermilion);
    axle(b, 0, 0, z, 11, 4, marigold);
    axle(b, 0, 0, z, 8, 4.6, teal);
  }
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    axle(b, RADIUS * Math.cos(a), RADIUS * Math.sin(a), 0, 1.6, 40, iron);
  }
}

function cradle(b: SceneBuilder, tint: string) {
  b.box(0, -33, 0, 28, 3, 35, paint(tint));
  for (const side of [-1, 1]) {
    for (const k of [-1, 1]) {
      b.box(k * 6, -33, side * 16, 1.6, 34, 1.8, { ...paint(iron), roll: k * .36 });
    }
    b.box(0, -30, side * 16, 26, 10, 2.1, paint(tint));
    b.box(0, -21, side * 16, 26, 2, 2.5, paint(marigold));
    b.box(12 * side, -30, 0, 2.2, 13, 34, paint(tint));
    b.box(12 * side, -18, 0, 2.6, 2, 35, paint(cream));
    b.box(12 * side, -27, 0, 2.6, 2, 35, paint(marigold));
  }
}

/** A hand-turned wooden jhula. The wheels turn on a shared horizontal shaft.
 * Each cradle swings from its own pivot, with gravity keeping the bench level. */
export function fairWheel(scene: T.Scene, views: Pick<ActorViews, 'piece'>, centre: Vec3, camera: { calm: boolean }) {
  const hub = views.piece('mela-spokes', spokes);
  hub.name = 'Mela | jhula';
  hub.position.copy(centre);
  const seats = colours.map((tint, i) => {
    const seat = views.piece('mela-cradle-' + i, b => cradle(b, tint)), a = i * Math.PI / 2;
    seat.name = 'Mela | cradle ' + i;
    seat.position.set(RADIUS * Math.cos(a), RADIUS * Math.sin(a), 0);
    hub.add(seat);
    return seat;
  });
  scene.add(hub);
  const update = (seconds: number) => {
    const t = camera.calm ? 0 : seconds;
    const turn = .37 + t * .34 - .08 * Math.sin(t * 1.36);
    hub.rotation.z = turn;
    seats.forEach((seat, i) => {
      const a = turn + i * Math.PI / 2;
      seat.rotation.z = -turn + .027 * Math.cos(a) + .013 * Math.sin(t * 2.72 + i);
    });
  };
  update(0);
  // The view cache owns the shared geometry and materials.
  return { update, dispose() { hub.removeFromParent(); } };
}
