import { angleDelta } from '@engine/core/math';

export type Lesson = '' | 'walk' | 'look' | 'lost';
export interface Seen { tick: number; /** In the first scene, before anything else has been asked. */ first: boolean; /** The player has the controls: no talk, no picture, no task holding them. */ free: boolean; pos: { x: number; z: number }; yaw: number; goal: { x: number; z: number } | null; key: string; whistled: boolean }
const LOST = 20 * 70, GAIN = 330;
/** Says how to walk to someone who has not walked, how to look to someone who has not looked, and offers the sparrow to someone who has got no nearer for over a minute. Otherwise it is silent. */
export class Teacher {
  private walked = 0; private turned = 0; private since = -1; private last: { x: number; z: number } | null = null; private yaw = 0; private key = ''; private best = Infinity; private stuck = 0; private shown = 0; private known = false; private at = 0;
  see(s: Seen): Lesson {
    const dt = Math.min(4, Math.max(0, s.tick - this.at)); this.at = s.tick; if (!s.free) { this.last = null; return ''; } if (this.since < 0) this.since = s.tick;
    if (this.last) { const d = Math.hypot(s.pos.x - this.last.x, s.pos.z - this.last.z); if (d < 60) this.walked += d; if (this.walked > 60) this.turned += Math.abs(angleDelta(this.yaw, s.yaw)); } this.last = { x: s.pos.x, z: s.pos.z }; this.yaw = s.yaw;
    if (s.whistled) this.known = true;
    if (s.first && this.walked < 150) return s.tick - this.since > 24 ? 'walk' : '';
    if (s.first && !this.known && this.walked < 1500 && this.turned < 0.9) return 'look';
    if (s.key !== this.key) { this.key = s.key; this.best = Infinity; this.stuck = 0; this.shown = 0; } if (!s.goal) return '';
    const d = Math.hypot(s.goal.x - s.pos.x, s.goal.z - s.pos.z); if (d < this.best - GAIN) { this.best = d; this.stuck = 0; } else this.stuck += dt; if (d < 260) this.stuck = 0; if (s.whistled) { this.stuck = 0; this.shown = 0; }
    if (this.stuck > LOST && this.shown < 200) { this.shown += dt; return 'lost'; } if (this.shown >= 200) { this.stuck = 0; this.shown = 0; } return '';
  }
}
