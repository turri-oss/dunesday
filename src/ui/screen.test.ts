/**
 * Unit tests for Screen controller.
 * Functional specs: ui:screen-controller
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { Game, HAT_COLORS } from '../engine';
import { BEST_SCORE_KEY } from './constants';
import { Screen } from './screen';

// ui:screen-controller - Screen lifecycle, hat customization, and best score tests
describe('Screen', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts in title phase and transitions to play on action', () => {
    const game = new Game();
    const screen = new Screen(game);
    expect(screen.phase).toBe('title');

    expect(screen.action()).toBe(true);
    expect(screen.phase).toBe('play');
    expect(game.run).not.toBeNull();
    expect(screen.fx.msg).toBe('DOOM DESCENDS!');
  });

  it('randomizes hat when tapping the skier/button region on title', () => {
    const game = new Game();
    const screen = new Screen(game);
    const before = game.profile.hat;

    const started = screen.tap(0, 120);
    expect(started).toBe(false);
    expect(screen.phase).toBe('title');
    expect(game.profile.hat).not.toBe(before);
  });

  it('starts run when tapping outside the hat region on title', () => {
    const game = new Game();
    const screen = new Screen(game);

    const started = screen.tap(0, 200);
    expect(started).toBe(true);
    expect(screen.phase).toBe('play');
  });

  it('cycles preset hats with Left/Right and randomizes with R on title', () => {
    const game = new Game({ profile: { hat: HAT_COLORS[0] } });
    const screen = new Screen(game);

    screen.key('ArrowRight');
    expect(game.profile.hat).toBe(HAT_COLORS[1]);

    screen.key('a');
    expect(game.profile.hat).toBe(HAT_COLORS[0]);

    screen.key('r');
    expect(game.profile.hat).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('persists new best score to localStorage on game over', () => {
    const game = new Game();
    const screen = new Screen(game);
    screen.action();

    const run = game.run!;
    run.score = 1234;
    run.lives = 0;
    run.crashT = 1;

    screen.frame(17, () => ({ left: false, right: false, jump: false }));
    expect(run.over).toBe(true);
    expect(screen.best).toBe(1234);
    expect(localStorage.getItem(BEST_SCORE_KEY)).toBe('1234');
  });
});
