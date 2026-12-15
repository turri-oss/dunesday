export type Pose = 'down' | 'left' | 'right';

export interface Controls {
  left: boolean;
  right: boolean;
  /** Jumps when pressed while on the sand; holding it does not jump again. */
  jump: boolean;
}

/**
 * Positions are in slope coordinates: x across the slope, y downhill from the
 * top of the slope. The skier's (x, y) is the top-left of their sprite.
 */
export interface Skier {
  x: number;
  y: number;
  vx: number;
  /** Height above the sand while airborne. */
  z: number;
  vz: number;
  dir: Pose;
  /** Invulnerability ticks left after a crash. */
  inv: number;
}

/** One player's run down a slope. Everything a run needs to step forward is in here. */
export interface Run {
  /** Seed of the slope. Players with the same seed ski the same slope. */
  seed: number;
  tick: number;
  player: Skier;
  speed: number;
  /** Ticks left in the current crash. */
  crashT: number;
  lives: number;
  score: number;
  over: boolean;
  /** Whether jump was held last tick, so a held key jumps only once. */
  jumpHeld: boolean;
}

/** Things that happened during a tick, for the interface to react to. */
export type GameEvent =
  /** `ramp` is true for a ramp launch, false for a jump the player made. */
  | { type: 'jump'; x: number; y: number; ramp: boolean }
  | { type: 'land'; x: number; y: number }
  | { type: 'crash'; x: number; y: number }
  | { type: 'over'; score: number };
