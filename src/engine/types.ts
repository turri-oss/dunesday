/**
 * Core simulation types for downhill runs, skier state, controls, and events.
 * Functional specs: engine:downhill-run-physics
 */

export type Pose = 'down' | 'left' | 'right';

export interface Controls {
  left: boolean;
  right: boolean;
  jump: boolean;
}

export interface Skier {
  x: number;
  y: number;
  vx: number;
  z: number;
  vz: number;
  dir: Pose;
  inv: number;
}

export interface Run {
  seed: number;
  tick: number;
  player: Skier;
  speed: number;
  crashT: number;
  lives: number;
  score: number;
  over: boolean;
  jumpHeld: boolean;
}

export type GameEvent =
  | { type: 'jump'; x: number; y: number; ramp: boolean }
  | { type: 'land'; x: number; y: number }
  | { type: 'crash'; x: number; y: number }
  | { type: 'over'; score: number };
