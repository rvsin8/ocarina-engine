import type { Actor } from '@engine/core/actor';
import { FocusRange } from '@engine/core/actor';
import { Vec3, angleDelta, deg, dist, yawTo } from '@engine/core/math';

export interface TargetQuery { from: Vec3; facing: number; current: Actor<any> | null; visible: (p: Vec3) => boolean }

/** Lower is better; Infinity = not selectable. A wide cone and a facing bonus apply only when switching. */
export function focusScore(a: Actor<any>, q: TargetQuery): number {
  if (!a.focus || a.dead) return Infinity;
  const p = a.focusPoint, d = dist(q.from, a.pos);
  if (d > FocusRange[a.focus.range][0]) return Infinity;
  const off = Math.abs(angleDelta(q.facing, yawTo(q.from, p)));
  if (off > deg(q.current ? 90 : 60) && d > 40) return Infinity;
  if (!q.visible(p)) return Infinity;
  return q.current ? d * d * (1 - 0.4 * Math.max(0, 1 - off / deg(90))) : d;
}
/** Threats always outrank friendlies; the current target is skipped so repeated presses cycle. */
export function pickTarget(actors: Iterable<Actor<any>>, q: TargetQuery): Actor<any> | null {
  let best: Actor<any> | null = null, score = Infinity, hostile = false;
  for (const a of actors) {
    if (a === q.current || !a.focus) continue;
    const s = focusScore(a, q);
    if (s === Infinity) continue;
    if ((a.focus.hostile && !hostile) || (a.focus.hostile === hostile && s < score)) { best = a; score = s; hostile = a.focus.hostile; }
  }
  return best;
}
/** Keep the lock until the leash snaps, the target dies or line of sight has been gone for a second. */
export class LockOn {
  target: Actor<any> | null = null;
  /** Facing-locked with nobody to look at. */
  parallel = false;
  private grace = 0; private hidden = 0;
  mode: 'switch' | 'hold' = 'switch';
  /** Next candidate, shown as a hint arrow. */
  hint: Actor<any> | null = null;

  update(actors: Iterable<Actor<any>>, q: Omit<TargetQuery, 'current'>, pressed: boolean, held: boolean): 'on' | 'off' | null {
    const list = [...actors];
    let ev: 'on' | 'off' | null = null;
    if (this.grace > 0) this.grace--;
    const t = this.target;
    if (t) {
      const lost = dist(q.from, t.pos) > (t.focus ? FocusRange[t.focus.range][1] : 0);
      this.hidden = q.visible(t.focusPoint) ? 0 : this.hidden + 1;
      if (t.dead || !t.focus || (lost && this.grace === 0) || this.hidden > 20) { this.target = null; ev = 'off'; this.hidden = 0; if (t.dead || !t.focus) { const n = pickTarget(list, { ...q, current: null }); if (n?.focus?.hostile) { this.target = n; ev = 'on'; } } }
    }
    if (pressed) {
      const n = pickTarget(list, { ...q, current: this.target });
      if (n) { this.target = n; this.grace = 6; this.hidden = 0; ev = 'on'; this.parallel = false; }
      else if (this.target) { this.target = null; ev = 'off'; }
      else this.parallel = true;
    } else if (!held) {
      this.parallel = false;
      if (this.mode === 'hold' && this.target) { this.target = null; ev = 'off'; }
    }
    this.hint = pickTarget(list, { ...q, current: this.target });
    return ev;
  }
  release() { this.target = null; this.parallel = false; }
}
