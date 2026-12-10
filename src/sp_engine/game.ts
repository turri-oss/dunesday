import { FixedClock } from './clock';
import { randomSkierName, sanitizeHat, sanitizeName, type HatColor, type Profile } from './profile';
import { randomSeed } from './rng';
import { createRun, distance, step } from './run';
import type { Controls, GameEvent, Pose, Run } from './types';

export interface GameOptions {
  profile?: Partial<Profile>;
}

/** A skier to draw on the slope. */
export interface SkierView {
  id: string;
  /** True for the player's own skier. */
  self: boolean;
  name: string;
  hat: HatColor;
  x: number;
  y: number;
  z: number;
  dir: Pose;
  crashed: boolean;
  over: boolean;
  /** Invulnerability ticks left after a crash; the interface makes the skier flicker. */
  inv: number;
}

export interface TickResult {
  events: GameEvent[];
  /** How far the camera moved down the slope this tick. */
  cameraDy: number;
}

/**
 * Singleplayer game engine session: manages the player's profile, fixed-rate
 * simulation clock, and current downhill run. Multiplayer `RoomGame` extends it.
 */
export class Game {
  run: Run | null = null;
  /** Called whenever a new run begins. */
  onRunStart: (() => void) | null = null;

  protected ticks = 0;
  protected runs = 0;

  private readonly defaultName: string;
  private profileValue: Profile;
  private readonly clock = new FixedClock();

  constructor(options: GameOptions = {}) {
    this.defaultName = randomSkierName();
    this.profileValue = {
      name: sanitizeName(options.profile?.name, this.defaultName),
      hat: sanitizeHat(options.profile?.hat),
    };
  }

  get profile(): Profile {
    return this.profileValue;
  }

  setProfile(changes: Partial<Profile>) {
    const p = { ...this.profileValue, ...changes };
    this.profileValue = {
      name: sanitizeName(p.name, this.defaultName),
      hat: sanitizeHat(p.hat),
    };
  }

  /** Starts a new run from the top of the slope. */
  start(seed = randomSeed(), startX?: number) {
    this.run = createRun(seed, startX);
    this.runs++;
    this.onRunStart?.();
  }

  /**
   * Runs as many fixed ticks as `elapsedMs` of real time calls for, reading the
   * controls before each one. Calls `onTick` after each tick.
   */
  advance(elapsedMs: number, controls: () => Controls, onTick?: (result: TickResult) => void) {
    for (let n = this.clock.advance(elapsedMs); n > 0; n--) {
      const result = this.tick(controls());
      onTick?.(result);
    }
  }

  /** Advances the run by one fixed tick. */
  tick(input: Controls): TickResult {
    this.ticks++;
    const run = this.run;
    if (!run) return { events: [], cameraDy: 0 };

    const before = distance(run);
    const events = step(run, input);
    return { events, cameraDy: distance(run) - before };
  }

  /** Top of the view, in slope coordinates. */
  camera(): number {
    return this.run ? distance(this.run) : 0;
  }

  /** Skiers to draw on the slope (just the local player in singleplayer). */
  skiers(): SkierView[] {
    const run = this.run;
    if (!run) return [];
    const p = run.player;
    return [
      {
        id: 'self',
        self: true,
        ...this.profileValue,
        x: p.x,
        y: p.y,
        z: p.z,
        dir: p.dir,
        crashed: run.crashT > 0,
        over: run.over,
        inv: p.inv,
      },
    ];
  }

  close() {}
}
