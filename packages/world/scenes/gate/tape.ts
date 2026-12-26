import type { Play } from '@gameplay/context';
import type { Npc } from '@gameplay/npcs/npc';
import { HUMAN } from '@engine/animation/library/humanoid';
import { distXZ } from '@engine/core/math';
import { at } from './common';

export const stride = 5;
export const strike = 1,
  signal = 2;

// One compact, quantised 20 Hz track per landing. Only finished tracks enter
// the save. Clip long rests so putting the controller down won't strand a replay.
export class Tape {
  idle = 0;
  cursor = 0;
  waiting = false;
  constructor(readonly frames: number[] = []) {}
  record(p: Play, aim: number, event: number) {
    const { pos, yaw } = p.player;
    const x = Math.round(pos.x * 10) || 0,
      z = Math.round(pos.z * 10) || 0,
      turn = Math.round(yaw * 100) || 0;
    const a = this.frames,
      k = a.length - stride;
    if (!event && a[k] === x && a[k + 1] === z && a[k + 2] === turn && a[k + 3] === aim) {
      if (++this.idle > 60) return;
    } else this.idle = 0;
    a.push(x, z, turn, aim, event);
  }
  // Six minutes of active input per stretch leaves space for both save
  // copies in localStorage. Waiting without moving does not consume this.
  get full() {
    return this.frames.length > 6 * 60 * 20 * stride;
  }
  get done() {
    return this.cursor >= this.frames.length;
  }
  play(actor: Npc, safe: boolean) {
    if (this.done || (this.waiting && !safe)) {
      actor.an.play(HUMAN.idle);
      return;
    }
    const a = this.frames,
      k = this.cursor;
    const pos = at(a[k] / 10, a[k + 1] / 10);
    actor.an.play(distXZ(actor.pos, pos) > 0.05 ? HUMAN.walk : HUMAN.idle, { morph: 3 });
    actor.pos = pos;
    actor.yaw = a[k + 2] / 100;
    const event = a[k + 4];
    if (event === signal) this.waiting = true;
    this.cursor += stride;
    return { aim: a[k + 3], event };
  }
}
