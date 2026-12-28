import { distXZ, type Vec3 } from '@engine/core/math';
import type { Folk } from './folk';
import type { Stage } from './stage';

export interface Stop { h: number; at: Vec3; clip: string; yaw?: number }
export interface Fact { id: string; /** How it sounds when it is passed on. */ en: string }
/** A day in which everybody has somewhere to be, and whatever one of them knows, the next one will. */
export class Day {
  private met: Record<string, number> = {}; private leg: Record<string, number> = {}; heard = ''; private hot = 0; fast = 1;
  constructor(readonly s: Stage, readonly who: Record<string, { folk: Folk; stops: Stop[]; keeps?: boolean }>, readonly facts: Fact[], readonly from: number, readonly to: number, readonly seconds: number) { if (!s.num('clock') || s.num('clock') < from) s.set('clock', from); for (const k of Object.keys(who)) { const w = who[k], i = this.at(w.stops); this.leg[k] = i; const q = w.stops[i]; w.folk.put(q.at, q.yaw ?? w.folk.yaw).act(q.clip); w.folk.face = q.yaw ?? null; } }
  get clock() { return this.s.num('clock'); }
  knows(k: string, f: string) { return this.s.has(`k:${k}:${f}`); }
  learn(k: string, f: string) { this.s.mark(`k:${k}:${f}`); }
  private at(st: Stop[]) { let i = 0; while (i + 1 < st.length && st[i + 1].h <= this.clock) i++; return i; }
  tick() {
    const s = this.s, t = s.t; s.set('clock', Math.min(this.to, this.clock + ((this.to - this.from) / (this.seconds * 20)) * this.fast)); const names = Object.keys(this.who);
    // One person at a time looks at the sun, so no two long walks are worked out on the same tick.
    const k = names[t % names.length], w = this.who[k], i = this.at(w.stops); if (i !== this.leg[k]) { this.leg[k] = i; const q = w.stops[i]; w.folk.face = q.yaw ?? null; w.folk.clip = q.clip; w.folk.go(q.at, 2.6, () => { w.folk.act(q.clip); }); }
    if (this.hot > 0 && --this.hot === 0) this.heard = '';
    const a = names[t % names.length]; for (const b of names) { if (a === b) continue; const A = this.who[a], B = this.who[b]; if (distXZ(A.folk.pos, B.folk.pos) > 120) { this.met[a + b] = 0; continue; } this.met[a + b] = (this.met[a + b] ?? 0) + this.fast; if (this.met[a + b] < 7 || A.keeps) continue; const f = this.facts.find((x) => this.knows(a, x.id) && !this.knows(b, x.id)); if (!f) continue; this.met[a + b] = 0; this.learn(b, f.id); this.heard = `${A.folk.name} told ${B.folk.name}: ${f.en}`; this.hot = 110; s.p.sfx('ui.move', A.folk.pos, 0.6, 1.3); s.p.fx('sparkle', { ...B.folk.pos, y: B.folk.pos.y + 74 }, { scale: 0.8, color: '#ffe0a0' }); break; }
  }
  /** What the player has reason to know about who knows what. */ get board() { return Object.keys(this.who).map((k) => ({ who: this.who[k].folk.name, facts: this.facts.filter((f) => this.knows(k, f.id)).map((f) => f.id) })).filter((q) => q.facts.length); }
}
