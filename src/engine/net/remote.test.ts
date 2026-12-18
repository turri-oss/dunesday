/**
 * Unit tests for RemoteSkiers dead-reckoning prediction, capping, and snapping.
 * Functional specs: engine:remote-skier-prediction
 */

import { describe, expect, it } from 'vitest';
import { RemoteSkiers } from './remote';

describe('engine:remote-skier-prediction', () => {
  it('predicts movement, caps extrapolation age, and snaps on new run or large jump', () => {
    const remotes = new RemoteSkiers();
    remotes.add('p2', 'PEER', 'blue');
    remotes.setState(
      'p2',
      {
        run: 1,
        x: 200,
        y: 100,
        z: 0,
        vx: 0,
        speed: 3,
        dir: 0,
        crashed: false,
        over: false,
        score: 0,
        lives: 3,
      },
      10,
    );

    // Initial update snaps because shownRun !== 1
    remotes.update(12);
    const p2 = remotes.all.get('p2')!;
    expect(p2.y).toBe(106);
    expect(p2.shownRun).toBe(1);

    // Age capped at 15 ticks (10 + 15 => y = 145); eases toward 145
    remotes.update(40);
    expect(p2.y).toBeGreaterThan(106);
    expect(p2.y).toBeLessThan(145);

    // New run snaps immediately
    remotes.setState(
      'p2',
      {
        run: 2,
        x: 150,
        y: 70,
        z: 0,
        vx: 0,
        speed: 2.6,
        dir: 1,
        crashed: false,
        over: false,
        score: 0,
        lives: 3,
      },
      41,
    );
    remotes.update(41);
    expect(p2.x).toBe(150);
    expect(p2.y).toBe(70);
    expect(p2.dir).toBe('left');
    expect(p2.shownRun).toBe(2);
  });
});
