import type { Vec3 } from './math';

/** One-way messages from simulation to presentation (audio, particles, UI). Drained once per rendered frame. */
export type GameEvent =
  | { t: 'sfx'; id: string; pos?: Vec3; gain?: number; pitch?: number }
  | { t: 'fx'; id: string; pos: Vec3; yaw?: number; scale?: number; color?: string }
  | { t: 'shake'; power: number; ticks: number }
  | { t: 'hitstop'; ticks: number }
  | { t: 'toast'; text: string; sub?: string; icon?: string }
  | { t: 'scene'; id: string }
  | { t: 'music'; id: string | null }
  | { t: 'saved' }
  | { t: 'victory' };

export class EventQueue {
  private q: GameEvent[] = [];
  push(e: GameEvent) { if (this.q.length < 512) this.q.push(e); }
  drain(): GameEvent[] { const q = this.q; this.q = []; return q; }
  peek(): readonly GameEvent[] { return this.q; }
}
