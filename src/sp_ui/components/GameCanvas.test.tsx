import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Game, TICK_MS } from '../../sp_engine';
import { WEBINAR_URL } from '../constants';
import { Screen } from '../screen';
import GameCanvas from './GameCanvas';

describe('GameCanvas death webinar invite', () => {
  let rafCallbacks: Array<(now: number) => void> = [];

  beforeEach(() => {
    rafCallbacks = [];
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function stepFrame(now: number) {
    const pending = rafCallbacks.splice(0, rafCallbacks.length);
    act(() => {
      for (const cb of pending) cb(now);
    });
  }

  it('shows the webinar link only after the player dies and hides it on retry', () => {
    const game = new Game();
    const screen = new Screen(game);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(<GameCanvas screen={screen} />);
    });

    // Hidden on the title screen.
    stepFrame(100);
    expect(container.querySelector('.game-over-invite')).toBeNull();

    // Start a run: still hidden while alive.
    act(() => {
      screen.action();
    });
    stepFrame(100 + TICK_MS);
    expect(screen.phase).toBe('play');
    expect(game.run?.over).toBe(false);
    expect(container.querySelector('.game-over-invite')).toBeNull();

    // Trigger final crash ending the run.
    game.run!.lives = 0;
    game.run!.crashT = 1;
    stepFrame(100 + TICK_MS * 2);

    expect(game.run?.over).toBe(true);
    const link = container.querySelector<HTMLAnchorElement>('.game-over-invite');
    expect(link).not.toBeNull();
    expect(link!.getAttribute('href')).toBe(WEBINAR_URL);
    expect(link!.getAttribute('target')).toBe('_blank');
    expect(link!.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link!.textContent).toMatch(/deleted and regenerated into a multiplayer game/i);

    // Clicking the link blurs it and does not restart the run.
    link!.focus();
    const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
    clickEvent.preventDefault();
    act(() => {
      link!.dispatchEvent(clickEvent);
    });
    expect(game.run?.over).toBe(true);
    expect(document.activeElement).not.toBe(link);

    // Pressing Space retries and immediately hides the invite.
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    });
    expect(game.run?.over).toBe(false);
    expect(container.querySelector('.game-over-invite')).toBeNull();

    act(() => root.unmount());
    container.remove();
  });
});
