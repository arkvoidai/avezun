import type { GameInputEvent, GameInputEventType } from '@/games/shared/types';

export class InputLogger {
  private startPerfMs: number;
  private events: GameInputEvent[] = [];
  private isPaused = false;

  constructor(startPerfMs = typeof performance !== 'undefined' ? performance.now() : Date.now()) {
    this.startPerfMs = startPerfMs;
  }

  reset(startPerfMs = typeof performance !== 'undefined' ? performance.now() : Date.now()): void {
    this.startPerfMs = startPerfMs;
    this.events = [];
    this.isPaused = false;
  }

  elapsedMs(): number {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return Math.max(0, Math.round(now - this.startPerfMs));
  }

  record(type: GameInputEventType, payload?: Record<string, unknown>): GameInputEvent {
    const tRaw = this.elapsedMs();
    const prevT = this.events.length > 0 ? this.events[this.events.length - 1]!.t : 0;
    const t = Math.max(prevT, tRaw);
    const event: GameInputEvent = payload ? { t, type, payload } : { t, type };
    this.events.push(event);
    return event;
  }

  markPause(): GameInputEvent | null {
    if (this.isPaused) return null;
    this.isPaused = true;
    return this.record('pause');
  }

  markResume(): GameInputEvent | null {
    if (!this.isPaused) return null;
    this.isPaused = false;
    return this.record('resume');
  }

  getEvents(): GameInputEvent[] {
    return [...this.events];
  }

  hasPlayInputs(): boolean {
    return this.events.some((ev) => ev.type === 'flip' || ev.type === 'tap');
  }

  getByteLength(): number {
    return new TextEncoder().encode(JSON.stringify(this.events)).byteLength;
  }
}
