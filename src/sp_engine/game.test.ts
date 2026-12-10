import { describe, expect, it, vi } from 'vitest';
import { PLAYER_SCREEN_Y, TICK_MS } from './constants';
import { Game } from './game';
import { BASE_SPEED, createRun, step } from './run';

describe('Game (singleplayer engine)', () => {
  it('initializes with a red hat and a numbered SKIER default name', () => {
    const game = new Game();
    expect(game.profile.hat).toBe('red');
    expect(game.profile.name).toMatch(/^SKIER \d{3}$/);
    expect(game.run).toBeNull();
    expect(game.skiers()).toEqual([]);
  });

  it('starts a run at BASE_SPEED, fires onRunStart, and advances downhill across ticks', () => {
    const game = new Game({ profile: { name: 'DOOM', hat: '#5ce1e6' } });
    const onStart = vi.fn();
    game.onRunStart = onStart;

    game.start(12345);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(game.run).not.toBeNull();
    expect(game.run!.speed).toBe(BASE_SPEED);
    expect(game.run!.player.y).toBe(PLAYER_SCREEN_Y);

    game.advance(TICK_MS * 3, () => ({ left: false, right: true, jump: false }));
    expect(game.camera()).toBeGreaterThan(0);
    const skiers = game.skiers();
    expect(skiers).toHaveLength(1);
    expect(skiers[0]).toMatchObject({ self: true, name: 'DOOM', hat: '#5ce1e6' });
  });

  it('jumps once per key press, lands back on the sand, and ends the run after a final crash', () => {
    const run = createRun(42);
    // Release initial jumpHeld latch first, then jump.
    step(run, { left: false, right: false, jump: false });
    const jumpEvents = step(run, { left: false, right: false, jump: true });
    expect(jumpEvents.map((e) => e.type)).toContain('jump');
    expect(run.player.z).toBeGreaterThan(0);

    let landed = false;
    for (let i = 0; i < 60 && !landed; i++) {
      if (step(run, { left: false, right: false, jump: false }).some((e) => e.type === 'land')) {
        landed = true;
      }
    }
    expect(landed).toBe(true);
    expect(run.player.z).toBe(0);

    run.lives = 0;
    run.crashT = 2;
    step(run, { left: false, right: false, jump: false });
    expect(run.over).toBe(false);
    const overEvents = step(run, { left: false, right: false, jump: false });
    expect(run.over).toBe(true);
    expect(overEvents.map((e) => e.type)).toContain('over');
  });
});
