/**
 * Unit tests for downhill run physics, steering, jumping, and crash recovery.
 * Functional specs: engine:downhill-run-physics
 */

import { describe, expect, it } from 'vitest';
import { SLOPE_W } from './constants';
import { BASE_SPEED, createRun, distance, step } from './run';

const idle = { left: false, right: false, jump: false };

describe('engine:downhill-run-physics', () => {
  it('steers left/right, clamps to slope bounds, and updates pose', () => {
    const run = createRun(42);
    for (let i = 0; i < 10; i++) {
      step(run, { left: true, right: false, jump: false });
    }
    expect(run.player.dir).toBe('left');
    expect(run.player.vx).toBeLessThan(-0.5);

    for (let i = 0; i < 200; i++) {
      step(run, { left: true, right: false, jump: false });
    }
    expect(run.player.x).toBe(4);

    for (let i = 0; i < 350; i++) {
      step(run, { left: false, right: true, jump: false });
    }
    expect(run.player.dir).toBe('right');
    expect(run.player.x).toBe(SLOPE_W - 15);
    expect(distance(run)).toBeGreaterThan(0);
  });

  it('requires jump release before jumping and doubles score while airborne', () => {
    const run = createRun(1);
    // jumpHeld starts true, so holding jump on tick 1 does not jump
    const ev1 = step(run, { left: false, right: false, jump: true });
    expect(ev1).toEqual([]);
    expect(run.player.z).toBe(0);

    // Release jump, then press jump
    step(run, idle);
    const scoreBefore = run.score;
    const ev2 = step(run, { left: false, right: false, jump: true });
    expect(ev2).toHaveLength(1);
    expect(ev2[0]).toMatchObject({ type: 'jump', ramp: false });
    expect(run.player.z).toBeGreaterThan(0);
    expect(run.score - scoreBefore).toBeCloseTo(run.speed * 0.2, 5);

    // Step until landing
    let landed = false;
    for (let i = 0; i < 60; i++) {
      const ev = step(run, idle);
      if (ev.some((e) => e.type === 'land')) {
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(run.player.z).toBe(0);
  });

  it('handles crash recovery with invulnerability or game over', () => {
    const run = createRun(7);
    run.crashT = 2;
    run.lives = 1;
    expect(step(run, idle)).toEqual([]);
    expect(step(run, idle)).toEqual([]);
    expect(run.player.inv).toBe(90);
    expect(run.speed).toBe(BASE_SPEED);
    expect(run.over).toBe(false);

    run.crashT = 1;
    run.lives = 0;
    const ev = step(run, idle);
    expect(run.over).toBe(true);
    expect(ev).toEqual([{ type: 'over', score: run.score }]);
    expect(step(run, idle)).toEqual([]);
  });
});
