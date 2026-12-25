/** A scene is usable only after its required models and three drawable frames.
 * Each build owns a generation: retired builds must never unlock the next one.
 * Timeouts report a failure, not success (missing geometry can affect play).
 */
export type WarmupPhase = 'assets' | 'frames' | 'ready' | 'failed';
export class SceneWarmup {
  phase: WarmupPhase = 'assets';
  error = '';
  private generation = 0;
  private since = 0;
  private frames = 0;
  constructor(private assetLimitMs = 90_000, private frameLimitMs = 30_000, private clock = () => performance.now()) {}

  begin(required: Promise<unknown>[], started = this.clock()) {
    const epoch = ++this.generation;
    this.phase = 'assets'; this.error = ''; this.since = started; this.frames = 0;
    void Promise.all(required).then(() => {
      if (epoch !== this.generation || this.phase !== 'assets') return;
      this.poll();
      if (this.phase !== 'assets') return;
      this.phase = 'frames'; this.since = this.clock();
    }, (cause: unknown) => {
      if (epoch !== this.generation || this.phase !== 'assets') return;
      this.fail('Could not load a required scene model. ' + (cause instanceof Error ? cause.message : String(cause)));
    });
  }

  poll() {
    const elapsed = this.clock() - this.since;
    if (this.phase === 'assets' && elapsed >= this.assetLimitMs) this.fail('Required scene models did not finish loading. Check your connection and retry.');
    else if (this.phase === 'frames' && elapsed >= this.frameLimitMs) this.fail('The scene could not finish its first rendered frames. Retry with low graphics.');
    return this.phase;
  }
  drawn(remainingGrass: number) {
    if (this.poll() === 'frames' && remainingGrass < 12 && ++this.frames === 3) this.phase = 'ready';
  }
  cancel() { ++this.generation; }
  private fail(message: string) { this.phase = 'failed'; this.error = message; }
}
