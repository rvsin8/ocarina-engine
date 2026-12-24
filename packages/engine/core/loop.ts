import { TICK_DT } from './math';

/**
 * Fixed-timestep driver. Logic always advances in whole 1/20 s ticks; the renderer receives the
 * leftover fraction and interpolates between the last two simulated states.
 */
export class FixedLoop {
  private acc = 0;
  /** Total simulated ticks. */
  ticks = 0;
  /** Ticks dropped because the tab stalled (surfaced in the debug overlay). */
  dropped = 0;
  constructor(private readonly tick: () => void, /** Most ticks one frame may run. */ public maxCatchUp = 4) {}

  advance(dt: number): number {
    this.acc += Math.max(0, dt);
    let n = 0;
    while (this.acc >= TICK_DT - 1e-9) {
      if (n === this.maxCatchUp) {
        const late = Math.floor(this.acc / TICK_DT);
        this.dropped += late;
        this.acc -= late * TICK_DT;
        break;
      }
      this.acc -= TICK_DT;
      this.tick();
      this.ticks++;
      n++;
    }
    return Math.min(1, Math.max(0, this.acc / TICK_DT));
  }
  reset() { this.acc = 0; }
}
