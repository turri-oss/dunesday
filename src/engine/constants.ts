/**
 * Slope geometry, camera offset, starting lives, and fixed 60 Hz tick rate
 * constants for the simulation engine.
 * Functional specs: engine:simulation-primitives
 */

/** engine:simulation-primitives - fixed slope width in world pixels. */
export const SLOPE_W = 400;

/** engine:simulation-primitives - fixed viewport height in world pixels. */
export const H = 240;

/** engine:simulation-primitives - vertical screen offset of the local skier. */
export const PLAYER_SCREEN_Y = 70;

/** engine:simulation-primitives - starting lives per downhill run. */
export const START_LIVES = 3;

/** engine:simulation-primitives - fixed simulation ticks per second. */
export const TICK_RATE = 60;

/** engine:simulation-primitives - milliseconds per simulation tick. */
export const TICK_MS = 1000 / TICK_RATE;
