import { TICK_MS } from './constants';

/** Longest catch-up after a stall, so a paused tab doesn't fast-forward. */
const MAX_STEP_MS = 250;

/** Turns elapsed real time into a whole number of fixed ticks. */
export class FixedClock {
  private acc = 0;

  /** Adds `ms` of elapsed time and returns how many ticks are now due. */
  advance(ms: number): number {
    this.acc += Math.max(0, Math.min(MAX_STEP_MS, ms));
    const ticks = Math.floor(this.acc / TICK_MS);
    this.acc -= ticks * TICK_MS;
    return ticks;
  }
}
