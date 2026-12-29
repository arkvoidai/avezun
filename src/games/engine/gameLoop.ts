export interface FixedGameLoopOptions {
  stepMs?: number;
  maxDeltaMs?: number;
  onFixedUpdate: (dtMs: number) => void;
  onRender?: (alpha: number) => void;
}

export class FixedGameLoop {
  private readonly stepMs: number;
  private readonly maxDeltaMs: number;
  private readonly onFixedUpdate: (dtMs: number) => void;
  private readonly onRender?: (alpha: number) => void;

  private rafId: number | null = null;
  private lastPerfMs = 0;
  private accumulator = 0;
  private running = false;
  private paused = false;

  constructor(options: FixedGameLoopOptions) {
    this.stepMs = options.stepMs ?? 1000 / 60;
    this.maxDeltaMs = options.maxDeltaMs ?? 250;
    this.onFixedUpdate = options.onFixedUpdate;
    this.onRender = options.onRender;
  }

  start(): void {
    if (this.running || typeof requestAnimationFrame !== 'function') return;
    this.running = true;
    this.paused = false;
    this.lastPerfMs = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.lastPerfMs = performance.now();
    this.accumulator = 0;
  }

  stop(): void {
    this.running = false;
    this.paused = false;
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private tick = (nowPerfMs: number): void => {
    if (!this.running) return;
    const rawDelta = Math.max(0, nowPerfMs - this.lastPerfMs);
    this.lastPerfMs = nowPerfMs;

    if (!this.paused) {
      this.accumulator += Math.min(rawDelta, this.maxDeltaMs);
      while (this.accumulator >= this.stepMs) {
        this.onFixedUpdate(this.stepMs);
        this.accumulator -= this.stepMs;
      }
      if (this.onRender) {
        this.onRender(this.accumulator / this.stepMs);
      }
    }

    this.rafId = requestAnimationFrame(this.tick);
  };
}
