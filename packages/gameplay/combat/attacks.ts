import type { AttackKind } from '@engine/physics/hit';

/** Sword moves. Frames are clip frames; the clip advances 1.5 frames per tick. */
export interface SwordMove { clip: string; active: [number, number]; type: AttackKind; damage: number; chainAt: number; end: number; lunge?: number; reach?: number }
export const MOVES = {
  slashR: { clip: 'slashR', active: [1.5, 6], type: 'slash', damage: 1, chainAt: 7, end: 13 },
  slashL: { clip: 'slashL', active: [1.5, 6], type: 'slash', damage: 1, chainAt: 7, end: 13 },
  slashV: { clip: 'slashV', active: [1.5, 6], type: 'slash', damage: 1, chainAt: 7, end: 13 },
  thrust: { clip: 'thrust', active: [1.5, 6], type: 'thrust', damage: 1, chainAt: 8, end: 14, lunge: 1 },
  finishV: { clip: 'finishV', active: [3, 9], type: 'finisher', damage: 2, chainAt: 99, end: 25, lunge: 0.7 },
  finishH: { clip: 'finishH', active: [3, 10], type: 'finisher', damage: 2, chainAt: 99, end: 25, lunge: 0.6 },
  spin: { clip: 'spin', active: [0.5, 13], type: 'spin', damage: 2, chainAt: 99, end: 23, reach: 10 },
} satisfies Record<string, SwordMove>;
export type MoveId = keyof typeof MOVES;

/** Stick quadrant relative to facing. */
export type StickDir = 'none' | 'fwd' | 'left' | 'back' | 'right';

/** Pick a swing from stick direction, lock state, and how many swings came before. */
export function chooseMove(dir: StickDir, locked: boolean, chain: number, last: MoveId | null): { move: MoveId; lunge: boolean } {
  if (chain >= 2) return { move: dir === 'left' || dir === 'right' || last === 'slashR' ? 'finishH' : 'finishV', lunge: true };
  if (dir === 'fwd') return locked ? { move: 'thrust', lunge: true } : { move: last === 'slashV' ? 'slashL' : 'slashV', lunge: true };
  if (dir === 'right') return { move: 'slashL', lunge: false };
  if (dir === 'left' || dir === 'back') return { move: 'slashR', lunge: false };
  // Neutral: alternate so mashing reads as a chain rather than one repeated swing.
  if (last === 'slashR') return { move: 'slashL', lunge: false };
  return { move: locked && last !== 'slashV' ? 'slashV' : 'slashR', lunge: false };
}
