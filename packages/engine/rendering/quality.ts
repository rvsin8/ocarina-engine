export type QualityId = 'probe' | 'low' | 'medium' | 'high' | 'ultra';
export interface Quality { id: QualityId; dpr: number; shadow: number; shadowRadius: number; /** 0 off, 1 half-res, 2 full */ ao: 0 | 1 | 2; post: boolean; grassStep: number; grassFar: number; plantFar: number; treeFar: number; lights: number }
export const QUALITY: Record<QualityId, Quality> = {
  /** Bare minimum for machines without a GPU and for automated browser tests; not offered in the menu. */
  probe: { id: 'probe', dpr: 0.5, shadow: 0, shadowRadius: 100, ao: 0, post: false, grassStep: 60, grassFar: 0, plantFar: 500, treeFar: 700, lights: 2 },
  low: { id: 'low', dpr: 0.85, shadow: 1024, shadowRadius: 420, ao: 0, post: false, grassStep: 20, grassFar: 520, plantFar: 900, treeFar: 3200, lights: 4 },
  medium: { id: 'medium', dpr: 1, shadow: 2048, shadowRadius: 620, ao: 1, post: true, grassStep: 14, grassFar: 780, plantFar: 1500, treeFar: 1e9, lights: 6 },
  high: { id: 'high', dpr: 1.5, shadow: 3072, shadowRadius: 800, ao: 1, post: true, grassStep: 11, grassFar: 1050, plantFar: 2400, treeFar: 1e9, lights: 8 },
  ultra: { id: 'ultra', dpr: 2, shadow: 4096, shadowRadius: 950, ao: 2, post: true, grassStep: 9, grassFar: 1400, plantFar: 4000, treeFar: 1e9, lights: 10 },
};

/** Auto mode starts with the smallest normal preset and earns richer graphics
 * after sustained gameplay performance. Manual and URL-selected presets bypass this.
 * A failed promotion caps future automatic promotions for this session.
 */
const AUTO_LEVELS: QualityId[] = ['low', 'medium', 'high'];
export class AutoQuality {
  private fast = 0; private slow = 0; private ceiling = AUTO_LEVELS.length - 1;
  reset() { this.fast = this.slow = 0; this.ceiling = AUTO_LEVELS.length - 1; }
  sample(q: QualityId, dt: number): QualityId | null {
    const level = AUTO_LEVELS.indexOf(q);
    if (level < 0 || !Number.isFinite(dt) || dt <= 0) return null;
    // Discard focus/suspend gaps; capped contributions don't let one stall decide.
    if (dt > 2) { this.fast = this.slow = 0; return null; }
    const elapsed = Math.min(dt, .25);
    this.fast = dt < 1 / 55 ? this.fast + elapsed : 0;
    this.slow = dt > 1 / 40 ? this.slow + elapsed : Math.max(0, this.slow - elapsed * 2);
    if (this.slow >= 3 && level > 0) {
      this.ceiling = level - 1;
      this.fast = this.slow = 0;
      return AUTO_LEVELS[level - 1];
    }
    if (this.fast >= 5 && level < this.ceiling) {
      this.fast = this.slow = 0;
      return AUTO_LEVELS[level + 1];
    }
    return null;
  }
}
