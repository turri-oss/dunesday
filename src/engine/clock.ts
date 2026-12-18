/**
 * Fixed-timestep accumulator converting elapsed real milliseconds into whole
 * 60 Hz simulation ticks while clamping long pauses.
 * Functional specs: engine:simulation-primitives
 */

import { TICK_MS } from './constants';

/** engine:simulation-primitives - accumulates elapsed ms into fixed 60 Hz ticks. */
export class FixedClock {
  private acc = 0;

  /** engine:simulation-primitives - clamps ms to [0, 250], returns whole ticks, keeps remainder. */
  advance(ms: number): number {
    const clamped = Math.max(0, Math.min(250, ms));
    this.acc += clamped;
    const ticks = Math.floor(this.acc / TICK_MS);
    this.acc -= ticks * TICK_MS;
    return ticks;
  }
}
