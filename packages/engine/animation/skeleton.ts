import type { Vec3 } from '../core/math';

/**
 * Animation-space skeletons. In the zero pose every bone frame is aligned with the actor
 * (+Z forward, +Y up, +X the actor's LEFT) and arms hang straight down, so authored angles read naturally.
 */
export interface SkeletonDef { names: string[]; parent: number[]; offset: Vec3[]; index: Record<string, number> }

function def(rows: [string, string | null, number, number, number][]): SkeletonDef {
  const names = rows.map((r) => r[0]);
  const index: Record<string, number> = {}; names.forEach((n, i) => (index[n] = i));
  return { names, index, parent: rows.map((r) => (r[1] ? index[r[1]] : -1)), offset: rows.map((r) => ({ x: r[2], y: r[3], z: r[4] })) };
}

/** Metres, for a 1.75 m adult. Every playable character shares these gameplay proportions. */
export const HUMANOID = def([
  ['hips', null, 0, 0.93, 0],
  ['spine', 'hips', 0, 0.12, 0],
  ['chest', 'spine', 0, 0.17, 0],
  ['neck', 'chest', 0, 0.23, -0.01],
  ['head', 'neck', 0, 0.09, 0.01],
  ['armL', 'chest', 0.19, 0.17, 0], ['foreL', 'armL', 0, -0.27, 0], ['handL', 'foreL', 0, -0.25, 0], ['fingL', 'handL', 0, -0.085, 0],
  ['armR', 'chest', -0.19, 0.17, 0], ['foreR', 'armR', 0, -0.27, 0], ['handR', 'foreR', 0, -0.25, 0], ['fingR', 'handR', 0, -0.085, 0],
  ['legL', 'hips', 0.1, -0.05, 0], ['shinL', 'legL', 0, -0.42, 0], ['footL', 'shinL', 0, -0.39, 0], ['toeL', 'footL', 0, -0.05, 0.13],
  ['legR', 'hips', -0.1, -0.05, 0], ['shinR', 'legR', 0, -0.42, 0], ['footR', 'shinR', 0, -0.39, 0], ['toeR', 'footR', 0, -0.05, 0.13],
]);

export const QUADRUPED = def([
  ['hips', null, 0, 0.27, -0.16],
  ['spine', 'hips', 0, 0.01, 0.17],
  ['chest', 'spine', 0, 0, 0.16],
  ['neck', 'chest', 0, 0.08, 0.06],
  ['head', 'neck', 0, 0.1, 0.05],
  ['tail', 'hips', 0, 0.05, -0.1],
  ['legFL', 'chest', 0.065, -0.06, 0.02], ['pawFL', 'legFL', 0, -0.11, 0],
  ['legFR', 'chest', -0.065, -0.06, 0.02], ['pawFR', 'legFR', 0, -0.11, 0],
  ['legBL', 'hips', 0.065, -0.06, 0], ['pawBL', 'legBL', 0, -0.11, 0],
  ['legBR', 'hips', -0.065, -0.06, 0], ['pawBR', 'legBR', 0, -0.11, 0],
]);
export const SKELETONS = { humanoid: HUMANOID, quadruped: QUADRUPED } as const;
export type SkeletonId = keyof typeof SKELETONS;
