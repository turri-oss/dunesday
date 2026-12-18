/**
 * Downhill run state creation, distance calculation, and per-tick physics
 * simulation (steering, speed easing, jumping, crash recovery, scoring).
 * Functional specs: engine:downhill-run-physics
 */

import { PLAYER_SCREEN_Y, SLOPE_W, START_LIVES } from './constants';
import type { Controls, GameEvent, Run } from './types';

/** engine:downhill-run-physics - initial and recovery downhill speed. */
export const BASE_SPEED = 2.6;

/** engine:downhill-run-physics - creates a fresh downhill run on the given seed. */
export function createRun(seed: number, startX = SLOPE_W / 2 - 5): Run {
  return {
    seed,
    tick: 0,
    player: {
      x: startX,
      y: PLAYER_SCREEN_Y,
      vx: 0,
      z: 0,
      vz: 0,
      dir: 'down',
      inv: 0,
    },
    speed: BASE_SPEED,
    crashT: 0,
    lives: START_LIVES,
    score: 0,
    over: false,
    jumpHeld: true,
  };
}

/** engine:downhill-run-physics - returns vertical distance travelled since start. */
export function distance(run: Run): number {
  return run.player.y - PLAYER_SCREEN_Y;
}

/** engine:downhill-run-physics - advances one 60 Hz tick of downhill physics. */
export function step(run: Run, input: Controls): GameEvent[] {
  if (run.over) return [];

  run.tick++;
  const events: GameEvent[] = [];
  const p = run.player;

  if (run.crashT > 0) {
    run.crashT--;
    run.speed = Math.max(0, run.speed - 0.05);
    if (run.crashT === 0) {
      if (run.lives <= 0) {
        run.over = true;
        events.push({ type: 'over', score: run.score });
        return events;
      }
      p.inv = 90;
      run.speed = BASE_SPEED;
    }
    return events;
  }

  if (input.left) p.vx -= 0.18;
  if (input.right) p.vx += 0.18;
  p.vx *= 0.88;
  p.x = Math.max(4, Math.min(SLOPE_W - 15, p.x + p.vx));
  p.dir = p.vx < -0.5 ? 'left' : p.vx > 0.5 ? 'right' : 'down';

  const target = BASE_SPEED + distance(run) / 4000;
  run.speed += (target - run.speed) * 0.03;
  if (p.inv > 0) p.inv--;

  if (input.jump && !run.jumpHeld && p.z === 0 && p.vz === 0) {
    p.vz = 1.9;
    events.push({ type: 'jump', x: p.x + 5, y: p.y + 17, ramp: false });
  }
  run.jumpHeld = input.jump;

  if (p.z > 0 || p.vz > 0) {
    p.z += p.vz;
    p.vz -= 0.12;
    if (p.z <= 0) {
      p.z = 0;
      p.vz = 0;
      events.push({ type: 'land', x: p.x + 5, y: p.y + 17 });
    }
  }

  p.y += run.speed;
  run.score += run.speed * 0.1 * (p.z > 0 ? 2 : 1);

  return events;
}
